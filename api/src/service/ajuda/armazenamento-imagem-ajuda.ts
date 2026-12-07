import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

export const LIMITE_IMAGEM_AJUDA = 5 * 1024 * 1024;

const EXTENSOES_POR_TIPO = {
	"image/jpeg": ".jpg",
	"image/png": ".png",
	"image/webp": ".webp",
	"image/gif": ".gif",
} as const;

const TIPOS_POR_EXTENSAO: Record<string, TipoImagemAjuda> = {
	".jpg": "image/jpeg",
	".png": "image/png",
	".webp": "image/webp",
	".gif": "image/gif",
};

export type TipoImagemAjuda = keyof typeof EXTENSOES_POR_TIPO;

const NOME_ARQUIVO_REGEX =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|gif)$/i;

export class ErroImagemAjuda extends Error {
	constructor(
		mensagem: string,
		public readonly status: number,
		public readonly codigo: string,
	) {
		super(mensagem);
		this.name = "ErroImagemAjuda";
	}
}

function diretorioImagensAjuda(): string {
	return (
		process.env.AJUDA_IMAGENS_PATH?.trim() ||
		join(process.cwd(), "storage", "ajuda-imagens")
	);
}

export function detectarTipoImagemPorBytes(
	conteudo: Buffer,
): TipoImagemAjuda | null {
	if (conteudo.length < 12) return null;

	// JPEG: FF D8 FF
	if (conteudo[0] === 0xff && conteudo[1] === 0xd8 && conteudo[2] === 0xff) {
		return "image/jpeg";
	}

	// PNG: 89 50 4E 47 0D 0A 1A 0A
	if (
		conteudo[0] === 0x89 &&
		conteudo[1] === 0x50 &&
		conteudo[2] === 0x4e &&
		conteudo[3] === 0x47 &&
		conteudo[4] === 0x0d &&
		conteudo[5] === 0x0a &&
		conteudo[6] === 0x1a &&
		conteudo[7] === 0x0a
	) {
		return "image/png";
	}

	// WEBP: RIFF....WEBP
	if (
		conteudo.subarray(0, 4).toString("ascii") === "RIFF" &&
		conteudo.subarray(8, 12).toString("ascii") === "WEBP"
	) {
		return "image/webp";
	}

	// GIF: GIF87a or GIF89a
	const assinaturaGif = conteudo.subarray(0, 6).toString("ascii");
	if (assinaturaGif === "GIF87a" || assinaturaGif === "GIF89a") {
		return "image/gif";
	}

	return null;
}

export async function salvarImagemAjuda(params: {
	conteudo: Buffer;
	tipoInformado?: string;
}): Promise<{
	arquivo: string;
	url: string;
	tipo: TipoImagemAjuda;
	tamanho: number;
}> {
	if (!params.conteudo || params.conteudo.length === 0) {
		throw new ErroImagemAjuda(
			"Conteúdo da imagem não informado",
			400,
			"IMAGEM_AUSENTE",
		);
	}

	if (params.conteudo.length > LIMITE_IMAGEM_AJUDA) {
		throw new ErroImagemAjuda(
			"Imagem excede o limite de 5 MB",
			400,
			"IMAGEM_MUITO_GRANDE",
		);
	}

	const tipoDetectado = detectarTipoImagemPorBytes(params.conteudo);
	if (!tipoDetectado) {
		throw new ErroImagemAjuda(
			"Formato de imagem não suportado. Use JPG, PNG, WEBP ou GIF.",
			400,
			"FORMATO_IMAGEM_INVALIDO",
		);
	}

	const extensao = EXTENSOES_POR_TIPO[tipoDetectado];
	const arquivo = `${randomUUID()}${extensao}`;
	const diretorio = diretorioImagensAjuda();
	const destino = join(diretorio, arquivo);
	const temporario = `${destino}.tmp`;

	await mkdir(diretorio, { recursive: true });
	await writeFile(temporario, params.conteudo, { flag: "wx" });
	await rename(temporario, destino);

	return {
		arquivo,
		url: `/ajuda-posts/imagens/${arquivo}`,
		tipo: tipoDetectado,
		tamanho: params.conteudo.length,
	};
}

export async function lerImagemAjuda(arquivo: string): Promise<{
	conteudo: Buffer;
	tipo: TipoImagemAjuda;
	etag: string;
} | null> {
	if (!NOME_ARQUIVO_REGEX.test(arquivo)) {
		return null;
	}

	const extensao = arquivo.slice(arquivo.lastIndexOf(".")).toLowerCase();
	const tipo = TIPOS_POR_EXTENSAO[extensao];
	if (!tipo) {
		return null;
	}

	try {
		const conteudo = await readFile(join(diretorioImagensAjuda(), arquivo));
		return {
			conteudo,
			tipo,
			etag: arquivo,
		};
	} catch (erro) {
		if ((erro as NodeJS.ErrnoException).code === "ENOENT") {
			return null;
		}
		throw erro;
	}
}
