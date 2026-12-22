/**
 * Espelha `packages/nfe-emissao-shared/src/arredondar-moeda.ts`.
 * Arredondamento decimal half-up para 2 casas decimais sem ruído binário IEEE 754
 * (ex.: 7.5 * 174.67 = 1310.0249999999999 -> 1310.03, alinhado ao `round(..., 2)` do PHP).
 */
export function round2(value: number): number {
	if (!Number.isFinite(value) || value === 0) return 0;
	const abs = Math.abs(value);
	const scaled = Math.round(abs * 1e4) / 1e2;
	const rounded = Math.round(scaled + 1e-9) / 100;
	return value < 0 ? -rounded : rounded;
}
