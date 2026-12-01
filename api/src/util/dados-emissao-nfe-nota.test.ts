import { describe, expect, it } from "vitest";
import {
	extrairDadosEmissaoNfeSalvos,
	montarSnapshotEmissaoNfe,
} from "./dados-emissao-nfe-nota.js";

describe("montarSnapshotEmissaoNfe", () => {
	it("preserva local de entrega e idDest para transmissão e reemissão", () => {
		const localEntrega = {
			nomeEvento: "Feira Comercial",
			dataInicioEvento: "2026-09-10",
			dataFimEvento: "2026-09-12",
			fundamentoLegal: "Tratamento fiscal validado pelo emitente",
			nome: "Feira Comercial",
			logradouro: "Rua da Exposição",
			numero: "100",
			bairro: "Centro",
			codigoMunicipio: "3550308",
			municipio: "São Paulo",
			uf: "SP",
			cep: "01001000",
		};

		const snapshot = montarSnapshotEmissaoNfe({
			idDest: 2,
			localEntrega,
		});

		expect(snapshot.emissao?.idDest).toBe(2);
		expect(snapshot.emissao?.localEntrega).toEqual(localEntrega);
		expect(extrairDadosEmissaoNfeSalvos(snapshot)?.localEntrega).toEqual(
			localEntrega,
		);
	});

	it("preserva o desconto global separado do endereço resolvido", () => {
		const endereco = {
			logradouro: "Rua do Cliente",
			numero: "20",
			bairro: "Centro",
			codigoMunicipio: "3550308",
			municipio: "São Paulo",
			uf: "SP",
			cep: "01001000",
		};
		const snapshot = montarSnapshotEmissaoNfe({
			informarEnderecoEntregaManual: false,
			enderecoEntregaResolvido: endereco,
			totais: { desconto: 4 },
		});

		expect(snapshot.emissao?.totais?.desconto).toBe(4);
		expect(snapshot.emissao?.informarEnderecoEntregaManual).toBe(false);
		expect(snapshot.emissao?.enderecoEntregaResolvido).toEqual(endereco);
		expect(extrairDadosEmissaoNfeSalvos(snapshot)?.enderecoEntregaResolvido).toEqual(
			endereco,
		);
	});

	it("preserva múltiplas formas de pagamento, card, vTroco e conciliação junto com formaPagamento legado", () => {
		const pagamento = {
			formas: [
				{ tPag: "01", vPag: 50, indPag: 0 },
				{
					tPag: "03",
					vPag: 60,
					indPag: 1,
					card: { tpIntegra: 2, CNPJ: "10579611000190", tBand: "01", cAut: "123" },
				},
			],
			vTroco: 5,
		};
		const conciliacao = {
			cNF: "48291037",
			tpEmis: 1,
			dhEmi: "2026-11-26T10:15:30-03:00",
			chavePrevista: "35261110579611000190550010000000421482910370",
		};
		const integracao = {
			financeiroGeradoEm: "2026-11-26T10:16:00-03:00",
			lancamentosCaixa: 1,
		};

		const snapshot = montarSnapshotEmissaoNfe({
			pagamento,
			conciliacao,
			integracao,
		});

		expect(snapshot.emissao?.formaPagamento).toBe("01");
		expect(snapshot.emissao?.pagamento).toEqual(pagamento);
		expect(snapshot.emissao?.integracao).toEqual(integracao);
		expect(snapshot.conciliacao).toEqual(conciliacao);
		expect(extrairDadosEmissaoNfeSalvos(snapshot)?.pagamento).toEqual(pagamento);
	});
});
