"use client";

import { useEffect, useRef } from "react";
import { carregarBibliotecaMapa, criarMapa } from "@/lib/google-maps";
import {
	CHAVE_TESTE_GOOGLE_MAPS,
	ORIGEM_TESTE_GOOGLE_MAPS,
} from "@/lib/teste-google-maps";

declare global {
	interface Window {
		gm_authFailure?: () => void;
	}
}

type StatusTeste = "ok" | "aviso" | "erro";

function avisar(status: StatusTeste, mensagem: string) {
	window.parent.postMessage(
		{ origem: ORIGEM_TESTE_GOOGLE_MAPS, status, mensagem },
		window.location.origin,
	);
}

export default function TesteMapaGooglePage() {
	const mapaRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const elemento = mapaRef.current;
		const chave = sessionStorage.getItem(CHAVE_TESTE_GOOGLE_MAPS)?.trim() ?? "";
		if (!elemento || !chave) {
			avisar("erro", "Informe a chave antes de testar.");
			return;
		}

		let ativo = true;
		let recusada = false;
		const timer = window.setTimeout(() => {
			if (!ativo || recusada) return;
			avisar(
				"erro",
				"O Google Maps não respondeu. Confira a chave, a Maps JavaScript API e a conexão.",
			);
		}, 15000);

		window.gm_authFailure = () => {
			if (!ativo) return;
			recusada = true;
			window.clearTimeout(timer);
			avisar(
				"erro",
				"O Google recusou esta chave. Ative a Maps JavaScript API, o faturamento da conta e confira as restrições de site.",
			);
		};

		void (async () => {
			try {
				const maps = await carregarBibliotecaMapa(chave);
				if (!ativo) return;
				const mapa = criarMapa(maps, elemento, { lat: -14.235, lng: -51.9253 }, 4);
				await new Promise<void>((resolve) => {
					const espera = window.setTimeout(resolve, 2500);
					mapa.addListener("idle", () => {
						window.clearTimeout(espera);
						resolve();
					});
				});
				if (!ativo || recusada) return;
				window.clearTimeout(timer);

				try {
					await maps.importLibrary("places");
					await maps.importLibrary("geocoding");
					if (ativo && !recusada) {
						avisar(
							"ok",
							"A chave está funcionando. O mapa, o Places e a geocodificação responderam.",
						);
					}
				} catch {
					if (ativo && !recusada) {
						avisar(
							"aviso",
							"O mapa abriu, mas Places ou Geocoding não responderam. Ative essas APIs no Google Cloud para a busca de endereço.",
						);
					}
				}
			} catch {
				if (!ativo || recusada) return;
				window.clearTimeout(timer);
				avisar("erro", "Não foi possível carregar o Google Maps com esta chave.");
			}
		})();

		return () => {
			ativo = false;
			window.clearTimeout(timer);
		};
	}, []);

	return <div ref={mapaRef} className="h-screen w-screen" />;
}
