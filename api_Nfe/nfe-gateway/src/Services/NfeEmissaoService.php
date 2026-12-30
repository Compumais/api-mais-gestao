<?php

declare(strict_types=1);

namespace MaisGestao\NfeGateway\Services;

use MaisGestao\NfeGateway\Fiscal\MontarIbsCbsItemNfe;
use MaisGestao\NfeGateway\Fiscal\MontarPisCofinsItemNfe;
use MaisGestao\NfeGateway\Fiscal\MontarRastroItemNfe;
use MaisGestao\NfeGateway\Fiscal\ValidarXmlXsdNfe;
use NFePHP\NFe\Complements;
use NFePHP\NFe\Common\Standardize;
use NFePHP\NFe\Make;

final class NfeEmissaoService
{
	/** CNPJ padrão SEFAZ para ambiente de homologação (não usar em NFC-e de produção). */
	public const CNPJ_DESTINATARIO_HOMOLOGACAO = '99999999000191';

	/**
	 * NFC-e em produção sem consumidor identificado deve omitir o grupo dest.
	 */
	public static function deveOmitirDestinatarioNfce(
		int $mod,
		int $tpAmb,
		?string $cnpjCpf,
	): bool {
		if ($mod !== 65) {
			return false;
		}
		if ($tpAmb === 2) {
			return false;
		}

		return !self::documentoDestinatarioIdentificado($cnpjCpf);
	}

	public static function documentoDestinatarioIdentificado(?string $cnpjCpf): bool
	{
		$doc = preg_replace('/\D/', '', (string) ($cnpjCpf ?? '')) ?? '';
		if ($doc === '' || $doc === self::CNPJ_DESTINATARIO_HOMOLOGACAO) {
			return false;
		}

		return strlen($doc) === 11 || strlen($doc) === 14;
	}

