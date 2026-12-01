"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	type EmpresaFiscalConfigFormData,
	empresaFiscalConfigSchema,
} from "@/schemas/empresa-fiscal-config.schema";
import { useEmpresa } from "@/hooks/use-empresa";
import { maskCpfCnpj } from "@/lib/masks";
import { empresaFiscalService } from "@/services/empresa-fiscal.service";
import { localidadesService } from "@/services/localidades.service";

const OPCOES_CRT = [
	{ value: "1", label: "1 - Simples Nacional" },
	{ value: "2", label: "2 - Simples excesso sublimite" },
	{ value: "3", label: "3 - Regime Normal" },
	{ value: "4", label: "4 - MEI" },
];

const OPCOES_INDICADOR_IE = [
	{ value: "1", label: "1 - Contribuinte ICMS" },
	{ value: "2", label: "2 - Contribuinte isento" },
	{ value: "9", label: "9 - Não contribuinte" },
];

const OPCOES_IND_PERFIL = [
	{ value: "A", label: "A - Completo (com itens C170)" },
	{ value: "B", label: "B - Resumido" },
	{ value: "C", label: "C - Simplificado" },
];

const OPCOES_IND_ATIV = [
	{ value: "1", label: "1 - Outros (comércio/serviço)" },
	{ value: "0", label: "0 - Industrial" },
];

interface EmpresaFiscalFormProps {
	idempresa: string;
}

