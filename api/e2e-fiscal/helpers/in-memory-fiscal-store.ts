import { v4 as uuidv4 } from "uuid";
import type * as schema from "@/repositories/schema.js";

export type EmpresaRow = typeof schema.empresa.$inferSelect;
export type EmpresaFiscalRow = typeof schema.empresafiscal.$inferSelect;
export type NfeConfiguracaoRow = typeof schema.nfeconfiguracao.$inferSelect;
export type NfceConfiguracaoRow = typeof schema.nfceconfiguracao.$inferSelect;
export type CertificadoDigitalRow = typeof schema.certificadodigital.$inferSelect;
export type NfeSerieRow = typeof schema.nfeserie.$inferSelect;
export type NotaFiscalRow = typeof schema.notafiscal.$inferSelect;
export type NovaNotaFiscalRow = typeof schema.notafiscal.$inferInsert;
export type NotaFiscalItemRow = typeof schema.notafiscalitem.$inferSelect;
export type NovoNotaFiscalItemRow = typeof schema.notafiscalitem.$inferInsert;
export type NotaFiscalXmlRow = typeof schema.notafiscalxml.$inferSelect;
export type NotaFiscalItemLoteRow = typeof schema.notafiscalitemlote.$inferSelect;
export type LoteRow = typeof schema.lote.$inferSelect;
export type EntidadeRow = typeof schema.entidade.$inferSelect;
export type ProdutoRow = typeof schema.produtos.$inferSelect;
export type TaxaUfRow = typeof schema.taxauf.$inferSelect;
export type CfopRow = typeof schema.cfop.$inferSelect;
export type CfopDeParaRow = typeof schema.cfopdepara.$inferSelect;
export type CestRow = typeof schema.cest.$inferSelect;
export type NcmRow = typeof schema.ncm.$inferSelect;
export type UnidadeMedidaRow = typeof schema.unidademedida.$inferSelect;
export type DavRow = typeof schema.dav.$inferSelect;
export type DavItemRow = typeof schema.davitem.$inferSelect;
export type DavItemLoteRow = typeof schema.davitemlote.$inferSelect;
export type TipoDocumentoFinanceiroRow =
	typeof schema.tipodocumentofinanceiro.$inferSelect;
export type CondicaoPagamentoRow = typeof schema.condicaopagamento.$inferSelect;
export type RegraFiscalRow = typeof schema.regrafiscal.$inferSelect;
export type AuditoriaFiscalNfeRow = typeof schema.auditoriafiscalnfe.$inferSelect;
export type AuditoriaRow = typeof schema.auditLogs.$inferSelect;
export type LocalEstoqueRow = typeof schema.localestoque.$inferSelect;
export type MovimentoEstoqueRow = typeof schema.movimentoestoque.$inferSelect;
export type CustoProdutoRow = typeof schema.custoproduto.$inferSelect;
export type FinanceiroRow = typeof schema.financeiro.$inferSelect;
export type ContaCorrenteRow = typeof schema.contacorrente.$inferSelect;
export type VendaPdvGourmetRow = typeof schema.vendapdvgourmet.$inferSelect;
export type VendaPdvItemRow = typeof schema.vendapdvitem.$inferSelect;
export type TerminalPdvRow = typeof schema.terminalpdv.$inferSelect;
export type IbptImportacaoRow = typeof schema.ibptImportacao.$inferSelect;
export type IbptAliquotaRow = typeof schema.ibptAliquota.$inferSelect;
export type ParametrizacaoTributosRow =
	typeof schema.parametrizacaotributos.$inferSelect;
export type ConfiguracaoPdvRow = typeof schema.configuracaopdv.$inferSelect;
export type ProdutoFornecedorRow = typeof schema.produtofornecedor.$inferSelect;
export type DominioIntegracaoRow = typeof schema.dominiointegracao.$inferSelect;
export type DominioEnvioRow = typeof schema.dominioenvio.$inferSelect;
export type ConfigFinanceiroEmpresaRow =
	typeof schema.configfinanceiroempresa.$inferSelect;
export type ConfiguracaoEmailSmtpRow =
	typeof schema.configuracaoemailsmtp.$inferSelect;