	/**
	 * Monta e assina o XML da NF-e sem transmitir à SEFAZ.
	 *
	 * @param array<string, mixed> $configJson
	 * @param array<string, mixed> $payloadNfe
	 * @return array{xmlAssinado: string, mod: int}
	 */
	public static function montarXmlAssinado(
		array $configJson,
		string $pfxBase64,
		string $senha,
		array $payloadNfe
	): array {
		$schema = (string) ($configJson['schemes'] ?? 'PL_010i');
		$mk = new Make($schema);
		$mk->setOnlyAscii(false);

		$emitente    = $payloadNfe['emitente']    ?? [];
		$ide         = $payloadNfe['ide']         ?? [];
		$destinatario = $payloadNfe['destinatario'] ?? [];
		$itens       = $payloadNfe['itens']        ?? [];
		$totais      = $payloadNfe['totais']       ?? [];
		$pagamento   = $payloadNfe['pagamento']    ?? [];
		$transporte  = $payloadNfe['transporte']   ?? [];
		$localEntrega = $payloadNfe['localEntrega'] ?? null;
		$enderecoEntrega = $payloadNfe['enderecoEntrega'] ?? null;
		$infoAdic    = $payloadNfe['informacoesAdicionais'] ?? '';
		$refs        = $payloadNfe['documentosReferenciados'] ?? [];

		$tpAmb = (int) ($ide['tpAmb'] ?? 2);
		$crt   = (int) ($emitente['crt'] ?? 3);
		$infoAdic = self::resolverInformacoesAdicionaisSimples(
			$crt,
			(string) $infoAdic,
			is_array($itens) ? $itens : [],
		);
		$finNFe = (int) ($ide['finNFe'] ?? 1);
		$tpNF  = (int) ($ide['tpNF'] ?? 1);
		$mod   = (int) ($ide['mod'] ?? $configJson['modelo'] ?? 55);
		$tpImp = (int) ($ide['tpImp'] ?? ($mod === 65 ? 4 : 1));

		$dhEmi = trim((string) ($ide['dhEmi'] ?? ''));
		if ($dhEmi === '') {
			$tz = new \DateTimeZone('America/Sao_Paulo');
			$dhEmi = (new \DateTimeImmutable('now', $tz))->format('Y-m-d\TH:i:sP');
		} else {
			// XSD do dhEmi não aceita milissegundos (ex.: .464)
			$dhEmi = preg_replace('/\.\d+(?=[+-]\d{2}:\d{2}$)/', '', $dhEmi) ?? $dhEmi;
		}

		// ── infNFe ─────────────────────────────────────────────────────────
		$mk->taginfNFe((object) ['versao' => $configJson['versao'] ?? '4.00']);

		// ── ide ─────────────────────────────────────────────────────────────
		$ideTag = [
			'cUF'    => (int) ($ide['cUF'] ?? 35),
			'natOp'  => ($natOp = trim((string) ($ide['natOp'] ?? ''))) !== '' ? $natOp : 'VENDA',
			'mod'    => $mod,
			'serie'  => (int) ($ide['serie'] ?? 1),
			'nNF'    => (int) ($ide['nNF'] ?? 1),
			'dhEmi'  => $dhEmi,
			'tpNF'   => $tpNF,
			'idDest' => (int) ($ide['idDest'] ?? 1),
			'cMunFG' => (int) ($emitente['codigoMunicipio'] ?? 3550308),
			'tpImp'  => $tpImp,
			'tpEmis' => 1,
			'tpAmb'  => $tpAmb,
			'finNFe' => $finNFe,
			'indFinal' => (int) ($ide['indFinal'] ?? 1),
			'indPres'  => (int) ($ide['indPres'] ?? 1),
			'procEmi'  => 0,
			'verProc'  => (string) ($ide['verProc'] ?? 'MaisGestao 1.0.0'),
		];
		$cNF = preg_replace('/\D/', '', (string) ($ide['cNF'] ?? '')) ?? '';
		if (strlen($cNF) === 8 && $cNF !== '00000000') {
			$ideTag['cNF'] = $cNF;
		}
		$mk->tagide((object) $ideTag);

		foreach ($refs as $ref) {
			$chaveRef = preg_replace('/\D/', '', (string) ($ref['refNFe'] ?? ''));
			if (strlen($chaveRef) === 44) {
				$mk->tagrefNFe((object) ['refNFe' => $chaveRef]);
			}
		}

		// ── emitente ────────────────────────────────────────────────────────
		$mk->tagemit((object) [
			'CNPJ'  => (string) ($emitente['cnpj'] ?? ''),
			'xNome' => (string) ($emitente['razaoSocial'] ?? ''),
			'xFant' => (string) ($emitente['nomeFantasia'] ?? ''),
			'IE'    => self::normalizarIeEmitente((string) ($emitente['ie'] ?? '')),
			'CRT'   => $crt,
		]);

		$mk->tagenderEmit((object) [
			'xLgr'   => (string) ($emitente['logradouro'] ?? ''),
			'nro'    => (string) ($emitente['numero'] ?? 'S/N'),
			'xCpl'   => (string) ($emitente['complemento'] ?? ''),
			'xBairro' => (string) ($emitente['bairro'] ?? ''),
			'cMun'   => (string) ($emitente['codigoMunicipio'] ?? ''),
			'xMun'   => (string) ($emitente['municipio'] ?? 'MUNICIPIO'),
			'UF'     => (string) ($emitente['uf'] ?? 'SP'),
			'CEP'    => (string) ($emitente['cep'] ?? ''),
			'cPais'  => '1058',
			'xPais'  => 'BRASIL',
			'fone'   => preg_replace('/\D/', '', (string) ($emitente['telefone'] ?? '')),
		]);

		// ── destinatário ────────────────────────────────────────────────────
		// NFC-e (mod. 65) em produção sem CPF/CNPJ: omitir o grupo dest (MOC/NT).
		// Não usar CNPJ fictício 99999999000191 em cupom de produção.
		$documentoDest = preg_replace('/\D/', '', (string) ($destinatario['cnpjcpf'] ?? '')) ?? '';
		if (!self::deveOmitirDestinatarioNfce($mod, $tpAmb, $documentoDest)) {
			$isCnpj = strlen($documentoDest) === 14;
			$isCpf  = strlen($documentoDest) === 11;
			$documentoIdentificado = self::documentoDestinatarioIdentificado($documentoDest);

			$indIEDest = (int) ($destinatario['indIEDest'] ?? 9);
			$destObj = (object) [
				'xNome'     => (string) ($destinatario['razaosocial'] ?? 'CONSUMIDOR NAO IDENTIFICADO'),
				'indIEDest' => $indIEDest,
			];
			if ($tpAmb === 2) {
				// Homologação: CNPJ/nome padrão SEFAZ; IE real não pode ir com CNPJ fictício.
				$destObj->CNPJ      = self::CNPJ_DESTINATARIO_HOMOLOGACAO;
				$destObj->xNome     = 'NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL';
				$destObj->indIEDest = 9;
				$indIEDest          = 9;
			} elseif ($documentoIdentificado && $isCnpj) {
				$destObj->CNPJ = $documentoDest;
			} elseif ($documentoIdentificado && $isCpf) {
				$destObj->CPF = $documentoDest;
			} else {
				// NF-e (55): destinatário segue obrigatório; mantém CNPJ de homologação
				// apenas como fallback legado quando o payload vier sem documento.
				$destObj->CNPJ = self::CNPJ_DESTINATARIO_HOMOLOGACAO;
			}
			$ieDest = self::normalizarIeDestinatario($indIEDest, $destinatario['ie'] ?? null);
			if ($ieDest !== null && $ieDest !== '') {
				$destObj->IE = $ieDest;
			}
			$mk->tagdest($destObj);

			if (!empty($destinatario['logradouro']) || $tpAmb === 2) {
				$mk->tagenderDest((object) [
					'xLgr'   => (string) ($destinatario['logradouro'] ?? 'RUA TESTE'),
					'nro'    => (string) ($destinatario['numero'] ?? '100'),
					'xBairro' => (string) ($destinatario['bairro'] ?? 'CENTRO'),
					'cMun'   => (string) ($destinatario['codigomunicipioibge'] ?? $emitente['codigoMunicipio'] ?? '3550308'),
					'xMun'   => (string) ($destinatario['cidade'] ?? 'MUNICIPIO'),
					'UF'     => (string) ($destinatario['estado'] ?? $emitente['uf'] ?? 'SP'),
					'CEP'    => preg_replace('/\D/', '', (string) ($destinatario['cep'] ?? '01001000')),
					'cPais'  => '1058',
					'xPais'  => 'BRASIL',
				]);
			}
		}

		$entregaFonte = null;
		if (is_array($localEntrega) && !empty($localEntrega['uf'])) {
			$entregaFonte = $localEntrega;
		} elseif (is_array($enderecoEntrega) && !empty($enderecoEntrega['uf'])) {
			$entregaFonte = $enderecoEntrega;
		}

		if (is_array($entregaFonte)) {
			$documentoEntrega = preg_replace(
				'/\D/',
				'',
				(string) ($entregaFonte['cnpjcpf'] ?? '')
			);
			$ufEntrega = strtoupper(trim((string) $entregaFonte['uf']));
			$ieEntrega = preg_replace('/\D/', '', (string) ($entregaFonte['ie'] ?? '')) ?? '';
			if ($ieEntrega === '' && $tpAmb !== 2) {
				$docDestLimpo = preg_replace('/\D/', '', (string) ($destinatario['cnpjcpf'] ?? '')) ?? '';
				$ufDestLimpa = strtoupper(trim((string) ($destinatario['estado'] ?? '')));
				$indIeDestAtual = (int) ($destinatario['indIEDest'] ?? 9);
				$ieDestNormalizada = self::normalizarIeDestinatario($indIeDestAtual, $destinatario['ie'] ?? null) ?? '';
				$ieDestDigitos = preg_replace('/\D/', '', $ieDestNormalizada) ?? '';
				if (
					$ieDestDigitos !== '' &&
					($documentoEntrega === '' || $documentoEntrega === $docDestLimpo) &&
					($ufDestLimpa === '' || $ufDestLimpa === $ufEntrega)
				) {
					$ieEntrega = $ieDestDigitos;
				}
			}
			$entrega = [
				'xNome'   => (string) ($entregaFonte['nome'] ?? ''),
				'xLgr'    => (string) ($entregaFonte['logradouro'] ?? ''),
				'nro'     => (string) ($entregaFonte['numero'] ?? ''),
				'xCpl'    => (string) ($entregaFonte['complemento'] ?? ''),
				'xBairro' => (string) ($entregaFonte['bairro'] ?? ''),
				'cMun'    => (string) ($entregaFonte['codigoMunicipio'] ?? ''),
				'xMun'    => (string) ($entregaFonte['municipio'] ?? ''),
				'UF'      => (string) $entregaFonte['uf'],
				'CEP'     => preg_replace('/\D/', '', (string) ($entregaFonte['cep'] ?? '')),
				'cPais'   => '1058',
				'xPais'   => 'BRASIL',
				'fone'    => preg_replace('/\D/', '', (string) ($entregaFonte['telefone'] ?? '')),
				'email'   => (string) ($entregaFonte['email'] ?? ''),
				'IE'      => $tpAmb === 2 ? '' : $ieEntrega,
			];
			if (strlen((string) $documentoEntrega) === 14) {
				$entrega['CNPJ'] = $documentoEntrega;
			} elseif (strlen((string) $documentoEntrega) === 11) {
				$entrega['CPF'] = $documentoEntrega;
			}
			$mk->tagentrega((object) array_filter(
				$entrega,
				static fn ($valor) => $valor !== '' && $valor !== null
			));
		}

		// ── itens ────────────────────────────────────────────────────────────
		$vProdTotal = 0.0;
		$vIcmsTotal = 0.0;
		$vBcTotal   = 0.0;
		$vFcpTotal  = 0.0;
		$vFcpUfDestTotal = 0.0;
		$vIcmsUfDestTotal = 0.0;
		$vIcmsUfRemetTotal = 0.0;
		$vBcStTotal = 0.0;
		$vStTotal   = 0.0;
		$vIpiTotal  = 0.0;
		$vIpiDevolTotal = 0.0;
		$vFcpStTotal = 0.0;
		$vFcpStRetTotal = 0.0;
		$vIcmsDesonTotal = 0.0;
		$vIcmsDesonDeduzidoTotal = 0.0;
		$qBcMonoTotal = 0.0;
		$vIcmsMonoTotal = 0.0;
		$qBcMonoRetenTotal = 0.0;
		$vIcmsMonoRetenTotal = 0.0;
		$qBcMonoRetTotal = 0.0;
		$vIcmsMonoRetTotal = 0.0;
		$vPisTotal  = 0.0;
		$vCofinsTotal = 0.0;
		$vTotTribTotal = 0.0;

		$vFreteTotal = (float) ($totais['frete'] ?? 0);
		$vSegTotal = (float) ($totais['seguro'] ?? 0);
		$vDescTotal = (float) ($totais['desconto'] ?? 0);
		$vOutroTotal = (float) ($totais['outrasDespesas'] ?? 0);
		$itens = self::distribuirValoresComerciaisNosItens($itens, [
			'frete' => $vFreteTotal,
			'seguro' => $vSegTotal,
			'desconto' => $vDescTotal,
			'outrasDespesas' => $vOutroTotal,
		]);

		$vFreteSomadoItens = 0.0;
		$vSegSomadoItens = 0.0;
		$vDescSomadoItens = 0.0;
		$vOutroSomadoItens = 0.0;

		foreach ($itens as $idx => $item) {
			$nItem  = $idx + 1;
			$qCom   = (float) ($item['quantidade'] ?? 1);
			$vUnCom = (float) ($item['valorUnitario'] ?? 0);
			$vProd  = round($qCom * $vUnCom, 2);
			$vProdTotal += $vProd;

			$gtin = self::resolverGtin(
				isset($item['ean']) ? (string) $item['ean'] : null,
				isset($item['eanTributavel']) ? (string) $item['eanTributavel'] : null,
			);

			$vFreteItem = (float) ($item['vFrete'] ?? 0);
			$vSegItem = (float) ($item['vSeg'] ?? 0);
			$vDescItem = (float) ($item['vDesc'] ?? 0);
			$vOutroItem = (float) ($item['vOutro'] ?? 0);
			$vProdLiquido = round(max(0, $vProd - $vDescItem + $vFreteItem + $vSegItem + $vOutroItem), 2);
			$vFreteSomadoItens = round($vFreteSomadoItens + $vFreteItem, 2);
			$vSegSomadoItens = round($vSegSomadoItens + $vSegItem, 2);
			$vDescSomadoItens = round($vDescSomadoItens + $vDescItem, 2);
			$vOutroSomadoItens = round($vOutroSomadoItens + $vOutroItem, 2);

			$prod = (object) [
				'item'   => $nItem,
				'cProd'  => (string) ($item['codigoProduto'] ?? str_pad((string) $nItem, 6, '0', STR_PAD_LEFT)),
				'cEAN'   => $gtin['cEAN'],
				'xProd'  => (string) ($item['descricao'] ?? 'PRODUTO'),
				'NCM'    => (string) ($item['ncm'] ?? '00000000'),
				'CFOP'   => (string) ($item['cfop'] ?? '5102'),
				'uCom'   => (string) ($item['unidade'] ?? 'UN'),
				'qCom'   => $qCom,
				'vUnCom' => $vUnCom,
				'vProd'  => $vProd,
				'cEANTrib' => $gtin['cEANTrib'],
				'uTrib'  => (string) ($item['unidade'] ?? 'UN'),
				'qTrib'  => $qCom,
				'vUnTrib' => $vUnCom,
				'indTot' => 1,
			];
			$cestDigitos = preg_replace('/\D/', '', (string) ($item['cest'] ?? ''));
			if (is_string($cestDigitos) && strlen($cestDigitos) === 7) {
				$prod->CEST = $cestDigitos;
			}
			$cBenefRaw = $item['cBenef'] ?? $item['codigoBeneficioFiscal'] ?? null;
			if (is_string($cBenefRaw) && trim($cBenefRaw) !== '') {
				$prod->cBenef = trim($cBenefRaw);
			}
			$mk->tagprod(self::anexarValoresComerciaisProd(
				$prod,
				$vFreteItem,
				$vSegItem,
				$vDescItem,
				$vOutroItem,
			));

			$combustivel = is_array($item['combustivel'] ?? null) ? $item['combustivel'] : null;
			if (is_array($combustivel)) {
				$codigoAnp = preg_replace('/\D/', '', (string) ($combustivel['cProdANP'] ?? '')) ?? '';
				$ufCons = strtoupper(substr(preg_replace('/[^A-Za-z]/', '', (string) ($combustivel['UFCons'] ?? '')) ?? '', 0, 2));
				$descAnp = trim((string) ($combustivel['descANP'] ?? ''));
				if (strlen($codigoAnp) === 9 && strlen($ufCons) === 2 && $descAnp !== '') {
					$tagComb = [
						'item' => $nItem,
						'cProdANP' => $codigoAnp,
						'descANP' => $descAnp,
						'UFCons' => $ufCons,
					];
					if (isset($combustivel['pBio']) && $combustivel['pBio'] !== '' && $combustivel['pBio'] !== null) {
						$tagComb['pBio'] = round((float) $combustivel['pBio'], 4);
					}
					$mk->tagcomb((object) $tagComb);
				}
			}

			$dataEmissao = substr($dhEmi, 0, 10);
			$rastrosItem = is_array($item['rastros'] ?? null) ? $item['rastros'] : [];
			foreach (MontarRastroItemNfe::montar($nItem, $rastrosItem, $dataEmissao) as $rastro) {
				$mk->tagRastro($rastro);
			}

			$mk->tagimposto((object) array_filter([
				'item'     => $nItem,
				'vTotTrib' => ($vTotTribItem = round((float) ($item['valorTributosAproximados'] ?? 0), 2)) > 0
					? $vTotTribItem
					: null,
			], static fn ($valor) => $valor !== null));
			$vTotTribTotal += $vTotTribItem;

			$csosn = trim((string) ($item['csosn'] ?? ''));
			$cst   = trim((string) ($item['cst'] ?? ''));
			$orig  = (int) ($item['orig'] ?? 0);

			if (in_array($crt, [1, 2, 4], true)) {
				if ($csosn === '' && $cst !== '' && preg_match('/^[1259]\d{2}$/', $cst)) {
					$csosn = $cst;
				}

				$tagSn = self::montarTagIcmsSn($nItem, $orig, $csosn, $item, $vProdLiquido);
				$mk->tagICMSSN($tagSn);
				if ($csosn === '900') {
					$vBcTotal = round($vBcTotal + (float) ($tagSn->vBC ?? 0), 2);
					$vIcmsTotal = round($vIcmsTotal + (float) ($tagSn->vICMS ?? 0), 2);
				}
			} else {
				$cstDigitos = preg_replace('/\D/', '', $cst);
				$cstIcms = ($cstDigitos !== null && $cstDigitos !== '')
					? substr(str_pad($cstDigitos, 2, '0', STR_PAD_LEFT), -2)
					: '00';
				$icmsNormal = self::montarTagIcmsNormal($nItem, $orig, $cstIcms, $item, $vProdLiquido);
				$mk->tagICMS($icmsNormal['tag']);
				$vBcTotal = round($vBcTotal + $icmsNormal['vBC'], 2);
				$vIcmsTotal = round($vIcmsTotal + $icmsNormal['vICMS'], 2);
				$vFcpTotal = round($vFcpTotal + $icmsNormal['vFCP'], 2);
				$vIcmsDesonDeduzidoTotal = round($vIcmsDesonDeduzidoTotal + $icmsNormal['vICMSDesonDeduzido'], 2);
				$qBcMonoTotal = round($qBcMonoTotal + $icmsNormal['qBCMono'], 4);
				$vIcmsMonoTotal = round($vIcmsMonoTotal + $icmsNormal['vICMSMono'], 2);
				$qBcMonoRetenTotal = round($qBcMonoRetenTotal + $icmsNormal['qBCMonoReten'], 4);
				$qBcMonoRetTotal = round($qBcMonoRetTotal + $icmsNormal['qBCMonoRet'], 4);
			}

			$tagUfDest = self::montarTagIcmsUfDest($nItem, $item);
			if ($tagUfDest !== null) {
				$mk->tagICMSUFDest($tagUfDest);
				$vFcpUfDestTotal = round($vFcpUfDestTotal + (float) ($tagUfDest->vFCPUFDest ?? 0), 2);
				$vIcmsUfDestTotal = round($vIcmsUfDestTotal + (float) ($tagUfDest->vICMSUFDest ?? 0), 2);
				$vIcmsUfRemetTotal = round($vIcmsUfRemetTotal + (float) ($tagUfDest->vICMSUFRemet ?? 0), 2);
			}

			$vIPI = round((float) ($item['valorIpi'] ?? 0), 2);
			if ($vIPI > 0) {
				$vIpiTotal += $vIPI;
				$mk->tagIPI((object) ['item' => $nItem, 'cEnq' => '999']);
				$cstIpi = preg_replace('/\D/', '', (string) ($item['cstIpi'] ?? ''));
				$mk->tagIPITrib((object) [
					'item' => $nItem,
					'CST'  => $cstIpi !== '' ? $cstIpi : '50',
					'vBC'  => $vProd,
					'pIPI' => round($vIPI / max($vProd, 0.01) * 100, 4),
					'vIPI' => $vIPI,
				]);
			}

			$vIpiDevol = round((float) ($item['valorIpiDevol'] ?? 0), 2);
			if ($vIpiDevol > 0) {
				$vIpiDevolTotal += $vIpiDevol;
				$mk->tagimpostoDevol((object) [
					'item'      => $nItem,
					'pDevol'    => 100.00,
					'vIPIDevol' => $vIpiDevol,
				]);
			}

			$vBcSt = round((float) ($item['baseIcmsSt'] ?? 0), 2);
			$vST   = round((float) ($item['valorIcmsSt'] ?? 0), 2);
			$vFcpSt = round((float) ($item['valorFcpSt'] ?? 0), 2);
			$vFcpStRet = round((float) ($item['valorFcpStRet'] ?? 0), 2);
			$vIcmsDeson = round((float) ($item['valorIcmsDesonerado'] ?? 0), 2);
			$vIcmsMonoRet = round((float) ($item['valorIcmsMonoRet'] ?? 0), 2);
			$vIcmsMonoReten = round((float) ($item['valorIcmsMonoReten'] ?? 0), 2);

			$vBcStTotal += $vBcSt;
			$vStTotal += $vST;
			$vFcpStTotal += $vFcpSt;
			$vFcpStRetTotal += $vFcpStRet;
			$vIcmsDesonTotal += $vIcmsDeson;
			$vIcmsMonoRetTotal += $vIcmsMonoRet;
			$vIcmsMonoRetenTotal += $vIcmsMonoReten;

			$pis = MontarPisCofinsItemNfe::montarPis($nItem, $item, $vProdLiquido, $qCom);
			$cofins = MontarPisCofinsItemNfe::montarCofins($nItem, $item, $vProdLiquido, $qCom);
			$vPisTotal += round((float) ($pis->vPIS ?? 0), 2);
			$vCofinsTotal += round((float) ($cofins->vCOFINS ?? 0), 2);

			$mk->tagPIS($pis);
			$mk->tagCOFINS($cofins);
		}

		// ── totais ────────────────────────────────────────────────────────────
		$vFrete   = $vFreteSomadoItens;
		$vSeg     = $vSegSomadoItens;
		$vDesc    = $vDescSomadoItens;
		$vOutro   = $vOutroSomadoItens;
		$vNF      = round(
			$vProdTotal - $vDesc - $vIcmsDesonDeduzidoTotal + $vStTotal + $vFcpStTotal + $vFrete + $vSeg + $vOutro + $vIpiTotal + $vIpiDevolTotal + $vIcmsMonoTotal + $vIcmsMonoRetenTotal,
			2
		);

		$icmsTotTag = [
			'vBC'        => round($vBcTotal, 2),
			'vICMS'      => round($vIcmsTotal, 2),
			'vICMSDeson' => round($vIcmsDesonTotal, 2),
			'vFCP'       => round($vFcpTotal, 2),
			'vBCST'      => round($vBcStTotal, 2),
			'vST'        => round($vStTotal, 2),
			'vFCPST'     => round($vFcpStTotal, 2),
			'vFCPSTRet'  => round($vFcpStRetTotal, 2),
			'vProd'      => round($vProdTotal, 2),
			'vFrete'     => $vFrete,
			'vSeg'       => $vSeg,
			'vDesc'      => $vDesc,
			'vII'        => 0,
			'vIPI'       => round($vIpiTotal, 2),
			'vIPIDevol'  => round($vIpiDevolTotal, 2),
			'vPIS'       => round($vPisTotal, 2),
			'vCOFINS'    => round($vCofinsTotal, 2),
			'vOutro'     => $vOutro,
			'vNF'        => $vNF,
			'vTotTrib'   => round($vTotTribTotal, 2),
		];
		if ($vFcpUfDestTotal > 0 || $vIcmsUfDestTotal > 0 || $vIcmsUfRemetTotal > 0) {
			$icmsTotTag['vFCPUFDest'] = round($vFcpUfDestTotal, 2);
			$icmsTotTag['vICMSUFDest'] = round($vIcmsUfDestTotal, 2);
			$icmsTotTag['vICMSUFRemet'] = round($vIcmsUfRemetTotal, 2);
		}
		if ($qBcMonoTotal > 0 || $vIcmsMonoTotal > 0) {
			$icmsTotTag['qBCMono'] = round($qBcMonoTotal, 4);
			$icmsTotTag['vICMSMono'] = round($vIcmsMonoTotal, 2);
		}
		if ($qBcMonoRetenTotal > 0 || $vIcmsMonoRetenTotal > 0) {
			$icmsTotTag['qBCMonoReten'] = round($qBcMonoRetenTotal, 4);
			$icmsTotTag['vICMSMonoReten'] = round($vIcmsMonoRetenTotal, 2);
		}
		if ($qBcMonoRetTotal > 0 || $vIcmsMonoRetTotal > 0) {
			$icmsTotTag['qBCMonoRet'] = round($qBcMonoRetTotal, 4);
			$icmsTotTag['vICMSMonoRet'] = round($vIcmsMonoRetTotal, 2);
		}
		$mk->tagICMSTot((object) $icmsTotTag);

		// ── transporte ───────────────────────────────────────────────────────
		$idDest = (int) ($ide['idDest'] ?? 1);
		$gruposTransp = self::montarGruposTransporte(
			is_array($transporte) ? $transporte : [],
			$vFrete,
			$idDest,
		);
		$mk->tagtransp($gruposTransp['transp']);
		if ($gruposTransp['transporta'] !== null) {
			$mk->tagtransporta($gruposTransp['transporta']);
		}
		if ($gruposTransp['veicTransp'] !== null) {
			$mk->tagveicTransp($gruposTransp['veicTransp']);
		}
		foreach ($gruposTransp['volumes'] as $vol) {
			$mk->tagvol($vol);
		}

		// ── pagamento ────────────────────────────────────────────────────────
		$mk->tagpag((object) []);
		$formasPag = $pagamento['formas'] ?? [['tPag' => '01', 'vPag' => $vNF]];
		// YA04 (card) obrigatório para cartão e meios eletrônicos (NT 2015.002 / 2023.004 / 2024.003)
		$tPagsComCard = ['03', '04', '15', '17'];
		foreach ($formasPag as $pag) {
			$tPagRaw = preg_replace('/\D/', '', (string) ($pag['tPag'] ?? '01'));
			$tPag = str_pad(substr((string) $tPagRaw, -2), 2, '0', STR_PAD_LEFT);
			$detPag = ['tPag' => $tPag];

			if ($tPag === '90') {
				$detPag['vPag'] = 0.0;
			} else {
				$detPag['indPag'] = (int) ($pag['indPag'] ?? 0);
				$detPag['vPag'] = (float) ($pag['vPag'] ?? $vNF);
			}

			if (in_array($tPag, $tPagsComCard, true)) {
				$cardRaw = $pag['card'] ?? null;
				if (is_object($cardRaw)) {
					$cardRaw = (array) $cardRaw;
				}
				$card = is_array($cardRaw) ? $cardRaw : [];
				$tpIntegra = (int) ($card['tpIntegra'] ?? 2);
				if ($tpIntegra !== 1) {
					$tpIntegra = 2;
				}
				// NFePHP só cria <card> se !empty(tpIntegra); string evita edge cases
				$detPag['tpIntegra'] = (string) $tpIntegra;

				if ($tpIntegra === 1) {
					if (!empty($card['CNPJ'])) {
						$detPag['CNPJ'] = preg_replace('/\D/', '', (string) $card['CNPJ']);
					}
					if (!empty($card['tBand'])) {
						$detPag['tBand'] = (string) $card['tBand'];
					}
					if (!empty($card['cAut'])) {
						$detPag['cAut'] = (string) $card['cAut'];
					}
				}
			}

			$mk->tagdetPag((object) $detPag);
		}

		// ── cobrança (fatura / duplicatas) ────────────────────────────────────
		$cobranca = $payloadNfe['cobranca'] ?? null;
		if (is_array($cobranca)) {
			$fat = $cobranca['fat'] ?? [];
			$duplicatas = $cobranca['duplicatas'] ?? [];
			if (is_array($fat) && is_array($duplicatas) && count($duplicatas) > 0) {
				$mk->tagfat((object) [
					'nFat' => (string) ($fat['nFat'] ?? $ide['nNF'] ?? '1'),
					'vOrig' => (float) ($fat['vOrig'] ?? $vNF),
					'vDesc' => (float) ($fat['vDesc'] ?? 0),
					'vLiq' => (float) ($fat['vLiq'] ?? $vNF),
				]);
				foreach ($duplicatas as $dup) {
					if (!is_array($dup)) {
						continue;
					}
					$mk->tagdup((object) [
						'nDup' => (string) ($dup['nDup'] ?? ''),
						'dVenc' => (string) ($dup['dVenc'] ?? ''),
						'vDup' => (float) ($dup['vDup'] ?? 0),
					]);
				}
			}
		}

		// ── informações adicionais ────────────────────────────────────────────
		if (!empty($infoAdic)) {
			$mk->taginfAdic((object) ['infCpl' => mb_substr((string) $infoAdic, 0, 2000)]);
		}

		// ── montar e assinar ─────────────────────────────────────────────────
		$xml = $mk->getXML();
		$erros = $mk->getErrors();
		if (!empty($erros)) {
			throw new \RuntimeException('Erros ao montar XML: ' . implode('; ', $erros));
		}

		$xml = MontarIbsCbsItemNfe::injetarNoXml($xml, $emitente, $itens, $configJson);

		$tools = SpedNfeFactory::criarTools($configJson, $pfxBase64, $senha);
		$tools->model($mod);
		$xmlAssinado = $tools->signNFe($xml);

		if (($configJson['validarXsdLocal'] ?? true) !== false) {
			ValidarXmlXsdNfe::validarSeDisponivel($xmlAssinado, 'nfe', $schema);
		}

		return [
			'xmlAssinado' => $xmlAssinado,
			'mod' => $mod,
		];
	}

