<?php

declare(strict_types=1);

/**
 * Testes de montarTagIcmsSn (CSOSN 201/202/203 — erro N10c modBCST).
 * Executar: php tests/MontarTagIcmsSnTest.php
 */

$autoload = __DIR__ . '/../vendor/autoload.php';
if (is_file($autoload)) {
	require_once $autoload;
}

use MaisGestao\NfeGateway\Services\NfeEmissaoService;

$falhas = 0;

function assertIgual(mixed $esperado, mixed $obtido, string $mensagem): void
{
	global $falhas;
	if ($esperado !== $obtido) {
		echo "FAIL: {$mensagem} (esperado=" . var_export($esperado, true) . ", obtido=" . var_export($obtido, true) . ")\n";
		$falhas++;
		return;
	}
	echo "OK: {$mensagem}\n";
}

foreach (['201', '202', '203'] as $csosn) {
	$tagSemMva = NfeEmissaoService::montarTagIcmsSn(1, 0, $csosn, [
		'baseIcmsSt' => 140.0,
		'aliquotaIcmsSt' => 18.0,
		'valorIcmsSt' => 7.2,
	], 100.0);

	assertIgual(4, $tagSemMva->modBCST ?? null, "CSOSN {$csosn} sem pMVAST define modBCST=4");
	assertIgual(140.0, $tagSemMva->vBCST ?? null, "CSOSN {$csosn} popula vBCST");
	assertIgual(18.0, $tagSemMva->pICMSST ?? null, "CSOSN {$csosn} popula pICMSST");
	assertIgual(7.2, $tagSemMva->vICMSST ?? null, "CSOSN {$csosn} popula vICMSST");
}

$tagComModExplicito = NfeEmissaoService::montarTagIcmsSn(2, 0, '202', [
	'modBCST' => 5,
	'baseIcmsSt' => 140.0,
	'aliquotaIcmsSt' => 18.0,
	'valorIcmsSt' => 7.2,
], 100.0);

assertIgual(5.0, $tagComModExplicito->modBCST ?? null, 'modBCST explícito é preservado');

if ($falhas > 0) {
	echo "\n{$falhas} falha(s)\n";
	exit(1);
}

echo "\nTodos os testes passaram.\n";
exit(0);
