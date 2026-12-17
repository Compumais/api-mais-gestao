"use client";

import { IconPlus, IconTrash } from "@tabler/icons-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { hojeBrasiliaIsoDate } from "@/lib/date";
import type { ContaCorrenteListItem } from "@/services/contas-correntes.service";
import type { Financeiro } from "@/services/financeiro.service";
import type { MetodoPagamentoBaixa } from "@/services/financeiro-lancamento.service";
import type { TipoDocumentoFinanceiro } from "@/services/tipo-documento-financeiro.service";

export type DadosConfirmacaoBaixa = {
	dataBaixa: string;
	dataPagamento: string;
	valor: string;
	juros: string;
	multa: string;
	desconto: string;
	historico: string;
	pagamentos: MetodoPagamentoBaixa[];
	meioLote?: string;
	contaLote?: string;
};

type LinhaPagamento = {
	id: string;
	metodo: string;
	conta: string;
	valor: string;
};

type ModalBaixaFinanceiroProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	titulos: Financeiro[];
	contas: ContaCorrenteListItem[];
	meiosPagamento: TipoDocumentoFinanceiro[];
	onConfirm: (dados: DadosConfirmacaoBaixa) => void;
	isPending?: boolean;
};

function formatarMoeda(valor: number) {
	return new Intl.NumberFormat("pt-BR", {
		style: "currency",
		currency: "BRL",
	}).format(valor);
}

function parseMoedaInput(valor: string) {
	const normalizado = valor.replace(",", ".").replace(/[^\d.-]/g, "");
	const numero = Number.parseFloat(normalizado);
	return Number.isFinite(numero) ? numero : 0;
}

function arredondar(valor: number) {
	return Math.round(valor * 100) / 100;
}

function novaLinha(valor = "", conta = "", metodo = ""): LinhaPagamento {
	return {
		id: crypto.randomUUID(),
		metodo,
		conta,
		valor,
	};
}

