import type { IbsCbsItemPayload } from "@/util/ibs-cbs-emissao-nfe.js";

export type ObjetoCalculadoraRtc = {
	estadoItem?: string;
	erros?: Array<{ code?: string; detail?: string; title?: string }>;
	tribCalc?: Record<string, unknown>;
};

export function mensagemInconsistenciaRtc(objeto: ObjetoCalculadoraRtc): string | null {
	const estado = objeto.estadoItem ?? "";
	if (
		estado === "CALCULADO" ||
		estado === "CALCULO_SIMULADO" ||
		estado === ""
	) {
		return null;
	}
	const erro = objeto.erros?.[0];
	const codigo = erro?.code?.trim();
	const detalhe = erro?.detail?.trim() || erro?.title?.trim();
	if (codigo && detalhe) return `${codigo}: ${detalhe}`;
	if (codigo) return codigo;
	if (detalhe) return detalhe;
	return `Item não calculado (${estado || "sem estado"})`;
}

function numero(valor: unknown): number | undefined {
	if (typeof valor === "number" && Number.isFinite(valor)) return valor;
	if (typeof valor === "string" && valor.trim() !== "") {
		const convertido = Number(valor.replace(",", "."));
		if (Number.isFinite(convertido)) return convertido;
	}
	return undefined;
}

function grupo(valor: unknown): Record<string, unknown> | null {
	return valor && typeof valor === "object" ? (valor as Record<string, unknown>) : null;
}

export function mapearIbsCbsRegimeRegular(
	tribCalc: Record<string, unknown> | undefined,
	atual?: IbsCbsItemPayload,
): IbsCbsItemPayload | null {
	const ibsCbs = grupo(tribCalc?.IBSCBS);
	const g = grupo(ibsCbs?.gIBSCBS);
	if (!ibsCbs || !g) return null;

	const gUf = grupo(g.gIBSUF);
	const gMun = grupo(g.gIBSMun);
	const gCbs = grupo(g.gCBS);
	const redUf = grupo(gUf?.gRed);
	const redMun = grupo(gMun?.gRed);
	const redCbs = grupo(gCbs?.gRed);

	const vBC = numero(g.vBC) ?? 0;
	const pIBSUF = numero(gUf?.pIBSUF) ?? atual?.aliquotaIbsUf ?? atual?.aliquotaIbs ?? 0;
	const pIBSMun = numero(gMun?.pIBSMun) ?? atual?.aliquotaIbsMun ?? 0;
	const pCBS = numero(gCbs?.pCBS) ?? atual?.aliquotaCbs ?? 0;
	const pRedAliqIbsUf = numero(redUf?.pRedAliq) ?? 0;
	const pRedAliqIbsMun = numero(redMun?.pRedAliq) ?? 0;
	const pRedAliqCbs = numero(redCbs?.pRedAliq) ?? 0;
	const pAliqEfetIbsUf = numero(redUf?.pAliqEfet) ?? pIBSUF;
	const pAliqEfetIbsMun = numero(redMun?.pAliqEfet) ?? pIBSMun;
	const pAliqEfetCbs = numero(redCbs?.pAliqEfet) ?? pCBS;

	const cst = typeof ibsCbs.CST === "string" ? ibsCbs.CST : atual?.cst ?? "";
	const cClassTrib =
		typeof ibsCbs.cClassTrib === "string"
			? ibsCbs.cClassTrib
			: atual?.cClassTrib ?? "";
	if (!cst || !cClassTrib) return null;

	return {
		cst,
		cClassTrib,
		aliquotaIbs: pIBSUF,
		aliquotaIbsUf: pIBSUF,
		aliquotaIbsMun: pIBSMun,
		aliquotaCbs: pCBS,
		...(pRedAliqIbsUf > 0 || pRedAliqIbsMun > 0 || pRedAliqCbs > 0
			? {
					gRed: {
						pRedAliqIbsUf,
						pRedAliqIbsMun,
						pRedAliqCbs,
					},
				}
			: {}),
		valoresOficiais: {
			vBC,
			pIBSUF,
			pIBSMun,
			pCBS,
			pAliqEfetIbsUf,
			pAliqEfetIbsMun,
			pAliqEfetCbs,
			pRedAliqIbsUf,
			pRedAliqIbsMun,
			pRedAliqCbs,
			vIBSUF: numero(gUf?.vIBSUF) ?? 0,
			vIBSMun: numero(gMun?.vIBSMun) ?? 0,
			vIBS: numero(g.vIBS) ?? 0,
			vCBS: numero(gCbs?.vCBS) ?? 0,
		},
	};
}

export function mapearIbsCbsSimples(
	tribCalc: Record<string, unknown> | undefined,
	atual: { cst: string; cClassTrib: string },
	base: number,
): IbsCbsItemPayload | null {
	if (!tribCalc) return null;
	const pIbs = numero(tribCalc.pIBSSN);
	const pCbs = numero(tribCalc.pCBSSN);
	const vIbs = numero(tribCalc.vIBSSN);
	const vCbs = numero(tribCalc.vCBSSN);
	if (pIbs == null || pCbs == null || vIbs == null || vCbs == null) return null;

	return {
		cst: atual.cst,
		cClassTrib: atual.cClassTrib,
		aliquotaIbs: pIbs,
		aliquotaIbsUf: pIbs,
		aliquotaIbsMun: 0,
		aliquotaCbs: pCbs,
		valoresOficiais: {
			vBC: base,
			pIBSUF: pIbs,
			pIBSMun: 0,
			pCBS: pCbs,
			pAliqEfetIbsUf: pIbs,
			pAliqEfetIbsMun: 0,
			pAliqEfetCbs: pCbs,
			vIBSUF: vIbs,
			vIBSMun: 0,
			vIBS: vIbs,
			vCBS: vCbs,
		},
	};
}
