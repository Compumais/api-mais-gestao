"use client";

import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import {
	type Control,
	Controller,
	type FieldErrors,
	type Path,
	type UseFormRegister,
	type UseFormSetValue,
	type UseFormWatch,
} from "react-hook-form";
import {
	camposReformaVazios,
	preencherReformaDaClassificacao,
} from "@/app/(auth)/produtos/reforma-tributaria-form";
import { Combobox } from "@/components/ui/combobox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { CfopFormData } from "@/schemas/cfop.schema";
import { ibsCbsService } from "@/services/ibscbs.service";

type NaturezaAbaReformaProps = {
	control: Control<CfopFormData>;
	errors: FieldErrors<CfopFormData>;
	register: UseFormRegister<CfopFormData>;
	setValue: UseFormSetValue<CfopFormData>;
	watch: UseFormWatch<CfopFormData>;
};

const CAMPOS_NUMERICOS_REFORMA = [
	{ name: "aliquotacbs", label: "Alíquota CBS (%)" },
	{ name: "percentualreducaocbs", label: "% redução alíquota CBS" },
	{ name: "aliquotibsuf", label: "Alíquota IBS UF (%)" },
	{ name: "aliquotibsmun", label: "Alíquota IBS Municipal (%)" },
	{ name: "percentualreducaoibs", label: "% redução alíquota IBS" },
	{ name: "percentualdiferimentocbs", label: "% diferimento CBS" },
	{ name: "percentualdiferimentoibs", label: "% diferimento IBS" },
	{ name: "percentualcreditopresumidocbs", label: "% crédito presumido CBS" },
	{ name: "percentualcreditopresumidoibs", label: "% crédito presumido IBS" },
] as const;

export function NaturezaAbaReforma({
	control,
	errors,
	register,
	setValue,
	watch,
}: NaturezaAbaReformaProps) {
	const idBase = useId();
	const campoId = (nome: string) => `${idBase}-${nome}`;

	const cstIbsWatch = watch("cstibs");
	const cstIbsAtual = typeof cstIbsWatch === "string" ? cstIbsWatch.trim() : "";

	const { data: cstsIbs = [], isLoading: carregandoCstIbs } = useQuery({
		queryKey: ["ibscbs-cst"],
		queryFn: () => ibsCbsService.listarCst(),
	});

	const { data: classificacoesIbs = [], isLoading: carregandoClassIbs } =
		useQuery({
			queryKey: ["ibscbs-classificacoes", cstIbsAtual],
			queryFn: () =>
				ibsCbsService.listarClassificacoes({
					cst: cstIbsAtual,
					documento: "nfe",
				}),
			enabled: !!cstIbsAtual,
		});

	const opcoesCstIbs = cstsIbs.map((item) => ({
		value: item.cst,
		label: item.label,
	}));

	const opcoesClassificacaoIbs = classificacoesIbs.map((item) => ({
		value: item.codigo,
		label: `${item.codigo} - ${item.nome}`,
	}));

	const aplicarCamposReforma = (valores: Record<string, string | null>) => {
		const opcoes = { shouldDirty: true, shouldValidate: true };
		for (const [chave, valor] of Object.entries(valores)) {
			setValue(chave as Path<CfopFormData>, valor ?? "", opcoes);
		}
	};

	const opcoesCampo = { shouldDirty: true, shouldValidate: true };

	return (
		<section className="space-y-4">
			<div className="space-y-1">
				<h2 className="text-sm font-semibold">IBS / CBS</h2>
				<p className="text-sm text-muted-foreground">
					Quando CST e classificação tributária estiverem preenchidos, a reforma
					tributária desta natureza prevalece sobre o cadastro do produto na
					emissão de NF-e/NFC-e. Campos vazios mantêm a tributação do produto.
				</p>
			</div>

			<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
				<Controller
					name="cstibs"
					control={control}
					render={({ field }) => (
						<Field data-invalid={!!errors.cstibs}>
							<FieldLabel htmlFor={campoId("cstibs")}>CST IBS/CBS</FieldLabel>
							<Combobox
								options={opcoesCstIbs}
								value={typeof field.value === "string" ? field.value : ""}
								onChange={(valor) => {
									field.onChange(valor || "");
									setValue("classtributariaibs", "", opcoesCampo);
									setValue("aliquotaiibs", "", opcoesCampo);
									setValue("aliquotacbsnominal", "", opcoesCampo);
									aplicarCamposReforma(camposReformaVazios());
								}}
								allowEmpty
								emptyLabel="Não informado"
								placeholder={
									carregandoCstIbs
										? "Carregando..."
										: "Selecione o CST IBS/CBS"
								}
								disabled={carregandoCstIbs}
								searchPlaceholder="Buscar CST..."
								emptyMessage="Nenhum CST encontrado"
							/>
							{errors.cstibs ? <FieldError errors={[errors.cstibs]} /> : null}
						</Field>
					)}
				/>

				<Controller
					name="classtributariaibs"
					control={control}
					render={({ field }) => (
						<Field data-invalid={!!errors.classtributariaibs}>
							<FieldLabel htmlFor={campoId("classtributariaibs")}>
								Classificação tributária
							</FieldLabel>
							<Combobox
								options={opcoesClassificacaoIbs}
								value={typeof field.value === "string" ? field.value : ""}
								onChange={(valor) => {
									const codigo = valor || "";
									field.onChange(codigo);
									const classificacao = classificacoesIbs.find(
										(item) => item.codigo === codigo,
									);
									if (!classificacao) {
										setValue("aliquotaiibs", "", opcoesCampo);
										setValue("aliquotacbsnominal", "", opcoesCampo);
										aplicarCamposReforma(camposReformaVazios());
										return;
									}
									setValue("aliquotaiibs", "", opcoesCampo);
									setValue("aliquotacbsnominal", "", opcoesCampo);
									aplicarCamposReforma(
										preencherReformaDaClassificacao(classificacao),
									);
								}}
								allowEmpty
								emptyLabel="Não informada"
								placeholder={
									!cstIbsAtual
										? "Selecione o CST primeiro"
										: carregandoClassIbs
											? "Carregando..."
											: "Selecione a classificação"
								}
								disabled={!cstIbsAtual || carregandoClassIbs}
								searchPlaceholder="Buscar classificação..."
								emptyMessage="Nenhuma classificação para este CST"
							/>
							{errors.classtributariaibs ? (
								<FieldError errors={[errors.classtributariaibs]} />
							) : null}
						</Field>
					)}
				/>

				{CAMPOS_NUMERICOS_REFORMA.map((campo) => {
					const nome = campo.name as Path<CfopFormData>;
					const erro = errors[nome];
					return (
						<Field key={campo.name} data-invalid={!!erro}>
							<FieldLabel htmlFor={campoId(campo.name)}>
								{campo.label}
							</FieldLabel>
							<Input
								id={campoId(campo.name)}
								inputMode="decimal"
								placeholder="0,0000"
								aria-invalid={!!erro}
								{...register(nome)}
							/>
							{erro ? <FieldError errors={[erro]} /> : null}
						</Field>
					);
				})}
			</div>
		</section>
	);
}
