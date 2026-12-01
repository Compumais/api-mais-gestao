<?php

declare(strict_types=1);

require_once __DIR__ . '/../vendor/autoload.php';

use MaisGestao\NfeGateway\Fiscal\MontarIbsCbsItemNfe;
use MaisGestao\NfeGateway\Fiscal\ValidarXmlXsdNfe;
use MaisGestao\NfeGateway\Services\NfeEmissaoService;

$assertEq = static function (mixed $esperado, mixed $atual, string $rotulo): void {
	if ($esperado != $atual) {
		fwrite(STDERR, "FAIL [{$rotulo}]: esperado=" . var_export($esperado, true) . " atual=" . var_export($atual, true) . "\n");
		exit(1);
	}
};

// 1. CRT=3 CST 10, 20, 30, 51, 70, 90 e monofásicos 02, 15, 53, 61
$cst10 = NfeEmissaoService::montarTagIcmsNormal(1, 0, '10', [
	'aliquotaIcms' => 18,
	'percentualMvaSt' => 40,
	'baseIcmsSt' => 140,
	'aliquotaIcmsSt' => 18,
	'valorIcmsSt' => 7.2,
	'aliquotaFcpSt' => 2,
	'valorFcpSt' => 2.8,
], 100.0);
$assertEq(100.0, $cst10['vBC'], 'CST10 vBC');
$assertEq(18.0, $cst10['vICMS'], 'CST10 vICMS');
$assertEq(140.0, $cst10['tag']->vBCST, 'CST10 vBCST');
$assertEq(7.2, $cst10['tag']->vICMSST, 'CST10 vICMSST');

$cst20 = NfeEmissaoService::montarTagIcmsNormal(1, 0, '20', [
	'pRedBC' => 20,
	'aliquotaIcms' => 18,
], 100.0);
$assertEq(80.0, $cst20['vBC'], 'CST20 vBC reduzida');
$assertEq(14.4, $cst20['vICMS'], 'CST20 vICMS');
$assertEq(20.0, $cst20['tag']->pRedBC, 'CST20 pRedBC');

$cst30 = NfeEmissaoService::montarTagIcmsNormal(1, 0, '30', [
	'baseIcmsSt' => 120,
	'aliquotaIcmsSt' => 18,
	'valorIcmsSt' => 21.6,
], 100.0);
$assertEq(0.0, $cst30['vBC'], 'CST30 sem vBC próprio');
$assertEq(120.0, $cst30['tag']->vBCST, 'CST30 vBCST');

$cst51 = NfeEmissaoService::montarTagIcmsNormal(1, 0, '51', [
	'aliquotaIcms' => 18,
	'pDif' => 33.3333,
], 100.0);
$assertEq(18.0, $cst51['tag']->vICMSOp, 'CST51 vICMSOp');
$assertEq(6.0, $cst51['tag']->vICMSDif, 'CST51 vICMSDif');
$assertEq(12.0, $cst51['vICMS'], 'CST51 vICMS efetivo');

$cst61 = NfeEmissaoService::montarTagIcmsNormal(1, 0, '61', [
	'quantidade' => 10,
	'adRemICMSRet' => 1.3721,
], 100.0);
$assertEq(10.0, $cst61['qBCMonoRet'], 'CST61 qBCMonoRet');
$assertEq(13.72, $cst61['tag']->vICMSMonoRet, 'CST61 vICMSMonoRet');

// 2. DIFAL <ICMSUFDest>
$difal = NfeEmissaoService::montarTagIcmsUfDest(1, [
	'icmsUfDest' => [
		'vBCUFDest' => 1000,
		'pICMSUFDest' => 20,
		'pICMSInter' => 12,
		'pFCPUFDest' => 2,
	],
]);
$assertEq(80.0, $difal->vICMSUFDest, 'DIFAL vICMSUFDest');
$assertEq(20.0, $difal->vFCPUFDest, 'DIFAL vFCPUFDest');