	/**
	 * Gera PDF do DANFE a partir dos dados da NF-e, sem transmitir à SEFAZ.
	 *
	 * @param array<string, mixed> $configJson
	 * @param array<string, mixed> $payloadNfe
	 * @return array{pdfBase64: string, modelo: int}
	 */
	public static function previewDanfe(
		array $configJson,
		string $pfxBase64,
		string $senha,
		array $payloadNfe
	): array {
		$montagem = self::montarXmlAssinado($configJson, $pfxBase64, $senha, $payloadNfe);
		$danfe = DanfeService::gerar($montagem['xmlAssinado']);

		return [
			'pdfBase64' => $danfe['pdfBase64'],
			'modelo' => $danfe['modelo'] ?? $montagem['mod'],
		];
	}

	/**
	 * Emite uma NF-e com N itens reais (emissão de venda).
	 *
	 * @param array $configJson  Configuração sped-nfe (ambiente, UF, razão social, etc.)
	 * @param string $pfxBase64  Certificado A1 em base64
	 * @param string $senha      Senha do certificado
	 * @param array  $payloadNfe Payload completo: emitente, ide, destinatario, itens[], totais, pagamento
	 */
	public static function emitir(
		array $configJson,
		string $pfxBase64,
		string $senha,
		array $payloadNfe
	): array {
		$montagem = self::montarXmlAssinado($configJson, $pfxBase64, $senha, $payloadNfe);
		$xmlAssinado = $montagem['xmlAssinado'];
		$mod = $montagem['mod'];

		$tools = SpedNfeFactory::criarTools($configJson, $pfxBase64, $senha);
		$tools->model($mod);


		$idLote  = str_pad((string) random_int(1, 99999999), 15, '0', STR_PAD_LEFT);
		$retorno = $tools->sefazEnviaLote([$xmlAssinado], $idLote, 1);

		$std    = new Standardize($retorno);
		$resp   = $std->toStd();
		$cStatLote = (string) ($resp->cStat ?? '');
		$xMotivoLote = (string) ($resp->xMotivo ?? '');
		$cStat  = $cStatLote;
		$xMotivo = $xMotivoLote;
		$protocolo  = '';
		$chave      = '';
		$xmlAutorizado = '';

		$infProt = self::extrairInfProt($resp);
		if ($infProt !== null) {
			$cStat    = (string) ($infProt->cStat ?? $cStatLote);
			$xMotivo  = (string) ($infProt->xMotivo ?? $xMotivoLote);
			$protocolo = (string) ($infProt->nProt ?? '');
			$chave     = (string) ($infProt->chNFe ?? '');
		}

		if ($cStat === '100') {
			try {
				$xmlAutorizado = Complements::toAuthorize($xmlAssinado, $retorno);
			} catch (\Throwable $e) {
				$xmlAutorizado = $retorno;
			}
		}

		if ($chave === '' && preg_match('/Id="NFe(\d{44})"/', $xmlAssinado, $m)) {
			$chave = $m[1];
		}

		return [
			'xmlEnviado'  => $xmlAssinado,
			'xmlRetorno'  => $xmlAutorizado !== '' ? $xmlAutorizado : $retorno,
			'chave'       => $chave,
			'cStat'       => $cStat,
			'cStatLote'   => $cStatLote,
			'xMotivo'     => $xMotivo,
			'protocolo'   => $protocolo,
		];
	}

