import { z } from "zod";

export const cfopFormCamposExtrasSchema = z.object({
	abatericmsbasepiscofins: z.boolean(),
	abatericmsdesonbasepiscofins: z.boolean(),
	abatericmsst30: z.boolean(),
	adicionarpiscofinsinfcomp: z.boolean(),
	aliquotacbs: z.string().nullable().optional(),
	aliquotacbsnominal: z.string().nullable().optional(),
	aliquotacofins: z.string().nullable().optional(),
	aliquotacofinsentrada: z.string().nullable().optional(),
	aliquotacofinsretido: z.string().nullable().optional(),
	aliquotaiibs: z.string().nullable().optional(),
	aliquotibsmun: z.string().nullable().optional(),
	aliquotibsuf: z.string().nullable().optional(),
	aliquotaipientrada: z.string().nullable().optional(),
	aliquotaipisaida: z.string().nullable().optional(),
	aliquotapis: z.string().nullable().optional(),
	aliquotapisentrada: z.string().nullable().optional(),
	aliquotapisretido: z.string().nullable().optional(),
	calculabaseicmsparaelemesmo: z.boolean(),
	calculafundocombatepobreza: z.boolean(),
	calculardifalcomaliquotazero: z.boolean(),
	calculardiferencialaliqicmsst: z.boolean(),
	calcularicmsefetivo: z.string().nullable().optional(),
	calcularicmsstpelocusto: z.boolean(),
	cfopentradasped: z.string().nullable().optional(),
	cfopsaidasped: z.string().nullable().optional(),
	classtributariaibs: z
		.string()
		.regex(/^$|^\d{6}$/, "Classificação tributária deve ter 6 dígitos")
		.nullable()
		.optional(),
	codigoantecipacao: z.string().nullable().optional(),
	codigocfopservicog2ka: z.string().nullable().optional(),
	conferencianotafiscal: z.boolean(),
	conferenciapedido: z.boolean(),
	configuracaoadicionalnfse1: z.string().nullable().optional(),
	configuracaoadicionalnfse2: z.string().nullable().optional(),
	configuracaoadicionalnfse3: z.string().nullable().optional(),
	consideradespaduanbaseicms: z.boolean(),
	consideradevolucaovenda: z.boolean(),
	considerafretebaseipi: z.boolean(),
	consideraicmsstbasepiscofins: z.boolean(),
	consideraimpimportacaobaseicms: z.boolean(),
	consideraiofbaseicms: z.boolean(),
	consideraipi: z.boolean(),
	consideraipibaseicms: z.boolean(),
	consideraipibaseicmsst: z.boolean(),
	consideraipibasepiscofins: z.boolean(),
	consideraoutdespbaseipi: z.boolean(),
	considerarcofinsbaseicms: z.boolean(),
	considerardespimpbasepiscof: z.boolean(),
	considerarpisbaseicms: z.boolean(),
	contranotafunrural: z.boolean(),
	contribuinte: z.string().nullable().optional(),
	controlasaldofiscal: z.boolean(),
	cstac: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstal: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstam: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstap: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstba: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstce: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstcofins: z
		.string()
		.regex(/^$|^\d{2}$/, "CST PIS/COFINS deve ter 2 dígitos")
		.nullable()
		.optional(),
	cstcofinsentrada: z
		.string()
		.regex(/^$|^\d{2}$/, "CST PIS/COFINS deve ter 2 dígitos")
		.nullable()
		.optional(),
	cstdf: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstes: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstex: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstgo: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstibs: z
		.string()
		.regex(/^$|^\d{3}$/, "CST IBS/CBS deve ter 3 dígitos")
		.nullable()
		.optional(),
	cstipientrada: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST IPI deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstipisaida: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST IPI deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstma: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstmg: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstms: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstmt: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstpa: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstpb: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstpe: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstpi: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstpis: z
		.string()
		.regex(/^$|^\d{2}$/, "CST PIS/COFINS deve ter 2 dígitos")
		.nullable()
		.optional(),
	cstpisentrada: z
		.string()
		.regex(/^$|^\d{2}$/, "CST PIS/COFINS deve ter 2 dígitos")
		.nullable()
		.optional(),
	cstpr: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstrj: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstrn: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstro: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstrr: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstrs: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstsc: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstse: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstservico: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST IPI deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstsp: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	cstto: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	descricaocompleta: z.string().nullable().optional(),
	destaqueimposto: z.boolean(),
	enviartagicmsstretzero: z.boolean(),
	enviartagsdiferimentototal: z.boolean(),
	forcaricmssn: z.boolean(),
	forcaripidevolvido: z.boolean(),
	fundamentacaolegalestado: z.string().nullable().optional(),
	gerarcreditoicmsst: z.boolean(),
	gerarcreditoipi: z.boolean(),
	habilitabaseipiitemnota: z.boolean(),
	habilitabasepiscofinsitemnota: z.boolean(),
	icmsac: z.string().nullable().optional(),
	icmsal: z.string().nullable().optional(),
	icmsam: z.string().nullable().optional(),
	icmsap: z.string().nullable().optional(),
	icmsba: z.string().nullable().optional(),
	icmsce: z.string().nullable().optional(),
	icmsdevidouforigemconhecimento: z.boolean(),
	icmsdf: z.string().nullable().optional(),
	icmses: z.string().nullable().optional(),
	icmsex: z.string().nullable().optional(),
	icmsgo: z.string().nullable().optional(),
	icmsma: z.string().nullable().optional(),
	icmsmg: z.string().nullable().optional(),
	icmsms: z.string().nullable().optional(),
	icmsmt: z.string().nullable().optional(),
	icmspa: z.string().nullable().optional(),
	icmspb: z.string().nullable().optional(),
	icmspe: z.string().nullable().optional(),
	icmspi: z.string().nullable().optional(),
	icmspr: z.string().nullable().optional(),
	icmsrj: z.string().nullable().optional(),
	icmsrn: z.string().nullable().optional(),
	icmsro: z.string().nullable().optional(),
	icmsrr: z.string().nullable().optional(),
	icmsrs: z.string().nullable().optional(),
	icmssc: z.string().nullable().optional(),
	icmsse: z.string().nullable().optional(),
	icmssp: z.string().nullable().optional(),
	icmsstac: z.string().nullable().optional(),
	icmsstal: z.string().nullable().optional(),
	icmsstam: z.string().nullable().optional(),
	icmsstap: z.string().nullable().optional(),
	icmsstba: z.string().nullable().optional(),
	icmsstce: z.string().nullable().optional(),
	icmsstdf: z.string().nullable().optional(),
	icmsstes: z.string().nullable().optional(),
	icmsstex: z.string().nullable().optional(),
	icmsstgo: z.string().nullable().optional(),
	icmsstma: z.string().nullable().optional(),
	icmsstmg: z.string().nullable().optional(),
	icmsstms: z.string().nullable().optional(),
	icmsstmt: z.string().nullable().optional(),
	icmsstpa: z.string().nullable().optional(),
	icmsstpb: z.string().nullable().optional(),
	icmsstpe: z.string().nullable().optional(),
	icmsstpi: z.string().nullable().optional(),
	icmsstpr: z.string().nullable().optional(),
	icmsstrj: z.string().nullable().optional(),
	icmsstrn: z.string().nullable().optional(),
	icmsstro: z.string().nullable().optional(),
	icmsstrr: z.string().nullable().optional(),
	icmsstrs: z.string().nullable().optional(),
	icmsstsc: z.string().nullable().optional(),
	icmsstse: z.string().nullable().optional(),
	icmsstsp: z.string().nullable().optional(),
	icmsstto: z.string().nullable().optional(),
	icmsto: z.string().nullable().optional(),
	idajusteapuracaoicmsdevoluc: z.string().nullable().optional(),
	idajusteapuracaoipidevoluc: z.string().nullable().optional(),
	idajustedocfiscalcreditoicms: z.string().nullable().optional(),
	idbasecalculocredito: z.string().nullable().optional(),
	idcondicaopagamento: z.string().nullable().optional(),
	idcontribuicaosocialapurada: z.string().nullable().optional(),
	idcontribuicaosocialapurcofins: z.string().nullable().optional(),
	idenquadramentoipientrada: z.string().nullable().optional(),
	idenquadramentoipisaida: z.string().nullable().optional(),
	identidadeoperacaofiscal: z.string().nullable().optional(),
	idestadodestino: z.string().nullable().optional(),
	idestadoorigem: z.string().nullable().optional(),
	idfilial: z.string().nullable().optional(),
	idincentivofiscalorigem: z.string().nullable().optional(),
	idnbs: z.string().nullable().optional(),
	idobslancfiscalcreditoicms: z.string().nullable().optional(),
	idoperacaofiscal: z.string().nullable().optional(),
	idreceitasemcontribuicao: z.string().nullable().optional(),
	idtipocredito: z.string().nullable().optional(),
	idtipoentidadeopfiscal: z.string().nullable().optional(),
	importacao: z.boolean(),
	iss: z.string().nullable().optional(),
	modocalculoipientrada: z.string().nullable().optional(),
	modocalculoipisaida: z.string().nullable().optional(),
	movimentoregistroc170: z.string().nullable().optional(),
	multiplicadorbaseicms: z.string().nullable().optional(),
	naoabaterfcpinternofcpst: z.boolean(),
	naoaplicarmva: z.boolean(),
	naoconsiddescontobaseicms: z.boolean(),
	naoconsiddescontobaseicmsst: z.boolean(),
	naoconsiddescontobasepiscofins: z.boolean(),
	naoconsiddescontocontsocial: z.boolean(),
	naoconsiddescontoimpostorenda: z.boolean(),
	naoconsiddescontoinss: z.boolean(),
	naoconsiddescontoiss: z.boolean(),
	naoconsiddescpiscofinsretido: z.boolean(),
	naoconsiderafretebaseicms: z.boolean(),
	naoconsiderafretebaseicmsst: z.boolean(),
	naoconsideraoutdespbaseicms: z.boolean(),
	naoconsideratribespecproduto: z.boolean(),
	naoconsidfretebasepiscofins: z.boolean(),
	naoconsidoutdespbasepiscofins: z.boolean(),
	naoconsidoutrasdespbaseicmsst: z.boolean(),
	naoconsidsegbasepiscofins: z.boolean(),
	naogeracreditopiscofins: z.boolean(),
	naomostrarreducaoicmsst: z.boolean(),
	naosomarfretenototal: z.boolean(),
	notacomplementar: z.boolean(),
	observacaoitemnotafiscal: z.string().nullable().optional(),
	observacaonotafiscal: z.string().nullable().optional(),
	observacaonotafiscalfisco: z.string().nullable().optional(),
	operacaocomcreditodeestimulo: z.boolean(),
	ordemoperacaofiscal: z.string().nullable().optional(),
	percaproveitamentoicmslc123: z.string().nullable().optional(),
	perccontribuicaosocial: z.string().nullable().optional(),
	percentualcreditopresumidocbs: z.string().nullable().optional(),
	percentualcreditopresumidoibs: z.string().nullable().optional(),
	percentualdiferimentocbs: z.string().nullable().optional(),
	percentualdiferimentoibs: z.string().nullable().optional(),
	percentualfunrural: z.string().nullable().optional(),
	percentualpartilhadifal: z.string().nullable().optional(),
	percentualreducaocbs: z.string().nullable().optional(),
	percentualreducaoibs: z.string().nullable().optional(),
	percimpostorenda: z.string().nullable().optional(),
	percinss: z.string().nullable().optional(),
	percreducaoinss: z.string().nullable().optional(),
	permitecreditopiscofinspf: z.boolean(),
	permitenfnormalsomentealiqicms: z.boolean(),
	permitircfopinternaopexterior: z.boolean(),
	posseitem: z.string().nullable().optional(),
	possuirepasseicmsst: z.boolean(),
	reducaoicmsac: z.string().nullable().optional(),
	reducaoicmsal: z.string().nullable().optional(),
	reducaoicmsam: z.string().nullable().optional(),
	reducaoicmsap: z.string().nullable().optional(),
	reducaoicmsba: z.string().nullable().optional(),
	reducaoicmsce: z.string().nullable().optional(),
	reducaoicmsdf: z.string().nullable().optional(),
	reducaoicmses: z.string().nullable().optional(),
	reducaoicmsex: z.string().nullable().optional(),
	reducaoicmsgo: z.string().nullable().optional(),
	reducaoicmsma: z.string().nullable().optional(),
	reducaoicmsmg: z.string().nullable().optional(),
	reducaoicmsms: z.string().nullable().optional(),
	reducaoicmsmt: z.string().nullable().optional(),
	reducaoicmspa: z.string().nullable().optional(),
	reducaoicmspb: z.string().nullable().optional(),
	reducaoicmspe: z.string().nullable().optional(),
	reducaoicmspi: z.string().nullable().optional(),
	reducaoicmspr: z.string().nullable().optional(),
	reducaoicmsrj: z.string().nullable().optional(),
	reducaoicmsrn: z.string().nullable().optional(),
	reducaoicmsro: z.string().nullable().optional(),
	reducaoicmsrr: z.string().nullable().optional(),
	reducaoicmsrs: z.string().nullable().optional(),
	reducaoicmssc: z.string().nullable().optional(),
	reducaoicmsse: z.string().nullable().optional(),
	reducaoicmssp: z.string().nullable().optional(),
	reducaoicmsstac: z.string().nullable().optional(),
	reducaoicmsstal: z.string().nullable().optional(),
	reducaoicmsstam: z.string().nullable().optional(),
	reducaoicmsstap: z.string().nullable().optional(),
	reducaoicmsstba: z.string().nullable().optional(),
	reducaoicmsstce: z.string().nullable().optional(),
	reducaoicmsstdf: z.string().nullable().optional(),
	reducaoicmsstes: z.string().nullable().optional(),
	reducaoicmsstex: z.string().nullable().optional(),
	reducaoicmsstgo: z.string().nullable().optional(),
	reducaoicmsstma: z.string().nullable().optional(),
	reducaoicmsstmg: z.string().nullable().optional(),
	reducaoicmsstms: z.string().nullable().optional(),
	reducaoicmsstmt: z.string().nullable().optional(),
	reducaoicmsstpa: z.string().nullable().optional(),
	reducaoicmsstpb: z.string().nullable().optional(),
	reducaoicmsstpe: z.string().nullable().optional(),
	reducaoicmsstpi: z.string().nullable().optional(),
	reducaoicmsstpr: z.string().nullable().optional(),
	reducaoicmsstrj: z.string().nullable().optional(),
	reducaoicmsstrn: z.string().nullable().optional(),
	reducaoicmsstro: z.string().nullable().optional(),
	reducaoicmsstrr: z.string().nullable().optional(),
	reducaoicmsstrs: z.string().nullable().optional(),
	reducaoicmsstsc: z.string().nullable().optional(),
	reducaoicmsstse: z.string().nullable().optional(),
	reducaoicmsstsp: z.string().nullable().optional(),
	reducaoicmsstto: z.string().nullable().optional(),
	reducaoicmsto: z.string().nullable().optional(),
	reducaoiss: z.string().nullable().optional(),
	regimeespecial: z.boolean(),
	retencaoiss: z.string().nullable().optional(),
	retercontribuicaosocial: z.boolean(),
	reterimpostorenda: z.boolean(),
	reterinss: z.boolean(),
	reterpiscofins: z.boolean(),
	semrepercussaofiscalpe: z.boolean(),
	situacaotributaria: z
		.string()
		.regex(/^$|^\d{2,3}$/, "CST deve ter 2 ou 3 dígitos")
		.nullable()
		.optional(),
	situacaotributariasn: z
		.string()
		.regex(/^$|^\d{3}$/, "CSOSN deve ter 3 dígitos")
		.nullable()
		.optional(),
	somarafrmmtotal: z.boolean(),
	somarcofinsoutrasdesp: z.boolean(),
	somarcofinstotal: z.boolean(),
	somardespacesoutrasdesp: z.boolean(),
	somardespesasaduaneirastotal: z.boolean(),
	somaricmsoutrasdesp: z.boolean(),
	somaricmstotal: z.boolean(),
	somariitotalproduto: z.boolean(),
	somarpisoutrasdesp: z.boolean(),
	somarpistotal: z.boolean(),
	somarsiscomexoutrasdesp: z.boolean(),
	somarsiscomextotal: z.boolean(),
	tipocalculoicmsretant: z.string().nullable().optional(),
	tipoenquadramento: z.string().nullable().optional(),
	tipoenquadramentoorigem: z.string().nullable().optional(),
	tiporemessaemterceiros: z.string().nullable().optional(),
	tributacaoespecial: z.string().nullable().optional(),
	tributacaoservico: z.string().nullable().optional(),
	tributamunicipioprestador: z.boolean(),
	valorminimoretencao: z.string().nullable().optional(),
	zerarfcpterceiros: z.boolean(),
});
