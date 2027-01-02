import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { montarHtmlDanfce } from "./danfce-html";
import {
	formatarChaveDanfce,
	formatarCnpjDanfce,
	formatarProtocoloDanfce,
	juntarDadosDanfce,
	LARGURA_DANFCE,
	MARCADOR_QR_DANFCE,
	montarTextoDanfce,
} from "./danfce-layout";
import {
	parseIbsCbsTot,
	parseXmlDanfce,
	rotuloFormaPagamentoNfce,
} from "./danfce-xml";
import { svgQrCode } from "./qr-svg";

const XML_DANFCE = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc>
  <NFe>
    <infNFe Id="NFe31260810579611000190650100000001021349497532" versao="4.00">
      <ide>
        <serie>10</serie>
        <nNF>102</nNF>
        <dhEmi>2026-08-18T14:18:54-03:00</dhEmi>
        <tpAmb>2</tpAmb>
        <tpEmis>1</tpEmis>
      </ide>
      <emit>
        <CNPJ>10579611000190</CNPJ>
        <xNome>COMPUMAIS INFORMATICA LTDA</xNome>
        <xFant>COMPUMAIS</xFant>
        <IE>0011058410008</IE>
        <CRT>1</CRT>
        <enderEmit>
          <xLgr>AVENIDA CORONEL JOSE AFONSO DE ALMEIDA</xLgr>
          <nro>143</nro>
          <xBairro>CENTRO</xBairro>
          <xMun>SACRAMENTO</xMun>
          <UF>MG</UF>
          <CEP>38190000</CEP>
          <fone>3433511861</fone>
        </enderEmit>
      </emit>
      <dest>
        <CNPJ>99999999000191</CNPJ>
        <xNome>NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL</xNome>
        <enderDest>
          <xLgr>RUA TESTE</xLgr>
          <nro>100</nro>
          <xBairro>CENTRO</xBairro>
          <xMun>MUNICIPIO</xMun>
          <UF>MG</UF>
        </enderDest>
      </dest>
      <det nItem="1">
        <prod>
          <cProd>000001</cProd>
          <xProd>NOTA FISCAL EMITIDA EM AMBIENTE DE HOM</xProd>
          <uCom>UN</uCom>
          <qCom>1.0000</qCom>
          <vUnCom>20.00</vUnCom>
          <vProd>20.00</vProd>
        </prod>
      </det>
      <total>
        <ICMSTot>
          <vProd>20.00</vProd>
          <vDesc>0.00</vDesc>
          <vFrete>0.00</vFrete>
          <vSeg>0.00</vSeg>
          <vOutro>0.00</vOutro>
          <vNF>20.00</vNF>
          <vTotTrib>1.23</vTotTrib>
        </ICMSTot>
      </total>
      <pag>
        <detPag>
          <tPag>03</tPag>
          <vPag>20.00</vPag>
        </detPag>
        <vTroco>0.00</vTroco>
      </pag>
      <infAdic>
        <infCpl>DOCUMENTO EMITIDO POR ME OU EPP OPTANTE PELO SIMPLES NACIONAL. NAO GERA DIREITO A CREDITO FISCAL DE ICMS.</infCpl>
      </infAdic>
      <infNFeSupl>
        <qrCode>https://hportalsped.fazenda.mg.gov.br/portalnfce?p=31260810579611000190650100000001021349497532|2|2|1|A1</qrCode>
        <urlChave>https://hportalsped.fazenda.mg.gov.br/portalnfce</urlChave>
      </infNFeSupl>
    </infNFe>
  </NFe>
  <protNFe>
    <infProt>
      <nProt>131260000777040</nProt>
      <dhRecbto>2026-08-18T14:17:14-03:00</dhRecbto>
    </infProt>
  </protNFe>
