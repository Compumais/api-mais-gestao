<?php

declare(strict_types=1);

namespace MaisGestao\NfeGateway\Tests\E2e\Helpers;

final class AssertionFailedException extends \RuntimeException
{
}

final class E2eAssert
{
    private static string $currentSuite = 'default';
    private static int $total = 0;
    private static int $passed = 0;
    private static int $failed = 0;
    /** @var list<array{suite: string, test: string, error: string}> */
    private static array $failures = [];
    private static bool $managedByRunner = false;
    private static bool $shutdownRegistered = false;

    public static function markManagedByRunner(bool $managed = true): void
    {
        self::$managedByRunner = $managed;
    }

    public static function reset(): void
    {
        self::$currentSuite = 'default';
        self::$total = 0;
        self::$passed = 0;
        self::$failed = 0;
        self::$failures = [];
    }

    public static function suite(string $suiteName, callable $fn): void
    {
        self::runSuite($suiteName, $fn);
    }

    public static function runSuite(string $suiteName, callable $fn): void
    {
        $prev = self::$currentSuite;
        self::$currentSuite = $suiteName;
        echo "\n[SUITE] {$suiteName}\n";
        try {
            $fn();
        } finally {
            self::$currentSuite = $prev;
        }
    }

    public static function registerTest(string $suiteName, string $testName, callable $fn): void
    {
        $prev = self::$currentSuite;
        self::$currentSuite = $suiteName;
        try {
            self::test($testName, $fn);
        } finally {
            self::$currentSuite = $prev;
        }
    }

    public static function test(string $name, callable $fn): void
    {
        if (!self::$managedByRunner && !self::$shutdownRegistered) {
            self::$shutdownRegistered = true;
            register_shutdown_function(static function (): void {
                if (self::$managedByRunner) {
                    return;
                }
                $s = self::summary();
                echo sprintf(
                    "\nResumo standalone: %d total | %d passou | %d falhou\n",
                    $s['total'],
                    $s['passed'],
                    $s['failed']
                );
                if ($s['failed'] > 0) {
                    exit(1);
                }
            });
        }

        self::$total++;
        $start = microtime(true);
        try {
            $fn();
            self::$passed++;
            $ms = (int) round((microtime(true) - $start) * 1000);
            echo "  [PASS] {$name} ({$ms}ms)\n";
        } catch (\Throwable $e) {
            self::$failed++;
            $ms = (int) round((microtime(true) - $start) * 1000);
            $errorText = $e->getMessage();
            self::$failures[] = [
                'suite' => self::$currentSuite,
                'test' => $name,
                'error' => $errorText,
            ];
            echo "  [FAIL] {$name} ({$ms}ms): {$errorText}\n";
        }
    }

    /**
     * @return array{total: int, passed: int, failed: int, failures: list<array{suite: string, test: string, error: string}>}
     */
    public static function summary(): array
    {
        return [
            'total' => self::$total,
            'passed' => self::$passed,
            'failed' => self::$failed,
            'failures' => self::$failures,
        ];
    }

    public static function assertTrue(bool $cond, string $msg = ''): void
    {
        if (!$cond) {
            throw new AssertionFailedException($msg !== '' ? $msg : 'Expected true, got false');
        }
    }

    public static function true(bool $cond, string $msg = ''): void
    {
        self::assertTrue($cond, $msg);
    }

    public static function assertFalse(bool $cond, string $msg = ''): void
    {
        if ($cond) {
            throw new AssertionFailedException($msg !== '' ? $msg : 'Expected false, got true');
        }
    }

    public static function false(bool $cond, string $msg = ''): void
    {
        self::assertFalse($cond, $msg);
    }

    public static function assertEquals(mixed $expected, mixed $actual, string $msg = ''): void
    {
        if ($expected != $actual) {
            $detail = sprintf(
                'Expected %s, got %s',
                var_export($expected, true),
                var_export($actual, true)
            );
            throw new AssertionFailedException($msg !== '' ? "{$msg} ({$detail})" : $detail);
        }
    }

