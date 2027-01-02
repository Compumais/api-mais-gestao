import { buscarCertificadoAtivoPorEmpresa } from "@/repositories/certificado-digital-repositories.js";
import { buscarEmpresaFiscalPorEmpresa } from "@/repositories/empresa-fiscal-repositories.js";
import { buscarEmpresaPorId } from "@/repositories/empresa-repositories.js";
import { buscarNfeConfiguracaoPorEmpresa } from "@/repositories/nfe-configuracao-repositories.js";
import { buscarNfeSeriePadrao } from "@/repositories/nfe-serie-repositories.js";
import { aplicarCalculoRtcNosItensNfe } from "@/service/fiscal/aplicar-calculo-rtc.js";
import { empresaDestacaIbsCbsDanfce } from "@/service/configuracao-pdv/destacar-ibs-cbs-danfce.js";
import { aplicarVTotTribNosItens } from "@/util/compor-vtottrib-emissao.js";
import { resolverAmbienteSefaz } from "@/util/ambiente-sefaz.js";
import { agoraBrasiliaIsoOffset } from "@/util/data-hora-brasilia.js";
import {
	aplicarIbsCbsPorRegimeCrt,
	type ValoresOficiaisIbsCbs,
} from "@/util/ibs-cbs-emissao-nfe.js";
import {
	descriptografarCredenciaisCertificado,
	montarConfigJsonSpedNfe,
	obterCodigoUfIbge,
} from "@/util/montar-config-sped-nfe.js";
import { NFE_CONFIG_PADRAO } from "@/util/nfe-config-padrao.js";
import {
	ajustarDestinatarioAmbienteNfe,
	montarIeEmitenteNfe,
} from "@/util/normalizar-ie-nfe.js";
import { resolverIdeEmissaoNfe } from "@/util/resolver-ide-emissao-nfe.js";
import { resolverNomeMunicipioIbge } from "@/util/resolver-nome-municipio-ibge.js";
import { validarPreRequisitosEmissaoNfe } from "@/util/validar-pre-requisitos-emissao-nfe.js";

