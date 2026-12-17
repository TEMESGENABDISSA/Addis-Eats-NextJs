#!/usr/bin/env bash
# Day 70 integration audit — run from backend/.
# Prints a count per check. A count is a candidate, not a verdict:
# judge each hit before calling it debt.
set -uo pipefail
cd "$(dirname "$0")/.."

row() { printf "%-42s %s\n" "$1" "$2"; }

echo "== sprawl =="
row "process.env reads outside src/config" \
  "$(grep -rn 'process\.env\.' src/ | grep -v 'config/env.ts' | wc -l)"
row "localhost literals in src/" \
  "$(grep -rn 'localhost' src/ | wc -l)  (env.ts defaults + documented fallbacks expected)"

echo "== residue =="
row "TODO / FIXME / XXX" \
  "$(grep -rn 'TODO\|FIXME\|XXX' src/ | wc -l)"
row "console.log in src/" \
  "$(grep -rn 'console\.log' src/ | wc -l)  (seed.ts CLI output kept by design)"
row "ApiKeyGuard / dead auth code" \
  "$(grep -rn 'ApiKeyGuard' src/ | wc -l)"
row "forwardRef (circular deps)" \
  "$(grep -rn 'forwardRef' src/ | wc -l)"
row "filter files referenced outside filters/" \
  "$(for f in src/common/filters/*.ts; do grep -rln "$(basename "$f" .ts)" src/ --include='*.ts' | grep -v 'filters/' | wc -l; done | paste -sd+ | bc)  (each filter file should appear at least once — an unregistered filter is dead code)"

echo "== contradiction =="
row "404 vs 403 throw sites" \
  "$(grep -rn 'NotFoundException\|ForbiddenException' src/ | grep -v spec | wc -l)  (review: orders 404-by-policy, roles 403 — see GAPS.md)"
row "HttpException outside filters/services" \
  "$(grep -rln 'HttpException' src/ --include='*.controller.ts' | wc -l)"

echo "== duplication =="
row "ETB/money formatting helpers" \
  "$(grep -rln 'formatEtb\|Intl.NumberFormat' src/ --include='*.ts' | grep -v spec | wc -l)  (templates.ts only expected)"
row "santim arithmetic outside validators/DTOs" \
  "$(grep -rn '/ 100\|\* 100' src/ --include='*.ts' | grep -v spec | wc -l)"

echo "== the greps cannot do =="
echo "  - every route: is it @Public, and should it be?"
echo "  - every DTO: every field declared (forbidNonWhitelisted catches the rest)"
echo "  - does api-standard.md still describe the API? (docs/api-standard.md)"