	/**
	 * Assina e transmite uma NFC-e de contingência já montada, sem remontar infNFe.
	 *
	 * @param array<string, mixed> $configJson
	 * @return array<string, string>
	 */
	public static function validarXmlContingenciaPreMontado(
		array $configJson,
		string $xml,
		string $chaveInformada
	): array {
		return self::validarXmlContingencia($configJson, $xml, $chaveInformada);
	}

	/**
	 * Assina e transmite uma NFC-e de contingência já montada, sem remontar infNFe.
	 *
	 * @param array<string, mixed> $configJson
	 * @return array<string, string>
	 */
	public static function transmitirXmlContingencia(
		array $configJson,
		string $pfxBase64,
		string $senha,
		string $xml,
		string $chaveInformada
	): array {
		$validacao = self::validarXmlContingencia(
			$configJson,
			$xml,
			$chaveInformada,
		);

		$tools = SpedNfeFactory::criarTools($configJson, $pfxBase64, $senha);
		$tools->model(65);
		$xmlAssinado = $tools->signNFe($xml);

		$validacaoAssinada = self::validarXmlContingencia(
			$configJson,
			$xmlAssinado,
			$validacao['chave'],
		);
		if (!hash_equals($validacao['hashInfNFe'], $validacaoAssinada['hashInfNFe'])) {
			throw new \RuntimeException('A assinatura modificou o conteúdo imutável de infNFe');
		}

		$idLote = str_pad((string) random_int(1, 99999999), 15, '0', STR_PAD_LEFT);
		$retorno = $tools->sefazEnviaLote([$xmlAssinado], $idLote, 1);
		$std = (new Standardize($retorno))->toStd();
		$cStatLote = (string) ($std->cStat ?? '');
		$xMotivoLote = (string) ($std->xMotivo ?? '');
		$cStat = $cStatLote;
		$xMotivo = $xMotivoLote;
		$protocolo = '';
		$chave = $validacao['chave'];
		$xmlAutorizado = '';

		$infProt = self::extrairInfProt($std);
		if ($infProt !== null) {
			$cStat = (string) ($infProt->cStat ?? $cStatLote);
			$xMotivo = (string) ($infProt->xMotivo ?? $xMotivoLote);
			$protocolo = (string) ($infProt->nProt ?? '');
			$chaveRetornada = preg_replace('/\D/', '', (string) ($infProt->chNFe ?? '')) ?? '';
			if ($chaveRetornada !== '' && $chaveRetornada !== $chave) {
				throw new \RuntimeException('SEFAZ retornou protocolo para chave divergente');
			}
		}

		if ($cStat === '100') {
			$xmlAutorizado = Complements::toAuthorize($xmlAssinado, $retorno);
		}

		return [
			'xmlAssinado' => $xmlAssinado,
			'xmlAutorizado' => $xmlAutorizado,
			'xmlRetorno' => $retorno,
			'chave' => $chave,
			'cStat' => $cStat,
			'cStatLote' => $cStatLote,
			'xMotivo' => $xMotivo,
			'protocolo' => $protocolo,
		];
	}

