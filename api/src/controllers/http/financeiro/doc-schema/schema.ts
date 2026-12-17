import type { FastifySchema } from "fastify";

const financeiroItemResponseProperties = {
	id: { type: "string" },
	idempresa: { type: "string" },
	identidade: { type: "string", nullable: true },
	tipo: { type: "string", nullable: true },
	tipoorigem: { type: "number", nullable: true },
	idorigem: { type: "string", nullable: true },
	parcela: { type: "number", nullable: true },
	totalparcelas: { type: "number", nullable: true },
	documento: { type: "string", nullable: true },
	emitente: { type: "string", nullable: true },
	nomecliente: { type: "string", nullable: true },
	status: { type: "string", nullable: true },
	idtipodocumentofinanceiro: { type: "string", nullable: true },
	tipodocumentodescricao: { type: "string", nullable: true },
	idtipocobranca: { type: "string", nullable: true },
	tipocobrancadescricao: { type: "string", nullable: true },
	emissao: { type: "string", nullable: true },
	vencimento: { type: "string", nullable: true },
	vencimentooriginal: { type: "string", nullable: true },
	pagamento: { type: "string", nullable: true },
	ultimopagamento: { type: "string", nullable: true },
	baixa: { type: "string", nullable: true },
	entrada: { type: "string", nullable: true },
	datareferencia: { type: "string", nullable: true },
	valor: { type: "string", nullable: true },
	saldo: { type: "string", nullable: true },
	valorpagorecebido: { type: "string", nullable: true },
	juros: { type: "number", nullable: true },
	multa: { type: "number", nullable: true },
	nossonumero: { type: "string", nullable: true },
	historico: { type: "string", nullable: true },
	idbanco: { type: "string", nullable: true },
	banconome: { type: "string", nullable: true },
	idcodigocontabil: { type: "number", nullable: true },
	idplanocontas: { type: "string", nullable: true },
	planocontasnome: { type: "string", nullable: true },
	planocontascodigo: { type: "string", nullable: true },
	centrocustonome: { type: "string", nullable: true },
	entidadenome: { type: "string", nullable: true },
	agencia: { type: "string", nullable: true },
	numerocontacorrente: { type: "string", nullable: true },
	cnpjcpfemitente: { type: "string", nullable: true },
	iddependente: { type: "string", nullable: true },
	idportador: { type: "string", nullable: true },
	nomeadministradora: { type: "string", nullable: true },
	nomebandeira: { type: "string", nullable: true },
	idadministradora: { type: "string", nullable: true },
	idbandeira: { type: "string", nullable: true },
	extra1: { type: "string", nullable: true },
	registro: { type: "string", nullable: true },
	currenttimemillis: { type: "number", nullable: true },
} as const;

export const criarFinanceiroSchema: FastifySchema = {
	tags: ["financeiro"],
	summary: "Criar novo registro financeiro",
	description:
		"Cria um novo registro financeiro na empresa do usuário autenticado.",
	security: [{ bearerAuth: [] }],
	body: {
		type: "object",
		additionalProperties: true,
		properties: {
			idempresa: {
				type: "string",
				description: "ID da empresa proprietária do registro financeiro",
			},
			identidade: { type: "string", nullable: true },
			tipo: { type: "string", maxLength: 1, nullable: true },
			documento: { type: "string", maxLength: 60, nullable: true },
			idtipodocumentofinanceiro: { type: "string", nullable: true },
			idtipocobranca: { type: "string", nullable: true },
			idbanco: { type: "string", nullable: true },
			idplanocontas: { type: "string", nullable: true },
			status: { type: "string", maxLength: 1, nullable: true },
			emissao: { type: "string", format: "date", nullable: true },
			vencimento: { type: "string", format: "date", nullable: true },
			entrada: { type: "string", format: "date", nullable: true },
			datareferencia: { type: "string", format: "date", nullable: true },
			valor: { type: "string", description: "Valor do registro financeiro" },
			saldo: { type: "string", description: "Saldo do registro financeiro" },
			historico: { type: "string", nullable: true },
			agencia: { type: "string", nullable: true },
			numerocontacorrente: { type: "string", nullable: true },
			cnpjcpfemitente: { type: "string", nullable: true },
			emitente: { type: "string", nullable: true },
			nomeadministradora: { type: "string", nullable: true },
			idadministradora: { type: "string", nullable: true },
			nomebandeira: { type: "string", nullable: true },
			idbandeira: { type: "string", nullable: true },
			apropriacoesCentroCusto: {
				type: "array",
				items: { type: "object", additionalProperties: true },
			},
			idcriteriorateio: { type: "string", nullable: true },
		},
		required: ["idempresa"],
	},
	response: {
		201: {
			type: "object",
			description: "Registro financeiro criado com sucesso",
			properties: financeiroItemResponseProperties,
		},
		400: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
				details: { type: "array" },
			},
		},
		401: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
			},
		},
		403: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
			},
		},
		500: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
			},
		},
	},
};

