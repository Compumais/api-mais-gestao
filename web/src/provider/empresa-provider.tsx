"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useState,
} from "react";
import {
	EMPRESA_FORCAR_PRIMEIRA_KEY,
	EMPRESA_SELECIONADA_KEY,
} from "@/constants/empresa-constants";
import { type Empresa, empresasService } from "@/services/empresas.service";

export type { Empresa };
export {
	EMPRESA_FORCAR_PRIMEIRA_KEY,
	EMPRESA_SELECIONADA_KEY,
} from "@/constants/empresa-constants";

interface CriarEmpresa {
	nome: string;
	cnpj: string;
	email: string;
	telefone: string;
	endereco: string;
	numero: string;
	complemento?: string;
	bairro: string;
	cep: string;
	idestado: string;
	idcidade: string;
	idproprietario: string;
}

interface EmpresaContextData {
	empresa: Empresa | null;
	localStorageEmpresa: Empresa | null;
	selecionarEmpresa: (empresa: Empresa) => void;
	clearEmpresa: () => void;
	listarEmpresas: (params: {
		idusuario?: string;
		idproprietario?: string;
		page?: number;
		limit?: number;
	}) => Promise<Empresa[]>;
	createCompany: (
		data: CriarEmpresa,
	) => ReturnType<typeof empresasService.criar>;
}

const EmpresaContext = createContext<EmpresaContextData | null>(null);

export function limparEmpresaSelecionada() {
	if (typeof window === "undefined") return;
	localStorage.removeItem(EMPRESA_SELECIONADA_KEY);
	window.dispatchEvent(new CustomEvent("empresa:limpar"));
}

export function marcarSelecaoPrimeiraEmpresaNoLogin() {
	if (typeof window === "undefined") return;
	sessionStorage.setItem(EMPRESA_FORCAR_PRIMEIRA_KEY, "1");
}

function lerEmpresaStorage(): Empresa | null {
	if (typeof window === "undefined") return null;

	try {
		const stored = localStorage.getItem(EMPRESA_SELECIONADA_KEY);
		if (!stored) return null;

		const parsed = JSON.parse(stored) as Empresa;
		if (parsed && typeof parsed === "object" && parsed.id) {
			return parsed;
		}
	} catch {
		localStorage.removeItem(EMPRESA_SELECIONADA_KEY);
	}

	return null;
}

export function EmpresaProvider({ children }: { children: React.ReactNode }) {
	const [empresa, setEmpresa] = useState<Empresa | null>(null);
	const queryClient = useQueryClient();

	useEffect(() => {
		setEmpresa(lerEmpresaStorage());
	}, []);

	useEffect(() => {
		const sincronizarEmpresa = () => {
			setEmpresa(lerEmpresaStorage());
		};

		const limparEmpresa = () => {
			setEmpresa(null);
		};

		window.addEventListener("storage", sincronizarEmpresa);
		window.addEventListener("empresa:limpar", limparEmpresa);
		return () => {
			window.removeEventListener("storage", sincronizarEmpresa);
			window.removeEventListener("empresa:limpar", limparEmpresa);
		};
	}, []);

	const selecionarEmpresa = useCallback((novaEmpresa: Empresa) => {
		queryClient.clear();
		localStorage.setItem(EMPRESA_SELECIONADA_KEY, JSON.stringify(novaEmpresa));
		setEmpresa(novaEmpresa);
		window.dispatchEvent(new CustomEvent("empresa:alterada"));
	}, [queryClient]);

	const clearEmpresa = useCallback(() => {
		queryClient.clear();
		localStorage.removeItem(EMPRESA_SELECIONADA_KEY);
		setEmpresa(null);
		window.dispatchEvent(new CustomEvent("empresa:limpar"));
	}, [queryClient]);

	const listarEmpresas = useCallback(
		async (params: {
			idusuario?: string;
			idproprietario?: string;
			page?: number;
			limit?: number;
		}) => {
			const { data } = await empresasService.listar(params);
			return data;
		},
		[],
	);

	const createCompany = useCallback((data: CriarEmpresa) => {
		return empresasService.criar(data);
	}, []);

	return (
		<EmpresaContext.Provider
			value={{
				empresa,
				localStorageEmpresa: empresa,
				selecionarEmpresa,
				clearEmpresa,
				listarEmpresas,
				createCompany,
			}}
		>
			{children}
		</EmpresaContext.Provider>
	);
}

export function useEmpresa() {
	const context = useContext(EmpresaContext);

	if (!context) {
		throw new Error("useEmpresa deve ser usado dentro do EmpresaProvider");
	}

	return context;
}
