<?php

declare(strict_types=1);

namespace MaisGestao\NfeGateway\Services;

use NFePHP\NFe\Common\Standardize;
use NFePHP\NFe\Complements;

/**
 * Emissão de Carta de Correção Eletrônica (CC-e, tpEvento = 110110) para NF-e (modelo 55).
 */
final class NfeCartaCorrecaoService
{
	/**
	 * @param array{chave:string,correcao:string,sequencia?:int} $dados
	 * @return array{
	 *   sucesso: bool,
	 *   cStat: string,
	 *   cStatLote: string,
	 *   xMotivo: string,
	 *   nSeqEvento: int,
	 *   protocolo: string,
	 *   xmlRetorno: string,
	 *   xmlProtocolado: ?string
	 * }
	 */
	public static function registrar(
		array $configJson,
		string $pfxBase64,
		string $senha,
		array $dados,
	): array {
		$chave = preg_replace('/\D/', '', (string) ($dados['chave'] ?? '')) ?? '';
		$correcao = trim(preg_replace('/\s+/', ' ', (string) ($dados['correcao'] ?? '')) ?? '');
		$sequencia = (int) ($dados['sequencia'] ?? 1);

		if (strlen($chave) !== 44) {
			throw new \InvalidArgumentException('Chave NF-e inválida para Carta de Correção');
		}

		$modeloChave = (int) substr($chave, 20, 2);
		if ($modeloChave !== 55) {
			throw new \InvalidArgumentException(
				'Carta de Correção (CC-e) é permitida apenas para NF-e (modelo 55)',
			);
		}

		$tamanho = mb_strlen($correcao, 'UTF-8');
		if ($tamanho < 15 || $tamanho > 1000) {
			throw new \InvalidArgumentException(
				'O texto da Carta de Correção deve ter entre 15 e 1000 caracteres',
			);
		}

		if ($sequencia < 1 || $sequencia > 20) {
			throw new \InvalidArgumentException(
				'O número de sequência da Carta de Correção deve estar entre 1 e 20',
			);
		}

		$configJson['modelo'] = 55;
		$tools = SpedNfeFactory::criarTools($configJson, $pfxBase64, $senha);
		$response = $tools->sefazCCe($chave, $correcao, $sequencia);

		$std = (new Standardize($response))->toStd();
		$cStatLote = (string) ($std->cStat ?? '');
		$cStatEvento = (string) ($std->retEvento->infEvento->cStat ?? '');
		$xMotivo = (string) ($std->retEvento->infEvento->xMotivo ?? $std->xMotivo ?? '');

		$xmlProtocolado = null;
		$sucesso = $cStatLote === '128'
			&& in_array($cStatEvento, ['135', '136'], true);

		if ($sucesso) {
			$xmlProtocolado = Complements::toAuthorize($tools->lastRequest, $response);
		}

		return [
			'sucesso' => $sucesso,
			'cStat' => $cStatEvento !== '' ? $cStatEvento : $cStatLote,
			'cStatLote' => $cStatLote,
			'xMotivo' => $xMotivo,
			'nSeqEvento' => $sequencia,
			'protocolo' => (string) ($std->retEvento->infEvento->nProt ?? ''),
			'xmlRetorno' => $response,
			'xmlProtocolado' => $xmlProtocolado,
		];
	}
}
