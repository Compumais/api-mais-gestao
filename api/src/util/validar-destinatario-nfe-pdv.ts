import { resolverIndIeDestNfe } from "@/util/normalizar-ie-nfe.js";
import { validarCnpj } from "@/util/validar-documento-brasil.js";

export type DestinatarioNfePdv = {
	cnpjcpf?: string | null;
	razaosocial?: string | null;
	nome?: string | null;
	inscricaoestadual?: string | null;
	indiedest?: number | null;
	endereco?: string | null;
	numeroendereco?: string | null;
	bairro?: string | null;
	cep?: string | null;
	idestado?: string | null;
	idcidade?: string | null;
};

export function validarDestinatarioNfePdv(
	entidade: DestinatarioNfePdv | null | undefined,
): string[] {
	if (!entidade) {
		return ["Cliente PJ não encontrado no cadastro"];
	}

	const pendencias: string[] = [];
	if (!validarCnpj(entidade.cnpjcpf)) {
		pendencias.push("CNPJ inválido");
	}

	const razao = (entidade.razaosocial ?? entidade.nome ?? "").trim();
	if (!razao) {
		pendencias.push("Cliente PJ sem razão social");
	}

	const faltando: string[] = [];
	if (!entidade.endereco?.trim()) faltando.push("logradouro");
	if (!entidade.numeroendereco?.trim()) faltando.push("número");
	if (!entidade.bairro?.trim()) faltando.push("bairro");
	if (!(entidade.cep ?? "").replace(/\D/g, "")) faltando.push("CEP");
	if (!entidade.idcidade?.trim()) faltando.push("município IBGE");
	if (!entidade.idestado?.trim()) faltando.push("UF");
	if (faltando.length > 0) {
		pendencias.push(
			`Cliente PJ sem endereço completo: falta ${faltando.join(", ")}`,
		);
	}

	const indIEDest = resolverIndIeDestNfe({
		inscricaoestadual: entidade.inscricaoestadual,
		indiedest: entidade.indiedest,
		cnpjcpf: entidade.cnpjcpf,
	});
	const ieDigitos = (entidade.inscricaoestadual ?? "").replace(/\D/g, "");
	if (indIEDest === 1 && !ieDigitos) {
		pendencias.push("Contribuinte sem inscrição estadual");
	}

	return pendencias;
}
