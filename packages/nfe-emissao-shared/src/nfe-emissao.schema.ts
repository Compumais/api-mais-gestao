import { z } from "zod";
import {
	isIdDestNfeValido,
	isIndPresNfeValido,
} from "./ind-pres-nfe";
import { distribuirDescontosEmissaoNfe } from "./distribuir-descontos-emissao-nfe";

const UUID_REGEX =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function uuidValido(valor: unknown): valor is string {
	return typeof valor === "string" && UUID_REGEX.test(valor.trim());
}

const uuidOpcionalSchema = z.preprocess((valor) => {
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
	(valor) =>
		Array.isArray(valor) && valor.length === 0 ? undefined : valor,
	z.array(z.string().uuid()).min(1).optional(),
);

export const itemNfeSchema = z.object({
	idproduto: z.string().uuid().optional(),
	codigoProduto: z.string().optional(),
	ean: z.string().optional(),
	eanTributavel: z.string().optional(),
	descricao: z.string().min(1, "Descrição obrigatória"),
	ncm: z.string().min(1, "NCM obrigatório"),
	cest: cestItemEmissaoSchema,
	cfop: z.string().min(4, "CFOP obrigatório"),
	idcfop: uuidOpcionalSchema,
	unidade: z.string().min(1, "Unidade obrigatória"),
	quantidade: z.coerce
		.number({ error: "Quantidade inválida" })
		.positive("Quantidade deve ser positiva"),
	valorUnitario: z.coerce
		.number({ error: "Valor inválido" })
		.positive("Valor deve ser positivo"),
	desconto: z.coerce.number().min(0, "Desconto não pode ser negativo").optional(),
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
	pRedBC: z.number().min(0).max(100).optional(),
	percentualReducaoBc: z.number().min(0).max(100).optional(),
	pDif: z.number().min(0).max(100).optional(),
	percentualDiferimento: z.number().min(0).max(100).optional(),
	aliquotaIcmsProprioSt: z.number().min(0).optional(),
	valorIcms: z.number().min(0).optional(),
	valorIpi: z.number().min(0).optional(),
	valorIpiDevol: z.number().min(0).optional(),
	baseIcmsSt: z.number().min(0).optional(),
	valorIcmsSt: z.number().min(0).optional(),
	percentualMvaSt: z.number().min(0).optional(),
	percentualReducaoBcSt: z.number().min(0).max(100).optional(),
	aliquotaIcmsSt: z.number().min(0).optional(),
	aliquotaFcpSt: z.number().min(0).optional(),
	valorFcpSt: z.number().min(0).optional(),
	baseIcmsStRet: z.number().min(0).optional(),
	vBCSTRet: z.number().min(0).optional(),
	percentualSt: z.number().min(0).optional(),
	pST: z.number().min(0).optional(),
	valorIcmsSubstituto: z.number().min(0).optional(),
	vICMSSubstituto: z.number().min(0).optional(),
	valorIcmsStRet: z.number().min(0).optional(),
	vICMSSTRet: z.number().min(0).optional(),
	baseFcpStRet: z.number().min(0).optional(),
	aliquotaFcpStRet: z.number().min(0).optional(),
	valorFcpStRet: z.number().min(0).optional(),
	valorIcmsDesonerado: z.number().min(0).optional(),
	motDesICMS: z.number().int().min(1).max(99).optional(),
	indDeduzDeson: z.union([z.literal(0), z.literal(1)]).optional(),
	valorIcmsMono: z.number().min(0).optional(),
	valorIcmsMonoRet: z.number().min(0).optional(),
	valorIcmsMonoReten: z.number().min(0).optional(),
	icmsUfDest: z
		.object({
			vBCUFDest: z.number().min(0),
			vBCFCPUFDest: z.number().min(0).optional(),
			pFCPUFDest: z.number().min(0).max(100).optional(),
			pICMSUFDest: z.number().min(0).max(100),
			pICMSInter: z.number().min(0).max(100),
			pICMSInterPart: z.number().min(0).max(100).optional(),
			vFCPUFDest: z.number().min(0).optional(),
			vICMSUFDest: z.number().min(0).optional(),
			vICMSUFRemet: z.number().min(0).optional(),
		})
		.optional(),
	ibsCbs: z
		.object({
			cst: z.string().min(1).max(3),
			cClassTrib: z.string().min(1).max(6),
			aliquotaIbs: z.number().min(0).optional(),
			aliquotaIbsUf: z.number().min(0).optional(),
			aliquotaIbsMun: z.number().min(0).optional(),
			aliquotaCbs: z.number().min(0).optional(),
			gRed: z
				.object({
					pRedAliqIbsUf: z.number().min(0).max(100).optional(),
					pRedAliqIbsMun: z.number().min(0).max(100).optional(),
					pRedAliqCbs: z.number().min(0).max(100).optional(),
				})
				.optional(),
			gDif: z
				.object({
					pDifIbsUf: z.number().min(0).max(100).optional(),
					pDifIbsMun: z.number().min(0).max(100).optional(),
					pDifCbs: z.number().min(0).max(100).optional(),
				})
				.optional(),
			gCredPres: z
				.object({
					cCredPres: z.string().min(1).max(10).optional(),
					pCredPresIbs: z.number().min(0).max(100).optional(),
					pCredPresCbs: z.number().min(0).max(100).optional(),
				})
				.optional(),
			gTribRegular: z
				.object({
					cstReg: z.string().min(1).max(3),
					cClassTribReg: z.string().min(1).max(6),
					pAliqEfetRegIbsUf: z.number().min(0).optional(),
					pAliqEfetRegIbsMun: z.number().min(0).optional(),
					pAliqEfetRegCbs: z.number().min(0).optional(),
				})
				.optional(),
			gIBSCBSMono: z
				.object({
					qBCMono: z.number().min(0),
					adRemIBS: z.number().min(0),
					adRemCBS: z.number().min(0),
				})
				.optional(),
		})
		.optional(),
	controlaLote: z.boolean().optional(),
	rastros: z
		.array(
			z.object({
				idlote: z.string().uuid().optional(),
				nLote: z.string().min(1).max(20),
				qLote: z.coerce.number().positive(),
				dFab: z.string().optional(),
				dVal: z.string().optional(),
				cAgreg: z.string().max(20).optional(),
			}),
		)
		.optional(),
});

export const totaisNfeSchema = z.object({
	frete: z.coerce.number().min(0).optional(),
	seguro: z.coerce.number().min(0).optional(),
	desconto: z.coerce.number().min(0).optional(),
	outrasDespesas: z.coerce.number().min(0).optional(),
});

export const totaisInformadosNfeSchema = z
	.object({
		vProd: z.number().optional(),
		vNF: z.number().optional(),
		vDesc: z.number().optional(),
		vFrete: z.number().optional(),
		vSeg: z.number().optional(),
		vOutro: z.number().optional(),
	})
	.optional();

export const pagamentoNfeSchema = z.object({
	formas: z
		.array(
			z.object({
				tPag: z.string().min(2),
				vPag: z.number().positive(),
				indPag: z.number().optional(),
			}),
		)
		.min(1, "Informe ao menos uma forma de pagamento"),
});

export const transporteNfeSchema = z.object({
	modFrete: z.number().int().min(0).max(9).optional(),
	transportadora: z
		.object({
			cnpjcpf: z.string().max(18).optional(),
			razaosocial: z.string().max(60).optional(),
			ie: z.string().max(14).optional(),
			endereco: z.string().max(60).optional(),
			municipio: z.string().max(60).optional(),
			uf: z.string().length(2).optional(),
		})
		.optional(),
	veiculo: z
		.object({
			placa: z.string().min(7).max(8),
			uf: z.string().length(2),
			rntc: z.string().max(20).optional(),
		})
		.optional(),
	volumes: z
		.array(
			z.object({
				qVol: z.coerce.number().int().positive().optional(),
				esp: z.string().max(60).optional(),
				marca: z.string().max(60).optional(),
				nVol: z.string().max(60).optional(),
				pesoL: z.coerce.number().min(0).optional(),
				pesoB: z.coerce.number().min(0).optional(),
			}),
		)
		.optional(),
});

export const enderecoEntregaNfeSchema = z.object({
	logradouro: z.string().min(2, "Informe o logradouro").max(60),
	numero: z.string().min(1, "Informe o número").max(60),
	complemento: z.string().max(60).optional(),
	bairro: z.string().min(2, "Informe o bairro").max(60),
	codigoMunicipio: z
		.string()
		.regex(/^\d{7}$/, "Selecione o município"),
	municipio: z.string().min(2, "Informe o município").max(60),
	uf: z.string().length(2, "Selecione a UF"),
	cep: z
		.string()
		.transform((valor) => valor.replace(/\D/g, ""))
		.pipe(z.string().regex(/^\d{8}$/, "CEP deve ter 8 dígitos")),
	ie: z.string().max(14).optional(),
});

export const localEntregaNfeSchema = z
	.object({
		nomeEvento: z.string().min(2, "Informe o nome do evento").max(120),
		dataInicioEvento: z.iso.date("Informe a data inicial"),
		dataFimEvento: z.iso.date("Informe a data final"),
		fundamentoLegal: z
			.string()
			.min(5, "Informe o fundamento legal da operação")
			.max(500),
		cnpjcpf: z
			.string()
			.max(18)
			.refine(
				(valor) => !valor || [11, 14].includes(valor.replace(/\D/g, "").length),
				"CNPJ/CPF inválido",
			)
			.optional(),
		nome: z.string().max(60).optional(),
		logradouro: z.string().min(2, "Informe o logradouro").max(60),
		numero: z.string().min(1, "Informe o número").max(60),
		complemento: z.string().max(60).optional(),
		bairro: z.string().min(2, "Informe o bairro").max(60),
		codigoMunicipio: z
			.string()
			.regex(/^\d{7}$/, "Selecione o município da feira"),
		municipio: z.string().min(2).max(60),
		uf: z.string().length(2, "Selecione a UF da feira"),
		cep: z
			.string()
			.transform((valor) => valor.replace(/\D/g, ""))
			.pipe(z.string().regex(/^\d{8}$/, "CEP deve ter 8 dígitos")),
		telefone: z.string().max(20).optional(),
		email: z.string().email().max(60).optional(),
		ie: z.string().max(14).optional(),
	})
	.refine((local) => local.dataFimEvento >= local.dataInicioEvento, {
		message: "A data final deve ser igual ou posterior à data inicial",
		path: ["dataFimEvento"],
	});

export const documentoReferenciadoSchema = z
	.object({
		tipoDevolucao: z.enum(["compra", "venda"]).optional(),
		idnotafiscalReferenciada: z.string().uuid().optional(),
		chaveNfe: z.string().optional(),
		xml: z.string().optional(),
	})
	.optional();

export const formaPagamentoIntegracaoSchema = z.object({
	idtipodocumentofinanceiro: z.string().uuid(),
	valor: z.number().positive(),
	indPag: z.number().int().optional(),
});

export const emissaoNfeFormSchema = z.object({
	idempresa: z.string().uuid(),
	idnotafiscal: z.string().uuid().optional(),
	iddestinatario: z.string().uuid().optional(),
	idserienfe: uuidOpcionalSchema,
	confirmarProducao: z.boolean().default(false),
	natOp: z.string().max(60).optional(),
	indPres: z.coerce
		.number()
		.int()
		.refine((valor) => isIndPresNfeValido(valor), "indPres inválido")
		.default(1),
	idDest: z.coerce
		.number()
		.int()
		.refine((valor) => isIdDestNfeValido(valor), "idDest inválido")
		.optional(),
	itens: z.array(itemNfeSchema).min(1, "Informe ao menos um item"),
	totais: totaisNfeSchema.optional(),
	totaisInformados: totaisInformadosNfeSchema,
	pagamento: pagamentoNfeSchema.optional(),
	transporte: transporteNfeSchema.optional(),
	informarEnderecoEntregaManual: z.boolean().optional().default(false),
	enderecoEntrega: enderecoEntregaNfeSchema.optional(),
	localEntrega: localEntregaNfeSchema.optional(),
	informacoesAdicionais: z.string().max(2000).optional(),
	documentoReferenciado: documentoReferenciadoSchema,
	idplanocontas: z.string().uuid().optional(),
	idcondicaopagto: z.string().uuid().optional(),
	idlocalestoque: z.string().uuid().optional(),
	idtipodocumento: z.string().uuid().optional(),
	formasPagamento: z.array(formaPagamentoIntegracaoSchema).optional(),
	gerarFinanceiro: z.boolean().optional().default(true),
	gerarEstoque: z.boolean().optional().default(true),
	/** Base dos vencimentos das duplicatas (não altera dhEmi). */
	dataFaturamento: z.iso.date().optional(),
	/** Dias até o pagamento quando não há condição de pagamento. */
	diasPagamento: z.coerce.number().int().min(0).optional(),
	iddav: z.string().uuid().optional(),
	iddavs: listaUuidNaoVaziaOpcional,
	codigosPedidos: z.array(z.number().int()).optional(),
}).superRefine((dados, ctx) => {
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
	if (dados.informarEnderecoEntregaManual && !dados.enderecoEntrega) {
		ctx.addIssue({
			code: "custom",
			message: "Informe o endereço completo de entrega",
			path: ["enderecoEntrega"],
		});
	}
});

export type EmissaoNfeFormData = z.infer<typeof emissaoNfeFormSchema>;
export type ItemNfe = z.infer<typeof itemNfeSchema>;
export type TotaisNfe = z.infer<typeof totaisNfeSchema>;
export type PagamentoNfe = z.infer<typeof pagamentoNfeSchema>;
export type EnderecoEntregaNfe = z.infer<typeof enderecoEntregaNfeSchema>;
export type DocumentoReferenciadoNfe = z.infer<
	typeof documentoReferenciadoSchema
>;