export const buscarFinanceiroSchema: FastifySchema = {
	tags: ["financeiro"],
	summary: "Buscar registro financeiro por ID",
	description:
		"Retorna os dados completos de um registro financeiro específico",
	security: [{ bearerAuth: [] }],
	params: {
		type: "object",
		properties: {
			id: { type: "string", description: "ID único do registro financeiro" },
		},
		required: ["id"],
	},
	response: {
		200: {
			type: "object",
			description: "Registro financeiro encontrado",
			properties: financeiroItemResponseProperties,
		},
		404: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
			},
		},
		400: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
				details: { type: "array" },
			},
		},
		500: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
			},
		},
	},
};

export const listarFinanceirosSchema: FastifySchema = {
	tags: ["financeiro"],
	summary: "Listar registros financeiros",
	description:
		"Lista todos os registros financeiros das empresas do usuário autenticado com paginação e filtros opcionais",
	security: [{ bearerAuth: [] }],
	querystring: {
		type: "object",
		properties: {
			page: {
				type: "number",
				minimum: 1,
				default: 1,
				description: "Número da página",
			},
			limit: {
				type: "number",
				minimum: 1,
				maximum: 100,
				default: 10,
				description: "Quantidade de itens por página",
			},
			saldo: {
				type: "string",
				nullable: true,
				description: "Filtro por saldo (busca parcial)",
			},
			emissao: {
				type: "string",
				nullable: true,
				description: "Filtro por data de emissão (busca parcial)",
			},
			emitente: {
				type: "string",
				nullable: true,
				description: "Filtro por nome do cliente/fornecedor (busca parcial)",
			},
			documento: {
				type: "string",
				nullable: true,
				description: "Filtro por documento (busca parcial)",
			},
			q: {
				type: "string",
				nullable: true,
				description:
					"Busca geral (documento, nome, observação, CNPJ/CPF, tipo, valor, saldo e datas)",
			},
			tipodocumentodescricao: {
				type: "string",
				nullable: true,
				description: "Filtro por descrição do tipo de documento (busca parcial)",
			},
			planocontasnome: {
				type: "string",
				nullable: true,
				description: "Filtro por nome do plano de contas (busca parcial)",
			},
			nossonumero: {
				type: "string",
				nullable: true,
				description: "Filtro por nosso número (busca parcial)",
			},
			historico: {
				type: "string",
				nullable: true,
				description: "Filtro por histórico/observação (busca parcial)",
			},
			emissaoInicio: {
				type: "string",
				format: "date",
				nullable: true,
				description: "Data inicial de emissão",
			},
			emissaoFim: {
				type: "string",
				format: "date",
				nullable: true,
				description: "Data final de emissão",
			},
			vencimentoInicio: {
				type: "string",
				format: "date",
				nullable: true,
				description: "Data inicial de vencimento",
			},
			vencimentoFim: {
				type: "string",
				format: "date",
				nullable: true,
				description: "Data final de vencimento",
			},
			vencimentooriginalInicio: {
				type: "string",
				format: "date",
				nullable: true,
				description: "Data inicial de vencimento original",
			},
			vencimentooriginalFim: {
				type: "string",
				format: "date",
				nullable: true,
				description: "Data final de vencimento original",
			},
			pagamentoInicio: {
				type: "string",
				format: "date",
				nullable: true,
				description: "Data inicial do último pagamento",
			},
			pagamentoFim: {
				type: "string",
				format: "date",
				nullable: true,
				description: "Data final do último pagamento",
			},
			baixaInicio: {
				type: "string",
				format: "date",
				nullable: true,
				description: "Data inicial da baixa",
			},
			baixaFim: {
				type: "string",
				format: "date",
				nullable: true,
				description: "Data final da baixa",
			},
			datareferenciaInicio: {
				type: "string",
				format: "date",
				nullable: true,
				description: "Data inicial de referência/competência",
			},
			datareferenciaFim: {
				type: "string",
				format: "date",
				nullable: true,
				description: "Data final de referência/competência",
			},
			entradaInicio: {
				type: "string",
				format: "date",
				nullable: true,
				description: "Data inicial de entrada",
			},
			entradaFim: {
				type: "string",
				format: "date",
				nullable: true,
				description: "Data final de entrada",
			},
			status: {
				type: "string",
				enum: ["A", "P", "Q", "S", "C", "V"],
				nullable: true,
				description:
					"Filtro por status: A (Aberto), P (Pago), Q (Quitado), S (Substituído), C (Cancelado), V (Vencido)",
			},
			tipo: {
				type: "string",
				enum: ["P", "R"],
				nullable: true,
				description: "Filtro por tipo: P (pagar) ou R (receber)",
			},
			identidade: {
				type: "string",
				format: "uuid",
				nullable: true,
				description: "Filtro por cliente ou fornecedor (entidade)",
			},
			idtipocobranca: {
				type: "string",
				nullable: true,
				description: "Filtro por ID do tipo de cobrança",
			},
			ordenarPor: {
				type: "string",
				enum: [
					"documento",
					"tipodocumentodescricao",
					"emitente",
					"nomecliente",
					"historico",
					"parcela",
					"status",
					"emissao",
					"vencimento",
					"vencimentooriginal",
					"pagamento",
					"ultimopagamento",
					"baixa",
					"datareferencia",
					"entrada",
					"valor",
					"saldo",
					"valorpagorecebido",
					"planocontasnome",
					"banconome",
					"nossonumero",
					"currenttimemillis",
				],
			},
			ordem: {
				type: "string",
				enum: ["asc", "desc"],
			},
		},
	},
	response: {
		200: {
			type: "object",
			description: "Lista de registros financeiros",
			properties: {
				data: {
					type: "array",
					items: {
						type: "object",
						properties: financeiroItemResponseProperties,
					},
				},
				paginacao: {
					type: "object",
					properties: {
						page: { type: "number" },
						limit: { type: "number" },
						total: { type: "number" },
						totalPages: { type: "number" },
					},
				},
				totais: {
					type: "object",
					description: "Somas da listagem filtrada, sem recorte de página",
					properties: {
						valor: { type: "number" },
						saldo: { type: "number" },
					},
				},
			},
		},
		400: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
				details: { type: "array" },
			},
		},
		401: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
			},
		},
		500: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
			},
		},
	},
};

