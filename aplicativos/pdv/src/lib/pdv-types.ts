export type GrupoLocal = {
	id: string;
	nome: string;
	caminhoimagem?: string | null;
	imagemremota?: string | null;
};

export type ClienteLocal = {
	id: string;
	nome: string;
	razaosocial: string | null;
	cnpjcpf: string | null;
	telefone: string | null;
	email: string | null;
};

export type BandeiraCartaoLocal = {
	id: string;
	codigo: string | null;
	descricao: string;
};

export type MeioPagamentoLocal = {
	id: string;
	descricao: string;
	formapagamentonfe: string | null;
	aprazo: number;
};

export type ClienteVenda = {
	id: string;
	nome: string;
	cnpjcpf: string | null;
};

export type ProdutoLocal = {
	id: string;
	descricao: string;
	preco: number;
	unidademedida: string | null;
	idunidademedida: string | null;
	pesavel?: number | null;
	ean: string | null;
	codigo?: number | null;
	idgrupo: string | null;
	idgrupogourmet?: string | null;
	espizza?: number | null;
	imagem?: string | null;
	caminhoimagem?: string | null;
	ncm?: string | null;
	cest?: string | null;
	cfop?: string | null;
	cst?: string | null;
	csosn?: string | null;
	origem?: number | null;
	aliquotaicms?: string | null;
};

export type LeituraCodigoBarras = {
	produto: ProdutoLocal;
	quantidade: number;
	precounitario: number;
	precototal: number;
	pesado: boolean;
	origem: "etiqueta-balanca" | "ean" | "nome";
};

export type StatusAtividadeMesa = "livre" | "consumindo" | "ociosa";

export type MesaResumo = {
	numero: number;
	status: string;
	idconta: string | null;
	nomecliente: string | null;
	valortotal: number;
	abertoem: string | null;
	ultimoLancamento: string | null;
	statusAtividade: StatusAtividadeMesa;
	qtdItens: number;
};

export type MesaConsulta = {
	numero: number;
	status: string;
	idconta: string | null;
	nomecliente: string | null;
	valortotal: number;
	qtdItens: number;
};

export type MeioPagamento = "DINHEIRO" | "PIX" | "CARTAO" | "OUTROS";

export type PagamentosResumoTurno = {
	dinheiro: number;
	cartao: number;
	cartaocredito: number;
	cartaodebito: number;
	pix: number;
	prepago: number;
	total: number;
};

export type ResumoTurnoCaixa = {
	qtdVendas: number;
	pagamentos: PagamentosResumoTurno;
	totalVendas: number;
	suprimento: number;
	sangria: number;
	saldoapurado: number;
	saldoCaixaFisico: number;
};

export type SangriaCaixa = {
	id: string;
	idcaixaturno: string;
	idempresa: string;
	numeropdv: number;
	idusuario: string | null;
	username: string | null;
	valor: number;
	motivo: string | null;
	criadoem: string;
};

export type ItemVendidoTurnoAgrupado = {
	idproduto: string;
	descricao: string;
	quantidade: number;
};

export type StatusLancamentoPagamento = "ok" | "pendente" | "cancelado";

export type LancamentoPagamento = {
	id?: string;
	meio: MeioPagamento;
	valor: number;
	nsu?: string | null;
	autorizacao?: string | null;
	bandeira?: string | null;
	status?: StatusLancamentoPagamento;
	descricao?: string | null;
	formapagamentonfe?: string | null;
	idtipodocumentofinanceiro?: string | null;
	aprazo?: number;
};

export type SitefStatus = {
	habilitado: boolean;
	disponivel: boolean;
	plataforma: string;
	dllEncontrada: boolean;
	dllPath: string | null;
	portaPinPad?: string | null;
	mensagem: string;
};

export type SitefPagarResultado = {
	ok: boolean;
	manual: boolean;
	nsu?: string | null;
	autorizacao?: string | null;
	bandeira?: string | null;
	mensagem?: string;
};

export type SitefCancelarResultado = {
	ok: boolean;
	manual: boolean;
	mensagem?: string;
};

export type ModeloAtendimento = "mesa" | "comanda";

export type StatusPdv = {
	online: boolean;
	outboxPendentes: number;
	outboxFalhasPermanentes?: number;
	nfcePendentesTransmissao?: number;
	podeConfigurar: boolean;
	moduloGourmet: boolean;
	sessao: {
		logado: boolean;
		username: string | null;
		idempresa: string | null;
		nomeempresa: string | null;
	};
	caixa: {
		id: string;
		numeropdv: number;
		abertoem: string;
		valorabertura: number;
		idusuario?: string | null;
		username?: string | null;
		idremoto?: string | null;
	} | null;
	caixaOutroOperador?: {
		username: string | null;
		abertoem: string;
	} | null;
	numeropdv: number;
	emitirNfce: boolean;
	modeloAtendimento: ModeloAtendimento;
	modalAbrirMesaHabilitado?: boolean;
	abrirMesaExigirNome?: boolean;
	abrirMesaExigirTelefone?: boolean;
	comandaPedirMesaLocal?: boolean;
	qtdMesas: number;
	modo?: "principal" | "secundario";
	principalOnline?: boolean | null;
	principalErro?: string | null;
	balancaHabilitada?: boolean;
	nfceSyncUltimaOk?: string | null;
	nfceSyncUltimoErro?: string | null;
	nfceSyncUltimoResumo?: {
		total: number;
		atualizadas: number;
		registradas: number;
		conflitos: number;
		falhas: number;
	} | null;
	certificadoValidade?: string | null;
	certificadoApelido?: string | null;
};

export type BalancaStatus = {
	habilitado: boolean;
	porta: string;
	baud: number;
	protocolo: string;
	conectado: boolean;
	mensagem: string;
};

export type BalancaPeso = {
	peso: number;
	conectado: boolean;
	origem: "balanca" | "nenhuma";
	mensagem: string;
};

export type StatusContext = {
	status: StatusPdv | null;
	refresh: () => Promise<void>;
};

/** Rótulos (singular/plural) usados nas telas conforme o modelo de atendimento configurado. */
export function rotuloModelo(modelo: ModeloAtendimento | undefined) {
	if (modelo === "comanda") {
		return { singular: "Comanda", plural: "Comandas" };
	}
	return { singular: "Mesa", plural: "Mesas" };
}

export function tituloContaAtendimento(
	modelo: ModeloAtendimento | undefined,
	numero: number,
): string {
	return `${rotuloModelo(modelo).singular} ${numero}`;
}

export function rotaHomePdv(status: StatusPdv | null | undefined): string {
	return status?.moduloGourmet ? "/" : "/balcao";
}
