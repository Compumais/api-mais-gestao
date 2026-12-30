import { z } from "zod";

export const TAMANHO_MAXIMO_IMAGEM_PRODUTO = 5 * 1024 * 1024;
export const TIPOS_IMAGEM_PRODUTO = [
	"image/jpeg",
	"image/png",
	"image/webp",
] as const;

export const produtoImagemArquivoSchema = z
	.custom<File>(
		(valor) => typeof File !== "undefined" && valor instanceof File,
		"Selecione uma imagem válida",
	)
	.refine(
		(arquivo) =>
			TIPOS_IMAGEM_PRODUTO.includes(
				arquivo.type as (typeof TIPOS_IMAGEM_PRODUTO)[number],
			),
		"Use uma imagem JPEG, PNG ou WebP",
	)
	.refine(
		(arquivo) => arquivo.size <= TAMANHO_MAXIMO_IMAGEM_PRODUTO,
		"A imagem deve ter no máximo 5 MB",
	);

function numeroInteiroOpcional() {
	return z.preprocess((valor) => {
		if (valor === "" || valor === null || valor === undefined) return null;
		if (typeof valor === "number" && Number.isNaN(valor)) return null;
		return valor;
	}, z.number().int().optional().nullable());
}

function percentualOpcional() {
	return z
		.string()
		.optional()
		.nullable()
		.refine((valor) => {
			if (!valor || valor.trim() === "") return true;
			const numero = Number.parseFloat(valor.replace(",", "."));
			return !Number.isNaN(numero) && numero >= 0 && numero <= 999.99;
		}, "Percentual deve ser um número entre 0 e 999,99");
}

