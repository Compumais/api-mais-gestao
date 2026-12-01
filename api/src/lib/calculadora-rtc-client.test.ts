import { afterEach, describe, expect, it, vi } from "vitest";
import {
	calculoRtcHabilitado,
	obterUrlsCalculadoraRtc,
	verificarSaudeCalculadorasRtc,
} from "./calculadora-rtc-client.js";

describe("calculadora-rtc-client", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
		vi.unstubAllGlobals();
	});

	it("mantém o cálculo desligado sem a flag", () => {
		vi.stubEnv("RTC_CALCULO_HABILITADO", "");
		expect(calculoRtcHabilitado()).toBe(false);
	});

	it("liga o cálculo com true, 1 ou sim", () => {
		vi.stubEnv("RTC_CALCULO_HABILITADO", "true");
		expect(calculoRtcHabilitado()).toBe(true);
		vi.stubEnv("RTC_CALCULO_HABILITADO", "1");
		expect(calculoRtcHabilitado()).toBe(true);
		vi.stubEnv("RTC_CALCULO_HABILITADO", "sim");
		expect(calculoRtcHabilitado()).toBe(true);
	});

	it("usa as portas locais padrão", () => {
		vi.stubEnv("RTC_REGIME_REGULAR_URL", "");
		vi.stubEnv("RTC_SIMPLES_NACIONAL_URL", "");
		vi.stubEnv("RTC_DANFSE_URL", "");
		expect(obterUrlsCalculadoraRtc()).toEqual({
			regimeRegular: "http://127.0.0.1:8090",
			simplesNacional: "http://127.0.0.1:8092",
			danfse: "http://127.0.0.1:8093",
		});
	});

	it("reporta indisponível quando o fetch falha", async () => {
		vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
		await expect(verificarSaudeCalculadorasRtc()).resolves.toEqual({
			regimeRegular: false,
			simplesNacional: false,
			danfse: false,
		});
	});
});
