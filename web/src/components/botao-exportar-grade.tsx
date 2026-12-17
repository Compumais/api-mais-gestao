"use client";

import { FileDown } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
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
import {
	baixarGrade,
	type EscopoExportacaoGrade,
	type FormatoExportacaoGrade,
	type GradeExportacao,
} from "@/lib/exportar-grade";

type BotaoExportarGradeProps = {
	nomeArquivo: string;
	desabilitado?: boolean;
	obterGrade: (
		escopo: EscopoExportacaoGrade,
	) => Promise<GradeExportacao> | GradeExportacao;
};

export function BotaoExportarGrade({
	nomeArquivo,
	desabilitado = false,
	obterGrade,
}: BotaoExportarGradeProps) {
	const idFormato = useId();
	const idEscopo = useId();
	const [aberto, setAberto] = useState(false);
	const [formato, setFormato] = useState<FormatoExportacaoGrade>("excel");
	const [escopo, setEscopo] = useState<EscopoExportacaoGrade>("visualizada");
	const [exportando, setExportando] = useState(false);

	async function confirmar() {
		setExportando(true);
		try {
			const grade = await obterGrade(escopo);
			if (grade.cabecalhos.length === 0 || grade.linhas.length === 0) {
				toast.error("Não há dados para exportar com os filtros atuais.");
				return;
			}
			await baixarGrade(grade, formato, nomeArquivo);
			toast.success("Exportação concluída");
			setAberto(false);
		} catch (erro) {
			toast.error(
				erro instanceof Error ? erro.message : "Não foi possível exportar a grade",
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
						<DialogTitle>Exportar grade</DialogTitle>
						<DialogDescription>
							Escolha o formato e se deseja a página visível ou todo o
							conteúdo filtrado.
						</DialogDescription>
					</DialogHeader>
					<div className="flex flex-col gap-3">
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={idFormato}>Formato</Label>
							<Select
								value={formato}
								onValueChange={(valor) =>
									setFormato(valor as FormatoExportacaoGrade)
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
