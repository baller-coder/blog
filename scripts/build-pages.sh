#!/usr/bin/env sh
set -eu

base_url=${SITE_URL:-${CF_PAGES_URL:?Cloudflare Pages deployment URL is required}}
hugo --environment production --minify --baseURL "${base_url%/}/"
