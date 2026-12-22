"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { IconEye, IconEyeOff, IconMapPin } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CHAVE_GOOGLE_MAPS_QUERY } from "@/hooks/use-chave-google-maps";
import { formatDateTimeBrasilia } from "@/lib/date";
import { limparCacheChaveGoogleMaps } from "@/lib/google-maps";
import {
	CHAVE_TESTE_GOOGLE_MAPS,
	ORIGEM_TESTE_GOOGLE_MAPS,
} from "@/lib/teste-google-maps";
import {
	type ConfiguracaoGoogleMapsForm,
	configuracaoGoogleMapsSchema,
} from "@/schemas/configuracao-google-maps";
import { configuracaoPlataformaService } from "@/services/configuracao-plataforma.service";

type StatusTeste = {
	tipo: "carregando" | "ok" | "aviso" | "erro";
	mensagem: string;
};

function ehMensagemTeste(
	data: unknown,
): data is { origem: string; status: StatusTeste["tipo"]; mensagem: string } {
	if (!data || typeof data !== "object") return false;
	const valor = data as Record<string, unknown>;
	return (
		valor.origem === ORIGEM_TESTE_GOOGLE_MAPS &&
		(valor.status === "ok" ||
			valor.status === "aviso" ||
			valor.status === "erro") &&
		typeof valor.mensagem === "string"
	);
}

export default function SuperConfiguracoesPage() {
	const queryClient = useQueryClient();
	const [mostrarChave, setMostrarChave] = useState(false);
	const [teste, setTeste] = useState<number | null>(null);
	const [statusTeste, setStatusTeste] = useState<StatusTeste | null>(null);
	const { data, isLoading } = useQuery({
		queryKey: ["admin-chave-google-maps"],
		queryFn: () => configuracaoPlataformaService.obterChaveGoogleMaps(),
		staleTime: Number.POSITIVE_INFINITY,
		refetchOnWindowFocus: false,
	});
	const form = useForm<ConfiguracaoGoogleMapsForm>({
		resolver: zodResolver(configuracaoGoogleMapsSchema),
		defaultValues: { chave: "" },
	});

	const chaveSalva = data?.chave ?? null;

	useEffect(() => {
		if (isLoading) return;
		form.reset({ chave: chaveSalva ?? "" });
	}, [chaveSalva, form, isLoading]);

	useEffect(() => {
		function aoReceber(evento: MessageEvent) {
			if (evento.origin !== window.location.origin) return;
			if (!ehMensagemTeste(evento.data)) return;
			setStatusTeste({
				tipo: evento.data.status,
				mensagem: evento.data.mensagem,
			});
		}

		window.addEventListener("message", aoReceber);
		return () => window.removeEventListener("message", aoReceber);
	}, []);

	const salvar = useMutation({
		mutationFn: (valores: ConfiguracaoGoogleMapsForm) =>
			configuracaoPlataformaService.salvarChaveGoogleMaps(valores.chave),
		onSuccess: (resultado) => {
			queryClient.setQueryData(["admin-chave-google-maps"], resultado);
			queryClient.invalidateQueries({ queryKey: CHAVE_GOOGLE_MAPS_QUERY });
			limparCacheChaveGoogleMaps();
			toast.success(
				resultado.configurada ? "Chave do Google Maps salva" : "Chave removida",
			);
		},
		onError: () => toast.error("Não foi possível salvar a chave"),
	});

	async function testarChave() {
		const valida = await form.trigger("chave");
		if (!valida) return;
		const chave = form.getValues("chave").trim();
		if (!chave) {
			toast.error("Informe a chave para testar o mapa");
			return;
		}
		sessionStorage.setItem(CHAVE_TESTE_GOOGLE_MAPS, chave);
		setStatusTeste({
			tipo: "carregando",
			mensagem: "Carregando o mapa com a chave digitada...",
		});
		setTeste(Date.now());
	}

	const corStatus =
		statusTeste?.tipo === "ok"
			? "text-emerald-700 dark:text-emerald-400"
			: statusTeste?.tipo === "aviso"
				? "text-amber-700 dark:text-amber-400"
				: statusTeste?.tipo === "erro"
					? "text-destructive"
					: "text-muted-foreground";

	return (
		<div className="space-y-6">
			<div>
				<h1 className="text-2xl font-bold">Configurações</h1>
				<p className="text-muted-foreground">
					Chave do Google Maps usada pelos usuários em mapas e endereços.
				</p>
			</div>

			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<IconMapPin className="size-4" />
						Google Maps
					</CardTitle>
					<CardDescription>
						A chave fica disponível para os usuários autenticados, porque o mapa
						abre no navegador. No Google Cloud, ative Maps JavaScript API, Places
						API e Geocoding API, e restrinja a chave aos endereços deste sistema.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<form
						className="space-y-4"
						onSubmit={form.handleSubmit((valores) => salvar.mutate(valores))}
					>
						<div className="space-y-2">
							<Label htmlFor="chave-google-maps">Chave da API</Label>
							<div className="flex gap-2">
								<Input
									id="chave-google-maps"
									type={mostrarChave ? "text" : "password"}
									autoComplete="off"
									spellCheck={false}
									placeholder="AIza..."
									disabled={isLoading}
									{...form.register("chave")}
								/>
								<Button
									type="button"
									variant="outline"
									aria-label={mostrarChave ? "Ocultar chave" : "Mostrar chave"}
									onClick={() => setMostrarChave((atual) => !atual)}
								>
									{mostrarChave ? <IconEyeOff /> : <IconEye />}
								</Button>
							</div>
							{form.formState.errors.chave && (
								<p className="text-destructive">
									{form.formState.errors.chave.message}
								</p>
							)}
							<p className="text-muted-foreground">
								O teste usa a chave digitada, mesmo antes de salvar. Se o campo
								ficar vazio ao salvar, o sistema volta a usar a chave de ambiente,
								quando ela existir.
							</p>
							{data?.atualizadoem && (
								<p className="text-muted-foreground">
									Última alteração em {formatDateTimeBrasilia(data.atualizadoem)}
								</p>
							)}
						</div>

						<div className="flex flex-wrap gap-2">
							<Button type="submit" disabled={salvar.isPending || isLoading}>
								Salvar
							</Button>
							<Button
								type="button"
								variant="outline"
								disabled={isLoading}
								onClick={() => void testarChave()}
							>
								Testar chave
							</Button>
						</div>
					</form>

					{statusTeste && (
						<p className={corStatus} role="status">
							{statusTeste.mensagem}
						</p>
					)}
					{teste != null && (
						<iframe
							key={teste}
							title="Teste da chave do Google Maps"
							src={`/teste-mapa-google?t=${teste}`}
							className="h-[360px] w-full rounded-md border"
						/>
					)}
				</CardContent>
			</Card>
		</div>
	);
}
