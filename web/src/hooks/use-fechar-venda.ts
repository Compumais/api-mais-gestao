"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BaixaEstoqueVendaError } from "@/lib/avaliar-resultado-baixa-estoque";
import { baixarEstoqueVenda } from "@/lib/estoque-venda";
import {
	type CarrinhoLocalItem,
	calcularPrecoTotalItem,
	calcularTotalComTaxas,
	calcularTotalPago,
	calcularTroco,
	getNumeropdv,
	pagamentoCobreTotal,
	parseValor,
	STATUS_MESA,
} from "@/lib/gourmet-utils";
import type { FecharContaFormData } from "@/schemas/fechar-conta.schema";
import { contaMesaService } from "@/services/conta-mesa.service";
import type { ContaMesaItem } from "@/services/conta-mesa-item.service";
import { vendaPdvGourmetService } from "@/services/venda-pdv-gourmet.service";
import { vendaPdvItemService } from "@/services/venda-pdv-item.service";

interface FecharContaParams {
	idempresa: string;
	userId: string;
	idcontamesa: string;
	itens: ContaMesaItem[];
	subtotal: number;
	pagamento: FecharContaFormData;
}

interface FecharFatiaItensParams {
	idempresa: string;
	userId: string;
	idcontamesa: string;
	idsItens: string[];
	itensFatia: ContaMesaItem[];
	pagamento: FecharContaFormData;
}

interface FecharVendaRapidaParams {
	idempresa: string;
	userId: string;
	itens: CarrinhoLocalItem[];
	subtotal: number;
	pagamento: FecharContaFormData;
	idVendaExistente?: string;
	onVendaCriada?: (vendaId: string) => void;
}

interface FinalizarMesaContaParams {
	idempresa: string;
	userId: string;
	idcontamesa: string;
}

async function criarItensVenda(
	idempresa: string,
	idvenda: string,
	itens: Array<{
		idproduto: string;
		quantidade: string;
		precounitario: string;
		taxaservico?: number | null;
	}>,
) {
	for (const item of itens) {
		await vendaPdvItemService.criar({
			idempresa,
			idvenda,
			idproduto: item.idproduto,
			quantidade: item.quantidade,
			precounitario: item.precounitario,
			precototal: calcularPrecoTotalItem(item.quantidade, item.precounitario),
			precopromocao: "0",
			precoalterado: "0",
			taxaservico: item.taxaservico ?? 0,
		});
	}
}

