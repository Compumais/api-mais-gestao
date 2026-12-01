import * as path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		environment: "node",
		globals: true,
		testTimeout: 30_000,
		include: ["e2e-fiscal/**/*.e2e.ts"],
		exclude: ["node_modules", "dist", ".idea", ".git", ".cache"],
		setupFiles: ["./e2e-fiscal/setup-e2e.ts"],
	},
	resolve: {
		alias: {
			"@": path.resolve(__dirname, "../src"),
			"@mais-gestao/nfe-emissao-shared": path.resolve(
				__dirname,
				"../../packages/nfe-emissao-shared/src/index.ts",
			),
		},
	},
});
