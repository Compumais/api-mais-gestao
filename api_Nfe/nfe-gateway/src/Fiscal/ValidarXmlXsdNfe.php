<?php

declare(strict_types=1);

namespace MaisGestao\NfeGateway\Fiscal;

/**
 * Validação local de XML contra XSD oficial da SEFAZ (PL_009_V4 / PL_010)
 * com tradutor de erros libxml/XPath para mensagens acionáveis do ERP.
 *
 * Previne envios malformados à SEFAZ (rejeição 225 - Falha no Schema XML)
 * antes de consumir numeração ou transmitir em rede.
 */
final class ValidarXmlXsdNfe
{
	private const DOC_TYPE_MAP = [
		'nfe' => 'nfe_v4.00.xsd',
		'nfce' => 'nfe_v4.00.xsd',
		'envinfe' => 'enviNFe_v4.00.xsd',
		'procnfe' => 'procNFe_v4.00.xsd',
		'cce' => 'CCe_v1.00.xsd',
		'evento' => 'CCe_v1.00.xsd',
		'envcce' => 'envCCe_v1.00.xsd',
		'e110110' => 'e110110_v1.00.xsd',
	];

	/**
	 * Mapa de elementos XML da NF-e/NFC-e/CC-e para orientação clara no ERP.
	 *
	 * @var array<string, array{campo: string, dica: string}>
	 */
	private const MAPA_ELEMENTOS_ERP = [
		'cEAN' => ['campo' => 'Produto / Código de Barras (GTIN)', 'dica' => 'Informe um GTIN válido (8, 12, 13 ou 14 dígitos) ou "SEM GTIN".'],
		'cEANTrib' => ['campo' => 'Produto / GTIN Tributável', 'dica' => 'Informe um GTIN tributável válido ou "SEM GTIN".'],
		'NCM' => ['campo' => 'Produto / NCM', 'dica' => 'O NCM deve conter 8 dígitos numéricos (ou "00" para serviços).'],
		'CEST' => ['campo' => 'Produto / CEST', 'dica' => 'O CEST deve conter exatamente 7 dígitos numéricos.'],
		'CFOP' => ['campo' => 'Item / CFOP', 'dica' => 'O CFOP deve conter 4 dígitos compatíveis com a operação.'],
		'cProdANP' => ['campo' => 'Combustível / Código ANP', 'dica' => 'Informe o código ANP oficial de 9 dígitos.'],
		'vBC' => ['campo' => 'ICMS / Base de Cálculo (vBC)', 'dica' => 'Verifique a base de cálculo do ICMS do item (formato 0.00).'],
		'pICMS' => ['campo' => 'ICMS / Alíquota (pICMS)', 'dica' => 'Verifique a alíquota do ICMS do item (0 a 100%).'],
		'vICMS' => ['campo' => 'ICMS / Valor (vICMS)', 'dica' => 'Verifique o valor do ICMS destacado no item.'],
		'pRedBC' => ['campo' => 'ICMS / Redução da Base (pRedBC)', 'dica' => 'Para CST 20/70, informe o percentual de redução da base (0 a 100%).'],
		'modBCST' => ['campo' => 'ICMS-ST / Modalidade BC ST', 'dica' => 'Informe a modalidade da base de cálculo ST (0 a 6).'],
		'vBCST' => ['campo' => 'ICMS-ST / Base de Cálculo ST', 'dica' => 'Verifique a base de cálculo do ICMS-ST do item.'],
		'pICMSST' => ['campo' => 'ICMS-ST / Alíquota ST', 'dica' => 'Informe a alíquota interna do ICMS-ST do estado de destino.'],
		'vICMSST' => ['campo' => 'ICMS-ST / Valor ST', 'dica' => 'Verifique o valor do ICMS-ST calculado no item.'],
		'vBCSTRet' => ['campo' => 'ICMS-ST Retido / Base Anterior', 'dica' => 'Verifique a base do ICMS-ST cobrado anteriormente (CST 60 / CSOSN 500).'],
		'vICMSSTRet' => ['campo' => 'ICMS-ST Retido / Valor Anterior', 'dica' => 'Verifique o valor do ICMS-ST cobrado anteriormente.'],
		'vBCUFDest' => ['campo' => 'DIFAL / Base UF Destino', 'dica' => 'Verifique a base de cálculo do DIFAL interestadual.'],
		'pICMSUFDest' => ['campo' => 'DIFAL / Alíquota Interna Destino', 'dica' => 'Informe a alíquota interna da UF de destino no grupo DIFAL.'],
		'pICMSInter' => ['campo' => 'DIFAL / Alíquota Interestadual', 'dica' => 'A alíquota interestadual deve ser 4.00, 7.00 ou 12.00.'],
		'pICMSInterPart' => ['campo' => 'DIFAL / Percentual de Partilha', 'dica' => 'O percentual de partilha do DIFAL deve ser 100.00.'],
		'CNPJ' => ['campo' => 'Cadastro / CNPJ', 'dica' => 'O CNPJ deve conter exatamente 14 dígitos numéricos válidos.'],
		'CPF' => ['campo' => 'Cadastro / CPF', 'dica' => 'O CPF deve conter exatamente 11 dígitos numéricos válidos.'],
		'IE' => ['campo' => 'Cadastro / Inscrição Estadual', 'dica' => 'Verifique a Inscrição Estadual (somente dígitos ou ISENTO).'],
		'xLgr' => ['campo' => 'Endereço / Logradouro', 'dica' => 'O logradouro deve ter entre 2 e 60 caracteres.'],
		'cMun' => ['campo' => 'Endereço / Código Município IBGE', 'dica' => 'O código IBGE do município deve conter 7 dígitos.'],
		'CEP' => ['campo' => 'Endereço / CEP', 'dica' => 'O CEP deve conter exatamente 8 dígitos numéricos.'],
		'dhEmi' => ['campo' => 'Identificação / Data e Hora de Emissão', 'dica' => 'Formato ISO-8601 com fuso horário e sem milissegundos (AAAA-MM-DDTHH:MM:SS-03:00).'],
		'detPag' => ['campo' => 'Pagamento / Forma de Pagamento', 'dica' => 'Verifique as formas de pagamento (tPag, vPag e dados de cartão quando eletrônico).'],
		'card' => ['campo' => 'Pagamento / Dados do Cartão ou PIX', 'dica' => 'Para tPag 03, 04, 15 ou 17, informe tpIntegra (1 ou 2) e credenciadora quando integrado.'],
		'vPag' => ['campo' => 'Pagamento / Valor Pago', 'dica' => 'Verifique o valor de pagamento informado (formato 0.00).'],
		'placa' => ['campo' => 'Transporte / Placa do Veículo', 'dica' => 'Informe placa válida (AAA9999 ou Mercosul AAA9A99) e apenas em operações internas.'],
		'RNTC' => ['campo' => 'Transporte / RNTC', 'dica' => 'Verifique o código RNTC do veículo (1 a 20 caracteres).'],
		'qVol' => ['campo' => 'Transporte / Quantidade de Volumes', 'dica' => 'Informe um número inteiro positivo para a quantidade de volumes.'],
		'IBSCBS' => ['campo' => 'Reforma Tributária / Grupo IBS/CBS', 'dica' => 'Verifique CST, cClassTrib e alíquotas de IBS/CBS compatíveis com o schema PL_010.'],
		'cClassTrib' => ['campo' => 'Reforma Tributária / Classificação Tributária', 'dica' => 'Informe o código cClassTrib de 6 dígitos da tabela oficial da Reforma Tributária.'],
		'xCorrecao' => ['campo' => 'Carta de Correção / Texto da Correção', 'dica' => 'O texto da CC-e deve conter entre 15 e 1000 caracteres.'],
	];

