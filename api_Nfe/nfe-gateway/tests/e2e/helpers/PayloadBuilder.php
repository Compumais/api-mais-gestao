<?php

declare(strict_types=1);

namespace MaisGestao\NfeGateway\Tests\E2e\Helpers;

final class PayloadBuilder
{
    /**
     * Builds configJson aligned with api/src/util/montar-config-sped-nfe.ts and SpedNfeFactory::criarTools().
     *
     * @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    public static function configJson(array $overrides = []): array
    {
        return array_replace_recursive([
            'atualizacao' => date('Y-m-d H:i:s'),
            'tpAmb' => 2,
            'razaosocial' => 'EMPRESA TESTE E2E LTDA',
            'cnpj' => '12345678000190',
            'siglaUF' => 'SP',
            'schemes' => 'PL_010_V1.30',
            'versao' => '4.00',
            'tokenIBPT' => '',
            'modelo' => 55,
            'proxyConf' => [
                'proxyIp' => '',
                'proxyPort' => '',
                'proxyUser' => '',
                'proxyPass' => '',
            ],
        ], $overrides);
    }

    /**
     * @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    public static function emitente(array $overrides = []): array
    {
        return array_replace_recursive([
            'cnpj' => '12345678000190',
            'razaoSocial' => 'EMPRESA TESTE E2E LTDA',
            'nomeFantasia' => 'EMPRESA TESTE E2E',
            'ie' => '110042490114',
            'crt' => 3,
            'logradouro' => 'AV PAULISTA',
            'numero' => '1000',
            'complemento' => 'SALA 10',
            'bairro' => 'BELA VISTA',
            'codigoMunicipio' => '3550308',
            'municipio' => 'SAO PAULO',
            'uf' => 'SP',
            'cep' => '01310100',
            'telefone' => '1133334444',
        ], $overrides);
    }

    /**
     * Note: NfeEmissaoService::montarXmlAssinado overrides dest fields when tpAmb === 2 (homologacao).
     * Pass tpAmb => 1 in both configJson and ide when testing real CPF/CNPJ/IE/UF destination XSD rules offline.
     *
     * @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    public static function destinatario(array $overrides = []): array
    {
        return array_replace_recursive([
            'cnpjcpf' => '98765432000198',
            'razaosocial' => 'CLIENTE DESTINATARIO E2E LTDA',
            'indIEDest' => 1,
            'ie' => '110042490114',
            'logradouro' => 'RUA DA CONSOLACAO',
            'numero' => '500',
            'bairro' => 'CONSOLACAO',
            'codigomunicipioibge' => '3550308',
            'cidade' => 'SAO PAULO',
            'estado' => 'SP',
            'cep' => '01302000',
        ], $overrides);
    }

    /**
     * Builds a baseline CRT=3 item for the requested ICMS CST (00, 02, 10, 15, 20, 30, 40, 41, 50, 51, 53, 60, 61, 70, 90).
     *
     * @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    public static function itemCrt3(string $cst = '00', array $overrides = []): array
    {
        $base = [
            'codigoProduto' => '1001',
            'ean' => 'SEM GTIN',
            'eanTributavel' => 'SEM GTIN',
            'descricao' => 'PRODUTO TESTE E2E',
            'ncm' => '61091000',
            'cfop' => '5102',
            'unidade' => 'UN',
            'quantidade' => 1.0,
            'valorUnitario' => 100.0,
            'desconto' => 0.0,
            'orig' => 0,
            'cst' => $cst,
            'cstPis' => '01',
            'aliquotaPis' => 1.65,
            'cstCofins' => '01',
            'aliquotaCofins' => 7.6,
        ];

        $cstDefaults = match ($cst) {
            '00' => [
                'modBC' => 3,
                'baseIcms' => 100.0,
                'aliquotaIcms' => 18.0,
                'valorIcms' => 18.0,
            ],
            '10' => [
                'modBC' => 3,
                'baseIcms' => 100.0,
                'aliquotaIcms' => 18.0,
                'valorIcms' => 18.0,
                'modBCST' => 4,
                'percentualMvaSt' => 40.0,
                'baseIcmsSt' => 140.0,
                'aliquotaIcmsSt' => 18.0,
                'valorIcmsSt' => 7.2,
                'cest' => '2806100',
            ],
            '20' => [
                'modBC' => 3,
                'pRedBC' => 33.33,
                'baseIcms' => 66.67,
                'aliquotaIcms' => 18.0,
                'valorIcms' => 12.0,
            ],
            '30' => [
                'modBCST' => 4,
                'percentualMvaSt' => 40.0,
                'baseIcmsSt' => 140.0,
                'aliquotaIcmsSt' => 18.0,
                'valorIcmsSt' => 25.2,
                'cest' => '2806100',
            ],
            '40', '41', '50' => [],
            '51' => [
                'modBC' => 3,
                'baseIcms' => 100.0,
                'aliquotaIcms' => 18.0,
                'pDif' => 100.0,
                'vICMSOp' => 18.0,
                'vICMSDif' => 18.0,
                'valorIcms' => 0.0,
            ],
            '60' => [
                'cfop' => '5405',
                'cest' => '2806100',
                'vBCSTRet' => 100.0,
                'pST' => 18.0,
                'vICMSSubstituto' => 12.0,
                'vICMSSTRet' => 6.0,
            ],
            '70' => [
                'modBC' => 3,
                'pRedBC' => 20.0,
                'baseIcms' => 80.0,
                'aliquotaIcms' => 18.0,
                'valorIcms' => 14.4,
                'modBCST' => 4,
                'percentualMvaSt' => 40.0,
                'baseIcmsSt' => 140.0,
                'aliquotaIcmsSt' => 18.0,
                'valorIcmsSt' => 10.8,
                'cest' => '2806100',
            ],
            '90' => [
                'modBC' => 3,
                'baseIcms' => 100.0,
                'aliquotaIcms' => 18.0,
                'valorIcms' => 18.0,
            ],
            '02' => [
                'ncm' => '27101921',
                'qBCMono' => 10.0,
                'adRemICMS' => 1.25,
                'vICMSMono' => 12.5,
            ],
            '15' => [
                'ncm' => '27101921',
                'qBCMono' => 10.0,
                'adRemICMS' => 1.25,
                'vICMSMono' => 12.5,
                'qBCMonoReten' => 10.0,
                'adRemICMSReten' => 0.50,
                'vICMSMonoReten' => 5.0,
            ],
            '53' => [
                'ncm' => '27101921',
                'qBCMonoOp' => 10.0,
                'adRemICMS' => 1.25,
                'vICMSMonoOp' => 12.5,
                'pDif' => 33.33,
                'vICMSMonoDif' => 4.17,
                'vICMSMono' => 8.33,
            ],
            '61' => [
                'ncm' => '27101921',
                'cfop' => '5656',
                'qBCMonoRet' => 10.0,
                'adRemICMSRet' => 1.25,
                'vICMSMonoRet' => 12.5,
            ],
            default => [],
        };

        return array_replace_recursive($base, $cstDefaults, $overrides);
    }

    /**
     * @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    public static function itemDifal(array $overrides = []): array
    {
        return self::itemCrt3('00', array_replace_recursive([
            'cfop' => '6108',
            'aliquotaIcms' => 12.0,
            'valorIcms' => 12.0,
            'difal' => [
                'vBCUFDest' => 100.0,
                'vBCFCPUFDest' => 100.0,
                'pFCPUFDest' => 2.0,
                'pICMSUFDest' => 18.0,
                'pICMSInter' => 12.0,
                'pICMSInterPart' => 100.0,
                'vFCPUFDest' => 2.0,
                'vICMSUFDest' => 6.0,
                'vICMSUFRemet' => 0.0,
            ],
        ], $overrides));
    }

    /**
     * @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    public static function itemIbsCbs(array $overrides = []): array
    {
        return self::itemCrt3('00', array_replace_recursive([
            'ibsCbs' => [
                'cst' => '000',
                'cClassTrib' => '000001',
                'aliquotaIbsUf' => 0.1,
                'aliquotaIbsMun' => 0.05,
                'aliquotaCbs' => 0.9,
            ],
        ], $overrides));
    }

    /**
     * @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    public static function transporteCompleto(array $overrides = []): array
    {
        return array_replace_recursive([
            'modFrete' => 0,
            'transportadora' => [
                'cnpjCpf' => '11222333000144',
                'xNome' => 'TRANSPORTADORA E2E LTDA',
                'ie' => '110042490114',
                'xEnder' => 'ROD ANHANGUERA KM 25',
                'xMun' => 'SAO PAULO',
                'uf' => 'SP',
            ],
            'veiculo' => [
                'placa' => 'ABC1D23',
                'uf' => 'SP',
                'rntc' => '12345678',
            ],
            'volumes' => [
                [
                    'qVol' => 2,
                    'esp' => 'CAIXA',
                    'marca' => 'E2E',
                    'nVol' => '001',
                    'pesoL' => 10.5,
                    'pesoB' => 11.2,
                ],
            ],
        ], $overrides);
    }

    /**
     * Builds a complete payloadNfe aligned with NfeEmissaoService::montarXmlAssinado().
     *
     * @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    public static function nfe(array $overrides = []): array
    {
        $itens = $overrides['itens'] ?? [self::itemCrt3('00')];
        $valorNota = 0.0;
        foreach ($itens as $item) {
            $qtd = (float) ($item['quantidade'] ?? 1);
            $unit = (float) ($item['valorUnitario'] ?? 0);
            $desc = (float) ($item['desconto'] ?? 0);
            $st = (float) ($item['valorIcmsSt'] ?? $item['vICMSST'] ?? 0);
            $fcpSt = (float) ($item['valorFcpSt'] ?? $item['vFCPST'] ?? 0);
            $ipi = (float) ($item['valorIpi'] ?? 0);
            $valorNota += ($qtd * $unit) - $desc + $st + $fcpSt + $ipi;
        }
        $totais = $overrides['totais'] ?? [];
        $valorNota += (float) ($totais['frete'] ?? 0)
            + (float) ($totais['seguro'] ?? 0)
            + (float) ($totais['outrasDespesas'] ?? 0)
            - (float) ($totais['desconto'] ?? 0);

        $base = [
            'emitente' => self::emitente(),
            'ide' => [
                'cUF' => 35,
                'natOp' => 'VENDA DE MERCADORIA',
                'mod' => 55,
                'serie' => 1,
                'nNF' => 100,
                'dhEmi' => date('Y-m-d\TH:i:sP'),
                'cNF' => '12345678',
                'tpAmb' => 2,
                'verProc' => 'MaisGestao 1.0.0',
                'idDest' => 1,
                'indFinal' => 1,
                'indPres' => 1,
                'finNFe' => 1,
                'tpNF' => 1,
                'tpImp' => 1,
            ],
            'destinatario' => self::destinatario(),
            'itens' => $itens,
            'totais' => [
                'frete' => 0.0,
                'seguro' => 0.0,
                'desconto' => 0.0,
                'outrasDespesas' => 0.0,
            ],
            'pagamento' => [
                'formas' => [
                    [
                        'tPag' => '01',
                        'indPag' => 0,
                        'vPag' => round($valorNota, 2),
                    ],
                ],
            ],
            'transporte' => [
                'modFrete' => 9,
            ],
        ];

        return array_replace_recursive($base, $overrides);
    }

    /**
     * @param array<string, mixed> $payload
     * @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    public static function withItem(array $payload, int $idx, array $overrides): array
    {
        if (isset($payload['itens'][$idx]) && is_array($payload['itens'][$idx])) {
            $payload['itens'][$idx] = array_replace_recursive($payload['itens'][$idx], $overrides);
        }
        return $payload;
    }

    /**
     * Builds POST /nfe/carta-correcao request payload matching PROJECT.md § Interface Contracts.
     *
     * @param array<string, mixed> $configOverrides
     * @return array<string, mixed>
     */
    public static function cceRequest(
        string $chave,
        string $xCorrecao,
        int $nSeqEvento = 1,
        array $configOverrides = []
    ): array {
        $cert = TestCertHelper::createTestPfx();
        return [
            'configJson' => self::configJson($configOverrides),
            'pfxBase64' => $cert['pfxBase64'],
            'senha' => $cert['senha'],
            'dados' => [
                'chave' => $chave,
                'xCorrecao' => $xCorrecao,
                'nSeqEvento' => $nSeqEvento,
            ],
        ];
    }
}
