"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AlertaVencimentoCertificado } from "@/components/alerta-vencimento-certificado";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NFE_STATUS, NFE_STATUS_LABELS } from "@/constants/nfe-status";
import { isProvedorSefinNacional } from "@/constants/nfse-emissao";
import { useTituloAba } from "@/hooks/use-titulo-aba";
import { useEmpresa } from "@/provider/empresa-provider";
import { nfseConfiguracaoService } from "@/services/nfse-configuracao.service";
import {
	baixarDanfseNfse,
	buscarNfsePorId,
	cancelarNfse,
	consultarNfsePorRps,
	substituirNfse,
} from "@/services/nfse-emissao.service";
import { PageContainer } from "../../components/page-container";
import { AvisoAmbienteNfse } from "../components/aviso-ambiente-nfse";
import { CardErroNfse } from "../components/card-erro-nfse";
import { ResumoTomadorNfse } from "../components/resumo-tomador-nfse";

function extrairProtocolo(mensagem?: string | null): string | null {
	if (!mensagem) return null;
	const match = mensagem.match(/Protocolo:\s*([^\s.]+)/i);
	return match?.[1]?.trim() || null;
}

function extrairDetalhesErroNfse(mensagem?: string | null): {
	codigo: string | null;
	motivo: string;
	instrucao: string | null;
} {
	const texto = (mensagem ?? "").trim();
	if (!texto) {
		return { codigo: null, motivo: "—", instrucao: null };
	}

	const matchColchete = texto.match(/^\[([A-Za-z0-9_-]+)\]\s*([\s\S]*)$/);
	const matchCodigoInline = texto.match(
		/\b(E\d{3,4}|CERTIFICADO_MTLS|HTTP_\d{3}|REDE_COM_DPS|REDE|ADAPTER)\b/,
	);
	const codigo = matchColchete?.[1] ?? matchCodigoInline?.[1] ?? null;
	const motivo = (matchColchete?.[2] ?? texto).trim() || texto;

	let instrucao: string | null = null;
	if (codigo === "CERTIFICADO_MTLS") {
		instrucao =
			"Verifique em Configurações → Certificados se o certificado A1 é ICP-Brasil, está dentro da validade, pertence ao CNPJ prestador e possui a finalidade 'Autenticação Cliente'.";
	} else if (codigo === "E050" || /E050/i.test(texto)) {
		instrucao =
			"O número da DPS já foi utilizado anteriormente. Use 'Retransmitir' na listagem para reservar automaticamente o próximo número ou avance o número da série em Configurações → NFS-e.";
	} else if (codigo === "HTTP_404") {
		instrucao =
			"Em Configurações → NFS-e, deixe o campo 'URL base (override)' em branco para usar o endereço oficial da Sefin Nacional do ambiente selecionado.";
	} else if (codigo === "REDE" || codigo === "REDE_COM_DPS") {
		instrucao =
			"Verifique se o container nfse-gateway está ativo e com acesso à internet/Sefin Nacional, ou clique em 'Consultar status DPS' para verificar se a nota foi processada.";
	} else if (codigo === "E1235") {
		instrucao =
			"Rejeição de estrutura/schema XML da DPS (NT 009). Confira os campos fiscais do serviço (cTribNac, cNBS e cIndOp) e reconstrua o container nfse-gateway se necessário.";
	}

	return { codigo, motivo, instrucao };
}

function notaEhDps(nota: {
	mensagemtransmissaonfe?: string | null;
	dadosimportacao?: {
		modo?: string;
		protocolo?: string | null;
		idDps?: string | null;
	} | null;
}): boolean {
	if (nota.dadosimportacao?.modo === "dps") return true;
	if (nota.dadosimportacao?.protocolo) return true;
	if (nota.dadosimportacao?.idDps) return true;
	const msg = nota.mensagemtransmissaonfe ?? "";
	return /dps|protocolo|ambiente nacional|sefin/i.test(msg);
}