export type ItemPayloadNfe = {
	idproduto?: string;
	codigoProduto?: string;
	ean?: string;
	eanTributavel?: string;
	descricao: string;
	ncm: string;
	cest?: string;
	codigoAnp?: string;
	descricaoAnp?: string;
	percentualBiodiesel?: number;
	combustivel?: {
		cProdANP: string;
		descANP: string;
		UFCons: string;
		pBio?: number;
	};
	cfop: string;
	idcfop?: string;
	unidade: string;
	quantidade: number;
	valorUnitario: number;
	desconto?: number;
	cst?: string;
	csosn?: string;
	orig?: number;
	cstPis?: string;
	cstCofins?: string;
	cstIpi?: string;
	aliquotaPis?: number;
	aliquotaCofins?: number;
	baseIcms?: number;
	aliquotaIcms?: number;
	pRedBC?: number;
	percentualReducaoBc?: number;
	pDif?: number;
	percentualDiferimento?: number;
	/** Alíquota interna só para dedução do ICMS ST (não é crédito SN). */
	aliquotaIcmsProprioSt?: number;
	valorIcms?: number;
	valorIpi?: number;
	valorIpiDevol?: number;
	baseIcmsSt?: number;
	valorIcmsSt?: number;
	percentualMvaSt?: number;
	percentualReducaoBcSt?: number;
	aliquotaIcmsSt?: number;
	aliquotaFcp?: number;
	aliquotaFcpSt?: number;
	valorFcpSt?: number;
	codigoBeneficioFiscal?: string;
	cBenef?: string;
	baseIcmsStRet?: number;
	vBCSTRet?: number;
	percentualSt?: number;
	pST?: number;
	valorIcmsSubstituto?: number;
	vICMSSubstituto?: number;
	valorIcmsStRet?: number;
	vICMSSTRet?: number;
	baseFcpStRet?: number;
	aliquotaFcpStRet?: number;
	valorFcpStRet?: number;
	valorIcmsDesonerado?: number;
	motDesICMS?: number;
	indDeduzDeson?: 0 | 1;
	valorIcmsMono?: number;
	valorIcmsMonoRet?: number;
	valorIcmsMonoReten?: number;
	icmsUfDest?: {
		vBCUFDest: number;
		vBCFCPUFDest?: number;
		pFCPUFDest?: number;
		pICMSUFDest: number;
		pICMSInter: number;
		pICMSInterPart?: number;
		vFCPUFDest?: number;
		vICMSUFDest?: number;
		vICMSUFRemet?: number;
	};
	pCredSN?: number;
	vCredICMSSN?: number;
	valorTributosAproximados?: number;
	valorTributoFederal?: number;
	valorTributoEstadual?: number;
	valorTributoMunicipal?: number;
	chaveIbpt?: string;
	fonteIbpt?: string;
	/** Grupo IBSCBS (omitido no Simples Nacional no payload do gateway). */
	ibsCbs?: {
		cst: string;
		cClassTrib: string;
		aliquotaIbs?: number;
		aliquotaIbsUf?: number;
		aliquotaIbsMun?: number;
		aliquotaCbs?: number;
		gRed?: {
			pRedAliqIbsUf?: number;
			pRedAliqIbsMun?: number;
			pRedAliqCbs?: number;
		};
		gDif?: {
			pDifIbsUf?: number;
			pDifIbsMun?: number;
			pDifCbs?: number;
		};
		gCredPres?: {
			cCredPres?: string;
			pCredPresIbs?: number;
			pCredPresCbs?: number;
		};
		gTribRegular?: {
			cstReg: string;
			cClassTribReg: string;
			pAliqEfetRegIbsUf?: number;
			pAliqEfetRegIbsMun?: number;
			pAliqEfetRegCbs?: number;
		};
		gIBSCBSMono?: {
			qBCMono: number;
			adRemIBS: number;
			adRemCBS: number;
		};
		valoresOficiais?: ValoresOficiaisIbsCbs;
	};
	rastros?: Array<{
		idlote?: string;
		nLote: string;
		qLote: number;
		dFab?: string;
		dVal?: string;
		cAgreg?: string;
	}>;
};

export type DestinatarioPayloadNfe = {
	cnpjcpf?: string;
	razaosocial?: string;
	ie?: string;
	logradouro?: string;
	numero?: string;
	bairro?: string;
	cep?: string;
	cidade?: string;
	estado?: string;
	codigomunicipioibge?: string;
	indIEDest?: number;
	pais?: string;
};

export type PagamentoPayloadNfe = {
	formas: Array<{
		tPag: string;
		vPag: number;
		indPag?: number;
		card?: {
			tpIntegra?: number;
			CNPJ?: string;
			tBand?: string;
			cAut?: string;
		};
	}>;
	vTroco?: number;
};

export type CobrancaPayloadNfe = {
	fat: {
		nFat: string;
		vOrig: number;
		vDesc: number;
		vLiq: number;
	};
	duplicatas: Array<{
		nDup: string;
		dVenc: string;
		vDup: number;
	}>;
};

export type TotaisPayloadNfe = {
	frete?: number;
	seguro?: number;
	desconto?: number;
	outrasDespesas?: number;
};

export type TransportePayloadNfe = {
	modFrete?: number;
	transportadora?: {
		cnpjcpf?: string;
		razaosocial?: string;
		ie?: string;
		endereco?: string;
		municipio?: string;
		uf?: string;
	};
	veiculo?: {
		placa: string;
		uf: string;
		rntc?: string;
	};
	volumes?: Array<{
		qVol?: number;
		esp?: string;
		marca?: string;
		nVol?: string;
		pesoL?: number;
		pesoB?: number;
	}>;
};

