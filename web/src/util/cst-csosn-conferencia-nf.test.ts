import { describe, expect, it } from "vitest";
import { separarCstCsosn } from "./cst-csosn-conferencia-nf";

describe("separarCstCsosn", () => {
	it("separa CST de dois dígitos e CSOSN de três", () => {
		expect(separarCstCsosn("00")).toEqual({ cst: "00", csosn: "" });
		expect(separarCstCsosn("102")).toEqual({ cst: "", csosn: "102" });
	});
});
