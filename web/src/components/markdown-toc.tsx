"use client";

import { IconList } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import type { MarkdownHeading } from "@/lib/markdown-headings";
import { cn } from "@/lib/utils";

type MarkdownTocProps = {
	headings: MarkdownHeading[];
	title?: string;
	className?: string;
};

const PADDING_POR_NIVEL: Record<MarkdownHeading["level"], string> = {
	1: "pl-3 font-medium",
	2: "pl-5",
	3: "pl-8 text-xs",
	4: "pl-11 text-xs",
};

export function MarkdownToc({
	headings,
	title = "Nesta página",
	className,
}: MarkdownTocProps) {
	const [activeId, setActiveId] = useState<string>(headings[0]?.id ?? "");

	useEffect(() => {
		if (headings.length === 0) return;

		setActiveId(headings[0].id);

		const elementos = headings
			.map((heading) => document.getElementById(heading.id))
			.filter((el): el is HTMLElement => Boolean(el));

		if (elementos.length === 0) return;

		const observer = new IntersectionObserver(
			(entries) => {
				const visiveis = entries
					.filter((entry) => entry.isIntersecting)
					.sort(
						(a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
					);

				if (visiveis[0]?.target.id) {
					setActiveId(visiveis[0].target.id);
				}
			},
			{
				rootMargin: "-80px 0px -65% 0px",
				threshold: [0, 1],
			},
		);

		for (const el of elementos) {
			observer.observe(el);
		}

		return () => observer.disconnect();
	}, [headings]);

	if (headings.length === 0) {
		return null;
	}

	function irParaSecao(id: string) {
		const el = document.getElementById(id);
		if (!el) return;
		setActiveId(id);
		el.scrollIntoView({ behavior: "smooth", block: "start" });
		if (typeof window !== "undefined") {
			window.history.replaceState(null, "", `#${id}`);
		}
	}

	return (
		<nav aria-label={title} className={cn("space-y-3", className)}>
			<div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
				<IconList className="size-3.5" aria-hidden="true" />
				<span>{title}</span>
			</div>
			<ul className="space-y-1 border-l border-border">
				{headings.map((heading) => {
					const ativo = activeId === heading.id;
					return (
						<li key={heading.id}>
							<a
								href={`#${heading.id}`}
								onClick={(e) => {
									e.preventDefault();
									irParaSecao(heading.id);
								}}
								className={cn(
									"-ml-px block border-l-2 py-1 pr-2 text-sm leading-snug transition-colors",
									PADDING_POR_NIVEL[heading.level],
									ativo
										? "border-primary font-medium text-primary"
										: "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
								)}
							>
								{heading.text}
							</a>
						</li>
					);
				})}
			</ul>
		</nav>
	);
}
