"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { useCtributariaConfiguracao } from "@/hooks/use-ctributaria";
import { formatDateTimeBrasilia } from "@/lib/date";
import {
	type CtributariaConfiguracaoFormData,
	ctributariaConfiguracaoFormSchema,
} from "@/schemas/ctributaria.schema";

function mensagemErroApi(erro: unknown): string {
	if (axios.isAxiosError(erro)) {
		const data = erro.response?.data as
			| { error?: string; message?: string }
			| undefined;
		if (data?.error) return data.error;
		if (data?.message) return data.message;
		if (erro.message) return erro.message;
	}
	if (erro instanceof Error) return erro.message;
	return "Erro desconhecido";
}

type CtributariaIntegracaoSectionProps = {
	idempresa: string;
};

export function CtributariaIntegracaoSection({
	idempresa,
}: CtributariaIntegracaoSectionProps) {
	const {
		configuracao,
		carregandoConfiguracao,
		diagnostico,
		carregandoDiagnostico,
		recarregarDiagnostico,
		salvar,
		salvando,
		testarConexao,
		testandoConexao,
		dispararEnvio,
		enviando,
		sincronizarLotes,
		sincronizandoLotes,
	} = useCtributariaConfiguracao(idempresa);

	const form = useForm<CtributariaConfiguracaoFormData>({
		resolver: zodResolver(ctributariaConfiguracaoFormSchema),
		defaultValues: {
			habilitado: false,
			ambiente: "homologacao",
			login: "",
			secret: "",
			aud: "",
			formatoauthheader: "raw",
			bloquearalteracaomanual: true,
			desvincularidtaxaufnaaprovacao: false,
			habilitarclassificacaomercadologica: false,
			frequenciareenvioperiodico: "mensal",
			modoenvionovos: "diario",
			horariobuscalotes: "06:00",
		},
	});

	useEffect(() => {
		if (!configuracao) return;
		form.reset({
			habilitado: configuracao.habilitado,
			ambiente: configuracao.ambiente,
			login: configuracao.login ?? "",
			secret: "",
			aud: configuracao.aud ?? "",
			formatoauthheader: configuracao.formatoauthheader ?? "raw",
			bloquearalteracaomanual: configuracao.bloquearalteracaomanual,
			desvincularidtaxaufnaaprovacao:
				configuracao.desvincularidtaxaufnaaprovacao,
			habilitarclassificacaomercadologica:
				configuracao.habilitarclassificacaomercadologica,
			frequenciareenvioperiodico:
				configuracao.frequenciareenvioperiodico ?? "mensal",
			modoenvionovos: configuracao.modoenvionovos ?? "diario",
			horariobuscalotes: configuracao.horariobuscalotes ?? "06:00",
		});
	}, [configuracao, form]);

	const ambienteAtual = form.watch("ambiente");

	const handleSalvar = form.handleSubmit(async (dados) => {
		try {
			await salvar({
				idempresa,
				habilitado: dados.habilitado,
				ambiente: dados.ambiente,
				login: dados.login.trim(),
				secret: dados.secret.trim() ? dados.secret.trim() : undefined,
				aud: dados.aud.trim() ? dados.aud.trim() : null,
				formatoauthheader: dados.formatoauthheader,
				bloquearalteracaomanual: dados.bloquearalteracaomanual,
				desvincularidtaxaufnaaprovacao: dados.desvincularidtaxaufnaaprovacao,
				habilitarclassificacaomercadologica:
					dados.habilitarclassificacaomercadologica,
				frequenciareenvioperiodico: dados.frequenciareenvioperiodico,
				modoenvionovos: dados.modoenvionovos,
				horariobuscalotes: dados.horariobuscalotes,
			});
			toast.success("Configuração CTributária salva com sucesso");
			form.setValue("secret", "");
		} catch (erro) {
			toast.error("Não foi possível salvar a configuração", {
				description: mensagemErroApi(erro),
			});
		}
	});

	const handleTestarConexao = async () => {
		try {
			const res = await testarConexao();
			toast.success(res.mensagem || "Conexão com CTributária validada");
		} catch (erro) {
			toast.error("Falha ao testar conexão", {
				description: mensagemErroApi(erro),
			});
		}
	};

	const handleEnviar = async (
		tipo: "CARGA_INICIAL" | "MANUAL" | "HOMOLOGACAO_5_2",
		rotulo: string,
	) => {
		try {
			const envio = await dispararEnvio(tipo);
			toast.success(`${rotulo} concluído`, {
				description: `Enviados: ${envio.itensenviados} / ${envio.totalitens} (inválidos: ${envio.itensinvalidos})`,
			});
		} catch (erro) {
			toast.error(`Erro ao executar ${rotulo.toLowerCase()}`, {
				description: mensagemErroApi(erro),
			});
		}
	};

	const handleBuscarLotes = async () => {
		try {
			const res = await sincronizarLotes();
			toast.success("Sincronização de lotes concluída", {
				description: `${res.lotesProcessados} lote(s) processado(s).`,
			});
		} catch (erro) {
			toast.error("Erro ao buscar lotes", {
				description: mensagemErroApi(erro),
			});
		}
	};

	if (carregandoConfiguracao) {
		return <p className="text-sm text-muted-foreground">Carregando...</p>;
	}

	const ocupado = salvando || testandoConexao || enviando || sincronizandoLotes;

	return (
		<div className="space-y-6">
			<Card>
				<CardHeader className="flex flex-row items-center justify-between gap-4">
					<div>
						<CardTitle>Diagnóstico Pré-Envio</CardTitle>
						<CardDescription>
							Resumo da base de produtos da empresa antes do envio à CTributária
						</CardDescription>
					</div>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => void recarregarDiagnostico()}
						disabled={carregandoDiagnostico}
					>
						Atualizar
					</Button>
				</CardHeader>
				<CardContent>
					{carregandoDiagnostico ? (
						<p className="text-sm text-muted-foreground">
							Carregando diagnóstico...
						</p>
					) : diagnostico ? (
						<div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
							<div className="rounded-md border p-3">
								<p className="text-xs text-muted-foreground">Ativos</p>
								<p className="text-xl font-semibold">{diagnostico.ativos}</p>
							</div>
							<div className="rounded-md border p-3">
								<p className="text-xs text-muted-foreground">
									Elegíveis (12m)
								</p>
								<p className="text-xl font-semibold">
									{diagnostico.elegiveis12Meses}
								</p>
							</div>
							<div className="rounded-md border p-3">
								<p className="text-xs text-muted-foreground">Pendentes</p>
								<p className="text-xl font-semibold">
									{diagnostico.pendentesEnvio}
								</p>
							</div>
							<div className="rounded-md border p-3">
								<p className="text-xs text-muted-foreground">Sem código</p>
								<p className="text-xl font-semibold">{diagnostico.semCodigo}</p>
							</div>
							<div className="rounded-md border p-3">
								<p className="text-xs text-muted-foreground">Sem NCM</p>
								<p className="text-xl font-semibold">{diagnostico.semNcm}</p>
							</div>
							<div className="rounded-md border p-3">
								<p className="text-xs text-muted-foreground">
									Sem EAN / SEMGTIN
								</p>
								<p className="text-xl font-semibold">
									{diagnostico.semEanOuSemGtin}
								</p>
							</div>
							<div className="rounded-md border p-3">
								<p className="text-xs text-muted-foreground">Bloqueados</p>
								<p className="text-xl font-semibold">
									{diagnostico.bloqueadosCtributaria}
								</p>
							</div>
						</div>
					) : (
						<p className="text-sm text-muted-foreground">
							Diagnóstico indisponível.
						</p>
					)}
				</CardContent>
			</Card>

			<form onSubmit={handleSalvar} className="space-y-6">
				<FieldGroup>
					<FieldSet>
						<FieldLegend>Integração CTributária (API V5)</FieldLegend>
						<p className="text-sm text-muted-foreground -mt-2 mb-4">
							Configure as credenciais e políticas de envio, revisão e bloqueio
							tributário da empresa.
						</p>

						{configuracao && (
							<div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-3 text-xs">
								<Badge
									variant={configuracao.habilitado ? "default" : "secondary"}
								>
									{configuracao.habilitado ? "Habilitada" : "Desabilitada"}
								</Badge>
								<Badge variant="outline">
									Ambiente:{" "}
									{configuracao.ambiente === "producao"
										? "Produção"
										: "Homologação"}
								</Badge>
								<Badge
									variant={configuracao.possuiSecret ? "default" : "secondary"}
								>
									{configuracao.possuiSecret
										? "Secret configurada"
										: "Secret pendente"}
								</Badge>
								<Badge
									variant={configuracao.tokenValido ? "default" : "secondary"}
								>
									{configuracao.tokenValido ? "Token válido" : "Sem token ativo"}
								</Badge>
								{configuracao.ultimabuscalotesem && (
									<span className="text-muted-foreground">
										Última busca de lotes:{" "}
										{formatDateTimeBrasilia(configuracao.ultimabuscalotesem)}
									</span>
								)}
								{configuracao.ultimoerro && (
									<span className="text-destructive">
										Último erro: {configuracao.ultimoerro}
									</span>
								)}
							</div>
						)}

						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<Controller
								control={form.control}
								name="ambiente"
								render={({ field }) => (
									<Field>
										<FieldLabel htmlFor="ctrib-ambiente">Ambiente</FieldLabel>
										<Select value={field.value} onValueChange={field.onChange}>
											<SelectTrigger id="ctrib-ambiente" className="w-full">
												<SelectValue placeholder="Selecione o ambiente" />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="homologacao">Homologação</SelectItem>
												<SelectItem value="producao">Produção</SelectItem>
											</SelectContent>
										</Select>
									</Field>
								)}
							/>

							<Controller
								control={form.control}
								name="formatoauthheader"
								render={({ field }) => (
									<Field>
										<FieldLabel htmlFor="ctrib-auth-header">
											Formato Authorization Header
										</FieldLabel>
										<Select value={field.value} onValueChange={field.onChange}>
											<SelectTrigger id="ctrib-auth-header" className="w-full">
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="raw">Raw (token direto)</SelectItem>
												<SelectItem value="bearer">Bearer &lt;token&gt;</SelectItem>
											</SelectContent>
										</Select>
									</Field>
								)}
							/>

							<Field data-invalid={!!form.formState.errors.login}>
								<FieldLabel htmlFor="ctrib-login">Login</FieldLabel>
								<Input
									id="ctrib-login"
									autoComplete="off"
									placeholder="Login fornecido pela CTributária"
									{...form.register("login")}
								/>
								<FieldError
									errors={
										form.formState.errors.login
											? [form.formState.errors.login]
											: []
									}
								/>
							</Field>

							<Field data-invalid={!!form.formState.errors.secret}>
								<FieldLabel htmlFor="ctrib-secret">
									Secret{" "}
									{configuracao?.possuiSecret && (
										<span className="font-normal text-muted-foreground">
											(já configurada — preencha apenas para substituir)
										</span>
									)}
								</FieldLabel>
								<Input
									id="ctrib-secret"
									type="password"
									autoComplete="new-password"
									placeholder={
										configuracao?.possuiSecret
											? "••••••••••••"
											: "Informe a secret da API"
									}
									{...form.register("secret")}
								/>
								<FieldError
									errors={
										form.formState.errors.secret
											? [form.formState.errors.secret]
											: []
									}
								/>
							</Field>

							<Field data-invalid={!!form.formState.errors.aud}>
								<FieldLabel htmlFor="ctrib-aud">
									AUD{" "}
									<span className="font-normal text-muted-foreground">
										(opcional)
									</span>
								</FieldLabel>
								<Input
									id="ctrib-aud"
									autoComplete="off"
									placeholder="Opcional"
									{...form.register("aud")}
								/>
								<FieldError
									errors={
										form.formState.errors.aud
											? [form.formState.errors.aud]
											: []
									}
								/>
							</Field>

							<Field data-invalid={!!form.formState.errors.horariobuscalotes}>
								<FieldLabel htmlFor="ctrib-horario">
									Horário da busca diária de lotes
								</FieldLabel>
								<Input
									id="ctrib-horario"
									placeholder="06:00"
									maxLength={5}
									{...form.register("horariobuscalotes")}
								/>
								<FieldError
									errors={
										form.formState.errors.horariobuscalotes
											? [form.formState.errors.horariobuscalotes]
											: []
									}
								/>
							</Field>

							<Controller
								control={form.control}
								name="frequenciareenvioperiodico"
								render={({ field }) => (
									<Field>
										<FieldLabel htmlFor="ctrib-freq">
											Frequência de reenvio periódico
										</FieldLabel>
										<Select value={field.value} onValueChange={field.onChange}>
											<SelectTrigger id="ctrib-freq" className="w-full">
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="semanal">Semanal</SelectItem>
												<SelectItem value="quinzenal">Quinzenal</SelectItem>
												<SelectItem value="mensal">Mensal</SelectItem>
											</SelectContent>
										</Select>
									</Field>
								)}
							/>

							<Controller
								control={form.control}
								name="modoenvionovos"
								render={({ field }) => (
									<Field>
										<FieldLabel htmlFor="ctrib-modo-novos">
											Modo de envio de novos produtos
										</FieldLabel>
										<Select value={field.value} onValueChange={field.onChange}>
											<SelectTrigger id="ctrib-modo-novos" className="w-full">
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="diario">Diário (lote)</SelectItem>
												<SelectItem value="imediato">Imediato</SelectItem>
											</SelectContent>
										</Select>
									</Field>
								)}
							/>
						</div>

						<div className="grid grid-cols-1 gap-3 md:grid-cols-2">
							<div className="flex items-center gap-3 rounded-md border p-3">
								<Controller
									control={form.control}
									name="habilitado"
									render={({ field }) => (
										<Checkbox
											id="ctrib-habilitado"
											checked={field.value}
											onCheckedChange={(v) => field.onChange(v === true)}
										/>
									)}
								/>
								<FieldLabel htmlFor="ctrib-habilitado" className="font-medium">
									Integração habilitada
								</FieldLabel>
							</div>

							<div className="flex items-center gap-3 rounded-md border p-3">
								<Controller
									control={form.control}
									name="bloquearalteracaomanual"
									render={({ field }) => (
										<Checkbox
											id="ctrib-bloquear"
											checked={field.value}
											onCheckedChange={(v) => field.onChange(v === true)}
										/>
									)}
								/>
								<FieldLabel htmlFor="ctrib-bloquear" className="font-medium">
									Bloquear alteração manual após aprovação
								</FieldLabel>
							</div>

							<div className="flex items-center gap-3 rounded-md border p-3">
								<Controller
									control={form.control}
									name="desvincularidtaxaufnaaprovacao"
									render={({ field }) => (
										<Checkbox
											id="ctrib-desvincular-taxa"
											checked={field.value}
											onCheckedChange={(v) => field.onChange(v === true)}
										/>
									)}
								/>
								<FieldLabel
									htmlFor="ctrib-desvincular-taxa"
									className="font-medium"
								>
									Desvincular Taxa UF na aprovação
								</FieldLabel>
							</div>

							<div className="flex items-center gap-3 rounded-md border p-3">
								<Controller
									control={form.control}
									name="habilitarclassificacaomercadologica"
									render={({ field }) => (
										<Checkbox
											id="ctrib-class-merc"
											checked={field.value}
											onCheckedChange={(v) => field.onChange(v === true)}
										/>
									)}
								/>
								<FieldLabel htmlFor="ctrib-class-merc" className="font-medium">
									Habilitar classificação mercadológica
								</FieldLabel>
							</div>
						</div>
					</FieldSet>
				</FieldGroup>

				<div className="flex flex-wrap items-center gap-2">
					<Button type="submit" disabled={ocupado}>
						{salvando ? "Salvando..." : "Salvar"}
					</Button>
					<Button
						type="button"
						variant="outline"
						disabled={ocupado}
						onClick={() => void handleTestarConexao()}
					>
						{testandoConexao ? "Testando..." : "Testar conexão"}
					</Button>
					<Button
						type="button"
						variant="outline"
						disabled={ocupado}
						onClick={() => void handleEnviar("CARGA_INICIAL", "Carga inicial")}
					>
						{enviando ? "Enviando..." : "Enviar carga inicial"}
					</Button>
					<Button
						type="button"
						variant="outline"
						disabled={ocupado}
						onClick={() => void handleEnviar("MANUAL", "Envio de pendentes")}
					>
						Enviar pendentes
					</Button>
					<Button
						type="button"
						variant="outline"
						disabled={ocupado}
						onClick={() => void handleBuscarLotes()}
					>
						{sincronizandoLotes ? "Buscando lotes..." : "Buscar lotes agora"}
					</Button>
					{ambienteAtual === "homologacao" && (
						<Button
							type="button"
							variant="secondary"
							disabled={ocupado}
							onClick={() =>
								void handleEnviar(
									"HOMOLOGACAO_5_2",
									"Lote de homologação 5.2",
								)
							}
						>
							Enviar lote homologação 5.2
						</Button>
					)}
				</div>
			</form>
		</div>
	);
}
