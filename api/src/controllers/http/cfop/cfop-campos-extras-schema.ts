import z from "zod";
import {
	CAMPOS_EXTRAS_NATUREZA_CFOP,
	type CampoNaturezaCfop,
} from "@/constants/cfop-natureza-campos.js";
import {
	campoClassTribNatureza,
	campoCstPorNomeNatureza,
} from "@/util/validar-cst-natureza.js";

const flag01 = z
	.union([z.literal(0), z.literal(1), z.literal("0"), z.literal("1")])
	.nullable()
	.optional()
	.transform((valor) => {
		if (valor === undefined) return undefined;
		if (valor === null) return null;
		return Number(valor) as 0 | 1;
	});

const campoInteiroOpcional = z
	.union([z.number(), z.string(), z.null()])
	.optional()
	.transform((valor, ctx) => {
		if (valor === undefined) return undefined;
		if (valor === null || valor === "") return null;
		const numero = typeof valor === "number" ? valor : Number(valor);
		if (!Number.isInteger(numero)) {
			ctx.addIssue({ code: "custom", message: "Valor inteiro inválido" });
			return z.NEVER;
		}
		return numero;
	});

const campoNumericoOpcional = z
	.union([z.number(), z.string(), z.null()])
	.optional()
	.transform((valor, ctx) => {
		if (valor === undefined) return undefined;
		if (valor === null || valor === "") return null;
		const texto =
			typeof valor === "number"
				? String(valor)
				: valor.trim().includes(",")
					? valor.trim().replace(/\./g, "").replace(",", ".")
					: valor.trim();
		const numero = Number(texto);
		if (!Number.isFinite(numero)) {
			ctx.addIssue({ code: "custom", message: "Valor numérico inválido" });
			return z.NEVER;
		}
		return String(numero);
	});

function campoTextoOpcional(max?: number | null) {
	const base = max != null ? z.string().max(max) : z.string();
	return z
		.union([base, z.null()])
		.optional()
		.transform((valor) => {
			if (valor === undefined) return undefined;
			if (valor === null) return null;
			const texto = valor.trim();
			return texto ? texto : null;
		});
}

function schemaDoCampo(campo: CampoNaturezaCfop): z.ZodTypeAny {
	if (campo.name === "classtributariaibs") {
		return campoClassTribNatureza;
	}
	switch (campo.kind) {
		case "flag":
			return flag01;
		case "integer":
			return campoInteiroOpcional;
		case "numeric":
			return campoNumericoOpcional;
		case "cst":
			return campoCstPorNomeNatureza(campo.name);
		case "text":
			return campoTextoOpcional();
		default:
			return campoTextoOpcional(campo.length);
	}
}

const shapeExtras = Object.fromEntries(
	CAMPOS_EXTRAS_NATUREZA_CFOP.map((campo) => [
		campo.name,
		schemaDoCampo(campo),
	]),
);

export const cfopCamposExtrasSchema = z.object(shapeExtras);

export type CfopCamposExtras = z.infer<typeof cfopCamposExtrasSchema>;
