import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { DadosImportacaoItem } from "@/model/nota-fiscal-importacao-model.js";
import type { NotaFiscalItem } from "@/model/nota-fiscal-item-model.js";
import type { NotaFiscal } from "@/model/nota-fiscal-model.js";
import { reidratarTributosRascunhoImportacao } from "./reidratar-tributos-xml-importacao.js";

const xmlIbsCbs = readFileSync(
	join(
		dirname(fileURLToPath(import.meta.url)),
		"../../../util/__fixtures__/nfe-entrada-ibscbs.xml",
	),
	"utf8",
);

describe("reidratarTributosRascunhoImportacao IBS/CBS", () => {
	it("preenche IBS/CBS em rascunho antigo que já tinha ICMS/PIS", () => {
		const nota = {
			id: "nf-1",
			baseicms: "100.00",
			icms: "18.00",
			pis: "1.65",
			cofins: "7.60",
		} as NotaFiscal;

		const item = {
			id: "item-1",
			idnotafiscal: "nf-1",
			descricao: "PRODUTO COM IBS CBS",
			baseicms: "100.00",
			icms: "18.00",
			pis: "1.65",
			cofins: "7.60",
			dadosimportacao: {
				descricaoFornecedor: "PRODUTO COM IBS CBS",
				statusVinculo: "pendente",
				confirmarCadastro: false,
				fatorConversao: "1",
				quantidadeXml: "2",
				quantidadeEstoque: "2",
				precounitarioXml: "50",
				precounitarioEstoque: "50",
				tributacao: {
					situacaotributaria: "00",
					baseicms: "100.00",
					icms: "18.00",
					pis: "1.65",
					cofins: "7.60",
				},
			} satisfies DadosImportacaoItem,
		} as NotaFiscalItem & { dadosimportacao: DadosImportacaoItem | null };

		const resultado = reidratarTributosRascunhoImportacao(
			nota,
			[item],
			xmlIbsCbs,
		);

		expect(resultado.nota.valoribs).toBe("0.10");
		expect(resultado.nota.valorcbs).toBe("0.90");
		expect(resultado.itens[0]?.classtributariaibs).toBe("000001");
		expect(resultado.itens[0]?.valoribs).toBe("0.10");
		expect(resultado.itens[0]?.valorcbs).toBe("0.90");
		expect(
			resultado.itens[0]?.dadosimportacao?.tributacao.classtributariaibs,
		).toBe("000001");
		expect(resultado.itens[0]?.dadosimportacao?.tributacao.valoribs).toBe(
			"0.10",
		);
	});
});
