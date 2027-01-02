import {
	Bike,
	CloudDownload,
	CreditCard,
	FileDown,
	HardDrive,
	Keyboard,
	LayoutGrid,
	Printer,
	QrCode,
	RefreshCw,
	Scale,
	Settings2,
	Ticket,
	Wifi,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { pdvInvoke } from "@/lib/pdv-api";
import {
	type LeituraCodigoBarras,
	rotaHomePdv,
	rotuloModelo,
	type StatusContext,
} from "@/lib/pdv-types";
import { serializarTeclasFuncao } from "@/lib/teclas-funcao";
import { aplicarTema } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { ConfigAtalhos } from "@/ui/components/config-atalhos";
import { ConfigDeliveryTab } from "@/ui/components/config-delivery-tab";
import { ConfigTeclasFuncao } from "@/ui/components/config-teclas-funcao";
import { FunctionBar } from "@/ui/components/function-bar";
import {
	SelectNumeroPdv,
	type TerminalPdvOpcao,
} from "@/ui/components/select-numero-pdv";
import { Topbar } from "@/ui/components/topbar";
import { Button } from "@/ui/components/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@/ui/components/ui/card";
import { Input } from "@/ui/components/ui/input";
import { Label } from "@/ui/components/ui/label";
import { Select } from "@/ui/components/ui/select";

type Config = Record<string, string>;

type TamanhoFonteImpressao = "pequena" | "media" | "grande";

const OPCOES_FONTE_IMPRESSAO: Array<{
	valor: TamanhoFonteImpressao;
	rotulo: string;
	descricao: string;
	preview: string;
}> = [
	{
		valor: "pequena",
		rotulo: "Pequena",
		descricao: "Mais conteúdo por linha (ESC/POS fonte B)",
		preview: "42 caracteres por linha",
	},
	{
		valor: "media",
		rotulo: "Padrão",
		descricao: "Tamanho original e compatível com instalações antigas",
		preview: "32 caracteres por linha",
	},
	{
		valor: "grande",
		rotulo: "Grande",
		descricao: "Largura e altura duplas para maior leitura",
		preview: "16 caracteres por linha",
	},
];

function normalizarFonteImpressao(valor?: string): TamanhoFonteImpressao {
	return valor === "pequena" || valor === "grande" ? valor : "media";
}

type MapeamentoGourmet = {
	idgrupogourmet: string;
	nome: string;
	destino: string;
	impressora_nome: string;
	host: string;
	porta: number;
};

type AbaId =
	| "geral"
	| "delivery"
	| "atalhos"
	| "teclas"
	| "impressoras"
	| "tef"
	| "tecnibra"
	| "balanca"
	| "backup"
	| "xml"
	| "rede"
	| "atualizar";

type StatusFiscal = {
	apelido: string;
	validade: string;
	serie: number | null;
	proximoNumero: number | null;
	ultimaSync: string;
	erro: string;
	caminho: string;
};

function formatarDataCurta(valor?: string): string {
	if (!valor) return "—";
	const data = new Date(valor);
	if (Number.isNaN(data.getTime())) return valor;
	return data.toLocaleString("pt-BR");
}

function formatarTamanhoArquivo(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes < 0) return "—";
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function dataLocalIso(data: Date): string {
	const ano = data.getFullYear();
	const mes = String(data.getMonth() + 1).padStart(2, "0");
	const dia = String(data.getDate()).padStart(2, "0");
	return `${ano}-${mes}-${dia}`;
}

function obterPeriodoMesAtual(): { dataInicio: string; dataFim: string } {
	const hoje = new Date();
	const inicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
	const fim = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
	return {
		dataInicio: dataLocalIso(inicio),
		dataFim: dataLocalIso(fim),
	};
}

type StatusLan = {
	habilitada: boolean;
	ouvindo: boolean;
	porta: number;
	portaConfigurada?: number;
	ips: string[];
	erro: string | null;
	motivo?: string;
};

type ConexaoQrPos = {
	url: string;
	conteudo: string;
	svg: string;
};

type StatusBackup = {
	habilitado: boolean;
	pasta: string;
	pastaEfetiva: string;
	frequencia: string;
	hora: string;
	manter: number;
	ultimo: string;
	ultimoArquivo: string;
	ultimoErro: string;
};

type ArquivoBackup = {
	nome: string;
	caminho: string;
	mtimeIso: string;
	tamanho: number;
};

type ResultadoRestaurarBackup = {
	arquivo: string;
	manifesto: {
		geradoem?: string;
		motivo?: string;
		idempresa?: string;
		nomeempresa?: string;
	};
	tabelas: number;
	config: number;
};

type StatusUpdatePdv = {
	local: string;
	remoto: string | null;
	disponivel: boolean;
	artifact: string | null;
	updateCheckEm: string | null;
	erroConsulta?: string | null;
};

type ResultadoUpdatePdv = {
	ok: boolean;
	atualizou?: boolean;
	local?: string;
	remoto?: string;
	motivo?: string;
	detalhe?: string;
};

function mensagemMotivoUpdate(motivo?: string, detalhe?: string): string {
	const sufixo = detalhe ? ` (${detalhe})` : "";
	switch (motivo) {
		case "atualizado":
			return "Você já está na versão mais recente.";
		case "manifesto_indisponivel":
			return `Não foi possível consultar o servidor de atualizações.${sufixo}`;
		case "dev":
			return "A instalação automática só funciona no PDV instalado (não em modo desenvolvimento).";
		case "plataforma":
			return "Atualização automática disponível apenas no Windows.";
		case "adiado":
			return "Atualização adiada.";
		case "download_falhou":
			return `Falha ao baixar a atualização.${sufixo}`;
		default:
			return motivo
				? `Verificação concluída (${motivo}${detalhe ? `: ${detalhe}` : ""}).`
				: "Verificação concluída.";
	}
}

function layoutEtiquetaPreview(config: Config): string {
	const prefixo =
		(config.etiqueta_balanca_prefixo ?? "2").replace(/\D/g, "").slice(0, 1) ||
		"2";
	const n = Number(config.etiqueta_balanca_digitos_codigo ?? "4");
	const digitos = n === 5 || n === 6 ? n : 4;
	const extra =
		config.etiqueta_balanca_indicador_uso === "1"
			? "U"
			: digitos === 4
				? "0"
				: "";
	const valorLen = 13 - 1 - digitos - extra.length - 1;
	const marca = config.etiqueta_balanca_conteudo === "peso" ? "P" : "T";
	return `${prefixo}${"C".repeat(digitos)}${extra}${marca.repeat(Math.max(0, valorLen))}DV`;
}

const ABAS: Array<{
	id: AbaId;
	label: string;
	icon: typeof Settings2;
}> = [
	{ id: "geral", label: "Geral", icon: Settings2 },
	{ id: "delivery", label: "Delivery", icon: Bike },
	{ id: "atalhos", label: "Atalhos", icon: LayoutGrid },
	{ id: "teclas", label: "Teclas", icon: Keyboard },
	{ id: "impressoras", label: "Impressoras", icon: Printer },
	{ id: "tef", label: "TEF / SiTef", icon: CreditCard },
	{ id: "tecnibra", label: "Catraca Tecnibra", icon: Ticket },
	{ id: "balanca", label: "Balança", icon: Scale },
	{ id: "backup", label: "Backup", icon: HardDrive },
	{ id: "xml", label: "XMLs NFC-e", icon: FileDown },
	{ id: "rede", label: "Rede / sync", icon: Wifi },
	{ id: "atualizar", label: "Atualizar sistema", icon: RefreshCw },
];

export function ConfigPage() {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const { refresh, status } = useOutletContext<StatusContext>();
	const abaInicial = (searchParams.get("aba") as AbaId | null) ?? "geral";
	const [aba, setAba] = useState<AbaId>(
		ABAS.some((item) => item.id === abaInicial) ? abaInicial : "geral",
	);
	const [config, setConfig] = useState<Config>({});
	const [impressoras, setImpressoras] = useState<
		Array<{ name: string; isDefault: boolean }>
	>([]);
	const [mapeamentoGourmet, setMapeamentoGourmet] = useState<
		MapeamentoGourmet[]
	>([]);
	const [statusLan, setStatusLan] = useState<StatusLan | null>(null);
	const [conexoesQrPos, setConexoesQrPos] = useState<ConexaoQrPos[]>([]);
	const [statusFiscal, setStatusFiscal] = useState<StatusFiscal | null>(null);
	const [proximoNumeroNfce, setProximoNumeroNfce] = useState("");
	const [testando, setTestando] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const [msg, setMsg] = useState("");
	const [statusTecnibra, setStatusTecnibra] = useState<{
		enabled: boolean;
		lastSyncAt?: string;
		lastSuccessAt?: string;
		lastError?: string | null;
		commandCount: number;
		targetPath: string;
	} | null>(null);
	const [statusSitef, setStatusSitef] = useState<{
		habilitado: boolean;
		disponivel: boolean;
		plataforma: string;
		dllEncontrada: boolean;
		dllPath: string | null;
		portaPinPad?: string | null;
		mensagem: string;
	} | null>(null);
	const [statusBalanca, setStatusBalanca] = useState<{
		habilitado: boolean;
		porta: string;
		baud: number;
		protocolo: string;
		conectado: boolean;
		mensagem: string;
	} | null>(null);
	const [portasBalanca, setPortasBalanca] = useState<string[]>([]);
	const [statusBackup, setStatusBackup] = useState<StatusBackup | null>(null);
	const [listaBackups, setListaBackups] = useState<ArquivoBackup[]>([]);
	const [backupParaRestaurar, setBackupParaRestaurar] =
		useState<ArquivoBackup | null>(null);
	const [statusUpdate, setStatusUpdate] = useState<StatusUpdatePdv | null>(
		null,
	);
	const periodoXmlPadrao = obterPeriodoMesAtual();
	const [xmlDataInicio, setXmlDataInicio] = useState(
		periodoXmlPadrao.dataInicio,
	);
	const [xmlDataFim, setXmlDataFim] = useState(periodoXmlPadrao.dataFim);
	const [xmlCriterio, setXmlCriterio] = useState<"emissao" | "autorizacao">(
		"emissao",
	);
	const [terminaisPdv, setTerminaisPdv] = useState<TerminalPdvOpcao[]>([]);
	const [terminaisBuscados, setTerminaisBuscados] = useState(false);
	const [numeropdvPrincipal, setNumeropdvPrincipal] = useState<number | null>(
		null,
	);
	const [vendaSemEstoque, setVendaSemEstoque] = useState("0");
	const [salvandoVendaSemEstoque, setSalvandoVendaSemEstoque] = useState(false);
	const [emitirNfe55Cnpj, setEmitirNfe55Cnpj] = useState("0");
	const [salvandoEmitirNfe55Cnpj, setSalvandoEmitirNfe55Cnpj] = useState(false);
	const [destacarIbsCbsDanfce, setDestacarIbsCbsDanfce] = useState("1");
	const [salvandoDestacarIbsCbsDanfce, setSalvandoDestacarIbsCbsDanfce] =
		useState(false);
	const [testeEtiqueta, setTesteEtiqueta] = useState("");
	const [resultadoTesteEtiqueta, setResultadoTesteEtiqueta] = useState("");
	const rotulo = rotuloModelo(
		config.modelo_atendimento === "comanda" ? "comanda" : "mesa",
	);
	const modoSecundario = (config.pdv_modo ?? "principal") === "secundario";

	useEffect(() => {
		if (statusFiscal?.proximoNumero != null) {
			setProximoNumeroNfce(String(statusFiscal.proximoNumero));
		}
	}, [statusFiscal?.proximoNumero]);
	const gourmet = Boolean(status?.moduloGourmet);
	const abasVisiveis = ABAS.filter((item) => {
		if (item.id === "tecnibra" && !gourmet) return false;
		if (item.id === "delivery" && !gourmet) return false;
		return true;
	});

	useEffect(() => {
		const pedida = searchParams.get("aba") as AbaId | null;
		if (pedida && ABAS.some((item) => item.id === pedida)) {
			if (pedida === "delivery" && !gourmet) return;
			setAba(pedida);
		}
	}, [searchParams, gourmet]);

	useEffect(() => {
		void (async () => {
			const cfgInicial = await pdvInvoke<Config>("getConfig");
			setConfig(cfgInicial);
			try {
				const venda = await pdvInvoke<string>("buscarVendaSemEstoque");
				setVendaSemEstoque(venda === "1" ? "1" : "0");
			} catch {
				setVendaSemEstoque("0");
			}
			try {
				const nfe55 = await pdvInvoke<string>("buscarEmitirNfe55Cnpj");
				setEmitirNfe55Cnpj(nfe55 === "1" ? "1" : "0");
			} catch {
				setEmitirNfe55Cnpj("0");
			}
			try {
				const destaque = await pdvInvoke<string>("buscarDestacarIbsCbsDanfce");
				setDestacarIbsCbsDanfce(destaque === "0" ? "0" : "1");
			} catch {
				setDestacarIbsCbsDanfce("1");
			}
			try {
				setImpressoras(await pdvInvoke("listarImpressoras"));
			} catch {
				setImpressoras([]);
			}
			try {
				setMapeamentoGourmet(
					await pdvInvoke<MapeamentoGourmet[]>(
						"listarMapeamentoImpressorasGourmet",
					),
				);
			} catch {
				setMapeamentoGourmet([]);
			}
			try {
				setStatusLan(await pdvInvoke<StatusLan>("statusLan"));
				setConexoesQrPos(
					await pdvInvoke<ConexaoQrPos[]>("conexoesQrPos"),
				);
			} catch {
				setStatusLan(null);
				setConexoesQrPos([]);
			}
			try {
				setStatusFiscal(await pdvInvoke<StatusFiscal>("statusFiscalPdv"));
			} catch {
				setStatusFiscal(null);
			}
			try {
				setStatusTecnibra(await pdvInvoke("statusTecnibra"));
			} catch {
				setStatusTecnibra(null);
			}
			try {
				setStatusSitef(await pdvInvoke("sitef.status"));
			} catch {
				setStatusSitef(null);
			}
			try {
				setStatusBalanca(await pdvInvoke("balanca.status"));
			} catch {
				setStatusBalanca(null);
			}
			try {
				setPortasBalanca(await pdvInvoke<string[]>("balanca.listarPortas"));
			} catch {
				setPortasBalanca([]);
			}
			try {
				if (cfgInicial.pdv_modo !== "secundario") {
					setTerminaisPdv(
						await pdvInvoke<TerminalPdvOpcao[]>("listarTerminaisPdv"),
					);
				}
			} catch {
				setTerminaisPdv([]);
			}
			try {
				const st = await pdvInvoke<StatusBackup>("statusBackup");
				setStatusBackup(st);
				try {
					setListaBackups(
						await pdvInvoke<ArquivoBackup[]>(
							"listarBackups",
							cfgInicial.backup_pasta || undefined,
						),
					);
				} catch {
					setListaBackups([]);
				}
			} catch {
				setStatusBackup(null);
				setListaBackups([]);
			}
			try {
				setStatusUpdate(await pdvInvoke<StatusUpdatePdv>("statusUpdatePdv"));
			} catch {
				setStatusUpdate(null);
			}
		})();
	}, []);

	function set(chave: string, valor: string) {
		setConfig((prev) => ({ ...prev, [chave]: valor }));
	}

	async function alterarVendaSemEstoque(valor: string) {
		const anterior = vendaSemEstoque;
		const habilitada = valor === "1";
		setVendaSemEstoque(habilitada ? "1" : "0");
		setSalvandoVendaSemEstoque(true);
		setMsg("");
		try {
			await pdvInvoke("salvarVendaSemEstoque", habilitada);
			setMsg(
				habilitada
					? "Venda sem estoque habilitada"
					: "Venda sem estoque desabilitada",
			);
		} catch (err) {
			setVendaSemEstoque(anterior);
			setMsg(
				err instanceof Error
					? err.message
					: "Erro ao salvar venda sem estoque",
			);
		} finally {
			setSalvandoVendaSemEstoque(false);
		}
	}

	async function alterarDestacarIbsCbsDanfce(valor: string) {
		const anterior = destacarIbsCbsDanfce;
		const habilitada = valor !== "0";
		setDestacarIbsCbsDanfce(habilitada ? "1" : "0");
		setSalvandoDestacarIbsCbsDanfce(true);
		setMsg("");
		try {
			await pdvInvoke("salvarDestacarIbsCbsDanfce", habilitada);
			setMsg(
				habilitada
					? "Destaque IBS/CBS no cupom habilitado"
					: "Destaque IBS/CBS no cupom desabilitado",
			);
		} catch (err) {
			setDestacarIbsCbsDanfce(anterior);
			setMsg(
				err instanceof Error
					? err.message
					: "Erro ao salvar destaque IBS/CBS do cupom",
			);
		} finally {
			setSalvandoDestacarIbsCbsDanfce(false);
		}
	}

	async function alterarEmitirNfe55Cnpj(valor: string) {
		const anterior = emitirNfe55Cnpj;
		const habilitada = valor === "1";
		setEmitirNfe55Cnpj(habilitada ? "1" : "0");
		setSalvandoEmitirNfe55Cnpj(true);
		setMsg("");
		try {
			await pdvInvoke("salvarEmitirNfe55Cnpj", habilitada);
			setMsg(
				habilitada
					? "NF-e 55 para CNPJ habilitada"
					: "NF-e 55 para CNPJ desabilitada",
			);
		} catch (err) {
			setEmitirNfe55Cnpj(anterior);
			setMsg(
				err instanceof Error
					? err.message
					: "Erro ao salvar emissão de NF-e 55",
			);
		} finally {
			setSalvandoEmitirNfe55Cnpj(false);
		}
	}

	async function autenticarDevice(forcar = false) {
		setLoading(true);
		setMsg("");
		try {
			await pdvInvoke("saveConfig", {
				api_url: config.api_url ?? "",
				pdv_api_key: config.pdv_api_key ?? "",
			});
			const device = await pdvInvoke<{
				idempresa: string;
				numeropdv: number;
				descricao: string | null;
				usuarios?: number;
				catalogoErro?: string | null;
			}>("autenticarDevicePdv", forcar);
			set("numeropdv", String(device.numeropdv));
			const qtd = device.usuarios ?? 0;
			if (device.catalogoErro) {
				setMsg(
					`API key válida — PDV ${device.numeropdv}${device.descricao ? ` (${device.descricao})` : ""}, mas o sync falhou: ${device.catalogoErro}`,
				);
			} else if (qtd === 0) {
				setMsg(
					`API key válida — PDV ${device.numeropdv}${device.descricao ? ` (${device.descricao})` : ""}. Nenhuma credencial veio da retaguarda.`,
				);
			} else {
				setMsg(
					`API key válida — PDV ${device.numeropdv}${device.descricao ? ` (${device.descricao})` : ""}. ${qtd} usuário(s) sincronizado(s).`,
				);
			}
		} catch (err) {
			setMsg(
				err instanceof Error ? err.message : "Falha ao validar a API key",
			);
		} finally {
			setLoading(false);
		}
	}

	async function salvar() {
		setLoading(true);
		setMsg("");
		try {
			if ((config.pdv_modo ?? "principal") === "secundario") {
				if (!(config.pdv_principal_host ?? "").trim()) {
					throw new Error("Informe o IP do PDV principal.");
				}
				if (!(config.numeropdv ?? "").trim()) {
					throw new Error(
						"Busque os números no principal e selecione o deste PDV secundário.",
					);
				}
			}
			const saved = await pdvInvoke<Config>("saveConfig", {
				database_url: config.database_url ?? "",
				api_url: config.api_url ?? "",
				pdv_api_key: config.pdv_api_key ?? "",
				numeropdv: config.numeropdv ?? "1",
				pdv_modo: config.pdv_modo ?? "principal",
				pdv_principal_host: config.pdv_principal_host ?? "",
				pdv_principal_porta: config.pdv_principal_porta ?? "5050",
				qtd_mesas: config.qtd_mesas ?? "20",
				modelo_atendimento: config.modelo_atendimento ?? "mesa",
				modal_abrir_mesa_habilitado:
					config.modal_abrir_mesa_habilitado === "0" ? "0" : "1",
				abrir_mesa_exigir_nome:
					config.abrir_mesa_exigir_nome === "0" ? "0" : "1",
				abrir_mesa_exigir_telefone:
					config.abrir_mesa_exigir_telefone === "0" ? "0" : "1",
				comanda_pedir_mesa_local:
					config.comanda_pedir_mesa_local === "1" ? "1" : "0",
				tempo_ociosidade_min: config.tempo_ociosidade_min ?? "15",
				emitir_nfce: config.emitir_nfce ?? "1",
				tema: config.tema ?? "light",
				iniciar_fullscreen:
					config.iniciar_fullscreen === "0" ? "0" : "1",
				pix_chave: config.pix_chave ?? "",
												taxa_servico_percentual: config.taxa_servico_percentual ?? "10",
				couvert_valor: config.couvert_valor ?? "0",
				taxa_entrega_padrao: config.taxa_entrega_padrao ?? "0",
				bairros_entrega: config.bairros_entrega ?? "[]",
				whatsapp_habilitado: config.whatsapp_habilitado === "1" ? "1" : "0",
				whatsapp_msg_producao: config.whatsapp_msg_producao ?? "",
				whatsapp_msg_saiu: config.whatsapp_msg_saiu ?? "",
				whatsapp_msg_retirada_pronta:
					config.whatsapp_msg_retirada_pronta ?? "",
				whatsapp_msg_entregue: config.whatsapp_msg_entregue ?? "",
				whatsapp_msg_cancelado: config.whatsapp_msg_cancelado ?? "",
				senha_gerencial: config.senha_gerencial ?? "",
				senha_gerencial_habilitada:
					config.senha_gerencial_definida === "1" &&
					config.senha_gerencial_habilitada !== "0"
						? "1"
						: "0",
				impressora_nome: config.impressora_nome ?? "",
				impressora_tipo: config.impressora_tipo ?? "sistema",
				impressora_host: config.impressora_host ?? "",
				impressora_porta: config.impressora_porta ?? "9100",
				impressora_fonte: normalizarFonteImpressao(config.impressora_fonte),
				impressao_producao_modo: config.impressao_producao_modo ?? "itens",
				impressao_producao_imprimir_grupo:
					config.impressao_producao_imprimir_grupo === "0" ? "0" : "1",
				impressao_producao_formato_item:
					config.impressao_producao_formato_item === "unitario"
						? "unitario"
						: "quantidade",
				impressora_pedido_tipo: config.impressora_pedido_tipo ?? "",
				impressora_pedido_nome: config.impressora_pedido_nome ?? "",
				impressora_pedido_host: config.impressora_pedido_host ?? "",
				impressora_pedido_porta: config.impressora_pedido_porta ?? "9100",
				certificado_path: config.certificado_path ?? "",
				certificado_senha: config.certificado_senha ?? "",
				lan_habilitada: config.lan_habilitada ?? "1",
				lan_porta: config.lan_porta ?? "5050",
				tecnibra_habilitada: config.tecnibra_habilitada ?? "0",
				tecnibra_xml_path:
					config.tecnibra_xml_path ??
					"C:\\Tecnibra\\IHM Receptora\\Comandas.xml",
				tecnibra_intervalo_ms: config.tecnibra_intervalo_ms ?? "3000",
				tecnibra_xml_root: config.tecnibra_xml_root ?? "Comandas",
				tecnibra_xml_item: config.tecnibra_xml_item ?? "Comanda",
				tecnibra_casas_comanda: config.tecnibra_casas_comanda ?? "1",
				tecnibra_ignorar_dv_comanda: config.tecnibra_ignorar_dv_comanda ?? "0",
				sitef_habilitado: config.sitef_habilitado ?? "0",
				sitef_ip: config.sitef_ip ?? "127.0.0.1",
				sitef_loja: config.sitef_loja ?? "00000000",
				sitef_terminal: config.sitef_terminal ?? "PD000001",
				sitef_parametros: config.sitef_parametros ?? "",
				sitef_porta_pinpad: config.sitef_porta_pinpad ?? "",
				sitef_dll_path: config.sitef_dll_path ?? "",
				balanca_habilitada: config.balanca_habilitada ?? "0",
				balanca_porta: config.balanca_porta ?? "",
				balanca_baud: config.balanca_baud ?? "9600",
				balanca_protocolo: config.balanca_protocolo ?? "toledo",
				etiqueta_balanca_habilitada: config.etiqueta_balanca_habilitada ?? "0",
				etiqueta_balanca_prefixo: config.etiqueta_balanca_prefixo ?? "2",
				etiqueta_balanca_digitos_codigo:
					config.etiqueta_balanca_digitos_codigo ?? "4",
				etiqueta_balanca_conteudo: config.etiqueta_balanca_conteudo ?? "preco",
				etiqueta_balanca_centavos: config.etiqueta_balanca_centavos ?? "1",
				etiqueta_balanca_indicador_uso:
					config.etiqueta_balanca_indicador_uso ?? "0",
				backup_habilitado: config.backup_habilitado ?? "0",
				backup_pasta: config.backup_pasta ?? "",
				backup_frequencia: config.backup_frequencia ?? "diario",
				backup_hora: config.backup_hora ?? "22:00",
				backup_manter: config.backup_manter ?? "14",
				teclas_funcao: config.teclas_funcao ?? "",
			});
			setConfig((prev) => ({ ...prev, ...saved }));
			try {
				await pdvInvoke(
					"salvarMapeamentoImpressorasGourmet",
					mapeamentoGourmet,
				);
			} catch {
				// mapeamento opcional
			}
			aplicarTema(saved.tema ?? config.tema);
			await refresh();
			try {
				setStatusTecnibra(await pdvInvoke("statusTecnibra"));
			} catch {
				setStatusTecnibra(null);
			}
			try {
				setStatusSitef(await pdvInvoke("sitef.status"));
			} catch {
				setStatusSitef(null);
			}
			try {
				setStatusBalanca(await pdvInvoke("balanca.status"));
			} catch {
				setStatusBalanca(null);
			}
			try {
				setStatusLan(await pdvInvoke<StatusLan>("statusLan"));
				setConexoesQrPos(
					await pdvInvoke<ConexaoQrPos[]>("conexoesQrPos"),
				);
			} catch {
				setStatusLan(null);
				setConexoesQrPos([]);
			}
			try {
				setStatusBackup(await pdvInvoke<StatusBackup>("statusBackup"));
			} catch {
				setStatusBackup(null);
			}
			setMsg("Configurações salvas");
		} catch (err) {
			setMsg(err instanceof Error ? err.message : "Erro ao salvar");
		} finally {
			setLoading(false);
		}
	}

	async function cargaLocal() {
		setTestando("carga");
		setMsg("");
		try {
			const result = await pdvInvoke<{
				origem: "nuvem" | "principal";
				produtos: number;
				grupos: number;
				gruposGourmet: number;
				atalhos: number;
				clientes?: number;
				bandeiras?: number;
				meiosPagamento?: number;
			}>("cargaLocal");
			await refresh();
			try {
				setConfig(await pdvInvoke<Config>("getConfig"));
				setStatusFiscal(await pdvInvoke<StatusFiscal>("statusFiscalPdv"));
				setTerminaisPdv(
					await pdvInvoke<TerminalPdvOpcao[]>("listarTerminaisPdv"),
				);
			} catch {
				// status fiscal opcional
			}
			const origem =
				result.origem === "principal" ? "PDV principal" : "nuvem (API)";
			setMsg(
				`Carga local da ${origem}: ${result.produtos} produtos · ${result.grupos} grupos · ${result.gruposGourmet} gourmet · ${result.atalhos} atalhos · ${result.clientes ?? 0} clientes · ${result.bandeiras ?? 0} bandeiras · ${result.meiosPagamento ?? 0} meios`,
			);
		} catch (err) {
			setMsg(
				err instanceof Error ? err.message : "Falha ao carregar dados da nuvem",
			);
		} finally {
			setTestando(null);
		}
	}

	async function gravarProximoNumeroNfce() {
		const proximo = Math.floor(Number(proximoNumeroNfce));
		if (!Number.isInteger(proximo) || proximo < 1) {
			setMsg("O próximo número deve ser um inteiro maior que zero.");
			return;
		}
		setTestando("fiscal-numero");
		setMsg("");
		try {
			await pdvInvoke("definirProximoNumeroNfce", proximo);
			setStatusFiscal(await pdvInvoke<StatusFiscal>("statusFiscalPdv"));
			setProximoNumeroNfce(String(proximo));
			setMsg(`Próximo número da NFC-e gravado: ${proximo}.`);
		} catch (err) {
			setMsg(
				err instanceof Error ? err.message : "Falha ao gravar a numeração",
			);
		} finally {
			setTestando(null);
		}
	}

	async function buscarFiscalRetaguarda() {
		setTestando("fiscal");
		setMsg("");
		try {
			await pdvInvoke("sincronizarFiscalPdv");
			setConfig(await pdvInvoke<Config>("getConfig"));
			setStatusFiscal(await pdvInvoke<StatusFiscal>("statusFiscalPdv"));
			setTerminaisPdv(
				await pdvInvoke<TerminalPdvOpcao[]>("listarTerminaisPdv"),
			);
			setMsg("Certificado, série e numeração atualizados do retaguarda.");
		} catch (err) {
			try {
				setStatusFiscal(await pdvInvoke<StatusFiscal>("statusFiscalPdv"));
			} catch {
				// ignore
			}
			setMsg(
				err instanceof Error
					? err.message
					: "Falha ao buscar dados fiscais do retaguarda",
			);
		} finally {
			setTestando(null);
		}
	}

	async function testarPrincipal() {
		setTestando("principal");
		setMsg("");
		try {
			if (!(config.numeropdv ?? "").trim()) {
				throw new Error(
					"Busque os números no principal e selecione o deste PDV.",
				);
			}
			const result = await pdvInvoke<{ mensagem: string }>("testarPrincipal", {
				host: config.pdv_principal_host ?? "",
				porta: config.pdv_principal_porta ?? "5050",
				numeropdv: config.numeropdv ?? "1",
			});
			setMsg(result.mensagem);
		} catch (err) {
			setMsg(
				err instanceof Error ? err.message : "Falha ao conectar no principal",
			);
		} finally {
			setTestando(null);
		}
	}

	async function buscarTerminaisPrincipal() {
		setTestando("buscar-terminais");
		setMsg("");
		try {
			const host = (config.pdv_principal_host ?? "").trim();
			if (!host) {
				throw new Error("Informe o IP do PDV principal.");
			}
			const result = await pdvInvoke<{
				numeropdvPrincipal: number;
				terminais: TerminalPdvOpcao[];
				mensagem: string;
			}>("buscarTerminaisPrincipal", {
				host,
				porta: config.pdv_principal_porta ?? "5050",
			});
			setTerminaisPdv(result.terminais);
			setNumeropdvPrincipal(result.numeropdvPrincipal);
			setTerminaisBuscados(true);
			const livre = result.terminais.find((t) => t.disponivel !== false);
			const atual = Number(config.numeropdv ?? 0);
			const atualLivre = result.terminais.find(
				(t) => t.numeropdv === atual && t.disponivel !== false,
			);
			if (atualLivre) {
				// mantém
			} else if (livre) {
				set("numeropdv", String(livre.numeropdv));
			} else {
				set("numeropdv", "");
			}
			setMsg(result.mensagem);
		} catch (err) {
			setTerminaisBuscados(false);
			setTerminaisPdv([]);
			setNumeropdvPrincipal(null);
			setMsg(
				err instanceof Error
					? err.message
					: "Falha ao buscar números no principal",
			);
		} finally {
			setTestando(null);
		}
	}

	async function reiniciarLan() {
		setTestando("lan");
		setMsg("");
		try {
			const lan = await pdvInvoke<StatusLan>("reiniciarLan");
			setStatusLan(lan);
			setConexoesQrPos(
				lan.ouvindo
					? await pdvInvoke<ConexaoQrPos[]>("conexoesQrPos")
					: [],
			);
			setMsg(
				lan.ouvindo
					? `API LAN ouvindo em 0.0.0.0:${lan.porta}`
					: (lan.erro ?? lan.motivo ?? "API LAN não está ouvindo"),
			);
		} catch (err) {
			setMsg(
				err instanceof Error ? err.message : "Falha ao reiniciar a API LAN",
			);
		} finally {
			setTestando(null);
		}
	}

	async function testarBalanca() {
		setTestando("balanca");
		setMsg("");
		try {
			const result = await pdvInvoke<{ mensagem: string }>("balanca.testar");
			setMsg(result.mensagem);
			try {
				setStatusBalanca(await pdvInvoke("balanca.status"));
			} catch {
				setStatusBalanca(null);
			}
		} catch (err) {
			setMsg(err instanceof Error ? err.message : "Falha ao ler a balança");
		} finally {
			setTestando(null);
		}
	}

	async function testarEtiqueta() {
		setTestando("etiqueta");
		setResultadoTesteEtiqueta("");
		try {
			const leitura = await pdvInvoke<LeituraCodigoBarras | null>(
				"buscarLeituraCodigoBarras",
				testeEtiqueta,
			);
			if (!leitura) {
				setResultadoTesteEtiqueta(
					"Não reconhecido como etiqueta MGV nem como EAN cadastrado.",
				);
				return;
			}
			const origem =
				leitura.origem === "etiqueta-balanca" ? "Etiqueta MGV" : "EAN / PLU";
			setResultadoTesteEtiqueta(
				`${origem}: ${leitura.produto.descricao} · qtd ${leitura.quantidade} · unitário ${leitura.precounitario.toFixed(2)} · total ${leitura.precototal.toFixed(2)}`,
			);
		} catch (err) {
			setResultadoTesteEtiqueta(
				err instanceof Error ? err.message : "Falha ao interpretar o código",
			);
		} finally {
			setTestando(null);
		}
	}

	async function testarDestino(
		id: string,
		destino: {
			tipo: "sistema" | "rede" | "arquivo";
			nome?: string;
			host?: string;
			porta?: number;
		},
	) {
		if (destino.tipo === "rede" && !destino.host?.trim()) {
			setMsg("Informe o IP da impressora de rede");
			return;
		}
		if (
			id !== "fiscal" &&
			destino.tipo === "sistema" &&
			!destino.nome?.trim()
		) {
			setMsg("Selecione a impressora do Windows");
			return;
		}
		setTestando(id);
		setMsg("");
		try {
			const result = await pdvInvoke<{ ok: boolean; modo: string }>(
				"testarImpressora",
				destino,
			);
			setMsg(
				result.ok
					? `Teste enviado (${result.modo})`
					: "Não foi possível testar a impressora",
			);
		} catch (err) {
			setMsg(
				err instanceof Error ? err.message : "Falha no teste de impressão",
			);
		} finally {
			setTestando(null);
		}
	}

	async function escolherPastaBackup() {
		try {
			const pasta = await pdvInvoke<string | null>("escolherPastaBackup");
			if (pasta) {
				set("backup_pasta", pasta);
			}
		} catch (err) {
			setMsg(
				err instanceof Error
					? err.message
					: "Não foi possível escolher a pasta",
			);
		}
	}

	async function gerarBackupAgora() {
		setTestando("backup");
		setMsg("");
		try {
			const result = await pdvInvoke<StatusBackup>(
				"gerarBackup",
				config.backup_pasta || undefined,
			);
			setStatusBackup(result);
			setMsg(
				result.ultimoArquivo
					? `Backup gerado em ${result.ultimoArquivo}`
					: "Backup concluído",
			);
			await carregarListaBackups();
		} catch (err) {
			setMsg(err instanceof Error ? err.message : "Falha ao gerar backup");
			try {
				setStatusBackup(await pdvInvoke<StatusBackup>("statusBackup"));
			} catch {
				// status opcional
			}
		} finally {
			setTestando(null);
		}
	}

	async function carregarListaBackups() {
		try {
			setListaBackups(
				await pdvInvoke<ArquivoBackup[]>(
					"listarBackups",
					config.backup_pasta || undefined,
				),
			);
		} catch (err) {
			setListaBackups([]);
			setMsg(
				err instanceof Error
					? err.message
					: "Não foi possível listar os backups",
			);
		}
	}

	async function escolherArquivoBackup() {
		try {
			const caminho = await pdvInvoke<string | null>("escolherArquivoBackup");
			if (!caminho) return;
			setBackupParaRestaurar({
				nome: caminho.split(/[/\\]/).pop() || caminho,
				caminho,
				mtimeIso: "",
				tamanho: 0,
			});
		} catch (err) {
			setMsg(
				err instanceof Error
					? err.message
					: "Não foi possível escolher o arquivo",
			);
		}
	}

	async function confirmarRestaurarBackup() {
		if (!backupParaRestaurar) return;
		setTestando("restore");
		setMsg("");
		try {
			const resultado = await pdvInvoke<ResultadoRestaurarBackup>(
				"restaurarBackup",
				backupParaRestaurar.caminho,
			);
			setBackupParaRestaurar(null);
			const empresa =
				resultado.manifesto.nomeempresa ||
				resultado.manifesto.idempresa ||
				"";
			setMsg(
				empresa
					? `Backup restaurado (${empresa}). Reinicie o PDV se o certificado ou a empresa mudarem.`
					: "Backup restaurado. Reinicie o PDV se o certificado ou a empresa mudarem.",
			);
			try {
				setConfig(await pdvInvoke<Config>("getConfig"));
			} catch {
				// config opcional
			}
			try {
				setStatusBackup(await pdvInvoke<StatusBackup>("statusBackup"));
			} catch {
				// status opcional
			}
			await carregarListaBackups();
		} catch (err) {
			setMsg(
				err instanceof Error ? err.message : "Falha ao restaurar o backup",
			);
		} finally {
			setTestando(null);
		}
	}

	async function exportarXmlsNfce() {
		if (!xmlDataInicio || !xmlDataFim) {
			setMsg("Preencha o período completo");
			return;
		}
		setTestando("xml");
		setMsg("");
		try {
			const resultado = await pdvInvoke<{
				cancelado: boolean;
				total: number;
				ignorados: number;
				pasta: string;
			}>("exportarXmlsNfce", {
				dataInicio: xmlDataInicio,
				dataFim: xmlDataFim,
				criterio: xmlCriterio,
			});
			if (resultado.cancelado) {
				setMsg("Exportação cancelada");
				return;
			}
			setMsg(
				resultado.total > 0
					? `${resultado.total} XML(s) exportado(s) em ${resultado.pasta}`
					: "Nenhum XML encontrado no período com o critério escolhido",
			);
		} catch (err) {
			setMsg(
				err instanceof Error ? err.message : "Falha ao exportar XMLs da NFC-e",
			);
		} finally {
			setTestando(null);
		}
	}

	async function abrirPastaBackup() {
		try {
			await pdvInvoke("abrirPastaBackup", config.backup_pasta || undefined);
		} catch (err) {
			setMsg(
				err instanceof Error ? err.message : "Não foi possível abrir a pasta",
			);
		}
	}

	async function carregarStatusUpdate() {
		try {
			setStatusUpdate(await pdvInvoke<StatusUpdatePdv>("statusUpdatePdv"));
		} catch {
			setStatusUpdate(null);
		}
	}

	async function verificarAtualizarSistema() {
		setTestando("update");
		setMsg("");
		try {
			await carregarStatusUpdate();
			const result = await pdvInvoke<ResultadoUpdatePdv>("verificarUpdatePdv");
			await carregarStatusUpdate();
			if (result.atualizou) {
				setMsg(
					result.remoto
						? `Atualização ${result.remoto} iniciada. O PDV será reiniciado.`
						: "Atualização iniciada. O PDV será reiniciado.",
				);
				return;
			}
			if (result.local || result.remoto) {
				const partes = [
					result.local ? `Local: ${result.local}` : null,
					result.remoto ? `Remota: ${result.remoto}` : null,
				].filter(Boolean);
				setMsg(
					`${mensagemMotivoUpdate(result.motivo, result.detalhe)} ${partes.join(" · ")}`,
				);
				return;
			}
			setMsg(mensagemMotivoUpdate(result.motivo, result.detalhe));
		} catch (err) {
			setMsg(
				err instanceof Error
					? err.message
					: "Falha ao verificar atualização do sistema",
			);
			await carregarStatusUpdate();
		} finally {
			setTestando(null);
		}
	}

	function atualizarGourmet(
		idgrupogourmet: string,
		patch: Partial<MapeamentoGourmet>,
	) {
		setMapeamentoGourmet((prev) =>
			prev.map((item) =>
				item.idgrupogourmet === idgrupogourmet ? { ...item, ...patch } : item,
			),
		);
	}

	return (
		<div className="flex h-screen flex-col">
			<Topbar
				title="Configurações do PDV"
				subtitle="API, hardware, fiscal e preferências locais"
				status={status}
				right={
					<Button
						variant="secondary"
						size="sm"
						onClick={() => navigate(rotaHomePdv(status))}
					>
						Voltar
					</Button>
				}
			/>

			<div className="flex min-h-0 flex-1 bg-slate-100 dark:bg-slate-950/40">
				<aside className="w-56 shrink-0 border-r border-sidebar-border bg-sidebar p-2 text-sidebar-foreground shadow-sm">
					<nav className="pdv-scrollbar flex h-full flex-col gap-1 overflow-y-auto">
						{abasVisiveis.map((item) => {
							const Icon = item.icon;
							const ativa = aba === item.id;
							return (
								<button
									key={item.id}
									type="button"
									onClick={() => setAba(item.id)}
									className={cn(
										"pdv-touch flex w-full shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold transition sm:text-sm",
										ativa
											? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
											: "text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
									)}
								>
									<Icon className="size-4 shrink-0" />
									{item.label}
								</button>
							);
						})}
					</nav>
				</aside>

				<div className="pdv-scrollbar min-h-0 min-w-0 flex-1 overflow-auto p-3 sm:p-5">
					<div className="mx-auto flex w-full max-w-5xl flex-col gap-4 [&_[data-slot=card]]:border-t-4 [&_[data-slot=card]]:border-t-blue-600 [&_[data-slot=card]]:shadow-sm [&_[data-slot=card-header]]:border-b [&_[data-slot=card-header]]:border-border/70 [&_[data-slot=card-header]]:pb-3 [&_[data-slot=card-title]]:text-base [&_[data-slot=card-title]]:font-bold [&_[data-slot=card-title]]:text-slate-900 dark:[&_[data-slot=card-title]]:text-slate-100">
						{aba === "geral" && (
							<>
							<Card>
								<CardHeader>
									<CardTitle>Estoque</CardTitle>
								</CardHeader>
								<CardContent className="grid gap-4">
									<div className="space-y-2">
										<Label htmlFor="venda_sem_estoque">
											Venda sem estoque
										</Label>
										<Select
											id="venda_sem_estoque"
											value={vendaSemEstoque}
											disabled={salvandoVendaSemEstoque}
											onChange={(e) =>
												void alterarVendaSemEstoque(e.target.value)
											}
										>
											<option value="0">Desligada</option>
											<option value="1">
												Ligada — permite estoque negativo
											</option>
										</Select>
										<p className="text-xs text-muted-foreground">
											Com a opção ligada, o PDV web, o gourmet e o garçom não
											bloqueiam produto sem saldo. A baixa continua e o estoque
											pode ficar negativo.
										</p>
									</div>
									<div className="space-y-2">
										<Label htmlFor="emitir_nfe55_cnpj">
											NF-e 55 para cliente com CNPJ
										</Label>
										<Select
											id="emitir_nfe55_cnpj"
											value={emitirNfe55Cnpj}
											disabled={salvandoEmitirNfe55Cnpj}
											onChange={(e) =>
												void alterarEmitirNfe55Cnpj(e.target.value)
											}
										>
											<option value="0">Desligada</option>
											<option value="1">
												Ligada — emite NF-e 55 direto no caixa
											</option>
										</Select>
										<p className="text-xs text-muted-foreground">
											Padrão desligada. Com a opção desligada, venda fiscal com
											CNPJ é bloqueada. Com a opção ligada, o caixa emite NF-e
											55 e abre o DANFE. Sem conexão, a venda fiscal com CNPJ
											não entra em contingência de cupom.
										</p>
									</div>
									<div className="space-y-2">
										<Label htmlFor="destacar_ibs_cbs_danfce">
											Destaque IBS/CBS no cupom NFC-e
										</Label>
										<Select
											id="destacar_ibs_cbs_danfce"
											value={destacarIbsCbsDanfce}
											disabled={salvandoDestacarIbsCbsDanfce}
											onChange={(e) =>
												void alterarDestacarIbsCbsDanfce(e.target.value)
											}
										>
											<option value="1">
												Ligado — imprime IBS/CBS e tributos do XML
											</option>
											<option value="0">Desligado — layout antigo</option>
										</Select>
										<p className="text-xs text-muted-foreground">
											Padrão ligado. Com a opção ligada, o DANFC-e destaca IBS
											e CBS do XML autorizado e o total da Lei 12.741/2012 usa
											vTotTrib. Desligar volta ao cupom sem essas linhas.
										</p>
									</div>
								</CardContent>
							</Card>
							<Card>
								<CardHeader>
									<CardTitle>Este PDV</CardTitle>
								</CardHeader>
								<CardContent className="grid gap-4 sm:grid-cols-2">
									<div className="space-y-2">
										<Label htmlFor="pdv_modo">Modo</Label>
										<Select
											id="pdv_modo"
											value={config.pdv_modo ?? "principal"}
											onChange={(e) => {
												const valor = e.target.value;
												set("pdv_modo", valor);
												setTerminaisBuscados(false);
												setNumeropdvPrincipal(null);
												if (valor !== "secundario") {
													void pdvInvoke<TerminalPdvOpcao[]>(
														"listarTerminaisPdv",
													)
														.then(setTerminaisPdv)
														.catch(() => setTerminaisPdv([]));
												} else {
													setTerminaisPdv([]);
												}
											}}
										>
											<option value="principal">Principal (banco local)</option>
											<option value="secundario">
												Secundário (lê o principal)
											</option>
										</Select>
									</div>
									{modoSecundario ? (
										<>
											<div className="space-y-2">
												<Label htmlFor="pdv_principal_host">
													1. IP do PDV principal
												</Label>
												<Input
													id="pdv_principal_host"
													value={config.pdv_principal_host ?? ""}
													onChange={(e) => {
														set("pdv_principal_host", e.target.value);
														setTerminaisBuscados(false);
														setTerminaisPdv([]);
														setNumeropdvPrincipal(null);
													}}
													placeholder="192.168.1.10"
												/>
											</div>
											<div className="space-y-2">
												<Label htmlFor="pdv_principal_porta">
													Porta LAN do principal
												</Label>
												<Input
													id="pdv_principal_porta"
													type="number"
													min={1}
													value={config.pdv_principal_porta ?? "5050"}
													onChange={(e) => {
														set("pdv_principal_porta", e.target.value);
														setTerminaisBuscados(false);
														setTerminaisPdv([]);
														setNumeropdvPrincipal(null);
													}}
												/>
											</div>
											<div className="sm:col-span-2 flex flex-wrap items-center gap-2">
												<Button
													type="button"
													variant="secondary"
													size="sm"
													disabled={testando !== null}
													onClick={() => void buscarTerminaisPrincipal()}
												>
													{testando === "buscar-terminais"
														? "Buscando…"
														: "2. Buscar números no principal"}
												</Button>
												<p className="text-xs text-muted-foreground">
													Conecta no principal e lista os PDVs cadastrados,
													excluindo o número do próprio principal.
												</p>
											</div>
											{terminaisBuscados ? (
												<div className="sm:col-span-2 space-y-2">
													<Label htmlFor="numeropdv">
														3. Número deste PDV secundário
														{numeropdvPrincipal
															? ` (principal é o nº ${numeropdvPrincipal})`
															: ""}
													</Label>
													<SelectNumeroPdv
														value={config.numeropdv ?? ""}
														terminais={terminaisPdv}
														somenteDisponiveis
														onChange={(valor) => set("numeropdv", valor)}
														ajuda="Só números livres do cadastro (NFC-e → Terminais PDV)."
													/>
												</div>
											) : (
												<p className="sm:col-span-2 text-xs text-muted-foreground">
													Após informar o IP, busque os números para escolher um
													PDV livre e evitar conflito com o principal.
												</p>
											)}
											<div className="sm:col-span-2 flex flex-wrap items-center gap-2">
												<Button
													type="button"
													variant="outline"
													size="sm"
													disabled={
														testando !== null ||
														!terminaisBuscados ||
														!(config.numeropdv ?? "").trim()
													}
													onClick={() => void testarPrincipal()}
												>
													{testando === "principal"
														? "Testando…"
														: "Testar conexão"}
												</Button>
												<p className="text-xs text-muted-foreground">
													O secundário busca produtos e configurações de negócio
													no principal. SiTef, impressora e PIN pad continuam
													desta máquina.
												</p>
											</div>
										</>
									) : (
										<>
											<div className="space-y-2">
												<Label htmlFor="numeropdv">Número do PDV</Label>
												<SelectNumeroPdv
													value={config.numeropdv ?? "1"}
													terminais={terminaisPdv}
													onChange={(valor) => set("numeropdv", valor)}
												/>
											</div>
											<p className="sm:col-span-2 text-xs text-muted-foreground">
												Este PDV guarda o banco local e sincroniza com a API.
												Outros terminais apontam para o IP desta máquina na
												porta LAN.
											</p>
										</>
									)}
									{gourmet ? (
										<>
											<div className="space-y-2">
												<Label htmlFor="modelo_atendimento">
													Modelo de atendimento
												</Label>
												<Select
													id="modelo_atendimento"
													value={config.modelo_atendimento ?? "mesa"}
													onChange={(e) =>
														set("modelo_atendimento", e.target.value)
													}
												>
													<option value="mesa">Mesas</option>
													<option value="comanda">Comandas</option>
												</Select>
											</div>
											<div className="space-y-2">
												<Label htmlFor="qtd_mesas">
													Quantidade de {rotulo.plural.toLowerCase()}
												</Label>
												<Input
													id="qtd_mesas"
													type="number"
													min={1}
													value={config.qtd_mesas ?? "20"}
													onChange={(e) => set("qtd_mesas", e.target.value)}
												/>
											</div>
											<div className="space-y-2">
												<Label htmlFor="tempo_ociosidade_min">
													Tempo para ociosidade
												</Label>
												<Select
													id="tempo_ociosidade_min"
													value={config.tempo_ociosidade_min ?? "15"}
													onChange={(e) =>
														set("tempo_ociosidade_min", e.target.value)
													}
												>
													<option value="15">15 minutos</option>
													<option value="30">30 minutos</option>
												</Select>
											</div>
											<div className="space-y-2 sm:col-span-2">
												<Label htmlFor="modal_abrir_mesa_habilitado">
													Modal ao abrir {rotulo.singular.toLowerCase()}
												</Label>
												<Select
													id="modal_abrir_mesa_habilitado"
													value={
														config.modal_abrir_mesa_habilitado === "0"
															? "0"
															: "1"
													}
													onChange={(e) =>
														set(
															"modal_abrir_mesa_habilitado",
															e.target.value,
														)
													}
												>
													<option value="1">Habilitado</option>
													<option value="0">Desabilitado</option>
												</Select>
												<p className="text-xs text-muted-foreground">
													Desabilitado: ao tocar em uma{" "}
													{rotulo.singular.toLowerCase()} livre ou ocupada,
													abre a conta direto, sem pedir nome ou confirmação.
												</p>
											</div>
											{(config.modal_abrir_mesa_habilitado ?? "1") !==
											"0" ? (
												<>
													<div className="space-y-2">
														<Label htmlFor="abrir_mesa_exigir_nome">
															Exigir nome do cliente
														</Label>
														<Select
															id="abrir_mesa_exigir_nome"
															value={
																config.abrir_mesa_exigir_nome === "0"
																	? "0"
																	: "1"
															}
															onChange={(e) =>
																set(
																	"abrir_mesa_exigir_nome",
																	e.target.value,
																)
															}
														>
															<option value="1">Obrigatório</option>
															<option value="0">Opcional</option>
														</Select>
													</div>
													<div className="space-y-2">
														<Label htmlFor="abrir_mesa_exigir_telefone">
															Exigir telefone
														</Label>
														<Select
															id="abrir_mesa_exigir_telefone"
															value={
																config.abrir_mesa_exigir_telefone === "0"
																	? "0"
																	: "1"
															}
															onChange={(e) =>
																set(
																	"abrir_mesa_exigir_telefone",
																	e.target.value,
																)
															}
														>
															<option value="1">Obrigatório</option>
															<option value="0">Opcional</option>
														</Select>
													</div>
													<p className="sm:col-span-2 text-xs text-muted-foreground">
														Controla se o nome e o telefone são obrigatórios
														no modal de abertura da{" "}
														{rotulo.singular.toLowerCase()}.
													</p>
												</>
											) : null}
											{(config.modelo_atendimento ?? "mesa") === "comanda" ? (
												<div className="space-y-2 sm:col-span-2">
													<Label htmlFor="comanda_pedir_mesa_local">
														Pedir mesa e localização ao enviar pedido
													</Label>
													<Select
														id="comanda_pedir_mesa_local"
														value={
															config.comanda_pedir_mesa_local === "1"
																? "1"
																: "0"
														}
														onChange={(e) =>
															set(
																"comanda_pedir_mesa_local",
																e.target.value,
															)
														}
													>
														<option value="0">Desabilitado</option>
														<option value="1">Habilitado</option>
													</Select>
													<p className="text-xs text-muted-foreground">
														Ao finalizar cada pedido da comanda, pede o
														número da mesa e a localização para imprimir no
														cupom de produção (PDV e POS).
													</p>
												</div>
											) : null}
										</>
									) : (
										<p className="sm:col-span-2 text-xs text-muted-foreground">
											Mesas e comandas exigem o módulo Gourmet no plano da
											empresa. Este PDV opera só em balcão.
										</p>
									)}
									<div className="space-y-2">
										<Label htmlFor="emitir_nfce">Emitir NFC-e</Label>
										<Select
											id="emitir_nfce"
											value={config.emitir_nfce ?? "1"}
											onChange={(e) => set("emitir_nfce", e.target.value)}
										>
											<option value="1">Sim</option>
											<option value="0">Não</option>
										</Select>
									</div>
									<div className="space-y-2">
										<Label htmlFor="tema">Tema</Label>
										<Select
											id="tema"
											value={config.tema ?? "light"}
											onChange={(e) => set("tema", e.target.value)}
										>
											<option value="light">Claro</option>
											<option value="dark">Escuro</option>
										</Select>
									</div>
									<div className="space-y-2">
										<Label htmlFor="iniciar_fullscreen">
											Iniciar em tela cheia
										</Label>
										<Select
											id="iniciar_fullscreen"
											value={
												config.iniciar_fullscreen === "0" ? "0" : "1"
											}
											onChange={(e) =>
												set("iniciar_fullscreen", e.target.value)
											}
										>
											<option value="1">Sim</option>
											<option value="0">Não</option>
										</Select>
										<p className="text-xs text-muted-foreground">
											Ao salvar, aplica na janela. Alt+Enter alterna e
											grava a preferência (Esc continua para voltar/modais).
										</p>
									</div>
									<div className="space-y-2 sm:col-span-2">
										<Label htmlFor="pix_chave">Chave PIX</Label>
										<Input
											id="pix_chave"
											value={config.pix_chave ?? ""}
											onChange={(e) => set("pix_chave", e.target.value)}
										/>
									</div>
									{gourmet ? (
										<>
											<div className="space-y-2">
												<Label htmlFor="taxa_servico_percentual">
													Taxa de serviço (%)
												</Label>
												<Input
													id="taxa_servico_percentual"
													type="number"
													min={0}
													value={config.taxa_servico_percentual ?? "10"}
													onChange={(e) =>
														set("taxa_servico_percentual", e.target.value)
													}
												/>
											</div>
											<div className="space-y-2">
												<Label htmlFor="couvert_valor">
													Couvert por pessoa
												</Label>
												<Input
													id="couvert_valor"
													type="number"
													min={0}
													step="0.01"
													value={config.couvert_valor ?? "0"}
													onChange={(e) => set("couvert_valor", e.target.value)}
												/>
											</div>
											<div className="space-y-2">
												<Label htmlFor="taxa_entrega_padrao">
													Taxa de entrega padrão
												</Label>
												<Input
													id="taxa_entrega_padrao"
													type="number"
													min={0}
													step="0.01"
													value={config.taxa_entrega_padrao ?? "0"}
													onChange={(e) =>
														set("taxa_entrega_padrao", e.target.value)
													}
												/>
											</div>
											<div className="space-y-2 sm:col-span-2">
												<Label htmlFor="bairros_entrega">
													Bairros / taxas (JSON)
												</Label>
												<Input
													id="bairros_entrega"
													value={config.bairros_entrega ?? "[]"}
													onChange={(e) =>
														set("bairros_entrega", e.target.value)
													}
													placeholder='[{"bairro":"Centro","taxa":8}]'
												/>
											</div>
											<div className="space-y-2 sm:col-span-2">
												<Label htmlFor="senha_gerencial">
													Senha gerencial (desconto / acréscimo)
												</Label>
												<Input
													id="senha_gerencial"
													type="password"
													value={config.senha_gerencial ?? ""}
													onChange={(e) =>
														set("senha_gerencial", e.target.value)
													}
													placeholder={
														config.senha_gerencial_definida === "1"
															? "Definida — deixe em branco para manter"
															: "Mínimo 4 caracteres"
													}
												/>
											</div>
											{config.senha_gerencial_definida === "1" ? (
												<div className="space-y-2 sm:col-span-2">
													<Label htmlFor="senha_gerencial_habilitada">
														Exigência da senha gerencial
													</Label>
													<Select
														id="senha_gerencial_habilitada"
														value={
															config.senha_gerencial_habilitada === "0"
																? "0"
																: "1"
														}
														onChange={(e) =>
															set(
																"senha_gerencial_habilitada",
																e.target.value,
															)
														}
													>
														<option value="1">Habilitada</option>
														<option value="0">Desabilitada</option>
													</Select>
													<p className="text-xs text-muted-foreground">
														Desabilitada: operações sensíveis (desconto,
														acréscimo, cancelar item) não pedem senha.
													</p>
												</div>
											) : null}
										</>
									) : null}
									<div className="sm:col-span-2 flex flex-col gap-2 rounded-md border bg-secondary/30 p-3">
										<div className="flex flex-wrap items-center justify-between gap-2">
											<div>
												<p className="text-sm font-medium">Carga local</p>
												<p className="text-xs text-muted-foreground">
													{modoSecundario
														? "Baixa produtos, grupos e atalhos do PDV principal para este terminal."
														: "Baixa produtos, grupos, atalhos e CSC da API (nuvem) para o banco local."}
												</p>
											</div>
											<Button
												type="button"
												variant="outline"
												size="sm"
												disabled={testando !== null || loading}
												onClick={() => void cargaLocal()}
											>
												<CloudDownload className="size-4" />
												{testando === "carga" ? "Carregando…" : "Carga local"}
											</Button>
										</div>
									</div>
								</CardContent>
							</Card>
							</>
						)}

						{aba === "atalhos" && (
							<ConfigAtalhos secundario={modoSecundario} onMensagem={setMsg} />
						)}

						{aba === "teclas" && (
							<Card>
								<CardHeader>
									<CardTitle>Atalhos de teclado</CardTitle>
								</CardHeader>
								<CardContent>
									<ConfigTeclasFuncao
										valorInicial={config.teclas_funcao}
										tecladoVirtualInicial={config.teclado_virtual_pagamento}
										onMensagem={setMsg}
										onSalvo={(mapa, tecladoVirtual, meios) => {
											set("teclas_funcao", serializarTeclasFuncao(mapa, meios));
											set("teclado_virtual_pagamento", tecladoVirtual);
										}}
									/>
								</CardContent>
							</Card>
						)}

						{aba === "delivery" && gourmet ? (
							<ConfigDeliveryTab
								config={config}
								set={set}
								impressoras={impressoras}
								mapeamentoGourmet={mapeamentoGourmet}
								atualizarGourmet={atualizarGourmet}
								testando={testando}
								onTestarImpressora={(params) => {
									const tipo =
										params.destino === "rede"
											? "rede"
											: params.destino === "arquivo"
												? "arquivo"
												: "sistema";
									void testarDestino(`gourmet-delivery`, {
										tipo,
										nome: params.nome,
										host: params.host,
										porta: params.porta,
									});
								}}
							/>
						) : null}

						{aba === "impressoras" && (
							<>
								<Card>
									<CardHeader>
										<CardTitle>Tamanho da fonte</CardTitle>
									</CardHeader>
									<CardContent className="space-y-4">
										<fieldset className="space-y-3">
											<legend className="text-sm font-medium">
												Fonte dos cupons térmicos
											</legend>
											<div className="grid gap-3 sm:grid-cols-3">
												{OPCOES_FONTE_IMPRESSAO.map((opcao) => {
													const selecionada =
														normalizarFonteImpressao(
															config.impressora_fonte,
														) === opcao.valor;
													return (
														<button
															key={opcao.valor}
															type="button"
															aria-pressed={selecionada}
															onClick={() =>
																set("impressora_fonte", opcao.valor)
															}
															className={cn(
																"min-h-28 rounded-lg border p-4 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
																selecionada
																	? "border-primary bg-primary/10"
																	: "border-border bg-background hover:bg-muted",
															)}
														>
															<span className="block text-base font-semibold">
																{opcao.rotulo}
															</span>
															<span className="mt-1 block text-xs text-muted-foreground">
																{opcao.descricao}
															</span>
															<span
																className={cn(
																	"mt-3 block font-mono leading-tight",
																	opcao.valor === "pequena"
																		? "text-xs"
																		: opcao.valor === "grande"
																			? "text-xl font-bold"
																			: "text-base",
																)}
															>
																Abc 123
															</span>
															<span className="mt-1 block text-[11px] text-muted-foreground">
																{opcao.preview}
															</span>
														</button>
													);
												})}
											</div>
										</fieldset>
										<p className="text-xs text-muted-foreground">
											Uma única configuração vale para cupom não fiscal,
											pré-conta, produção/cozinha, comprovantes e teste de
											impressão. O DANFC-e mantém fonte, dimensões fiscais, QR
											Code e código de barras próprios.
										</p>
									</CardContent>
								</Card>

								<Card>
									<CardHeader>
										<CardTitle>Impressora fiscal / cupom</CardTitle>
									</CardHeader>
									<CardContent className="grid gap-4 sm:grid-cols-2">
										<div className="space-y-2">
											<Label htmlFor="impressora_tipo">Conexão</Label>
											<Select
												id="impressora_tipo"
												value={config.impressora_tipo ?? "sistema"}
												onChange={(e) => set("impressora_tipo", e.target.value)}
											>
												<option value="sistema">Sistema (USB / Windows)</option>
												<option value="rede">Rede (IP :9100)</option>
												<option value="arquivo">Arquivo (depuração)</option>
											</Select>
										</div>
										{(config.impressora_tipo ?? "sistema") === "sistema" ? (
											<div className="space-y-2">
												<Label htmlFor="impressora_nome">
													Impressora do Windows
												</Label>
												<Select
													id="impressora_nome"
													value={config.impressora_nome ?? ""}
													onChange={(e) =>
														set("impressora_nome", e.target.value)
													}
												>
													<option value="">Padrão do Windows</option>
													{impressoras.map((p) => (
														<option key={p.name} value={p.name}>
															{p.name}
															{p.isDefault ? " (padrão)" : ""}
														</option>
													))}
												</Select>
											</div>
										) : (config.impressora_tipo ?? "sistema") === "rede" ? (
											<>
												<div className="space-y-2">
													<Label htmlFor="impressora_host">IP / hostname</Label>
													<Input
														id="impressora_host"
														value={config.impressora_host ?? ""}
														onChange={(e) =>
															set("impressora_host", e.target.value)
														}
														placeholder="192.168.1.50"
													/>
												</div>
												<div className="space-y-2">
													<Label htmlFor="impressora_porta">Porta</Label>
													<Input
														id="impressora_porta"
														type="number"
														min={1}
														value={config.impressora_porta ?? "9100"}
														onChange={(e) =>
															set("impressora_porta", e.target.value)
														}
													/>
												</div>
											</>
										) : null}
										<div className="sm:col-span-2 flex flex-wrap items-center gap-2">
											<Button
												type="button"
												variant="outline"
												size="sm"
												disabled={testando !== null}
												onClick={() =>
													void testarDestino("fiscal", {
														tipo:
															config.impressora_tipo === "rede" ||
															config.impressora_tipo === "arquivo"
																? config.impressora_tipo
																: "sistema",
														nome: config.impressora_nome,
														host: config.impressora_host,
														porta: Number(config.impressora_porta) || 9100,
													})
												}
											>
												{testando === "fiscal"
													? "Testando…"
													: "Testar impressão"}
											</Button>
											<p className="text-xs text-muted-foreground">
												USB e impressoras instaladas no Windows usam Sistema.
												Impressora térmica na LAN usa Rede (porta 9100,
												ESC/POS).
											</p>
										</div>
									</CardContent>
								</Card>

								{gourmet ? (
									<Card>
										<CardHeader>
											<CardTitle>Impressoras de produção</CardTitle>
										</CardHeader>
										<CardContent className="grid gap-4">
											<div className="grid gap-3 rounded-md border p-3 sm:grid-cols-2">
												<div className="space-y-2 sm:col-span-2">
													<Label htmlFor="impressao_producao_modo">
														Imprimir produção
													</Label>
													<Select
														id="impressao_producao_modo"
														value={config.impressao_producao_modo ?? "itens"}
														onChange={(e) =>
															set("impressao_producao_modo", e.target.value)
														}
													>
														<option value="itens">
															Por itens (um cupom por grupo/setor)
														</option>
														<option value="pedido">
															Por pedido (todos os produtos num cupom)
														</option>
													</Select>
												</div>
												<div className="space-y-2 sm:col-span-2">
													<Label htmlFor="impressao_producao_formato_item">
														Como imprimir a quantidade
													</Label>
													<Select
														id="impressao_producao_formato_item"
														value={
															config.impressao_producao_formato_item ===
															"unitario"
																? "unitario"
																: "quantidade"
														}
														onChange={(e) =>
															set(
																"impressao_producao_formato_item",
																e.target.value,
															)
														}
													>
														<option value="quantidade">
															Quantidade na linha (6x Pastel de carne)
														</option>
														<option value="unitario">
															Uma linha por unidade (Pastel de carne 6 vezes)
														</option>
													</Select>
													<p className="text-xs text-muted-foreground">
														Quantidade na linha: um item com 6 unidades sai
														como &quot;6 Pastel de carne&quot;. Uma linha por
														unidade: o mesmo item sai 6 vezes como &quot;1
														Pastel de carne&quot;. Itens com quantidade
														fracionada (ex.: 1,5 kg) continuam numa linha.
													</p>
												</div>
												{(config.impressao_producao_modo ?? "itens") ===
												"pedido" ? (
													<div className="space-y-2 sm:col-span-2">
														<Label htmlFor="impressao_producao_imprimir_grupo">
															Imprimir nome do grupo
														</Label>
														<Select
															id="impressao_producao_imprimir_grupo"
															value={
																config.impressao_producao_imprimir_grupo ===
																"0"
																	? "0"
																	: "1"
															}
															onChange={(e) =>
																set(
																	"impressao_producao_imprimir_grupo",
																	e.target.value,
																)
															}
														>
															<option value="1">Habilitado</option>
															<option value="0">Desabilitado</option>
														</Select>
														<p className="text-xs text-muted-foreground">
															Habilitado: no cupom único, cada setor aparece
															como cabeçalho (ex.: COZINHA). Desabilitado:
															só a lista de itens.
														</p>
													</div>
												) : null}
												{(config.impressao_producao_modo ?? "itens") ===
												"pedido" ? (
													<>
														<div className="space-y-2">
															<Label htmlFor="impressora_pedido_tipo">
																Impressora do pedido
															</Label>
															<Select
																id="impressora_pedido_tipo"
																value={config.impressora_pedido_tipo ?? ""}
																onChange={(e) =>
																	set("impressora_pedido_tipo", e.target.value)
																}
															>
																<option value="">
																	Usar a primeira impressora dos itens
																</option>
																<option value="sistema">
																	Sistema (USB / Windows)
																</option>
																<option value="rede">Rede (IP :9100)</option>
															</Select>
														</div>
														{config.impressora_pedido_tipo === "sistema" ? (
															<div className="space-y-2">
																<Label htmlFor="impressora_pedido_nome">
																	Impressora do Windows
																</Label>
																<Select
																	id="impressora_pedido_nome"
																	value={config.impressora_pedido_nome ?? ""}
																	onChange={(e) =>
																		set(
																			"impressora_pedido_nome",
																			e.target.value,
																		)
																	}
																>
																	<option value="">Selecione</option>
																	{impressoras.map((p) => (
																		<option key={p.name} value={p.name}>
																			{p.name}
																			{p.isDefault ? " (padrão)" : ""}
																		</option>
																	))}
																</Select>
															</div>
														) : null}
														{config.impressora_pedido_tipo === "rede" ? (
															<>
																<div className="space-y-2">
																	<Label htmlFor="impressora_pedido_host">
																		IP / hostname
																	</Label>
																	<Input
																		id="impressora_pedido_host"
																		value={config.impressora_pedido_host ?? ""}
																		onChange={(e) =>
																			set(
																				"impressora_pedido_host",
																				e.target.value,
																			)
																		}
																		placeholder="192.168.1.80"
																	/>
																</div>
																<div className="space-y-2">
																	<Label htmlFor="impressora_pedido_porta">
																		Porta
																	</Label>
																	<Input
																		id="impressora_pedido_porta"
																		type="number"
																		min={1}
																		value={
																			config.impressora_pedido_porta ?? "9100"
																		}
																		onChange={(e) =>
																			set(
																				"impressora_pedido_porta",
																				e.target.value,
																			)
																		}
																	/>
																</div>
															</>
														) : null}
													</>
												) : null}
											</div>
											{mapeamentoGourmet.length === 0 ? (
												<p className="text-sm text-muted-foreground">
													Nenhum grupo gourmet sincronizado. Sincronize o
													catálogo para mapear cada setor a uma impressora
													(USB/Windows ou IP na rede).
												</p>
											) : (
												mapeamentoGourmet.map((grupo) => (
													<div
														key={grupo.idgrupogourmet}
														className="grid gap-3 rounded-md border p-3 sm:grid-cols-2"
													>
														<div className="space-y-2 sm:col-span-2">
															<Label>{grupo.nome}</Label>
														</div>
														<div className="space-y-2">
															<Label
																htmlFor={`imp-dest-${grupo.idgrupogourmet}`}
															>
																Conexão
															</Label>
															<Select
																id={`imp-dest-${grupo.idgrupogourmet}`}
																value={grupo.destino}
																onChange={(e) =>
																	atualizarGourmet(grupo.idgrupogourmet, {
																		destino: e.target.value,
																	})
																}
															>
																<option value="">Não imprimir</option>
																<option value="sistema">
																	Sistema (USB / Windows)
																</option>
																<option value="rede">Rede (IP :9100)</option>
															</Select>
														</div>
														{grupo.destino === "sistema" ? (
															<div className="space-y-2">
																<Label
																	htmlFor={`imp-nome-${grupo.idgrupogourmet}`}
																>
																	Impressora do Windows
																</Label>
																<Select
																	id={`imp-nome-${grupo.idgrupogourmet}`}
																	value={grupo.impressora_nome}
																	onChange={(e) =>
																		atualizarGourmet(grupo.idgrupogourmet, {
																			impressora_nome: e.target.value,
																		})
																	}
																>
																	<option value="">Selecione</option>
																	{impressoras.map((p) => (
																		<option key={p.name} value={p.name}>
																			{p.name}
																			{p.isDefault ? " (padrão)" : ""}
																		</option>
																	))}
																</Select>
															</div>
														) : null}
														{grupo.destino === "rede" ? (
															<>
																<div className="space-y-2">
																	<Label
																		htmlFor={`imp-host-${grupo.idgrupogourmet}`}
																	>
																		IP / hostname
																	</Label>
																	<Input
																		id={`imp-host-${grupo.idgrupogourmet}`}
																		value={grupo.host}
																		onChange={(e) =>
																			atualizarGourmet(grupo.idgrupogourmet, {
																				host: e.target.value,
																			})
																		}
																		placeholder="192.168.1.80"
																	/>
																</div>
																<div className="space-y-2">
																	<Label
																		htmlFor={`imp-porta-${grupo.idgrupogourmet}`}
																	>
																		Porta
																	</Label>
																	<Input
																		id={`imp-porta-${grupo.idgrupogourmet}`}
																		type="number"
																		min={1}
																		value={String(grupo.porta || 9100)}
																		onChange={(e) =>
																			atualizarGourmet(grupo.idgrupogourmet, {
																				porta: Number(e.target.value) || 9100,
																			})
																		}
																	/>
																</div>
															</>
														) : null}
														{(grupo.destino === "sistema" ||
															grupo.destino === "rede") && (
															<div className="sm:col-span-2">
																<Button
																	type="button"
																	variant="outline"
																	size="sm"
																	disabled={testando !== null}
																	onClick={() =>
																		void testarDestino(grupo.idgrupogourmet, {
																			tipo:
																				grupo.destino === "rede"
																					? "rede"
																					: "sistema",
																			nome: grupo.impressora_nome,
																			host: grupo.host,
																			porta: grupo.porta || 9100,
																		})
																	}
																>
																	{testando === grupo.idgrupogourmet
																		? "Testando…"
																		: "Testar setor"}
																</Button>
															</div>
														)}
													</div>
												))
											)}
											<p className="text-xs text-muted-foreground">
												Por itens: cada grupo gourmet sai na impressora mapeada.
												Por pedido: todos os produtos vão num único cupom,
												independente do grupo; o nome do grupo no cupom é
												opcional. Sem impressora o pedido não falha.
											</p>
										</CardContent>
									</Card>
								) : null}
							</>
						)}

						{aba === "tef" && (
							<Card>
								<CardHeader>
									<CardTitle>SiTef (TEF)</CardTitle>
								</CardHeader>
								<CardContent className="grid gap-4 sm:grid-cols-2">
									<div className="space-y-2">
										<Label htmlFor="sitef_habilitado">Integração</Label>
										<Select
											id="sitef_habilitado"
											value={config.sitef_habilitado ?? "0"}
											onChange={(e) => set("sitef_habilitado", e.target.value)}
										>
											<option value="0">Desligada (cartão manual)</option>
											<option value="1">Ligada</option>
										</Select>
									</div>
									<div className="space-y-2">
										<Label htmlFor="sitef_ip">IP do SiTef</Label>
										<Input
											id="sitef_ip"
											value={config.sitef_ip ?? "127.0.0.1"}
											onChange={(e) => set("sitef_ip", e.target.value)}
											placeholder="127.0.0.1"
										/>
									</div>
									<div className="space-y-2">
										<Label htmlFor="sitef_loja">Código da loja</Label>
										<Input
											id="sitef_loja"
											value={config.sitef_loja ?? "00000000"}
											onChange={(e) => set("sitef_loja", e.target.value)}
											placeholder="00000000"
										/>
									</div>
									<div className="space-y-2">
										<Label htmlFor="sitef_terminal">Terminal</Label>
										<Input
											id="sitef_terminal"
											value={config.sitef_terminal ?? "PD000001"}
											onChange={(e) => set("sitef_terminal", e.target.value)}
											placeholder="PD000001"
										/>
									</div>
									<div className="space-y-2 sm:col-span-2">
										<Label htmlFor="sitef_porta_pinpad">Porta do PIN pad</Label>
										<Input
											id="sitef_porta_pinpad"
											value={config.sitef_porta_pinpad ?? ""}
											onChange={(e) =>
												set("sitef_porta_pinpad", e.target.value)
											}
											placeholder="COM5"
										/>
										<p className="text-xs text-muted-foreground">
											USB aparece como COM virtual no Gerenciador de
											Dispositivos.
										</p>
									</div>
									<div className="space-y-2 sm:col-span-2">
										<Label htmlFor="sitef_parametros">Parâmetros extras</Label>
										<Input
											id="sitef_parametros"
											value={config.sitef_parametros ?? ""}
											onChange={(e) => set("sitef_parametros", e.target.value)}
											placeholder="[ParmsClient=1=...]"
										/>
									</div>
									<div className="space-y-2 sm:col-span-2">
										<Label htmlFor="sitef_dll_path">
											Caminho da DLL CliSiTef (opcional)
										</Label>
										<Input
											id="sitef_dll_path"
											value={config.sitef_dll_path ?? ""}
											onChange={(e) => set("sitef_dll_path", e.target.value)}
											placeholder="C:\SiTef\CliSiTef64I.dll"
										/>
									</div>
									<p className="sm:col-span-2 text-xs text-muted-foreground">
										A CliSiTef roda só no processo main, em Windows. Sem a DLL
										ou fora do Windows, o pagamento misto continua e o cartão
										entra manual.
										{statusSitef
											? ` ${statusSitef.disponivel ? "SiTef pronto." : statusSitef.mensagem}`
											: ""}
										{statusSitef?.dllPath ? ` DLL: ${statusSitef.dllPath}` : ""}
										{statusSitef?.portaPinPad
											? ` PIN pad: ${statusSitef.portaPinPad}`
											: ""}
									</p>
								</CardContent>
							</Card>
						)}

						{aba === "tecnibra" && gourmet && (
							<Card>
								<CardHeader>
									<CardTitle>Catraca Tecnibra</CardTitle>
								</CardHeader>
								<CardContent className="grid gap-4 sm:grid-cols-2">
									<div className="space-y-2">
										<Label htmlFor="tecnibra_habilitada">Integração</Label>
										<Select
											id="tecnibra_habilitada"
											value={config.tecnibra_habilitada ?? "0"}
											onChange={(e) =>
												set("tecnibra_habilitada", e.target.value)
											}
										>
											<option value="0">Desligada</option>
											<option value="1">Ligada</option>
										</Select>
									</div>
									<div className="space-y-2">
										<Label htmlFor="tecnibra_intervalo_ms">
											Intervalo de sync (ms)
										</Label>
										<Input
											id="tecnibra_intervalo_ms"
											type="number"
											min={1000}
											value={config.tecnibra_intervalo_ms ?? "3000"}
											onChange={(e) =>
												set("tecnibra_intervalo_ms", e.target.value)
											}
										/>
									</div>
									<div className="space-y-2">
										<Label htmlFor="tecnibra_casas_comanda">
											Casas da comanda
										</Label>
										<Select
											id="tecnibra_casas_comanda"
											value={config.tecnibra_casas_comanda ?? "1"}
											onChange={(e) =>
												set("tecnibra_casas_comanda", e.target.value)
											}
										>
											<option value="1">1 — ex.: 1</option>
											<option value="2">2 — ex.: 01</option>
											<option value="3">3 — ex.: 001</option>
											<option value="4">4 — ex.: 0001</option>
											<option value="5">5 — ex.: 00001</option>
											<option value="6">6 — ex.: 000001</option>
										</Select>
									</div>
									<div className="space-y-2">
										<Label htmlFor="tecnibra_ignorar_dv_comanda">
											Ignorar dígito verificador
										</Label>
										<Select
											id="tecnibra_ignorar_dv_comanda"
											value={config.tecnibra_ignorar_dv_comanda ?? "0"}
											onChange={(e) =>
												set("tecnibra_ignorar_dv_comanda", e.target.value)
											}
										>
											<option value="0">Não</option>
											<option value="1">Sim — remove o último dígito</option>
										</Select>
									</div>
									<div className="space-y-2 sm:col-span-2">
										<Label htmlFor="tecnibra_xml_path">Caminho do XML</Label>
										<Input
											id="tecnibra_xml_path"
											value={
												config.tecnibra_xml_path ??
												"C:\\Tecnibra\\IHM Receptora\\Comandas.xml"
											}
											onChange={(e) => set("tecnibra_xml_path", e.target.value)}
										/>
									</div>
									<p className="sm:col-span-2 text-xs text-muted-foreground">
										A receptora lê este arquivo: comanda presente = saída
										bloqueada; ausente = liberada. O número vai ao XML com zeros
										à esquerda conforme as casas (1, 01 ou 001). Com &quot;ignorar
										dígito verificador&quot;, o último dígito é removido antes
										(ex.: 1015 → 101 → 0101 com 4 casas). Pasta padrão da IHM:
										C:\Tecnibra\IHM Receptora\Comandas.xml
										{statusTecnibra
											? ` — ${statusTecnibra.commandCount} pendente(s)${
													statusTecnibra.lastError
														? `. ${statusTecnibra.lastError}`
														: statusTecnibra.lastSuccessAt
															? `. Última sync ok.`
															: ""
												}`
											: ""}
									</p>
								</CardContent>
							</Card>
						)}

						{aba === "balanca" && (
							<>
								<Card>
									<CardHeader>
										<CardTitle>Balança serial</CardTitle>
									</CardHeader>
									<CardContent className="grid gap-4 sm:grid-cols-2">
										<div className="space-y-2">
											<Label htmlFor="balanca_habilitada">Integração</Label>
											<Select
												id="balanca_habilitada"
												value={config.balanca_habilitada ?? "0"}
												onChange={(e) =>
													set("balanca_habilitada", e.target.value)
												}
											>
												<option value="0">Desligada</option>
												<option value="1">Ligada</option>
											</Select>
										</div>
										<div className="space-y-2">
											<Label htmlFor="balanca_protocolo">Protocolo</Label>
											<Select
												id="balanca_protocolo"
												value={config.balanca_protocolo ?? "toledo"}
												onChange={(e) =>
													set("balanca_protocolo", e.target.value)
												}
											>
												<option value="toledo">Toledo (STX/ETX)</option>
												<option value="filizola">Filizola (gramas)</option>
												<option value="continuo">Contínuo ASCII</option>
											</Select>
										</div>
										<div className="space-y-2">
											<Label htmlFor="balanca_porta">Porta</Label>
											<Input
												id="balanca_porta"
												list="portas-balanca"
												value={config.balanca_porta ?? ""}
												onChange={(e) => set("balanca_porta", e.target.value)}
												placeholder="COM3 ou /dev/ttyUSB0"
											/>
											<datalist id="portas-balanca">
												{portasBalanca.map((porta) => (
													<option key={porta} value={porta} />
												))}
											</datalist>
										</div>
										<div className="space-y-2">
											<Label htmlFor="balanca_baud">Velocidade (bps)</Label>
											<Select
												id="balanca_baud"
												value={config.balanca_baud ?? "9600"}
												onChange={(e) => set("balanca_baud", e.target.value)}
											>
												<option value="1200">1200</option>
												<option value="2400">2400</option>
												<option value="4800">4800</option>
												<option value="9600">9600</option>
												<option value="19200">19200</option>
											</Select>
										</div>
										<div className="sm:col-span-2">
											<Button
												type="button"
												variant="outline"
												disabled={testando === "balanca"}
												onClick={() => void testarBalanca()}
											>
												{testando === "balanca"
													? "Lendo…"
													: "Testar leitura de peso"}
											</Button>
										</div>
										<p className="sm:col-span-2 text-xs text-muted-foreground">
											Produtos com a unidade de sistema KG (Quilograma) ou
											marcados como pesáveis abrem a tela de peso ao lançar em
											mesa, comanda ou balcão. Com a integração ligada, se a
											balança responder o peso entra sozinho; senão o operador
											digita.
											{statusBalanca ? ` ${statusBalanca.mensagem}.` : ""}
										</p>
									</CardContent>
								</Card>

								<Card>
									<CardHeader>
										<CardTitle>Etiquetas da balança (MGV / EAN-13)</CardTitle>
									</CardHeader>
									<CardContent className="grid gap-4 sm:grid-cols-2">
										<div className="space-y-2">
											<Label htmlFor="etiqueta_balanca_habilitada">
												Leitura no PDV
											</Label>
											<Select
												id="etiqueta_balanca_habilitada"
												value={config.etiqueta_balanca_habilitada ?? "0"}
												onChange={(e) =>
													set("etiqueta_balanca_habilitada", e.target.value)
												}
											>
												<option value="0">Desligada</option>
												<option value="1">Ligada</option>
											</Select>
										</div>
										<div className="space-y-2">
											<Label htmlFor="etiqueta_balanca_prefixo">
												Primeiro dígito (prefixo)
											</Label>
											<Input
												id="etiqueta_balanca_prefixo"
												value={config.etiqueta_balanca_prefixo ?? "2"}
												maxLength={1}
												onChange={(e) =>
													set(
														"etiqueta_balanca_prefixo",
														e.target.value.replace(/\D/g, "").slice(0, 1),
													)
												}
											/>
										</div>
										<div className="space-y-2">
											<Label htmlFor="etiqueta_balanca_digitos_codigo">
												Dígitos de código (PLU)
											</Label>
											<Select
												id="etiqueta_balanca_digitos_codigo"
												value={config.etiqueta_balanca_digitos_codigo ?? "4"}
												onChange={(e) =>
													set("etiqueta_balanca_digitos_codigo", e.target.value)
												}
											>
												<option value="4">4 (como no MGV6 da loja)</option>
												<option value="5">5</option>
												<option value="6">6</option>
											</Select>
										</div>
										<div className="space-y-2">
											<Label htmlFor="etiqueta_balanca_conteudo">
												O que vem no código
											</Label>
											<Select
												id="etiqueta_balanca_conteudo"
												value={config.etiqueta_balanca_conteudo ?? "preco"}
												onChange={(e) =>
													set("etiqueta_balanca_conteudo", e.target.value)
												}
											>
												<option value="preco">Preço total</option>
												<option value="peso">Peso / quantidade</option>
											</Select>
										</div>
										<div className="space-y-2">
											<Label htmlFor="etiqueta_balanca_centavos">
												Trabalhar com centavos
											</Label>
											<Select
												id="etiqueta_balanca_centavos"
												value={config.etiqueta_balanca_centavos ?? "1"}
												onChange={(e) =>
													set("etiqueta_balanca_centavos", e.target.value)
												}
											>
												<option value="1">
													Sim (6 dígitos = R$ 00.000,00)
												</option>
												<option value="0">Não</option>
											</Select>
										</div>
										<div className="space-y-2">
											<Label htmlFor="etiqueta_balanca_indicador_uso">
												Indicador de uso
											</Label>
											<Select
												id="etiqueta_balanca_indicador_uso"
												value={config.etiqueta_balanca_indicador_uso ?? "0"}
												onChange={(e) =>
													set("etiqueta_balanca_indicador_uso", e.target.value)
												}
											>
												<option value="0">Não</option>
												<option value="1">Sim</option>
											</Select>
										</div>
										<p className="sm:col-span-2 font-mono text-sm">
											Composição: {layoutEtiquetaPreview(config)}
										</p>
										<p className="sm:col-span-2 text-xs text-muted-foreground">
											Padrão da captura MGV6: prefixo 2, 4 dígitos de código,
											zero fixo, 6 dígitos de preço total e DV. O PLU é o código
											do produto no cadastro. Faça uma carga local depois de
											ligar para sincronizar os códigos. Salve antes de testar.
										</p>
										<div className="sm:col-span-2 space-y-2">
											<Label htmlFor="teste_etiqueta">Testar código lido</Label>
											<div className="flex flex-col gap-2 sm:flex-row">
												<Input
													id="teste_etiqueta"
													value={testeEtiqueta}
													onChange={(e) => setTesteEtiqueta(e.target.value)}
													placeholder="Bipe ou cole o EAN-13 da etiqueta"
													className="font-mono"
												/>
												<Button
													type="button"
													variant="outline"
													disabled={
														testando === "etiqueta" || !testeEtiqueta.trim()
													}
													onClick={() => void testarEtiqueta()}
												>
													{testando === "etiqueta" ? "Lendo…" : "Interpretar"}
												</Button>
											</div>
											{resultadoTesteEtiqueta ? (
												<p className="text-xs text-muted-foreground">
													{resultadoTesteEtiqueta}
												</p>
											) : null}
										</div>
									</CardContent>
								</Card>
							</>
						)}

						{aba === "backup" && (
							<>
								<Card>
									<CardHeader>
										<CardTitle>Backup local</CardTitle>
									</CardHeader>
									<CardContent className="grid gap-4 sm:grid-cols-2">
										<div className="space-y-2">
											<Label htmlFor="backup_habilitado">
												Backup automático
											</Label>
											<Select
												id="backup_habilitado"
												value={config.backup_habilitado ?? "0"}
												onChange={(e) =>
													set("backup_habilitado", e.target.value)
												}
											>
												<option value="0">Não</option>
												<option value="1">Sim</option>
											</Select>
										</div>
										<div className="space-y-2">
											<Label htmlFor="backup_frequencia">Frequência</Label>
											<Select
												id="backup_frequencia"
												value={config.backup_frequencia ?? "diario"}
												onChange={(e) =>
													set("backup_frequencia", e.target.value)
												}
											>
												<option value="manual">Manual</option>
												<option value="caixa">Ao fechar o caixa</option>
												<option value="diario">Diário</option>
												<option value="hora">A cada hora</option>
											</Select>
										</div>
										{(config.backup_frequencia ?? "diario") === "diario" ? (
											<div className="space-y-2">
												<Label htmlFor="backup_hora">Horário</Label>
												<Input
													id="backup_hora"
													type="time"
													value={config.backup_hora ?? "22:00"}
													onChange={(e) => set("backup_hora", e.target.value)}
												/>
											</div>
										) : null}
										<div className="space-y-2">
											<Label htmlFor="backup_manter">Manter últimos</Label>
											<Input
												id="backup_manter"
												type="number"
												min={1}
												max={365}
												value={config.backup_manter ?? "14"}
												onChange={(e) => set("backup_manter", e.target.value)}
											/>
											<p className="text-xs text-muted-foreground">
												Arquivos .tar.gz antigos além deste limite são apagados
												(1 a 365).
											</p>
										</div>
										<div className="space-y-2 sm:col-span-2">
											<Label htmlFor="backup_pasta">Pasta de destino</Label>
											<div className="flex flex-col gap-2 sm:flex-row">
												<Input
													id="backup_pasta"
													value={config.backup_pasta ?? ""}
													onChange={(e) => set("backup_pasta", e.target.value)}
													placeholder={
														statusBackup?.pastaEfetiva || "Pasta padrão do PDV"
													}
												/>
												<Button
													type="button"
													variant="outline"
													onClick={() => void escolherPastaBackup()}
												>
													Escolher pasta
												</Button>
												<Button
													type="button"
													variant="outline"
													onClick={() => void abrirPastaBackup()}
												>
													Abrir pasta
												</Button>
											</div>
											<p className="text-xs text-muted-foreground">
												Vazio usa a pasta padrão do PDV. O backup inclui dados
												operacionais, XML de NFC-e e certificados.
											</p>
										</div>
										<div className="sm:col-span-2">
											<Button
												type="button"
												disabled={testando === "backup"}
												onClick={() => void gerarBackupAgora()}
											>
												{testando === "backup" ? "Gerando…" : "Backup agora"}
											</Button>
										</div>
										<p className="sm:col-span-2 text-xs text-muted-foreground">
											Backup agora funciona mesmo com o automático desligado.
											Salve as configurações para aplicar frequência e pasta.
										</p>
									</CardContent>
								</Card>

								<Card>
									<CardHeader>
										<CardTitle>Último backup</CardTitle>
									</CardHeader>
									<CardContent className="grid gap-4 sm:grid-cols-2">
										<div className="space-y-1">
											<p className="text-xs text-muted-foreground">Quando</p>
											<p className="text-sm">
												{formatarDataCurta(statusBackup?.ultimo)}
											</p>
										</div>
										<div className="space-y-1">
											<p className="text-xs text-muted-foreground">Pasta</p>
											<p className="text-sm break-all">
												{statusBackup?.pastaEfetiva || "—"}
											</p>
										</div>
										<div className="space-y-1 sm:col-span-2">
											<p className="text-xs text-muted-foreground">Arquivo</p>
											<p className="text-sm break-all">
												{statusBackup?.ultimoArquivo || "—"}
											</p>
										</div>
										{statusBackup?.ultimoErro ? (
											<p className="sm:col-span-2 text-sm text-destructive">
												{statusBackup.ultimoErro}
											</p>
										) : null}
									</CardContent>
								</Card>

								<Card>
									<CardHeader>
										<CardTitle>Restaurar backup</CardTitle>
									</CardHeader>
									<CardContent className="space-y-4">
										<p className="text-sm text-muted-foreground">
											Substitui vendas, mesas, NFC-e, outbox, configurações,
											XML e certificado pelos dados do arquivo. Os arquivos de
											backup na pasta não são apagados. Faça um backup novo
											antes se quiser preservar o estado atual.
										</p>
										<div className="flex flex-wrap gap-2">
											<Button
												type="button"
												variant="outline"
												disabled={testando === "restore"}
												onClick={() => void carregarListaBackups()}
											>
												Atualizar lista
											</Button>
											<Button
												type="button"
												variant="outline"
												disabled={testando === "restore"}
												onClick={() => void escolherArquivoBackup()}
											>
												Escolher arquivo…
											</Button>
										</div>
										{listaBackups.length === 0 ? (
											<p className="text-sm text-muted-foreground">
												Nenhum backup encontrado na pasta configurada.
											</p>
										) : (
											<ul className="max-h-64 space-y-2 overflow-y-auto rounded-md border border-border p-2">
												{listaBackups.map((item) => (
													<li
														key={item.caminho}
														className="flex flex-col gap-2 rounded-md bg-muted/40 p-2 sm:flex-row sm:items-center sm:justify-between"
													>
														<div className="min-w-0 space-y-0.5">
															<p className="truncate text-sm font-medium">
																{item.nome}
															</p>
															<p className="text-xs text-muted-foreground">
																{formatarDataCurta(item.mtimeIso)} ·{" "}
																{formatarTamanhoArquivo(item.tamanho)}
															</p>
														</div>
														<Button
															type="button"
															variant="destructive"
															size="sm"
															disabled={testando === "restore"}
															onClick={() => setBackupParaRestaurar(item)}
														>
															Restaurar
														</Button>
													</li>
												))}
											</ul>
										)}
									</CardContent>
								</Card>

								{backupParaRestaurar ? (
									<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-[2px]">
										<div className="pdv-surface w-[28rem] max-w-[95vw] space-y-4 p-5">
											<h2 className="text-lg font-semibold">
												Confirmar restauração
											</h2>
											<p className="text-sm text-muted-foreground">
												Os dados atuais do caixa serão sobrescritos pelo
												arquivo abaixo. Esta ação não pode ser desfeita sem
												outro backup.
											</p>
											<p className="break-all text-sm font-medium">
												{backupParaRestaurar.nome}
											</p>
											<p className="break-all text-xs text-muted-foreground">
												{backupParaRestaurar.caminho}
											</p>
											<div className="flex gap-2">
												<Button
													type="button"
													variant="outline"
													className="flex-1"
													disabled={testando === "restore"}
													onClick={() => setBackupParaRestaurar(null)}
												>
													Cancelar
												</Button>
												<Button
													type="button"
													variant="destructive"
													className="flex-1"
													disabled={testando === "restore"}
													onClick={() => void confirmarRestaurarBackup()}
												>
													{testando === "restore"
														? "Restaurando…"
														: "Restaurar e sobrescrever"}
												</Button>
											</div>
										</div>
									</div>
								) : null}
							</>
						)}

						{aba === "xml" && (
							<Card>
								<CardHeader>
									<CardTitle>Exportar XMLs da NFC-e</CardTitle>
								</CardHeader>
								<CardContent className="grid gap-4 sm:grid-cols-2">
									<div className="space-y-2">
										<Label htmlFor="xml_data_inicio">Data inicial</Label>
										<Input
											id="xml_data_inicio"
											type="date"
											value={xmlDataInicio}
											onChange={(e) => setXmlDataInicio(e.target.value)}
										/>
									</div>
									<div className="space-y-2">
										<Label htmlFor="xml_data_fim">Data final</Label>
										<Input
											id="xml_data_fim"
											type="date"
											value={xmlDataFim}
											onChange={(e) => setXmlDataFim(e.target.value)}
										/>
									</div>
									<div className="space-y-2 sm:col-span-2">
										<Label htmlFor="xml_criterio">Filtrar por</Label>
										<Select
											id="xml_criterio"
											value={xmlCriterio}
											onChange={(e) =>
												setXmlCriterio(
													e.target.value === "autorizacao"
														? "autorizacao"
														: "emissao",
												)
											}
										>
											<option value="emissao">Data de emissão</option>
											<option value="autorizacao">Data de autorização</option>
										</Select>
										<p className="text-xs text-muted-foreground">
											Emissão usa o dhEmi do XML. Autorização usa o dhRecbto do
											protocolo SEFAZ — notas em contingência sem autorização
											não entram nesse filtro.
										</p>
									</div>
									<div className="sm:col-span-2">
										<Button
											type="button"
											disabled={testando === "xml"}
											onClick={() => void exportarXmlsNfce()}
										>
											{testando === "xml"
												? "Exportando…"
												: "Escolher pasta e exportar"}
										</Button>
									</div>
									<p className="sm:col-span-2 text-xs text-muted-foreground">
										Só os XMLs gravados neste terminal entram na pasta. Cada
										arquivo usa a chave de acesso da NFC-e.
									</p>
								</CardContent>
							</Card>
						)}

						{aba === "rede" && (
							<>
								<Card>
									<CardHeader>
										<CardTitle>Banco e API</CardTitle>
									</CardHeader>
									<CardContent className="grid gap-4 sm:grid-cols-2">
										<div className="space-y-2 sm:col-span-2">
											<Label htmlFor="database_url">PostgreSQL local</Label>
											<Input
												id="database_url"
												value={config.database_url ?? ""}
												onChange={(e) => set("database_url", e.target.value)}
												placeholder="postgresql://pdv:pdv@127.0.0.1:5433/pdv_local"
											/>
											<p className="text-xs text-muted-foreground">
												Banco local deste terminal (não é o Postgres da API).
												Padrão: postgresql://pdv:pdv@127.0.0.1:5433/pdv_local
											</p>
										</div>
										<div className="space-y-2 sm:col-span-2">
											<Label htmlFor="api_url">URL da API</Label>
											<Input
												id="api_url"
												value={config.api_url ?? ""}
												onChange={(e) => set("api_url", e.target.value)}
											/>
										</div>
										<div className="space-y-2 sm:col-span-2">
											<Label htmlFor="pdv_api_key">API key do PDV</Label>
											<Input
												id="pdv_api_key"
												type="password"
												autoComplete="off"
												value={config.pdv_api_key ?? ""}
												onChange={(e) => set("pdv_api_key", e.target.value)}
												placeholder="pdv_…"
											/>
											<p className="text-xs text-muted-foreground">
												Gere na retaguarda (Configurações → Terminais PDV) e cole
												aqui. Substitui o login na nuvem para sync; o operador
												loga com usuário/senha local. Só 1 instância por key.
											</p>
											<div className="flex flex-wrap gap-2">
												<Button
													type="button"
													variant="secondary"
													size="sm"
													disabled={loading}
													onClick={() => void autenticarDevice()}
												>
													Validar API key
												</Button>
												<Button
													type="button"
													variant="outline"
													size="sm"
													disabled={loading}
													onClick={() => void autenticarDevice(true)}
												>
													Forçar (desconecta outra instância)
												</Button>
											</div>
										</div>
									</CardContent>
								</Card>

								<Card>
									<CardHeader>
										<CardTitle>POS na LAN</CardTitle>
									</CardHeader>
									<CardContent className="grid gap-4 sm:grid-cols-2">
										<div className="space-y-2">
											<Label htmlFor="lan_habilitada">
												Expor API para o POS
											</Label>
											<Select
												id="lan_habilitada"
												value={config.lan_habilitada ?? "1"}
												onChange={(e) => set("lan_habilitada", e.target.value)}
												disabled={modoSecundario}
											>
												<option value="1">Sim</option>
												<option value="0">Não</option>
											</Select>
										</div>
										<div className="space-y-2">
											<Label htmlFor="lan_porta">Porta</Label>
											<Input
												id="lan_porta"
												type="number"
												min={1}
												value={config.lan_porta ?? "5050"}
												onChange={(e) => set("lan_porta", e.target.value)}
												disabled={modoSecundario}
											/>
										</div>
										<p className="sm:col-span-2 text-xs text-muted-foreground">
											{modoSecundario
												? "PDV secundário não expõe API LAN — o POS e outros terminais apontam para o principal."
												: statusLan?.ouvindo
													? `API LAN ouvindo em 0.0.0.0:${statusLan.porta}. POS e PDVs secundários: ${
															(statusLan.ips ?? []).length
																? statusLan.ips
																		.map(
																			(ip) => `http://${ip}:${statusLan.porta}`,
																		)
																		.join(", ")
																: "nenhum IP de rede detectado"
														}. No emulador use 10.0.2.2.`
													: `API LAN não está ouvindo${
															statusLan?.erro || statusLan?.motivo
																? ` — ${statusLan.erro ?? statusLan.motivo}`
																: ""
														}. Salve as configurações ou reinicie a API.`}
										</p>
										{!modoSecundario ? (
											<div className="sm:col-span-2">
												<Button
													type="button"
													variant="outline"
													disabled={testando === "lan"}
													onClick={() => void reiniciarLan()}
												>
													{testando === "lan"
														? "Reiniciando…"
														: "Reiniciar API LAN"}
												</Button>
											</div>
										) : null}
										{!modoSecundario && conexoesQrPos.length > 0 ? (
											<div className="sm:col-span-2 space-y-3 rounded-md border bg-secondary/30 p-3">
												<div className="flex items-center gap-2">
													<QrCode className="size-5" />
													<div>
														<p className="text-sm font-medium">
															Conectar maquininha POS
														</p>
														<p className="text-xs text-muted-foreground">
															No POS, toque em “Ler QR do PDV” e depois
															entre com seu usuário. O QR não contém senha
															nem token.
														</p>
													</div>
												</div>
												<div className="grid gap-3 sm:grid-cols-2">
													{conexoesQrPos.map((conexao) => (
														<div
															key={conexao.url}
															className="flex flex-col items-center gap-2 rounded-md border bg-white p-3 text-black"
														>
															<img
																src={`data:image/svg+xml,${encodeURIComponent(
																	conexao.svg,
																)}`}
																alt={`QR para conectar em ${conexao.url}`}
																className="size-44"
															/>
															<p className="break-all font-mono text-xs">
																{conexao.url}
															</p>
														</div>
													))}
												</div>
											</div>
										) : null}
									</CardContent>
								</Card>

								<Card>
									<CardHeader>
										<CardTitle>NFC-e (retaguarda)</CardTitle>
									</CardHeader>
									<CardContent className="grid gap-4 sm:grid-cols-2">
										<div className="space-y-1">
											<p className="text-xs text-muted-foreground">
												Certificado
											</p>
											<p className="text-sm">
												{statusFiscal?.apelido || "Não sincronizado"}
											</p>
										</div>
										<div className="space-y-1">
											<p className="text-xs text-muted-foreground">Validade</p>
											<p className="text-sm">
												{formatarDataCurta(statusFiscal?.validade)}
											</p>
										</div>
										<div className="space-y-1">
											<p className="text-xs text-muted-foreground">Série</p>
											<p className="text-sm">{statusFiscal?.serie ?? "—"}</p>
										</div>
										<div className="space-y-1">
											<p className="text-xs text-muted-foreground">
												Próximo número
											</p>
											<p className="text-sm">
												{statusFiscal?.proximoNumero ?? "—"}
											</p>
										</div>
										<div className="space-y-1 sm:col-span-2">
											<p className="text-xs text-muted-foreground">
												Última sync
											</p>
											<p className="text-sm">
												{formatarDataCurta(statusFiscal?.ultimaSync)}
											</p>
										</div>
										{statusFiscal?.erro ? (
											<p className="sm:col-span-2 text-sm text-destructive">
												{statusFiscal.erro}
											</p>
										) : null}
										<p className="sm:col-span-2 text-xs text-muted-foreground">
											Este terminal precisa estar cadastrado no retaguarda com o
											mesmo número do PDV e série NFC-e própria. O certificado
											A1 é baixado automaticamente.
										</p>
										{!modoSecundario ? (
											<div className="sm:col-span-2 flex flex-wrap items-end gap-2">
												<div className="space-y-1">
													<Label htmlFor="nfce_proximo_numero">
														Definir próximo número
													</Label>
													<Input
														id="nfce_proximo_numero"
														inputMode="numeric"
														className="w-36"
														value={proximoNumeroNfce}
														placeholder={
															statusFiscal?.proximoNumero != null
																? String(statusFiscal.proximoNumero)
																: "1"
														}
														onChange={(e) =>
															setProximoNumeroNfce(
																e.target.value.replace(/\D/g, ""),
															)
														}
													/>
												</div>
												<Button
													type="button"
													variant="outline"
													disabled={testando === "fiscal-numero"}
													onClick={() => void gravarProximoNumeroNfce()}
												>
													{testando === "fiscal-numero"
														? "Gravando…"
														: "Gravar numeração"}
												</Button>
												<Button
													type="button"
													variant="outline"
													disabled={testando === "fiscal"}
													onClick={() => void buscarFiscalRetaguarda()}
												>
													{testando === "fiscal"
														? "Buscando…"
														: "Buscar do retaguarda"}
												</Button>
											</div>
										) : null}
									</CardContent>
								</Card>
							</>
						)}

						{aba === "atualizar" && (
							<Card>
								<CardHeader>
									<CardTitle>Atualizar sistema</CardTitle>
								</CardHeader>
								<CardContent className="grid gap-4 sm:grid-cols-2">
									<div className="space-y-1">
										<p className="text-xs text-muted-foreground">
											Versão instalada
										</p>
										<p className="text-sm font-medium">
											{statusUpdate?.local || "—"}
										</p>
									</div>
									<div className="space-y-1">
										<p className="text-xs text-muted-foreground">
											Versão disponível
										</p>
										<p className="text-sm font-medium">
											{statusUpdate?.remoto || "—"}
										</p>
									</div>
									<div className="space-y-1 sm:col-span-2">
										<p className="text-xs text-muted-foreground">Status</p>
										<p className="text-sm">
											{statusUpdate == null
												? "Não foi possível consultar o status de atualização."
												: statusUpdate.disponivel
													? `Nova versão ${statusUpdate.remoto} disponível.`
													: statusUpdate.remoto
														? "PDV atualizado."
														: statusUpdate.erroConsulta
															? `Nenhuma versão remota encontrada (${statusUpdate.erroConsulta}).`
															: "Nenhuma versão remota encontrada (verifique a URL da API e a conexão)."}
										</p>
									</div>
									<div className="space-y-1 sm:col-span-2">
										<p className="text-xs text-muted-foreground">
											Última verificação
										</p>
										<p className="text-sm">
											{formatarDataCurta(
												statusUpdate?.updateCheckEm ?? undefined,
											)}
										</p>
									</div>
									{statusUpdate?.artifact ? (
										<div className="space-y-1 sm:col-span-2">
											<p className="text-xs text-muted-foreground">
												Artefato
											</p>
											<p className="text-sm break-all">
												{statusUpdate.artifact}
											</p>
										</div>
									) : null}
									<div className="sm:col-span-2 flex flex-wrap items-center gap-2">
										<Button
											type="button"
											disabled={testando !== null}
											onClick={() => void verificarAtualizarSistema()}
										>
											<RefreshCw className="size-4" />
											{testando === "update"
												? "Verificando…"
												: statusUpdate?.disponivel
													? "Atualizar agora"
													: "Verificar atualização"}
										</Button>
										<p className="text-xs text-muted-foreground">
											Consulta a API, compara com a versão local e, se houver
											nova versão no Windows instalado, baixa e instala o Setup.
										</p>
									</div>
								</CardContent>
							</Card>
						)}

						{msg && <p className="text-sm">{msg}</p>}
					</div>
				</div>
			</div>

			<FunctionBar
				actions={[
					{
						key: "salvar",
						label: "Salvar",
						hotkey: "F5",
						variant: "default",
						onClick: () => void salvar(),
						disabled: loading,
					},
					{
						key: "voltar",
						label: "Voltar",
						hotkey: "Escape",
						variant: "outline",
						onClick: () => navigate(-1),
					},
				]}
			/>
		</div>
	);
}
