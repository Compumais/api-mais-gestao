<?php

declare(strict_types=1);

namespace MaisGestao\NfeGateway\Tests\E2e\Helpers;

final class XsdSchemaHelper
{
    private const DOC_TYPE_MAP = [
        'nfe' => 'nfe_v4.00.xsd',
        'nfce' => 'nfe_v4.00.xsd',
        'envinfe' => 'enviNFe_v4.00.xsd',
        'procnfe' => 'procNFe_v4.00.xsd',
        'cce' => 'CCe_v1.00.xsd',
        'evento' => 'CCe_v1.00.xsd',
        'envcce' => 'envCCe_v1.00.xsd',
        'proccce' => 'procCCeNFe_v1.00.xsd',
        'e110110' => 'e110110_v1.00.xsd',
        'detevento' => 'e110110_v1.00.xsd',
    ];

    /**
     * Resolves the directory containing the target SEFAZ XSD schemas using strict precedence:
     * 1. NFE_XSD_DIR env var
     * 2. api_Nfe/nfe-gateway/schemas/ (and PL_010* / PL_009* subdirs)
     * 3. api_Nfe/sped-nfe/schemes/ (matching preference, then PL_010*, then PL_009*)
     * 4. Local Windows Clipp Schemas directory
     */
    public static function resolveSchemaDir(?string $schemePreference = null, string $requiredFile = 'nfe_v4.00.xsd'): ?string
    {
        $candidates = [];

        $envDir = getenv('NFE_XSD_DIR');
        if (is_string($envDir) && trim($envDir) !== '') {
            $candidates[] = trim($envDir);
        }

        $gatewaySchemas = realpath(__DIR__ . '/../../../schemas') ?: (__DIR__ . '/../../../schemas');
        if (is_dir($gatewaySchemas)) {
            $candidates[] = $gatewaySchemas;
            foreach (self::listSchemeSubdirs($gatewaySchemas, $schemePreference) as $sub) {
                $candidates[] = $sub;
            }
        }

        $spedSchemes = realpath(__DIR__ . '/../../../../sped-nfe/schemes') ?: (__DIR__ . '/../../../../sped-nfe/schemes');
        if (is_dir($spedSchemes)) {
            foreach (self::listSchemeSubdirs($spedSchemes, $schemePreference) as $sub) {
                $candidates[] = $sub;
            }
            $candidates[] = $spedSchemes;
        }

        $clippDir = 'c:\\Program Files (x86)\\CompuFour\\Clipp\\Exe\\Schemas';
        if (is_dir($clippDir)) {
            $candidates[] = $clippDir;
        }

        foreach ($candidates as $dir) {
            if (!is_dir($dir)) {
                continue;
            }
            $target = rtrim($dir, '\\/') . DIRECTORY_SEPARATOR . $requiredFile;
            if (is_file($target)) {
                return realpath($dir) ?: $dir;
            }
        }

        return null;
    }

    /**
     * @return list<string>
     */
    private static function listSchemeSubdirs(string $baseDir, ?string $schemePreference): array
    {
        $entries = @scandir($baseDir);
        if ($entries === false) {
            return [];
        }

        $dirs = [];
        foreach ($entries as $entry) {
            if ($entry === '.' || $entry === '..') {
                continue;
            }
            $full = $baseDir . DIRECTORY_SEPARATOR . $entry;
            if (is_dir($full)) {
                $dirs[$entry] = $full;
            }
        }

        $ordered = [];
        if ($schemePreference !== null && isset($dirs[$schemePreference])) {
            $ordered[] = $dirs[$schemePreference];
            unset($dirs[$schemePreference]);
        }

        $names = array_keys($dirs);
        rsort($names, SORT_NATURAL | SORT_FLAG_CASE);
        foreach ($names as $name) {
            if (stripos($name, 'PL_010') === 0) {
                $ordered[] = $dirs[$name];
                unset($dirs[$name]);
            }
        }
        foreach ($names as $name) {
            if (isset($dirs[$name])) {
                $ordered[] = $dirs[$name];
            }
        }

        return $ordered;
    }

    /**
     * @return array{dir: string, file: string, fullPath: string}
     */
    public static function resolveXsdFile(string $docType = 'nfe', ?string $schemePreference = null): array
    {
        $key = strtolower(trim($docType));
        $filename = self::DOC_TYPE_MAP[$key] ?? $docType;

        $dir = self::resolveSchemaDir($schemePreference, $filename);
        if ($dir === null) {
            throw new \RuntimeException(
                "XSD schema file '{$filename}' not found in NFE_XSD_DIR, schemas/, sped-nfe/schemes/, or Clipp Schemas."
            );
        }

        $fullPath = rtrim($dir, '\\/') . DIRECTORY_SEPARATOR . $filename;
        return [
            'dir' => $dir,
            'file' => $filename,
            'fullPath' => $fullPath,
        ];
    }

