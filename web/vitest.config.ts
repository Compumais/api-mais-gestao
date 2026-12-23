import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
	plugins: [],
	test: {
		environment: "jsdom",
		globals: true,
		setupFiles: ["./src/test/setup.ts"],
		include: ["src/**/*.test.{ts,tsx}"],
		fileParallelism: false,
	},
	resolve: {
		alias: { "@": path.resolve(__dirname, "./src") },
	},
});
