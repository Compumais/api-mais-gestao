import z from "zod";
import {
	isIdDestNfeValido,
	isIndPresNfeValido,
} from "@/constants/ind-pres-nfe.js";
import { distribuirDescontosEmissaoNfe } from "@/util/distribuir-descontos-emissao-nfe.js";

const UUID_REGEX =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const uuidOpcionalSchema = z.preprocess((valor) => {
	if (valor == null || valor === "") return undefined;
	const texto = String(valor).trim();
	return UUID_REGEX.test(texto) ? texto : undefined;
}, z.string().uuid().optional());

const cestItemEmissaoSchema = z.preprocess(
	(valor) => {
		if (valor == null || valor === "") return undefined;
		const digitos = String(valor).replace(/\D/g, "");
		return digitos.length > 0 ? digitos : undefined;
	},
	z
		.string()
		.regex(/^\d{7}$/, "CEST deve ter 7 dígitos")
		.optional(),
);

const listaUuidNaoVaziaOpcional = z.preprocess(
	(valor) => (Array.isArray(valor) && valor.length === 0 ? undefined : valor),
	z.array(z.string().uuid()).min(1).optional(),
);

export const itemNfeSchema = z.object({
	idproduto: z.string().uuid().optional(),
	codigoProduto: z.string().optional(),
	ean: z.string().optional(),
	eanTributavel: z.string().optional(),
	descricao: z.string().min(1),
	ncm: z.string().min(1),
	cest: cestItemEmissaoSchema,
	cfop: z.string().min(4).max(5),
	idcfop: z.string().uuid().optional(),
	unidade: z.string().min(1).max(6),
	quantidade: z.number().positive(),
	valorUnitario: z.number().positive(),
	desconto: z.number().min(0).optional(),
	cst: z.string().optional(),
	csosn: z.string().optional(),
	orig: z.number().default(0),
	cstPis: z.string().optional(),
	cstCofins: z.string().optional(),
	cstIpi: z.string().optional(),
	aliquotaPis: z.number().optional(),
	aliquotaCofins: z.number().optional(),
	baseIcms: z.number().min(0).optional(),
	aliquotaIcms: z.number().optional(),
	aliquotaIcmsProprioSt: z.number().min(0).optional(),
	pCredSN: z.number().optional(),
	vCredICMSSN: z.number().min(0).optional(),
	valorIcms: z.number().min(0).optional(),
	valorIpi: z.number().min(0).optional(),
	valorIpiDevol: z.number().min(0).optional(),
	baseIcmsSt: z.number().min(0).optional(),
	valorIcmsSt: z.number().min(0).optional(),
	percentualMvaSt: z.number().min(0).optional(),
	aliquotaIcmsSt: z.number().min(0).optional(),
	aliquotaFcpSt: z.number().min(0).optional(),
	valorFcpSt: z.number().min(0).optional(),
	valorFcpStRet: z.number().min(0).optional(),
	valorIcmsDesonerado: z.number().min(0).optional(),
	valorIcmsMonoRet: z.number().min(0).optional(),
	valorIcmsMonoReten: z.number().min(0).optional(),
	ibsCbs: z
		.object({
			cst: z.string().min(1).max(3),
			cClassTrib: z.string().min(1).max(6),
			aliquotaIbs: z.number().min(0).optional(),
			aliquotaCbs: z.number().min(0).optional(),
		})
		.optional(),
	rastros: z
		.array(
			z.object({
				idlote: z.string().uuid().optional(),
				nLote: z.string().min(1).max(20),
				qLote: z.number().positive(),
				dFab: z.string().optional(),
				dVal: z.string().optional(),
				cAgreg: z.string().max(20).optional(),
			}),
		)
		.optional(),
});

const documentoReferenciadoSchema = z
	.object({
		tipoDevolucao: z.enum(["compra", "venda"]).optional(),
		idnotafiscalReferenciada: z.string().uuid().optional(),
		chaveNfe: z.string().optional(),
		xml: z.string().optional(),
	})
	.optional();

const indPresNfeSchema = z
	.number()
	.int()
	.refine((valor) => isIndPresNfeValido(valor), "indPres inválido")
	.optional();

const idDestNfeSchema = z
	.number()
	.int()
	.refine((valor) => isIdDestNfeValido(valor), "idDest inválido")
	.optional();

const totaisInformadosSchema = z
	.object({
		vProd: z.number().optional(),
		vNF: z.number().optional(),
		vDesc: z.number().optional(),
		vFrete: z.number().optional(),
		vSeg: z.number().optional(),
		vOutro: z.number().optional(),
	})
	.optional();

export const localEntregaNfeBaseSchema = z.object({
	nomeEvento: z.string().min(2).max(120),
	dataInicioEvento: z.iso.date(),
	dataFimEvento: z.iso.date(),
	fundamentoLegal: z.string().min(5).max(500),
	cnpjcpf: z
		.string()
		.max(18)
		.refine(
			(valor) => !valor || [11, 14].includes(valor.replace(/\D/g, "").length),
			"CNPJ/CPF inválido",
		)
		.optional(),
	nome: z.string().max(60).optional(),
	logradouro: z.string().min(2).max(60),
	numero: z.string().min(1).max(60),
	complemento: z.string().max(60).optional(),
	bairro: z.string().min(2).max(60),
	codigoMunicipio: z.string().regex(/^\d{7}$/, "Município IBGE inválido"),
	municipio: z.string().min(2).max(60),
	uf: z
		.string()
		.length(2)
		.transform((valor) => valor.toUpperCase()),
	cep: z.string().regex(/^\d{8}$/, "CEP deve ter 8 dígitos"),
	telefone: z.string().max(20).optional(),
	email: z.string().email().max(60).optional(),
	ie: z.string().max(14).optional(),
});

