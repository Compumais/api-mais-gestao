import { randomUUID } from "node:crypto";
import type { HttpResponse } from "@/model/http-model.js";
import type { NovoProduto, Produto } from "@/model/produto-model.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { atualizarProdutoComHistorico } from "@/repositories/produto-historico-repositories.js";
import {
	buscarProdutoPorId,
	atualizarTributacaoVariacoes,
} from "@/repositories/produtos-repositories.js";
import { criarAuditoriaService } from "@/service/auditoria/criar-auditoria.js";
import {
	httpBadRequest,
	httpNaoEncontrado,
	httpOk,
	httpProibido,
} from "@/util/http-util.js";

export const CAMPOS_TRIBUTARIOS_PROTEGIDOS_CTRIBUTARIA = [
	"ncm",
	"idcest",
	"origem",
	"situacaotributaria",
	"situacaotributariasn",
	"situacaotributariasnentrada",
	"tributacaosn",
	"tributacaoespecial",
	"aliquotaicmsinterna",
	"aliquotaicmsdiferencialentrada",
	"aliquotareducaoicmsnfcesat",
	"aliquotafcpnf",
	"percentualmva",
	"ultimaaliquotaicmsst",
	"ultimaaliquotafcpst",
	"percentualreducaoicms",
	"motivodesoneracaoicms",
	"codigobeneficiofiscal",
	"codigobeneficiofiscalentrada",
	"cstpis",
	"cstcofins",
	"cstpisentrada",
	"cstcofinsentrada",
	"aliquotapis",
	"aliquotacofins",
	"aliquotapisentrada",
	"aliquotaconfinsentrada",
	"naturezareceitapiscofins",
	"cstibs",
	"classtributariaibs",
	"aliquotaiibs",
	"aliquotacbs",
	"aliquotaibsuf",
	"percentualreducaoibsuf",
	"aliquotaefetivaibsuf",
	"aliquotaibsmun",
	"percentualreducaoibsmun",
	"aliquotaefetivaibsmun",
	"percentualreducaocbs",
	"aliquotaefetivacbs",
	"cstis",
	"classtributariais",
	"aliquotais",
] as const;

export type CampoTributarioProtegidoCtributaria =
	(typeof CAMPOS_TRIBUTARIOS_PROTEGIDOS_CTRIBUTARIA)[number];

const PERFIS_PERMITIDOS_DESBLOQUEIO = new Set(["proprietario", "admin"]);

function normalizarComparacao(valor: unknown): string {
	if (valor === null || valor === undefined) return "";
	if (typeof valor === "number") return String(valor);
	const texto = String(valor).trim();
	if (texto === "") return "";
	const numero = Number(texto.replace(",", "."));
	if (Number.isFinite(numero) && /^-?\d+([.,]\d+)?$/.test(texto)) {
		return String(numero);
	}
	return texto;
}

export function verificarBloqueioTributarioProduto(
	produtoExistente: Pick<Produto, "tributacaobloqueada"> &
		Partial<Record<CampoTributarioProtegidoCtributaria, unknown>>,
	dadosAlteracao: Partial<NovoProduto> & Record<string, unknown>,
): CampoTributarioProtegidoCtributaria[] {
	if (!produtoExistente.tributacaobloqueada) {
		return [];
	}

	const camposBloqueados: CampoTributarioProtegidoCtributaria[] = [];

	for (const campo of CAMPOS_TRIBUTARIOS_PROTEGIDOS_CTRIBUTARIA) {
		if (!Object.hasOwn(dadosAlteracao, campo)) continue;
		const novoValor = dadosAlteracao[campo];
		if (novoValor === undefined) continue;

		const valorAtual = produtoExistente[campo];
		if (normalizarComparacao(valorAtual) !== normalizarComparacao(novoValor)) {
			camposBloqueados.push(campo);
		}
	}

	return camposBloqueados;
}

export async function desbloquearTributacaoProdutoCtributariaService(
	idempresa: string,
	idusuario: string,
	perfilOuRoles: string | readonly string[] | null | undefined,
	idProduto: string,
	motivo: string,
	ip?: string,
): Promise<HttpResponse<Produto | null>> {
	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) {
		return httpProibido();
	}

	const rolesLista = Array.isArray(perfilOuRoles)
		? perfilOuRoles
		: typeof perfilOuRoles === "string"
			? [perfilOuRoles]
			: [];
	const possuiPermissao = rolesLista.some((role) =>
		PERFIS_PERMITIDOS_DESBLOQUEIO.has(role.trim().toLowerCase()),
	);
	if (!possuiPermissao) {
		return httpProibido();
	}

	const motivoLimpo = motivo.trim();
	if (!motivoLimpo) {
		return httpBadRequest(
			"Informe o motivo para desbloquear a tributação do produto",
		);
	}

	const produto = await buscarProdutoPorId(idProduto);
	if (!produto) {
		return httpNaoEncontrado("Produto não encontrado");
	}
	if (produto.idempresa !== idempresa) {
		return httpProibido();
	}

	const atualizado = await atualizarProdutoComHistorico(
		idProduto,
		{
			tributacaobloqueada: false,
		},
		{ idusuario, ip },
	);

	if (!produto.idprodutopai) {
		await atualizarTributacaoVariacoes(idProduto, {
			tributacaobloqueada: false,
		});
	}

	await criarAuditoriaService({
		id: randomUUID(),
		acao: "desbloquear_tributacao_ctributaria",
		idusuario,
		recurso: "produto",
		idrecurso: idProduto,
		idempresa,
		criadoem: new Date().toISOString(),
		metadados: {
			motivo: motivoLimpo,
			codigo: produto.codigo,
			nome: produto.nome,
		},
	});

	return httpOk(atualizado ?? produto);
}
