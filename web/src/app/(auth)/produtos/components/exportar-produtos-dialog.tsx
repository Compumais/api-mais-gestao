"use client";

import { FileDown } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import {
	LAYOUT_EXPORTACAO_PRODUTOS_PADRAO,
	type LayoutExportacaoProdutos,
	OPCOES_LAYOUT_EXPORTACAO_PRODUTOS,
} from "@/app/(auth)/produtos/exportacao-produtos";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { baixarArquivo } from "@/lib/baixar-arquivo";
import {
	baixarGrade,
	type EscopoExportacaoGrade,
	type FormatoExportacaoGrade,
	type GradeExportacao,
} from "@/lib/exportar-grade";
import {
	type FormatoImportacaoProdutos,
	type ListarProdutosParams,
	produtosService,
} from "@/services/produtos.service";

type ExportarProdutosDialogProps = {
	desabilitado?: boolean;
	idempresa: string;
	filtros?: Omit<ListarProdutosParams, "idempresa" | "page" | "limit">;
	obterGrade: (
		escopo: EscopoExportacaoGrade,
	) => Promise<GradeExportacao> | GradeExportacao;
};

export function ExportarProdutosDialog({
	desabilitado = false,
	idempresa,
	filtros,
	obterGrade,
}: ExportarProdutosDialogProps) {
	const idLayout = useId();
	const idFormato = useId();
	const idEscopo = useId();
	const [aberto, setAberto] = useState(false);
	const [layout, setLayout] = useState<LayoutExportacaoProdutos>(
		LAYOUT_EXPORTACAO_PRODUTOS_PADRAO,
	);
	const [formatoGrade, setFormatoGrade] =
		useState<FormatoExportacaoGrade>("excel");
	const [formatoModelo, setFormatoModelo] =
		useState<FormatoImportacaoProdutos>("xlsx");
	const [escopo, setEscopo] = useState<EscopoExportacaoGrade>("visualizada");
	const [exportando, setExportando] = useState(false);

	async function confirmar() {
		setExportando(true);
		try {
			if (layout === "modelo-importacao") {
				const blob = await produtosService.exportar(
					idempresa,
					formatoModelo,
					filtros,
				);
				baixarArquivo(blob, `produtos-para-importacao.${formatoModelo}`);
				toast.success("Exportação concluída");
				setAberto(false);
				return;
			}

			const grade = await obterGrade(escopo);
			if (grade.cabecalhos.length === 0 || grade.linhas.length === 0) {
				toast.error("Não há dados para exportar com os filtros atuais.");
				return;
			}
			await baixarGrade(grade, formatoGrade, "produtos");
			toast.success("Exportação concluída");
			setAberto(false);
		} catch (erro) {
			toast.error(
				erro instanceof Error
					? erro.message
					: "Não foi possível exportar os produtos",
			);
		} finally {
			setExportando(false);
		}
	}

	return (
		<>
			<Button
				type="button"
				variant="outline"
				className="gap-2"
				disabled={desabilitado}
				onClick={() => setAberto(true)}
			>
				<FileDown className="size-4" aria-hidden="true" />
				Exportar
			</Button>
			<Dialog open={aberto} onOpenChange={setAberto}>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>Exportar produtos</DialogTitle>
						<DialogDescription>
							Escolha a grade atual ou o modelo de importação, no mesmo
							layout usado para reimportar o cadastro.
						</DialogDescription>
					</DialogHeader>
					<div className="flex flex-col gap-3">
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={idLayout}>Layout</Label>
							<Select
								value={layout}
								onValueChange={(valor) =>
									setLayout(valor as LayoutExportacaoProdutos)
								}
							>
								<SelectTrigger id={idLayout} className="w-full">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{OPCOES_LAYOUT_EXPORTACAO_PRODUTOS.map((opcao) => (
										<SelectItem key={opcao.valor} value={opcao.valor}>
											{opcao.rotulo}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
						{layout === "grade" ? (
							<>
								<div className="flex flex-col gap-1.5">
									<Label htmlFor={idFormato}>Formato</Label>
									<Select
										value={formatoGrade}
										onValueChange={(valor) =>
											setFormatoGrade(valor as FormatoExportacaoGrade)
										}
									>
										<SelectTrigger id={idFormato} className="w-full">
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="txt">TXT</SelectItem>
											<SelectItem value="pdf">PDF</SelectItem>
											<SelectItem value="excel">Excel</SelectItem>
										</SelectContent>
									</Select>
								</div>
								<div className="flex flex-col gap-1.5">
									<Label htmlFor={idEscopo}>Conteúdo</Label>
									<Select
										value={escopo}
										onValueChange={(valor) =>
											setEscopo(valor as EscopoExportacaoGrade)
										}
									>
										<SelectTrigger id={idEscopo} className="w-full">
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="visualizada">
												Grade visualizada
											</SelectItem>
											<SelectItem value="filtrada">
												Todo o conteúdo filtrado
											</SelectItem>
										</SelectContent>
									</Select>
								</div>
							</>
						) : (
							<div className="flex flex-col gap-1.5">
								<Label htmlFor={idFormato}>Formato</Label>
								<Select
									value={formatoModelo}
									onValueChange={(valor) =>
										setFormatoModelo(valor as FormatoImportacaoProdutos)
									}
								>
									<SelectTrigger id={idFormato} className="w-full">
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="csv">CSV</SelectItem>
										<SelectItem value="xlsx">XLSX</SelectItem>
									</SelectContent>
								</Select>
							</div>
						)}
					</div>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => setAberto(false)}
							disabled={exportando}
						>
							Cancelar
						</Button>
						<Button type="button" onClick={confirmar} disabled={exportando}>
							{exportando ? "Exportando..." : "Exportar"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}
