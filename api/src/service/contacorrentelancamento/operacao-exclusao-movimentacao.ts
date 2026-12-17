import { createHash } from "node:crypto";
import { v4 as uuidv4 } from "uuid";
import type { HttpResponse } from "@/model/http-model.js";
import { db } from "@/repositories/connection.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import {
	type AlvoEstorno,
	auditarOperacaoMovimento,
	carregarDadosEstorno,
	type DadosEstorno,
	gravarEstorno,
	type TxEstorno,
	ultimaBaixaRemanescente,
} from "@/repositories/estorno-movimentacao-repositories.js";
import {
	alterarComSaldo,
	inserirComSaldo,
} from "@/repositories/saldos-conta-corrente.js";
import { resolverValorAbatimentoSaldo } from "@/service/financeirolancamento/criar-financeiro-lancamento.js";
import {
	httpErroInterno,
	httpNaoEncontrado,
	httpOk,
	httpProibido,
	httpRecursoExistente,
	httpSemConteudo,
} from "@/util/http-util.js";
import {
	formatarDataIso,
	formatarValorMonetario,
	parseValorMonetario,
} from "@/util/recebimentos-venda-util.js";

class ConflitoEstorno extends Error {}
const conflito = (mensagem: string): never => {
	throw new ConflitoEstorno(mensagem);
};