const produtoFormCampos = z.object({
	codigo: z
		.number({ message: "Código é obrigatório" })
		.int("Código deve ser um número inteiro")
		.positive("Código deve ser maior que zero"),
	ean: z
		.number()
		.int("Código de barras deve ser um número inteiro")
		.optional()
		.nullable(),
	referencia: z
		.string()
		.max(60, "Referência deve ter no máximo 60 caracteres")
		.optional()
		.nullable(),
	nome: z
		.string()
		.min(1, "Nome é obrigatório")
		.max(120, "Nome deve ter no máximo 120 caracteres"),
	idunidademedida: z.string().min(1, "Unidade é obrigatória"),
	fornecedor: z.string().optional().nullable(),
	idgrupo: z.string().min(1, "Grupo é obrigatório"),
	idlocalestoque: z.string().optional().nullable(),
	idgrupogourmet: z.string().optional().nullable(),
	espizza: z.boolean().optional(),
	preco: z.string(),
	custoaquisicao: z
		.string()
		.optional()
		.nullable()
		.refine((valor) => {
			if (!valor || valor.trim() === "") return true;
			const numero = Number.parseFloat(valor);
			return !Number.isNaN(numero) && numero >= 0;
		}, "Preço de custo inválido"),
	tipo: z.enum(["P", "S"], { message: "Tipo de produto inválido" }),
	iat: z.enum(["A", "T"]).optional().nullable(),
	ippt: z.enum(["P", "T"], { message: "IPPT é obrigatório" }),
	origem: z
		.number()
		.int()
		.min(0, "Origem inválida")
		.max(8, "Origem inválida")
		.optional(),
	ncm: z
		.string()
		.max(10, "NCM deve ter no máximo 10 caracteres")
		.optional()
		.refine(
			(valor) => !valor || valor.replace(/\D/g, "").length === 8,
			"NCM deve ter 8 dígitos e constar na tabela oficial vigente",
		),
	derivadopetroleo: z.boolean().optional(),
	codigoanp: z
		.string()
		.optional()
		.nullable()
		.refine(
			(valor) =>
				!valor ||
				valor.trim() === "" ||
				/^\d{9}$/.test(valor.replace(/\D/g, "")),
			"Código ANP deve ter 9 dígitos",
		),
	descricaoanp: z
		.string()
		.max(95, "Descrição ANP deve ter no máximo 95 caracteres")
		.optional()
		.nullable(),
	percentualbiodiesel: z
		.string()
		.optional()
		.nullable()
		.refine((valor) => {
			if (!valor || valor.trim() === "") return true;
			const numero = Number.parseFloat(valor.replace(",", "."));
			return !Number.isNaN(numero) && numero >= 0 && numero <= 100;
		}, "Percentual de biodiesel deve ficar entre 0 e 100"),
	tipoproduto: z
		.string()
		.max(2, "Tipo de produto deve ter no máximo 2 caracteres")
		.optional()
		.nullable(),
	idcfopentrada: z.string().optional().nullable(),
	idcfopsaida: z.string().optional().nullable(),
	idcfopsaidanfce: z.string().optional().nullable(),
	idcest: z.preprocess(
		(valor) => (valor === "" ? null : valor),
		z.string().optional().nullable(),
	),
	idtaxauf: z.string().optional().nullable(),
	situacaotributariasnentrada: z
		.string()
		.max(3, "CST deve ter no máximo 3 caracteres")
		.optional()
		.nullable(),
	situacaotributaria: z
		.string()
		.max(3, "CST deve ter no máximo 3 caracteres")
		.optional()
		.nullable(),
	situacaotributariasn: z
		.string()
		.max(3, "CSOSN deve ter no máximo 3 caracteres")
		.optional()
		.nullable(),
	tributacaoespecial: z
		.string()
		.max(7, "CST deve ter no máximo 7 caracteres")
		.optional()
		.nullable(),
	tributacaosn: z
		.string()
		.max(3, "CSOSN deve ter no máximo 3 caracteres")
		.optional()
		.nullable(),
	cstpisentrada: z
		.string()
		.max(2, "CST deve ter no máximo 2 caracteres")
		.optional()
		.nullable(),
	cstcofinsentrada: z
		.string()
		.max(2, "CST deve ter no máximo 2 caracteres")
		.optional()
		.nullable(),
	cstpis: z
		.string()
		.max(2, "CST deve ter no máximo 2 caracteres")
		.optional()
		.nullable(),
	cstcofins: z
		.string()
		.max(2, "CST deve ter no máximo 2 caracteres")
		.optional()
		.nullable(),
	cstipientrada: z
		.string()
		.max(3, "CST IPI deve ter no máximo 3 caracteres")
		.optional()
		.nullable(),
	cstipisaida: z
		.string()
		.max(3, "CST IPI deve ter no máximo 3 caracteres")
		.optional()
		.nullable(),
	percentualmva: percentualOpcional(),
	aliquotaicmsinterna: percentualOpcional(),
	aliquotaicmsdiferencialentrada: percentualOpcional(),
	aliquotareducaoicmsnfcesat: percentualOpcional(),
	aliquotafcpnf: percentualOpcional(),
	ultimaaliquotaicmsst: percentualOpcional(),
	ultimaaliquotafcpst: percentualOpcional(),
	aliquotapis: percentualOpcional(),
	aliquotapisentrada: percentualOpcional(),
	aliquotacofins: percentualOpcional(),
	aliquotaconfinsentrada: percentualOpcional(),
	aliquotapisconfinssaidapreco: percentualOpcional(),
	aliquotapisconfinsentradapreco: percentualOpcional(),
	aliquotaiss: percentualOpcional(),
	cstibs: z
		.string()
		.max(3, "CST IBS/CBS deve ter no máximo 3 caracteres")
		.optional()
		.nullable(),
	classtributariaibs: z
		.string()
		.max(6, "Classificação tributária deve ter no máximo 6 caracteres")
		.optional()
		.nullable(),
	aliquotaiibs: percentualOpcional(),
	aliquotacbs: percentualOpcional(),
	aliquotibsuf: percentualOpcional(),
	aliquotibsmun: percentualOpcional(),
	percentualreducaoibs: percentualOpcional(),
	percentualreducaocbs: percentualOpcional(),
	percentualdiferimentoibs: percentualOpcional(),
	percentualdiferimentocbs: percentualOpcional(),
	percentualcreditopresumidoibs: percentualOpcional(),
	percentualcreditopresumidocbs: percentualOpcional(),
	observacoes: z.string().optional().nullable(),
	enviamobile: z.boolean().optional(),
	exibircardapiodelivery: z.boolean().optional(),
	exportaBalanca: z.boolean().optional(),
	controlalote: z.boolean().optional(),
	controlavalidade: z.boolean().optional(),
	diasValidade: z
		.number({ message: "Dias de validade inválido" })
		.int("Dias de validade deve ser um número inteiro")
		.refine(
			(valor) => (valor >= 0 && valor <= 990) || valor === 998 || valor === 999,
			"Use 0 a 990, 998 (não imprime datas) ou 999 (solicita na balança)",
		)
		.optional(),
	quantidadepadrao: numeroInteiroOpcional().refine(
		(valor) => valor === null || valor === undefined || valor >= 0,
		"Saldo em estoque não pode ser negativo",
	),
	quantidademinima: numeroInteiroOpcional().refine(
		(valor) => valor === null || valor === undefined || valor >= 0,
		"Quantidade mínima não pode ser negativa",
	),
	quantidademaxima: z.preprocess((valor) => {
		if (valor === "" || valor === null || valor === undefined) return null;
		if (typeof valor === "number" && (Number.isNaN(valor) || valor <= 0)) {
			return null;
		}
		return valor;
	}, z.number().int().positive().optional().nullable()),
});

export function criarProdutoFormSchema(precoObrigatorio = true) {
	return produtoFormCampos.superRefine((dados, ctx) => {
		const preco = dados.preco?.trim() ?? "";
		if (!preco) {
			if (precoObrigatorio) {
				ctx.addIssue({
					code: "custom",
					path: ["preco"],
					message: "Preço é obrigatório",
				});
			}
			return;
		}

		const numero = Number.parseFloat(preco);
		if (Number.isNaN(numero) || numero <= 0) {
			ctx.addIssue({
				code: "custom",
				path: ["preco"],
				message: "Preço deve ser maior que zero",
			});
		}
	});
}

export const produtoFormSchema = criarProdutoFormSchema(true);

export type ProdutoFormData = z.infer<typeof produtoFormCampos>;
