export const maskCep = (value?: string | null) => {
	if (!value) return "";
	return value
		.replace(/\D/g, "")
		.replace(/^(\d{5})(\d)/, "$1-$2")
		.slice(0, 9);
};

export const maskCreditCard = (value: string) => {
	return value
		.replace(/\D/g, "")
		.replace(/(\d{4})(\d)/g, "$1 $2")
		.replace(/(\d{4})\s(\d{4})\s(\d{4})\s(\d{4})\s(\d{4})/, "$1 $2 $3 $4 $5") // Handle standard 16 digits + potential extra
		.slice(0, 19); // 16 digits + 3 spaces
};

export const maskExpirationDate = (value: string) => {
	return value
		.replace(/\D/g, "")
		.replace(/^(\d{2})(\d)/, "$1/$2")
		.slice(0, 5);
};

export const maskCpfCnpj = (value?: string | null) => {
	if (!value) return "";
	const cleanValue = value.replace(/\D/g, "");

	if (cleanValue.length <= 11) {
		// CPF
		return cleanValue
			.replace(/(\d{3})(\d)/, "$1.$2")
			.replace(/(\d{3})(\d)/, "$1.$2")
			.replace(/(\d{3})(\d{1,2})/, "$1-$2")
			.replace(/(-\d{2})\d+?$/, "$1"); // Limit length
	} else {
		// CNPJ
		return cleanValue
			.replace(/^(\d{2})(\d)/, "$1.$2")
			.replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
			.replace(/\.(\d{3})(\d)/, ".$1/$2")
			.replace(/(\d{4})(\d)/, "$1-$2")
			.slice(0, 18);
	}
};

export const maskPhone = (value?: string | null) => {
	if (!value) return "";
	return value
		.replace(/\D/g, "")
		.replace(/^(\d{2})(\d)/, "($1) $2")
		.replace(/(\d{5})(\d)/, "$1-$2")
		.slice(0, 15);
};

export const maskNumeroInteiro = (value?: string | null) => {
	if (!value) return "";
	return value.replace(/\D/g, "");
};

export const maskNumeroDecimal = (value?: string | null) => {
	if (!value) return "";
	const limpo = value.replace(/[^\d.,]/g, "").replace(/\./g, ",");
	const partes = limpo.split(",");
	const inteiro = partes[0] ?? "";
	if (partes.length === 1) return inteiro;
	const decimal = partes.slice(1).join("").slice(0, 2);
	return `${inteiro},${decimal}`;
};

export const maskMoeda = (value?: string | null) => {
	if (!value) return "";
	const digitos = value.replace(/\D/g, "");
	if (!digitos) return "";
	const centavos = Number.parseInt(digitos, 10);
	if (!Number.isFinite(centavos)) return "";
	const reais = (centavos / 100).toLocaleString("pt-BR", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	});
	return `R$ ${reais}`;
};
