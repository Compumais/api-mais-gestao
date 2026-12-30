import { describe, expect, it } from "vitest";
import { gerarTemplateProdutosService } from "@/service/produto/gerar-template-produtos.js";
import {
	COLUNAS_FISCAIS_PRODUTO,
	COLUNAS_REFORMA_TRIBUTARIA_PRODUTO,
	validarArquivoImportacaoProdutos,
} from "./produtos-importacao.js";

const CABECALHO =
	"Código;EAN;Referência;Nome;Grupo;Unidade;Preço;Custo;NCM;CEST;Origem;MVA;Estoque;Alíquota ICMS interna;Alíquota PIS saída;Alíquota COFINS saída";

describe("validarArquivoImportacaoProdutos", () => {
	it("lê CSV com ponto e vírgula, MVA e alíquotas no formato brasileiro", async () => {
		const csv = [
			CABECALHO,
			"1;7891000055120;REF01;Refrigerante 2L;BEBIDAS;UN;9,90;5,50;22021000;;0;40,00;10;18,00;1,65;7,60",
		].join("\n");

		const resultado = await validarArquivoImportacaoProdutos("csv", csv);

		expect(resultado.errosGerais).toEqual([]);
		expect(resultado.totalErros).toBe(0);
		expect(resultado.produtos).toHaveLength(1);
		expect(resultado.produtos[0]).toMatchObject({
			codigo: 1,
			ean: "7891000055120",
			nome: "Refrigerante 2L",
			grupo: "BEBIDAS",
			unidade: "UN",
			preco: "9.90",
			custo: "5.50",
			ncm: "22021000",
			origem: 0,
			mva: "40.00",
			estoque: 10,
		});
		expect(resultado.produtos[0]?.aliquotas).toMatchObject({
			aliquotaicmsinterna: "18.00",
			aliquotapis: "1.65",
			aliquotacofins: "7.60",
		});
	});

	it("lê colunas fiscais da aba Impostos", async () => {
		const csv = [
			[
				"Nome",
				"Grupo",
				"Unidade",
				"Preço",
				"NCM",
				"CFOP de entrada",
				"Tipo de produto",
				"CST/CSOSN entrada",
				"CFOP NF saída",
				"CFOP ECF/NFC-e",
				"CST ICMS contribuinte",
				"CSOSN ICMS contribuinte",
				"CST ICMS não contribuinte",
				"CSOSN ICMS não contribuinte",
				"CST IPI entrada",
				"CST IPI saída",
				"CST PIS entrada",
				"CST COFINS entrada",
				"CST PIS saída",
				"CST COFINS saída",
			].join(";"),
			[
				"Refrigerante 2L",
				"BEBIDAS",
				"UN",
				"9,90",
				"22021000",
				"1102",
				"04",
				"00",
				"5102",
				"5102",
				"00",
				"102",
				"00",
				"102",
				"00",
				"50",
				"50",
				"50",
				"01",
				"01",
			].join(";"),
		].join("\n");

		const resultado = await validarArquivoImportacaoProdutos("csv", csv);

		expect(resultado.errosGerais).toEqual([]);
		expect(resultado.totalErros).toBe(0);
		expect(resultado.produtos[0]).toMatchObject({
			cfopEntrada: "1102",
			tipoproduto: "04",
			situacaotributariasnentrada: "00",
			cfopSaida: "5102",
			cfopNfce: "5102",
			cst: "00",
			csosn: "102",
			tributacaoespecial: "00",
			tributacaosn: "102",
			cstipientrada: "00",
			cstipisaida: "50",
			cstpisentrada: "50",
			cstcofinsentrada: "50",
			cstpis: "01",
			cstcofins: "01",
		});
	});

	it("marca código e EAN duplicados no arquivo", async () => {
		const csv = [
			"Nome;Grupo;Unidade;Preço;NCM;Código;EAN",
			"Produto A;GERAL;UN;10,00;22021000;1;7891000055120",
			"Produto B;GERAL;UN;12,00;22021000;1;7891000055120",
		].join("\n");

		const resultado = await validarArquivoImportacaoProdutos("csv", csv);

		expect(resultado.produtos[1]?.erros.join(" ")).toContain("Código");
		expect(resultado.produtos[1]?.erros.join(" ")).toContain("EAN");
		expect(resultado.totalErros).toBeGreaterThan(0);
	});

	it("exige colunas obrigatórias", async () => {
		const csv = "Código;Nome\n1;Produto";
		const resultado = await validarArquivoImportacaoProdutos("csv", csv);

		expect(resultado.errosGerais[0]).toContain("Colunas obrigatórias ausentes");
		expect(resultado.errosGerais[0]).toContain("Grupo");
		expect(resultado.errosGerais[0]).toContain("Unidade");
		expect(resultado.errosGerais[0]).toContain("Preço");
		expect(resultado.errosGerais[0]).toContain("NCM");
	});

	it("marca código duplicado no arquivo", async () => {
		const csv = [
			"Nome;Grupo;Unidade;Preço;NCM;Código",
			"Produto A;GERAL;UN;10,00;22021000;1",
			"Produto B;GERAL;UN;12,00;22021000;1",
		].join("\n");

		const resultado = await validarArquivoImportacaoProdutos("csv", csv);

		expect(resultado.produtos[1]?.erros.join(" ")).toContain("duplicado");
		expect(resultado.totalErros).toBeGreaterThan(0);
	});

	it("rejeita MVA inválida", async () => {
		const csv = [
			"Nome;Grupo;Unidade;Preço;NCM;MVA",
			"Produto A;GERAL;UN;10,00;22021000;abc",
		].join("\n");

		const resultado = await validarArquivoImportacaoProdutos("csv", csv);

		expect(resultado.produtos[0]?.erros.join(" ")).toContain("MVA");
	});

	it("aceita status ativo ou inativo e assume ativo quando a coluna está vazia", async () => {
		const csv = [
			"Nome;Grupo;Unidade;Preço;NCM;Status",
			"Produto A;GERAL;UN;10,00;22021000;ativo",
			"Produto B;GERAL;UN;12,00;22021000;inativo",
			"Produto C;GERAL;UN;8,00;22021000;",
		].join("\n");

		const resultado = await validarArquivoImportacaoProdutos("csv", csv);

		expect(resultado.errosGerais).toEqual([]);
		expect(resultado.totalErros).toBe(0);
		expect(resultado.produtos[0]?.inativo).toBe(0);
		expect(resultado.produtos[1]?.inativo).toBe(1);
		expect(resultado.produtos[2]?.inativo).toBe(0);
	});

	it("lê colunas da reforma tributária com aliases e percentual de 4 casas", async () => {
		const csv = [
			[
				"Nome",
				"Grupo",
				"Unidade",
				"Preço",
				"NCM",
				"CST IBS",
				"cClassTrib",
				"Alíquota CBS",
				"% redução alíquota CBS",
				"Alíquota IBS UF",
				"Alíquota IBS Municipal",
				"% redução alíquota IBS",
				"% diferimento CBS",
				"% diferimento IBS",
				"% crédito presumido CBS",
				"% crédito presumido IBS",
			].join(";"),
			[
				"Refrigerante 2L",
				"BEBIDAS",
				"UN",
				"9,90",
				"22021000",
				"000",
				"000001",
				"0,90",
				"60",
				"0,10",
				"0",
				"60",
				"5",
				"10",
				"3",
				"2",
			].join(";"),
		].join("\n");

		const resultado = await validarArquivoImportacaoProdutos("csv", csv);

		expect(resultado.errosGerais).toEqual([]);
		expect(resultado.totalErros).toBe(0);
		expect(resultado.produtos[0]).toMatchObject({
			cstibs: "000",
			classtributariaibs: "000001",
		});
		expect(resultado.produtos[0]?.reforma).toMatchObject({
			aliquotacbs: "0.9000",
			percentualreducaocbs: "60.0000",
			aliquotibsuf: "0.1000",
			aliquotibsmun: "0.0000",
			percentualreducaoibs: "60.0000",
			percentualdiferimentocbs: "5.0000",
			percentualdiferimentoibs: "10.0000",
			percentualcreditopresumidocbs: "3.0000",
			percentualcreditopresumidoibs: "2.0000",
		});
	});

	it("lê o layout da planilha com classificação cClassTrib e alíquota IBS", async () => {
		const csv = [
			"Nome;Grupo;Unidade;Preço;NCM;CST IBS/CBS;Classificação tributária (cClassTrib);Alíquota IBS;Alíquota CBS",
			"Ovos;INSUMOS;UN;0,01;04072100;200;200047;0,0600;6,2400",
		].join("\n");

		const resultado = await validarArquivoImportacaoProdutos("csv", csv);

		expect(resultado.errosGerais).toEqual([]);
		expect(resultado.totalErros).toBe(0);
		expect(resultado.produtos[0]).toMatchObject({
			cstibs: "200",
			classtributariaibs: "200047",
			reducaoReformaInformada: false,
		});
		expect(resultado.produtos[0]?.reforma).toMatchObject({
			aliquotibsuf: "0.0600",
			aliquotacbs: "6.2400",
			percentualreducaoibs: null,
			percentualreducaocbs: null,
		});
	});

	it("mantém a importação antiga quando a planilha não traz colunas da reforma", async () => {
		const csv = [
			"Nome;Grupo;Unidade;Preço;NCM",
			"Produto A;GERAL;UN;10,00;22021000",
		].join("\n");

		const resultado = await validarArquivoImportacaoProdutos("csv", csv);

		expect(resultado.errosGerais).toEqual([]);
		expect(resultado.totalErros).toBe(0);
		expect(resultado.produtos[0]?.cstibs).toBeNull();
		expect(resultado.produtos[0]?.classtributariaibs).toBeNull();
		expect(resultado.produtos[0]?.reforma.aliquotacbs).toBeNull();
	});

	it("rejeita CST IBS/CBS sem classificação tributária", async () => {
		const csv = [
			"Nome;Grupo;Unidade;Preço;NCM;CST IBS/CBS",
			"Produto A;GERAL;UN;10,00;22021000;000",
		].join("\n");

		const resultado = await validarArquivoImportacaoProdutos("csv", csv);

		expect(resultado.produtos[0]?.erros.join(" ")).toContain(
			"classificação tributária",
		);
		expect(resultado.totalErros).toBeGreaterThan(0);
	});

	it("rejeita status diferente de ativo ou inativo", async () => {
		const csv = [
			"Nome;Grupo;Unidade;Preço;NCM;Status",
			"Produto A;GERAL;UN;10,00;22021000;pendente",
		].join("\n");

		const resultado = await validarArquivoImportacaoProdutos("csv", csv);

		expect(resultado.produtos[0]?.erros.join(" ")).toContain("Status");
		expect(resultado.totalErros).toBeGreaterThan(0);
	});
});

