<?php

declare(strict_types=1);

namespace MaisGestao\NfeGateway\Fiscal;

/**
 * Monta e injeta o grupo IBSCBS (NT 2025.002 / LC 214) no XML da NF-e/NFC-e.
 *
 * O sped-nfe local ainda não expõe tagIBSCBS; a injeção ocorre após Make::getXML().
 * Simples Nacional (CRT 1/2/4): não injeta, salvo quando o item já traz valoresOficiais da calculadora RTC.
 * Schema PL_009_V4 (e anteriores): não injeta — o XSD rejeita IBSCBS/IBSCBSTot.
 * Somente PL_010+ (NT 2025.002) aceita esses grupos na ordem correta.
 */
final class MontarIbsCbsItemNfe
{
	/** CSTs que exigem gIBSCBS com vBC/alíquotas (flags do catálogo oficial). */
	private const CST_COM_GIBSCBS = ['000', '200', '220', '222', '510', '515', '550', '830'];

	/** CSTs com ind_gRed = 1: gRed obrigatório mesmo com pRedAliq = 0. */
	private const CST_COM_GRED = ['200', '515'];

	/**
	 * @param array<string, mixed> $emitente
	 * @param list<array<string, mixed>> $itens
	 * @param array<string, mixed> $configJson config sped-nfe (schemes/schema)
	 */
	public static function injetarNoXml(
		string $xml,
		array $emitente,
		array $itens,
		array $configJson = [],
	): string {
		$crt = (int) ($emitente['crt'] ?? 3);
		$possuiCalculoOficial = false;
		foreach ($itens as $itemChecagem) {
			if (
				is_array($itemChecagem)
				&& is_array($itemChecagem['ibsCbs'] ?? null)
				&& is_array($itemChecagem['ibsCbs']['valoresOficiais'] ?? null)
			) {
				$possuiCalculoOficial = true;
				break;
			}
		}
		if (in_array($crt, [1, 2, 4], true) && !$possuiCalculoOficial) {
			return $xml;
		}

		if (!self::schemaSuportaIbsCbs($configJson)) {
			return $xml;
		}

		$dom = new \DOMDocument('1.0', 'UTF-8');
		$dom->preserveWhiteSpace = false;
		$dom->formatOutput = false;
		if (!$dom->loadXML($xml)) {
			throw new \RuntimeException('XML inválido ao injetar IBSCBS');
		}

		$xpath = new \DOMXPath($dom);
		$xpath->registerNamespace('nfe', 'http://www.portalfiscal.inf.br/nfe');

		$totais = [
			'vBCIBSCBS' => 0.0,
			'vDifIbsUf' => 0.0,
			'vIBSUF' => 0.0,
			'vDifIbsMun' => 0.0,
			'vIBSMun' => 0.0,
			'vIBS' => 0.0,
			'vCredPresIbs' => 0.0,
			'vDifCbs' => 0.0,
			'vCBS' => 0.0,
			'vCredPresCbs' => 0.0,
			'vIBSMono' => 0.0,
			'vCBSMono' => 0.0,
		];
		$algumInjetado = false;

		$dets = $xpath->query('//nfe:infNFe/nfe:det');
		if ($dets === false) {
			return $xml;
		}

		foreach ($dets as $indice => $det) {
			/** @var \DOMElement $det */
			$item = $itens[$indice] ?? null;
			if (!is_array($item)) {
				continue;
			}

			$ibs = $item['ibsCbs'] ?? null;
			if (!is_array($ibs)) {
				continue;
			}

			$cst = self::normalizarCst($ibs['cst'] ?? null);
			$cClassTrib = self::normalizarClassTrib($ibs['cClassTrib'] ?? null);
			if ($cst === null || $cClassTrib === null) {
				continue;
			}

			$impostoNodes = $xpath->query('./nfe:imposto', $det);
			if ($impostoNodes === false || $impostoNodes->length === 0) {
				continue;
			}
			/** @var \DOMElement $imposto */
			$imposto = $impostoNodes->item(0);

			// Evita duplicar se já existir
			$existente = $xpath->query('./nfe:IBSCBS', $imposto);
			if ($existente !== false && $existente->length > 0) {
				continue;
			}

			$vProd = self::resolverBaseCalculo($item, $xpath, $det);
			$pIbs = self::paraFloat($ibs['aliquotaIbs'] ?? $ibs['aliquotaibs'] ?? 0);
			$pIbsUf = array_key_exists('aliquotaIbsUf', $ibs) && $ibs['aliquotaIbsUf'] !== null && $ibs['aliquotaIbsUf'] !== ''
				? self::paraFloat($ibs['aliquotaIbsUf'])
				: $pIbs;
			$pIbsMun = array_key_exists('aliquotaIbsMun', $ibs) && $ibs['aliquotaIbsMun'] !== null && $ibs['aliquotaIbsMun'] !== ''
				? self::paraFloat($ibs['aliquotaIbsMun'])
				: 0.0;
			$pCbs = self::paraFloat($ibs['aliquotaCbs'] ?? $ibs['aliquotacbs'] ?? 0);

			$gRed = is_array($ibs['gRed'] ?? null) ? $ibs['gRed'] : null;
			$gDif = is_array($ibs['gDif'] ?? null) ? $ibs['gDif'] : null;
			$gCredPres = is_array($ibs['gCredPres'] ?? null) ? $ibs['gCredPres'] : null;
			$gTribRegular = is_array($ibs['gTribRegular'] ?? null) ? $ibs['gTribRegular'] : null;
			$gMono = is_array($ibs['gIBSCBSMono'] ?? null) ? $ibs['gIBSCBSMono'] : null;
			$cstExigeGRed = in_array($cst, self::CST_COM_GRED, true);

			$pRedIbsUf = $gRed !== null
				? self::paraFloat($gRed['pRedAliqIbsUf'] ?? 0)
				: self::paraFloat(
					$ibs['percentualReducaoIbsUf']
						?? $ibs['percentualReducaoIbs']
						?? 0,
				);
			$pRedIbsMun = $gRed !== null
				? self::paraFloat($gRed['pRedAliqIbsMun'] ?? 0)
				: self::paraFloat(
					$ibs['percentualReducaoIbsMun']
						?? $ibs['percentualReducaoIbs']
						?? 0,
				);
			$pRedCbs = $gRed !== null
				? self::paraFloat($gRed['pRedAliqCbs'] ?? 0)
				: self::paraFloat($ibs['percentualReducaoCbs'] ?? 0);

			$oficiais = is_array($ibs['valoresOficiais'] ?? null) ? $ibs['valoresOficiais'] : null;
			if ($oficiais !== null) {
				$vProd = self::paraFloat($oficiais['vBC'] ?? $vProd);
				$pIbsUf = self::paraFloat($oficiais['pIBSUF'] ?? $pIbsUf);
				$pIbsMun = self::paraFloat($oficiais['pIBSMun'] ?? $pIbsMun);
				$pCbs = self::paraFloat($oficiais['pCBS'] ?? $pCbs);
				$pRedIbsUf = self::paraFloat($oficiais['pRedAliqIbsUf'] ?? $pRedIbsUf);
				$pRedIbsMun = self::paraFloat($oficiais['pRedAliqIbsMun'] ?? $pRedIbsMun);
				$pRedCbs = self::paraFloat($oficiais['pRedAliqCbs'] ?? $pRedCbs);
				$pEfetIbsUf = self::paraFloat($oficiais['pAliqEfetIbsUf'] ?? $pIbsUf);
				$pEfetIbsMun = self::paraFloat($oficiais['pAliqEfetIbsMun'] ?? $pIbsMun);
				$pEfetCbs = self::paraFloat($oficiais['pAliqEfetCbs'] ?? $pCbs);
				$pDifIbsUf = 0.0;
				$pDifIbsMun = 0.0;
				$pDifCbs = 0.0;
				$vDifIbsUf = 0.0;
				$vDifIbsMun = 0.0;
				$vDifCbs = 0.0;
				$vIbsUf = self::paraFloat($oficiais['vIBSUF'] ?? 0);
				$vIbsMun = self::paraFloat($oficiais['vIBSMun'] ?? 0);
				$vIbs = self::paraFloat($oficiais['vIBS'] ?? ($vIbsUf + $vIbsMun));
				$vCbs = self::paraFloat($oficiais['vCBS'] ?? 0);
			} else {
				$pEfetIbsUf = $pRedIbsUf > 0 ? round($pIbsUf * (1 - $pRedIbsUf / 100), 4) : $pIbsUf;
				$pEfetIbsMun = $pRedIbsMun > 0 ? round($pIbsMun * (1 - $pRedIbsMun / 100), 4) : $pIbsMun;
				$pEfetCbs = $pRedCbs > 0 ? round($pCbs * (1 - $pRedCbs / 100), 4) : $pCbs;

				$pDifIbsUf = $gDif !== null ? self::paraFloat($gDif['pDifIbsUf'] ?? 0) : 0.0;
				$pDifIbsMun = $gDif !== null ? self::paraFloat($gDif['pDifIbsMun'] ?? 0) : 0.0;
				$pDifCbs = $gDif !== null ? self::paraFloat($gDif['pDifCbs'] ?? 0) : 0.0;

				$vBrutoIbsUf = round($vProd * $pEfetIbsUf / 100, 2);
				$vDifIbsUf = $pDifIbsUf > 0 ? round($vBrutoIbsUf * $pDifIbsUf / 100, 2) : 0.0;
				$vIbsUf = round(max(0.0, $vBrutoIbsUf - $vDifIbsUf), 2);

				$vBrutoIbsMun = round($vProd * $pEfetIbsMun / 100, 2);
				$vDifIbsMun = $pDifIbsMun > 0 ? round($vBrutoIbsMun * $pDifIbsMun / 100, 2) : 0.0;
				$vIbsMun = round(max(0.0, $vBrutoIbsMun - $vDifIbsMun), 2);

				$vIbs = round($vIbsUf + $vIbsMun, 2);

				$vBrutoCbs = round($vProd * $pEfetCbs / 100, 2);
				$vDifCbs = $pDifCbs > 0 ? round($vBrutoCbs * $pDifCbs / 100, 2) : 0.0;
				$vCbs = round(max(0.0, $vBrutoCbs - $vDifCbs), 2);
			}

			$ns = $imposto->namespaceURI ?: 'http://www.portalfiscal.inf.br/nfe';
			$ibsCbs = $dom->createElementNS($ns, 'IBSCBS');
			$ibsCbs->appendChild($dom->createElementNS($ns, 'CST', $cst));
			$ibsCbs->appendChild($dom->createElementNS($ns, 'cClassTrib', $cClassTrib));

			if ($cst === '620' && $gMono !== null) {
				$qBcMono = self::paraFloat($gMono['qBCMono'] ?? 0);
				$adRemIbs = self::paraFloat($gMono['adRemIBS'] ?? 0);
				$adRemCbs = self::paraFloat($gMono['adRemCBS'] ?? 0);
				$vIbsMono = round($qBcMono * $adRemIbs, 2);
				$vCbsMono = round($qBcMono * $adRemCbs, 2);

				$monoEl = $dom->createElementNS($ns, 'gIBSCBSMono');
				$gMonoPadrao = $dom->createElementNS($ns, 'gMonoPadrao');
				$gMonoPadrao->appendChild($dom->createElementNS($ns, 'qBCMono', self::fmt4($qBcMono)));
				$gMonoPadrao->appendChild($dom->createElementNS($ns, 'adRemIBS', self::fmt4($adRemIbs)));
				$gMonoPadrao->appendChild($dom->createElementNS($ns, 'adRemCBS', self::fmt4($adRemCbs)));
				$gMonoPadrao->appendChild($dom->createElementNS($ns, 'vIBSMono', self::fmt2($vIbsMono)));
				$gMonoPadrao->appendChild($dom->createElementNS($ns, 'vCBSMono', self::fmt2($vCbsMono)));
				$monoEl->appendChild($gMonoPadrao);
				$monoEl->appendChild($dom->createElementNS($ns, 'vTotIBSMonoItem', self::fmt2($vIbsMono)));
				$monoEl->appendChild($dom->createElementNS($ns, 'vTotCBSMonoItem', self::fmt2($vCbsMono)));
				$ibsCbs->appendChild($monoEl);

				$totais['vIBSMono'] += $vIbsMono;
				$totais['vCBSMono'] += $vCbsMono;
			} elseif (in_array($cst, self::CST_COM_GIBSCBS, true)) {
				$g = $dom->createElementNS($ns, 'gIBSCBS');
				$g->appendChild($dom->createElementNS($ns, 'vBC', self::fmt2($vProd)));

				$gUf = $dom->createElementNS($ns, 'gIBSUF');
				$gUf->appendChild($dom->createElementNS($ns, 'pIBSUF', self::fmt4($pIbsUf)));
				if ($pDifIbsUf > 0) {
					$elDifUf = $dom->createElementNS($ns, 'gDif');
					$elDifUf->appendChild($dom->createElementNS($ns, 'pDif', self::fmt4($pDifIbsUf)));
					$elDifUf->appendChild($dom->createElementNS($ns, 'vDif', self::fmt2($vDifIbsUf)));
					$gUf->appendChild($elDifUf);
				}
				if ($pRedIbsUf > 0 || $cstExigeGRed) {
					$elRedUf = $dom->createElementNS($ns, 'gRed');
					$elRedUf->appendChild($dom->createElementNS($ns, 'pRedAliq', self::fmt4($pRedIbsUf)));
					$elRedUf->appendChild($dom->createElementNS($ns, 'pAliqEfet', self::fmt4($pEfetIbsUf)));
					$gUf->appendChild($elRedUf);
				}
				$gUf->appendChild($dom->createElementNS($ns, 'vIBSUF', self::fmt2($vIbsUf)));
				$g->appendChild($gUf);

				$gMun = $dom->createElementNS($ns, 'gIBSMun');
				$gMun->appendChild($dom->createElementNS($ns, 'pIBSMun', self::fmt4($pIbsMun)));
				if ($pDifIbsMun > 0) {
					$elDifMun = $dom->createElementNS($ns, 'gDif');
					$elDifMun->appendChild($dom->createElementNS($ns, 'pDif', self::fmt4($pDifIbsMun)));
					$elDifMun->appendChild($dom->createElementNS($ns, 'vDif', self::fmt2($vDifIbsMun)));
					$gMun->appendChild($elDifMun);
				}
				if ($pRedIbsMun > 0 || $cstExigeGRed) {
					$elRedMun = $dom->createElementNS($ns, 'gRed');
					$elRedMun->appendChild($dom->createElementNS($ns, 'pRedAliq', self::fmt4($pRedIbsMun)));
					$elRedMun->appendChild($dom->createElementNS($ns, 'pAliqEfet', self::fmt4($pEfetIbsMun)));
					$gMun->appendChild($elRedMun);
				}
				$gMun->appendChild($dom->createElementNS($ns, 'vIBSMun', self::fmt2($vIbsMun)));
				$g->appendChild($gMun);

				$g->appendChild($dom->createElementNS($ns, 'vIBS', self::fmt2($vIbs)));

				$gCbs = $dom->createElementNS($ns, 'gCBS');
				$gCbs->appendChild($dom->createElementNS($ns, 'pCBS', self::fmt4($pCbs)));
				if ($pDifCbs > 0) {
					$elDifCbs = $dom->createElementNS($ns, 'gDif');
					$elDifCbs->appendChild($dom->createElementNS($ns, 'pDif', self::fmt4($pDifCbs)));
					$elDifCbs->appendChild($dom->createElementNS($ns, 'vDif', self::fmt2($vDifCbs)));
					$gCbs->appendChild($elDifCbs);
				}
				if ($pRedCbs > 0 || $cstExigeGRed) {
					$elRedCbs = $dom->createElementNS($ns, 'gRed');
					$elRedCbs->appendChild($dom->createElementNS($ns, 'pRedAliq', self::fmt4($pRedCbs)));
					$elRedCbs->appendChild($dom->createElementNS($ns, 'pAliqEfet', self::fmt4($pEfetCbs)));
					$gCbs->appendChild($elRedCbs);
				}
				$gCbs->appendChild($dom->createElementNS($ns, 'vCBS', self::fmt2($vCbs)));
				$g->appendChild($gCbs);

				if ($gTribRegular !== null && !empty($gTribRegular['cstReg']) && !empty($gTribRegular['cClassTribReg'])) {
					$pRegUf = self::paraFloat($gTribRegular['pAliqEfetRegIbsUf'] ?? 0);
					$pRegMun = self::paraFloat($gTribRegular['pAliqEfetRegIbsMun'] ?? 0);
					$pRegCbs = self::paraFloat($gTribRegular['pAliqEfetRegCbs'] ?? 0);
					$elReg = $dom->createElementNS($ns, 'gTribRegular');
					$elReg->appendChild($dom->createElementNS($ns, 'CSTReg', (string) $gTribRegular['cstReg']));
					$elReg->appendChild($dom->createElementNS($ns, 'cClassTribReg', (string) $gTribRegular['cClassTribReg']));
					$elReg->appendChild($dom->createElementNS($ns, 'pAliqEfetRegIBSUF', self::fmt4($pRegUf)));
					$elReg->appendChild($dom->createElementNS($ns, 'vTribRegIBSUF', self::fmt2(round($vProd * $pRegUf / 100, 2))));
					$elReg->appendChild($dom->createElementNS($ns, 'pAliqEfetRegIBSMun', self::fmt4($pRegMun)));
					$elReg->appendChild($dom->createElementNS($ns, 'vTribRegIBSMun', self::fmt2(round($vProd * $pRegMun / 100, 2))));
					$elReg->appendChild($dom->createElementNS($ns, 'pAliqEfetRegCBS', self::fmt4($pRegCbs)));
					$elReg->appendChild($dom->createElementNS($ns, 'vTribRegCBS', self::fmt2(round($vProd * $pRegCbs / 100, 2))));
					$g->appendChild($elReg);
				}

				if ($gCredPres !== null) {
					$cCredPres = trim((string) ($gCredPres['cCredPres'] ?? ''));
					$pCredIbs = self::paraFloat($gCredPres['pCredPresIbs'] ?? 0);
					$pCredCbs = self::paraFloat($gCredPres['pCredPresCbs'] ?? 0);
					if ($cCredPres !== '' && $pCredIbs > 0) {
						$vCredIbs = round($vProd * $pCredIbs / 100, 2);
						$elCredIbs = $dom->createElementNS($ns, 'gIBSCredPres');
						$elCredIbs->appendChild($dom->createElementNS($ns, 'cCredPres', $cCredPres));
						$elCredIbs->appendChild($dom->createElementNS($ns, 'pCredPres', self::fmt4($pCredIbs)));
						$elCredIbs->appendChild($dom->createElementNS($ns, 'vCredPres', self::fmt2($vCredIbs)));
						$g->appendChild($elCredIbs);
						$totais['vCredPresIbs'] += $vCredIbs;
					}
					if ($cCredPres !== '' && $pCredCbs > 0) {
						$vCredCbs = round($vProd * $pCredCbs / 100, 2);
						$elCredCbs = $dom->createElementNS($ns, 'gCBSCredPres');
						$elCredCbs->appendChild($dom->createElementNS($ns, 'cCredPres', $cCredPres));
						$elCredCbs->appendChild($dom->createElementNS($ns, 'pCredPres', self::fmt4($pCredCbs)));
						$elCredCbs->appendChild($dom->createElementNS($ns, 'vCredPres', self::fmt2($vCredCbs)));
						$g->appendChild($elCredCbs);
						$totais['vCredPresCbs'] += $vCredCbs;
					}
				}

				$ibsCbs->appendChild($g);

				$totais['vBCIBSCBS'] += $vProd;
				$totais['vDifIbsUf'] += $vDifIbsUf;
				$totais['vIBSUF'] += $vIbsUf;
				$totais['vDifIbsMun'] += $vDifIbsMun;
				$totais['vIBSMun'] += $vIbsMun;
				$totais['vIBS'] += $vIbs;
				$totais['vDifCbs'] += $vDifCbs;
				$totais['vCBS'] += $vCbs;
			}

			// PL_010b: COFINS → COFINSST? → ICMSUFDest? → IS? → IBSCBS
			self::inserirAposUltimoGrupoImposto($imposto, $ibsCbs);
			$algumInjetado = true;
		}

		if ($algumInjetado) {
			self::injetarTotais($dom, $xpath, $totais);
		}

		$resultado = $dom->saveXML();
		if ($resultado === false) {
			throw new \RuntimeException('Falha ao serializar XML com IBSCBS');
		}

		return $resultado;
	}

