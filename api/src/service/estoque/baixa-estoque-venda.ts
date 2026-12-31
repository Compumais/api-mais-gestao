import type { HttpResponse } from "@/model/http-model.js";
import { buscarConfiguracaoPdvPorEmpresa } from "@/repositories/configuracao-pdv-repositories.js";
import {
	buscarEntidadePorId,
	verificarUsuarioPertenceEmpresa,
} from "@/repositories/entidade-repositories.js";
import { listarMovimentosEstoquePorIdOriginal } from "@/repositories/movimento-estoque-repositories.js";
import { buscarNfceConfiguracaoPorEmpresa } from "@/repositories/nfce-configuracao-repositories.js";
import {
	atualizarVendaPdvGourmet,
	buscarVendaPdvGourmetPorId,
} from "@/repositories/venda-pdv-gourmet-repositories.js";
import { empresaPermiteVendaSemEstoque } from "@/service/configuracao-pdv/venda-sem-estoque.js";
import {
	emitirNfceVendaPdvService,
	type ResultadoEmissaoNfcePdv,
} from "@/service/nfce-emissao/emitir-nfce-venda-pdv.js";
import {
	emitirNfeVendaPdvService,
	type ResultadoEmissaoNfePdv,
} from "@/service/nfe-emissao/emitir-nfe-venda-pdv.js";
import { garantirProducaoNaVendaService } from "@/service/producao/garantir-producao-na-venda.js";
import { isAmbienteHomologacao } from "@/util/ambiente-sefaz.js";
import { avaliarEmissaoNfcePorPagamento } from "@/util/avaliar-emissao-nfce-pagamento.js";
import { httpOk, httpProibido } from "@/util/http-util.js";
import { normalizarMeiosPagamentoNfce } from "@/util/nfce-config-padrao.js";
import {
	TIPO_DOCUMENTO_ESTOQUE,
	TIPO_ESTOQUE,
	tipoEstoqueAfetouOperacional,
} from "@/util/tipo-estoque.js";
import {
	documentoEhCnpj,
	validarCnpj,
} from "@/util/validar-documento-brasil.js";
import { agruparItensBaixaPorProduto } from "./agrupar-itens-baixa-venda.js";
import { complementarBaixaFiscalVendaPdv } from "./complementar-baixa-fiscal-venda-pdv.js";
import { registrarMovimentoEstoque } from "./registrar-movimento-estoque.js";

export type ItemBaixaEstoqueVenda = {
	idproduto: string;
	quantidade: string;
	precounitario: string;
	nomeproduto?: string;
};

export type BaixaEstoqueVendaParametros = {
	idempresa: string;
	idusuario: string;
	idvenda: string;
	itens: ItemBaixaEstoqueVenda[];
	pagamentos: {
		valordinheiro?: string | null;
		valorcartao?: string | null;
		valorcartaocredito?: string | null;
		valorcartaodebito?: string | null;
		valorpix?: string | null;
		valorprepago?: string | null;
		valortroco?: string | null;
		valortotal?: string | null;
		desconto?: string | null;
		valoracrescimo?: string | null;
		valortaxaservico?: string | null;
		valorcouverartistico?: string | null;
		valorentrega?: string | null;
	};
	emitirNfce?: boolean;
};

export type ResultadoBaixaEstoqueVenda = {
	movimentosRegistrados: number;
	deveEmitirNfce: boolean;
	meiosUtilizados: string[];
	avisos: string[];
	emissaoNfce?: ResultadoEmissaoNfcePdv;
	emissaoNfe?: ResultadoEmissaoNfePdv;
	modelo?: "55" | "65";
	idnotafiscal?: string;
	chave?: string;
	erro?: string;
	pendencias?: Array<{ codigo: string; mensagem: string }>;
};

const MENSAGEM_CNPJ_FLAG_DESLIGADA =
	"Cliente com CNPJ exige NF-e modelo 55. Ative a opção Emitir NF-e 55 para CNPJ nas configurações do PDV ou emita a NF-e pela retaguarda antes de concluir. Também é possível remover o cliente ou trocar o documento se a venda for para consumidor.";

export async function baixaEstoqueVendaService({
	idempresa,
	idusuario,
	idvenda,
	itens,
	pagamentos,
	emitirNfce = true,
}: BaixaEstoqueVendaParametros): Promise<
	HttpResponse<ResultadoBaixaEstoqueVenda>
