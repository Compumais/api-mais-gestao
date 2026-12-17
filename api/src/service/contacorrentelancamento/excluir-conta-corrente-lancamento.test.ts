import { beforeEach, describe, expect, it, vi } from "vitest";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import {
	carregarDadosEstorno,
	type DadosEstorno,
} from "@/repositories/estorno-movimentacao-repositories.js";
import {
	operarExclusaoMovimentacao,
	validarDadosEstorno,
} from "./operacao-exclusao-movimentacao.js";

vi.mock("@/repositories/estorno-movimentacao-repositories.js");
vi.mock("@/repositories/entidade-repositories.js");
const fixture = () =>
	({
		movimento: {
			id: "m",
			idcontacorrente: "a",
			evento: 10,
			idlancamentoestornado: null,
		},
		baixa: {
			id: "b",
			idfinanceiro: "f",
			evento: 10,
			cancelado: 0,
			valorbaixa: "110",
			juros: "10",
			multa: "5",
			desconto: "5",
		},
		titulo: {
			id: "f",
			idempresa: "e",
			documento: "DOC",
			tipo: "R",
			status: "P",
		},
		contas: [{ id: "a", idempresa: "e", descricao: "Caixa" }],
		movimentos: [{ id: "m", idcontacorrente: "a", tipo: "C", valor: "110" }],
		baixas: [{ id: "b" }],
		contrapartidas: [],
		evento: 10,
	}) as unknown as DadosEstorno;
describe("exclusão e contexto financeiro", () => {
	beforeEach(() => vi.resetAllMocks());
	it("reabre o principal abatido e informa a conta afetada", () => {
		expect(
			validarDadosEstorno(fixture(), "e", { idmovimento: "m" }),
		).toMatchObject({
			operacao: "estornar",
			titulo: { valorReabertura: "100.00" },
			movimentacoes: [{ id: "m", conta: "Caixa" }],
		});
	});
	it("preserva o título quando o movimento é avulso", () => {
		const dados = fixture();
		dados.baixa = undefined;
		dados.baixas = [];
		expect(validarDadosEstorno(dados, "e", { idmovimento: "m" })).toEqual({
			operacao: "excluir",
			idmovimento: "m",
		});
	});
	it.each([
		"estornada",
		"contrapartida",
		"ambigua",
		"outra-empresa",
		"invalida",
	])("recusa a situação %s", (caso) => {
		const dados = fixture();
		if (caso === "estornada" && dados.baixa) dados.baixa.cancelado = 1;
		if (caso === "contrapartida" && dados.movimento)
			dados.movimento.idlancamentoestornado = "original";
		if (caso === "ambigua" && dados.baixas[0])
			dados.baixas.push({ ...dados.baixas[0], id: "outra" });
		if (caso === "outra-empresa" && dados.contas[0])
			dados.contas[0].idempresa = "outra";
		if (caso === "invalida" && dados.movimentos[0])
			dados.movimentos[0].tipo = "?";
		expect(() =>
			validarDadosEstorno(dados, "e", { idmovimento: "m" }),
		).toThrow();
	});
	it("retorna 404 para movimento inexistente", async () => {
		vi.mocked(carregarDadosEstorno).mockResolvedValue(null);
		expect(
			await operarExclusaoMovimentacao({
				alvo: { idmovimento: "m" },
				idusuario: "u",
				consultar: true,
			}),
		).toMatchObject({ status: 404 });
	});
	it("valida pertencimento antes de revelar o título", async () => {
		vi.mocked(carregarDadosEstorno).mockResolvedValue(fixture());
		vi.mocked(verificarUsuarioPertenceEmpresa).mockResolvedValue(false);
		expect(
			await operarExclusaoMovimentacao({
				alvo: { idmovimento: "m" },
				idusuario: "u",
				consultar: true,
			}),
		).toMatchObject({ status: 403 });
	});
});