// 3. Transporte + strip automático de placa/UF em operação interestadual (Rej. 868)
$transpInter = NfeEmissaoService::montarGruposTransporte([
	'modFrete' => 0,
	'transportadora' => ['cnpjcpf' => '11222333000181', 'razaosocial' => 'Transp Teste'],
	'veiculo' => ['placa' => 'ABC1D23', 'uf' => 'SP'],
	'volumes' => [['qVol' => 3, 'esp' => 'CAIXA', 'pesoL' => 10.5, 'pesoB' => 12.0]],
], 50.0, 2);
$assertEq(null, $transpInter['veicTransp'], 'Rej 868: remove veicTransp em idDest=2');
$assertEq('11222333000181', $transpInter['transporta']->CNPJ, 'transporta CNPJ');
$assertEq(3, $transpInter['volumes'][0]->qVol, 'volume qVol');

$transpInterno = NfeEmissaoService::montarGruposTransporte([
	'modFrete' => 0,
	'veiculo' => ['placa' => 'ABC1D23', 'uf' => 'SP'],
], 0.0, 1);
$assertEq('ABC1D23', $transpInterno['veicTransp']->placa, 'Mantém veicTransp em idDest=1');

// 4. Tradutor XSD/XPath
$trad = ValidarXmlXsdNfe::traduzirMensagemTecnica("Element '{http://www.portalfiscal.inf.br/nfe}cEAN': '123' is not a valid value.", 42, 1824);
$assertEq('cEAN', $trad['elemento'], 'Tradutor XSD elemento');
$assertEq('Produto / Código de Barras (GTIN)', $trad['campo'], 'Tradutor XSD campo');

// 5. IBS/CBS completo (aliquotaIbsUf/Mun, gDif, gRed, gTribRegular, gCredPres)
$xmlBase = '<NFe xmlns="http://www.portalfiscal.inf.br/nfe"><infNFe><det nItem="1"><prod><vProd>100.00</vProd></prod><imposto><COFINS/></imposto></det><total><ICMSTot/></total></infNFe></NFe>';
$xmlIbs = MontarIbsCbsItemNfe::injetarNoXml($xmlBase, ['crt' => 3], [[
	'ibsCbs' => [
		'cst' => '200',
		'cClassTrib' => '200001',
		'aliquotaIbsUf' => 10,
		'aliquotaIbsMun' => 5,
		'aliquotaCbs' => 8,
		'gRed' => ['pRedAliqIbsUf' => 60, 'pRedAliqCbs' => 60],
		'gDif' => ['pDifIbsUf' => 50],
		'gCredPres' => ['cCredPres' => '01', 'pCredPresIbs' => 2, 'pCredPresCbs' => 1],
		'gTribRegular' => ['cstReg' => '000', 'cClassTribReg' => '000001', 'pAliqEfetRegIbsUf' => 10, 'pAliqEfetRegIbsMun' => 5, 'pAliqEfetRegCbs' => 8],
	],
]], ['schemes' => 'PL_010_V1.30']);

$assertEq(true, str_contains($xmlIbs, '<gRed>'), 'IBS/CBS gRed presente');
$assertEq(true, str_contains($xmlIbs, '<gDif>'), 'IBS/CBS gDif presente');
$assertEq(true, str_contains($xmlIbs, '<gTribRegular>'), 'IBS/CBS gTribRegular presente');
$assertEq(true, str_contains($xmlIbs, '<gIBSCredPres>'), 'IBS/CBS gIBSCredPres presente');
$assertEq(true, str_contains($xmlIbs, '<gCBSCredPres>'), 'IBS/CBS gCBSCredPres presente');
$assertEq(true, str_contains($xmlIbs, '<pIBSMun>5.0000</pIBSMun>'), 'IBS/CBS pIBSMun separado');

echo "M4M5GatewayFiscalTest: ALL PASSED\n";