export type FichaProducaoRow = typeof schema.fichaproducao.$inferSelect;
export type FichaProducaoItemRow = typeof schema.fichaproducaoitem.$inferSelect;
export type HierarquiaRow = typeof schema.hierarquia.$inferSelect;
export type CentroCustoRow = typeof schema.centrocusto.$inferSelect;
export type ApropriacaoCentroCustoRow =
	typeof schema.apropriacaocentrocusto.$inferSelect;
export type BudgetCentroCustoRow = typeof schema.budgetcentrocusto.$inferSelect;
export type NfeInboundDocumentoRow =
	typeof schema.nfeinbounddocumento.$inferSelect;
export type EmpresaNfeSyncRow = typeof schema.empresanfesync.$inferSelect;
export type RegistroProducaoRow = typeof schema.registroproducao.$inferSelect;
export type RegistroProducaoItemRow =
	typeof schema.registroproducaoitem.$inferSelect;
export type SaldoEstoqueRow = typeof schema.saldoestoque.$inferSelect;

const STATUS_RASCUNHO_IMPORTACAO = 99;
const STATUS_NF_COMPRA_CANCELADA = 2;
const STATUS_QUE_NAO_BLOQUEIAM_CHAVE = new Set<number>([
	STATUS_RASCUNHO_IMPORTACAO,
	STATUS_NF_COMPRA_CANCELADA,
]);

function limparDigitos(valor: string | number | null | undefined): string {
	return String(valor ?? "").replace(/\D/g, "");
}

function agoraIso(): string {
	return new Date().toISOString();
}

export class InMemoryFiscalStore {
	readonly empresas = new Map<string, EmpresaRow>();
	readonly empresasFiscais = new Map<string, EmpresaFiscalRow>();
	readonly nfeConfiguracoes = new Map<string, NfeConfiguracaoRow>();
	readonly nfceConfiguracoes = new Map<string, NfceConfiguracaoRow>();
	readonly certificadosDigitais = new Map<string, CertificadoDigitalRow>();
	readonly nfeSeries = new Map<string, NfeSerieRow>();
	readonly notasFiscais = new Map<string, NotaFiscalRow>();
	readonly notasFiscaisItens = new Map<string, NotaFiscalItemRow>();
	readonly notasFiscaisXmls = new Map<string, NotaFiscalXmlRow>();
	readonly notasFiscaisItensLotes = new Map<string, NotaFiscalItemLoteRow>();
	readonly lotes = new Map<string, LoteRow>();
	readonly entidades = new Map<string, EntidadeRow>();
	readonly usuarioEmpresa = new Set<string>();
	readonly produtos = new Map<string, ProdutoRow>();
	readonly taxasUf = new Map<string, TaxaUfRow>();
	readonly cfops = new Map<string, CfopRow>();
	readonly cfopsDepara = new Map<string, CfopDeParaRow>();
	readonly cests = new Map<string, CestRow>();
	readonly ncms = new Map<string, NcmRow>();
	readonly unidadesMedida = new Map<string, UnidadeMedidaRow>();
	readonly davs = new Map<string, DavRow>();
	readonly davsItens = new Map<string, DavItemRow>();
	readonly davsItensLotes = new Map<string, DavItemLoteRow>();
	readonly tiposDocumentoFinanceiro = new Map<
		string,
		TipoDocumentoFinanceiroRow
	>();
	readonly condicoesPagamento = new Map<string, CondicaoPagamentoRow>();
	readonly regrasFiscais = new Map<string, RegraFiscalRow>();
	readonly auditoriasFiscais = new Map<string, AuditoriaFiscalNfeRow>();
	readonly auditorias = new Map<string, AuditoriaRow>();
	readonly locaisEstoque = new Map<string, LocalEstoqueRow>();
	readonly movimentosEstoque = new Map<number, MovimentoEstoqueRow>();
	readonly custosProdutos = new Map<string, CustoProdutoRow>();
	readonly financeiros = new Map<string, FinanceiroRow>();
	readonly contasCorrentes = new Map<string, ContaCorrenteRow>();
	readonly vendasPdv = new Map<string, VendaPdvGourmetRow>();
	readonly vendasPdvItens = new Map<string, VendaPdvItemRow>();
	readonly terminaisPdv = new Map<string, TerminalPdvRow>();
	readonly ibptImportacoes = new Map<string, IbptImportacaoRow>();
	readonly ibptAliquotas = new Map<string, IbptAliquotaRow>();
	readonly parametrizacoesTributos = new Map<string, ParametrizacaoTributosRow>();
	readonly configuracoesPdv = new Map<string, ConfiguracaoPdvRow>();
	readonly produtosFornecedores = new Map<string, ProdutoFornecedorRow>();
	readonly dominioIntegracoes = new Map<string, DominioIntegracaoRow>();
	readonly dominioEnvios = new Map<string, DominioEnvioRow>();
	readonly configFinanceirosEmpresa = new Map<
		string,
		ConfigFinanceiroEmpresaRow
	>();
	readonly configuracoesEmailSmtp = new Map<string, ConfiguracaoEmailSmtpRow>();
	readonly configuracoesUsuario = new Map<string, Record<string, unknown>>();
	readonly fichasProducao = new Map<string, FichaProducaoRow>();
	readonly fichasProducaoItens = new Map<string, FichaProducaoItemRow>();
	readonly hierarquias = new Map<string, HierarquiaRow>();
	readonly centrosCusto = new Map<string, CentroCustoRow>();
	readonly apropriacoesCentroCusto = new Map<string, ApropriacaoCentroCustoRow>();
	readonly budgetsCentroCusto = new Map<string, BudgetCentroCustoRow>();
	readonly nfeInbounds = new Map<string, NfeInboundDocumentoRow>();
	readonly empresasNfeSync = new Map<string, EmpresaNfeSyncRow>();
	readonly registrosProducao = new Map<string, RegistroProducaoRow>();
	readonly registrosProducaoItens = new Map<string, RegistroProducaoItemRow>();
	readonly saldosEstoque = new Map<number, SaldoEstoqueRow>();