    public static function assertSame(mixed $expected, mixed $actual, string $msg = ''): void
    {
        if ($expected !== $actual) {
            $detail = sprintf(
                'Expected identical %s, got %s',
                var_export($expected, true),
                var_export($actual, true)
            );
            throw new AssertionFailedException($msg !== '' ? "{$msg} ({$detail})" : $detail);
        }
    }

    public static function same(mixed $expected, mixed $actual, string $msg = ''): void
    {
        self::assertSame($expected, $actual, $msg);
    }

    public static function assertEqualsFloat(float $expected, float $actual, float $delta = 0.009, string $msg = ''): void
    {
        if (abs($expected - $actual) > $delta) {
            $detail = sprintf('Expected float %.4f ± %.4f, got %.4f', $expected, $delta, $actual);
            throw new AssertionFailedException($msg !== '' ? "{$msg} ({$detail})" : $detail);
        }
    }

    public static function equalsFloat(float $expected, float $actual, float $delta = 0.009, string $msg = ''): void
    {
        self::assertEqualsFloat($expected, $actual, $delta, $msg);
    }

    public static function assertContains(string $needle, string $haystack, string $msg = ''): void
    {
        if (!str_contains($haystack, $needle)) {
            $detail = sprintf("Expected string containing '%s'", $needle);
            throw new AssertionFailedException($msg !== '' ? "{$msg} ({$detail})" : $detail);
        }
    }

    public static function contains(string $needle, string $haystack, string $msg = ''): void
    {
        self::assertContains($needle, $haystack, $msg);
    }

    public static function assertNotContains(string $needle, string $haystack, string $msg = ''): void
    {
        if (str_contains($haystack, $needle)) {
            $detail = sprintf("Expected string NOT containing '%s'", $needle);
            throw new AssertionFailedException($msg !== '' ? "{$msg} ({$detail})" : $detail);
        }
    }

    public static function notContains(string $needle, string $haystack, string $msg = ''): void
    {
        self::assertNotContains($needle, $haystack, $msg);
    }

    public static function assertMatches(string $pattern, string $subject, string $msg = ''): void
    {
        if (preg_match($pattern, $subject) !== 1) {
            $detail = sprintf("Expected value matching pattern '%s'", $pattern);
            throw new AssertionFailedException($msg !== '' ? "{$msg} ({$detail})" : $detail);
        }
    }

    public static function matches(string $pattern, string $subject, string $msg = ''): void
    {
        self::assertMatches($pattern, $subject, $msg);
    }

    public static function assertThrows(string $exceptionClass, callable $fn, ?string $messageContains = null, string $msg = ''): \Throwable
    {
        try {
            $fn();
        } catch (\Throwable $e) {
            if (!($e instanceof $exceptionClass)) {
                throw new AssertionFailedException(
                    ($msg !== '' ? "{$msg}: " : '') . sprintf('Expected exception %s, got %s (%s)', $exceptionClass, $e::class, $e->getMessage())
                );
            }
            if ($messageContains !== null && !str_contains($e->getMessage(), $messageContains)) {
                throw new AssertionFailedException(
                    ($msg !== '' ? "{$msg}: " : '') . sprintf("Expected exception message containing '%s', got '%s'", $messageContains, $e->getMessage())
                );
            }
            return $e;
        }
        throw new AssertionFailedException(
            ($msg !== '' ? "{$msg}: " : '') . sprintf('Expected exception %s, none thrown', $exceptionClass)
        );
    }

    public static function throws(string $exceptionClass, callable $fn, ?string $messageContains = null, string $msg = ''): \Throwable
    {
        return self::assertThrows($exceptionClass, $fn, $messageContains, $msg);
    }

