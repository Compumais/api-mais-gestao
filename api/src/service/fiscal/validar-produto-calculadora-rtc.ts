import {
	calculoRtcHabilitado,
	ErroCalculadoraRtc,
	obterUrlsCalculadoraRtc,
	postJsonCalculadora,
} from "@/lib/calculadora-rtc-client.js";
import { buscarEmpresaFiscalPorEmpresa } from "@/repositories/empresa-fiscal-repositories.js";
import { mensagemInconsistenciaRtc } from "@/service/fiscal/mapear-resultado-rtc.js";

export async function validarProdutoNaCalculadoraRtc(params: {
	idempresa: string;
	ncm?: string | null;
	cstibs?: string | null;
	classtributariaibs?: string | null;
}): Promise<string | null> {
	if (!calculoRtcHabilitado()) return null;
	const ncm = (params.ncm ?? "").replace(/\D/g, "");
	const cst = (params.cstibs ?? "").trim();
	const cClassTrib = (params.classtributariaibs ?? "").trim();
	if (ncm.length !== 8 || !cst || !cClassTrib) return null;

	const fiscal = await buscarEmpresaFiscalPorEmpresa(params.idempresa);
	const municipio = Number(
		String(fiscal?.codigomunicipioibge ?? "").replace(/\D/g, ""),
	);
	const uf = (fiscal?.uf ?? "").trim().toUpperCase();
	if (!Number.isInteger(municipio) || municipio <= 0 || uf.length !== 2) {
		return null;
	}

	const hoje = new Date().toISOString().slice(0, 10);
	try {
		const urls = obterUrlsCalculadoraRtc();
		const corpo = await postJsonCalculadora(
			urls.regimeRegular,
			"/api/calculadora/observabilidade/regime-geral",
			{
				id: "validacao-produto",
				versao: "1.0.0",
				dhFatoGerador: `${hoje}T12:00:00-03:00`,
				municipio,
				uf,
				itens: [
					{
						numero: 1,
						ncm,
						cst,
						cClassTrib,
						baseCalculo: 1,
						quantidade: 1,
						unidade: "UN",
						...(Number(hoje.slice(0, 4)) >= 2027
							? {
									aliquotasNominais: {
										cbs: 0,
										ibsEstadual: 0,
										ibsMunicipal: 0,
									},
								}
							: {}),
					},
				],
			},
			"regime regular",
		);
		const objetos = (corpo as { objetos?: unknown } | null)?.objetos;
		const primeiro = Array.isArray(objetos) ? objetos[0] : null;
		if (!primeiro || typeof primeiro !== "object") return null;
		return mensagemInconsistenciaRtc(
			primeiro as { estadoItem?: string; erros?: Array<{ code?: string; detail?: string }> },
		);
	} catch (erro) {
		if (erro instanceof ErroCalculadoraRtc) return erro.message;
		return "Falha ao validar NCM na calculadora RTC.";
	}
}
