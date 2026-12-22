#!/usr/bin/env bash
# Sobe API + Web + NFe Gateway na VPS com build completo (evita Next.js/gateway antigos no ar).
#
# Rodar NA VPS, no clone do monorepo, depois do push em main:
#   cd /caminho/do/clone   # ex.: /home/deploy/aplicacão/api-mais-gestao
#   ./up.sh
#
# Fluxo: pull ff-only → deps API → migrations → build+reload API →
# build+up nfe-gateway (Docker: sped-nfe + gateway) →
# clona as calculadoras da Receita em calculadoras-rtc/ (se ainda não existirem) e sobe os containers →
# deps Web →
# limpa cache da Web → build:live (next build em staging + publica .next +
# restart web-mais-gestao) → apaga .next/cache publicado e reinicia a Web.
# Não publica PDV/POS/Android. Não grava senha. Não altera .env.
#
# Opcional: SKIP_PULL=1  SKIP_MIGRATE=1  MIGRATE_SQL=api/drizzle/XXXX.sql
#           ALLOW_BRANCH=1  COMPOSE_FILE=/opt/mais-gestao/docker-compose.prod.yml
#           SKIP_NFE_GATEWAY=1  NFE_GATEWAY_COMPOSE=caminho/docker-compose.yml
#           NFE_GATEWAY_HEALTH_URL=http://127.0.0.1:8088/health
#           SKIP_RTC=1

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

API_PM2="${API_PM2:-api-mais-gestao}"
WEB_PM2="${WEB_PM2:-web-mais-gestao}"
API_HEALTH_URL="${API_HEALTH_URL:-http://127.0.0.1:3333/health}"
WEB_CHECK_URL="${WEB_CHECK_URL:-http://127.0.0.1:3000/}"
NFE_GATEWAY_HEALTH_URL="${NFE_GATEWAY_HEALTH_URL:-http://127.0.0.1:8088/health}"
NFE_GATEWAY_COMPOSE_PADRAO="$ROOT/api_Nfe/nfe-gateway/docker-compose.yml"
RTC_COMPOSE="$ROOT/infra/calculadoras-rtc/docker-compose.yml"
RTC_REGIME_HEALTH_URL="${RTC_REGIME_HEALTH_URL:-http://127.0.0.1:8090/api/swagger-ui.html}"
RTC_SIMPLES_HEALTH_URL="${RTC_SIMPLES_HEALTH_URL:-http://127.0.0.1:8092/api/versao}"
RTC_DANFSE_HEALTH_URL="${RTC_DANFSE_HEALTH_URL:-http://127.0.0.1:8093/health/live}"
BRANCH_PADRAO="main"

log() { printf '\n==> %s\n' "$*"; }
ok() { printf '    OK  %s\n' "$*"; }
warn() { printf '    AVISO  %s\n' "$*" >&2; }
die() { printf 'ERRO: %s\n' "$*" >&2; exit 1; }

precisa() {
	command -v "$1" >/dev/null 2>&1 || die "Comando '$1' não encontrado no PATH."
}

pnpm_run() {
	if command -v pnpm >/dev/null 2>&1; then
		pnpm "$@"
	elif command -v corepack >/dev/null 2>&1; then
		corepack pnpm "$@"
	else
		die "pnpm não encontrado. Instale Node 20 e rode: corepack enable"
	fi
}

pm2_existe() {
	command -v pm2 >/dev/null 2>&1 && pm2 describe "$1" >/dev/null 2>&1
}

achar_compose() {
	if [[ -n "${COMPOSE_FILE:-}" && -f "$COMPOSE_FILE" ]]; then
		printf '%s\n' "$COMPOSE_FILE"
		return 0
	fi
	local candidato
	for candidato in \
		"$ROOT/docker-compose.prod.yml" \
		"${ROOT%/*}/docker-compose.prod.yml" \
		"/opt/mais-gestao/docker-compose.prod.yml"
	do
		if [[ -f "$candidato" ]]; then
			printf '%s\n' "$candidato"
			return 0
		fi
	done
	return 1
}

esperar_http() {
	local url="$1" nome="$2" tentativas="${3:-30}" i codigo
	for ((i = 1; i <= tentativas; i++)); do
		codigo="$(curl -sSL -o /dev/null -w '%{http_code}' -m 5 "$url" || true)"
		if [[ "$codigo" == "200" ]]; then
			ok "$nome respondeu 200 em $url"
			return 0
		fi
		sleep 2
	done
	die "$nome não ficou saudável em $url (último HTTP: ${codigo:-n/a})"
}

