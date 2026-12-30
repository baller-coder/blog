#!/usr/bin/env sh
set -eu

base_url=${SITE_URL:-${CF_PAGES_URL:?Cloudflare Pages deployment URL is required}}
# A production deployment URL includes a per-build subdomain. Keep feed GUIDs
# and canonical links stable across edits, while leaving previews independent.
if [ -z "${SITE_URL:-}" ] && [ "${CF_PAGES_BRANCH:-}" = main ]; then
  case "$base_url" in
    https://*.*.pages.dev|https://*.*.pages.dev/) base_url="https://${base_url#*.}" ;;
  esac
fi
hugo --environment production --minify --baseURL "${base_url%/}/"
