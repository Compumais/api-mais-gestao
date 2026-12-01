<?php

declare(strict_types=1);

use MaisGestao\NfeGateway\Tests\E2e\Helpers\E2eAssert;
use MaisGestao\NfeGateway\Tests\E2e\Helpers\XsdSchemaHelper;

date_default_timezone_set('America/Sao_Paulo');
error_reporting(E_ALL);

$args = array_slice($argv, 1);
$tierFilter = 'all';
$nameFilter = null;
$strict = false;
$allowNoVendor = false;

foreach ($args as $arg) {
    if (str_starts_with($arg, '--tier=')) {
        $tierFilter = substr($arg, 7);
    } elseif (str_starts_with($arg, '--filter=')) {
        $nameFilter = substr($arg, 9);
    } elseif ($arg === '--strict') {
        $strict = true;
    } elseif ($arg === '--allow-no-vendor') {
        $allowNoVendor = true;
    }
}

$autoloadPath = __DIR__ . '/../../vendor/autoload.php';
$vendorPresent = is_file($autoloadPath);
if ($vendorPresent) {
    require_once $autoloadPath;
}

require_once __DIR__ . '/helpers/E2eAssert.php';
require_once __DIR__ . '/helpers/TestCertHelper.php';
require_once __DIR__ . '/helpers/XsdSchemaHelper.php';
require_once __DIR__ . '/helpers/PayloadBuilder.php';

E2eAssert::markManagedByRunner(true);
E2eAssert::reset();

$xsdDir = XsdSchemaHelper::resolveSchemaDir();
$hasOpenSsl = extension_loaded('openssl');
$hasEmissaoService = class_exists(\MaisGestao\NfeGateway\Services\NfeEmissaoService::class);

echo "=== nfe-gateway E2E Runner ===\n";
echo 'PHP: ' . PHP_VERSION . "\n";
echo 'OpenSSL: ' . ($hasOpenSsl ? 'ok' : 'MISSING') . "\n";
echo 'vendor/autoload.php: ' . ($vendorPresent ? 'ok' : 'MISSING') . "\n";
echo 'NfeEmissaoService loadable: ' . ($hasEmissaoService ? 'ok' : 'NO') . "\n";
echo 'XSD Dir: ' . ($xsdDir ?? 'NOT FOUND') . "\n";
echo "Tier filter: {$tierFilter}" . ($nameFilter !== null ? " | Filter: {$nameFilter}" : '') . ($strict ? ' | STRICT' : '') . "\n";

if (!$vendorPresent && !$allowNoVendor) {
    fwrite(STDERR, "ERROR: vendor/autoload.php missing. Run composer install or execute inside nfe-gateway Docker container.\n");
    exit(1);
}

$tierDirs = match ($tierFilter) {
    '1', '2', '1-2', 'tiers-1-2' => [__DIR__ . '/tiers-1-2'],
    '3', '4', '3-4', 'tiers-3-4' => [__DIR__ . '/tiers-3-4'],
    default => [__DIR__ . '/tiers-1-2', __DIR__ . '/tiers-3-4'],
};

$testFiles = [];
foreach ($tierDirs as $dir) {
    if (!is_dir($dir)) {
        continue;
    }
    $iterator = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS)
    );
    foreach ($iterator as $file) {
        if (!$file instanceof SplFileInfo || !$file->isFile()) {
            continue;
        }
        $filename = $file->getFilename();
        if (!str_ends_with($filename, 'Test.php')) {
            continue;
        }
        if ($nameFilter !== null && stripos($file->getPathname(), $nameFilter) === false) {
            continue;
        }
        $testFiles[] = $file->getPathname();
    }
}

sort($testFiles);

if (count($testFiles) === 0) {
    echo "\nNo E2E test files matched in tiers-1-2/ or tiers-3-4/.\n";
    if ($strict) {
        fwrite(STDERR, "ERROR: --strict enabled and 0 E2E test files were discovered.\n");
        exit(1);
    }
    echo "Summary: 0 suites | 0 tests | 0 passed | 0 failed (scaffold ready)\n";
    exit(0);
}

foreach ($testFiles as $filePath) {
    echo "\n--- Loading " . basename($filePath) . " ---\n";
    require_once $filePath;
}

$summary = E2eAssert::summary();
echo sprintf(
    "\n=== Summary: %d tests | %d passed | %d failed ===\n",
    $summary['total'],
    $summary['passed'],
    $summary['failed']
);

if ($summary['failed'] > 0) {
    echo "\nFailures:\n";
    foreach ($summary['failures'] as $failure) {
        echo " - [{$failure['suite']}] {$failure['test']}: {$failure['error']}\n";
    }
    exit(1);
}

if ($strict && $summary['total'] === 0) {
    fwrite(STDERR, "ERROR: --strict enabled and 0 tests executed.\n");
    exit(1);
}

exit(0);