export function validarDadosEstorno(
	dados: DadosEstorno,
	idempresa: string,
	alvo: AlvoEstorno,
) {
	const {
		baixa,
		titulo,
		movimento,
		movimentos,
		contas,
		baixas,
		contrapartidas,
	} = dados;
	if ("idmovimento" in alvo && !movimento)
		conflito("A movimentação foi alterada. Atualize a lista.");
	if (
		contas.some((c) => c.idempresa !== idempresa) ||
		contas.length !== new Set(movimentos.map((m) => m.idcontacorrente)).size
	)
		conflito("As contas vinculadas não pertencem à mesma empresa.");
	if (movimento?.idlancamentoestornado)
		conflito(
			"Uma contrapartida de estorno não pode ser excluída isoladamente.",
		);
	if (baixas.length > 1)
		conflito(
			"O evento está vinculado a mais de uma baixa. Revise os vínculos antes de estornar.",
		);
	if (!baixa) {
		if ("idbaixa" in alvo || baixas.length)
			conflito("Baixa financeira não encontrada.");
		if (contrapartidas.length) conflito("Esta movimentação já possui estorno.");
		return { operacao: "excluir" as const, idmovimento: movimento?.id };
	}
	if (!titulo || titulo.idempresa !== idempresa)
		return conflito("Título financeiro indisponível nesta empresa.");
	if (
		baixa.cancelado === 1 ||
		contrapartidas.length ||
		movimentos.some((m) => m.idlancamentoestornado)
	)
		conflito("Esta baixa já está estornada.");
	if (baixa.idfinanceiro !== titulo.id || baixa.evento !== dados.evento)
		conflito("O vínculo da baixa foi alterado. Atualize a lista.");
	if (titulo.status === "C")
		conflito("Não é possível estornar uma baixa de título cancelado.");
	if (
		movimentos.some(
			(m) =>
				!["C", "D", "E", "S"].includes(m.tipo ?? "") ||
				!Number.isFinite(Number(m.valor)) ||
				Number(m.valor) <= 0,
		)
	)
		conflito("A baixa possui movimentação com valor ou tipo inválido.");
	const abatimento = resolverValorAbatimentoSaldo({
		valorBaixa: parseValorMonetario(
			String(baixa.valorbaixa ?? baixa.valor ?? 0),
		),
		juros: baixa.juros,
		multa: baixa.multa,
		desconto: baixa.desconto,
	});
	if (!Number.isFinite(abatimento) || abatimento <= 0)
		conflito("Lançamento sem valor válido para estornar.");
	return {
		operacao: "estornar" as const,
		idbaixa: baixa.id,
		titulo: {
			id: titulo.id,
			documento: titulo.documento,
			tipo: titulo.tipo,
			valorReabertura: formatarValorMonetario(abatimento),
		},
		movimentacoes: movimentos.map((m) => ({
			id: m.id,
			idcontacorrente: m.idcontacorrente,
			conta:
				contas.find((c) => c.id === m.idcontacorrente)?.descricao ??
				m.idcontacorrente,
			valor: m.valor,
			tipo: m.tipo,
		})),
	};
}
function versaoContexto(dados: DadosEstorno) {
	return createHash("sha256")
		.update(
			JSON.stringify({
				movimento: dados.movimento,
				baixas: dados.baixas,
				titulo: dados.titulo,
				movimentos: dados.movimentos,
			}),
		)
		.digest("hex");
}
async function executarEstorno(
	tx: TxEstorno,
	dados: DadosEstorno,
	idusuario: string,
) {
	const { baixa, titulo } = dados;
	if (!baixa || !titulo) throw new Error("Baixa sem título");
	const contexto = validarDadosEstorno(dados, titulo.idempresa, {
		idbaixa: baixa.id,
	});
	if (contexto.operacao !== "estornar") throw new Error("Operação inválida");
	const centavos = (valor: string | null) =>
		Math.round(parseValorMonetario(valor ?? "0") * 100);
	const abatimento = centavos(contexto.titulo.valorReabertura);
	const saldo = (centavos(titulo.saldo) + abatimento) / 100;
	const valorpago =
		Math.max(0, centavos(titulo.valorpagorecebido) - abatimento) / 100;
	const ultima = await ultimaBaixaRemanescente(tx, titulo.id, baixa.id);
	const data = formatarDataIso(new Date());
	const atualizado = await gravarEstorno(
		tx,
		baixa,
		{
			saldo: formatarValorMonetario(saldo),
			valorpagorecebido: formatarValorMonetario(valorpago),
			status: saldo > 0.009 ? "A" : "P",
			baixa: ultima?.baixa?.slice(0, 10) ?? null,
			pagamento: ultima?.pagamento ?? null,
		},
		data,
	);
	const contrapartidas: string[] = [];
	for (const movimento of dados.movimentos) {
		const novo = await inserirComSaldo(
			tx,
			{
				id: uuidv4(),
				idcontacorrente: movimento.idcontacorrente,
				idusuario,
				idplanocontas: movimento.idplanocontas ?? titulo.idplanocontas,
				valor: movimento.valor,
				tipo: ["C", "E"].includes(movimento.tipo ?? "") ? "D" : "C",
				historico: "Estorno: " + (movimento.historico ?? "baixa financeira"),
				documento: movimento.documento ?? titulo.documento ?? titulo.id,
				datahora: data.slice(0, 10),
				evento: baixa.evento,
				idlancamentoestornado: movimento.id,
			},
			titulo.idempresa,
		);
		if (!novo) throw new Error("Falha ao criar contrapartida");
		contrapartidas.push(novo.id);
	}
	await auditarOperacaoMovimento(tx, {
		id: uuidv4(),
		acao: "estornar_baixa_financeira",
		recurso: "financeiro_lancamento",
		idrecurso: baixa.id,
		idusuario,
		idempresa: titulo.idempresa,
		metadados: {
			idfinanceiro: titulo.id,
			evento: baixa.evento,
			valorReabertura: contexto.titulo.valorReabertura,
			saldoAnterior: titulo.saldo,
			saldoNovo: formatarValorMonetario(saldo),
			movimentos: dados.movimentos.map((m) => m.id),
			contrapartidas,
		},
	});
	return atualizado;
}
export async function operarExclusaoMovimentacao({
	alvo,
	idusuario,
	idempresa,
	versao,
	consultar = false,
}: {
	alvo: AlvoEstorno;
	idusuario: string;
	idempresa?: string;
	versao?: string;
	consultar?: boolean;
}): Promise<HttpResponse<unknown>> {
	try {
		const inicial = await carregarDadosEstorno(alvo);
		if (!inicial) return httpNaoEncontrado();
		const empresa = inicial.movimento
			? inicial.contas.find((c) => c.id === inicial.movimento?.idcontacorrente)
					?.idempresa
			: inicial.titulo?.idempresa;
		if (!empresa) return httpNaoEncontrado();
		if (idempresa && idempresa !== empresa) return httpProibido();
		if (!(await verificarUsuarioPertenceEmpresa(idusuario, empresa)))
			return httpProibido();
		if (consultar)
			return httpOk({
				...validarDadosEstorno(inicial, empresa, alvo),
				versao: versaoContexto(inicial),
			});
		return await db.transaction(async (tx) => {
			const dados = await carregarDadosEstorno(alvo, tx, true);
			if (!dados) return httpNaoEncontrado();
			if (versao && versao !== versaoContexto(dados))
				conflito(
					"A movimentação ou a baixa mudou. Consulte novamente antes de confirmar.",
				);
			const contexto = validarDadosEstorno(dados, empresa, alvo);
			if (contexto.operacao === "estornar") {
				const atualizado = await executarEstorno(tx, dados, idusuario);
				return "idbaixa" in alvo ? httpOk(atualizado) : httpSemConteudo();
			}
			if (!dados.movimento) return httpNaoEncontrado();
			const removido = await alterarComSaldo(tx, dados.movimento.id, empresa);
			if (!removido)
				throw new Error("Movimentação não encontrada durante a exclusão");
			await auditarOperacaoMovimento(tx, {
				id: uuidv4(),
				acao: "excluir_conta_corrente_lancamento",
				recurso: "conta_corrente_lancamento",
				idrecurso: removido.id,
				idusuario,
				idempresa: empresa,
				metadados: {
					idcontacorrente: removido.idcontacorrente,
					valor: removido.valor,
					saldoanterior: removido.saldoanterior,
					saldoatual: removido.saldoatual,
					tipo: removido.tipo,
				},
			});
			return httpSemConteudo();
		});
	} catch (erro) {
		if (
			erro instanceof ConflitoEstorno ||
			(erro instanceof Error && erro.message === "CONTEXTO_ALTERADO")
		)
			return httpRecursoExistente(
				erro.message === "CONTEXTO_ALTERADO"
					? "A movimentação foi alterada. Atualize a lista."
					: erro.message,
			);
		console.error("Erro ao excluir movimentação ou estornar baixa:", erro);
		return httpErroInterno();
	}
}
