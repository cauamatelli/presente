#!/usr/bin/env bash
# Falha se o código-fonte ou o build contiver uma chave privada (service_role) ou segredo do Supabase.
cd "$(dirname "$0")/.."
python3 - <<'PY'
import re, base64, json, pathlib, sys
bad = []
for base in ("src", "public", "dist", "index.html", ".env", ".env.local", ".env.example"):
    p = pathlib.Path(base)
    files = [p] if p.is_file() else list(p.rglob("*")) if p.exists() else []
    for f in files:
        if not f.is_file() or f.suffix in (".png", ".ico", ".woff2"): continue
        try: t = f.read_text(encoding="utf-8", errors="ignore")
        except Exception: continue
        if f.parts[0] == "src" and re.search(r"service_role|sb_secret_|SERVICE_ROLE", t): bad.append(f"{f}: menciona chave privada")
        if re.search(r"sb_secret_[A-Za-z0-9_-]{10,}", t): bad.append(f"{f}: chave sb_secret_")
        for tok in re.findall(r"eyJ[A-Za-z0-9_-]{10,}\.([A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}", t):
            try:
                payload = json.loads(base64.urlsafe_b64decode(tok + "=" * (-len(tok) % 4)))
                if payload.get("role") == "service_role": bad.append(f"{f}: JWT com role service_role")
            except Exception: pass
if bad:
    print("ERRO: possível chave privada encontrada:"); [print(" -", b) for b in bad]; sys.exit(1)
print("OK: nenhuma chave privada encontrada (src, public, dist e .env).")
PY