	readonly sqlExecutions: string[] = [];
	readonly lockCalls: Array<{ tipo: string; chave: string }> = [];
	readonly denyLockKeys = new Set<string>();
	readonly proximoCodigos = new Map<string, number>();

	transactionCalls = 0;
	nextMovimentoId = 1;
	nextSaldoId = 1;
	defaultUserId = "00000000-0000-4000-8000-000000000001";
	defaultRoles: string[] = ["admin"];

	vincularUsuarioEmpresa(idusuario: string, idempresa: string): void {
		this.usuarioEmpresa.add(`${idusuario}:${idempresa}`);
	}

	verificarUsuarioPertenceEmpresa(
		idusuario: string,
		idempresa: string,
	): boolean {
		return this.usuarioEmpresa.has(`${idusuario}:${idempresa}`);
	}

	// --- Inspectable helpers (E2E assertions) ---

	getSerieProximoNumero(idserie: string): number | undefined {
		return this.nfeSeries.get(idserie)?.numeroproximo;
	}

	getNotas(): NotaFiscalRow[] {
		return [...this.notasFiscais.values()];
	}

	getNotaById(id: string): NotaFiscalRow | undefined {
		return this.notasFiscais.get(id);
	}

	getNotaItens(idnotafiscal: string): NotaFiscalItemRow[] {
		return [...this.notasFiscaisItens.values()]
			.filter((item) => item.idnotafiscal === idnotafiscal)
			.sort((a, b) => (a.contador ?? 0) - (b.contador ?? 0));
	}

	getItensByNotaId(idnotafiscal: string): NotaFiscalItemRow[] {
		return this.getNotaItens(idnotafiscal);
	}

	getDavById(iddav: string): DavRow | undefined {
		return this.davs.get(iddav);
	}

	getDavStatus(iddav: string): number | null | undefined {
		return this.davs.get(iddav)?.status;
	}

	getProdutoById(idproduto: string): ProdutoRow | undefined {
		return this.produtos.get(idproduto);
	}

	getProdutoUltimaSt(idproduto: string) {
		const p = this.produtos.get(idproduto);
		if (!p) return undefined;
		const extras = p as unknown as Record<string, unknown>;
		return {
			ultimabaseicmsst: extras.ultimabaseicmsst ?? null,
			ultimaaliquotaicmsst: p.ultimaaliquotaicmsst ?? null,
			ultimovaloricmsst: p.ultimovaloricmsst ?? null,
			ultimovaloricmssubstituto: p.ultimovaloricmssubstituto ?? null,
			ultimabasefcpst: p.ultimabasefcpst ?? null,
			ultimaaliquotafcpst: p.ultimaaliquotafcpst ?? null,
			ultimovalorfcpst: p.ultimovalorfcpst ?? null,
		};
	}

