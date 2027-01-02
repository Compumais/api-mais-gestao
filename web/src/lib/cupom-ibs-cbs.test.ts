import { describe, expect, it } from "vitest";
import {
	extrairIbsCbsXmlNfce,
	resolverTributosCupomNfce,
} from "./cupom-ibs-cbs";

/** Fixture inspirada na NFC-e 64. Não é tela nem XML de produção. */
const XML_FIXTURE_NOTA_64 = `<?xml version="1.0"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe">
  <NFe>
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

describe("cupom web IBS/CBS", () => {
	it("lê a fixture da nota 64 mesmo sem o campo ibsCbs da API", () => {
		expect(extrairIbsCbsXmlNfce(XML_FIXTURE_NOTA_64)).toEqual({
			base: 5,
			valorIbs: 0.01,
			valorCbs: 0.52,
		});
		expect(
			resolverTributosCupomNfce({
				xml: XML_FIXTURE_NOTA_64,
				destacarIbsCbs: true,
			}),
		).toEqual({
			ibsCbs: { base: 5, valorIbs: 0.01, valorCbs: 0.52 },
			vTotTrib: 0.53,
		});
	});

	it("não mostra linha zerada quando o XML não tem IBSCBS", () => {
		expect(
			resolverTributosCupomNfce({
				xml: "<total><ICMSTot><vTotTrib>1.23</vTotTrib></ICMSTot></total>",
			}),
		).toEqual({});
	});

	it("com a flag desligada não destaca IBS/CBS", () => {
		expect(
			resolverTributosCupomNfce({
				xml: XML_FIXTURE_NOTA_64,
				destacarIbsCbs: false,
			}),
		).toEqual({});
	});
});