export const atualizarFinanceiroSchema: FastifySchema = {
	tags: ["financeiro"],
	summary: "Atualizar registro financeiro",
	description: "Atualiza os dados de um registro financeiro existente",
	security: [{ bearerAuth: [] }],
	params: {
		type: "object",
		properties: {
			id: { type: "string", description: "ID único do registro financeiro" },
		},
		required: ["id"],
	},
	body: {
		type: "object",
		properties: {
			valor: { type: "string", nullable: true },
			saldo: { type: "string", nullable: true },
			emissao: { type: "string", format: "date", nullable: true },
			vencimento: { type: "string", format: "date", nullable: true },
			status: { type: "string", maxLength: 1, nullable: true },
			historico: { type: "string", nullable: true },
			idtipocobranca: { type: "string", nullable: true },
		},
	},
	response: {
		200: {
			type: "object",
			description: "Registro financeiro atualizado com sucesso",
			properties: financeiroItemResponseProperties,
		},
		404: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
			},
		},
		400: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
				details: { type: "array" },
			},
		},
		500: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
			},
		},
	},
};

export const excluirFinanceiroSchema: FastifySchema = {
	tags: ["financeiro"],
	summary: "Excluir registro financeiro",
	description: "Exclui um registro financeiro existente",
	security: [{ bearerAuth: [] }],
	params: {
		type: "object",
		properties: {
			id: { type: "string", description: "ID único do registro financeiro" },
		},
		required: ["id"],
	},
	response: {
		204: {
			type: "null",
			description: "Registro financeiro excluído com sucesso",
		},
		404: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
			},
		},
		400: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
				details: { type: "string" },
			},
		},
		500: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
			},
		},
	},
};

export const proximoDocumentoFinanceiroSchema: FastifySchema = {
	tags: ["financeiro"],
	summary: "Buscar próximo número de documento",
	description:
		"Retorna o próximo número sequencial de documento (MAX + 1) para a empresa e tipo (P/R).",
	security: [{ bearerAuth: [] }],
	querystring: {
		type: "object",
		properties: {
			idempresa: { type: "string", description: "ID da empresa" },
			tipo: {
				type: "string",
				enum: ["P", "R"],
				description: "P = pagar, R = receber",
			},
		},
		required: ["idempresa", "tipo"],
	},
	response: {
		200: {
			type: "object",
			properties: {
				codigo: { type: "string" },
			},
			required: ["codigo"],
		},
		400: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
				details: { type: "array" },
			},
		},
		401: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
			},
		},
		403: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
			},
		},
		500: {
			type: "object",
			properties: {
				error: { type: "string" },
				code: { type: "string" },
			},
		},
	},
};
