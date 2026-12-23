import * as path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		name: "integration",
		environment: "node",
		globals: true,
		fileParallelism: false,
		testTimeout: 60000,
		include: ["src/test/integration/**/*.test.ts"],
		setupFiles: ["./src/test/integration/setup.ts"],
	},
	resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
});
