import { beforeAll } from "vitest";

beforeAll(() => {
	if (!process.env.DATABASE_URL) {
		throw new Error(
			"DATABASE_URL é obrigatório para a suíte de integração. Use um PostgreSQL efêmero, nunca produção.",
		);
	}
	process.env.API_DISABLE_LISTEN = "true";
});
