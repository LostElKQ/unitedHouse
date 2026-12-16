#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
work_dir=$(mktemp -d)
http_port=${SMOKE_HTTP_PORT:-18080}
https_port=${SMOKE_HTTPS_PORT:-18443}
database_port=${SMOKE_DATABASE_PORT:-15432}
origin="https://127.0.0.1:$https_port"
compose=(docker compose --project-name "uh-smoke-$$" --env-file "$work_dir/.env"
  -f compose.yaml -f "$work_dir/compose.yaml")

cleanup() {
  local result=$?
  if ((result != 0)); then
    "${compose[@]}" ps -a >&2 || true
    "${compose[@]}" logs --no-color db migrate app nginx >&2 || true
  fi
  "${compose[@]}" down -v --remove-orphans >&2 || true
  rm -rf -- "$work_dir"
}
trap cleanup EXIT

export DATABASE_USER=smoke DATABASE_NAME=smoke DATABASE_PORT="$database_port"
DATABASE_PASSWORD=$(openssl rand -hex 32)
BETTER_AUTH_SECRET=$(openssl rand -hex 32)
SMOKE_ADMIN_PASSWORD="Temp1$(openssl rand -hex 12)"
export DATABASE_PASSWORD BETTER_AUTH_SECRET SMOKE_ADMIN_PASSWORD
export HTTP_PORT="127.0.0.1:$http_port" HTTPS_PORT="127.0.0.1:$https_port" PUBLIC_ORIGIN="$origin"
export SMTP_URL='' SMTP_FROM=''
export SMOKE_ADMIN_EMAIL=admin@example.test
touch "$work_dir/.env"
mkdir "$work_dir/certs"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 \
  -keyout "$work_dir/certs/selfsigned.key" -out "$work_dir/certs/selfsigned.crt" \
  -subj '/CN=127.0.0.1' -addext 'subjectAltName=IP:127.0.0.1' 2>"$work_dir/openssl.log" ||
  { cat "$work_dir/openssl.log" >&2; exit 1; }

cat >"$work_dir/compose.yaml" <<EOF
services:
  nginx:
    volumes:
      - "$work_dir/certs:/etc/nginx/certs:ro,Z"
EOF

"${compose[@]}" up -d --build

curl_args=(--noproxy '*' --silent --show-error --fail --max-time 5
  --cacert "$work_dir/certs/selfsigned.crt")
for (( attempt = 1; attempt <= 40; attempt++ )); do
  if curl "${curl_args[@]}" "$origin/login" > /dev/null 2>&1; then
    break
  fi
  sleep 1
done
curl "${curl_args[@]}" --tlsv1.2 --tls-max 1.2 "$origin/login" >/dev/null
curl "${curl_args[@]}" --tlsv1.3 --tls-max 1.3 "$origin/login" >/dev/null
redirect=$(curl "${curl_args[@]}" --output /dev/null --write-out '%{response_code} %{redirect_url}' \
  "http://127.0.0.1:$http_port/login")
[[ $redirect == "301 $origin/login" ]]

query() {
  "${compose[@]}" exec -T db psql -X -U "$DATABASE_USER" -d "$DATABASE_NAME" -Atc "$1"
}
[[ $(query 'select count(*) from users') == 0 ]]
[[ $(query 'select count(*) from apartments') == 0 ]]
create_admin() {
  printf '%s\n' "$SMOKE_ADMIN_PASSWORD" |
    "${compose[@]}" run --rm --no-deps -T migrate npm run db:create-admin -- \
      'Иванова Мария Сергеевна' "$SMOKE_ADMIN_EMAIL"
}
create_admin
if create_admin >"$work_dir/duplicate-admin.log" 2>&1; then
  echo 'Повторное создание администратора завершилось успешно' >&2
  exit 1
fi
if ! grep -Fq 'Администратор уже создан' "$work_dir/duplicate-admin.log"; then
  cat "$work_dir/duplicate-admin.log" >&2
  exit 1
fi
[[ $(query "select count(*) from users where role = 'admin' and must_change_password") == 1 ]]
node scripts/compose-smoke.ts