</nfeProc>`;

describe("DANFE NFC-e", () => {
	it("parseia XML autorizado no layout do cupom térmico", () => {
		const dados = parseXmlDanfce(XML_DANFCE);
		assert.equal(dados.emitente?.nome, "COMPUMAIS INFORMATICA LTDA");
		assert.equal(dados.emitente?.fantasia, "COMPUMAIS");
		assert.equal(dados.emitente?.cnpj, "10579611000190");
		assert.equal(dados.emitente?.cep, "38190000");
		assert.equal(dados.homologacao, true);
		assert.equal(dados.contingencia, false);
		assert.equal(dados.itens?.[0]?.codigo, "000001");
		assert.equal(dados.itens?.[0]?.nItem, 1);
		assert.equal(dados.valorPagar, 20);
		assert.equal(dados.vTotTrib, 1.23);
		assert.equal(dados.pagamentos?.[0]?.tipo, "CARTAO DE CREDITO");
		assert.equal(dados.numero, 102);
		assert.equal(dados.serie, 10);
		assert.equal(dados.protocolo, "131260000777040");
		assert.match(dados.urlChave ?? "", /portalnfce/);
		assert.equal(dados.consumidor?.tipo, "cnpj");
	});

	it("imprime cabeçalho, itens, pagamento, chave, protocolo e QR", () => {
		const dados = juntarDadosDanfce(parseXmlDanfce(XML_DANFCE), {});
		const texto = montarTextoDanfce(dados);
		assert.match(texto, /COMPUMAIS/);
		assert.match(texto, /COMPUMAIS INFORMATICA LTDA/);
		assert.match(texto, /CNPJ: 10\.579\.611\/0001-90/);
		assert.match(texto, /IE: 0011058410008/);
		assert.match(texto, /SACRAMENTO\/MG/);
		assert.match(texto, /CEP 38190-000/);
		assert.match(texto, /Fone: \(34\) 3351-1861/);
		assert.match(texto, /DANFE NFC-e/);
		assert.match(texto, /Documento Auxiliar da Nota Fiscal/);
		assert.match(texto, /Consumidor Eletronica/);
		assert.match(texto, /Nao permite aproveitamento de credito de ICMS/);
		assert.match(texto, /SEM VALOR FISCAL/);
		assert.match(texto, /# CODIGO DESCRICAO/);
		assert.match(texto, /000001/);
		assert.doesNotMatch(texto, /Desconto R\$/);
		assert.doesNotMatch(texto, /Frete R\$/);
		assert.match(texto, /Valor a pagar R\$/);
		assert.match(texto, /FORMA DE PAGAMENTO/);
		assert.match(texto, /CARTAO DE CREDITO/);
		assert.match(texto, /Consulte pela Chave de Acesso em/);
		assert.match(texto, /hportalsped\.fazenda\.mg\.gov\.br\/portalnfce/);
		assert.match(texto, /3126 0810 5796 1100 0190 6501/);
		assert.match(texto, /4949 7532/);
		assert.match(texto, /CONSUMIDOR/);
		assert.match(texto, /CNPJ: 99\.999\.999\/0001-91/);
		assert.match(texto, /NFC-e n\. 000000102  Serie 010/);
		assert.match(texto, /Protocolo de autorizacao:/);
		assert.match(texto, /131 2600007770 40/);
		assert.match(texto, /18\/08\/2026 14:17:14/);
		assert.match(texto, /Lei Federal/);
		assert.match(texto, /12\.741\/2012/);
		assert.match(texto, /R\$ 1,23/);
		assert.match(texto, /SIMPLES NACIONAL/);
		assert.ok(texto.includes(MARCADOR_QR_DANFCE));
	});

	it("trata CNPJ fictício de produção como consumidor não identificado", () => {
		const xml = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc>
  <NFe>
    <infNFe Id="NFe31260956259933000152650010000227311993681834" versao="4.00">
      <ide>
        <serie>1</serie>
        <nNF>22731</nNF>
        <dhEmi>2026-09-01T18:15:47-03:00</dhEmi>
        <tpAmb>1</tpAmb>
        <tpEmis>1</tpEmis>
      </ide>
      <emit>
        <CNPJ>56259933000152</CNPJ>
        <xNome>Vinicius Eduardo da Costa LTDA</xNome>
      </emit>
      <dest>
        <CNPJ>99999999000191</CNPJ>
        <xNome>CONSUMIDOR NAO IDENTIFICADO</xNome>
        <indIEDest>9</indIEDest>
      </dest>
      <det nItem="1">
        <prod>
          <cProd>6</cProd>
          <xProd>PASTEL</xProd>
          <qCom>1.0000</qCom>
          <uCom>UN</uCom>
          <vUnCom>11.00</vUnCom>
          <vProd>11.00</vProd>
        </prod>
      </det>
      <total><ICMSTot><vNF>11.00</vNF><vProd>11.00</vProd><vDesc>0.00</vDesc></ICMSTot></total>
      <pag><detPag><tPag>01</tPag><vPag>11.00</vPag></detPag></pag>
    </infNFe>
  </NFe>
</nfeProc>`;
		const dados = juntarDadosDanfce(parseXmlDanfce(xml), {});
		const texto = montarTextoDanfce(dados);
		assert.match(texto, /CONSUMIDOR NAO IDENTIFICADO/);
		assert.doesNotMatch(texto, /99\.999\.999\/0001-91/);
	});

	it("omite grupo dest e imprime consumidor não identificado", () => {
		const xml = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc>
  <NFe>
    <infNFe Id="NFe31260956259933000152650010000227311993681834" versao="4.00">
      <ide>
        <serie>1</serie>
        <nNF>22731</nNF>
        <dhEmi>2026-09-01T18:15:47-03:00</dhEmi>
        <tpAmb>1</tpAmb>
        <tpEmis>1</tpEmis>
      </ide>
      <emit>
        <CNPJ>56259933000152</CNPJ>
        <xNome>Vinicius Eduardo da Costa LTDA</xNome>
      </emit>
      <det nItem="1">
        <prod>
          <cProd>6</cProd>
          <xProd>PASTEL</xProd>
          <qCom>1.0000</qCom>
          <uCom>UN</uCom>
          <vUnCom>11.00</vUnCom>
          <vProd>11.00</vProd>
        </prod>
      </det>
      <total><ICMSTot><vNF>11.00</vNF><vProd>11.00</vProd><vDesc>0.00</vDesc></ICMSTot></total>
      <pag><detPag><tPag>01</tPag><vPag>11.00</vPag></detPag></pag>
    </infNFe>
  </NFe>
</nfeProc>`;
		const dados = juntarDadosDanfce(parseXmlDanfce(xml), {});
		const texto = montarTextoDanfce(dados);
		assert.match(texto, /CONSUMIDOR NAO IDENTIFICADO/);
	});

	it("formata chave, CNPJ e protocolo como no DANFE", () => {
		assert.equal(
			formatarChaveDanfce("31260810579611000190650100000001021349497532"),
			"3126 0810 5796 1100 0190 6501 0000 0001 0213 4949 7532",
		);
		assert.equal(formatarCnpjDanfce("10579611000190"), "10.579.611/0001-90");
		assert.equal(
			formatarProtocoloDanfce("131260000777040"),
			"131 2600007770 40",
		);
	});

	it("mapeia tPag 03 para CARTAO DE CREDITO e 17 para PIX", () => {
		assert.equal(rotuloFormaPagamentoNfce("03"), "CARTAO DE CREDITO");
		assert.equal(rotuloFormaPagamentoNfce(17), "PIX");
	});

	it("usa fallback da venda quando o XML de contingência é incompleto", () => {
		const xml =
			parseXmlDanfce(`<NFe><infNFe Id="NFe31260810579611000190650100000001021349497532">
      <ide><tpEmis>9</tpEmis><tpAmb>2</tpAmb><nNF>102</nNF><serie>10</serie></ide>
      <emit><CNPJ>10579611000190</CNPJ></emit>
    </infNFe></NFe>`);
		const dados = juntarDadosDanfce(xml, {
			emitente: {
				nome: "COMPUMAIS",
				cnpj: "10579611000190",
				ie: "0011058410008",
				logradouro: "AVENIDA TESTE",
				numero: "143",
				bairro: "CENTRO",
				municipio: "SACRAMENTO",
				uf: "MG",
			},
			itens: [
				{
					codigo: "1",
					descricao: "Produto",
					quantidade: 1,
					unidade: "UN",
					unitario: 20,
					total: 20,
				},
			],
			valorProdutos: 20,
			valorPagar: 20,
			pagamentos: [{ tipo: "DINHEIRO", valor: 20 }],
			protocolo: undefined,
			pendenteAutorizacao: true,
		});
		const texto = montarTextoDanfce(dados);
		assert.match(texto, /EMITIDA EM CONTINGENCIA/);
		assert.match(texto, /Pendente de autorizacao/);
		assert.match(texto, /COMPUMAIS/);
	});

	it("usa o portal de MG mesmo quando o QR antigo aponta para SP", () => {
		const xml = parseXmlDanfce(`<NFe>
      <infNFe Id="NFe31260810579611000190650100000001021349497532">
        <ide><tpEmis>9</tpEmis><tpAmb>2</tpAmb><nNF>102</nNF><serie>10</serie></ide>
        <emit><CNPJ>10579611000190</CNPJ></emit>
        <infNFeSupl>
          <qrCode>https://www.homologacao.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx?p=31260810579611000190650100000001021349497532|2|2|20.00|1|ABCD</qrCode>
        </infNFeSupl>
      </infNFe>
    </NFe>`);
		const dados = juntarDadosDanfce(xml, {
			emitente: {
				nome: "COMPUMAIS",
				cnpj: "10579611000190",
				uf: "MG",
			},
			homologacao: true,
			qrcode:
				"https://www.homologacao.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx?p=31260810579611000190650100000001021349497532|2|2|20.00|1|ABCD",
		});
		const texto = montarTextoDanfce(dados);
		assert.match(texto, /hportalsped\.fazenda\.mg\.gov\.br\/portalnfce/);
		assert.doesNotMatch(texto, /fazenda\.sp\.gov\.br/);
		assert.match(
			dados.qrcode ?? "",
			/hportalsped\.fazenda\.mg\.gov\.br\/portalnfce/,
		);
		assert.doesNotMatch(dados.qrcode ?? "", /fazenda\.sp\.gov\.br/);
		assert.match(
			dados.qrcode ?? "",
			/\?p=31260810579611000190650100000001021349497532/,
		);
	});

	it("gera HTML com QR e destaque do valor a pagar", () => {
		const dados = juntarDadosDanfce(parseXmlDanfce(XML_DANFCE), {});
		const html = montarHtmlDanfce(dados, "<svg></svg>");
		assert.match(html, /Valor a pagar/);
		assert.match(html, /data:image\/svg\+xml/);
		assert.match(html, /CARTAO DE CREDITO/);
		assert.match(html, /<pre>/);
		assert.match(html, /width: 80mm/);
		assert.match(html, /font-size: 6.4pt/);
		assert.doesNotMatch(html, /overflow: hidden/);
		const texto = montarTextoDanfce(dados);
		assert.ok(
			texto
				.split("\n")
				.every((linha) => linha.replace(MARCADOR_QR_DANFCE, "").length <= LARGURA_DANFCE),
		);
	});

	it("parseia IBSCBSTot da fixture da nota 64 e imprime IBS/CBS com tributos 0,53", () => {
		const xmlFixtureNota64 = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc>
  <NFe>
    <infNFe Id="NFe31270100000000000000650010000000641000000019" versao="4.00">
      <ide>
        <serie>1</serie>
        <nNF>64</nNF>
        <dhEmi>2027-01-02T09:18:00-03:00</dhEmi>
        <tpAmb>1</tpAmb>
        <tpEmis>1</tpEmis>
      </ide>
      <emit>
        <CNPJ>00000000000191</CNPJ>
        <xNome>FIXTURE RECANTO</xNome>
        <CRT>3</CRT>
      </emit>
      <det nItem="1">
        <prod>
          <cProd>1</cProd>
          <xProd>BALA DE GELATINA</xProd>
          <uCom>UN</uCom>
          <qCom>1.0000</qCom>
          <vUnCom>5.00</vUnCom>
          <vProd>5.00</vProd>
        </prod>
        <imposto>
          <IBSCBS>
            <CST>000</CST>
            <cClassTrib>000001</cClassTrib>
            <gIBSCBS>
              <vBC>5.00</vBC>
              <gIBSUF><pIBSUF>0.1000</pIBSUF><vIBSUF>0.01</vIBSUF></gIBSUF>
              <gIBSMun><pIBSMun>0.0000</pIBSMun><vIBSMun>0.00</vIBSMun></gIBSMun>
              <vIBS>0.01</vIBS>
              <gCBS><pCBS>10.4000</pCBS><vCBS>0.52</vCBS></gCBS>
            </gIBSCBS>
          </IBSCBS>
        </imposto>
      </det>
      <total>
        <ICMSTot>
          <vProd>5.00</vProd>
          <vNF>5.00</vNF>
        </ICMSTot>
        <IBSCBSTot>
          <vBCIBSCBS>5.00</vBCIBSCBS>
          <gIBS>
            <gIBSUF><vIBSUF>0.01</vIBSUF></gIBSUF>
            <gIBSMun><vIBSMun>0.00</vIBSMun></gIBSMun>
            <vIBS>0.01</vIBS>
          </gIBS>
          <gCBS><vCBS>0.52</vCBS></gCBS>
        </IBSCBSTot>
      </total>
      <pag><detPag><tPag>01</tPag><vPag>5.00</vPag></detPag></pag>
    </infNFe>
  </NFe>
</nfeProc>`;
		const parsed = parseXmlDanfce(xmlFixtureNota64);
		assert.deepEqual(parsed.ibsCbs, {
			base: 5,
			valorIbs: 0.01,
			valorCbs: 0.52,
		});
		assert.equal(parsed.vTotTrib, null);
		const dados = juntarDadosDanfce(parsed, { destacarIbsCbs: true });
		const texto = montarTextoDanfce(dados);
		assert.match(texto, /BALA DE GELATINA/);
		assert.match(texto, /IBS/);
		assert.match(texto, /0,01/);
		assert.match(texto, /CBS/);
		assert.match(texto, /0,52/);
		assert.match(texto, /R\$ 0,53/);
		assert.equal(parseIbsCbsTot(XML_DANFCE), undefined);
	});

	it("não imprime linha zerada de IBS/CBS em XML antigo sem o grupo", () => {
		const dados = juntarDadosDanfce(parseXmlDanfce(XML_DANFCE), {
			destacarIbsCbs: true,
		});
		const texto = montarTextoDanfce(dados);
		assert.doesNotMatch(texto, /Tributos Reforma/);
		assert.match(texto, /R\$ 1,23/);
	});

	it("com a flag desligada volta ao layout antigo mesmo com IBSCBSTot", () => {
		const xml = `<NFe><infNFe>
      <ide><nNF>64</nNF><serie>1</serie><tpAmb>1</tpAmb></ide>
      <emit><CNPJ>00000000000191</CNPJ><xNome>FIXTURE</xNome></emit>
      <det nItem="1"><prod><cProd>1</cProd><xProd>BALA DE GELATINA</xProd><qCom>1</qCom><uCom>UN</uCom><vUnCom>5.00</vUnCom><vProd>5.00</vProd></prod></det>
      <total>
        <ICMSTot><vNF>5.00</vNF><vProd>5.00</vProd></ICMSTot>
        <IBSCBSTot><vBCIBSCBS>5.00</vBCIBSCBS><gIBS><vIBS>0.01</vIBS></gIBS><gCBS><vCBS>0.52</vCBS></gCBS></IBSCBSTot>
      </total>
    </infNFe></NFe>`;
		const dados = juntarDadosDanfce(parseXmlDanfce(xml), {
			destacarIbsCbs: false,
		});
		const texto = montarTextoDanfce(dados);
		assert.doesNotMatch(texto, /Tributos Reforma/);
		assert.doesNotMatch(texto, /R\$ 0,53/);
		assert.match(texto, /R\$ 0,00/);
	});

	it("gera SVG de QR Code a partir da URL da NFC-e", () => {
		const svg = svgQrCode(
			"https://hportalsped.fazenda.mg.gov.br/portalnfce?p=3126",
		);
		assert.match(svg, /<svg/);
		assert.match(svg, /viewBox/);
	});
});
