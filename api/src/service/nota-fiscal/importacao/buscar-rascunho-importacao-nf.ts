import type { HttpResponse } from "@/model/http-model.js";
import type {
	DadosImportacaoItem,
	FornecedorSugeridoImportacao,
} from "@/model/nota-fiscal-importacao-model.js";
import type { NotaFiscalItem } from "@/model/nota-fiscal-item-model.js";
import type { NotaFiscal } from "@/model/nota-fiscal-model.js";
import {
	buscarEntidadePorId,
	verificarUsuarioPertenceEmpresa,
} from "@/repositories/entidade-repositories.js";
import {
	buscarNotaFiscalRascunhoPorId,
	listarItensPorNotaFiscal,
} from "@/repositories/nota-fiscal-repositories.js";
import { empresaUsaSugestoesVinculoProdutoImportacao } from "@/service/configuracao-nota-entrada/empresa-usa-sugestoes-vinculo-produto-importacao.js";
import {
	localizarNotaEntradaConfirmadaDuplicada,
	type NotaEntradaConfirmadaResumo,
} from "@/service/nota-fiscal/garantir-nota-entrada-nao-duplicada.js";
import { httpNaoEncontrado, httpOk, httpProibido } from "@/util/http-util.js";
import { ocultarSugestoesVinculoImportacao } from "./ocultar-sugestoes-vinculo-importacao.js";
import { reidratarTributosRascunhoImportacao } from "./reidratar-tributos-xml-importacao.js";

type BuscarRascunhoImportacaoNfParametros = {
	idusuario: string;
	idempresa: string;
	idRascunho: string;
};

type BuscarRascunhoImportacaoNfResposta = {
	nota: NotaFiscal;
	itens: Array<
		NotaFiscalItem & { dadosimportacao: DadosImportacaoItem | null }
	>;
	fornecedor: FornecedorSugeridoImportacao;
	notaExistenteConfirmada: NotaEntradaConfirmadaResumo | null;
};

export async function buscarRascunhoImportacaoNfService({
	idusuario,
	idempresa,
	idRascunho,
}: BuscarRascunhoImportacaoNfParametros): Promise<
	HttpResponse<BuscarRascunhoImportacaoNfResposta>
> {
	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		idempresa,
	);

	if (!usuarioPertenceEmpresa) {
		return httpProibido();
	}

	const nota = await buscarNotaFiscalRascunhoPorId(idRascunho, idempresa);

	if (!nota) {
		return httpNaoEncontrado();
	}

	const itens = await listarItensPorNotaFiscal(idRascunho);
	const sugestoesHabilitadas =
		await empresaUsaSugestoesVinculoProdutoImportacao(idempresa);

	const itensComDados = itens.map((item) => {
		const dados =
			(item.dadosimportacao as DadosImportacaoItem | null) ?? null;
		return {
			...item,
			dadosimportacao: sugestoesHabilitadas
				? dados
				: ocultarSugestoesVinculoImportacao(dados),
		};
	});

	const { nota: notaComTributos, itens: itensComTributos } =
		nota.arquivoxmlnotaoriginal
			? reidratarTributosRascunhoImportacao(
					nota,
					itensComDados,
					nota.arquivoxmlnotaoriginal,
				)
			: { nota, itens: itensComDados };

	let fornecedor: FornecedorSugeridoImportacao = {
		cnpj: nota.cnpjemissor ?? undefined,
		razaosocial: nota.razaosocial ?? undefined,
		inscricaoestadual: nota.inscricaoestadual ?? undefined,
		encontrado: false,
	};

	if (nota.identidade) {
		const entidade = await buscarEntidadePorId(nota.identidade);

		if (entidade) {
			fornecedor = {
				id: entidade.id,
				cnpj: entidade.cnpjcpf ?? nota.cnpjemissor ?? undefined,
				razaosocial: entidade.razaosocial ?? nota.razaosocial ?? undefined,
				inscricaoestadual:
					entidade.inscricaoestadual ?? nota.inscricaoestadual ?? undefined,
				encontrado: true,
			};
		}
	}

	const notaExistenteConfirmada = await localizarNotaEntradaConfirmadaDuplicada(
		{
			idempresa,
			chavenfe: notaComTributos.chavenfe,
			numero: notaComTributos.numeronotafiscal ?? notaComTributos.numero,
			serie: notaComTributos.serie,
			cnpjemissor: notaComTributos.cnpjemissor,
			excluirId: idRascunho,
		},
	);

	return httpOk<BuscarRascunhoImportacaoNfResposta>({
		nota: notaComTributos,
		itens: itensComTributos,
		fornecedor,
		notaExistenteConfirmada,
	});
}
