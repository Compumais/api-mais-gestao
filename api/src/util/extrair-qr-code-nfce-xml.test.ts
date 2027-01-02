import { describe, expect, it } from "vitest";
import {
	extrairTotaisIbsCbsNfceXml,
	extrairTributosNfceXml,
	extrairVTotTribNfceXml,
} from "./extrair-qr-code-nfce-xml.js";

/** Fixture inspirada na NFC-e 64 (não é o XML de produção). */
const XML_FIXTURE_NOTA_64 = `<?xml version="1.0"?>
<nfeProc>
  <NFe>
    <infNFe>
      <det nItem="1">
        <prod>
          <cProd>1</cProd>
          <xProd>BALA DE GELATINA</xProd>
          <vProd>5.00</vProd>
        </prod>
        <imposto>
          <IBSCBS>
            <CST>000</CST>
            <cClassTrib>000001</cClassTrib>
            <gIBSCBS>
              <vBC>5.00</vBC>
              <gIBSUF>
                <pIBSUF>0.1000</pIBSUF>
                <vIBSUF>0.01</vIBSUF>
              </gIBSUF>
              <gIBSMun>
                <pIBSMun>0.0000</pIBSMun>
                <vIBSMun>0.00</vIBSMun>
              </gIBSMun>
              <vIBS>0.01</vIBS>
              <gCBS>
                <pCBS>10.4000</pCBS>
                <vCBS>0.52</vCBS>
              </gCBS>
            </gIBSCBS>
          </IBSCBS>
        </imposto>
      </det>
      <total>
        <ICMSTot>
          <vProd>5.00</vProd>
          <vNF>5.00</vNF>
        </ICMSTot>
        <IBSCBSTot>
          <vBCIBSCBS>5.00</vBCIBSCBS>
          <gIBS>
            <gIBSUF><vIBSUF>0.01</vIBSUF></gIBSUF>
            <gIBSMun><vIBSMun>0.00</vIBSMun></gIBSMun>
            <vIBS>0.01</vIBS>
          </gIBS>
          <gCBS>
            <vCBS>0.52</vCBS>
          </gCBS>
        </IBSCBSTot>
      </total>
    </infNFe>
  </NFe>
</nfeProc>`;

const XML_SEM_IBSCBS = `<?xml version="1.0"?>
<nfeProc>
  <NFe>
    <infNFe>
      <total>
        <ICMSTot>
          <vNF>20.00</vNF>
          <vTotTrib>1.23</vTotTrib>
        </ICMSTot>
      </total>
    </infNFe>
  </NFe>
</nfeProc>`;

describe("extração de tributos da NFC-e", () => {
	it("lê IBSCBSTot da fixture da nota 64 e usa IBS+CBS quando falta vTotTrib", () => {
		expect(extrairTotaisIbsCbsNfceXml(XML_FIXTURE_NOTA_64)).toEqual({
			base: 5,
			valorIbs: 0.01,
			valorCbs: 0.52,
		});
		expect(extrairVTotTribNfceXml(XML_FIXTURE_NOTA_64)).toBeNull();
		const tributos = extrairTributosNfceXml(XML_FIXTURE_NOTA_64);
		expect(tributos.vTotTrib).toBe(0.53);
		expect(tributos.itens[0]?.valoribs).toBe("0.01");
		expect(tributos.itens[0]?.valorcbs).toBe("0.52");
		expect(tributos.itens[0]?.cstibs).toBe("000");
	});

	it("lê IBSCBSTot com namespace e atributo, como no XML autorizado da SEFAZ", () => {
		const xml = `<?xml version="1.0"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe">
  <NFe xmlns="http://www.portalfiscal.inf.br/nfe">
    <infNFe>
      <total>
        <ICMSTot><vNF>5.00</vNF></ICMSTot>
        <IBSCBSTot>
          <vBCIBSCBS>5.00</vBCIBSCBS>
          <gIBS><vIBS>0.01</vIBS></gIBS>
          <gCBS><vCBS>0.52</vCBS></gCBS>
        </IBSCBSTot>
      </total>
    </infNFe>
  </NFe>
</nfeProc>`;
		expect(extrairTotaisIbsCbsNfceXml(xml)).toEqual({
			base: 5,
			valorIbs: 0.01,
			valorCbs: 0.52,
		});
		expect(extrairTributosNfceXml(xml).vTotTrib).toBe(0.53);
	});

	it("não inventa IBS/CBS em XML antigo sem o grupo", () => {
		expect(extrairTotaisIbsCbsNfceXml(XML_SEM_IBSCBS)).toBeUndefined();
		expect(extrairTributosNfceXml(XML_SEM_IBSCBS).ibsCbs).toBeUndefined();
		expect(extrairVTotTribNfceXml(XML_SEM_IBSCBS)).toBe(1.23);
	});
});