export type EnderecoEntregaPayloadNfe = {
	cnpjcpf?: string;
	nome?: string;
	ie?: string;
	logradouro: string;
	numero: string;
	complemento?: string;
	bairro: string;
	codigoMunicipio: string;
	municipio: string;
	uf: string;
	cep: string;
};

export type LocalEntregaPayloadNfe = {
	nomeEvento: string;
	dataInicioEvento: string;
	dataFimEvento: string;
	fundamentoLegal: string;
	cnpjcpf?: string;
	nome?: string;
	logradouro: string;
	numero: string;
	complemento?: string;
	bairro: string;
	codigoMunicipio: string;
	municipio: string;
	uf: string;
	cep: string;
	telefone?: string;
	email?: string;
	ie?: string;
};

export type DocumentoReferenciadoPayloadNfe = {
	chave: string;
	modelo?: string;
	serie?: string;
	numero?: string;
	dataEmissao?: string;
	idnotafiscalReferenciada?: string;
};

export async function carregarContextoEmissaoNfe(idempresa: string) {
	const empresa = await buscarEmpresaPorId(idempresa);
	const empresaFiscal = await buscarEmpresaFiscalPorEmpresa(idempresa);
	const nfeConfiguracao = await buscarNfeConfiguracaoPorEmpresa(idempresa);
	const certificadoAtivo = await buscarCertificadoAtivoPorEmpresa(idempresa);
	const seriePadrao = await buscarNfeSeriePadrao(
		idempresa,
		"55",
		resolverAmbienteSefaz(nfeConfiguracao?.ambiente),
	);

	const pendencias = validarPreRequisitosEmissaoNfe({
		empresa: empresa!,
		empresaFiscal,
		nfeConfiguracao,
		certificadoAtivo: certificadoAtivo
			? {
					id: certificadoAtivo.id,
					idempresa: certificadoAtivo.idempresa,
					apelido: certificadoAtivo.apelido,
					cnpjcertificado: certificadoAtivo.cnpjcertificado,
					validadeinicio: certificadoAtivo.validadeinicio,
					validadefim: certificadoAtivo.validadefim,
					serial: certificadoAtivo.serial,
					thumbprint: certificadoAtivo.thumbprint,
					ativo: certificadoAtivo.ativo,
					criadoem: certificadoAtivo.criadoem,
					atualizadoem: certificadoAtivo.atualizadoem,
				}
			: undefined,
		seriePadrao,
	});

	return {
		empresa,
		empresaFiscal,
		nfeConfiguracao,
		certificadoAtivo,
		seriePadrao,
		pendencias,
	};
}