	/**
	 * @param array<string, mixed> $configJson
	 * @return array{chave: string, hashInfNFe: string}
	 */
	private static function validarXmlContingencia(
		array $configJson,
		string $xml,
		string $chaveInformada
	): array {
		if (trim($xml) === '') {
			throw new \InvalidArgumentException('XML de contingência obrigatório');
		}

		$anterior = libxml_use_internal_errors(true);
		$dom = new \DOMDocument();
		$carregado = $dom->loadXML($xml, LIBXML_NONET | LIBXML_NOBLANKS);
		libxml_clear_errors();
		libxml_use_internal_errors($anterior);
		if (!$carregado) {
			throw new \InvalidArgumentException('XML de contingência inválido');
		}

		$xpath = new \DOMXPath($dom);
		$xpath->registerNamespace('nfe', 'http://www.portalfiscal.inf.br/nfe');
		$infNFe = $xpath->query('//nfe:NFe/nfe:infNFe')->item(0);
		if (!$infNFe instanceof \DOMElement) {
			throw new \InvalidArgumentException('XML sem infNFe no leiaute oficial');
		}

		$id = $infNFe->getAttribute('Id');
		if (!preg_match('/^NFe(\d{44})$/', $id, $match)) {
			throw new \InvalidArgumentException('Id de infNFe inválido');
		}
		$chave = $match[1];
		$chavePayload = preg_replace('/\D/', '', $chaveInformada) ?? '';
		if ($chavePayload !== '' && $chavePayload !== $chave) {
			throw new \InvalidArgumentException('Chave informada diverge de infNFe/@Id');
		}
		if (substr($chave, 20, 2) !== '65') {
			throw new \InvalidArgumentException('Chave informada não pertence ao modelo 65');
		}

		$valor = static function (\DOMXPath $xpath, string $expressao): string {
			return trim((string) $xpath->evaluate("string($expressao)"));
		};
		if ($valor($xpath, '//nfe:infNFe/nfe:ide/nfe:mod') !== '65') {
			throw new \InvalidArgumentException('XML informado não é NFC-e modelo 65');
		}
		if ($valor($xpath, '//nfe:infNFe/nfe:ide/nfe:tpEmis') !== '9') {
			throw new \InvalidArgumentException('XML deve preservar tpEmis=9');
		}

		$ambienteXml = $valor($xpath, '//nfe:infNFe/nfe:ide/nfe:tpAmb');
		$ambienteConfig = (string) ($configJson['tpAmb'] ?? '');
		if (!in_array($ambienteXml, ['1', '2'], true) || $ambienteXml !== $ambienteConfig) {
			throw new \InvalidArgumentException('Ambiente do XML diverge da configuração');
		}

		$cnpjXml = preg_replace(
			'/\D/',
			'',
			$valor($xpath, '//nfe:infNFe/nfe:emit/nfe:CNPJ'),
		) ?? '';
		$cnpjConfig = preg_replace('/\D/', '', (string) ($configJson['cnpj'] ?? '')) ?? '';
		if (strlen($cnpjXml) !== 14 || $cnpjXml !== $cnpjConfig) {
			throw new \InvalidArgumentException('Emitente do XML diverge da configuração');
		}

		foreach ([
			'//nfe:infNFe/nfe:ide/nfe:dhEmi',
			'//nfe:infNFe/nfe:ide/nfe:dhCont',
			'//nfe:infNFe/nfe:emit/nfe:enderEmit',
			'//nfe:infNFe/nfe:det',
			'//nfe:infNFe/nfe:total/nfe:ICMSTot',
			'//nfe:infNFe/nfe:transp',
			'//nfe:infNFe/nfe:pag/nfe:detPag',
		] as $obrigatorio) {
			if ($xpath->query($obrigatorio)->length === 0) {
				throw new \InvalidArgumentException(
					'XML legado/incompleto requer revisão manual; campo ausente: ' . $obrigatorio,
				);
			}
		}

		$canonico = $infNFe->C14N(true, false);
		if (!is_string($canonico)) {
			throw new \RuntimeException('Não foi possível canonizar infNFe');
		}

		return [
			'chave' => $chave,
			'hashInfNFe' => hash('sha256', $canonico),
		];
	}

	/**
	 * @return array{cEAN: string, cEANTrib: string}
	 */
	private static function resolverGtin(?string $ean, ?string $eanTributavel): array
	{
		$ean = trim((string) ($ean ?? ''));
		$eanTributavel = trim((string) ($eanTributavel ?? ''));

		if ($ean === '' || strcasecmp($ean, 'SEM GTIN') === 0) {
			return ['cEAN' => 'SEM GTIN', 'cEANTrib' => 'SEM GTIN'];
		}

		$cEANTrib =
			$eanTributavel !== '' && strcasecmp($eanTributavel, 'SEM GTIN') !== 0
				? $eanTributavel
				: $ean;

		return ['cEAN' => $ean, 'cEANTrib' => $cEANTrib];
	}

	/**
	 * @param object $resp
	 */
	private static function extrairInfProt($resp): ?object
	{
		if (!isset($resp->protNFe)) {
			return null;
		}

		$protNFe = $resp->protNFe;
		if (is_array($protNFe)) {
			$protNFe = $protNFe[0] ?? null;
		}

		if ($protNFe === null) {
			return null;
		}

		if (isset($protNFe->infProt)) {
			return $protNFe->infProt;
		}

		return is_object($protNFe) ? $protNFe : null;
	}

	private static function normalizarIeEmitente(string $ie): string
	{
		$ie = trim($ie);
		if ($ie === '') {
			return '';
		}

		$upper = mb_strtoupper($ie);
		if ($upper === 'ISENTO' || $upper === 'ISENTA') {
			return 'ISENTO';
		}

		return preg_replace('/\D/', '', $ie) ?? '';
	}

	private static function normalizarIeDestinatario(int $indIEDest, mixed $ie): ?string
	{
		if ($indIEDest === 2 || $indIEDest === 9) {
			return null;
		}

		$texto = trim((string) $ie);
		if ($texto === '') {
			return null;
		}

		$upper = mb_strtoupper($texto);
		if ($upper === 'ISENTO' || $upper === 'ISENTA') {
			return 'ISENTO';
		}

		$digitos = preg_replace('/\D/', '', $texto);
		return ($digitos !== null && $digitos !== '') ? $digitos : null;
	}

	/**
	 * vFrete, vSeg, vDesc e vOutro no item não aceitam 0.00 no XSD — omitir quando zero.
	 */
	private static function anexarValoresComerciaisProd(
		object $prod,
		float $vFrete,
		float $vSeg,
		float $vDesc,
		float $vOutro,
	): object {
		if ($vFrete > 0) {
			$prod->vFrete = $vFrete;
		}
		if ($vSeg > 0) {
			$prod->vSeg = $vSeg;
		}
		if ($vDesc > 0) {
			$prod->vDesc = $vDesc;
		}
		if ($vOutro > 0) {
			$prod->vOutro = $vOutro;
		}

		return $prod;
	}

	/**
	 * @param array<int, array<string, mixed>> $itens
	 * @param array{frete: float, seguro: float, desconto: float, outrasDespesas: float} $totaisComerciais
	 * @return array<int, array<string, mixed>>
	 */
	private static function distribuirValoresComerciaisNosItens(
		array $itens,
		array $totaisComerciais
	): array {
		$quantidade = count($itens);
		if ($quantidade === 0) {
			return $itens;
		}

		$pesos = [];
		$pesoTotal = 0.0;
		foreach ($itens as $item) {
			$peso = round(
				(float) ($item['quantidade'] ?? 1) * (float) ($item['valorUnitario'] ?? 0),
				2
			);
			$pesos[] = $peso;
			$pesoTotal += $peso;
		}

		if ($pesoTotal <= 0) {
			$pesoTotal = (float) $quantidade;
			$pesos = array_fill(0, $quantidade, 1.0);
		}

		$resultado = [];
		$acumulado = [
			'frete' => 0.0,
			'seguro' => 0.0,
			'outrasDespesas' => 0.0,
		];
		$descontos = self::distribuirDescontoCombinado($itens, (float) ($totaisComerciais['desconto'] ?? 0));

		foreach ($itens as $indice => $item) {
			$isUltimo = $indice === $quantidade - 1;
			$proporcao = $pesos[$indice] / $pesoTotal;
			$valoresItem = [];

			foreach ($acumulado as $campo => $acumuladoCampo) {
				$totalCampo = (float) ($totaisComerciais[$campo] ?? 0);
				if ($totalCampo <= 0) {
					$valoresItem[$campo] = 0.0;
					continue;
				}

				$valor = $isUltimo
					? round($totalCampo - $acumuladoCampo, 2)
					: round($totalCampo * $proporcao, 2);
				$acumulado[$campo] = round($acumuladoCampo + $valor, 2);
				$valoresItem[$campo] = $valor;
			}

			$resultado[] = array_merge($item, [
				'vFrete' => $valoresItem['frete'],
				'vSeg' => $valoresItem['seguro'],
				'vDesc' => $descontos[$indice] ?? 0.0,
				'vOutro' => $valoresItem['outrasDespesas'],
			]);
		}

		return $resultado;
	}

	/**
	 * Soma o desconto explícito do item com a parcela do desconto global.
	 * O global é rateado pela capacidade restante e o último item elegível
	 * recebe o centavo de fechamento. Nenhuma linha ultrapassa o bruto.
	 *
	 * @param array<int, array<string, mixed>> $itens
	 * @return list<float>
	 */
	private static function distribuirDescontoCombinado(array $itens, float $descontoGlobal): array
	{
		$bases = [];
		$capacidadeTotal = 0.0;
		foreach ($itens as $item) {
			$bruto = round(
				(float) ($item['quantidade'] ?? 1) * (float) ($item['valorUnitario'] ?? 0),
				2
			);
			$explicito = round(max(0, (float) ($item['desconto'] ?? 0)), 2);
			if ($explicito > $bruto) {
				$explicito = $bruto;
			}
			$capacidade = round($bruto - $explicito, 2);
			$bases[] = [
				'bruto' => $bruto,
				'explicito' => $explicito,
				'capacidade' => $capacidade,
			];
			$capacidadeTotal = round($capacidadeTotal + $capacidade, 2);
		}

		$global = round(max(0, $descontoGlobal), 2);
		if ($global > $capacidadeTotal) {
			$global = $capacidadeTotal;
		}

		$ultimoElegivel = -1;
		foreach ($bases as $indice => $base) {
			if ($base['capacidade'] > 0) {
				$ultimoElegivel = $indice;
			}
		}

		$rateios = array_fill(0, count($bases), 0.0);
		if ($global > 0 && $capacidadeTotal > 0 && $ultimoElegivel >= 0) {
			$acumulado = 0.0;
			foreach ($bases as $indice => $base) {
				if ($base['capacidade'] <= 0) {
					continue;
				}
				if ($indice === $ultimoElegivel) {
					$rateios[$indice] = round($global - $acumulado, 2);
				} else {
					$valor = round($global * $base['capacidade'] / $capacidadeTotal, 2);
					$rateios[$indice] = min($valor, $base['capacidade']);
					$acumulado = round($acumulado + $rateios[$indice], 2);
				}
			}
			if ($rateios[$ultimoElegivel] > $bases[$ultimoElegivel]['capacidade']) {
				$rateios[$ultimoElegivel] = $bases[$ultimoElegivel]['capacidade'];
			}
			if ($rateios[$ultimoElegivel] < 0) {
				$rateios[$ultimoElegivel] = 0.0;
			}
		}

		$efetivos = [];
		foreach ($bases as $indice => $base) {
			$efetivo = round($base['explicito'] + $rateios[$indice], 2);
			$efetivos[] = min($efetivo, $base['bruto']);
		}

		return $efetivos;
	}