    private static function createXPath(string $xml): \DOMXPath
    {
        $prevErrors = libxml_use_internal_errors(true);
        libxml_clear_errors();
        try {
            $dom = new \DOMDocument();
            if (!$dom->loadXML($xml, LIBXML_NONET | LIBXML_NOBLANKS)) {
                $errs = array_map(static fn (\LibXMLError $e): string => trim($e->message), libxml_get_errors());
                throw new AssertionFailedException('Invalid XML: ' . implode('; ', $errs));
            }
            $xpath = new \DOMXPath($dom);
            $xpath->registerNamespace('nfe', 'http://www.portalfiscal.inf.br/nfe');
            $xpath->registerNamespace('ds', 'http://www.w3.org/2000/09/xmldsig#');
            return $xpath;
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($prevErrors);
        }
    }

    public static function assertXmlHasXPath(string $xml, string $xpathExpr, string $msg = ''): \DOMNodeList
    {
        $xpath = self::createXPath($xml);
        $nodes = $xpath->query($xpathExpr);
        if ($nodes === false || $nodes->length === 0) {
            $detail = sprintf("Expected XML to match XPath '%s'", $xpathExpr);
            throw new AssertionFailedException($msg !== '' ? "{$msg} ({$detail})" : $detail);
        }
        return $nodes;
    }

    public static function xpathExists(string $xml, string $xpathExpr, string $msg = ''): \DOMNodeList
    {
        return self::assertXmlHasXPath($xml, $xpathExpr, $msg);
    }

    public static function assertXmlNotHasXPath(string $xml, string $xpathExpr, string $msg = ''): void
    {
        $xpath = self::createXPath($xml);
        $nodes = $xpath->query($xpathExpr);
        if ($nodes !== false && $nodes->length > 0) {
            $detail = sprintf("Expected XML NOT to match XPath '%s' (found %d)", $xpathExpr, $nodes->length);
            throw new AssertionFailedException($msg !== '' ? "{$msg} ({$detail})" : $detail);
        }
    }

    public static function xpathNotExists(string $xml, string $xpathExpr, string $msg = ''): void
    {
        self::assertXmlNotHasXPath($xml, $xpathExpr, $msg);
    }

    public static function assertXmlXPathText(string $xml, string $xpathExpr, string $expected, string $msg = ''): void
    {
        $nodes = self::assertXmlHasXPath($xml, $xpathExpr, $msg);
        $first = $nodes->item(0);
        $actual = $first !== null ? trim((string) $first->textContent) : '';
        if ($actual !== $expected) {
            $detail = sprintf("XPath '%s' expected '%s', got '%s'", $xpathExpr, $expected, $actual);
            throw new AssertionFailedException($msg !== '' ? "{$msg} ({$detail})" : $detail);
        }
    }

    public static function xpathText(string $xml, string $xpathExpr, string $expected, string $msg = ''): void
    {
        self::assertXmlXPathText($xml, $xpathExpr, $expected, $msg);
    }

    public static function assertXmlXPathFloat(string $xml, string $xpathExpr, float $expected, float $delta = 0.009, string $msg = ''): void
    {
        $nodes = self::assertXmlHasXPath($xml, $xpathExpr, $msg);
        $first = $nodes->item(0);
        $actualRaw = $first !== null ? trim((string) $first->textContent) : '';
        if ($actualRaw === '' || !is_numeric($actualRaw)) {
            $detail = sprintf("XPath '%s' expected numeric value %.4f, got '%s'", $xpathExpr, $expected, $actualRaw);
            throw new AssertionFailedException($msg !== '' ? "{$msg} ({$detail})" : $detail);
        }
        self::assertEqualsFloat($expected, (float) $actualRaw, $delta, $msg !== '' ? $msg : "XPath '{$xpathExpr}'");
    }

    public static function xpathFloat(string $xml, string $xpathExpr, float $expected, float $delta = 0.009, string $msg = ''): void
    {
        self::assertXmlXPathFloat($xml, $xpathExpr, $expected, $delta, $msg);
    }
}