	/**
	 * PL_010+ (NT 2025.002). PL_009_V4 rejeita IBSCBS no XSD.
	 *
	 * @param array<string, mixed> $configJson
	 */
	public static function schemaSuportaIbsCbs(array $configJson): bool
	{
		$schema = (string) ($configJson['schemes'] ?? $configJson['schema'] ?? '');
		return (bool) preg_match('/PL_010/i', $schema);
	}

	/**
	 * Insere IBSCBS após COFINS/COFINSST/ICMSUFDest/IS (ordem PL_010b).
	 */
	private static function inserirAposUltimoGrupoImposto(
		\DOMElement $imposto,
		\DOMElement $ibsCbs,
	): void {
		$ordemAposCofins = ['COFINSST', 'ICMSUFDest', 'IS'];
		$ancoragem = null;
		foreach ($imposto->childNodes as $filho) {
			if (!$filho instanceof \DOMElement) {
				continue;
			}
			$local = $filho->localName ?: $filho->nodeName;
			if ($local === 'COFINS' || in_array($local, $ordemAposCofins, true)) {
				$ancoragem = $filho;
			}
		}

		if ($ancoragem !== null && $ancoragem->nextSibling !== null) {
			$imposto->insertBefore($ibsCbs, $ancoragem->nextSibling);
			return;
		}
		if ($ancoragem !== null) {
			$imposto->appendChild($ibsCbs);
			return;
		}

		$imposto->appendChild($ibsCbs);
	}