	/**
	 * Garante legenda legal do Simples Nacional nas informações complementares.
	 *
	 * @param list<array<string, mixed>> $itens
	 */
	private static function resolverInformacoesAdicionaisSimples(
		int $crt,
		string $infoAdic,
		array $itens
	): string {
		if (!in_array($crt, [1, 2, 4], true)) {
			return $infoAdic;
		}

		$texto = trim($infoAdic);
		$jaTemSimples = stripos($texto, 'SIMPLES NACIONAL') !== false;

		$temCreditoSn = false;
		foreach ($itens as $item) {
			$csosn = trim((string) ($item['csosn'] ?? ''));
			if ($csosn === '' && preg_match('/^[1259]\d{2}$/', trim((string) ($item['cst'] ?? '')))) {
				$csosn = trim((string) $item['cst']);
			}
			if (in_array($csosn, ['101', '201'], true)) {
				$temCreditoSn = true;
				break;
			}
		}

		$legenda = $temCreditoSn
			? 'DOCUMENTO EMITIDO POR ME OU EPP OPTANTE PELO SIMPLES NACIONAL'
			: 'DOCUMENTO EMITIDO POR ME OU EPP OPTANTE PELO SIMPLES NACIONAL. NAO GERA DIREITO A CREDITO FISCAL DE ICMS';

		if ($jaTemSimples) {
			return $texto;
		}

		return $texto === '' ? $legenda : rtrim($texto, " .;") . '. ' . $legenda;
	}

	/**
	 * Resolve vBC do ICMS por item (2 casas).
	 * Evita rejeição 531 quando baseIcms chega zerada/vazia e ao somar floats sem arredondar.
	 *
	 * @param array<string, mixed> $item
	 */
	public static function resolverBaseIcmsItem(array $item, float $vProdLiquido): float {
		$temBase = array_key_exists('baseIcms', $item)
			&& $item['baseIcms'] !== null
			&& $item['baseIcms'] !== '';
		if (!$temBase) {
			return round($vProdLiquido, 2);
		}
		$baseInformada = round((float) $item['baseIcms'], 2);
		if ($baseInformada <= 0) {
			return round($vProdLiquido, 2);
		}
		return $baseInformada;
	}

	/**
	 * Monta os campos do ICMSSN conforme o CSOSN informado.
	 *
	 * @param array<string, mixed> $item
	 */
	public static function montarTagIcmsSn(
		int $nItem,
		int $orig,
		string $csosn,
		array $item,
		float $vProd
	): object {
		$dados = [
			'item'  => $nItem,
			'orig'  => $orig,
			'CSOSN' => $csosn,
		];

		// Não usar aliquotaIcms aqui: no Simples ela não representa crédito SN.
		$pCredSN = self::resolverNumeroItem($item, ['pCredSN', 'aliquotaCreditoSn']);
		$vCredICMSSN = self::resolverNumeroItem($item, ['vCredICMSSN', 'valorCreditoIcmsSn']);

		if (in_array($csosn, ['101', '201'], true)) {
			if ($pCredSN === null && $vCredICMSSN !== null && $vProd > 0) {
				$pCredSN = round($vCredICMSSN / $vProd * 100, 4);
			}
			if ($pCredSN !== null && ($vCredICMSSN === null || $vCredICMSSN <= 0) && $vProd > 0) {
				$vCredICMSSN = round($vProd * $pCredSN / 100, 2);
			}
			if ($pCredSN !== null) {
				$dados['pCredSN'] = round($pCredSN, 4);
			}
			if ($vCredICMSSN !== null) {
				$dados['vCredICMSSN'] = round($vCredICMSSN, 2);
			}
		}

		if ($csosn === '500') {
			foreach ([
				'vBCSTRet' => ['vBCSTRet', 'baseIcmsStRet'],
				'pST' => ['pST', 'percentualSt'],
				'vICMSSubstituto' => ['vICMSSubstituto', 'valorIcmsSubstituto'],
				'vICMSSTRet' => ['vICMSSTRet', 'valorIcmsStRet'],
				'vBCFCPSTRet' => ['vBCFCPSTRet', 'baseFcpStRet'],
				'pFCPSTRet' => ['pFCPSTRet', 'aliquotaFcpStRet'],
				'vFCPSTRet' => ['vFCPSTRet', 'valorFcpStRet'],
			] as $campoXml => $aliases) {
				$valor = self::resolverNumeroItem($item, $aliases);
				if ($valor !== null) {
					$dados[$campoXml] = round($valor, $campoXml === 'pST' || $campoXml === 'pFCPSTRet' ? 4 : 2);
				}
			}
		}

		if (in_array($csosn, ['201', '202', '203', '900'], true)) {
			if ($csosn === '900') {
				$vBc900 = self::resolverNumeroItem($item, ['vBC', 'baseIcms']);
				$pIcms900 = self::resolverNumeroItem($item, ['pICMS', 'aliquotaIcms']);
				$vIcms900 = self::resolverNumeroItem($item, ['vICMS', 'valorIcms']);
				if ($vBc900 !== null && $vBc900 > 0) {
					$dados['modBC'] = (int) (self::resolverNumeroItem($item, ['modBC']) ?? 3);
					$dados['vBC'] = round($vBc900, 2);
					$pRedBc900 = self::resolverNumeroItem($item, ['pRedBC', 'percentualReducaoBc', 'percentualReducaoBcIcms']);
					if ($pRedBc900 !== null && $pRedBc900 > 0) {
						$dados['pRedBC'] = round($pRedBc900, 4);
					}
					$dados['pICMS'] = round($pIcms900 ?? 0.0, 4);
					$dados['vICMS'] = $vIcms900 !== null ? round($vIcms900, 2) : round($dados['vBC'] * $dados['pICMS'] / 100, 2);
				}
			}
			foreach ([
				'modBCST' => ['modBCST'],
				'pMVAST' => ['pMVAST', 'percentualMvaSt'],
				'pRedBCST' => ['pRedBCST', 'percentualReducaoBcSt'],
				'vBCST' => ['vBCST', 'baseIcmsSt'],
				'pICMSST' => ['pICMSST', 'aliquotaIcmsSt'],
				'vICMSST' => ['vICMSST', 'valorIcmsSt'],
				'vBCFCPST' => ['vBCFCPST', 'baseFcpSt'],
				'pFCPST' => ['pFCPST', 'aliquotaFcpSt'],
				'vFCPST' => ['vFCPST', 'valorFcpSt'],
			] as $campoXml => $aliases) {
				$valor = self::resolverNumeroItem($item, $aliases);
				if ($valor !== null) {
					$dados[$campoXml] = round($valor, $campoXml === 'modBCST' ? 0 : 2);
				}
			}
			if (!isset($dados['modBCST']) && (isset($dados['pMVAST']) || isset($dados['vBCST']) || isset($dados['vICMSST']))) {
				$dados['modBCST'] = 4;
			}
		}

		return (object) $dados;
	}

