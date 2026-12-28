import { buscarCestPorId } from "@/repositories/cest-repositories.js";
import { buscarCfopPorId } from "@/repositories/cfop-repositories.js";
import { buscarNcmPorId } from "@/repositories/ncm-repositories.js";
import { buscarProdutoPorId } from "@/repositories/produtos-repositories.js";
import { listarItensPorVendaPdv } from "@/repositories/venda-pdv-item-repositories.js";
import type { ItemPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import { empresaUsaCsosn } from "@/util/normalizar-tributacao-item-emissao-nfe.js";
import { truncarDescricaoItemNfce } from "@/util/pizza-meio-a-meio.js";
import { normalizarCodigoCest } from "@/util/validar-cest-item-emissao-nfe.js";

function round2(value: number): number {
	return Math.round(value * 100) / 100;
}

function aliquotaIcmsProduto(
	produto: NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>,
): number | undefined {
	const raw = produto.aliquotaicmsinterna;
	if (raw == null || raw === "") return undefined;
	const numero = Number(raw);
	return Number.isFinite(numero) ? numero : undefined;
}

async function resolverCodigoCfop(
	ids: Array<string | null | undefined>,
): Promise<string | undefined> {
	for (const id of ids) {
		if (!id) continue;
		const cfop = await buscarCfopPorId(id);
		const codigo = cfop?.codigo?.replace(/\D/g, "");
		if (codigo) return codigo;
	}
	return undefined;
}

async function resolverNcmProduto(
	produto: NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>,
): Promise<string> {
	const ncmDireto = produto.ncm?.replace(/\D/g, "") ?? "";
	if (ncmDireto) return ncmDireto;

	if (produto.idncm) {
		const ncmCadastro = await buscarNcmPorId(produto.idncm);
		return ncmCadastro?.codigo?.replace(/\D/g, "") ?? "";
	}

	return "";
}

async function resolverCestProduto(
	produto: NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>,
): Promise<string | undefined> {
	if (produto.idcest) {
		const cest = await buscarCestPorId(produto.idcest);
		const codigo = normalizarCodigoCest(cest?.codigo);
		if (codigo?.length === 7) return codigo;
	}

	const cestLegado = normalizarCodigoCest(produto.cest);
	return cestLegado?.length === 7 ? cestLegado : undefined;
}

function formatarSituacaoTributaria(
	valor: string | number | null | undefined,
): string | undefined {
	if (valor == null) return undefined;
	const texto = String(valor).trim().replace(/\D/g, "");
	return texto || undefined;
}

export async function montarItensEmissaoPdv(
	idvenda: string,
	crt?: number | null,
): Promise<{ itens: ItemPayloadNfe[]; pendencias: string[] }> {
	const itensVenda = await listarItensPorVendaPdv(idvenda);
	const pendencias: string[] = [];
	const itens: ItemPayloadNfe[] = [];
	const usaCsosn = empresaUsaCsosn(crt);

	for (const [index, itemVenda] of itensVenda.entries()) {
		const rotulo = `Item ${index + 1}`;

		if (!itemVenda.idproduto) {
			pendencias.push(`${rotulo}: produto não vinculado`);
			continue;
		}

		const produto = await buscarProdutoPorId(itemVenda.idproduto);
		if (!produto) {
			pendencias.push(`${rotulo}: produto não encontrado`);
			continue;
		}

		const codigoCfop = await resolverCodigoCfop([
			produto.idcfopsaidanfce,
			produto.idcfopsaida,
			produto.idcfopsaidaexterna,
		]);

		if (!codigoCfop) {
			pendencias.push(`${rotulo}: CFOP NFC-e não configurado no produto`);
		}

		const quantidade = Number.parseFloat(itemVenda.quantidade ?? "0");
		const precoUnitario = Number.parseFloat(itemVenda.precounitario ?? "0");
		const totalItem = Number.parseFloat(itemVenda.precototal ?? "0");
		const valorUnitario =
			precoUnitario > 0
				? precoUnitario
				: quantidade > 0 && totalItem > 0
					? totalItem / quantidade
					: 0;

		if (quantidade <= 0 || valorUnitario <= 0) {
			pendencias.push(`${rotulo}: quantidade ou preço inválido`);
			continue;
		}

		const ncm = await resolverNcmProduto(produto);
		if (!ncm) {
			pendencias.push(`${rotulo}: NCM do produto ausente`);
		}

		const cest = await resolverCestProduto(produto);

		const cst = formatarSituacaoTributaria(produto.situacaotributaria);
		const csosn =
			formatarSituacaoTributaria(produto.tributacaosn) ??
			formatarSituacaoTributaria(produto.situacaotributariasn);

		const vProd = round2(quantidade * valorUnitario);
		const aliquotaIcms = aliquotaIcmsProduto(produto);
		const cstDigitos = (cst ?? "").replace(/\D/g, "").slice(-2);
		const cstComIcmsProprio =
			!!cstDigitos && !["40", "41", "50", "60"].includes(cstDigitos);
		const percentualReducaoIcms = Number(produto.percentualreducaoicms ?? 0);
		const temReducaoBcIcms =
			Number.isFinite(percentualReducaoIcms) && percentualReducaoIcms > 0;

		// Simples (CRT 1/2/4): ICMS próprio não é destacado (CSOSN; BC/vICMS = 0).
		// Lucro real/presumido (CRT 3): CST + base/alíquota; CST 40/41/50/60 sem BC própria.
		// Quando há redução de BC no produto (ex: CST 20), deixa `baseIcms` indefinido
		// para que `enriquecerItensEmissaoComProduto` aplique a redução corretamente.
		itens.push({
			idproduto: produto.id,
			...(produto.codigo != null
				? { codigoProduto: String(produto.codigo) }
				: {}),
			descricao: truncarDescricaoItemNfce(
				itemVenda.descricao?.trim() ||
					produto.descricao ||
					`Produto ${produto.codigo ?? ""}`,
			),
			ncm,
			...(cest ? { cest } : {}),
			cfop: codigoCfop ?? "5102",
			unidade: produto.unidademedida ?? "UN",
			quantidade,
			valorUnitario,
			...(usaCsosn
				? csosn
					? { csosn }
					: cst
						? { csosn: cst }
						: {}
				: {
						...(cst ? { cst } : {}),
						...(cstComIcmsProprio
							? {
									...(!temReducaoBcIcms ? { baseIcms: vProd } : {}),
									...(aliquotaIcms != null
										? { aliquotaIcms }
										: {}),
								}
							: {}),
					}),
			orig: produto.origem ?? 0,
		});
	}

	return { itens, pendencias };
}
