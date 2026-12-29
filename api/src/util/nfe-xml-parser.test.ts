import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseNFeXml } from "./nfe-xml-parser.js";

const xmlIbsCbs = readFileSync(
	join(dirname(fileURLToPath(import.meta.url)), "__fixtures__", "nfe-entrada-ibscbs.xml"),
	"utf8",
);

const xmlSemIbsCbs = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">
  <NFe>
    <infNFe Id="NFe35250612345678000190550010000000011000000010" versao="4.00">
      <ide>
        <nNF>1</nNF>
        <serie>1</serie>
        <mod>55</mod>
        <dhEmi>2025-06-01T10:00:00-03:00</dhEmi>
      </ide>
      <emit>
        <CNPJ>12345678000190</CNPJ>
        <xNome>FORNECEDOR TESTE LTDA</xNome>
      </emit>
      <det nItem="1">
        <prod>
          <cProd>10</cProd>
          <xProd>PRODUTO ANTIGO</xProd>
          <NCM>22021000</NCM>
          <CFOP>5102</CFOP>
          <uCom>UN</uCom>
          <qCom>1.0000</qCom>
          <vUnCom>10.00</vUnCom>
          <vProd>10.00</vProd>
        </prod>
        <imposto>
          <ICMS>
            <ICMS00>
              <orig>0</orig>
              <CST>00</CST>
              <vBC>10.00</vBC>
              <pICMS>18.00</pICMS>
              <vICMS>1.80</vICMS>
            </ICMS00>
          </ICMS>
        </imposto>
      </det>
      <total>
        <ICMSTot>
          <vBC>10.00</vBC>
          <vICMS>1.80</vICMS>
          <vProd>10.00</vProd>
          <vNF>10.00</vNF>
        </ICMSTot>
      </total>
    </infNFe>
  </NFe>
</nfeProc>`;

describe("parseNFeXml IBS/CBS", () => {
	it("importa CST, cClassTrib, bases, alíquotas e valores de IBS/CBS do item e dos totais", () => {
		const parsed = parseNFeXml(xmlIbsCbs);
		const item = parsed.itens[0];

		expect(item?.cstibs).toBe("000");
		expect(item?.classtributariaibs).toBe("000001");
		expect(item?.baseibscbs).toBe("100.00");
		expect(item?.aliquotibsuf).toBe("0.1000");
		expect(item?.valoribsuf).toBe("0.10");
		expect(item?.aliquotibsmun).toBe("0.0000");
		expect(item?.valoribsmun).toBe("0.00");
		expect(item?.valoribs).toBe("0.10");
		expect(item?.aliquotacbs).toBe("0.9000");
		expect(item?.valorcbs).toBe("0.90");
		expect(parsed.baseibscbs).toBe("100.00");
		expect(parsed.valoribsuf).toBe("0.10");
		expect(parsed.valoribsmun).toBe("0.00");
		expect(parsed.valoribs).toBe("0.10");
		expect(parsed.valorcbs).toBe("0.90");
	});

	it("mantém XML antigo sem grupo IBSCBS", () => {
		const parsed = parseNFeXml(xmlSemIbsCbs);
		const item = parsed.itens[0];

		expect(item?.descricaoproduto).toBe("PRODUTO ANTIGO");
		expect(item?.icms).toBe("1.80");
		expect(item?.cstibs).toBeUndefined();
		expect(item?.classtributariaibs).toBeUndefined();
		expect(item?.valoribs).toBeUndefined();
		expect(item?.valorcbs).toBeUndefined();
		expect(parsed.valoribs).toBeUndefined();
		expect(parsed.valorcbs).toBeUndefined();
	});

	it("calcula vIBS pela soma de UF e município quando o XML omite vIBS", () => {
		const xmlSemVibs = xmlIbsCbs.replace("<vIBS>0.10</vIBS>", "");
		const parsed = parseNFeXml(xmlSemVibs);

		expect(parsed.itens[0]?.valoribs).toBe("0.10");
	});

	it("extrai o CNPJ do destinatário", () => {
		const parsed = parseNFeXml(xmlIbsCbs);
		expect(parsed.cnpjdestinatario).toBe("98765432000111");
	});

	it("extrai o endereço do emitente para o cabeçalho da conferência", () => {
		const xmlComEndereco = xmlIbsCbs.replace(
			/<enderEmit>\s*<UF>SP<\/UF>\s*<\/enderEmit>/,
			`<enderEmit>
          <xLgr>Avenida Maringa</xLgr>
          <nro>1364</nro>
          <xBairro>Emiliano Perneta</xBairro>
          <xMun>Pinhais</xMun>
          <UF>PR</UF>
          <CEP>83324442</CEP>
        </enderEmit>`,
		);
		const parsed = parseNFeXml(xmlComEndereco);
		expect(parsed.enderecoemitente).toBe("Avenida Maringa");
		expect(parsed.numeroenderecoemitente).toBe("1364");
		expect(parsed.bairroemitente).toBe("Emiliano Perneta");
		expect(parsed.cidadeemitente).toBe("Pinhais");
		expect(parsed.ufemitente).toBe("PR");
		expect(parsed.cepemitente).toBe("83324442");
	});

	it("extrai o CPF do destinatário quando a nota é de pessoa física", () => {
		const xmlCpf = xmlIbsCbs.replace(
			"<CNPJ>98765432000111</CNPJ>",
			"<CPF>52998224725</CPF>",
		);
		const parsed = parseNFeXml(xmlCpf);
		expect(parsed.cnpjdestinatario).toBe("52998224725");
	});
});
