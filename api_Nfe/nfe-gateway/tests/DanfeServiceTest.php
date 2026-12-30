<?php

declare(strict_types=1);

/**
 * Testes da DANFE modelo 55 (NT 2026.010 v1.00 via sped-da).
 * Executar: php tests/DanfeServiceTest.php
 */

require_once __DIR__ . '/../vendor/autoload.php';

use MaisGestao\NfeGateway\Services\DanfeService;

$falhas = 0;

function assertTrue(bool $condicao, string $mensagem): void
{
	global $falhas;
	if (!$condicao) {
		echo "FAIL: {$mensagem}\n";
		$falhas++;
		return;
	}
	echo "OK: {$mensagem}\n";
}

function pdfTexto(string $pdf): string
{
	$texto = $pdf;
	if (preg_match_all('/stream\r?\n(.+?)\r?\nendstream/s', $pdf, $matches)) {
		foreach ($matches[1] as $stream) {
			$decoded = @gzuncompress($stream);
			if ($decoded === false) {
				$decoded = @gzinflate($stream);
			}
			if (is_string($decoded) && $decoded !== '') {
				$texto .= "\n" . $decoded;
			}
		}
	}

	return $texto;
}

$xmlAntigo = file_get_contents(__DIR__ . '/fixtures/nfe55-antiga.xml');
$xmlIbsCbs = file_get_contents(__DIR__ . '/fixtures/nfe55-ibscbs.xml');

assertTrue(is_string($xmlAntigo) && $xmlAntigo !== '', 'fixture antiga carregada');
assertTrue(is_string($xmlIbsCbs) && $xmlIbsCbs !== '', 'fixture IBS/CBS carregada');

$danfeAntiga = DanfeService::gerar((string) $xmlAntigo);
$pdfAntigo = base64_decode((string) $danfeAntiga['pdfBase64'], true);
assertTrue(($danfeAntiga['modelo'] ?? 0) === 55, 'XML antigo gera DANFE modelo 55');
assertTrue(is_string($pdfAntigo) && str_starts_with($pdfAntigo, '%PDF'), 'XML antigo gera PDF válido');

$danfeRtc = DanfeService::gerar((string) $xmlIbsCbs);
$pdfRtc = base64_decode((string) $danfeRtc['pdfBase64'], true);
assertTrue(($danfeRtc['modelo'] ?? 0) === 55, 'XML IBS/CBS gera DANFE modelo 55');
assertTrue(is_string($pdfRtc) && str_starts_with($pdfRtc, '%PDF'), 'XML IBS/CBS gera PDF válido');

$textoRtc = pdfTexto((string) $pdfRtc);
assertTrue(
	str_contains($textoRtc, 'CBS') || str_contains($textoRtc, 'cbs'),
	'PDF IBS/CBS contém CBS',
);
assertTrue(
	str_contains($textoRtc, 'IBS') || str_contains($textoRtc, 'ibs'),
	'PDF IBS/CBS contém IBS',
);
assertTrue(
	str_contains($textoRtc, '000001') || str_contains($textoRtc, 'cClassTrib') || str_contains($textoRtc, 'ClassTrib'),
	'PDF IBS/CBS contém cClassTrib ou classificação',
);
assertTrue(
	str_contains($textoRtc, '4,50') || str_contains($textoRtc, '4.50'),
	'PDF IBS/CBS destaca o valor da CBS 4,50',
);
assertTrue(
	str_contains($textoRtc, '0,50') || str_contains($textoRtc, '0.50'),
	'PDF IBS/CBS destaca o valor do IBS 0,50',
);

$textoAntigo = pdfTexto((string) $pdfAntigo);
assertTrue(
	str_contains($textoAntigo, 'VALOR DA CBS') || str_contains($textoAntigo, 'CBS'),
	'PDF antigo gera no leiaute RTC',
);
assertTrue(
	!str_contains($textoAntigo, 'cClassTrib'),
	'PDF antigo não inventa cClassTrib de item',
);

if ($falhas > 0) {
	fwrite(STDERR, "{$falhas} falha(s)\n");
	exit(1);
}

echo "Todos os testes DANFE passaram\n";
