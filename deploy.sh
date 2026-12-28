#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'HELP'
Usage: ./deploy.sh [--env-file PATH] [--polling] [--force-recreate]

Reads /etc/tidefall/production.env by default and deploys with Pusher.
  --env-file PATH    Use a different Compose environment file.
  --polling          Deploy without Pusher. The env file is optional in this mode.
  --force-recreate   Replace the container, including after a Pusher secret rotation.
  -h, --help         Show this help.

Each run appends build output, container status, and recent service logs to deploy.log.
HELP
}

repo_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
env_file=/etc/tidefall/production.env
env_file_explicit=false
polling=false
force_recreate=false

while (( $# > 0 )); do
  case $1 in
    --env-file)
      if (( $# < 2 )) || [[ -z $2 || $2 == -* ]]; then
        printf '%s\n' 'Provide a path after --env-file.' >&2
        exit 2
      fi
      env_file=$2
      env_file_explicit=true
      shift 2
      ;;
    --polling)
      polling=true
      shift
      ;;
    --force-recreate)
      force_recreate=true
      shift
      ;;
    -h|--help)
      usage
      exit
      ;;
    *)
      printf 'Unknown option %s\n' "$1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

if [[ $env_file != /* ]]; then
  env_file="$PWD/$env_file"
fi

cd -- "$repo_dir"
umask 077
log_file="$repo_dir/deploy.log"

compose=(docker compose --ansi never --progress plain -f docker-compose.prod.yml)
up_args=(up -d --build --wait --wait-timeout 120)
if "$force_recreate"; then
  up_args+=(--force-recreate)
fi

report_container() {
  local ids id result=0
  if ! ids=$("${compose[@]}" ps --all --quiet tidefall); then
    printf '%s\n' 'Could not retrieve the container ID.'
    return 1
  fi
  if [[ -z $ids ]]; then
    printf '%s\n' 'No Tidefall container was found.'
    return 1
  fi
  while IFS= read -r id; do
    if ! docker inspect --type container --format 'Container ID={{.Id}}  Status={{.State.Status}}  Health={{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$id"; then
      result=1
    fi
  done <<< "$ids"
  return "$result"
}

deploy() {
  local up_status=0 report_status=0
  printf '\n=== Deployment started at %s ===\n' "$(date -u +%FT%TZ)"
  printf 'Deployment log %s\n' "$log_file"

  if [[ -f $env_file && -r $env_file ]]; then
    compose+=(--env-file "$env_file")
  elif ! "$polling" || "$env_file_explicit" || [[ -e $env_file ]]; then
    printf 'Cannot read %s. Supply a readable --env-file or use --polling without an environment file.\n' "$env_file" >&2
    return 1
  fi
  if ! "$polling"; then
    compose+=(-f docker-compose.pusher.yml)
  fi

  if "${compose[@]}" "${up_args[@]}"; then
    printf '\n%s\n' 'Build and startup succeeded.'
  else
    up_status=$?
    printf '\nBuild or startup failed with exit code %s.\n' "$up_status" >&2
  fi

  report_container || report_status=$?
  printf '\n%s\n' 'Recent Tidefall logs (up to 100 lines)'
  if ! "${compose[@]}" logs --no-color --tail 100 tidefall; then
    printf '%s\n' 'Could not read Tidefall service logs.' >&2
  fi

  if (( up_status != 0 )); then
    return "$up_status"
  fi
  return "$report_status"
}

deploy 2>&1 | tee -a "$log_file"
