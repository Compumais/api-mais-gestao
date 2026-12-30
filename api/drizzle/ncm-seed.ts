import * as dotenv from "dotenv";
import { sincronizarNcmsGlobais } from "../src/util/ncm-globais.js";

dotenv.config();

async function seedNcmGlobais() {
	console.log("📦 Sincronizando NCM globais por código...");
	await sincronizarNcmsGlobais();
	console.log("  ✅ NCM globais sincronizados");
}

seedNcmGlobais()
	.then(() => {
		console.log("\n✅ Seed NCM concluído com sucesso!");
	})
	.catch((erro) => {
		console.error("❌ Erro ao executar seed NCM:", erro);
		process.exit(1);
	});
