#!/bin/bash

set -e

if [ $# -lt 2 ]; then
  echo "Usage: $0 <api-key> <text>"
  echo "Example: $0 nace_sk_abc123 'Software development company'"
  exit 1
fi

API_KEY="$1"
TEXT="$2"
BASE_URL="${API_URL:-http://localhost:3000}"

curl -s -X POST "${BASE_URL}/classify" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${API_KEY}" \
  -d "{\"text\": \"${TEXT}\"}" | jq .