export function useFecharVenda() {
	const queryClient = useQueryClient();

	const fecharContaMutation = useMutation({
		mutationFn: async ({
			idempresa,
			userId,
			idcontamesa,
			itens,
			subtotal,
			pagamento,
		}: FecharContaParams) => {
			const desconto = parseValor(pagamento.desconto);
			const taxaServico = parseValor(pagamento.valortaxaservico);
			const couvert = parseValor(pagamento.valorcouverartistico);
			const valortotal = calcularTotalComTaxas(
				subtotal,
				desconto,
				taxaServico,
				couvert,
			);
			const valortroco = calcularTroco(valortotal, pagamento);

			await contaMesaService.atualizar(idcontamesa, {
				status: STATUS_MESA.FECHADO,
				desconto: desconto.toFixed(2),
				valortaxaservico: taxaServico.toFixed(2),
				valorcouverartistico: couvert.toFixed(2),
				valortotal: valortotal.toFixed(2),
				valordinheiro: parseValor(pagamento.valordinheiro).toFixed(2),
				valorcartaocredito: parseValor(pagamento.valorcartaocredito).toFixed(2),
				valorcartaodebito: parseValor(pagamento.valorcartaodebito).toFixed(2),
				valorcartao: parseValor(pagamento.valorcartao).toFixed(2),
				valorpix: parseValor(pagamento.valorpix).toFixed(2),
				valorprepago: parseValor(pagamento.valorprepago).toFixed(2),
				valortroco: valortroco.toFixed(2),
				valorpendente: "0",
				usuarioquefechouconta: userId,
			});

			const venda = await vendaPdvGourmetService.criar({
				idempresa,
				idcontamesa,
				numeropdv: getNumeropdv(),
				usuarioquefechouvenda: userId,
				vendalocal: 1,
				valordinheiro: parseValor(pagamento.valordinheiro).toFixed(2),
				valorcartaocredito: parseValor(pagamento.valorcartaocredito).toFixed(2),
				valorcartaodebito: parseValor(pagamento.valorcartaodebito).toFixed(2),
				valorcartao: parseValor(pagamento.valorcartao).toFixed(2),
				valorpix: parseValor(pagamento.valorpix).toFixed(2),
				valorprepago: parseValor(pagamento.valorprepago).toFixed(2),
				valortroco: valortroco.toFixed(2),
				valortotal: valortotal.toFixed(2),
				...(pagamento.identidade ? { identidade: pagamento.identidade } : {}),
				...(pagamento.idcondicaopagto
					? { idcondicaopagto: pagamento.idcondicaopagto }
					: {}),
				...(pagamento.pagamentosErp?.length
					? { pagamentosErp: pagamento.pagamentosErp }
					: {}),
			});

			await criarItensVenda(idempresa, venda.id, itens);

			const baixa = await baixarEstoqueVenda({
				idempresa,
				idvenda: venda.id,
				itens: itens.map((item) => ({
					idproduto: item.idproduto,
					nomeproduto: item.nomeproduto ?? "",
					quantidade: item.quantidade,
					precounitario: item.precounitario,
				})),
				pagamentos: {
					valordinheiro: pagamento.valordinheiro,
					valorcartaocredito: pagamento.valorcartaocredito,
					valorcartaodebito: pagamento.valorcartaodebito,
					valorcartao: pagamento.valorcartao,
					valorpix: pagamento.valorpix,
					valorprepago: pagamento.valorprepago,
					valortroco: valortroco.toFixed(2),
					valortotal: valortotal.toFixed(2),
				},
			});

			return { venda, baixa };
		},
		onSuccess: (resultado, variables) => {
			queryClient.invalidateQueries({ queryKey: ["contas-mesa"] });
			queryClient.invalidateQueries({
				queryKey: ["conta-mesa", variables.idcontamesa],
			});
			queryClient.invalidateQueries({
				queryKey: ["conta-mesa-itens", variables.idcontamesa],
			});
			queryClient.invalidateQueries({
				queryKey: ["nfce", variables.idempresa],
			});
			if (
				resultado.baixa?.modelo === "55" &&
				resultado.baixa.emissaoNfe?.emitida
			) {
				toast.success("Conta fechada e NF-e 55 emitida!");
			} else if (resultado.baixa?.emissaoNfce?.emitida) {
				toast.success("Conta fechada e NFC-e emitida!");
			} else if (!resultado.baixa?.deveEmitirNfce) {
				if (resultado.baixa.meiosUtilizados.length > 0) {
					toast.info(
						"Conta fechada sem NFC-e: meio de pagamento não habilitado na configuração fiscal.",
					);
				} else {
					toast.success("Conta fechada com sucesso!");
				}
			}
		},
		onError: (error: Error) => {
			if (error instanceof BaixaEstoqueVendaError) return;
			toast.error(error.message || "Erro ao fechar conta");
		},
	});

	const fecharFatiaItensMutation = useMutation({
		mutationFn: async ({
			idempresa,
			userId,
			idcontamesa,
			idsItens,
			itensFatia,
			pagamento,
		}: FecharFatiaItensParams) => {
			const resultado = await contaMesaService.fecharFatiaItens(idcontamesa, {
				idempresa,
				numeropdv: getNumeropdv(),
				idsItens,
				pagamento,
			});

			const valortotal = parseValor(resultado.venda.valortotal);
			const valortroco = parseValor(resultado.venda.valortroco);

			const baixa = await baixarEstoqueVenda({
				idempresa,
				idvenda: resultado.venda.id,
				itens: itensFatia.map((item) => ({
					idproduto: item.idproduto,
					nomeproduto: item.nomeproduto ?? "",
					quantidade: item.quantidade,
					precounitario: item.precounitario,
				})),
				pagamentos: {
					valordinheiro: pagamento.valordinheiro,
					valorcartaocredito: pagamento.valorcartaocredito,
					valorcartaodebito: pagamento.valorcartaodebito,
					valorcartao: pagamento.valorcartao,
					valorpix: pagamento.valorpix,
					valorprepago: pagamento.valorprepago,
					valortroco: valortroco.toFixed(2),
					valortotal: valortotal.toFixed(2),
				},
			});

			return { ...resultado, baixa, userId };
		},
		onSuccess: async (resultado, variables) => {
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: ["contas-mesa"] }),
				queryClient.invalidateQueries({
					queryKey: ["conta-mesa", variables.idcontamesa],
				}),
				queryClient.refetchQueries({
					queryKey: ["conta-mesa-itens", variables.idcontamesa],
				}),
				queryClient.invalidateQueries({
					queryKey: ["nfce", variables.idempresa],
				}),
			]);

			if (resultado.todosItensPagos) {
				toast.success(
					"Todos os itens foram pagos. Finalize a venda para encerrar a mesa.",
				);
			} else {
				toast.success(
					"Fatia recebida. Selecione os próximos itens para pagar.",
				);
			}
		},
		onError: (error: Error) => {
			if (error instanceof BaixaEstoqueVendaError) return;
			toast.error(error.message || "Erro ao receber fatia");
		},
	});

	const finalizarMesaContaMutation = useMutation({
		mutationFn: async ({ userId, idcontamesa }: FinalizarMesaContaParams) => {
			return contaMesaService.atualizar(idcontamesa, {
				status: STATUS_MESA.FECHADO,
				valorpendente: "0",
				usuarioquefechouconta: userId,
			});
		},
		onSuccess: (_conta, variables) => {
			queryClient.invalidateQueries({ queryKey: ["contas-mesa"] });
			queryClient.invalidateQueries({
				queryKey: ["conta-mesa", variables.idcontamesa],
			});
			toast.success("Mesa finalizada com sucesso!");
		},
		onError: (error: Error) => {
			toast.error(error.message || "Erro ao finalizar venda");
		},
	});

	const fecharVendaRapidaMutation = useMutation({
		mutationFn: async ({
			idempresa,
			userId,
			itens,
			subtotal,
			pagamento,
			idVendaExistente,
			onVendaCriada,
		}: FecharVendaRapidaParams) => {
			if (itens.length === 0) {
				throw new Error("Adicione pelo menos um item à venda");
			}

			const desconto = parseValor(pagamento.desconto);
			const taxaServico = parseValor(pagamento.valortaxaservico);
			const couvert = parseValor(pagamento.valorcouverartistico);
			const valortotal = calcularTotalComTaxas(
				subtotal,
				desconto,
				taxaServico,
				couvert,
			);
			const pago = calcularTotalPago(pagamento);

			if (!pagamentoCobreTotal(pago, valortotal)) {
				throw new Error("Valor pago é menor que o total da venda");
			}

			const valortroco = calcularTroco(valortotal, pagamento);

			let venda: { id: string };
			if (idVendaExistente) {
				venda = { id: idVendaExistente };
			} else {
				venda = await vendaPdvGourmetService.criar({
					idempresa,
					numeropdv: getNumeropdv(),
					usuarioquefechouvenda: userId,
					vendalocal: 1,
					valordinheiro: parseValor(pagamento.valordinheiro).toFixed(2),
					valorcartaocredito: parseValor(
						pagamento.valorcartaocredito,
					).toFixed(2),
					valorcartaodebito: parseValor(pagamento.valorcartaodebito).toFixed(2),
					valorcartao: parseValor(pagamento.valorcartao).toFixed(2),
					valorpix: parseValor(pagamento.valorpix).toFixed(2),
					valorprepago: parseValor(pagamento.valorprepago).toFixed(2),
					valortroco: valortroco.toFixed(2),
					valortotal: valortotal.toFixed(2),
					...(pagamento.identidade ? { identidade: pagamento.identidade } : {}),
					...(pagamento.idcondicaopagto
						? { idcondicaopagto: pagamento.idcondicaopagto }
						: {}),
					...(pagamento.pagamentosErp?.length
						? { pagamentosErp: pagamento.pagamentosErp }
						: {}),
				});

				await criarItensVenda(idempresa, venda.id, itens);
				onVendaCriada?.(venda.id);
			}

			const baixa = await baixarEstoqueVenda({
				idempresa,
				idvenda: venda.id,
				itens: itens.map((item) => ({
					idproduto: item.idproduto,
					nomeproduto: item.nomeproduto,
					quantidade: item.quantidade,
					precounitario: item.precounitario,
					codigo: item.codigo,
				})),
				pagamentos: {
					valordinheiro: pagamento.valordinheiro,
					valorcartaocredito: pagamento.valorcartaocredito,
					valorcartaodebito: pagamento.valorcartaodebito,
					valorcartao: pagamento.valorcartao,
					valorpix: pagamento.valorpix,
					valorprepago: pagamento.valorprepago,
					valortroco: valortroco.toFixed(2),
					valortotal: valortotal.toFixed(2),
				},
			});

			return { venda, baixa };
		},
		onSuccess: (resultado, variables) => {
			queryClient.invalidateQueries({
				queryKey: ["nfce", variables.idempresa],
			});
			queryClient.invalidateQueries({ queryKey: ["produtos"] });
			queryClient.invalidateQueries({ queryKey: ["saldo-estoque"] });
			queryClient.invalidateQueries({ queryKey: ["movimento-estoque"] });
			if (
				resultado.baixa?.modelo === "55" &&
				resultado.baixa.emissaoNfe?.emitida
			) {
				toast.success("Venda finalizada e NF-e 55 emitida!");
			} else if (resultado.baixa?.emissaoNfce?.emitida) {
				toast.success("Venda finalizada e NFC-e emitida!");
			} else if (!resultado.baixa?.deveEmitirNfce) {
				if (resultado.baixa.meiosUtilizados.length > 0) {
					toast.info(
						"Venda finalizada sem NFC-e: meio de pagamento não habilitado na configuração fiscal.",
					);
				} else {
					toast.success("Venda finalizada com sucesso!");
				}
			}
		},
		onError: (error: Error) => {
			if (error instanceof BaixaEstoqueVendaError) return;
			toast.error(error.message || "Erro ao finalizar venda");
		},
	});

	return {
		fecharConta: fecharContaMutation,
		fecharFatiaItens: fecharFatiaItensMutation,
		finalizarMesaConta: finalizarMesaContaMutation,
		fecharVendaRapida: fecharVendaRapidaMutation,
	};
}
