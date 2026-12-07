"use client";

import type { ReactNode } from "react";
import { isValidElement } from "react";
import ReactMarkdown, {
	type Components,
	defaultUrlTransform,
} from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { resolverUrlImagemAjuda } from "@/lib/ajuda-imagem-url";
import { criarGeradorIdHeading } from "@/lib/markdown-headings";
import { cn } from "@/lib/utils";

const markdownSanitizeSchema = {
	...defaultSchema,
	tagNames: [...(defaultSchema.tagNames ?? []), "u"],
	protocols: {
		...defaultSchema.protocols,
		src: [...(defaultSchema.protocols?.src ?? []), "data"],
	},
};

function urlTransformMarkdown(url: string) {
	if (url.startsWith("data:image/")) {
		return url;
	}
	if (url.startsWith("/ajuda-posts/imagens/")) {
		return resolverUrlImagemAjuda(url);
	}
	return defaultUrlTransform(url);
}

function extrairTextoReactNode(node: ReactNode): string {
	if (typeof node === "string" || typeof node === "number") {
		return String(node);
	}
	if (Array.isArray(node)) {
		return node.map(extrairTextoReactNode).join("");
	}
	if (isValidElement<{ children?: ReactNode }>(node)) {
		return extrairTextoReactNode(node.props.children);
	}
	return "";
}

type MarkdownContentProps = {
	content: string;
	className?: string;
};

export function MarkdownContent({ content, className }: MarkdownContentProps) {
	const gerarId = criarGeradorIdHeading();

	const components: Components = {
		h1: ({ children }) => {
			const id = gerarId(extrairTextoReactNode(children));
			return (
				<h1
					id={id}
					className="mt-8 mb-4 scroll-mt-24 border-b pb-2 text-3xl font-bold tracking-tight first:mt-0"
				>
					{children}
				</h1>
			);
		},
		h2: ({ children }) => {
			const id = gerarId(extrairTextoReactNode(children));
			return (
				<h2
					id={id}
					className="mt-8 mb-3 scroll-mt-24 border-b pb-1.5 text-2xl font-semibold tracking-tight first:mt-0"
				>
					{children}
				</h2>
			);
		},
		h3: ({ children }) => {
			const id = gerarId(extrairTextoReactNode(children));
			return (
				<h3
					id={id}
					className="mt-6 mb-2 scroll-mt-24 text-xl font-semibold tracking-tight"
				>
					{children}
				</h3>
			);
		},
		h4: ({ children }) => {
			const id = gerarId(extrairTextoReactNode(children));
			return (
				<h4
					id={id}
					className="mt-5 mb-2 scroll-mt-24 text-lg font-semibold tracking-tight"
				>
					{children}
				</h4>
			);
		},
		p: ({ children }) => (
			<p className="mb-4 leading-7 text-foreground/90 last:mb-0">{children}</p>
		),
		ul: ({ children }) => (
			<ul className="mb-4 list-disc space-y-1.5 pl-6 text-foreground/90">
				{children}
			</ul>
		),
		ol: ({ children }) => (
			<ol className="mb-4 list-decimal space-y-1.5 pl-6 text-foreground/90">
				{children}
			</ol>
		),
		li: ({ children }) => <li className="leading-7">{children}</li>,
		blockquote: ({ children }) => (
			<blockquote className="my-4 border-l-4 border-primary/40 bg-muted/40 py-2 pr-4 pl-4 italic text-muted-foreground">
				{children}
			</blockquote>
		),
		code: ({ className: codeClassName, children }) => {
			const isBloco = Boolean(codeClassName?.includes("language-"));
			if (isBloco) {
				return (
					<code className={cn("font-mono text-sm", codeClassName)}>
						{children}
					</code>
				);
			}
			return (
				<code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground">
					{children}
				</code>
			);
		},
		pre: ({ children }) => (
			<pre className="my-4 overflow-x-auto rounded-lg border bg-muted/60 p-4 font-mono text-sm leading-6">
				{children}
			</pre>
		),
		a: ({ href, children }) => (
			<a
				href={href}
				target={href?.startsWith("#") ? undefined : "_blank"}
				rel={href?.startsWith("#") ? undefined : "noopener noreferrer"}
				className="font-medium text-primary underline underline-offset-4 hover:text-primary/80"
			>
				{children}
			</a>
		),
		hr: () => <hr className="my-6 border-border" />,
		img: ({ src, alt }) => {
			const srcResolvido =
				typeof src === "string" ? resolverUrlImagemAjuda(src) : undefined;
			return (
				<img
					src={srcResolvido}
					alt={alt ?? ""}
					loading="lazy"
					className="my-6 max-h-[520px] w-auto max-w-full rounded-xl border bg-muted/20 object-contain"
				/>
			);
		},
	};

	return (
		<div className={cn("text-base", className)}>
			<ReactMarkdown
				urlTransform={urlTransformMarkdown}
				rehypePlugins={[rehypeRaw, [rehypeSanitize, markdownSanitizeSchema]]}
				components={components}
			>
				{content}
			</ReactMarkdown>
		</div>
	);
}
