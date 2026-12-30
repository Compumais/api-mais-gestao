import { sql } from "drizzle-orm";
import {
	boolean,
	char,
	date,
	foreignKey,
	index,
	integer,
	numeric,
	pgTable,
	smallint,
	text,
	timestamp,
	varchar,
} from "drizzle-orm/pg-core";
import { bancoimagemproduto } from "./banco-imagem-produto.js";
import { cest } from "./cest.js";
import { cfop } from "./cfop.js";
import { ctributariaclassificacaomercadologica } from "./ctributaria-classificacao-mercadologica.js";
import { empresa } from "./empresas.js";
import { entidade } from "./entidade.js";
import { grupogourmet } from "./grupo-gourmet.js";
import { hierarquia } from "./hierarquia.js";
import { localestoque } from "./local-estoque.js";
import { marca } from "./marca.js";
import { ncm } from "./ncm.js";
import { planocontas } from "./plano-contas.js";
import { receitasemcontribuicao } from "./receita-sem-contribuicao.js";
import { taxauf } from "./taxauf.js";
import { unidademedida } from "./unidade-medida.js";

export const produtos = pgTable(
	"produtos",
	{
		id: text().primaryKey().notNull(),
		idempresa: text().notNull(),
		idprodutopai: text(),
		descricao: varchar({ length: 100 }).notNull(),
		aliquotacbs: numeric({ precision: 7, scale: 4 }),
		aliquotacbsnominal: numeric({ precision: 7, scale: 4 }),
		aliquotibsuf: numeric({ precision: 7, scale: 4 }),
		aliquotibsmun: numeric({ precision: 7, scale: 4 }),
		percentualreducaoibs: numeric({ precision: 7, scale: 4 }),
		percentualreducaocbs: numeric({ precision: 7, scale: 4 }),
		percentualdiferimentoibs: numeric({ precision: 7, scale: 4 }),
		percentualdiferimentocbs: numeric({ precision: 7, scale: 4 }),
		percentualcreditopresumidoibs: numeric({ precision: 7, scale: 4 }),
		percentualcreditopresumidocbs: numeric({ precision: 7, scale: 4 }),
		aliquotacofins: numeric({ precision: 12, scale: 2 }),
		aliquotaconfinsentrada: numeric({ precision: 12, scale: 2 }),
		aliquotaiibs: numeric({ precision: 7, scale: 4 }),
		aliquotafcpnf: numeric({ precision: 12, scale: 2 }),
		aliquotaicmsdiferencialentrada: numeric({ precision: 12, scale: 2 }),
		aliquotaicmsinterna: numeric({ precision: 12, scale: 2 }),
		aliquotapis: numeric({ precision: 12, scale: 2 }),
		aliquotapisconfinsentradapreco: numeric({ precision: 12, scale: 2 }),
		aliquotapisconfinssaidapreco: numeric({ precision: 12, scale: 2 }),
		aliquotapisentrada: numeric({ precision: 12, scale: 2 }),
		aliquotareducaoicmsnfcesat: numeric({ precision: 12, scale: 2 }),
		alteraprecopdv: integer(),
		alturashop: numeric({ precision: 12, scale: 2 }),
		anofabricacao: integer(),
		anomodelofabricacao: integer(),
		atualizacaopreco: date(),
		baseicmsconhecimento: numeric({ precision: 12, scale: 2 }),
		baseipiultimanota: numeric({ precision: 12, scale: 2 }),
		basepiscofinsconhecimento: numeric({ precision: 12, scale: 2 }),
		basepiscofinsentradapreco: numeric({ precision: 12, scale: 2 }),
		caminhoicone: varchar(),
		caminhoimagem: varchar(),
		cest: integer(),
		cfopvendaecf: integer(),
		codigo: integer(),
		comissao: numeric({ precision: 12, scale: 2 }),
		comissaoavista: numeric({ precision: 12, scale: 2 }),
		comissaoprazo: numeric({ precision: 12, scale: 2 }),
		cstcofins: varchar({ length: 2 }),
		cstcofinsentrada: varchar({ length: 2 }),
		cstipientrada: varchar({ length: 3 }),
		cstipisaida: varchar({ length: 3 }),
		cstibs: varchar({ length: 3 }),
		classtributariaibs: varchar({ length: 6 }),
		cstpis: varchar({ length: 2 }),
		cstpisentrada: varchar({ length: 2 }),
		cstservico: numeric({ precision: 12, scale: 2 }),
		custoalteradopor: text(),
		custoaquisicao: numeric({ precision: 12, scale: 2 }),
		custoindireto: numeric({ precision: 12, scale: 2 }),
		customedioinicial: numeric({ precision: 12, scale: 2 }),
		customediopendente: numeric({ precision: 12, scale: 2 }),
		custovariavelgestaopreco: numeric({ precision: 12, scale: 2 }),
		dataalteracao: date(),
		dataalteracaopreco: date(),
		dataultimacompra: date(),
		datacadastro: timestamp({ precision: 3, mode: "string" })
			.default(sql`CURRENT_TIMESTAMP`)
			.notNull(),
		diferencialicmsgestaocusto: numeric({ precision: 12, scale: 2 }),
		diferidoicmsentrada: numeric({ precision: 12, scale: 2 }),
		ean: varchar({ length: 14 }),
		eantributavel: varchar({ length: 14 }),
		endereco: text(),
		fatorconversao: numeric({ precision: 12, scale: 2 }),
		fatorconversaoalternativo: numeric({ precision: 12, scale: 2 }),
		fatorconversaoproducao: numeric({ precision: 12, scale: 2 }),
		fatorconversaounidadeetq: numeric({ precision: 12, scale: 2 }),
		fcpstentrada: numeric({ precision: 12, scale: 2 }),
		fornecedor: text(),
		freteconhecimento: numeric({ precision: 12, scale: 2 }),
		fretegratismercadolivre: integer(),
		freteoutrasdespesas: numeric({ precision: 12, scale: 2 }),
		funrural: integer(),
		icmsconhecimento: numeric({ precision: 12, scale: 2 }),
		icmsentrada: numeric({ precision: 12, scale: 2 }),
		icmssaida: numeric({ precision: 12, scale: 2 }),
		icmsstentrada: numeric({ precision: 12, scale: 2 }),
		icone: text(),
		idbasecalculocredito: text(),
		idbeneficiofiscalnf: text(),
		idbeneficiofiscaloperacao: text(),
		idcest: text(),
		idtaxauf: text(),
		idcfopcontroleperda: text(),
		idcfopentrada: text(),
		idcfopentradadevolucaoexterna: text(),
		idcfopentradadevolucaointerna: text(),
		idcfopentradaexterna: text(),
		idcfopentradatransfexterna: text(),
		idcfopentradatransfinterna: text(),
		idunidademedida: text(),
		idgrupo: text(),
		idgrupogourmet: text(),
		idbancoimagem: text(),
		preco: numeric({ precision: 12, scale: 2 }),
		valortotalibscbs: numeric({ precision: 12, scale: 2 }),
		iat: char({ length: 1 }), // A=Arredondamento, T=Truncamento
		referencia: varchar({ length: 60 }),
		inativo: integer().default(0), // 0=Ativo, 1=Inativo
		enviamobile: integer().default(0), // 0=Não exibe no garçom, 1=Exibe no garçom
		exibircardapiodelivery: integer().default(0), // 0=Não exibe no cardápio delivery, 1=Exibe
		espizza: integer().default(0), // 0=Não, 1=Pizza (habilita venda meio a meio)
		idcfopsaida: text(),
		idcfopsaidadevolucaoexterna: text(),
		idcfopsaidadevolucaointerna: text(),
		idcfopsaidaexterna: text(),
		idcfopsaidaexternanaocontrib: text(),
		idcfopsaidanfce: text(),
		idcfopsaidatransfexterna: text(),
		idcfopsaidatransfinterna: text(),
		idclassificacaofiscal: text(),
		idcomprador: text(),
		idcontribuicaoprevidenciaria: text(),
		idcontribuicaosocialapurada: text(),
		idcontribuicaosocialapurcofins: text(),
		idcreditoestimulado: text(),
		iddepartamento: text(),
		idenquadramentoipientrada: text(),
		idenquadramentoipisaida: text(),
		identificaconsumidor: text(),
		idfabricante: text(),
		idmarca: text(),
		idfornecedor: text(),
		idmotivorebaixa: text(),
		idncm: text(),
		idplanocontas: text(),
		idlocalestoque: text(),
		idreceitasemcontribuicao: text(),
		imagem: text(),
		ipi: numeric({ precision: 12, scale: 2 }),
		ipientrada: numeric({ precision: 12, scale: 2 }),
		ipiultimanota: numeric({ precision: 12, scale: 2 }),
		ippt: varchar({ length: 1 }), // P=Mercadoria manugaturada, T=Mercadoria manufaturada por terceiros;
		kit: integer(), // 0=Produto nao e kit, 1=Produto um kit
		modalidadeicmsst: integer(),
		modocalculoipi: integer(),
		modocalculoipientrada: integer(),
		modocalculopreco: integer(),
		motivodesoneracaoicms: integer(),
		motivodesoneracaonf: integer(),
		ncm: varchar({ length: 10 }),
		codigoanp: varchar({ length: 9 }),
		descricaoanp: varchar({ length: 95 }),
		percentualbiodiesel: numeric({ precision: 7, scale: 4 }),
		derivadopetroleo: integer().default(0), // 0=não, 1=derivado de petróleo (exibe ANP)
		nome: varchar({ length: 120 }).notNull(),
		nomeecf: varchar({ length: 120 }),
		numerofci: varchar({ length: 36 }),
		observacoes: text(),
		opcional: integer(), // 0=Produto nao e opcional, 1=Produto e opcional
		origem: integer(), // 0=Nacional, 1=Estrangeira - Importação direta, 2=Estrangeira - Adquirida no mercado interno
		origemcusto: integer(), // 0=NF, 1=Usuário, 2=Registro de produção
		outrasdespesasgestaopreco: numeric({ precision: 5, scale: 2 }),
		outrosimpostoscusto: numeric({ precision: 15, scale: 6 }),
		outrosvalorescredgestaocusto: numeric({ precision: 5, scale: 2 }),
		outrosvaloresdebgestaocusto: numeric({ precision: 5, scale: 2 }),
		pedevendedor: integer(),
		percentualfcpentrada: numeric({ precision: 15, scale: 6 }),
		percentualfcpstentrada: numeric({ precision: 15, scale: 6 }),
		percentualfreteoutrasdespesas: numeric({ precision: 15, scale: 6 }),
		percentualipisaida: numeric({ precision: 5, scale: 2 }),
		percentuallucroajustado: numeric({ precision: 12, scale: 2 }),
		percentualreducaoicms: numeric({ precision: 7, scale: 4 }),
		percentualreducaomva: numeric({ precision: 5, scale: 2 }),
		percentualmva: numeric({ precision: 5, scale: 2 }), // Percentual do MVA (Margem de Valor Agregado)
		percoutrosvalorespreco: numeric({ precision: 5, scale: 2 }),
		percredbasepiscofinsentrada: numeric({ precision: 5, scale: 2 }),
		percredbasepiscofinssaida: numeric({ precision: 5, scale: 2 }),
		pesavel: integer(), // 0=Produto nao e pesavel, 1=Produto e pesavel
		exportaBalanca: integer().default(0), // 0=Não exporta para MGV, 1=Exporta
		diasValidade: integer().default(0), // 0=usa padrão da exportação; 1-990 imprime datas; 998 não imprime; 999 solicita na balança
		controlalote: integer().default(0), // 0=não controla lote, 1=controla lote no estoque e na NF-e
		controlavalidade: integer().default(0), // 0=não exige validade, 1=exige data de validade no lote
		peso: numeric({ precision: 12, scale: 2 }),
		podeserbrinde: integer(), // 0=Produto nao pode ser brinde, 1=Produto pode ser brinde
		precoultimacompra: numeric({ precision: 12, scale: 2 }),
		quantidademaxima: integer(),
		quantidademinima: integer(),
		quantidadepadrao: integer(),
		situacaotributaria: varchar({ length: 3 }),
		situacaotributariasn: varchar({ length: 3 }),
		situacaotributariasnentrada: varchar({ length: 3 }),
		tipo: varchar({ length: 1 }), // P=Produto, S=Serviço
		tipofatorconversaounidadeetq: integer(), // 1=Multiplcação, 2=Divisão
		tipoporcao: integer(), // 0=Grama, 1=Militro, 2=Unidade
		tipoproduto: varchar({ length: 2 }), // 01=Produto, 02=Serviço, 04=, 07=Material de uso e consumo, 99=Outros
		tipoquantidade: integer(),
		tributacao: varchar({ length: 7 }),
		tributacaoespecial: varchar({ length: 7 }),
		tributacaoespecialnfcesat: varchar({ length: 3 }),
		tributacaosn: varchar({ length: 3 }),
		ultimaaliquotafcpst: numeric({ precision: 12, scale: 2 }),
		ultimaaliquotaicmsst: numeric({ precision: 12, scale: 2 }),
		ultimabasefcpst: numeric({ precision: 12, scale: 2 }),
		ultimodescontonotaentrada: numeric({ precision: 12, scale: 2 }),
		ultimovalorfcpst: numeric({ precision: 12, scale: 2 }),
		ultimovaloricmsst: numeric({ precision: 12, scale: 2 }),
		ultimovaloricmssubstituto: numeric({ precision: 12, scale: 2 }),
		unidademedida: varchar({ length: 6 }),
		valoricmsdiferencialentrada: numeric({ precision: 12, scale: 2 }),
		valoricmsst: numeric({ precision: 12, scale: 2 }),
		valoripiultimanota: numeric({ precision: 12, scale: 2 }),
		valorlancamentospedcusto: numeric({ precision: 12, scale: 2 }),
		valorlancamentospedcustodebito: numeric({ precision: 12, scale: 2 }),
		venderpeloprecototal: integer(),
		itemrapido: integer().default(0), // 0=Nao, 1=Sim
		decimaispreco: smallint().default(2),
		codigolistalc11603: varchar({ length: 6 }),
		codigotributacaonacional: varchar({ length: 6 }),
		codigonbs: varchar({ length: 9 }),
		cicloposvenda: integer().default(0),
		percentualcomissaoquitacao: numeric({ precision: 12, scale: 2 }),
		situacaoiss: varchar({ length: 7 }),
		aliquotaiss: numeric({ precision: 7, scale: 4 }),
		exigibilidadeiss: varchar({ length: 1 }),
		processoisencaoiss: varchar({ length: 60 }),
		incentivofiscal: integer().default(0), // 0=Nao, 1=Sim
		codigomunicipalservico: varchar({ length: 20 }),
		tipoimpressaogourmet: varchar({ length: 40 }),
		codigobeneficiofiscal: varchar({ length: 12 }),
		codigobeneficiofiscalentrada: varchar({ length: 12 }),
		aliquotaicmsdesonerado: numeric({ precision: 7, scale: 4 }),
		naturezareceitapiscofins: varchar({ length: 10 }),
		aliquotafot: numeric({ precision: 7, scale: 4 }),
		cestabasica: boolean().default(false),
		percentualreducaoentrada: numeric({ precision: 7, scale: 4 }),
		percentualmvainterestadual: numeric({ precision: 7, scale: 4 }),
		percentualreducaostsaida: numeric({ precision: 7, scale: 4 }),
		ctributarialeifederal: text(),
		ctributarialeiestadual: text(),
		aliquotaibsuf: numeric({ precision: 7, scale: 4 }),
		percentualreducaoibsuf: numeric({ precision: 7, scale: 4 }),
		aliquotaefetivaibsuf: numeric({ precision: 7, scale: 4 }),
		aliquotaibsmun: numeric({ precision: 7, scale: 4 }),
		percentualreducaoibsmun: numeric({ precision: 7, scale: 4 }),
		aliquotaefetivaibsmun: numeric({ precision: 7, scale: 4 }),
		aliquotaefetivacbs: numeric({ precision: 7, scale: 4 }),
		cstis: varchar({ length: 3 }),
		classtributariais: varchar({ length: 6 }),
		aliquotais: numeric({ precision: 7, scale: 4 }),
		origemtributacao: varchar({ length: 20 }).default("MANUAL").notNull(),
		tributacaobloqueada: boolean().default(false).notNull(),
		ctributariapendenteenvio: boolean().default(false).notNull(),
		ctributariaultimoenvioem: timestamp({ precision: 3, mode: "string" }),
		ctributariaultimaatualizacaoem: timestamp({ precision: 3, mode: "string" }),
		ctributariaultimolote: varchar({ length: 80 }),
		idclassificacaomercadologica: text(),
	},
	(table) => [
		index("produtos_idmarca_idx").on(table.idmarca),
		index("produtos_idempresa_idprodutopai_idx").on(
			table.idempresa,
			table.idprodutopai,
		),
		foreignKey({
			columns: [table.idprodutopai],
			foreignColumns: [table.id],
			name: "produtos_idprodutopai_fkey",
		})
			.onUpdate("cascade")
			.onDelete("restrict"),
		foreignKey({
			columns: [table.idempresa],
			foreignColumns: [empresa.id],
			name: "produtos_idempresa_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.fornecedor],
			foreignColumns: [entidade.id],
			name: "produtos_fornecedor_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idmarca],
			foreignColumns: [marca.id],
			name: "produtos_idmarca_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		foreignKey({
			columns: [table.idcomprador],
			foreignColumns: [entidade.id],
			name: "produtos_idcomprador_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		foreignKey({
			columns: [table.idcfopcontroleperda],
			foreignColumns: [cfop.id],
			name: "produtos_idcfopcontroleperda_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idcfopsaidanfce],
			foreignColumns: [cfop.id],
			name: "produtos_idcfopsaidanfce_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idcfopentrada],
			foreignColumns: [cfop.id],
			name: "produtos_idcfopentrada_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idcfopsaida],
			foreignColumns: [cfop.id],
			name: "produtos_idcfopsaida_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idcfopentradadevolucaoexterna],
			foreignColumns: [cfop.id],
			name: "produtos_idcfopentradadevolucaoexterna_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idcfopentradadevolucaointerna],
			foreignColumns: [cfop.id],
			name: "produtos_idcfopentradadevolucaointerna_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idcfopentradaexterna],
			foreignColumns: [cfop.id],
			name: "produtos_idcfopentradaexterna_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idcfopentradatransfexterna],
			foreignColumns: [cfop.id],
			name: "produtos_idcfopentradatransfexterna_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idcfopentradadevolucaointerna],
			foreignColumns: [cfop.id],
			name: "produtos_idcfopentradatransfinterna_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idplanocontas],
			foreignColumns: [planocontas.id],
			name: "produtos_idplanocontas_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		foreignKey({
			columns: [table.idncm],
			foreignColumns: [ncm.id],
			name: "produtos_idncm_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		foreignKey({
			columns: [table.idcest],
			foreignColumns: [cest.id],
			name: "produtos_idcest_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		foreignKey({
			columns: [table.idtaxauf],
			foreignColumns: [taxauf.id],
			name: "produtos_idtaxauf_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		foreignKey({
			columns: [table.idunidademedida],
			foreignColumns: [unidademedida.id],
			name: "produtos_idunidademedida_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		foreignKey({
			columns: [table.idgrupo],
			foreignColumns: [hierarquia.id],
			name: "produtos_idgrupo_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		foreignKey({
			columns: [table.idgrupogourmet],
			foreignColumns: [grupogourmet.id],
			name: "produtos_idgrupogourmet_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		foreignKey({
			columns: [table.idreceitasemcontribuicao],
			foreignColumns: [receitasemcontribuicao.id],
			name: "produtos_idreceitasemcontribuicao_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		foreignKey({
			columns: [table.idbancoimagem],
			foreignColumns: [bancoimagemproduto.id],
			name: "produtos_idbancoimagem_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		index("produtos_idbancoimagem_idx").on(table.idbancoimagem),
		foreignKey({
			columns: [table.idlocalestoque],
			foreignColumns: [localestoque.id],
			name: "produtos_idlocalestoque_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		index("produtos_idlocalestoque_idx").on(table.idlocalestoque),
		foreignKey({
			columns: [table.idclassificacaomercadologica],
			foreignColumns: [ctributariaclassificacaomercadologica.id],
			name: "produtos_idclassificacaomercadologica_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		index("produtos_idempresa_ctrib_pendente_idx")
			.on(table.idempresa, table.ctributariapendenteenvio)
			.where(sql`${table.ctributariapendenteenvio} = true`),
	],
);