	/**
	 * @param array{vBCIBSCBS: float, vIBSUF: float, vIBSMun: float, vIBS: float, vCBS: float} $totais
	 */
	private static function injetarTotais(\DOMDocument $dom, \DOMXPath $xpath, array $totais): void
	{
		$totalNodes = $xpath->query('//nfe:infNFe/nfe:total');
		if ($totalNodes === false || $totalNodes->length === 0) {
			return;
		}
		/** @var \DOMElement $total */
		$total = $totalNodes->item(0);

		$existente = $xpath->query('./nfe:IBSCBSTot', $total);
		if ($existente !== false && $existente->length > 0) {
			return;
		}

		$ns = $total->namespaceURI ?: 'http://www.portalfiscal.inf.br/nfe';
		$zero = self::fmt2(0.0);
		$ibsTot = $dom->createElementNS($ns, 'IBSCBSTot');
		$ibsTot->appendChild($dom->createElementNS($ns, 'vBCIBSCBS', self::fmt2($totais['vBCIBSCBS'])));

		// PL_010 / TIBSCBSMonoTot: vBCIBSCBS → gIBS? → gCBS? → gMono? → gEstornoCred?
		$gIbs = $dom->createElementNS($ns, 'gIBS');
		$gUf = $dom->createElementNS($ns, 'gIBSUF');
		$gUf->appendChild($dom->createElementNS($ns, 'vDif', self::fmt2($totais['vDifIbsUf'] ?? 0.0)));
		$gUf->appendChild($dom->createElementNS($ns, 'vDevTrib', $zero));
		$gUf->appendChild($dom->createElementNS($ns, 'vIBSUF', self::fmt2($totais['vIBSUF'])));
		$gIbs->appendChild($gUf);

		$gMun = $dom->createElementNS($ns, 'gIBSMun');
		$gMun->appendChild($dom->createElementNS($ns, 'vDif', self::fmt2($totais['vDifIbsMun'] ?? 0.0)));
		$gMun->appendChild($dom->createElementNS($ns, 'vDevTrib', $zero));
		$gMun->appendChild($dom->createElementNS($ns, 'vIBSMun', self::fmt2($totais['vIBSMun'])));
		$gIbs->appendChild($gMun);

		$gIbs->appendChild($dom->createElementNS($ns, 'vIBS', self::fmt2($totais['vIBS'])));
		$gIbs->appendChild($dom->createElementNS($ns, 'vCredPres', self::fmt2($totais['vCredPresIbs'] ?? 0.0)));
		$gIbs->appendChild($dom->createElementNS($ns, 'vCredPresCondSus', $zero));
		$ibsTot->appendChild($gIbs);

		$gCbs = $dom->createElementNS($ns, 'gCBS');
		$gCbs->appendChild($dom->createElementNS($ns, 'vDif', self::fmt2($totais['vDifCbs'] ?? 0.0)));
		$gCbs->appendChild($dom->createElementNS($ns, 'vDevTrib', $zero));
		$gCbs->appendChild($dom->createElementNS($ns, 'vCBS', self::fmt2($totais['vCBS'])));
		$gCbs->appendChild($dom->createElementNS($ns, 'vCredPres', self::fmt2($totais['vCredPresCbs'] ?? 0.0)));
		$gCbs->appendChild($dom->createElementNS($ns, 'vCredPresCondSus', $zero));
		$ibsTot->appendChild($gCbs);

		if (($totais['vIBSMono'] ?? 0.0) > 0 || ($totais['vCBSMono'] ?? 0.0) > 0) {
			$gMonoTot = $dom->createElementNS($ns, 'gMono');
			$gMonoTot->appendChild($dom->createElementNS($ns, 'vIBSMono', self::fmt2($totais['vIBSMono'] ?? 0.0)));
			$gMonoTot->appendChild($dom->createElementNS($ns, 'vCBSMono', self::fmt2($totais['vCBSMono'] ?? 0.0)));
			$gMonoTot->appendChild($dom->createElementNS($ns, 'vIBSMonoReten', $zero));
			$gMonoTot->appendChild($dom->createElementNS($ns, 'vCBSMonoReten', $zero));
			$gMonoTot->appendChild($dom->createElementNS($ns, 'vIBSMonoRet', $zero));
			$gMonoTot->appendChild($dom->createElementNS($ns, 'vCBSMonoRet', $zero));
			$ibsTot->appendChild($gMonoTot);
		}

		// PL_010b: ICMSTot → ISSQNtot? → retTrib? → ISTot? → IBSCBSTot → vNFTot?
		$ancoragem = null;
		foreach ($total->childNodes as $filho) {
			if (!$filho instanceof \DOMElement) {
				continue;
			}
			$local = $filho->localName ?: $filho->nodeName;
			if (in_array($local, ['ICMSTot', 'ISSQNtot', 'retTrib', 'ISTot'], true)) {
				$ancoragem = $filho;
			}
		}
		if ($ancoragem !== null && $ancoragem->nextSibling !== null) {
			$total->insertBefore($ibsTot, $ancoragem->nextSibling);
			return;
		}
		if ($ancoragem !== null) {
			$total->appendChild($ibsTot);
			return;
		}
		$total->appendChild($ibsTot);
	}