export async function montarPayloadGatewayEmissao({
	empresa,
	empresaFiscal,
	nfeConfiguracao,
	certificadoAtivo,
	numeroNf,
	serie,
}: {
	empresa: NonNullable<Awaited<ReturnType<typeof buscarEmpresaPorId>>>;
	empresaFiscal: NonNullable<
		Awaited<ReturnType<typeof buscarEmpresaFiscalPorEmpresa>>
	>;
	nfeConfiguracao: NonNullable<
		Awaited<ReturnType<typeof buscarNfeConfiguracaoPorEmpresa>>
	>;
	certificadoAtivo: NonNullable<
		Awaited<ReturnType<typeof buscarCertificadoAtivoPorEmpresa>>
	>;
	numeroNf: number;
	serie: string;
}) {
	const configJson = montarConfigJsonSpedNfe({
		empresa,
		empresaFiscal,
		nfeConfiguracao,
	});

	const credenciais = descriptografarCredenciaisCertificado(certificadoAtivo);

	const crt = empresaFiscal.crt ?? 3;
	const csosn = crt === 1 || crt === 2 || crt === 4 ? "102" : undefined;
	const cst = crt === 3 ? "00" : undefined;
	const nomeMunicipioEmitente =
		(await resolverNomeMunicipioIbge(
			empresaFiscal.codigomunicipioibge,
			empresaFiscal.uf,
		)) ?? empresaFiscal.codigomunicipioibge;

	return {
		configJson,
		pfxBase64: credenciais.pfxBase64,
		senha: credenciais.senha,
		payloadNfe: {
			emitente: {
				cnpj: empresa.cnpj.replace(/\D/g, ""),
				razaoSocial: empresaFiscal.razaosocial,
				nomeFantasia: empresaFiscal.nomefantasia ?? empresaFiscal.razaosocial,
				ie: montarIeEmitenteNfe(empresaFiscal.inscricaoestadual),
				crt,
				logradouro: empresaFiscal.logradouro,
				numero: empresaFiscal.numero,
				complemento: empresaFiscal.complemento ?? "",
				bairro: empresaFiscal.bairro,
				codigoMunicipio: empresaFiscal.codigomunicipioibge,
				municipio: nomeMunicipioEmitente,
				uf: empresaFiscal.uf,
				cep: empresaFiscal.cep?.replace(/\D/g, ""),
				telefone: empresaFiscal.telefone ?? "",
				email: empresaFiscal.email ?? empresa.email,
			},
			ide: {
				cUF: obterCodigoUfIbge(empresaFiscal.uf ?? ""),
				serie: Number(serie),
				nNF: numeroNf,
				dhEmi: agoraBrasiliaIsoOffset(),
				tpAmb: nfeConfiguracao.ambiente,
				verProc: NFE_CONFIG_PADRAO.verproc,
			},
			item: {
				cProd: "000001",
				xProd:
					"NOTA FISCAL EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL",
				ncm: "61091000",
				cfop: "5102",
				uCom: "UN",
				qCom: 1,
				vUnCom: 1.0,
				uTrib: "UN",
				qTrib: 1,
				vUnTrib: 1.0,
				indTot: 1,
				csosn,
				cst,
				orig: 0,
			},
		},
	};
}