export default function DetalheNfsePage() {
	const params = useParams<{ id: string }>();
	const queryClient = useQueryClient();
	const { empresa } = useEmpresa();
	const [motivoCancelamento, setMotivoCancelamento] = useState("");
	const [idNotaSubstituta, setIdNotaSubstituta] = useState("");
	const [motivoSubstituicao, setMotivoSubstituicao] = useState("");
	const [erroOperacao, setErroOperacao] = useState<{
		titulo: string;
		motivo: string;
	} | null>(null);

	const { data, isLoading } = useQuery({
		queryKey: ["nfse-detalhe", params.id],
		queryFn: () => buscarNfsePorId(params.id),
	});

	const { data: nfseConfig } = useQuery({
		queryKey: ["nfse-configuracao", empresa?.id],
		queryFn: () => nfseConfiguracaoService.buscar(empresa!.id),
		enabled: Boolean(empresa?.id),
	});

	useTituloAba(
		data?.notaFiscal?.numeronfse ??
			(data?.notaFiscal?.numeronotafiscal
				? `${data.notaFiscal.serie ?? ""}-${data.notaFiscal.numeronotafiscal}`
				: undefined),
	);

	const danfseMutation = useMutation({
		mutationFn: () => baixarDanfseNfse(params.id),
		onSuccess: (blob) => {
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = `danfse-${params.id}.pdf`;
			link.click();
			URL.revokeObjectURL(url);
		},
		onError: (erro: Error) => {
			toast.error(erro.message || "Falha ao baixar o DANFSe");
		},
	});

	const cancelarMutation = useMutation({
		mutationFn: () => cancelarNfse(params.id, motivoCancelamento),
		onSuccess: (resultado) => {
			if (resultado.pendente) {
				toast.info(
					resultado.protocolo
						? `Cancelamento recebido. Protocolo: ${resultado.protocolo}`
						: "Cancelamento aguardando validação do ambiente nacional",
				);
			} else {
				toast.success("NFS-e cancelada");
			}
			queryClient.invalidateQueries({ queryKey: ["nfse-detalhe", params.id] });
		},
		onError: (error: Error) => {
			setErroOperacao({ titulo: "Erro ao cancelar", motivo: error.message });
			toast.error(error.message);
		},
	});

	const substituirMutation = useMutation({
		mutationFn: () =>
			substituirNfse(params.id, {
				idnotafiscalsubstituta: idNotaSubstituta,
				motivo: motivoSubstituicao,
			}),
		onSuccess: (resultado) => {
			if (resultado.pendente) {
				toast.info(
					resultado.protocolo
						? `Substituição recebida. Protocolo: ${resultado.protocolo}`
						: "Substituição aguardando validação do ambiente nacional",
				);
			} else {
				toast.success("NFS-e substituída (original cancelada)");
			}
			queryClient.invalidateQueries({ queryKey: ["nfse-detalhe", params.id] });
		},
		onError: (error: Error) => {
			setErroOperacao({ titulo: "Erro ao substituir", motivo: error.message });
			toast.error(error.message);
		},
	});

	const consultarMutation = useMutation({
		mutationFn: () => consultarNfsePorRps(params.id),
		onSuccess: (resultado) => {
			if (resultado.status === NFE_STATUS.CANCELADA) {
				toast.success(
					"Cancelamento/substituição confirmado no ambiente nacional",
				);
			} else if (resultado.numeroNfse) {
				toast.success(`NFS-e ${resultado.numeroNfse} autorizada`);
			} else if (resultado.pendente) {
				toast.info(
					resultado.protocolo
						? `Aguardando processamento. Protocolo: ${resultado.protocolo}`
						: "Ainda em processamento no ambiente nacional",
				);
			} else {
				toast.success(
					resultado.modo === "dps"
						? "Consulta DPS realizada"
						: "Consulta RPS realizada",
				);
			}
			queryClient.invalidateQueries({ queryKey: ["nfse-detalhe", params.id] });
		},
		onError: (error: Error) => {
			setErroOperacao({ titulo: "Erro na consulta", motivo: error.message });
			toast.error(error.message);
		},
	});

	if (isLoading) {
		return (
			<PageContainer>
				<p className="px-4 text-muted-foreground">Carregando...</p>
			</PageContainer>
		);
	}

	if (!data) {
		return (
			<PageContainer>
				<p className="px-4 text-muted-foreground">NFS-e não encontrada</p>
			</PageContainer>
		);
	}

	const nota = data.notaFiscal;
	const autorizada = nota.status === NFE_STATUS.AUTORIZADA;
	const cancelada = nota.status === NFE_STATUS.CANCELADA;
	const pendente = nota.status === NFE_STATUS.PENDENTE;
	const modoDps = notaEhDps(nota);
	const sefin = isProvedorSefinNacional(nfseConfig?.provedor);
	const chaveAcesso = (nota.codigoautenticidadenfse ?? "").replace(/\D/g, "");
	const idDps = nota.dadosimportacao?.idDps?.trim() || null;
	const protocolo =
		nota.dadosimportacao?.protocolo?.trim() ||
		nota.dadosimportacao?.protocoloCancelamento?.trim() ||
		nota.dadosimportacao?.protocoloSubstituicao?.trim() ||
		extrairProtocolo(nota.mensagemtransmissaonfe);
	const eventoPendente =
		autorizada &&
		Boolean(
			nota.dadosimportacao?.protocoloCancelamento ||
				nota.dadosimportacao?.protocoloSubstituicao,
		);
	const mensagemPendenteDps =
		(pendente || eventoPendente) &&
		modoDps &&
		Boolean(nota.mensagemtransmissaonfe || protocolo || idDps);
	const mensagemRejeicao =
		nota.mensagemtransmissaonfe && !autorizada && !mensagemPendenteDps;
	const detalhesRejeicao = extrairDetalhesErroNfse(nota.mensagemtransmissaonfe);
	const detalhesErroOperacao = erroOperacao
		? extrairDetalhesErroNfse(erroOperacao.motivo)
		: null;

	return (
		<PageContainer>
			<main className="flex flex-col gap-6 py-4 px-4 max-w-3xl">
				<AlertaVencimentoCertificado />
				<header className="flex flex-wrap items-start justify-between gap-3">
					<div>
						<h1 className="text-2xl font-bold">
							NFS-e {nota.numeronfse ?? "—"}
						</h1>
						<p className="text-muted-foreground text-sm">
							{modoDps ? "DPS" : "RPS"} {nota.serie}-{nota.numeronotafiscal} ·{" "}
							{NFE_STATUS_LABELS[nota.status ?? 90]}
						</p>
					</div>
					<AvisoAmbienteNfse ambiente={nota.tipoambientenfe} />
				</header>

				{erroOperacao && detalhesErroOperacao ? (
					<CardErroNfse
						titulo={erroOperacao.titulo}
						motivo={detalhesErroOperacao.motivo}
						codigo={detalhesErroOperacao.codigo}
						instrucao={detalhesErroOperacao.instrucao}
					/>
				) : null}

				{mensagemPendenteDps ? (
					<div className="rounded-md border border-dashed bg-muted/40 p-4 text-sm space-y-1">
						<p className="font-medium">
							{eventoPendente
								? "Evento DPS recebido — aguardando processamento"
								: "DPS pendente de confirmação no ambiente nacional"}
						</p>
						{idDps ? (
							<p>
								<span className="text-muted-foreground">Id DPS:</span>{" "}
								<span className="font-mono break-all">{idDps}</span>
							</p>
						) : null}
						{protocolo ? (
							<p>
								<span className="text-muted-foreground">Protocolo:</span>{" "}
								<span className="font-mono">{protocolo}</span>
							</p>
						) : null}
						{nota.mensagemtransmissaonfe ? (
							<p className="text-amber-700 dark:text-amber-400 whitespace-pre-wrap">
								{nota.mensagemtransmissaonfe}
							</p>
						) : null}
						<p className="text-muted-foreground">
							Use &quot;Consultar status DPS&quot; para atualizar após o
							processamento no ambiente nacional.
						</p>
					</div>
				) : null}

				{mensagemRejeicao && nota.mensagemtransmissaonfe ? (
					<CardErroNfse
						titulo="NFS-e rejeitada"
						motivo={detalhesRejeicao.motivo}
						codigo={detalhesRejeicao.codigo}
						instrucao={detalhesRejeicao.instrucao}
					/>
				) : null}

				<ResumoTomadorNfse nota={nota} />

				<section className="space-y-2 text-sm">
					<p>
						<span className="text-muted-foreground">Total:</span> R${" "}
						{parseFloat(nota.valortotalnota ?? "0").toLocaleString("pt-BR", {
							minimumFractionDigits: 2,
						})}
					</p>
					{chaveAcesso.length === 50 ? (
						<p>
							<span className="text-muted-foreground">
								Chave de acesso (50 dígitos):
							</span>{" "}
							<span className="font-mono break-all">{chaveAcesso}</span>
						</p>
					) : nota.codigoautenticidadenfse ? (
						<p>
							<span className="text-muted-foreground">Verificação:</span>{" "}
							{nota.codigoautenticidadenfse}
						</p>
					) : null}
					{idDps ? (
						<p>
							<span className="text-muted-foreground">Id DPS:</span>{" "}
							<span className="font-mono break-all">{idDps}</span>
						</p>
					) : null}
					{nota.linknfse ? (
						<p>
							<a
								href={nota.linknfse}
								target="_blank"
								rel="noopener noreferrer"
								className="text-primary underline"
							>
								Abrir NFS-e no portal
							</a>
						</p>
					) : null}
				</section>

				<section>
					<h2 className="font-semibold mb-2">Itens</h2>
					<ul className="space-y-1 text-sm">
						{data.itens.map((item) => (
							<li key={item.id}>
								{item.descricao} — {item.quantidade} × R${" "}
								{parseFloat(item.precounitario).toFixed(2)}
							</li>
						))}
					</ul>
				</section>

				<div className="flex flex-wrap gap-2">
					<Button variant="outline" asChild>
						<Link href="/nota-fiscal-servico">Voltar</Link>
					</Button>
					{autorizada ||
					cancelada ||
					nota.status === NFE_STATUS.CANCELADA_FORA_PRAZO ? (
						<Button
							variant="secondary"
							onClick={() => danfseMutation.mutate()}
							disabled={danfseMutation.isPending}
						>
							{danfseMutation.isPending ? "Gerando DANFSe..." : "Baixar DANFSe"}
						</Button>
					) : null}
					{!cancelada && (pendente || eventoPendente || !autorizada) ? (
						<Button
							variant="secondary"
							onClick={() => {
								setErroOperacao(null);
								consultarMutation.mutate();
							}}
							disabled={consultarMutation.isPending}
						>
							{consultarMutation.isPending
								? "Consultando..."
								: modoDps
									? "Consultar status DPS"
									: "Consultar RPS"}
						</Button>
					) : null}
					{autorizada && !eventoPendente ? (
						<div className="flex flex-col gap-4 w-full">
							<div className="flex flex-col gap-2 w-full sm:w-auto">
								<Input
									placeholder="Motivo cancelamento (mín. 15 caracteres)"
									value={motivoCancelamento}
									onChange={(e) => setMotivoCancelamento(e.target.value)}
								/>
								<Button
									variant="destructive"
									onClick={() => cancelarMutation.mutate()}
									disabled={
										cancelarMutation.isPending || motivoCancelamento.length < 15
									}
								>
									Cancelar NFS-e
								</Button>
							</div>
							{modoDps && !sefin ? (
								<div className="flex flex-col gap-2 w-full sm:max-w-md border-t pt-4">
									<p className="text-sm font-medium">Substituição DPS</p>
									<Input
										placeholder="ID da NFS-e substituta (UUID)"
										value={idNotaSubstituta}
										onChange={(e) => setIdNotaSubstituta(e.target.value)}
									/>
									<Input
										placeholder="Motivo da substituição (mín. 15 caracteres)"
										value={motivoSubstituicao}
										onChange={(e) => setMotivoSubstituicao(e.target.value)}
									/>
									<Button
										variant="outline"
										onClick={() => substituirMutation.mutate()}
										disabled={
											substituirMutation.isPending ||
											motivoSubstituicao.length < 15 ||
											idNotaSubstituta.length < 36
										}
									>
										Substituir NFS-e
									</Button>
								</div>
							) : null}
						</div>
					) : null}
				</div>
			</main>
		</PageContainer>
	);
}