	/**
	 * @param array<string, mixed> $item
	 */
	private static function resolverBaseCalculo(array $item, \DOMXPath $xpath, \DOMElement $det): float
	{
		if (isset($item['valorUnitario'], $item['quantidade'])) {
			$vProd = (float) $item['quantidade'] * (float) $item['valorUnitario'];
			$desconto = (float) ($item['desconto'] ?? 0);
			return round(max($vProd - $desconto, 0), 2);
		}

		$vProdNodes = $xpath->query('./nfe:prod/nfe:vProd', $det);
		if ($vProdNodes !== false && $vProdNodes->length > 0) {
			return round((float) $vProdNodes->item(0)->textContent, 2);
		}

		return 0.0;
	}

	public static function normalizarCst(mixed $valor): ?string
	{
		$digitos = preg_replace('/\D/', '', (string) ($valor ?? ''));
		if ($digitos === null || $digitos === '') {
			return null;
		}

		return str_pad(substr($digitos, -3), 3, '0', STR_PAD_LEFT);
	}

	public static function normalizarClassTrib(mixed $valor): ?string
	{
		$digitos = preg_replace('/\D/', '', (string) ($valor ?? ''));
		if ($digitos === null || $digitos === '') {
			return null;
		}

		return str_pad(substr($digitos, -6), 6, '0', STR_PAD_LEFT);
	}

	private static function paraFloat(mixed $valor): float
	{
		if (is_int($valor) || is_float($valor)) {
			return (float) $valor;
		}
		$texto = trim((string) $valor);
		if ($texto === '') {
			return 0.0;
		}
		if (str_contains($texto, ',')) {
			$texto = str_replace('.', '', $texto);
			$texto = str_replace(',', '.', $texto);
		}

		return (float) $texto;
	}

	private static function fmt2(float $valor): string
	{
		return number_format($valor, 2, '.', '');
	}

	private static function fmt4(float $valor): string
	{
		return number_format($valor, 4, '.', '');
	}
}