	/**
	 * Monta o grupo ICMS para Regime Normal (CRT = 3) cobrindo todos os CSTs:
	 * 00, 10, 20, 30, 40/41/50, 51, 60, 70, 90 e monofásicos 02, 15, 53, 61.
	 *
	 * @param array<string, mixed> $item
	 * @return array{
	 *   tag: object,
	 *   vBC: float,
	 *   vICMS: float,
	 *   vFCP: float,
	 *   vICMSDesonDeduzido: float,
	 *   qBCMono: float,
	 *   vICMSMono: float,
	 *   qBCMonoReten: float,
	 *   qBCMonoRet: float
	 * }
	 */
	public static function montarTagIcmsNormal(
		int $nItem,
		int $orig,
		string $cstIcms,
		array $item,
		float $vProdLiquido,
	): array {
		$tag = [
			'item' => $nItem,
			'orig' => $orig,
			'CST' => $cstIcms,
		];
		$vBC = 0.0;
		$vICMS = 0.0;
		$vFCP = 0.0;
		$vICMSDesonDeduzido = 0.0;
		$qBCMono = 0.0;
		$vICMSMono = 0.0;
		$qBCMonoReten = 0.0;
		$qBCMonoRet = 0.0;

		$anexarDesoneracao = static function (array &$destino, array $src) use (&$vICMSDesonDeduzido): void {
			$vDeson = self::resolverNumeroItem($src, ['vICMSDeson', 'valorIcmsDesonerado']);
			if ($vDeson !== null && $vDeson > 0) {
				$destino['vICMSDeson'] = round($vDeson, 2);
				if (isset($src['motDesICMS']) && $src['motDesICMS'] !== '' && $src['motDesICMS'] !== null) {
					$destino['motDesICMS'] = (int) $src['motDesICMS'];
				}
				if (isset($src['indDeduzDeson']) && $src['indDeduzDeson'] !== '' && $src['indDeduzDeson'] !== null) {
					$ind = (int) $src['indDeduzDeson'];
					$destino['indDeduzDeson'] = $ind;
					if ($ind === 1) {
						$vICMSDesonDeduzido = round($vDeson, 2);
					}
				}
			}
		};

		$anexarSt = static function (array &$destino, array $src): void {
			$mapaSt = [
				'modBCST' => ['modBCST'],
				'pMVAST' => ['pMVAST', 'percentualMvaSt'],
				'pRedBCST' => ['pRedBCST', 'percentualReducaoBcSt'],
				'vBCST' => ['vBCST', 'baseIcmsSt'],
				'pICMSST' => ['pICMSST', 'aliquotaIcmsSt'],
				'vICMSST' => ['vICMSST', 'valorIcmsSt'],
				'vBCFCPST' => ['vBCFCPST', 'baseFcpSt'],
				'pFCPST' => ['pFCPST', 'aliquotaFcpSt'],
				'vFCPST' => ['vFCPST', 'valorFcpSt'],
				'vICMSSTDeson' => ['vICMSSTDeson', 'valorIcmsStDesonerado'],
			];
			foreach ($mapaSt as $campoXml => $aliases) {
				$valor = self::resolverNumeroItem($src, $aliases);
				if ($valor !== null) {
					$precisao = in_array($campoXml, ['pMVAST', 'pRedBCST', 'pICMSST', 'pFCPST'], true)
						? 4
						: ($campoXml === 'modBCST' ? 0 : 2);
					$destino[$campoXml] = round($valor, $precisao);
				}
			}
			if (isset($src['motDesICMSST']) && $src['motDesICMSST'] !== '' && $src['motDesICMSST'] !== null) {
				$destino['motDesICMSST'] = (int) $src['motDesICMSST'];
			}
			if (!isset($destino['modBCST']) && (isset($destino['pMVAST']) || isset($destino['vBCST']) || isset($destino['vICMSST']))) {
				$destino['modBCST'] = 4;
			}
		};

		$anexarFcpProprio = static function (array &$destino, array $src, float $vBcRef) use (&$vFCP): void {
			$pFcp = self::resolverNumeroItem($src, ['pFCP', 'aliquotaFcp']);
			$vFcpItem = self::resolverNumeroItem($src, ['vFCP', 'valorFcp']);
			if ($pFcp !== null && $pFcp > 0) {
				$vBcFcp = self::resolverNumeroItem($src, ['vBCFCP', 'baseFcp']) ?? $vBcRef;
				$destino['vBCFCP'] = round($vBcFcp, 2);
				$destino['pFCP'] = round($pFcp, 4);
				$vFCP = $vFcpItem !== null ? round($vFcpItem, 2) : round($vBcFcp * $pFcp / 100, 2);
				$destino['vFCP'] = $vFCP;
			} elseif ($vFcpItem !== null && $vFcpItem > 0) {
				$vFCP = round($vFcpItem, 2);
				$destino['vFCP'] = $vFCP;
			}
		};

		if (in_array($cstIcms, ['40', '41', '50'], true)) {
			$anexarDesoneracao($tag, $item);
		} elseif ($cstIcms === '60') {
			foreach ([
				'vBCSTRet' => ['vBCSTRet', 'baseIcmsStRet'],
				'pST' => ['pST', 'percentualSt'],
				'vICMSSubstituto' => ['vICMSSubstituto', 'valorIcmsSubstituto'],
				'vICMSSTRet' => ['vICMSSTRet', 'valorIcmsStRet'],
				'vBCFCPSTRet' => ['vBCFCPSTRet', 'baseFcpStRet'],
				'pFCPSTRet' => ['pFCPSTRet', 'aliquotaFcpStRet'],
				'vFCPSTRet' => ['vFCPSTRet', 'valorFcpStRet'],
				'pRedBCEfet' => ['pRedBCEfet'],
				'vBCEfet' => ['vBCEfet'],
				'pICMSEfet' => ['pICMSEfet'],
				'vICMSEfet' => ['vICMSEfet'],
			] as $campoXml => $aliases) {
				$valor = self::resolverNumeroItem($item, $aliases);
				if ($valor !== null && $valor > 0) {
					$precisao = in_array($campoXml, ['pST', 'pFCPSTRet', 'pRedBCEfet', 'pICMSEfet'], true) ? 4 : 2;
					$tag[$campoXml] = round($valor, $precisao);
				}
			}
		} elseif ($cstIcms === '30') {
			$anexarSt($tag, $item);
			if (!isset($tag['modBCST'])) {
				$tag['modBCST'] = 4;
			}
			$tag['vBCST'] = $tag['vBCST'] ?? 0.0;
			$tag['pICMSST'] = $tag['pICMSST'] ?? 0.0;
			$tag['vICMSST'] = $tag['vICMSST'] ?? 0.0;
			$anexarDesoneracao($tag, $item);
		} elseif (in_array($cstIcms, ['02', '15', '53', '61'], true)) {
			$qCom = max(0.0, (float) ($item['quantidade'] ?? 0));
			if (in_array($cstIcms, ['02', '15', '53'], true)) {
				$qBCMono = round(self::resolverNumeroItem($item, ['qBCMono', 'quantidadeBcMono']) ?? $qCom, 4);
				$adRem = round(self::resolverNumeroItem($item, ['adRemICMS', 'aliquotaAdRemIcms']) ?? 0.0, 4);
				$vMonoCalc = round($qBCMono * $adRem, 2);
				$vICMSMono = round(self::resolverNumeroItem($item, ['vICMSMono', 'valorIcmsMono']) ?? $vMonoCalc, 2);
				if ($cstIcms === '53') {
					$pDifMono = self::resolverNumeroItem($item, ['pDif', 'percentualDiferimento']);
					if ($qBCMono > 0) {
						$tag['qBCMono'] = $qBCMono;
					}
					if ($adRem > 0) {
						$tag['adRemICMS'] = $adRem;
					}
					$vOpMono = round(self::resolverNumeroItem($item, ['vICMSMonoOp']) ?? $vMonoCalc, 2);
					if ($vOpMono > 0) {
						$tag['vICMSMonoOp'] = $vOpMono;
					}
					if ($pDifMono !== null && $pDifMono > 0) {
						$tag['pDif'] = round($pDifMono, 4);
						$vDifMono = round(self::resolverNumeroItem($item, ['vICMSMonoDif']) ?? ($vOpMono * $pDifMono / 100), 2);
						$tag['vICMSMonoDif'] = $vDifMono;
						$vICMSMono = round(max(0.0, $vOpMono - $vDifMono), 2);
					}
					$tag['vICMSMono'] = $vICMSMono;
				} else {
					$tag['qBCMono'] = $qBCMono;
					$tag['adRemICMS'] = $adRem;
					$tag['vICMSMono'] = $vICMSMono;
				}
				if ($cstIcms === '15') {
					$qBCMonoReten = round(self::resolverNumeroItem($item, ['qBCMonoReten', 'quantidadeBcMonoReten']) ?? $qCom, 4);
					$adRemReten = round(self::resolverNumeroItem($item, ['adRemICMSReten', 'aliquotaAdRemIcmsReten']) ?? 0.0, 4);
					$vMonoReten = round(self::resolverNumeroItem($item, ['vICMSMonoReten', 'valorIcmsMonoReten']) ?? ($qBCMonoReten * $adRemReten), 2);
					$tag['qBCMonoReten'] = $qBCMonoReten;
					$tag['adRemICMSReten'] = $adRemReten;
					$tag['vICMSMonoReten'] = $vMonoReten;
					$pRedAdRem = self::resolverNumeroItem($item, ['pRedAdRem']);
					if ($pRedAdRem !== null && $pRedAdRem > 0) {
						$tag['pRedAdRem'] = round($pRedAdRem, 4);
						$tag['motRedAdRem'] = (int) ($item['motRedAdRem'] ?? 9);
					}
				}
			} else {
				// CST 61: tributação monofásica cobrada anteriormente
				$qBCMonoRet = round(self::resolverNumeroItem($item, ['qBCMonoRet', 'quantidadeBcMonoRet']) ?? $qCom, 4);
				$adRemRet = round(self::resolverNumeroItem($item, ['adRemICMSRet', 'aliquotaAdRemIcmsRet']) ?? 0.0, 4);
				$vMonoRet = round(self::resolverNumeroItem($item, ['vICMSMonoRet', 'valorIcmsMonoRet']) ?? ($qBCMonoRet * $adRemRet), 2);
				$tag['qBCMonoRet'] = $qBCMonoRet;
				$tag['adRemICMSRet'] = $adRemRet;
				$tag['vICMSMonoRet'] = $vMonoRet;
			}
		} else {
			// CST 00, 10, 20, 51, 70, 90
			$pRedBC = self::resolverNumeroItem($item, ['pRedBC', 'percentualReducaoBc', 'percentualReducaoBcIcms']);
			$baseCalculoPadrao = $vProdLiquido;
			if ($pRedBC !== null && $pRedBC > 0 && $pRedBC < 100 && (!array_key_exists('baseIcms', $item) || $item['baseIcms'] === null || $item['baseIcms'] === '' || (float) $item['baseIcms'] <= 0)) {
				$baseCalculoPadrao = round($vProdLiquido * (1 - $pRedBC / 100), 2);
			}
			$vBC = self::resolverBaseIcmsItem($item, $baseCalculoPadrao);
			$pICMS = (float) ($item['aliquotaIcms'] ?? 0);
			$vICMS = array_key_exists('valorIcms', $item)
				&& $item['valorIcms'] !== null
				&& $item['valorIcms'] !== ''
				? round((float) $item['valorIcms'], 2)
				: round($vBC * $pICMS / 100, 2);
			if ($pICMS <= 0 && $vBC > 0 && $vICMS > 0) {
				$pICMS = round($vICMS / $vBC * 100, 4);
			}

			$tag['modBC'] = (int) (self::resolverNumeroItem($item, ['modBC']) ?? 3);

			if (in_array($cstIcms, ['20', '70'], true)) {
				$tag['pRedBC'] = round($pRedBC ?? 0.0, 4);
			} elseif (in_array($cstIcms, ['51', '90'], true) && $pRedBC !== null && $pRedBC > 0) {
				$tag['pRedBC'] = round($pRedBC, 4);
			}

			if ($cstIcms === '51') {
				$pDif = self::resolverNumeroItem($item, ['pDif', 'percentualDiferimento']);
				$vIcmsOp = round($vBC * $pICMS / 100, 2);
				$tag['vBC'] = $vBC;
				$tag['pICMS'] = $pICMS;
				if ($pDif !== null && $pDif > 0) {
					$vIcmsDif = round(self::resolverNumeroItem($item, ['vICMSDif', 'valorIcmsDiferido']) ?? ($vIcmsOp * $pDif / 100), 2);
					$vICMS = round(max(0.0, $vIcmsOp - $vIcmsDif), 2);
					$tag['vICMSOp'] = $vIcmsOp;
					$tag['pDif'] = round($pDif, 4);
					$tag['vICMSDif'] = $vIcmsDif;
				}
				$tag['vICMS'] = $vICMS;
			} else {
				$tag['vBC'] = $vBC;
				$tag['pICMS'] = $pICMS;
				$tag['vICMS'] = $vICMS;
			}

			$anexarFcpProprio($tag, $item, $vBC);

			if (in_array($cstIcms, ['10', '70', '90'], true)) {
				$anexarSt($tag, $item);
				if (in_array($cstIcms, ['10', '70'], true)) {
					$tag['modBCST'] = $tag['modBCST'] ?? 4;
					$tag['vBCST'] = $tag['vBCST'] ?? 0.0;
					$tag['pICMSST'] = $tag['pICMSST'] ?? 0.0;
					$tag['vICMSST'] = $tag['vICMSST'] ?? 0.0;
				}
			}

			if (in_array($cstIcms, ['20', '70', '90'], true)) {
				$anexarDesoneracao($tag, $item);
			}
		}

		return [
			'tag' => (object) $tag,
			'vBC' => round($vBC, 2),
			'vICMS' => round($vICMS, 2),
			'vFCP' => round($vFCP, 2),
			'vICMSDesonDeduzido' => round($vICMSDesonDeduzido, 2),
			'qBCMono' => round($qBCMono, 4),
			'vICMSMono' => round($vICMSMono, 2),
			'qBCMonoReten' => round($qBCMonoReten, 4),
			'qBCMonoRet' => round($qBCMonoRet, 4),
		];
	}

