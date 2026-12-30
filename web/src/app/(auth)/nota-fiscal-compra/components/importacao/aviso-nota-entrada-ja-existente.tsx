import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { NotaEntradaConfirmadaResumo } from "@/services/nota-fiscal.service";

export function AvisoNotaEntradaJaExistente({
	notaExistente,
}: {
	notaExistente: NotaEntradaConfirmadaResumo;
}) {
	return (
		<Alert variant="destructive">
			<AlertTitle>Nota já está no sistema</AlertTitle>
			<AlertDescription>
				{notaExistente.mensagem}{" "}
				<Link
					href={notaExistente.url}
					className="font-medium underline underline-offset-4"
				>
					Abrir nota existente
				</Link>
			</AlertDescription>
		</Alert>
	);
}
