import * as dotenv from "dotenv";
import { sincronizarCestsGlobais } from "../src/util/cest-globais.js";

dotenv.config();

async function seedCestGlobais() {
	console.log("📦 Sincronizando CEST globais por código...");
	await sincronizarCestsGlobais();
	console.log("  ✅ CEST globais sincronizados");
}

seedCestGlobais()
	.then(() => {
		console.log("\n✅ Seed CEST concluído com sucesso!");
	})
	.catch((erro) => {
		console.error("❌ Erro ao executar seed CEST:", erro);
		process.exit(1);
	});
