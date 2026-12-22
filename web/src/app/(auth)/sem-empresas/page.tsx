"use client";

import { PageContainer } from "../components/page-container";

export default function SemEmpresasPage() {
	return (
		<PageContainer>
			<div className="mx-auto flex max-w-lg flex-col gap-2 py-16 text-center">
				<h1 className="text-2xl font-bold">Nenhuma empresa liberada</h1>
				<p className="text-muted-foreground">
					Seu perfil de contabilidade ainda não tem empresas vinculadas. Peça
					ao super usuário para liberar o acesso às empresas que você vai
					atender.
				</p>
			</div>
		</PageContainer>
	);
}
