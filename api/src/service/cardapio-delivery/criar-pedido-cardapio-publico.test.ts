import { beforeEach, describe, expect, it, vi } from "vitest";
import { criarPedidoCardapioPublicoService } from "./criar-pedido-cardapio-publico.js";

vi.mock("@/repositories/cardapio-delivery-repositories.js", () => ({
	buscarCardapioDeliveryPorSlug: vi.fn(),
	buscarPedidoCardapioPorClientOrderId: vi.fn(),
	buscarProdutosCardapioPorIds: vi.fn(),
	criarPedidoCardapioDelivery: vi.fn(),
	protocoloCardapioExiste: vi.fn(),
}));

vi.mock("@/repositories/tipo-documento-financeiro-repositories.js", () => ({
	buscarTipoDocumentoFinanceiroPorId: vi.fn(),
}));

import * as repo from "@/repositories/cardapio-delivery-repositories.js";
import * as meios from "@/repositories/tipo-documento-financeiro-repositories.js";

const cardapio = {
	id: "c1",
	idempresa: "e1",
	slug: "pizzaria",
	ativo: 1,
	habilitadelivery: 1,
	habilitaretirada: 1,
	taxaentregapadrao: "8",
	pedidominimo: "0",
	bairrosentrega: [{ nome: "Centro", taxa: 5 }],
	horario: { ativo: 0, modo: "simples", timezone: "America/Sao_Paulo" },
	camposfinalizacao: [
		{
			id: "modalidade",
			tipo: "modalidade",
			rotulo: "Tipo",
			obrigatorio: 1,
			ordem: 0,
		},
		{
			id: "endereco",
			tipo: "endereco",
			rotulo: "Endereço",
			obrigatorio: 1,
			ordem: 1,
			condicao: { campoid: "modalidade", valor: "delivery" },
		},
		{
			id: "pagamento",
			tipo: "pagamento",
			rotulo: "Pagamento",
			obrigatorio: 1,
			ordem: 2,
		},
	],
	idmeiospagamento: ["pix1"],
	chavepix: "chave@pix",
};