export const enderecoEntregaNfeSchema = z.object({
	logradouro: z.string().min(2).max(60),
	numero: z.string().min(1).max(60),
	complemento: z.string().max(60).optional(),
	bairro: z.string().min(2).max(60),
	codigoMunicipio: z.string().regex(/^\d{7}$/, "Município IBGE inválido"),
	municipio: z.string().min(2).max(60),
	uf: z
		.string()
		.length(2)
		.transform((valor) => valor.toUpperCase()),
	cep: z.string().regex(/^\d{8}$/, "CEP deve ter 8 dígitos"),
	ie: z.string().max(14).optional(),
});

function validarDescontosEmissao(
	dados: {
		itens: Array<{
			quantidade: number;
			valorUnitario: number;
			desconto?: number;
		}>;
		totais?: { desconto?: number };
	},
	ctx: z.RefinementCtx,
) {
	const distribuicao = distribuirDescontosEmissaoNfe(
		dados.itens,
		dados.totais?.desconto ?? 0,
	);
	for (const erro of distribuicao.erros) {
		ctx.addIssue({
			code: "custom",
			message: erro.mensagem,
			path: erro.caminho,
		});
	}
}

export const localEntregaNfeSchema = localEntregaNfeBaseSchema.refine(
	(local) => local.dataFimEvento >= local.dataInicioEvento,
	{
		message: "A data final da feira deve ser igual ou posterior à data inicial",
		path: ["dataFimEvento"],
	},
);

export const emitirNfeCamposSchema = z.object({
	idempresa: z.string().uuid(),
	idnotafiscal: z.string().uuid().optional(),
	iddestinatario: z.string().uuid().optional(),
	idserienfe: uuidOpcionalSchema,
	confirmarProducao: z.boolean().default(false),
	natOp: z.string().max(60).optional(),
	indPres: indPresNfeSchema,
	idDest: idDestNfeSchema,
	itens: z.array(itemNfeSchema).min(1),
	totais: z
		.object({
			frete: z.number().optional(),
			seguro: z.number().optional(),
			desconto: z.number().optional(),
			outrasDespesas: z.number().optional(),
		})
		.optional(),
	totaisInformados: totaisInformadosSchema,
	pagamento: z
		.object({
			formas: z.array(
				z.object({
					tPag: z.string(),
					vPag: z.number(),
					indPag: z.number().optional(),
				}),
			),
		})
		.optional(),
	transporte: z.object({ modFrete: z.number().optional() }).optional(),
	informarEnderecoEntregaManual: z.boolean().optional().default(false),
	enderecoEntrega: enderecoEntregaNfeSchema.optional(),
	localEntrega: localEntregaNfeSchema.optional(),
	informacoesAdicionais: z.string().max(2000).optional(),
	documentoReferenciado: documentoReferenciadoSchema,
	idplanocontas: z.string().uuid().optional(),
	idcondicaopagto: z.string().uuid().optional(),
	idlocalestoque: z.string().uuid().optional(),
	idtipodocumento: z.string().uuid().optional(),
	iddav: z.string().uuid().optional(),
	iddavs: listaUuidNaoVaziaOpcional,
	codigosPedidos: z.array(z.number().int()).optional(),
	formasPagamento: z
		.array(
			z.object({
				idtipodocumentofinanceiro: z.string().uuid(),
				valor: z.number().positive(),
				indPag: z.number().int().optional(),
			}),
		)
		.optional(),
	gerarFinanceiro: z.boolean().optional().default(true),
	gerarEstoque: z.boolean().optional().default(true),
	/** Base dos vencimentos das duplicatas (não altera dhEmi). */
	dataFaturamento: z.iso.date().optional(),
	/** Dias até o pagamento quando não há condição de pagamento. */
	diasPagamento: z.coerce.number().int().min(0).optional(),
});

export function refinarEmissaoNfeBody(
	dados: {
		itens: Array<{
			quantidade: number;
			valorUnitario: number;
			desconto?: number;
		}>;
		totais?: { desconto?: number };
		informarEnderecoEntregaManual?: boolean;
		enderecoEntrega?: unknown;
	},
	ctx: z.RefinementCtx,
) {
	validarDescontosEmissao(dados, ctx);
	if (dados.informarEnderecoEntregaManual && !dados.enderecoEntrega) {
		ctx.addIssue({
			code: "custom",
			message: "Informe o endereço completo de entrega",
			path: ["enderecoEntrega"],
		});
	}
}

export const emitirNfeBodySchema = emitirNfeCamposSchema.superRefine(
	refinarEmissaoNfeBody,
);

export type EmitirNfeBody = z.infer<typeof emitirNfeBodySchema>;

export const calcularTributosNfeBodySchema = z
	.object({
		idempresa: z.string().uuid(),
		itens: z.array(itemNfeSchema).min(1),
		totais: z
			.object({
				frete: z.number().optional(),
				seguro: z.number().optional(),
				desconto: z.number().optional(),
				outrasDespesas: z.number().optional(),
			})
			.optional(),
	})
	.superRefine((dados, ctx) => {
		validarDescontosEmissao(dados, ctx);
	});

export type CalcularTributosNfeBody = z.infer<
	typeof calcularTributosNfeBodySchema
>;
