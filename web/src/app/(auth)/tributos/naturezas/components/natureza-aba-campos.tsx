"use client";

import { useId } from "react";
import type {
	Control,
	FieldErrors,
	Path,
	UseFormRegister,
} from "react-hook-form";
import { Controller } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
	type AbaCampoNaturezaCfop,
	CAMPOS_EXTRAS_NATUREZA_CFOP,
	type CampoNaturezaCfop,
} from "@/constants/cfop-natureza-campos";
import type { CfopFormData } from "@/schemas/cfop.schema";

type NaturezaAbaCamposProps = {
	aba: AbaCampoNaturezaCfop;
	control: Control<CfopFormData>;
	errors: FieldErrors<CfopFormData>;
	register: UseFormRegister<CfopFormData>;
	campos?: CampoNaturezaCfop[];
	titulo?: string;
};

export function NaturezaAbaCampos({
	aba,
	control,
	errors,
	register,
	campos,
	titulo,
}: NaturezaAbaCamposProps) {
	const idBase = useId();
	const lista =
		campos ?? CAMPOS_EXTRAS_NATUREZA_CFOP.filter((campo) => campo.aba === aba);
	const flags = lista.filter((campo) => campo.kind === "flag");
	const demais = lista.filter((campo) => campo.kind !== "flag");

	if (lista.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				Não há colunas específicas desta aba na tabela de natureza.
			</p>
		);
	}

	return (
		<div className="space-y-6">
			{titulo ? <h2 className="text-sm font-semibold">{titulo}</h2> : null}

			{demais.length > 0 ? (
				<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
					{demais.map((campo) => {
						const id = `${idBase}-${campo.name}`;
						const nome = campo.name as Path<CfopFormData>;
						const erro = errors[nome];
						if (campo.kind === "text") {
							return (
								<Field
									key={campo.name}
									data-invalid={!!erro}
									className="md:col-span-2"
								>
									<FieldLabel htmlFor={id}>{campo.label}</FieldLabel>
									<Textarea id={id} aria-invalid={!!erro} {...register(nome)} />
									{erro ? <FieldError errors={[erro]} /> : null}
								</Field>
							);
						}

						return (
							<Field key={campo.name} data-invalid={!!erro}>
								<FieldLabel htmlFor={id}>{campo.label}</FieldLabel>
								<Input
									id={id}
									maxLength={campo.length ?? undefined}
									aria-invalid={!!erro}
									{...register(nome)}
								/>
								{erro ? <FieldError errors={[erro]} /> : null}
							</Field>
						);
					})}
				</div>
			) : null}

			{flags.length > 0 ? (
				<div className="grid grid-cols-1 gap-3 md:grid-cols-2">
					{flags.map((campo) => (
						<Controller
							key={campo.name}
							name={campo.name as Path<CfopFormData>}
							control={control}
							render={({ field }) => (
								<label
									htmlFor={`${idBase}-${campo.name}`}
									className="flex items-start gap-2 text-sm"
								>
									<Checkbox
										id={`${idBase}-${campo.name}`}
										checked={field.value === true}
										onCheckedChange={(marcado) =>
											field.onChange(marcado === true)
										}
									/>
									<span>{campo.label}</span>
								</label>
							)}
						/>
					))}
				</div>
			) : null}
		</div>
	);
}