describe("template de importação de produtos", () => {
	it("inclui colunas fiscais preenchíveis no modelo CSV", async () => {
		const resposta = await gerarTemplateProdutosService("csv");

		expect(resposta.success).toBe(true);
		if (!resposta.success) {
			return;
		}

		const csv = resposta.body?.content.toString("utf-8") ?? "";
		expect(csv).toContain("Status");
		for (const coluna of COLUNAS_FISCAIS_PRODUTO) {
			expect(csv).toContain(coluna.cabecalho);
		}
		for (const coluna of COLUNAS_REFORMA_TRIBUTARIA_PRODUTO) {
			expect(csv).toContain(coluna.cabecalho);
		}

		const validacao = await validarArquivoImportacaoProdutos("csv", csv);

		expect(validacao.errosGerais).toEqual([]);
		expect(validacao.produtos).toHaveLength(1);
		expect(validacao.produtos[0]).toMatchObject({
			cfopEntrada: "1102",
			tipoproduto: "04",
			situacaotributariasnentrada: "00",
			cfopSaida: "5102",
			cfopNfce: "5102",
			cst: "00",
			csosn: "102",
			tributacaoespecial: "00",
			tributacaosn: "102",
			cstipientrada: "00",
			cstipisaida: "50",
			cstcofinsentrada: "50",
			cstpisentrada: "50",
			cstpis: "01",
			cstcofins: "01",
			mva: "40.00",
			inativo: 0,
			cstibs: "000",
			classtributariaibs: "000001",
			reducaoReformaInformada: true,
		});
		expect(validacao.produtos[0]?.reforma).toMatchObject({
			aliquotacbs: "0.9000",
			aliquotibsuf: "0.1000",
			aliquotibsmun: "0.0000",
		});
	});
});
