"use client";

import type { Control, FieldErrors, UseFormRegister } from "react-hook-form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ABAS_NATUREZA_CFOP } from "@/constants/cfop-natureza";
import type { CfopFormData } from "@/schemas/cfop.schema";
import { NaturezaAbaCampos } from "./natureza-aba-campos";

type NaturezaAbaIcmsProps = {
	control: Control<CfopFormData>;
	errors: FieldErrors<CfopFormData>;
	register: UseFormRegister<CfopFormData>;
};

export function NaturezaAbaIcms({
	control,
	errors,
	register,
}: NaturezaAbaIcmsProps) {
	const subabas =
		ABAS_NATUREZA_CFOP.find((aba) => aba.value === "icms")?.subabas ?? [];

	return (
		<Tabs defaultValue="icms-geral" className="w-full">
			<TabsList className="mb-4 h-auto min-w-max flex-wrap justify-start gap-1">
				{subabas.map((subaba) => (
					<TabsTrigger key={subaba.value} value={subaba.value} className="px-3">
						{subaba.label}
					</TabsTrigger>
				))}
			</TabsList>
			<TabsContent value="icms-geral">
				<NaturezaAbaCampos
					aba="icms-geral"
					control={control}
					errors={errors}
					register={register}
				/>
			</TabsContent>
			<TabsContent value="icms-st">
				<NaturezaAbaCampos
					aba="icms-st"
					control={control}
					errors={errors}
					register={register}
				/>
			</TabsContent>
			<TabsContent value="icms-estados">
				<NaturezaAbaCampos
					aba="icms-estados"
					control={control}
					errors={errors}
					register={register}
				/>
			</TabsContent>
			<TabsContent value="icms-zona-franca">
				<p className="text-sm text-muted-foreground">
					A tabela de natureza não possui colunas específicas de Zona
					Franca/ALC. Use a subaba Estados para o exterior (`cstex`, `icmsex`,
					`reducaoicmsex`, `icmsstex`, `reducaoicmsstex`) e os campos gerais de
					ICMS.
				</p>
			</TabsContent>
		</Tabs>
	);
}
