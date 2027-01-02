import { beforeEach, describe, expect, it, vi } from "vitest";
import * as notaRepository from "@/repositories/nota-fiscal-repositories.js";
import * as flagService from "@/service/configuracao-pdv/destacar-ibs-cbs-danfce.js";
import { persistirTributosNfcePdv } from "./persistir-tributos-nfce-pdv.js";

vi.mock("@/repositories/nota-fiscal-repositories.js");
vi.mock("@/service/configuracao-pdv/destacar-ibs-cbs-danfce.js");

const XML_FIXTURE_NOTA_64 = `
<nfeProc>
  <NFe>
    <infNFe>
      <det nItem="1">
        <imposto>
          <vTotTrib>0.53</vTotTrib>
          <IBSCBS>
            <CST>000</CST>
            <cClassTrib>000001</cClassTrib>
            <gIBSCBS>
              <vBC>5.00</vBC>
              <gIBSUF><vIBSUF>0.01</vIBSUF></gIBSUF>
              <gIBSMun><vIBSMun>0.00</vIBSMun></gIBSMun>
              <vIBS>0.01</vIBS>
              <gCBS><vCBS>0.52</vCBS></gCBS>
            </gIBSCBS>
          </IBSCBS>
        </imposto>
      </det>
      <total>
        <ICMSTot><vNF>5.00</vNF><vTotTrib>0.53</vTotTrib></ICMSTot>
        <IBSCBSTot>
          <vBCIBSCBS>5.00</vBCIBSCBS>
          <gIBS><vIBS>0.01</vIBS></gIBS>
          <gCBS><vCBS>0.52</vCBS></gCBS>
        </IBSCBSTot>
      </total>
    </infNFe>
  </NFe>
</nfeProc>`;

describe("persistirTributosNfcePdv", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("grava IBS/CBS e imposto aproximado da fixture quando a flag está ligada", async () => {
		vi.mocked(flagService.empresaDestacaIbsCbsDanfce).mockResolvedValue(true);
		vi.mocked(notaRepository.atualizarNotaFiscal).mockResolvedValue({} as never);
		vi.mocked(notaRepository.listarItensPorNotaFiscal).mockResolvedValue([
			{ id: "item-1", contador: 1 },
		] as never);
		vi.mocked(notaRepository.atualizarItemNotaFiscal).mockResolvedValue(
			{} as never,
		);

		await persistirTributosNfcePdv({
			idempresa: "emp-1",
			idnotafiscal: "nf-1",
			xml: XML_FIXTURE_NOTA_64,
		});

		expect(notaRepository.atualizarNotaFiscal).toHaveBeenCalledWith(
			"nf-1",
			expect.objectContaining({
				valoribs: "0.01",
				valorcbs: "0.52",
				impostoaproximado: "0.53",
			}),
		);
		expect(notaRepository.atualizarItemNotaFiscal).toHaveBeenCalledWith(
			"item-1",
			expect.objectContaining({
				valoribs: "0.01",
				valorcbs: "0.52",
				cstibs: "000",
			}),
		);
	});

	it("usa IBS+CBS como imposto aproximado quando a fixture não tem vTotTrib", async () => {
		vi.mocked(flagService.empresaDestacaIbsCbsDanfce).mockResolvedValue(true);
		vi.mocked(notaRepository.atualizarNotaFiscal).mockResolvedValue({} as never);
		vi.mocked(notaRepository.listarItensPorNotaFiscal).mockResolvedValue([
			{ id: "item-1", contador: 1 },
		] as never);
		vi.mocked(notaRepository.atualizarItemNotaFiscal).mockResolvedValue(
			{} as never,
		);

		const xmlSemVTotTrib = XML_FIXTURE_NOTA_64.replace(
			/\s*<vTotTrib>0\.53<\/vTotTrib>/g,
			"",
		);

		await persistirTributosNfcePdv({
			idempresa: "emp-1",
			idnotafiscal: "nf-1",
			xml: xmlSemVTotTrib,
		});

		expect(notaRepository.atualizarNotaFiscal).toHaveBeenCalledWith(
			"nf-1",
			expect.objectContaining({
				valoribs: "0.01",
				valorcbs: "0.52",
				impostoaproximado: "0.53",
			}),
		);
	});

	it("não grava nada quando a flag está desligada", async () => {
		vi.mocked(flagService.empresaDestacaIbsCbsDanfce).mockResolvedValue(false);

		await persistirTributosNfcePdv({
			idempresa: "emp-1",
			idnotafiscal: "nf-1",
			xml: XML_FIXTURE_NOTA_64,
		});

		expect(notaRepository.atualizarNotaFiscal).not.toHaveBeenCalled();
		expect(notaRepository.atualizarItemNotaFiscal).not.toHaveBeenCalled();
	});
});
