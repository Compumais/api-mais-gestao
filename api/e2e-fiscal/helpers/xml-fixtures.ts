export type PurchaseXmlIcmsMode =
	| "ICMS00"
	| "ICMS10"
	| "ICMS20"
	| "ICMS60"
	| "ICMSSN500";

export type BuildPurchaseNfeXmlOptions = {
	chave?: string;
	nNF?: string;
	serie?: string;
	emitCnpj?: string;
	emitUf?: string;
	destCnpj?: string;
	destUf?: string;
	cfop?: string;
	ncm?: string;
	cest?: string;
	qCom?: number;
	uCom?: string;
	vUnCom?: number;
	vProd?: number;
	icmsMode?: PurchaseXmlIcmsMode;
	vBCSTRet?: number;
	pST?: number;
	vICMSSubstituto?: number;
	vICMSSTRet?: number;
	vBCFCPSTRet?: number;
	pFCPSTRet?: number;
	vFCPSTRet?: number;
};

function formatDec(value: number, decimals = 2): string {
	return value.toFixed(decimals);
}

function buildIcmsXmlBlock(opts: BuildPurchaseNfeXmlOptions): string {
	const mode = opts.icmsMode ?? "ICMS60";
	const vProd = opts.vProd ?? (opts.qCom ?? 1) * (opts.vUnCom ?? 100);
	const vBCSTRet = opts.vBCSTRet ?? vProd;
	const pST = opts.pST ?? 18;
	const vICMSSubstituto = opts.vICMSSubstituto ?? vProd * 0.12;
	const vICMSSTRet = opts.vICMSSTRet ?? vProd * 0.06;
	const vBCFCPSTRet = opts.vBCFCPSTRet ?? vProd;
	const pFCPSTRet = opts.pFCPSTRet ?? 2;
	const vFCPSTRet = opts.vFCPSTRet ?? vProd * 0.02;

	if (mode === "ICMS60") {
		return `<ICMS><ICMS60><orig>0</orig><CST>60</CST><vBCSTRet>${formatDec(vBCSTRet)}</vBCSTRet><pST>${formatDec(pST, 4)}</pST><vICMSSubstituto>${formatDec(vICMSSubstituto)}</vICMSSubstituto><vICMSSTRet>${formatDec(vICMSSTRet)}</vICMSSTRet><vBCFCPSTRet>${formatDec(vBCFCPSTRet)}</vBCFCPSTRet><pFCPSTRet>${formatDec(pFCPSTRet, 4)}</pFCPSTRet><vFCPSTRet>${formatDec(vFCPSTRet)}</vFCPSTRet></ICMS60></ICMS>`;
	}

	if (mode === "ICMSSN500") {
		return `<ICMS><ICMSSN500><orig>0</orig><CSOSN>500</CSOSN><vBCSTRet>${formatDec(vBCSTRet)}</vBCSTRet><pST>${formatDec(pST, 4)}</pST><vICMSSubstituto>${formatDec(vICMSSubstituto)}</vICMSSubstituto><vICMSSTRet>${formatDec(vICMSSTRet)}</vICMSSTRet><vBCFCPSTRet>${formatDec(vBCFCPSTRet)}</vBCFCPSTRet><pFCPSTRet>${formatDec(pFCPSTRet, 4)}</pFCPSTRet><vFCPSTRet>${formatDec(vFCPSTRet)}</vFCPSTRet></ICMSSN500></ICMS>`;
	}

	if (mode === "ICMS10") {
		return `<ICMS><ICMS10><orig>0</orig><CST>10</CST><modBC>3</modBC><vBC>${formatDec(vProd)}</vBC><pICMS>18.00</pICMS><vICMS>${formatDec(vProd * 0.18)}</vICMS><modBCST>4</modBCST><pMVAST>40.00</pMVAST><vBCST>${formatDec(vProd * 1.4)}</vBCST><pICMSST>18.00</pICMSST><vICMSST>${formatDec(vProd * 1.4 * 0.18 - vProd * 0.18)}</vICMSST></ICMS10></ICMS>`;
	}

	if (mode === "ICMS20") {
		return `<ICMS><ICMS20><orig>0</orig><CST>20</CST><modBC>3</modBC><pRedBC>33.33</pRedBC><vBC>${formatDec(vProd * 0.6667)}</vBC><pICMS>18.00</pICMS><vICMS>${formatDec(vProd * 0.6667 * 0.18)}</vICMS></ICMS20></ICMS>`;
	}

	return `<ICMS><ICMS00><orig>0</orig><CST>00</CST><modBC>3</modBC><vBC>${formatDec(vProd)}</vBC><pICMS>18.00</pICMS><vICMS>${formatDec(vProd * 0.18)}</vICMS></ICMS00></ICMS>`;
}