	getEventosCce(idnotafiscal?: string): Array<Record<string, unknown>> {
		const notas = idnotafiscal
			? [this.notasFiscais.get(idnotafiscal)].filter(
					(n): n is NotaFiscalRow => n !== undefined,
				)
			: [...this.notasFiscais.values()];

		const eventos: Array<Record<string, unknown>> = [];
		for (const nota of notas) {
			const dados = nota.dadosimportacao as Record<string, unknown> | null;
			if (!dados) continue;
			const lista = dados.cartasCorrecao ?? dados.eventosCce ?? dados.eventos;
			if (Array.isArray(lista)) {
				for (const ev of lista) {
					if (ev && typeof ev === "object") {
						eventos.push({
							idnotafiscal: nota.id,
							...(ev as Record<string, unknown>),
						});
					}
				}
			} else if (dados.cartaCorrecao && typeof dados.cartaCorrecao === "object") {
				eventos.push({
					idnotafiscal: nota.id,
					...(dados.cartaCorrecao as Record<string, unknown>),
				});
			}
		}
		return eventos;
	}

	// --- Repository behaviors ---

	reservarProximoNumeroSerie(
		id: string,
	): (NfeSerieRow & { numeroReservado: number }) | null {
		const serie = this.nfeSeries.get(id);
		if (!serie) return null;
		const numeroReservado = serie.numeroproximo;
		const atualizada: NfeSerieRow = {
			...serie,
			numeroproximo: numeroReservado + 1,
			atualizadoem: agoraIso(),
		};
		this.nfeSeries.set(id, atualizada);
		return { ...atualizada, numeroReservado };
	}

	avancarNumeroproximoSerieSeNecessario(
		idempresa: string,
		modelo: string,
		serieNumero: string,
		numeroUsado: number,
		ambiente: number,
	): void {
		if (!Number.isFinite(numeroUsado) || numeroUsado < 1) return;
		for (const [id, s] of this.nfeSeries.entries()) {
			if (
				s.idempresa === idempresa &&
				s.modelo === modelo &&
				s.serie === serieNumero &&
				s.ambiente === ambiente
			) {
				if (numeroUsado >= s.numeroproximo) {
					this.nfeSeries.set(id, {
						...s,
						numeroproximo: numeroUsado + 1,
						atualizadoem: agoraIso(),
					});
				}
				return;
			}
		}
	}

	criarNotaFiscalComItens(
		notaFiscal: NovaNotaFiscalRow,
		itens: NovoNotaFiscalItemRow[],
	): { notaFiscal: NotaFiscalRow; itens: NotaFiscalItemRow[] } {
		const idNota = notaFiscal.id || uuidv4();
		const notaCompleta = {
			datainclusao: agoraIso(),
			dataalteracao: agoraIso(),
			...notaFiscal,
			id: idNota,
		} as NotaFiscalRow;
		this.notasFiscais.set(idNota, notaCompleta);

		const itensCriados: NotaFiscalItemRow[] = [];
		for (const item of itens) {
			const idItem = item.id || uuidv4();
			const itemCompleto = {
				...item,
				id: idItem,
				idnotafiscal: idNota,
			} as NotaFiscalItemRow;
			this.notasFiscaisItens.set(idItem, itemCompleto);
			itensCriados.push(itemCompleto);
		}

		return { notaFiscal: notaCompleta, itens: itensCriados };
	}

	atualizarNotaFiscal(
		id: string,
		dados: Partial<NovaNotaFiscalRow>,
	): NotaFiscalRow | undefined {
		const atual = this.notasFiscais.get(id);
		if (!atual) return undefined;
		const atualizada = {
			...atual,
			...dados,
			dataalteracao: dados.dataalteracao ?? agoraIso(),
		} as NotaFiscalRow;
		this.notasFiscais.set(id, atualizada);
		return atualizada;
	}