	/**
	 * Resolve o diretório que contém o arquivo XSD alvo.
	 */
	public static function resolverDiretorioSchema(
		?string $schemaPreferido = null,
		string $arquivoXsd = 'nfe_v4.00.xsd',
	): ?string {
		$candidatos = [];

		$envDir = getenv('NFE_XSD_DIR');
		if (is_string($envDir) && trim($envDir) !== '') {
			$candidatos[] = trim($envDir);
		}

		$gatewaySchemas = realpath(__DIR__ . '/../../schemas') ?: (__DIR__ . '/../../schemas');
		if (is_dir($gatewaySchemas)) {
			$candidatos[] = $gatewaySchemas;
			foreach (self::listarSubdiretoriosSchema($gatewaySchemas, $schemaPreferido) as $sub) {
				$candidatos[] = $sub;
			}
		}

		$spedSchemes = realpath(__DIR__ . '/../../../sped-nfe/schemes') ?: (__DIR__ . '/../../../sped-nfe/schemes');
		if (is_dir($spedSchemes)) {
			foreach (self::listarSubdiretoriosSchema($spedSchemes, $schemaPreferido) as $sub) {
				$candidatos[] = $sub;
			}
			$candidatos[] = $spedSchemes;
		}

		$clippDir = 'c:\\Program Files (x86)\\CompuFour\\Clipp\\Exe\\Schemas';
		if (is_dir($clippDir)) {
			$candidatos[] = $clippDir;
		}

		foreach ($candidatos as $dir) {
			if (!is_dir($dir)) {
				continue;
			}
			$alvo = rtrim($dir, '\\/') . DIRECTORY_SEPARATOR . $arquivoXsd;
			if (is_file($alvo)) {
				return realpath($dir) ?: $dir;
			}
		}

		return null;
	}