export function buildPurchaseNfeXml(
	opts: BuildPurchaseNfeXmlOptions = {},
): string {
	const emitCnpj = opts.emitCnpj ?? "99887766000155";
	const destCnpj = opts.destCnpj ?? "12345678000190";
	const nNF = opts.nNF ?? "4321";
	const serie = opts.serie ?? "1";
	const chave =
		opts.chave ??
		`352611${emitCnpj}55${serie.padStart(3, "0")}${nNF.padStart(9, "0")}1000000017`;
	const qCom = opts.qCom ?? 1;
	const uCom = opts.uCom ?? "CX";
	const vUnCom = opts.vUnCom ?? 100;
	const vProd = opts.vProd ?? qCom * vUnCom;
	const icmsMode = opts.icmsMode ?? "ICMS60";
	const cfop =
		opts.cfop ??
		(icmsMode === "ICMS60" || icmsMode === "ICMSSN500" ? "5405" : "5102");
	const ncm = opts.ncm ?? "22021000";
	const cest = opts.cest ?? "0300700";

	const icmsXml = buildIcmsXmlBlock({ ...opts, vProd, qCom, vUnCom, icmsMode });

	return `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe">
  <NFe>
    <infNFe Id="NFe${chave}" versao="4.00">
      <ide>
        <cUF>35</cUF>
        <cNF>00000001</cNF>
        <natOp>VENDA DE MERCADORIA</natOp>
        <mod>55</mod>
        <serie>${serie}</serie>
        <nNF>${nNF}</nNF>
        <dhEmi>2026-11-26T09:00:00-03:00</dhEmi>
        <tpNF>1</tpNF>
        <idDest>1</idDest>
        <cMunFG>3550308</cMunFG>
        <tpImp>1</tpImp>
        <tpEmis>1</tpEmis>
        <cDV>7</cDV>
        <tpAmb>2</tpAmb>
        <finNFe>1</finNFe>
        <indFinal>0</indFinal>
        <indPres>1</indPres>
        <procEmi>0</procEmi>
        <verProc>1.0.0</verProc>
      </ide>
      <emit>
        <CNPJ>${emitCnpj}</CNPJ>
        <xNome>FORNECEDOR E2E DISTRIBUIDORA LTDA</xNome>
        <enderEmit>
          <xLgr>RUA DO FORNECEDOR</xLgr>
          <nro>100</nro>
          <xBairro>CENTRO</xBairro>
          <cMun>3550308</cMun>
          <xMun>SAO PAULO</xMun>
          <UF>${opts.emitUf ?? "SP"}</UF>
          <CEP>01001000</CEP>
        </enderEmit>
        <IE>110042490114</IE>
        <CRT>${icmsMode === "ICMSSN500" ? "1" : "3"}</CRT>
      </emit>
      <dest>
        <CNPJ>${destCnpj}</CNPJ>
        <xNome>EMPRESA E2E FISCAL LTDA</xNome>
        <enderDest>
          <xLgr>AV PAULISTA</xLgr>
          <nro>1000</nro>
          <xBairro>BELA VISTA</xBairro>
          <cMun>3550308</cMun>
          <xMun>SAO PAULO</xMun>
          <UF>${opts.destUf ?? "SP"}</UF>
          <CEP>01310100</CEP>
        </enderDest>
        <indIEDest>1</indIEDest>
        <IE>110042490114</IE>
      </dest>
      <det nItem="1">
        <prod>
          <cProd>FORN-001</cProd>
          <cEAN>7891234567890</cEAN>
          <xProd>BEBIDA TESTE E2E</xProd>
          <NCM>${ncm}</NCM>
          <CEST>${cest}</CEST>
          <CFOP>${cfop}</CFOP>
          <uCom>${uCom}</uCom>
          <qCom>${formatDec(qCom, 4)}</qCom>
          <vUnCom>${formatDec(vUnCom, 4)}</vUnCom>
          <vProd>${formatDec(vProd)}</vProd>
          <cEANTrib>7891234567890</cEANTrib>
          <uTrib>${uCom}</uTrib>
          <qTrib>${formatDec(qCom, 4)}</qTrib>
          <vUnTrib>${formatDec(vUnCom, 4)}</vUnTrib>
          <indTot>1</indTot>
        </prod>
        <imposto>
          ${icmsXml}
          <PIS><PISAliq><CST>01</CST><vBC>${formatDec(vProd)}</vBC><pPIS>1.65</pPIS><vPIS>${formatDec(vProd * 0.0165)}</vPIS></PISAliq></PIS>
          <COFINS><COFINSAliq><CST>01</CST><vBC>${formatDec(vProd)}</vBC><pCOFINS>7.60</pCOFINS><vCOFINS>${formatDec(vProd * 0.076)}</vCOFINS></COFINSAliq></COFINS>
        </imposto>
      </det>
      <total>
        <ICMSTot>
          <vBC>${icmsMode === "ICMS00" ? formatDec(vProd) : "0.00"}</vBC>
          <vICMS>${icmsMode === "ICMS00" ? formatDec(vProd * 0.18) : "0.00"}</vICMS>
          <vICMSDeson>0.00</vICMSDeson>
          <vFCP>0.00</vFCP>
          <vBCST>0.00</vBCST>
          <vST>0.00</vST>
          <vFCPST>0.00</vFCPST>
          <vFCPSTRet>${icmsMode === "ICMS60" || icmsMode === "ICMSSN500" ? formatDec(opts.vFCPSTRet ?? vProd * 0.02) : "0.00"}</vFCPSTRet>
          <vProd>${formatDec(vProd)}</vProd>
          <vFrete>0.00</vFrete>
          <vSeg>0.00</vSeg>
          <vDesc>0.00</vDesc>
          <vII>0.00</vII>
          <vIPI>0.00</vIPI>
          <vIPIDevol>0.00</vIPIDevol>
          <vPIS>${formatDec(vProd * 0.0165)}</vPIS>
          <vCOFINS>${formatDec(vProd * 0.076)}</vCOFINS>
          <vOutro>0.00</vOutro>
          <vNF>${formatDec(vProd)}</vNF>
        </ICMSTot>
      </total>
      <transp><modFrete>9</modFrete></transp>
      <pag><detPag><tPag>15</tPag><vPag>${formatDec(vProd)}</vPag></detPag></pag>
    </infNFe>
  </NFe>
  <protNFe versao="4.00">
    <infProt>
      <tpAmb>2</tpAmb>
      <verAplic>SP_NFE_PL010</verAplic>
      <chNFe>${chave}</chNFe>
      <dhRecbto>2026-11-26T09:00:05-03:00</dhRecbto>
      <nProt>135260000009999</nProt>
      <digVal>abc123=</digVal>
      <cStat>100</cStat>
      <xMotivo>Autorizado o uso da NF-e</xMotivo>
    </infProt>
  </protNFe>
</nfeProc>`;
}

export function buildConsultaSituacaoRetXml(params: {
	cStat: string;
	xMotivo: string;
	chNFe: string;
	nProt?: string;
}): string {
	const prot = params.nProt ?? "135260000000001";
	return `<retConsSitNFe versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe"><tpAmb>2</tpAmb><verAplic>SP_NFE_PL010</verAplic><cStat>${params.cStat}</cStat><xMotivo>${params.xMotivo}</xMotivo><cUF>35</cUF><chNFe>${params.chNFe}</chNFe><protNFe versao="4.00"><infProt><tpAmb>2</tpAmb><chNFe>${params.chNFe}</chNFe><dhRecbto>2026-11-26T10:00:00-03:00</dhRecbto><nProt>${prot}</nProt><cStat>${params.cStat}</cStat><xMotivo>${params.xMotivo}</xMotivo></infProt></protNFe></retConsSitNFe>`;
}