	substituirItensNotaFiscal(
		idnotafiscal: string,
		itens: NovoNotaFiscalItemRow[],
	): NotaFiscalItemRow[] {
		for (const [idItem, item] of this.notasFiscaisItens.entries()) {
			if (item.idnotafiscal === idnotafiscal) {
				this.notasFiscaisItens.delete(idItem);
			}
		}
		const itensCriados: NotaFiscalItemRow[] = [];
		for (const item of itens) {
			const idItem = item.id || uuidv4();
			const itemCompleto = {
				...item,
				id: idItem,
				idnotafiscal,
			} as NotaFiscalItemRow;
			this.notasFiscaisItens.set(idItem, itemCompleto);
			itensCriados.push(itemCompleto);
		}
		return itensCriados;
	}

	finalizarRascunhoNotaFiscal(
		id: string,
		dadosNota: Partial<NovaNotaFiscalRow>,
		itens: Array<Partial<NovoNotaFiscalItemRow> & { id: string }>,
	): { notaFiscal: NotaFiscalRow | null; itens: NotaFiscalItemRow[] } {
		const nota = this.notasFiscais.get(id);
		if (!nota) return { notaFiscal: null, itens: [] };

		const notaAtualizada = {
			...nota,
			...dadosNota,
			dataalteracao: dadosNota.dataalteracao ?? agoraIso(),
		} as NotaFiscalRow;
		this.notasFiscais.set(id, notaAtualizada);

		const itensAtualizados: NotaFiscalItemRow[] = [];
		for (const patch of itens) {
			const existente = this.notasFiscaisItens.get(patch.id);
			if (existente) {
				const atualizado = { ...existente, ...patch } as NotaFiscalItemRow;
				this.notasFiscaisItens.set(patch.id, atualizado);
				itensAtualizados.push(atualizado);
			}
		}
		return { notaFiscal: notaAtualizada, itens: itensAtualizados };
	}

	buscarNotaFiscalPorChaveNfe(
		idempresa: string,
		chavenfe: string,
		excluirId?: string,
	): NotaFiscalRow | undefined {
		for (const nota of this.notasFiscais.values()) {
			if (nota.idempresa !== idempresa) continue;
			if (nota.chavenfe !== chavenfe) continue;
			if (excluirId && nota.id === excluirId) continue;
			if (
				nota.status !== null &&
				nota.status !== undefined &&
				STATUS_QUE_NAO_BLOQUEIAM_CHAVE.has(nota.status)
			) {
				continue;
			}
			return nota;
		}
		return undefined;
	}

	buscarNotaFiscalNfcePorSerieNumero(
		idempresa: string,
		serie: string | number,
		numero: string | number,
		tipoambientenfe?: number | null,
	): NotaFiscalRow | undefined {
		const serieNorm = limparDigitos(serie);
		const numeroNorm = limparDigitos(numero);
		if (!serieNorm || !numeroNorm) return undefined;
		for (const nota of this.notasFiscais.values()) {
			if (nota.idempresa !== idempresa) continue;
			if (nota.modelo !== "65") continue;
			if (nota.serie !== serieNorm) continue;
			if (nota.numeronotafiscal !== numeroNorm) continue;
			if (
				nota.status !== null &&
				nota.status !== undefined &&
				STATUS_QUE_NAO_BLOQUEIAM_CHAVE.has(nota.status)
			) {
				continue;
			}
			if (
				(tipoambientenfe === 1 || tipoambientenfe === 2) &&
				nota.tipoambientenfe !== tipoambientenfe
			) {
				continue;
			}
			return nota;
		}
		return undefined;
	}

	proximoCodigo(chave: string): number {
		const atual = this.proximoCodigos.get(chave) ?? 1;
		this.proximoCodigos.set(chave, atual + 1);
		return atual;
	}
}

let activeStore: InMemoryFiscalStore = new InMemoryFiscalStore();

export function getActiveFiscalStore(): InMemoryFiscalStore {
	return activeStore;
}

export function setActiveFiscalStore(store: InMemoryFiscalStore): InMemoryFiscalStore {
	activeStore = store;
	return activeStore;
}

export function resetActiveFiscalStore(): InMemoryFiscalStore {
	activeStore = new InMemoryFiscalStore();
	return activeStore;
}
