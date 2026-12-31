import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	type CfopFormData,
	cfopFormDefaultValues,
} from "@/schemas/cfop.schema";
import { NaturezaAbaGeral } from "./natureza-aba-geral";

function FormularioNaturezaGeral({
	valores,
}: {
	valores?: Partial<CfopFormData>;
}) {
	const form = useForm<CfopFormData>({
		defaultValues: {
			...cfopFormDefaultValues,
			...valores,
		},
	});

	return (
		<NaturezaAbaGeral
			control={form.control}
			errors={form.formState.errors}
			register={form.register}
			planosContas={[]}
			tiposDocumento={[]}
			naturezas={[]}
		/>
	);
}

describe("NaturezaAbaGeral tributação padrão", () => {
	beforeEach(() => {
		Element.prototype.scrollIntoView = vi.fn();
	});

	it("mostra selects de CST padrão em vez de campo livre", async () => {
		const usuario = userEvent.setup();
		render(<FormularioNaturezaGeral />);

		expect(
			screen.getByText("Código da situaçao tributaria do ICMS"),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("textbox", {
				name: "Código da situaçao tributaria do ICMS",
			}),
		).not.toBeInTheDocument();

		const selects = screen.getAllByRole("combobox");
		const selectIcms = selects.find((elemento) =>
			elemento.id.endsWith("-situacaotributaria"),
		);
		expect(selectIcms).toBeTruthy();

		await usuario.click(selectIcms as HTMLElement);
		expect(
			await screen.findByRole("option", { name: "Não informado" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("option", { name: "40 - Isenta" }),
		).toBeInTheDocument();
	});

	it("mantém o tipo de preço escolhido ao desmontar a aba", async () => {
		const usuario = userEvent.setup();
		let lerValores: () => CfopFormData = () => cfopFormDefaultValues;

		function Harness({ mostrar }: { mostrar: boolean }) {
			const form = useForm<CfopFormData>({
				defaultValues: cfopFormDefaultValues,
			});
			lerValores = form.getValues;
			if (!mostrar) return null;
			return (
				<NaturezaAbaGeral
					control={form.control}
					errors={form.formState.errors}
					register={form.register}
					planosContas={[]}
					tiposDocumento={[]}
					naturezas={[]}
				/>
			);
		}

		const { rerender } = render(<Harness mostrar />);
		const selectTipoPreco = screen
			.getAllByRole("combobox")
			.find((elemento) => elemento.id.endsWith("-tipovalorpreco"));
		expect(selectTipoPreco).toBeTruthy();

		await usuario.click(selectTipoPreco as HTMLElement);
		await usuario.click(await screen.findByRole("option", { name: "Custo" }));
		expect(lerValores().tipovalorpreco).toBe(1);

		rerender(<Harness mostrar={false} />);
		expect(lerValores().tipovalorpreco).toBe(1);
	});

	it("carrega o CST já gravado no select", () => {
		render(
			<FormularioNaturezaGeral
				valores={{
					situacaotributaria: "40",
					situacaotributariasn: "400",
					cstpis: "01",
				}}
			/>,
		);

		expect(screen.getByText("40 - Isenta")).toBeInTheDocument();
		expect(
			screen.getByText("400 - Não tributada pelo Simples Nacional"),
		).toBeInTheDocument();
		expect(
			screen.getAllByText("01 - Operação tributável (alíquota básica)").length,
		).toBeGreaterThan(0);
	});

	it("permite selecionar o tipo de produto", async () => {
		const usuario = userEvent.setup();
		let lerValores: () => CfopFormData = () => cfopFormDefaultValues;

		function Harness() {
			const form = useForm<CfopFormData>({
				defaultValues: cfopFormDefaultValues,
			});
			lerValores = form.getValues;
			return (
				<NaturezaAbaGeral
					control={form.control}
					errors={form.formState.errors}
					register={form.register}
					planosContas={[]}
					tiposDocumento={[]}
					naturezas={[]}
				/>
			);
		}

		render(<Harness />);
		const selectTipoProduto = screen
			.getAllByRole("combobox")
			.find((elemento) => elemento.id.endsWith("-tipoproduto"));
		expect(selectTipoProduto).toBeTruthy();

		await usuario.click(selectTipoProduto as HTMLElement);
		await usuario.click(
			await screen.findByRole("option", { name: "00 — Material para revenda" }),
		);
		expect(lerValores().tipoproduto).toBe("00");
	});
});