export async function montarPayloadGatewayEmissaoItens({
	empresa,
	empresaFiscal,
	nfeConfiguracao,
	certificadoAtivo,
	numeroNf,
	serie,
	destinatario,
	itens,
	totais,
	pagamento,
	cobranca,
	transporte,
	localEntrega,
	enderecoEntrega,
	natOp,
	informacoesAdicionais,
	finNFe,
	tpNF,
	documentosReferenciados,
	indPres,
	idDest,
	cNF,
	dhEmi,
}: {
	empresa: NonNullable<Awaited<ReturnType<typeof buscarEmpresaPorId>>>;
	empresaFiscal: NonNullable<
		Awaited<ReturnType<typeof buscarEmpresaFiscalPorEmpresa>>
	>;
	nfeConfiguracao: NonNullable<
		Awaited<ReturnType<typeof buscarNfeConfiguracaoPorEmpresa>>
	>;
	certificadoAtivo: NonNullable<
		Awaited<ReturnType<typeof buscarCertificadoAtivoPorEmpresa>>
	>;
	numeroNf: number;
	serie: string;
	destinatario?: DestinatarioPayloadNfe;
	itens: ItemPayloadNfe[];
	totais?: TotaisPayloadNfe;
	pagamento?: PagamentoPayloadNfe;
	cobranca?: CobrancaPayloadNfe;
	transporte?: TransportePayloadNfe;
	localEntrega?: LocalEntregaPayloadNfe;
	enderecoEntrega?: EnderecoEntregaPayloadNfe;
	natOp?: string;
	informacoesAdicionais?: string;
	finNFe?: number;
	tpNF?: number;
	documentosReferenciados?: DocumentoReferenciadoPayloadNfe[];
	indPres?: number;
	idDest?: number;
	cNF?: string;
	dhEmi?: string;
}) {
	const configJson = montarConfigJsonSpedNfe({
		empresa,
		empresaFiscal,
		nfeConfiguracao,
	});
	const credenciais = descriptografarCredenciaisCertificado(certificadoAtivo);
	const ide = resolverIdeEmissaoNfe({
		ufEmitente: empresaFiscal.uf,
		ufDestinatario: destinatario?.estado,
		ufLocalEntrega: localEntrega?.uf ?? enderecoEntrega?.uf,
		paisDestinatario: destinatario?.pais,
		indPres,
		finNFe,
		modFrete: transporte?.modFrete,
		valorFrete: totais?.frete,
		indIEDest: destinatario?.indIEDest,
		idDest,
	});

	const [nomeMunicipioEmitente, nomeMunicipioDestinatario] = await Promise.all([
		resolverNomeMunicipioIbge(
			empresaFiscal.codigomunicipioibge,
			empresaFiscal.uf,
		),
		resolverNomeMunicipioIbge(
			destinatario?.codigomunicipioibge,
			destinatario?.estado,
		),
	]);

	const destinatarioComMunicipio = destinatario
		? {
				...destinatario,
				cidade:
					destinatario.cidade ||
					nomeMunicipioDestinatario ||
					destinatario.codigomunicipioibge,
			}
		: undefined;

	const crt = empresaFiscal.crt ?? 3;
	const itensCalculados = await aplicarCalculoRtcNosItensNfe({
		crt,
		dhEmi,
		municipioIbge: empresaFiscal.codigomunicipioibge,
		uf: empresaFiscal.uf,
		itens,
		tpDoc: "55",
		simples: empresaFiscal,
	});
	const itensComRegime = aplicarIbsCbsPorRegimeCrt(itensCalculados, crt);
	const destacaIbsCbs = await empresaDestacaIbsCbsDanfce(empresa.id);
	const itensGateway = destacaIbsCbs
		? aplicarVTotTribNosItens(itensComRegime)
		: itensComRegime;

	return {
		configJson,
		pfxBase64: credenciais.pfxBase64,
		senha: credenciais.senha,
		payloadNfe: {
			emitente: {
				cnpj: empresa.cnpj.replace(/\D/g, ""),
				razaoSocial: empresaFiscal.razaosocial,
				nomeFantasia: empresaFiscal.nomefantasia ?? empresaFiscal.razaosocial,
				ie: montarIeEmitenteNfe(empresaFiscal.inscricaoestadual),
				crt,
				logradouro: empresaFiscal.logradouro,
				numero: empresaFiscal.numero,
				complemento: empresaFiscal.complemento ?? "",
				bairro: empresaFiscal.bairro,
				codigoMunicipio: empresaFiscal.codigomunicipioibge,
				municipio: nomeMunicipioEmitente ?? empresaFiscal.codigomunicipioibge,
				uf: empresaFiscal.uf,
				cep: empresaFiscal.cep?.replace(/\D/g, ""),
				telefone: empresaFiscal.telefone ?? "",
				email: empresaFiscal.email ?? empresa.email,
			},
			ide: {
				cUF: obterCodigoUfIbge(empresaFiscal.uf ?? ""),
				natOp: natOp?.trim() || "VENDA",
				serie: Number(serie),
				nNF: numeroNf,
				dhEmi: dhEmi?.trim() || agoraBrasiliaIsoOffset(),
				...(cNF?.trim() ? { cNF: cNF.trim() } : {}),
				tpAmb: nfeConfiguracao.ambiente,
				verProc: NFE_CONFIG_PADRAO.verproc,
				idDest: ide.idDest,
				indFinal: ide.indFinal,
				indPres: ide.indPres,
				finNFe: finNFe ?? 1,
				tpNF: tpNF ?? 1,
			},
			documentosReferenciados: (documentosReferenciados ?? []).map((doc) => ({
				refNFe: doc.chave.replace(/\D/g, ""),
			})),
			destinatario:
				ajustarDestinatarioAmbienteNfe(
					destinatarioComMunicipio,
					nfeConfiguracao.ambiente,
				) ?? {},
			itens: itensGateway,
			totais: totais ?? {},
			pagamento: pagamento ?? {},
			cobranca,
			transporte: transporte ?? {},
			localEntrega,
			enderecoEntrega,
			informacoesAdicionais: informacoesAdicionais ?? "",
		},
	};
}
