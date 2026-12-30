function apenasDigitos(valor: string | null | undefined): string {
	return (valor ?? "").replace(/\D/g, "");
}

function todosDigitosIguais(digitos: string): boolean {
	return /^(\d)\1+$/.test(digitos);
}

export function validarCpf(valor: string | null | undefined): boolean {
	const cpf = apenasDigitos(valor);
	if (cpf.length !== 11 || todosDigitosIguais(cpf)) {
		return false;
	}

	const calcular = (base: string, pesoInicial: number) => {
		const soma = base
			.split("")
			.reduce(
				(acc, digito, indice) => acc + Number(digito) * (pesoInicial - indice),
				0,
			);
		const resto = (soma * 10) % 11;
		return resto === 10 ? 0 : resto;
	};

	const d1 = calcular(cpf.slice(0, 9), 10);
	const d2 = calcular(cpf.slice(0, 10), 11);
	return cpf.endsWith(`${d1}${d2}`);
}

export function validarCnpj(valor: string | null | undefined): boolean {
	const cnpj = apenasDigitos(valor);
	if (cnpj.length !== 14 || todosDigitosIguais(cnpj)) {
		return false;
	}

	const calcular = (base: string, pesos: number[]) => {
		const soma = base
			.split("")
			.reduce(
				(acc, digito, indice) => acc + Number(digito) * (pesos[indice] ?? 0),
				0,
			);
		const resto = soma % 11;
		return resto < 2 ? 0 : 11 - resto;
	};

	const d1 = calcular(cnpj.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
	const d2 = calcular(
		`${cnpj.slice(0, 12)}${d1}`,
		[6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
	);
	return cnpj.endsWith(`${d1}${d2}`);
}

export function documentoEhCnpj(valor: string | null | undefined): boolean {
	return apenasDigitos(valor).length === 14;
}

export function documentoEhCpf(valor: string | null | undefined): boolean {
	return apenasDigitos(valor).length === 11;
}
