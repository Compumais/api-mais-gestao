"use client";

import { formatDataCivilBrasilia } from "@/lib/date";
import type {
	FornecedorSugeridoImportacao,
	NotaFiscal,
} from "@/services/nota-fiscal.service";

type CabecalhoConferenciaEmitenteProps = {
	nota: NotaFiscal;
	fornecedor: FornecedorSugeridoImportacao;
};

function Campo({
	rotulo,
	valor,
	className,
}: {
	rotulo: string;
	valor?: string | null;
	className?: string;
}) {
	return (
		<div className={className}>
			<p className="text-xs text-muted-foreground">{rotulo}</p>
			<p className="text-sm font-medium">{valor?.trim() || "-"}</p>
		</div>
	);
}

export function CabecalhoConferenciaEmitente({
	nota,
	fornecedor,
}: CabecalhoConferenciaEmitenteProps) {
	const endereco = [nota.endereco, nota.numeroendereco]
		.filter(Boolean)
		.join(", ");

	return (
		<section
			className="rounded-lg border bg-card p-4"
			data-testid="cabecalho-conferencia-emitente"
		>
			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
				<Campo
					rotulo="Natureza da operação"
					valor={nota.dadosimportacao?.natOpXml}
					className="lg:col-span-2"
				/>
				<Campo rotulo="Número" valor={nota.numero ?? nota.numeronotafiscal} />
				<Campo rotulo="Série" valor={nota.serie} />
				<Campo
					rotulo="Chave de acesso"
					valor={nota.chavenfe}
					className="lg:col-span-2"
				/>
				<Campo
					rotulo="Fornecedor"
					valor={nota.razaosocial ?? fornecedor.razaosocial}
					className="lg:col-span-2"
				/>
				<Campo rotulo="CNPJ/CPF" valor={nota.cnpjemissor ?? fornecedor.cnpj} />
				<Campo
					rotulo="Data de emissão"
					valor={formatDataCivilBrasilia(nota.emissao)}
				/>
				<Campo rotulo="Endereço" valor={endereco} className="lg:col-span-2" />
				<Campo rotulo="Bairro" valor={nota.bairro} />
				<Campo rotulo="CEP" valor={nota.cep} />
				<Campo rotulo="Cidade" valor={nota.cidade} />
				<Campo
					rotulo="UF"
					valor={nota.estado ?? nota.dadosimportacao?.ufemitente}
				/>
				<Campo
					rotulo="Inscrição estadual"
					valor={nota.inscricaoestadual ?? fornecedor.inscricaoestadual}
				/>
				<Campo rotulo="Modelo" valor={nota.modelo ?? "55"} />
			</div>
		</section>
	);
}