describe("criarPedidoCardapioPublicoService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(repo.buscarCardapioDeliveryPorSlug).mockResolvedValue(
			cardapio as never,
		);
		vi.mocked(repo.buscarPedidoCardapioPorClientOrderId).mockResolvedValue(
			undefined,
		);
		vi.mocked(repo.protocoloCardapioExiste).mockResolvedValue(false);
		vi.mocked(meios.buscarTipoDocumentoFinanceiroPorId).mockResolvedValue({
			id: "pix1",
			idempresa: "e1",
			descricao: "PIX",
			inativo: 0,
		} as never);
		vi.mocked(repo.buscarProdutosCardapioPorIds).mockResolvedValue([
			{
				id: "p1",
				descricao: "Calabresa",
				nome: "Calabresa",
				preco: "40",
				espizza: 1,
				idgrupogourmet: "g1",
				codigo: 1,
				ean: null,
			},
			{
				id: "p2",
				descricao: "Frango",
				nome: "Frango",
				preco: "50",
				espizza: 1,
				idgrupogourmet: "g1",
				codigo: 2,
				ean: null,
			},
		]);
		vi.mocked(repo.criarPedidoCardapioDelivery).mockImplementation(
			async (dados) =>
				({
					...dados,
					id: "pedido1",
					status: "pendente",
				}) as never,
		);
	});

	it("recalcula pizza meio a meio e taxa do bairro", async () => {
		const resultado = await criarPedidoCardapioPublicoService({
			slug: "pizzaria",
			clientorderid: "11111111-1111-1111-1111-111111111111",
			nomecliente: "Ana",
			telefone: "11999999999",
			respostas: [
				{ campoid: "modalidade", valor: "delivery" },
				{ campoid: "pagamento", valor: "pix1" },
				{ campoid: "endereco", valor: "Rua A" },
				{ campoid: "numero", valor: "10" },
				{ campoid: "bairro", valor: "Centro" },
			],
			itens: [{ idproduto: "p1", quantidade: 1, idprodutomeio: "p2" }],
		});

		expect(resultado.success).toBe(true);
		if (!resultado.success) return;
		expect(resultado.body?.subtotal).toBe(50);
		expect(resultado.body?.valorentrega).toBe(5);
		expect(resultado.body?.total).toBe(55);
		expect(repo.criarPedidoCardapioDelivery).toHaveBeenCalled();
	});

	it("rejeita pedido abaixo do mínimo", async () => {
		vi.mocked(repo.buscarCardapioDeliveryPorSlug).mockResolvedValue({
			...cardapio,
			pedidominimo: "80",
		} as never);
		const resultado = await criarPedidoCardapioPublicoService({
			slug: "pizzaria",
			clientorderid: "22222222-2222-2222-2222-222222222222",
			nomecliente: "Ana",
			telefone: "11999999999",
			respostas: [
				{ campoid: "modalidade", valor: "retirada" },
				{ campoid: "pagamento", valor: "pix1" },
			],
			itens: [{ idproduto: "p1", quantidade: 1 }],
		});
		expect(resultado.success).toBe(false);
		if (resultado.success) return;
		expect(resultado.error).toMatch(/mínimo/i);
	});

	it("zera taxa na retirada", async () => {
		const resultado = await criarPedidoCardapioPublicoService({
			slug: "pizzaria",
			clientorderid: "33333333-3333-3333-3333-333333333333",
			nomecliente: "Ana",
			telefone: "11999999999",
			respostas: [
				{ campoid: "modalidade", valor: "retirada" },
				{ campoid: "pagamento", valor: "pix1" },
			],
			itens: [{ idproduto: "p1", quantidade: 1 }],
		});
		expect(resultado.success).toBe(true);
		if (!resultado.success) return;
		expect(resultado.body?.valorentrega).toBe(0);
		expect(resultado.body?.total).toBe(40);
	});

	it("valida obrigatoriedade de campos condicionais com operadores igual, diferente e preenchido", async () => {
		vi.mocked(repo.buscarCardapioDeliveryPorSlug).mockResolvedValue({
			...cardapio,
			camposfinalizacao: [
				...cardapio.camposfinalizacao,
				{
					id: "troco",
					tipo: "texto",
					rotulo: "Troco para quanto?",
					obrigatorio: 1,
					ordem: 3,
					condicao: {
						campoid: "pagamento",
						operador: "igual",
						valor: "pix1",
					},
				},
				{
					id: "observacao-troco",
					tipo: "texto",
					rotulo: "Detalhe do troco",
					obrigatorio: 1,
					ordem: 4,
					condicao: {
						campoid: "troco",
						operador: "preenchido",
						valor: "",
					},
				},
				{
					id: "motivo-nao-retirada",
					tipo: "texto",
					rotulo: "Referência extra",
					obrigatorio: 1,
					ordem: 5,
					condicao: {
						campoid: "modalidade",
						operador: "diferente",
						valor: "retirada",
					},
				},
			],
		} as never);

		const semTroco = await criarPedidoCardapioPublicoService({
			slug: "pizzaria",
			clientorderid: "44444444-4444-4444-4444-444444444444",
			nomecliente: "Ana",
			telefone: "11999999999",
			respostas: [
				{ campoid: "modalidade", valor: "retirada" },
				{ campoid: "pagamento", valor: "pix1" },
			],
			itens: [{ idproduto: "p1", quantidade: 1 }],
		});
		expect(semTroco.success).toBe(false);
		if (!semTroco.success) {
			expect(semTroco.error).toMatch(/Troco para quanto/i);
		}

		const semDetalheEmCadeia = await criarPedidoCardapioPublicoService({
			slug: "pizzaria",
			clientorderid: "55555555-5555-5555-5555-555555555555",
			nomecliente: "Ana",
			telefone: "11999999999",
			respostas: [
				{ campoid: "modalidade", valor: "retirada" },
				{ campoid: "pagamento", valor: "pix1" },
				{ campoid: "troco", valor: "50" },
			],
			itens: [{ idproduto: "p1", quantidade: 1 }],
		});
		expect(semDetalheEmCadeia.success).toBe(false);
		if (!semDetalheEmCadeia.success) {
			expect(semDetalheEmCadeia.error).toMatch(/Detalhe do troco/i);
		}

		const completoRetirada = await criarPedidoCardapioPublicoService({
			slug: "pizzaria",
			clientorderid: "66666666-6666-6666-6666-666666666666",
			nomecliente: "Ana",
			telefone: "11999999999",
			respostas: [
				{ campoid: "modalidade", valor: "retirada" },
				{ campoid: "pagamento", valor: "pix1" },
				{ campoid: "troco", valor: "50" },
				{ campoid: "observacao-troco", valor: "Notas pequenas" },
			],
			itens: [{ idproduto: "p1", quantidade: 1 }],
		});
		expect(completoRetirada.success).toBe(true);
	});

	it("oculta campo neto em cadeia quando o campo pai está oculto", async () => {
		vi.mocked(repo.buscarCardapioDeliveryPorSlug).mockResolvedValue({
			...cardapio,
			camposfinalizacao: [
				...cardapio.camposfinalizacao,
				{
					id: "campo-pai",
					tipo: "texto",
					rotulo: "Pai",
					obrigatorio: 0,
					ordem: 3,
					condicao: {
						campoid: "modalidade",
						operador: "igual",
						valor: "delivery",
					},
				},
				{
					id: "campo-filho",
					tipo: "texto",
					rotulo: "Filho",
					obrigatorio: 1,
					ordem: 4,
					condicao: {
						campoid: "campo-pai",
						operador: "igual",
						valor: "sim",
					},
				},
			],
		} as never);

		const resultado = await criarPedidoCardapioPublicoService({
			slug: "pizzaria",
			clientorderid: "77777777-7777-7777-7777-777777777777",
			nomecliente: "Ana",
			telefone: "11999999999",
			respostas: [
				{ campoid: "modalidade", valor: "retirada" },
				{ campoid: "pagamento", valor: "pix1" },
				{ campoid: "campo-pai", valor: "sim" },
			],
			itens: [{ idproduto: "p1", quantidade: 1 }],
		});
		expect(resultado.success).toBe(true);
	});

	it("rejeita observação acima de 255 caracteres e valida campo numérico", async () => {
		vi.mocked(repo.buscarCardapioDeliveryPorSlug).mockResolvedValue({
			...cardapio,
			camposfinalizacao: [
				...cardapio.camposfinalizacao,
				{
					id: "observacao",
					tipo: "observacao",
					rotulo: "Observação",
					obrigatorio: 0,
					ordem: 3,
				},
				{
					id: "troco",
					tipo: "numero",
					rotulo: "Troco para quanto?",
					obrigatorio: 0,
					ordem: 4,
					mascara: "moeda",
				},
			],
		} as never);

		const obsLonga = await criarPedidoCardapioPublicoService({
			slug: "pizzaria",
			clientorderid: "88888888-8888-8888-8888-888888888888",
			nomecliente: "Ana",
			telefone: "11999999999",
			respostas: [
				{ campoid: "modalidade", valor: "retirada" },
				{ campoid: "pagamento", valor: "pix1" },
				{ campoid: "observacao", valor: "a".repeat(256) },
			],
			itens: [{ idproduto: "p1", quantidade: 1 }],
		});
		expect(obsLonga.success).toBe(false);
		if (!obsLonga.success) {
			expect(obsLonga.error).toMatch(/255/);
		}

		const trocoInvalido = await criarPedidoCardapioPublicoService({
			slug: "pizzaria",
			clientorderid: "99999999-9999-9999-9999-999999999999",
			nomecliente: "Ana",
			telefone: "11999999999",
			respostas: [
				{ campoid: "modalidade", valor: "retirada" },
				{ campoid: "pagamento", valor: "pix1" },
				{ campoid: "troco", valor: "abc" },
			],
			itens: [{ idproduto: "p1", quantidade: 1 }],
		});
		expect(trocoInvalido.success).toBe(false);
		if (!trocoInvalido.success) {
			expect(trocoInvalido.error).toMatch(/número válido/i);
		}

		const trocoMenor = await criarPedidoCardapioPublicoService({
			slug: "pizzaria",
			clientorderid: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
			nomecliente: "Ana",
			telefone: "11999999999",
			respostas: [
				{ campoid: "modalidade", valor: "retirada" },
				{ campoid: "pagamento", valor: "pix1" },
				{ campoid: "troco", valor: "R$ 30,00" },
			],
			itens: [{ idproduto: "p1", quantidade: 1 }],
		});
		expect(trocoMenor.success).toBe(false);
		if (!trocoMenor.success) {
			expect(trocoMenor.error).toMatch(/troco deve ser maior/i);
		}

		const valido = await criarPedidoCardapioPublicoService({
			slug: "pizzaria",
			clientorderid: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
			nomecliente: "Ana",
			telefone: "11999999999",
			respostas: [
				{ campoid: "modalidade", valor: "retirada" },
				{ campoid: "pagamento", valor: "pix1" },
				{ campoid: "observacao", valor: "a".repeat(255) },
				{ campoid: "troco", valor: "R$ 50,00" },
			],
			itens: [{ idproduto: "p1", quantidade: 1 }],
		});
		expect(valido.success).toBe(true);
	});
});
