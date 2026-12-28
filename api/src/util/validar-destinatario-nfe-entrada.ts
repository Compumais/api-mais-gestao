import { normalizarCnpj } from "@/util/criptografia-certificado.js";

export type ResultadoValidacaoDestinatarioNfeEntrada =
	| { ok: true }
	| { ok: false; mensagem: string };

function formatarDocumentoFiscal(documento: string): string {
	const digitos = normalizarCnpj(documento);

	if (digitos.length === 14) {
		return digitos.replace(
			/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
			"$1.$2.$3/$4-$5",
		);
	}

	if (digitos.length === 11) {
		return digitos.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
	}

	return digitos || documento;
}

export function validarDestinatarioNfeEntrada({
	documentoDestinatario,
	cnpjEmpresa,
}: {
	documentoDestinatario?: string | null | undefined;
	cnpjEmpresa?: string | null | undefined;
}): ResultadoValidacaoDestinatarioNfeEntrada {
	const destinatario = normalizarCnpj(documentoDestinatario ?? "");
	const empresa = normalizarCnpj(cnpjEmpresa ?? "");

	if (!destinatario) {
		return {
			ok: false,
			mensagem:
				"Não é possível dar entrada nesta NF-e: o XML não informa o CNPJ nem o CPF do destinatário. Sem esse dado não é possível confirmar que a nota pertence à empresa atual.",
		};
	}

	if (!empresa) {
		return {
			ok: false,
			mensagem:
				"Não é possível dar entrada nesta NF-e: a empresa atual não possui CNPJ/CPF cadastrado.",
		};
	}

	if (destinatario !== empresa) {
		return {
			ok: false,
			mensagem: `Não é possível dar entrada nesta NF-e: o destinatário da nota (${formatarDocumentoFiscal(destinatario)}) é diferente do CNPJ/CPF da empresa atual (${formatarDocumentoFiscal(empresa)}).`,
		};
	}

	return { ok: true };
}