export function EmpresaFiscalForm({ idempresa }: EmpresaFiscalFormProps) {
	const queryClient = useQueryClient();
	const { localStorageEmpresa: empresaSelecionada } = useEmpresa();

	const { data: fiscal, isLoading } = useQuery({
		queryKey: ["empresa-fiscal", idempresa],
		queryFn: () => empresaFiscalService.buscar(idempresa),
	});

	const { data: estadosData } = useQuery({
		queryKey: ["localidades", "estados"],
		queryFn: () => localidadesService.listarEstados(),
	});

	const form = useForm<
		z.input<typeof empresaFiscalConfigSchema>,
		unknown,
		z.output<typeof empresaFiscalConfigSchema>
	>({
		resolver: zodResolver(empresaFiscalConfigSchema),
		defaultValues: {
			cnpj: "",
			indicadorie: 1,
			codigopais: "1058",
			crt: undefined,
			indperfil: "A",
			indativ: 1,
			cativsn: "",
			anexossimples: "",
			fatorrsimples: null,
			pibssn: "",
			pcbssn: "",
		},
	});

	const ufRaw = form.watch("uf");
	const uf = typeof ufRaw === "string" ? ufRaw : "";
	const municipioRaw = form.watch("codigomunicipioibge");
	const municipioIbge = typeof municipioRaw === "string" ? municipioRaw : "";
	const errors = form.formState.errors;
	const crtAtual = form.watch("crt");
	const atividadeCodigo = form.watch("cativsn");
	const fatorR = form.watch("fatorrsimples");
	const simples =
		crtAtual === 1 || crtAtual === 2 || crtAtual === 4;
	const hoje = new Date().toISOString().slice(0, 10);
	const atividadesQuery = useQuery({
		queryKey: ["calculadora-rtc", "atividades-simples", hoje],
		queryFn: () => empresaFiscalService.listarAtividadesSimples(hoje),
		enabled: simples,
		staleTime: 60 * 60 * 1000,
	});

	const { data: municipiosData, isLoading: carregandoMunicipios } = useQuery({
		queryKey: ["localidades", "municipios", uf],
		queryFn: () => localidadesService.listarMunicipios(uf),
		enabled: !!uf,
		staleTime: 24 * 60 * 60 * 1000,
	});

	useEffect(() => {
		if (!fiscal) return;
		const ufSalva = String(fiscal.uf ?? "")
			.trim()
			.toUpperCase();
		const uf =
			estadosData?.data.find((estado) => estado.idestado === ufSalva)
				?.idestado ??
			estadosData?.data.find((estado) => estado.codigoIbge === ufSalva)
				?.idestado ??
			ufSalva;
		const municipioDigitos = String(fiscal.codigomunicipioibge ?? "").replace(
			/\D/g,
			"",
		);
		const crtNumero = Number(fiscal.crt);
		const crt =
			Number.isInteger(crtNumero) && crtNumero >= 1 && crtNumero <= 4
				? crtNumero
				: undefined;

		const cnpjBruto =
			fiscal.cnpj ?? empresaSelecionada?.cnpj ?? "";
		form.reset({
			cnpj: cnpjBruto ? maskCpfCnpj(cnpjBruto) : "",
			razaosocial: fiscal.razaosocial ?? "",
			nomefantasia: fiscal.nomefantasia ?? "",
			inscricaoestadual: fiscal.inscricaoestadual ?? "",
			inscricaomunicipal: fiscal.inscricaomunicipal ?? "",
			crt,
			cnae: fiscal.cnae ?? "",
			indicadorie: fiscal.indicadorie ?? 1,
			indperfil:
				fiscal.indperfil === "B" || fiscal.indperfil === "C"
					? fiscal.indperfil
					: "A",
			indativ: fiscal.indativ === 0 ? 0 : 1,
			logradouro: fiscal.logradouro ?? "",
			numero: fiscal.numero ?? "",
			complemento: fiscal.complemento ?? "",
			bairro: fiscal.bairro ?? "",
			cep: fiscal.cep ?? "",
			codigomunicipioibge: municipioDigitos
				? municipioDigitos.padStart(7, "0")
				: "",
			uf,
			codigopais: fiscal.codigopais ?? "1058",
			telefone: fiscal.telefone ?? "",
			email: fiscal.email ?? "",
			cativsn: fiscal.cativsn ?? "",
			anexossimples: fiscal.anexossimples ?? "",
			fatorrsimples:
				fiscal.fatorrsimples === "true" || fiscal.fatorrsimples === "false"
					? fiscal.fatorrsimples
					: null,
			pibssn: fiscal.pibssn ?? "",
			pcbssn: fiscal.pcbssn ?? "",
		});
	}, [fiscal, estadosData, form, empresaSelecionada?.cnpj]);

	// Radix Select só exibe o label depois que as options existem; remonta e
	// reafirma o valor salvo quando a lista de municípios da UF carrega.
	useEffect(() => {
		if (carregandoMunicipios || !municipiosData?.data.length) return;
		const municipioSalvo = form.getValues("codigomunicipioibge");
		if (!municipioSalvo || typeof municipioSalvo !== "string") return;
		const existe = municipiosData.data.some(
			(m) => String(m.idcidade) === String(municipioSalvo),
		);
		if (existe) {
			form.setValue("codigomunicipioibge", municipioSalvo, {
				shouldValidate: true,
			});
		}
	}, [carregandoMunicipios, municipiosData, form]);

	const salvarMutation = useMutation({
		mutationFn: (dados: EmpresaFiscalConfigFormData) =>
			empresaFiscalService.atualizar(idempresa, dados),
		onSuccess: () => {
			toast.success("Dados fiscais salvos");
			queryClient.invalidateQueries({
				queryKey: ["empresa-fiscal", idempresa],
			});
		},
		onError: (error: Error) =>
			toast.error(error.message || "Não foi possível salvar os dados fiscais"),
	});

	if (isLoading) {
		return (
			<div className="flex justify-center py-8">
				<div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
			</div>
		);
	}

	const erros = form.formState.errors;

	return (
		<form
			onSubmit={form.handleSubmit(
				(dados) => salvarMutation.mutate(dados),
				() =>
					toast.error(
						"Revise os campos destacados antes de salvar os dados fiscais.",
					),
			)}
		>
			<FieldGroup>
				<div className="space-y-6 rounded-lg border bg-card p-6">
					<div>
						<h2 className="text-lg font-semibold mb-2">Dados fiscais</h2>
						<p className="text-muted-foreground text-sm mb-4">
							Informações tributárias e cadastrais utilizadas na emissão de
							documentos fiscais. O CRT define o regime na NF-e.
						</p>
						<div className="grid gap-4 md:grid-cols-2">
							<Field data-invalid={!!errors.crt}>
								<FieldLabel htmlFor="crt">
									CRT (código regime tributário NF-e)
								</FieldLabel>
								<Select
									key={`crt-${form.watch("crt") ?? "vazio"}`}
									value={
										form.watch("crt") != null
											? String(form.watch("crt"))
											: undefined
									}
									onValueChange={(v) =>
										form.setValue("crt", Number(v), { shouldValidate: true })
									}
								>
									<SelectTrigger id="crt">
										<SelectValue placeholder="Selecione o CRT" />
									</SelectTrigger>
									<SelectContent>
										{OPCOES_CRT.map((o) => (
											<SelectItem key={o.value} value={o.value}>
												{o.label}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<FieldError errors={errors.crt ? [errors.crt] : []} />
							</Field>

							{simples ? (
								<>
									<Field>
										<FieldLabel htmlFor="cativsn">
											Atividade do Simples Nacional
										</FieldLabel>
										{atividadesQuery.isError ? (
											<Input
												id="cativsn"
												placeholder="Código de 2 dígitos"
												{...form.register("cativsn")}
											/>
										) : (
										<Select
											value={
												typeof atividadeCodigo === "string" &&
												atividadeCodigo
													? atividadeCodigo
													: undefined
											}
											onValueChange={(codigo) => {
												const atividade = atividadesQuery.data?.find(
													(item) => item.codigo === codigo,
												);
												form.setValue("cativsn", codigo, {
													shouldValidate: true,
												});
												const fator =
													form.getValues("fatorrsimples") === "true";
												const anexo = fator
													? atividade?.anexoComFatorR ||
														atividade?.anexoSemFatorR
													: atividade?.anexoSemFatorR ||
														atividade?.anexoComFatorR;
												form.setValue("anexossimples", anexo ?? "", {
													shouldValidate: true,
												});
											}}
										>
											<SelectTrigger id="cativsn">
												<SelectValue placeholder="Selecione a atividade" />
											</SelectTrigger>
											<SelectContent>
												{(atividadesQuery.data ?? []).map((atividade) => (
													<SelectItem
														key={atividade.codigo}
														value={atividade.codigo}
													>
														{atividade.codigo} — {atividade.descricao}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
										)}
									</Field>
									<Field>
										<FieldLabel htmlFor="fatorrsimples">Fator R</FieldLabel>
										<Select
											value={
												fatorR === "true" || fatorR === "false"
													? fatorR
													: undefined
											}
											onValueChange={(valor) =>
												form.setValue(
													"fatorrsimples",
													valor === "true" ? "true" : "false",
													{ shouldValidate: true },
												)
											}
										>
											<SelectTrigger id="fatorrsimples">
												<SelectValue placeholder="Não se aplica" />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="false">
													Inferior a 28%
												</SelectItem>
												<SelectItem value="true">
													Igual ou superior a 28%
												</SelectItem>
											</SelectContent>
										</Select>
									</Field>
									<Field>
										<FieldLabel htmlFor="anexossimples">
											Anexo habilitado
										</FieldLabel>
										<Input
											id="anexossimples"
											{...form.register("anexossimples")}
										/>
									</Field>
									<Field>
										<FieldLabel htmlFor="pibssn">
											Alíquota efetiva IBS (pIBSSN)
										</FieldLabel>
										<Input id="pibssn" {...form.register("pibssn")} />
									</Field>
									<Field>
										<FieldLabel htmlFor="pcbssn">
											Alíquota efetiva CBS (pCBSSN)
										</FieldLabel>
										<Input id="pcbssn" {...form.register("pcbssn")} />
									</Field>
								</>
							) : null}

							<Field data-invalid={!!errors.indicadorie}>
								<FieldLabel htmlFor="indicadorie">
									Indicador de IE do emitente
								</FieldLabel>
								<Select
									value={String(form.watch("indicadorie") ?? 1)}
									onValueChange={(v) =>
										form.setValue("indicadorie", Number(v), {
											shouldValidate: true,
										})
									}
								>
									<SelectTrigger id="indicadorie">
										<SelectValue placeholder="Indicador IE" />
									</SelectTrigger>
									<SelectContent>
										{OPCOES_INDICADOR_IE.map((o) => (
											<SelectItem key={o.value} value={o.value}>
												{o.label}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<FieldError
									errors={errors.indicadorie ? [errors.indicadorie] : []}
								/>
							</Field>

							<Field data-invalid={!!errors.indperfil}>
								<FieldLabel htmlFor="indperfil">
									Perfil EFD ICMS/IPI
								</FieldLabel>
								<Select
									value={String(form.watch("indperfil") ?? "A")}
									onValueChange={(v) =>
										form.setValue("indperfil", v as "A" | "B" | "C", {
											shouldValidate: true,
										})
									}
								>
									<SelectTrigger id="indperfil">
										<SelectValue placeholder="Perfil SPED" />
									</SelectTrigger>
									<SelectContent>
										{OPCOES_IND_PERFIL.map((o) => (
											<SelectItem key={o.value} value={o.value}>
												{o.label}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<FieldError
									errors={errors.indperfil ? [errors.indperfil] : []}
								/>
							</Field>

							<Field data-invalid={!!errors.indativ}>
								<FieldLabel htmlFor="indativ">
									Atividade EFD (IND_ATIV)
								</FieldLabel>
								<Select
									value={String(form.watch("indativ") ?? 1)}
									onValueChange={(v) =>
										form.setValue("indativ", Number(v), {
											shouldValidate: true,
										})
									}
								>
									<SelectTrigger id="indativ">
										<SelectValue placeholder="Atividade" />
									</SelectTrigger>
									<SelectContent>
										{OPCOES_IND_ATIV.map((o) => (
											<SelectItem key={o.value} value={o.value}>
												{o.label}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<FieldError errors={errors.indativ ? [errors.indativ] : []} />
							</Field>
						</div>
					</div>

					<div className="border-t pt-6">
						<h2 className="text-lg font-semibold mb-4">Identificação</h2>
						<div className="grid gap-4 md:grid-cols-2 mb-4">
							<Field data-invalid={!!errors.cnpj}>
								<FieldLabel htmlFor="cnpj">CNPJ *</FieldLabel>
								<Controller
									control={form.control}
									name="cnpj"
									render={({ field }) => (
										<Input
											id="cnpj"
											placeholder="00.000.000/0000-00"
											value={field.value ?? ""}
											onChange={(event) =>
												field.onChange(maskCpfCnpj(event.target.value))
											}
											onBlur={field.onBlur}
											aria-invalid={!!errors.cnpj}
										/>
									)}
								/>
								<FieldError errors={errors.cnpj ? [errors.cnpj] : []} />
							</Field>
							<Field data-invalid={!!errors.razaosocial}>
								<FieldLabel htmlFor="razaosocial">Razão social</FieldLabel>
								<Input id="razaosocial" {...form.register("razaosocial")} />
								<FieldError
									errors={errors.razaosocial ? [errors.razaosocial] : []}
								/>
							</Field>
							<Field>
								<FieldLabel htmlFor="nomefantasia">Nome fantasia</FieldLabel>
								<Input id="nomefantasia" {...form.register("nomefantasia")} />
							</Field>
						</div>

						<div className="grid gap-4 md:grid-cols-3">
							<Field>
								<FieldLabel htmlFor="inscricaoestadual">
									Inscrição estadual
								</FieldLabel>
								<Input
									id="inscricaoestadual"
									{...form.register("inscricaoestadual")}
								/>
							</Field>
							<Field>
								<FieldLabel htmlFor="inscricaomunicipal">
									Inscrição municipal
								</FieldLabel>
								<Input
									id="inscricaomunicipal"
									{...form.register("inscricaomunicipal")}
								/>
							</Field>
							<Field>
								<FieldLabel htmlFor="cnae">CNAE principal</FieldLabel>
								<Input id="cnae" {...form.register("cnae")} />
							</Field>
						</div>
					</div>

					<div className="border-t pt-6">
						<h2 className="text-lg font-semibold mb-4">Endereço</h2>
						<div className="grid gap-4 md:grid-cols-3 mb-4">
							<Field data-invalid={!!erros.cep}>
								<FieldLabel htmlFor="cep">CEP</FieldLabel>
								<Input id="cep" {...form.register("cep")} />
								<FieldError errors={erros.cep ? [erros.cep] : []} />
							</Field>
							<Field data-invalid={!!errors.uf}>
								<FieldLabel htmlFor="uf">UF</FieldLabel>
								<Select
									key={`uf-${uf || "vazio"}-${estadosData?.data.length ?? 0}`}
									value={uf || undefined}
									onValueChange={(v) => {
										form.setValue("uf", v, { shouldValidate: true });
										form.setValue("codigomunicipioibge", "");
									}}
								>
									<SelectTrigger id="uf">
										<SelectValue placeholder="UF" />
									</SelectTrigger>
									<SelectContent>
										{estadosData?.data.map((estado) => (
											<SelectItem key={estado.idestado} value={estado.idestado}>
												{estado.nome}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<FieldError errors={errors.uf ? [errors.uf] : []} />
							</Field>
							<Field data-invalid={!!erros.codigomunicipioibge}>
								<FieldLabel htmlFor="codigomunicipioibge">
									Município (IBGE)
								</FieldLabel>
								<Select
									key={`municipio-${uf || "vazio"}-${municipiosData?.data.length ?? 0}-${municipioIbge || "vazio"}`}
									value={municipioIbge || undefined}
									onValueChange={(v) =>
										form.setValue("codigomunicipioibge", v, {
											shouldValidate: true,
										})
									}
									disabled={!uf || carregandoMunicipios}
								>
									<SelectTrigger id="codigomunicipioibge">
										<SelectValue
											placeholder={
												carregandoMunicipios
													? "Carregando municípios..."
													: "Município"
											}
										/>
									</SelectTrigger>
									<SelectContent>
										{municipiosData?.data.map((m) => (
											<SelectItem
												key={String(m.idcidade)}
												value={String(m.idcidade)}
											>
												{m.nome}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<FieldError
									errors={
										erros.codigomunicipioibge ? [erros.codigomunicipioibge] : []
									}
								/>
							</Field>
						</div>

						<div className="grid gap-4 md:grid-cols-2 mb-4">
							<Field>
								<FieldLabel htmlFor="logradouro">Logradouro</FieldLabel>
								<Input id="logradouro" {...form.register("logradouro")} />
							</Field>
							<Field>
								<FieldLabel htmlFor="numero">Número</FieldLabel>
								<Input id="numero" {...form.register("numero")} />
							</Field>
						</div>

						<div className="grid gap-4 md:grid-cols-2">
							<Field>
								<FieldLabel htmlFor="bairro">Bairro</FieldLabel>
								<Input id="bairro" {...form.register("bairro")} />
							</Field>
							<Field>
								<FieldLabel htmlFor="complemento">Complemento</FieldLabel>
								<Input id="complemento" {...form.register("complemento")} />
							</Field>
						</div>
					</div>

					<div className="border-t pt-6">
						<h2 className="text-lg font-semibold mb-4">Contato</h2>
						<div className="grid gap-4 md:grid-cols-2">
							<Field>
								<FieldLabel htmlFor="telefone">Telefone</FieldLabel>
								<Input id="telefone" {...form.register("telefone")} />
							</Field>
							<Field data-invalid={!!errors.email}>
								<FieldLabel htmlFor="email">E-mail</FieldLabel>
								<Input id="email" type="email" {...form.register("email")} />
								<FieldError errors={errors.email ? [errors.email] : []} />
							</Field>
						</div>
					</div>

					<div className="flex justify-end pt-4 border-t">
						<Button type="submit" disabled={salvarMutation.isPending}>
							{salvarMutation.isPending ? "Salvando..." : "Salvar"}
						</Button>
					</div>
				</div>
			</FieldGroup>
		</form>
	);
}
