import {
	atualizarItemNotaFiscal,
	atualizarNotaFiscal,
	listarItensPorNotaFiscal,
} from "@/repositories/nota-fiscal-repositories.js";
import { empresaDestacaIbsCbsDanfce } from "@/service/configuracao-pdv/destacar-ibs-cbs-danfce.js";
import {
	extrairTributosNfceXml,
	formatarTotaisIbsCbsParaBanco,
} from "@/util/extrair-qr-code-nfce-xml.js";

export async function persistirTributosNfcePdv(params: {
	idempresa: string;
	idnotafiscal: string;
	xml: string | null | undefined;
}): Promise<void> {
	if (!(await empresaDestacaIbsCbsDanfce(params.idempresa))) {
		return;
	}
	if (!params.xml?.trim()) return;

	const tributos = extrairTributosNfceXml(params.xml);
	const totaisBanco = formatarTotaisIbsCbsParaBanco(tributos.ibsCbs);

	await atualizarNotaFiscal(params.idnotafiscal, {
		...(totaisBanco.baseibscbs ? { baseibscbs: totaisBanco.baseibscbs } : {}),
		...(totaisBanco.valoribs ? { valoribs: totaisBanco.valoribs } : {}),
		...(totaisBanco.valorcbs ? { valorcbs: totaisBanco.valorcbs } : {}),
		...(tributos.vTotTrib != null && tributos.vTotTrib > 0
			? { impostoaproximado: tributos.vTotTrib.toFixed(2) }
			: {}),
	});

	if (!tributos.itens.length) return;

	const itensNota = await listarItensPorNotaFiscal(params.idnotafiscal);
	for (const itemXml of tributos.itens) {
		const itemNota =
			itensNota.find((item) => item.contador === itemXml.nItem) ??
			itensNota[itemXml.nItem - 1];
		if (!itemNota) continue;
		await atualizarItemNotaFiscal(itemNota.id, {
			...(itemXml.cstibs ? { cstibs: itemXml.cstibs } : {}),
			...(itemXml.classtributariaibs
				? { classtributariaibs: itemXml.classtributariaibs }
				: {}),
			...(itemXml.baseibscbs ? { baseibscbs: itemXml.baseibscbs } : {}),
			...(itemXml.valoribsuf ? { valoribsuf: itemXml.valoribsuf } : {}),
			...(itemXml.valoribsmun ? { valoribsmun: itemXml.valoribsmun } : {}),
			...(itemXml.valoribs ? { valoribs: itemXml.valoribs } : {}),
			...(itemXml.valorcbs ? { valorcbs: itemXml.valorcbs } : {}),
		});
	}
}