	/**
	 * Valida o XML contra o XSD resolvido e retorna resultado estruturado com tradução ERP.
	 *
	 * @return array{
	 *   valido: bool,
	 *   schemaEncontrado: bool,
	 *   schemaPath: ?string,
	 *   erros: list<array{
	 *     campo: string,
	 *     elemento: ?string,
	 *     mensagemErp: string,
	 *     mensagemTecnica: string,
	 *     linha: int,
	 *     codigo: int
	 *   }>
	 * }
	 */
	public static function validar(
		string $xml,
		string $tipoDocumento = 'nfe',
		?string $schemaPreferido = null,
	): array {
		$chave = strtolower(trim($tipoDocumento));
		$arquivoXsd = self::DOC_TYPE_MAP[$chave] ?? $tipoDocumento;
		$dir = self::resolverDiretorioSchema($schemaPreferido, $arquivoXsd);

		if ($dir === null) {
			return [
				'valido' => true,
				'schemaEncontrado' => false,
				'schemaPath' => null,
				'erros' => [],
			];
		}

		$schemaPath = rtrim($dir, '\\/') . DIRECTORY_SEPARATOR . $arquivoXsd;

		$prevInternal = libxml_use_internal_errors(true);
		libxml_clear_errors();

		$dom = new \DOMDocument('1.0', 'UTF-8');
		$dom->preserveWhiteSpace = false;

		$carregado = @$dom->loadXML($xml);
		if (!$carregado) {
			$errosRaw = libxml_get_errors();
			libxml_clear_errors();
			libxml_use_internal_errors($prevInternal);

			return [
				'valido' => false,
				'schemaEncontrado' => true,
				'schemaPath' => $schemaPath,
				'erros' => self::traduzirErrosLibxml($errosRaw),
			];
		}

		$cwdAnterior = getcwd();
		$valido = false;
		try {
			@chdir($dir);
			$valido = @$dom->schemaValidate($arquivoXsd);
		} finally {
			if (is_string($cwdAnterior) && $cwdAnterior !== '') {
				@chdir($cwdAnterior);
			}
		}

		$errosRaw = libxml_get_errors();
		libxml_clear_errors();
		libxml_use_internal_errors($prevInternal);

		return [
			'valido' => $valido && count($errosRaw) === 0,
			'schemaEncontrado' => true,
			'schemaPath' => $schemaPath,
			'erros' => self::traduzirErrosLibxml($errosRaw),
		];
	}

	/**
	 * Valida quando o XSD local está disponível; lança exceção com mensagens traduzidas se inválido.
	 */
	public static function validarSeDisponivel(
		string $xml,
		string $tipoDocumento = 'nfe',
		?string $schemaPreferido = null,
	): void {
		$resultado = self::validar($xml, $tipoDocumento, $schemaPreferido);
		if (!$resultado['schemaEncontrado'] || $resultado['valido']) {
			return;
		}

		$mensagens = array_map(
			static fn (array $e): string => sprintf('[%s] %s', $e['campo'], $e['mensagemErp']),
			array_slice($resultado['erros'], 0, 5),
		);

		throw new \RuntimeException(
			'Validação XSD local falhou (previne rejeição 225): ' . implode(' | ', $mensagens),
		);
	}