> {
	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		idempresa,
	);

	if (!usuarioPertenceEmpresa) {
		return httpProibido();
	}

	const configNfce = await buscarNfceConfiguracaoPorEmpresa(idempresa);
	const homologacao = isAmbienteHomologacao(configNfce?.ambiente);
	const meiosConfig = normalizarMeiosPagamentoNfce(
		configNfce?.meiospagamentonfce,
	);
	const avaliacao = avaliarEmissaoNfcePorPagamento(pagamentos, meiosConfig);
	const deveEmitir = avaliacao.deveEmitir && emitirNfce;

	const avisos: string[] = [];
	let movimentosRegistrados = 0;
	const vendaSemEstoque = await empresaPermiteVendaSemEstoque(idempresa);

	// Homologação SEFAZ: emite NFC-e de teste, sem baixa operacional nem fiscal.
	if (!homologacao) {
		const movimentosExistentes =
			await listarMovimentosEstoquePorIdOriginal(idvenda);
		const itensJaBaixadosOperacional = new Set(
			movimentosExistentes
				.filter(
					(movimento) =>
						(movimento.cancelado ?? 0) === 0 &&
						movimento.iditemoriginal &&
						tipoEstoqueAfetouOperacional(movimento.tipoestoque),
				)
				.map((movimento) => movimento.iditemoriginal as string),
		);

		// Regra canônica PDV: na finalização baixa sempre o operacional.
		// O fiscal só é baixado após NFC-e autorizada (complemento abaixo).
		const itensAgrupados = agruparItensBaixaPorProduto(itens);
		for (const item of itensAgrupados) {
			const qty = item.quantidade;
			if (qty <= 0) continue;

			if (itensJaBaixadosOperacional.has(item.idproduto)) {
				movimentosRegistrados++;
				continue;
			}

			const valorTotal = item.valorTotal.toFixed(2);

			try {
				const producao = await garantirProducaoNaVendaService({
					idempresa,
					idproduto: item.idproduto,
					quantidade: qty.toFixed(6),
					idoriginal: idvenda,
					tipoestoque: TIPO_ESTOQUE.OPERACIONAL,
					idusuario,
					ignorarValidacaoEstoque: vendaSemEstoque,
				});

				if (!producao.success) {
					avisos.push(
						`Produção na venda falhou (${item.nomeproduto ?? item.idproduto}): ${producao.error ?? "erro"}`,
					);
					continue;
				}

				const movimento = await registrarMovimentoEstoque({
					idempresa,
					idproduto: item.idproduto,
					quantidade: qty.toFixed(6),
					sentido: "saida",
					tipoestoque: TIPO_ESTOQUE.OPERACIONAL,
					tipodocumento: TIPO_DOCUMENTO_ESTOQUE.PDV,
					idoriginal: idvenda,
					iditemoriginal: item.idproduto,
					valortotal: valorTotal,
					permitirSemLote: true,
					permitirSaldoNegativo: vendaSemEstoque,
				});

				if (movimento) movimentosRegistrados++;
			} catch (erro) {
				console.error(
					`[estoque] Falha ao baixar estoque do produto ${item.nomeproduto ?? item.idproduto}:`,
					erro,
				);
				avisos.push(
					`Falha ao baixar estoque: ${item.nomeproduto ?? item.idproduto}`,
				);
			}
		}
	} else {
		avisos.push(
			"NFC-e em homologação: estoque operacional e fiscal não foram movimentados.",
		);
	}

	try {
		await atualizarVendaPdvGourmet(idvenda, {
			deveemitirnfce: deveEmitir,
		});
	} catch (erro) {
		console.error("[estoque] Falha ao marcar deveemitirnfce na venda:", erro);
		avisos.push("Falha ao registrar flag de emissão NFC-e na venda");
	}

	let emissaoNfce: ResultadoEmissaoNfcePdv | undefined;
	let emissaoNfe: ResultadoEmissaoNfePdv | undefined;
	let modelo: "55" | "65" | undefined;
	let idnotafiscal: string | undefined;
	let chave: string | undefined;
	let erroFiscal: string | undefined;
	let pendenciasFiscais:
		| Array<{ codigo: string; mensagem: string }>
		| undefined;

	if (deveEmitir) {
		const venda = await buscarVendaPdvGourmetPorId(idvenda);
		const entidade = venda?.identidade
			? await buscarEntidadePorId(venda.identidade)
			: null;
		const documentoCliente = entidade?.cnpjcpf ?? "";

		if (documentoEhCnpj(documentoCliente)) {
			if (!validarCnpj(documentoCliente)) {
				erroFiscal =
					"CNPJ inválido. Não é possível emitir NFC-e nem NF-e para este documento.";
				avisos.push(erroFiscal);
			} else {
				const configPdv = await buscarConfiguracaoPdvPorEmpresa(idempresa);
				if (configPdv?.emitirnfe55cnpj !== 1) {
					erroFiscal = MENSAGEM_CNPJ_FLAG_DESLIGADA;
					avisos.push(erroFiscal);
				} else {
					console.info(`[pdv] Emitindo NF-e 55 para venda ${idvenda}`);
					const emissao = await emitirNfeVendaPdvService({
						idempresa,
						idusuario,
						idvenda,
					});
					if (emissao.success && emissao.body) {
						emissaoNfe = emissao.body;
						modelo = "55";
						idnotafiscal = emissao.body.idnotafiscal;
						chave = emissao.body.chave;
						erroFiscal = emissao.body.erro;
						pendenciasFiscais = emissao.body.pendencias;
						if (emissao.body.emitida && !homologacao) {
							const complemento = await complementarBaixaFiscalVendaPdv({
								idempresa,
								idvenda,
								itens,
								idusuario,
								vendaSemEstoque,
							});
							movimentosRegistrados += complemento.movimentosRegistrados;
							avisos.push(...complemento.avisos);
						} else if (emissao.body.emitida && homologacao) {
							avisos.push(
								"NF-e autorizada em homologação: baixa fiscal não aplicada.",
							);
						} else {
							avisos.push(
								emissao.body.erro ??
									emissao.body.xMotivo ??
									"Falha na emissão da NF-e 55",
							);
						}
					} else {
						erroFiscal = "Falha ao comunicar com o serviço de emissão NF-e";
						avisos.push(erroFiscal);
					}
				}
			}

			return httpOk({
				movimentosRegistrados,
				deveEmitirNfce: deveEmitir,
				meiosUtilizados: avaliacao.meiosUtilizados,
				avisos,
				...(emissaoNfe ? { emissaoNfe } : {}),
				...(modelo ? { modelo } : {}),
				...(idnotafiscal ? { idnotafiscal } : {}),
				...(chave ? { chave } : {}),
				...(erroFiscal ? { erro: erroFiscal } : {}),
				...(pendenciasFiscais ? { pendencias: pendenciasFiscais } : {}),
			});
		}

		console.info(
			`[pdv] Emitindo NFC-e para venda ${idvenda} (meios: ${avaliacao.meiosUtilizados.join(", ")})`,
		);
		const emissao = await emitirNfceVendaPdvService({
			idempresa,
			idusuario,
			idvenda,
			pagamentos,
		});

		if (emissao.success && emissao.body) {
			emissaoNfce = emissao.body;
			modelo = "65";
			idnotafiscal = emissao.body.idnotafiscal;
			chave = emissao.body.chave;
			erroFiscal = emissao.body.erro;
			pendenciasFiscais = emissao.body.pendencias;
			if (emissao.body.emitida && !homologacao) {
				const complemento = await complementarBaixaFiscalVendaPdv({
					idempresa,
					idvenda,
					itens,
					idusuario,
					vendaSemEstoque,
				});
				movimentosRegistrados += complemento.movimentosRegistrados;
				avisos.push(...complemento.avisos);
			} else if (emissao.body.emitida && homologacao) {
				avisos.push(
					"NFC-e autorizada em homologação: baixa fiscal não aplicada.",
				);
			} else {
				const mensagem =
					emissao.body.erro ??
					emissao.body.xMotivo ??
					emissao.body.pendencias?.map((p) => p.mensagem).join("; ") ??
					"Falha na emissão da NFC-e";
				avisos.push(mensagem);
			}
		} else {
			avisos.push("Falha ao comunicar com o serviço de emissão NFC-e");
		}
	}

	return httpOk({
		movimentosRegistrados,
		deveEmitirNfce: deveEmitir,
		meiosUtilizados: avaliacao.meiosUtilizados,
		avisos,
		...(emissaoNfce ? { emissaoNfce } : {}),
		...(modelo ? { modelo } : {}),
		...(idnotafiscal ? { idnotafiscal } : {}),
		...(chave ? { chave } : {}),
		...(erroFiscal ? { erro: erroFiscal } : {}),
		...(pendenciasFiscais ? { pendencias: pendenciasFiscais } : {}),
	});
}