    /**
     * Validates an XML string against the resolved SEFAZ XSD using DOMDocument::schemaValidate().
     * Safely switches cwd to the schema directory in try/finally so relative include/import paths
     * (including Windows directories with spaces) resolve reliably.
     *
     * @return array{valid: bool, errors: list<array{level: int, code: int, line: int, column: int, message: string}>, schemaPath: string}
     */
    public static function validateXml(
        string $xml,
        string $docType = 'nfe',
        ?string $schemePreference = null
    ): array {
        $resolved = self::resolveXsdFile($docType, $schemePreference);
        $prevErrors = libxml_use_internal_errors(true);
        libxml_clear_errors();
        $prevCwd = getcwd();

        try {
            $dom = new \DOMDocument('1.0', 'UTF-8');
            $loaded = $dom->loadXML($xml, LIBXML_NONET | LIBXML_NOBLANKS);
            if (!$loaded) {
                $errors = self::collectLibXmlErrors();
                return [
                    'valid' => false,
                    'errors' => $errors,
                    'schemaPath' => $resolved['fullPath'],
                ];
            }

            if ($prevCwd !== false) {
                @chdir($resolved['dir']);
            }
            $ok = $dom->schemaValidate($resolved['file']);
            $errors = self::collectLibXmlErrors();

            return [
                'valid' => $ok && count($errors) === 0,
                'errors' => $errors,
                'schemaPath' => $resolved['fullPath'],
            ];
        } finally {
            if ($prevCwd !== false) {
                @chdir($prevCwd);
            }
            libxml_clear_errors();
            libxml_use_internal_errors($prevErrors);
        }
    }

    /**
     * Validates using NFePHP\Common\Validator::isValid() when sped-common is autoloaded.
     */
    public static function validateWithNfePhp(
        string $xml,
        string $docType = 'nfe',
        ?string $schemePreference = null
    ): bool {
        if (!class_exists(\NFePHP\Common\Validator::class)) {
            throw new \RuntimeException('NFePHP\Common\Validator is not autoloaded.');
        }
        $resolved = self::resolveXsdFile($docType, $schemePreference);
        $prevCwd = getcwd();
        try {
            if ($prevCwd !== false) {
                @chdir($resolved['dir']);
            }
            return \NFePHP\Common\Validator::isValid($xml, $resolved['file']);
        } finally {
            if ($prevCwd !== false) {
                @chdir($prevCwd);
            }
        }
    }

    public static function assertValid(
        string $xml,
        string $docType = 'nfe',
        string $msg = '',
        ?string $schemePreference = null
    ): void {
        $result = self::validateXml($xml, $docType, $schemePreference);
        if (!$result['valid']) {
            $formatted = array_map(
                static fn (array $e): string => sprintf('[L%d:C%d] %s', $e['line'], $e['column'], $e['message']),
                $result['errors']
            );
            $detail = "XSD validation failed against {$result['schemaPath']}: " . implode(' | ', $formatted);
            throw new AssertionFailedException($msg !== '' ? "{$msg} ({$detail})" : $detail);
        }
    }

    /**
     * @return list<array{level: int, code: int, line: int, column: int, message: string}>
     */
    public static function assertInvalid(
        string $xml,
        string $docType = 'nfe',
        ?string $expectedMessageSubstr = null,
        string $msg = '',
        ?string $schemePreference = null
    ): array {
        $result = self::validateXml($xml, $docType, $schemePreference);
        if ($result['valid']) {
            throw new AssertionFailedException(
                ($msg !== '' ? "{$msg}: " : '') . "Expected XML to fail XSD validation ({$result['schemaPath']}), but it passed."
            );
        }

        if ($expectedMessageSubstr !== null) {
            $joined = implode(' | ', array_column($result['errors'], 'message'));
            if (!str_contains($joined, $expectedMessageSubstr)) {
                throw new AssertionFailedException(
                    ($msg !== '' ? "{$msg}: " : '') . "Expected XSD error containing '{$expectedMessageSubstr}', got: {$joined}"
                );
            }
        }

        return $result['errors'];
    }

    /**
     * @return list<array{level: int, code: int, line: int, column: int, message: string}>
     */
    private static function collectLibXmlErrors(): array
    {
        $raw = libxml_get_errors();
        $out = [];
        foreach ($raw as $err) {
            $out[] = [
                'level' => $err->level,
                'code' => $err->code,
                'line' => $err->line,
                'column' => $err->column,
                'message' => trim($err->message),
            ];
        }
        return $out;
    }
}
