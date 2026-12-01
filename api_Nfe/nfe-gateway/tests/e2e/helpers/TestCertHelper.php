<?php

declare(strict_types=1);

namespace MaisGestao\NfeGateway\Tests\E2e\Helpers;

final class TestCertHelper
{
    /** @var array<string, array{pfxBase64: string, senha: string, cnpj: string}> */
    private static array $cache = [];

    /**
     * Generates an offline self-signed RSA-2048 A1 PKCS#12 (.pfx) certificate in-memory
     * for NfeEmissaoService::montarXmlAssinado() and CertificadoService::obterInfo().
     *
     * @return array{pfxBase64: string, senha: string, cnpj: string}
     */
    public static function createTestPfx(
        string $cnpj = '12345678000190',
        string $senha = 'teste123',
        string $razaoSocial = 'EMPRESA TESTE E2E LTDA'
    ): array {
        $cnpjLimpo = preg_replace('/\D+/', '', $cnpj) ?? '12345678000190';
        $cacheKey = "{$cnpjLimpo}|{$senha}|{$razaoSocial}";
        if (isset(self::$cache[$cacheKey])) {
            return self::$cache[$cacheKey];
        }

        if (!extension_loaded('openssl')) {
            throw new \RuntimeException('PHP extension openssl is required to generate test PKCS#12 certificates.');
        }

        $privKey = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);

        if ($privKey === false) {
            throw new \RuntimeException('Failed to generate RSA private key via OpenSSL: ' . (openssl_error_string() ?: 'unknown error'));
        }

        $dn = [
            'countryName' => 'BR',
            'stateOrProvinceName' => 'SP',
            'localityName' => 'SAO PAULO',
            'organizationName' => $razaoSocial,
            'commonName' => "{$razaoSocial}:{$cnpjLimpo}",
        ];

        $csr = openssl_csr_new($dn, $privKey, ['digest_alg' => 'sha256']);
        if ($csr === false) {
            throw new \RuntimeException('Failed to create CSR via OpenSSL: ' . (openssl_error_string() ?: 'unknown error'));
        }

        $x509 = openssl_csr_sign($csr, null, $privKey, 365, ['digest_alg' => 'sha256'], 1001);
        if ($x509 === false) {
            throw new \RuntimeException('Failed to self-sign X.509 certificate via OpenSSL: ' . (openssl_error_string() ?: 'unknown error'));
        }

        $pfxBinary = '';
        if (!openssl_pkcs12_export($x509, $pfxBinary, $privKey, $senha)) {
            throw new \RuntimeException('Failed to export PKCS#12 (.pfx) via OpenSSL: ' . (openssl_error_string() ?: 'unknown error'));
        }

        $result = [
            'pfxBase64' => base64_encode($pfxBinary),
            'senha' => $senha,
            'cnpj' => $cnpjLimpo,
        ];

        self::$cache[$cacheKey] = $result;
        return $result;
    }
}
