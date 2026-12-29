import { useState } from "react";
import { pdvInvoke } from "@/lib/pdv-api";
import { DialogInutilizarNfce } from "@/ui/components/dialog-inutilizar-nfce";
import { Button } from "@/ui/components/ui/button";

type ResultadoRetransmissao = {
	modo: "online" | "contingencia" | "erro";
	mensagem: string;
};

export function DialogRejeicaoNfce({
	mensagem,
	vendaId,
	onFechar,
	onAutorizada,
}: {
	mensagem: string;
	vendaId: string | null;
	onFechar: () => void;
	onAutorizada?: () => void;
}) {
	const [enviando, setEnviando] = useState(false);
	const [erro, setErro] = useState<string | null>(null);
	const [sucesso, setSucesso] = useState<string | null>(null);
	const [inutilizarAberto, setInutilizarAberto] = useState(false);
	const nfe55 = /NF-e 55|NF-e modelo 55|CNPJ/i.test(mensagem);

	async function retransmitir() {
		if (!vendaId) return;
		setEnviando(true);
		setErro(null);
		try {
			const result = await pdvInvoke<ResultadoRetransmissao>(
				"retransmitirNfce",
				vendaId,
			);
			if (result.modo === "erro") {
				setErro(result.mensagem);
				return;
			}
			setSucesso(result.mensagem);
			onAutorizada?.();
		} catch (err) {
			setErro(err instanceof Error ? err.message : "Falha ao retransmitir");
		} finally {
			setEnviando(false);
		}
	}

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-[2px]">
			<div className="pdv-surface w-[28rem] max-w-[95vw] space-y-4 p-5 ring-destructive/40">
				<h2 className="text-lg font-semibold text-destructive">
					{sucesso
						? nfe55
							? "NF-e 55"
							: "NFC-e"
						: nfe55
							? "Emissão fiscal"
							: /confirmada com a SEFAZ|não pôde ser recuperada|recuperada automaticamente/i.test(
										mensagem,
									)
								? "NFC-e"
								: "NFC-e rejeitada"}
				</h2>
				<p className="whitespace-pre-wrap break-words text-sm">
					{sucesso ?? erro ?? mensagem}
				</p>
				{!sucesso ? (
					<p className="text-xs text-muted-foreground">
						{/confirmada com a SEFAZ|não pôde ser recuperada/i.test(mensagem)
							? "Não emita outro cupom para esta venda enquanto a situação fiscal não for confirmada."
							: nfe55
								? "A venda já está na retaguarda. Corrija o cadastro do cliente ou da empresa e retransmita. Não há contingência de cupom para CNPJ."
								: "A venda já está na retaguarda. Retransmita após corrigir o cadastro, ou inutilize a numeração rejeitada na SEFAZ."}
					</p>
				) : null}
				<div className="flex flex-col gap-2">
					{vendaId && !sucesso ? (
						<>
							<Button
								className="w-full"
								disabled={enviando}
								onClick={() => void retransmitir()}
							>
								{enviando
									? "Retransmitindo…"
									: nfe55
										? "Retransmitir"
										: "Retransmitir NFC-e"}
							</Button>
							{nfe55 ? null : (
							<Button
								className="w-full"
								variant="outline"
								disabled={enviando}
								onClick={() => setInutilizarAberto(true)}
							>
								Inutilizar numeração
							</Button>
							)}
						</>
					) : null}
					<Button
						className="w-full"
						variant={sucesso ? "default" : "secondary"}
						disabled={enviando}
						onClick={onFechar}
					>
						{sucesso ? "Fechar" : "Entendi"}
					</Button>
				</div>
			</div>
			<DialogInutilizarNfce
				aberto={inutilizarAberto}
				vendaId={vendaId}
				onFechar={() => setInutilizarAberto(false)}
				onSucesso={(msg) => {
					setSucesso(msg);
					setInutilizarAberto(false);
				}}
			/>
		</div>
	);
}