	/**
	 * Monta o grupo ICMSUFDest (DIFAL interestadual para consumidor final não contribuinte — EC 87/2015).
	 *
	 * @param array<string, mixed> $item
	 */
	public static function montarTagIcmsUfDest(int $nItem, array $item): ?object
	{
		$difal = is_array($item['icmsUfDest'] ?? null) ? $item['icmsUfDest'] : null;
		if ($difal === null) {
			return null;
		}

		$vBCUFDest = self::resolverNumeroItem($difal, ['vBCUFDest', 'baseCalculoUfDest']);
		$pICMSUFDest = self::resolverNumeroItem($difal, ['pICMSUFDest', 'aliquotaInternaUfDest']);
		$pICMSInter = self::resolverNumeroItem($difal, ['pICMSInter', 'aliquotaInterestadual']);
		if ($vBCUFDest === null || $vBCUFDest <= 0 || $pICMSUFDest === null || $pICMSInter === null) {
			return null;
		}

		$pICMSInterPart = self::resolverNumeroItem($difal, ['pICMSInterPart', 'percentualPartilha']) ?? 100.0;
		$pFCPUFDest = self::resolverNumeroItem($difal, ['pFCPUFDest', 'aliquotaFcpUfDest']) ?? 0.0;
		$vBCFCPUFDest = self::resolverNumeroItem($difal, ['vBCFCPUFDest', 'baseFcpUfDest']) ?? ($pFCPUFDest > 0 ? $vBCUFDest : null);
		$vFCPUFDest = self::resolverNumeroItem($difal, ['vFCPUFDest', 'valorFcpUfDest'])
			?? ($pFCPUFDest > 0 ? round(($vBCFCPUFDest ?? $vBCUFDest) * $pFCPUFDest / 100, 2) : 0.0);

		$diferencial = max(0.0, $pICMSUFDest - $pICMSInter);
		$vDifalTotal = round($vBCUFDest * $diferencial / 100, 2);
		$vICMSUFDest = self::resolverNumeroItem($difal, ['vICMSUFDest', 'valorIcmsUfDest'])
			?? round($vDifalTotal * $pICMSInterPart / 100, 2);
		$vICMSUFRemet = self::resolverNumeroItem($difal, ['vICMSUFRemet', 'valorIcmsUfRemet'])
			?? round(max(0.0, $vDifalTotal - $vICMSUFDest), 2);

		$tag = [
			'item' => $nItem,
			'vBCUFDest' => round($vBCUFDest, 2),
			'pFCPUFDest' => round($pFCPUFDest, 4),
			'pICMSUFDest' => round($pICMSUFDest, 4),
			'pICMSInter' => round($pICMSInter, 2),
			'pICMSInterPart' => round($pICMSInterPart, 4),
			'vFCPUFDest' => round($vFCPUFDest, 2),
			'vICMSUFDest' => round($vICMSUFDest, 2),
			'vICMSUFRemet' => round($vICMSUFRemet, 2),
		];
		if ($vBCFCPUFDest !== null && $vBCFCPUFDest > 0) {
			$tag['vBCFCPUFDest'] = round($vBCFCPUFDest, 2);
		}

		return (object) $tag;
	}

	/**
	 * Monta os grupos de transporte (<transp>, <transporta>, <veicTransp>, <vol>).
	 * Em operação interestadual (idDest === 2), remove automaticamente <veicTransp>
	 * para prevenir a rejeição SEFAZ 868 (Grupos Veículo Transporte e Reboque não devem ser informados).
	 *
	 * @param array<string, mixed> $transporte
	 * @return array{transp: object, transporta: ?object, veicTransp: ?object, volumes: list<object>}
	 */
	public static function montarGruposTransporte(
		array $transporte,
		float $vFrete,
		int $idDest,
	): array {
		$modFrete = (int) ($transporte['modFrete'] ?? 9);
		if ($vFrete > 0 && $modFrete === 9) {
			$modFrete = 0;
		}

		$transporta = null;
		$tRaw = is_array($transporte['transportadora'] ?? null)
			? $transporte['transportadora']
			: (is_array($transporte['transporta'] ?? null) ? $transporte['transporta'] : null);
		if ($tRaw !== null) {
			$doc = preg_replace('/\D/', '', (string) ($tRaw['cnpjcpf'] ?? $tRaw['CNPJ'] ?? $tRaw['CPF'] ?? '')) ?? '';
			$tObj = [];
			if (strlen($doc) === 14) {
				$tObj['CNPJ'] = $doc;
			} elseif (strlen($doc) === 11) {
				$tObj['CPF'] = $doc;
			}
			$xNome = trim((string) ($tRaw['razaosocial'] ?? $tRaw['xNome'] ?? ''));
			if ($xNome !== '') {
				$tObj['xNome'] = mb_substr($xNome, 0, 60);
			}
			$ie = preg_replace('/[^0-9A-Za-z]/', '', (string) ($tRaw['ie'] ?? $tRaw['IE'] ?? '')) ?? '';
			if ($ie !== '') {
				$tObj['IE'] = strtoupper($ie);
			}
			$xEnder = trim((string) ($tRaw['endereco'] ?? $tRaw['xEnder'] ?? ''));
			if ($xEnder !== '') {
				$tObj['xEnder'] = mb_substr($xEnder, 0, 60);
			}
			$xMun = trim((string) ($tRaw['municipio'] ?? $tRaw['xMun'] ?? ''));
			if ($xMun !== '') {
				$tObj['xMun'] = mb_substr($xMun, 0, 60);
			}
			$uf = strtoupper(substr(preg_replace('/[^A-Za-z]/', '', (string) ($tRaw['uf'] ?? $tRaw['UF'] ?? '')) ?? '', 0, 2));
			if (strlen($uf) === 2) {
				$tObj['UF'] = $uf;
			}
			if (!empty($tObj)) {
				$transporta = (object) $tObj;
			}
		}

		$veicTransp = null;
		// Rejeição SEFAZ 868: não informar <veicTransp> em operações interestaduais (idDest === 2).
		if ($idDest !== 2) {
			$vRaw = is_array($transporte['veiculo'] ?? null)
				? $transporte['veiculo']
				: (is_array($transporte['veicTransp'] ?? null) ? $transporte['veicTransp'] : null);
			if ($vRaw !== null) {
				$placa = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) ($vRaw['placa'] ?? '')) ?? '');
				$ufVeic = strtoupper(substr(preg_replace('/[^A-Za-z]/', '', (string) ($vRaw['uf'] ?? $vRaw['UF'] ?? '')) ?? '', 0, 2));
				if (strlen($placa) === 7 && strlen($ufVeic) === 2) {
					$vObj = [
						'placa' => $placa,
						'UF' => $ufVeic,
					];
					$rntc = trim((string) ($vRaw['rntc'] ?? $vRaw['RNTC'] ?? ''));
					if ($rntc !== '') {
						$vObj['RNTC'] = mb_substr($rntc, 0, 20);
					}
					$veicTransp = (object) $vObj;
				}
			}
		}

		$volumes = [];
		$volsRaw = is_array($transporte['volumes'] ?? null) ? $transporte['volumes'] : [];
		foreach ($volsRaw as $idxVol => $vol) {
			if (!is_array($vol)) {
				continue;
			}
			$volObj = ['item' => $idxVol + 1];
			if (isset($vol['qVol']) || isset($vol['quantidade'])) {
				$qVol = (int) ($vol['qVol'] ?? $vol['quantidade']);
				if ($qVol > 0) {
					$volObj['qVol'] = $qVol;
				}
			}
			foreach ([
				'esp' => ['esp', 'especie'],
				'marca' => ['marca'],
				'nVol' => ['nVol', 'numeracao'],
			] as $xmlKey => $aliases) {
				foreach ($aliases as $alias) {
					$val = trim((string) ($vol[$alias] ?? ''));
					if ($val !== '') {
						$volObj[$xmlKey] = mb_substr($val, 0, 60);
						break;
					}
				}
			}
			$pesoL = self::resolverNumeroItem($vol, ['pesoL', 'pesoLiquido']);
			if ($pesoL !== null && $pesoL > 0) {
				$volObj['pesoL'] = round($pesoL, 3);
			}
			$pesoB = self::resolverNumeroItem($vol, ['pesoB', 'pesoBruto']);
			if ($pesoB !== null && $pesoB > 0) {
				$volObj['pesoB'] = round($pesoB, 3);
			}
			if (count($volObj) > 1) {
				$volumes[] = (object) $volObj;
			}
		}

		return [
			'transp' => (object) ['modFrete' => $modFrete],
			'transporta' => $transporta,
			'veicTransp' => $veicTransp,
			'volumes' => $volumes,
		];
	}

	/**
	 * @param array<string, mixed> $item
	 * @param list<string> $chaves
	 */
	private static function resolverNumeroItem(array $item, array $chaves): ?float
	{
		foreach ($chaves as $chave) {
			if (!array_key_exists($chave, $item) || $item[$chave] === null || $item[$chave] === '') {
				continue;
			}
			return (float) $item[$chave];
		}

		return null;
	}
}
