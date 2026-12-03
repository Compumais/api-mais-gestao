import {
	IconArrowLeft,
	IconBrandWhatsapp,
	IconLock,
	IconReceipt,
} from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LogoMaisGestao } from "@/components/logo-mais-gestao";
import { Button } from "@/components/ui/button";
import { LEGAL_CONTACT } from "@/constants/legal-contact";

export const metadata: Metadata = {
	title: "Acesso suspenso | Mais Gestão",
	description:
		"Sua conta está inativa no Mais Gestão. Entre em contato com o financeiro pelo WhatsApp (34) 3351-1861.",
	robots: {
		index: false,
		follow: false,
	},
};

const MENSAGEM_WHATSAPP =
	"Olá, meu acesso ao Mais Gestão está inativo e gostaria de falar com o financeiro.";
const URL_WHATSAPP_FINANCEIRO = `https://wa.me/${LEGAL_CONTACT.whatsapp}?text=${encodeURIComponent(MENSAGEM_WHATSAPP)}`;

export default function AcessoBloqueadoPage() {
	return (
		<div className="flex min-h-svh flex-col items-center justify-center bg-background p-6">
			<div className="flex max-w-2xl flex-col items-center gap-8 text-center">
				{/* Logo e indicador */}
				<div className="flex flex-col items-center gap-6">
					<LogoMaisGestao className="h-14" prioridade />
					<div className="flex items-center justify-center gap-4">
						<div className="text-6xl font-bold text-muted-foreground/70">
							403
						</div>
					</div>
					<div className="flex items-center gap-2 text-4xl font-bold text-primary">
						<IconLock className="h-10 w-10" />
						<span>Acesso suspenso</span>
					</div>
				</div>

				{/* Mensagem principal */}
				<div className="flex flex-col gap-4">
					<h1 className="text-3xl font-bold">
						Sua conta está temporariamente inativa
					</h1>
					<p className="text-lg text-muted-foreground">
						No momento, seu acesso ao Mais Gestão está inativo. Para regularizar
						sua situação e reativar a conta, entre em contato com o nosso setor
						financeiro pelo WhatsApp.
					</p>
				</div>

				{/* Ícones decorativos */}
				<div className="flex items-center gap-8 text-muted-foreground/40">
					<IconLock className="h-16 w-16 animate-pulse" />
					<IconBrandWhatsapp className="h-12 w-12 animate-pulse delay-150" />
					<IconReceipt className="h-16 w-16 animate-pulse delay-300" />
				</div>

				{/* Ações */}
				<div className="flex flex-col gap-4 sm:flex-row">
					<Button asChild size="lg" className="gap-2">
						<a
							href={URL_WHATSAPP_FINANCEIRO}
							target="_blank"
							rel="noopener noreferrer"
						>
							<IconBrandWhatsapp className="h-5 w-5" />
							Falar com o Financeiro no WhatsApp
						</a>
					</Button>
					<Button asChild variant="outline" size="lg" className="gap-2">
						<Link href="/entrar">
							<IconArrowLeft className="h-5 w-5" />
							Voltar para o login
						</Link>
					</Button>
				</div>

				{/* Informação de contato */}
				<div className="mt-4 rounded-lg border border-dashed border-muted-foreground/20 bg-muted/30 p-4">
					<p className="text-sm text-muted-foreground">
						<strong>WhatsApp Financeiro:</strong> {LEGAL_CONTACT.telefone} —
						envie uma mensagem informando o e-mail da sua conta para agilizar o
						atendimento.
					</p>
				</div>
			</div>
		</div>
	);
}