	/**
	 * Traduz uma mensagem técnica do libxml/XSD em erro acionável de negócio.
	 *
	 * @return array{campo: string, elemento: ?string, mensagemErp: string, mensagemTecnica: string, linha: int, codigo: int}
	 */
	public static function traduzirMensagemTecnica(
		string $mensagemTecnica,
		int $linha = 0,
		int $codigo = 0,
	): array {
		$msg = trim($mensagemTecnica);
		$elemento = null;

		if (preg_match("/Element '\{[^}]*\}([^']+)'/", $msg, $m)) {
			$elemento = $m[1];
		} elseif (preg_match("/Element '([^']+)'/", $msg, $m)) {
			$elemento = $m[1];
		}

		if ($elemento !== null && isset(self::MAPA_ELEMENTOS_ERP[$elemento])) {
			$info = self::MAPA_ELEMENTOS_ERP[$elemento];
			return [
				'campo' => $info['campo'],
				'elemento' => $elemento,
				'mensagemErp' => $info['dica'],
				'mensagemTecnica' => $msg,
				'linha' => $linha,
				'codigo' => $codigo,
			];
		}

		if (preg_match('/Expected is(?: one of)? \(([^)]+)\)/i', $msg, $m)) {
			$esperados = preg_replace('/\{[^}]*\}/', '', $m[1]) ?? $m[1];
			return [
				'campo' => $elemento ? "XML / {$elemento}" : 'Estrutura XML',
				'elemento' => $elemento,
				'mensagemErp' => "Elemento fora da ordem ou obrigatório ausente. Esperado: {$esperados}.",
				'mensagemTecnica' => $msg,
				'linha' => $linha,
				'codigo' => $codigo,
			];
		}

		return [
			'campo' => $elemento ? "XML / {$elemento}" : 'Schema XML',
			'elemento' => $elemento,
			'mensagemErp' => $msg,
			'mensagemTecnica' => $msg,
			'linha' => $linha,
			'codigo' => $codigo,
		];
	}

	/**
	 * @param list<\LibXMLError> $errosRaw
	 * @return list<array{campo: string, elemento: ?string, mensagemErp: string, mensagemTecnica: string, linha: int, codigo: int}>
	 */
	private static function traduzirErrosLibxml(array $errosRaw): array
	{
		$saida = [];
		foreach ($errosRaw as $err) {
			$saida[] = self::traduzirMensagemTecnica(
				(string) $err->message,
				(int) $err->line,
				(int) $err->code,
			);
		}
		return $saida;
	}

	/**
	 * @return list<string>
	 */
	private static function listarSubdiretoriosSchema(string $baseDir, ?string $schemaPreferido): array
	{
		$entradas = @scandir($baseDir);
		if ($entradas === false) {
			return [];
		}

		$dirs = [];
		foreach ($entradas as $entrada) {
			if ($entrada === '.' || $entrada === '..') {
				continue;
			}
			$full = $baseDir . DIRECTORY_SEPARATOR . $entrada;
			if (is_dir($full)) {
				$dirs[$entrada] = $full;
			}
		}

		$ordenados = [];
		if ($schemaPreferido !== null && isset($dirs[$schemaPreferido])) {
			$ordenados[] = $dirs[$schemaPreferido];
			unset($dirs[$schemaPreferido]);
		}

		$nomes = array_keys($dirs);
		rsort($nomes, SORT_NATURAL | SORT_FLAG_CASE);
		foreach ($nomes as $nome) {
			if (stripos($nome, 'PL_010') === 0) {
				$ordenados[] = $dirs[$nome];
				unset($dirs[$nome]);
			}
		}
		foreach ($nomes as $nome) {
			if (isset($dirs[$nome])) {
				$ordenados[] = $dirs[$nome];
			}
		}

		return $ordenados;
	}
}