atualizar_codigo() {
	if [[ "${SKIP_PULL:-}" == "1" ]]; then
		log "Pulando git pull (SKIP_PULL=1)"
		return 0
	fi

	precisa git
	log "Atualizando código"
	local branch
	branch="$(git branch --show-current)"
	if [[ "$branch" != "$BRANCH_PADRAO" && "${ALLOW_BRANCH:-}" != "1" ]]; then
		die "Branch atual é '$branch'. Troque para $BRANCH_PADRAO ou use ALLOW_BRANCH=1."
	fi
	if [[ -n "$(git status --porcelain)" ]]; then
		git status --short
		die "Working tree suja. Commit ou stash antes de subir."
	fi
	git fetch origin "$branch"
	git pull --ff-only origin "$branch"
	ok "HEAD $(git rev-parse --short=8 HEAD) ($branch)"
}

instalar_api() {
	log "Dependências da API"
	[[ -d "$ROOT/api" ]] || die "Pasta api/ não encontrada em $ROOT"
	(
		cd "$ROOT/api"
		pnpm_run install --frozen-lockfile
	)
}

resolver_caminho() {
	local arquivo="$1"
	if [[ "$arquivo" == /* ]]; then
		printf '%s\n' "$arquivo"
	else
		printf '%s\n' "$ROOT/$arquivo"
	fi
}

aplicar_sql() {
	local arquivo caminho url
	arquivo="$1"
	caminho="$(resolver_caminho "$arquivo")"
	[[ -f "$caminho" ]] || die "Arquivo de migration não encontrado: $caminho"
	log "Aplicando SQL $caminho"
	(
		cd "$ROOT/api"
		url="$(node --input-type=module -e 'import "dotenv/config"; process.stdout.write(process.env.DATABASE_DIRECT_URL || process.env.DATABASE_URL || "")')"
		[[ -n "$url" ]] || die "DATABASE_DIRECT_URL ou DATABASE_URL ausente em api/.env; não aplico SQL sem credencial do ambiente."
		precisa psql
		psql "$url" -v ON_ERROR_STOP=1 --single-transaction -f "$caminho"
	)
}

migrar() {
	if [[ "${SKIP_MIGRATE:-}" == "1" ]]; then
		log "Migrations puladas (SKIP_MIGRATE=1)"
		return 0
	fi

	log "Status das migrations"
	(
		cd "$ROOT/api"
		pnpm_run run db:migrate:status || warn "Não foi possível listar o status das migrations."
	)

	if [[ -n "${MIGRATE_SQL:-}" ]]; then
		aplicar_sql "$MIGRATE_SQL"
		return 0
	fi

	log "Aplicando migrations pendentes (db:migrate:producao)"
	(
		cd "$ROOT/api"
		pnpm_run run db:migrate:producao
	)
}

subir_api_pm2() {
	log "Build da API"
	(
		cd "$ROOT/api"
		pnpm_run run build
	)
	log "Reload PM2 $API_PM2"
	pm2 reload "$API_PM2" --update-env
	esperar_http "$API_HEALTH_URL" "API"
}

subir_api_docker() {
	local compose="$1"
	precisa docker
	log "API via Docker Compose ($compose)"
	docker compose -f "$compose" up -d postgres
	docker compose -f "$compose" exec -T postgres \
		sh -c 'until pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"; do sleep 2; done'
	if docker compose -f "$compose" config --services 2>/dev/null | grep -qx 'pgbouncer'; then
		docker compose -f "$compose" up -d pgbouncer
	fi
	docker compose -f "$compose" pull api
	docker compose -f "$compose" up -d api
	esperar_http "$API_HEALTH_URL" "API"
}

subir_api() {
	if pm2_existe "$API_PM2"; then
		instalar_api
		migrar
		subir_api_pm2
		return 0
	fi

	local compose
	if compose="$(achar_compose)"; then
		warn "PM2 $API_PM2 não encontrado — usando Docker Compose."
		if [[ -d "$ROOT/api" ]]; then
			instalar_api
			migrar
		fi
		subir_api_docker "$compose"
		return 0
	fi

	die "API não encontrada (PM2 $API_PM2 nem docker-compose.prod.yml)."
}

achar_nfe_gateway_compose() {
	if [[ -n "${NFE_GATEWAY_COMPOSE:-}" && -f "$NFE_GATEWAY_COMPOSE" ]]; then
		printf '%s\n' "$NFE_GATEWAY_COMPOSE"
		return 0
	fi
	if [[ -f "$NFE_GATEWAY_COMPOSE_PADRAO" ]]; then
		printf '%s\n' "$NFE_GATEWAY_COMPOSE_PADRAO"
		return 0
	fi
	return 1
}

# O Make do gateway lê schemes/PL_010i. Se o clone local ainda estiver no pacote antigo, alinha ao commit registrado neste repositório.
garantir_schema_pl_010i() {
	local dest="$ROOT/api_Nfe/sped-nfe"
	local xsd="$dest/schemes/PL_010i/nfe_v4.00.xsd"
	if [[ -f "$xsd" ]]; then
		return 0
	fi
	if [[ ! -d "$dest/.git" && ! -f "$dest/.git" ]]; then
		die "api_Nfe/sped-nfe sem schemes/PL_010i/nfe_v4.00.xsd. Atualize o checkout do sped-nfe."
	fi
	precisa git
	local pin=""
	pin="$(git -C "$ROOT" rev-parse HEAD:api_Nfe/sped-nfe 2>/dev/null || true)"
	log "Atualizando checkout sped-nfe para o schema PL_010i"
	git -C "$dest" fetch origin
	if [[ -n "$pin" ]]; then
		git -C "$dest" checkout --detach "$pin"
	else
		git -C "$dest" checkout --detach origin/master
	fi
	[[ -f "$xsd" ]] || die "schemes/PL_010i/nfe_v4.00.xsd ausente depois de atualizar o sped-nfe."
}

# Rebuild da imagem: copia api_Nfe/sped-nfe + nfe-gateway e roda composer install nos dois.
subir_nfe_gateway() {
	if [[ "${SKIP_NFE_GATEWAY:-}" == "1" ]]; then
		log "NFe Gateway pulado (SKIP_NFE_GATEWAY=1)"
		return 0
	fi

	local compose
	if ! compose="$(achar_nfe_gateway_compose)"; then
		warn "docker-compose do NFe Gateway não encontrado — pulando."
		return 0
	fi

	precisa docker
	[[ -d "$ROOT/api_Nfe/sped-nfe" ]] || die "Pasta api_Nfe/sped-nfe não encontrada (necessária no build)."
	[[ -d "$ROOT/api_Nfe/nfe-gateway" ]] || die "Pasta api_Nfe/nfe-gateway não encontrada."
	garantir_schema_pl_010i

	log "Build + up NFe Gateway (sped-nfe + nfe-gateway) — $compose"
	(
		cd "$(dirname "$compose")"
		docker compose -f "$compose" build --pull
		docker compose -f "$compose" up -d --force-recreate
	)
	esperar_http "$NFE_GATEWAY_HEALTH_URL" "NFe Gateway" 45
	ok "Container mais-gestao-nfe-gateway atualizado"
}

clonar_calculadora_rtc() {
	local destino="$1" url="$2" nome
	nome="$(basename "$destino")"
	if [[ -d "$destino/.git" ]]; then
		ok "clone presente $nome"
		return 0
	fi
	precisa git
	if [[ -e "$destino" ]]; then
		log "Removendo $nome incompleto para clonar de novo"
		rm -rf "$destino"
	fi
	log "Clonando $nome"
	printf '    %s\n' "$url"
	GIT_TERMINAL_PROMPT=0 git clone --depth 1 "$url" "$destino" \
		|| die "Não foi possível clonar $url"
	[[ -d "$destino/.git" ]] || die "Clone de $nome não ficou em $destino"
	ok "clone criado $nome"
}

subir_calculadoras_rtc() {
	if [[ "${SKIP_RTC:-}" == "1" ]]; then
		log "Calculadoras RTC puladas (SKIP_RTC=1)"
		return 0
	fi
	[[ -f "$RTC_COMPOSE" ]] || die "Compose RTC não encontrado em $RTC_COMPOSE"
	precisa docker
	mkdir -p "$ROOT/calculadoras-rtc"
	clonar_calculadora_rtc \
		"$ROOT/calculadoras-rtc/calculadora-rtc-regime-regular" \
		"https://github.com/ReceitaFederal/calculadora-rtc-regime-regular.git"
	clonar_calculadora_rtc \
		"$ROOT/calculadoras-rtc/calculadora-rtc-simples-nacional" \
		"https://github.com/ReceitaFederal/calculadora-rtc-simples-nacional.git"
	clonar_calculadora_rtc \
		"$ROOT/calculadoras-rtc/calculadora-rtc-gerador-danfse" \
		"https://github.com/ReceitaFederal/calculadora-rtc-gerador-danfse.git"
	cp "$ROOT/infra/calculadoras-rtc/Dockerfile.regime-regular" \
		"$ROOT/calculadoras-rtc/calculadora-rtc-regime-regular/Dockerfile.mais-gestao"
	cp "$ROOT/infra/calculadoras-rtc/Dockerfile.simples-nacional" \
		"$ROOT/calculadoras-rtc/calculadora-rtc-simples-nacional/Dockerfile.mais-gestao"
	[[ -f "$ROOT/calculadoras-rtc/calculadora-rtc-regime-regular/mvnw" ]] \
		|| die "Clone do regime regular sem mvnw"
	[[ -f "$ROOT/calculadoras-rtc/calculadora-rtc-simples-nacional/mvnw" ]] \
		|| die "Clone do Simples Nacional sem mvnw"
	[[ -f "$ROOT/calculadoras-rtc/calculadora-rtc-gerador-danfse/Dockerfile" ]] \
		|| die "Clone do gerador DANFSe sem Dockerfile"
	log "Build + up calculadoras RTC — $RTC_COMPOSE"
	docker compose -f "$RTC_COMPOSE" build
	docker compose -f "$RTC_COMPOSE" up -d
	esperar_http "$RTC_REGIME_HEALTH_URL" "Calculadora regime regular" 90
	esperar_http "$RTC_SIMPLES_HEALTH_URL" "Calculadora Simples Nacional" 90
	esperar_http "$RTC_DANFSE_HEALTH_URL" "Gerador DANFSe" 30
	ok "Calculadoras RTC no ar"
}

instalar_web() {
	log "Dependências da Web"
	[[ -d "$ROOT/web" ]] || die "Pasta web/ não encontrada em $ROOT"
	(
		cd "$ROOT/web"
		pnpm_run install --frozen-lockfile
	)
}

# Cache do Next (fetch/ISR/imagens), staging antigo e cache de ferramenta.
# Não remove web/.next inteiro: o site no ar continua até o build:live publicar.
limpar_cache_web() {
	log "Limpando cache da Web"
	local relativo alvo
	for relativo in \
		"web/.next/cache" \
		"web/.next-staging" \
		"web/node_modules/.cache"
	do
		alvo="$ROOT/$relativo"
		if [[ -e "$alvo" ]]; then
			rm -rf "$alvo"
			ok "removido $relativo"
		else
			ok "já limpo $relativo"
		fi
	done
}

subir_web() {
	precisa pm2
	instalar_web
	limpar_cache_web
	if pm2_existe "$WEB_PM2"; then
		log "Build live da Web (next build + publica .next + restart $WEB_PM2)"
		(
			cd "$ROOT/web"
			pnpm_run run build:live
		)
	else
		warn "Processo PM2 $WEB_PM2 não existe — primeiro start (bootstrap)."
		(
			cd "$ROOT/web"
			pnpm_run run build
			pm2 start "pnpm start -- -p 3000" --name "$WEB_PM2"
		)
	fi
	if [[ -d "$ROOT/web/.next/cache" ]]; then
		log "Removendo cache publicado da Web e reiniciando $WEB_PM2"
		rm -rf "$ROOT/web/.next/cache"
		pm2 restart "$WEB_PM2" --update-env
		ok "cache de web/.next/cache removido"
	fi
	pm2 save
	esperar_http "$WEB_CHECK_URL" "Web"
}

validar() {
	log "Validação"
	printf '    git_head=%s\n' "$(git rev-parse HEAD)"
	printf '    git_branch=%s\n' "$(git branch --show-current)"
	if [[ -f "$ROOT/web/.next/BUILD_ID" ]]; then
		printf '    web_build_id=%s\n' "$(cat "$ROOT/web/.next/BUILD_ID")"
	else
		die "web/.next/BUILD_ID ausente — o Next não foi publicado."
	fi
	pm2 describe "$API_PM2" >/dev/null 2>&1 && ok "PM2 $API_PM2 presente" || warn "PM2 $API_PM2 ausente"
	pm2 describe "$WEB_PM2" >/dev/null
	ok "PM2 $WEB_PM2 presente"
	if [[ "${SKIP_NFE_GATEWAY:-}" != "1" ]]; then
		if docker ps --format '{{.Names}}' 2>/dev/null | grep -qx 'mais-gestao-nfe-gateway'; then
			ok "Container mais-gestao-nfe-gateway presente"
		else
			warn "Container mais-gestao-nfe-gateway ausente"
		fi
	fi
	if [[ "${SKIP_RTC:-}" != "1" ]]; then
		for nome in mais-gestao-rtc-regime-regular mais-gestao-rtc-simples-nacional mais-gestao-rtc-danfse; do
			if docker ps --format '{{.Names}}' 2>/dev/null | grep -qx "$nome"; then
				ok "Container $nome presente"
			else
				warn "Container $nome ausente"
			fi
		done
	fi
	ok "Deploy completo. API, NFe Gateway (sped) e Web foram reconstruídos nesta ordem."
}

main() {
	precisa curl
	log "Mais Gestão — subida completa em $ROOT"
	atualizar_codigo
	subir_api
	subir_nfe_gateway
	subir_calculadoras_rtc
	subir_web
	validar
}

main "$@"