export function ModalBaixaFinanceiro({
	open,
	onOpenChange,
	titulos,
	contas,
	meiosPagamento,
	onConfirm,
	isPending = false,
}: ModalBaixaFinanceiroProps) {
	const modoLote = titulos.length > 1;
	const tituloUnico = titulos.length === 1 ? titulos[0] : null;

	const saldoAberto = useMemo(() => {
		if (tituloUnico) {
			return Number.parseFloat(tituloUnico.saldo || "0") || 0;
		}
		return titulos.reduce(
			(acc, titulo) => acc + (Number.parseFloat(titulo.saldo || "0") || 0),
			0,
		);
	}, [tituloUnico, titulos]);

	const [dataBaixa, setDataBaixa] = useState(hojeBrasiliaIsoDate);
	const [dataPagamento, setDataPagamento] = useState(hojeBrasiliaIsoDate);
	const [baixaEditadaManual, setBaixaEditadaManual] = useState(false);
	const [pagamentoEditadoManual, setPagamentoEditadoManual] = useState(false);
	const [juros, setJuros] = useState("0");
	const [multa, setMulta] = useState("0");
	const [desconto, setDesconto] = useState("0");
	const [historico, setHistorico] = useState("");
	const [linhas, setLinhas] = useState<LinhaPagamento[]>([novaLinha()]);
	const [meioLote, setMeioLote] = useState("");
	const [contaLote, setContaLote] = useState("");

	useEffect(() => {
		if (!open) return;
		const hoje = hojeBrasiliaIsoDate();
		setDataBaixa(hoje);
		setDataPagamento(hoje);
		setBaixaEditadaManual(false);
		setPagamentoEditadoManual(false);
		setJuros("0");
		setMulta("0");
		setDesconto("0");
		setHistorico("");
		setMeioLote("");
		setContaLote("");
		setLinhas([
			novaLinha(
				saldoAberto.toFixed(2),
				contas[0]?.id ?? "",
				meiosPagamento[0]?.id ?? "",
			),
		]);
		// Reset só ao abrir / mudar saldo do título; contas/meios preenchem default na abertura.
		// eslint-disable-next-line react-hooks/exhaustive-deps -- evita reset ao refetch das listas
	}, [open, saldoAberto]);

	const somaLinhas = useMemo(
		() => arredondar(linhas.reduce((acc, linha) => acc + parseMoedaInput(linha.valor), 0)),
		[linhas],
	);

	const valorJuros = parseMoedaInput(juros);
	const valorMulta = parseMoedaInput(multa);
	const valorDesconto = parseMoedaInput(desconto);
	const valorAQuitar = arredondar(
		Math.max(0, saldoAberto + valorJuros + valorMulta - valorDesconto),
	);
	const restanteParaQuitar = arredondar(valorAQuitar - somaLinhas);
	const totalQuitado = Math.abs(restanteParaQuitar) <= 0.009;

	useEffect(() => {
		if (!open) return;
		const meioPadrao = meiosPagamento[0]?.id ?? "";
		const contaPadrao = contas[0]?.id ?? "";
		if (!meioPadrao && !contaPadrao) return;
		setLinhas((prev) => {
			if (prev.every((linha) => linha.metodo && linha.conta)) return prev;
			return prev.map((linha) => ({
				...linha,
				metodo: linha.metodo || meioPadrao,
				conta: linha.conta || contaPadrao,
			}));
		});
	}, [open, meiosPagamento, contas]);

	const atualizarEncargo = (
		campo: "juros" | "multa" | "desconto",
		valorTexto: string,
	) => {
		const proximo = {
			juros: campo === "juros" ? valorTexto : juros,
			multa: campo === "multa" ? valorTexto : multa,
			desconto: campo === "desconto" ? valorTexto : desconto,
		};
		const alvoAnterior = arredondar(
			Math.max(
				0,
				saldoAberto +
					parseMoedaInput(juros) +
					parseMoedaInput(multa) -
					parseMoedaInput(desconto),
			),
		);
		const alvoNovo = arredondar(
			Math.max(
				0,
				saldoAberto +
					parseMoedaInput(proximo.juros) +
					parseMoedaInput(proximo.multa) -
					parseMoedaInput(proximo.desconto),
			),
		);
		if (campo === "juros") setJuros(valorTexto);
		if (campo === "multa") setMulta(valorTexto);
		if (campo === "desconto") setDesconto(valorTexto);
		setLinhas((prev) => {
			if (prev.length !== 1) return prev;
			const valorAtual = parseMoedaInput(prev[0]?.valor ?? "");
			if (Math.abs(valorAtual - alvoAnterior) > 0.02) return prev;
			return prev.map((linha, index) =>
				index === 0 ? { ...linha, valor: alvoNovo.toFixed(2) } : linha,
			);
		});
	};

	const adicionarLinha = () => {
		const contaPadrao = contas[0]?.id ?? linhas.at(-1)?.conta ?? "";
		const meioPadrao = meiosPagamento[0]?.id ?? "";
		setLinhas((prev) => {
			if (restanteParaQuitar > 0.009) {
				return [
					...prev,
					novaLinha(restanteParaQuitar.toFixed(2), contaPadrao, meioPadrao),
				];
			}
			const indiceUltima = prev.length - 1;
			const ultima = prev[indiceUltima];
			const valorUltima = parseMoedaInput(ultima?.valor ?? "");
			if (!ultima || valorUltima <= 0.009) {
				return [...prev, novaLinha("", contaPadrao, meioPadrao)];
			}
			const metade = arredondar(Math.floor((valorUltima * 100) / 2) / 100);
			const resto = arredondar(valorUltima - metade);
			return [
				...prev.slice(0, indiceUltima),
				{ ...ultima, valor: metade.toFixed(2) },
				novaLinha(resto.toFixed(2), contaPadrao, meioPadrao),
			];
		});
	};

	const podeConfirmar = Boolean(
		dataBaixa &&
			dataPagamento &&
			titulos.length > 0 &&
			(modoLote
				? meioLote && contaLote
				: somaLinhas > 0 &&
					somaLinhas <= valorAQuitar + 0.009 &&
					linhas.every(
						(l) => l.metodo && l.conta && parseMoedaInput(l.valor) > 0,
					)),
	);

	const handleConfirm = () => {
		if (!podeConfirmar) return;

		if (modoLote) {
			const meioDescricao =
				meiosPagamento.find((m) => m.id === meioLote)?.descricao ?? meioLote;
			onConfirm({
				dataBaixa,
				dataPagamento,
				valor: saldoAberto.toFixed(2),
				juros: "0",
				multa: "0",
				desconto: "0",
				historico,
				pagamentos: [],
				meioLote: meioDescricao,
				contaLote,
			});
			return;
		}

		onConfirm({
			dataBaixa,
			dataPagamento,
			valor: somaLinhas.toFixed(2),
			juros: parseMoedaInput(juros).toFixed(2),
			multa: parseMoedaInput(multa).toFixed(2),
			desconto: parseMoedaInput(desconto).toFixed(2),
			historico,
			pagamentos: linhas.map((linha) => ({
				valor: parseMoedaInput(linha.valor).toFixed(2),
				metodo:
					meiosPagamento.find((m) => m.id === linha.metodo)?.descricao ??
					linha.metodo,
				conta: linha.conta,
			})),
		});
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Dar baixa</DialogTitle>
					<DialogDescription>
						{modoLote
							? `Quitação total de ${titulos.length} títulos no mesmo meio e conta. Saldo total: ${formatarMoeda(saldoAberto)}. Para dividir em várias formas, dê baixa em um título por vez.`
							: `Divida o recebimento em quantas formas precisar até quitar ${formatarMoeda(valorAQuitar)}.`}
					</DialogDescription>
				</DialogHeader>

				<div className="grid gap-4 py-2">
					<div className="grid grid-cols-2 gap-3">
						<div className="grid gap-2">
							<Label htmlFor="data-pagamento">Data pagamento</Label>
							<Input
								id="data-pagamento"
								type="date"
								value={dataPagamento}
								onChange={(e) => {
									const novaData = e.target.value;
									setDataPagamento(novaData);
									setPagamentoEditadoManual(true);
									if (!baixaEditadaManual) {
										setDataBaixa(novaData);
									}
								}}
								disabled={isPending}
							/>
						</div>
						<div className="grid gap-2">
							<Label htmlFor="data-baixa">Data baixa</Label>
							<Input
								id="data-baixa"
								type="date"
								value={dataBaixa}
								onChange={(e) => {
									const novaData = e.target.value;
									setDataBaixa(novaData);
									setBaixaEditadaManual(true);
									if (!pagamentoEditadoManual) {
										setDataPagamento(novaData);
									}
								}}
								disabled={isPending}
							/>
						</div>
					</div>

					{modoLote ? (
						<>
							<div className="grid gap-2">
								<Label>Meio de pagamento</Label>
								<Select
									value={meioLote}
									onValueChange={setMeioLote}
									disabled={isPending}
								>
									<SelectTrigger>
										<SelectValue placeholder="Selecione" />
									</SelectTrigger>
									<SelectContent>
										{meiosPagamento.map((meio) => (
											<SelectItem key={meio.id} value={meio.id}>
												{meio.descricao}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
							<div className="grid gap-2">
								<Label>Conta corrente</Label>
								<Select
									value={contaLote}
									onValueChange={setContaLote}
									disabled={isPending}
								>
									<SelectTrigger>
										<SelectValue placeholder="Selecione" />
									</SelectTrigger>
									<SelectContent>
										{contas.map((conta) => (
											<SelectItem key={conta.id} value={conta.id}>
												{conta.descricao || conta.agencia || conta.id}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
						</>
					) : (
						<>
							<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
								<div className="grid gap-2">
									<Label>Saldo em aberto</Label>
									<Input value={formatarMoeda(saldoAberto)} disabled />
								</div>
								<div className="grid gap-2">
									<Label>Valor a quitar</Label>
									<Input value={formatarMoeda(valorAQuitar)} disabled />
								</div>
								<div className="grid gap-2">
									<Label>Soma das formas</Label>
									<Input value={formatarMoeda(somaLinhas)} disabled />
								</div>
							</div>
							<div className="grid grid-cols-3 gap-3">
								<div className="grid gap-2">
									<Label htmlFor="juros-baixa">Juros</Label>
									<Input
										id="juros-baixa"
										value={juros}
										onChange={(e) => atualizarEncargo("juros", e.target.value)}
										disabled={isPending}
									/>
								</div>
								<div className="grid gap-2">
									<Label htmlFor="multa-baixa">Multa</Label>
									<Input
										id="multa-baixa"
										value={multa}
										onChange={(e) => atualizarEncargo("multa", e.target.value)}
										disabled={isPending}
									/>
								</div>
								<div className="grid gap-2">
									<Label htmlFor="desconto-baixa">Desconto</Label>
									<Input
										id="desconto-baixa"
										value={desconto}
										onChange={(e) =>
											atualizarEncargo("desconto", e.target.value)
										}
										disabled={isPending}
									/>
								</div>
							</div>

							<div className="space-y-3">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<div>
										<Label>Formas de pagamento</Label>
										<p className="text-xs text-muted-foreground">
											Ex.: PIX R$ 20,00 + dinheiro R$ 20,00 + cartão R$ 60,00.
										</p>
									</div>
									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={isPending}
										onClick={adicionarLinha}
									>
										<IconPlus className="size-4 mr-1" />
										Adicionar forma
									</Button>
								</div>
								{linhas.map((linha, index) => (
									<div
										key={linha.id}
										className="grid grid-cols-1 gap-2 items-end rounded-md border p-2 sm:grid-cols-[1fr_1fr_8rem_auto]"
									>
										<div className="grid gap-1">
											<Label className="text-xs">Meio {index + 1}</Label>
											<Select
												value={linha.metodo}
												onValueChange={(metodo) =>
													setLinhas((prev) =>
														prev.map((l) =>
															l.id === linha.id ? { ...l, metodo } : l,
														),
													)
												}
												disabled={isPending}
											>
												<SelectTrigger>
													<SelectValue placeholder="Meio" />
												</SelectTrigger>
												<SelectContent>
													{meiosPagamento.map((meio) => (
														<SelectItem key={meio.id} value={meio.id}>
															{meio.descricao}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
										</div>
										<div className="grid gap-1">
											<Label className="text-xs">Conta</Label>
											<Select
												value={linha.conta}
												onValueChange={(conta) =>
													setLinhas((prev) =>
														prev.map((l) =>
															l.id === linha.id ? { ...l, conta } : l,
														),
													)
												}
												disabled={isPending}
											>
												<SelectTrigger>
													<SelectValue placeholder="Conta" />
												</SelectTrigger>
												<SelectContent>
													{contas.map((conta) => (
														<SelectItem key={conta.id} value={conta.id}>
															{conta.descricao || conta.agencia || conta.id}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
										</div>
										<div className="grid gap-1">
											<Label className="text-xs">Valor</Label>
											<Input
												value={linha.valor}
												onChange={(e) =>
													setLinhas((prev) =>
														prev.map((l) =>
															l.id === linha.id
																? { ...l, valor: e.target.value }
																: l,
														),
													)
												}
												disabled={isPending}
											/>
										</div>
										<Button
											type="button"
											variant="ghost"
											size="icon"
											disabled={isPending || linhas.length <= 1}
											onClick={() =>
												setLinhas((prev) =>
													prev.filter((l) => l.id !== linha.id),
												)
											}
										>
											<IconTrash className="size-4" />
										</Button>
									</div>
								))}
								{restanteParaQuitar < -0.009 && (
									<p className="text-xs text-destructive">
										Soma das formas ({formatarMoeda(somaLinhas)}) passa do valor
										a quitar ({formatarMoeda(valorAQuitar)}).
									</p>
								)}
								{restanteParaQuitar > 0.009 && (
									<p className="text-xs text-muted-foreground">
										Falta quitar {formatarMoeda(restanteParaQuitar)}. Adicione
										outra forma ou aumente os valores. A confirmação com valor
										menor gera baixa parcial.
									</p>
								)}
								{totalQuitado && (
									<p className="text-xs text-emerald-700">
										Total quitado em {linhas.length}{" "}
										{linhas.length === 1 ? "forma" : "formas"} de pagamento.
									</p>
								)}
							</div>
						</>
					)}

					<div className="grid gap-2">
						<Label htmlFor="historico-baixa">Histórico</Label>
						<Textarea
							id="historico-baixa"
							value={historico}
							onChange={(e) => setHistorico(e.target.value)}
							disabled={isPending}
							rows={2}
							placeholder="Opcional — se vazio, usa o resumo dos meios"
						/>
					</div>
				</div>

				<DialogFooter>
					<Button
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={isPending}
					>
						Cancelar
					</Button>
					<Button
						onClick={handleConfirm}
						disabled={!podeConfirmar || isPending}
					>
						{isPending ? "Processando..." : "Confirmar baixa"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
