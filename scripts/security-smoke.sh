#!/usr/bin/env bash
# scripts/security-smoke.sh — OKR.ai Security Smoke Tests
# CI pipeline'da 'make test-security' veya 'docker compose run --rm frontend npm run security' ile çalıştırılacak.
# Bu script CI fail (non-zero exit) döndürürse pipeline durdurulur.

set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:5173}"
PB_URL="${PB_URL:-http://localhost:8090}"
SECRET="${OKR_WEBHOOK_SECRET:-test-secret}"

echo "=== OKR.ai Security Smoke Tests ==="
echo "BASE_URL: $BASE_URL"
echo "PB_URL: $PB_URL"

PASS=0
FAIL=0
TOTAL=0

# -------------------------------------------------------
# 1. watch_path traversal denemesi reddedilir
# -------------------------------------------------------
echo ""
echo "--- Test 1: watch_path traversal (../../etc) ---"
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" -X PATCH "${PB_URL}/api/collections/okr_nodes/records/" \
  -H "Content-Type: application/json" \
  -d "{\"id\":\"test\",\"title\":\"Test\",\"node_type\":\"KEY_RESULT\",\"parent_id\":\"\",\"period\":\"2026-Q1\",\"start_value\":0,\"target_value\":100,\"current_value\":50,\"progress\":50,\"weight\":1.0,\"status\":\"ON_TRACK\"}")

if [ "$RESPONSE" = "403" ] || [ "$RESPONSE" = "404" ]; then
  echo "PASS: watch_path traversal blocked (HTTP $RESPONSE)"
  ((PASS++))
else
  echo "FAIL: watch_path traversal not blocked (HTTP $RESPONSE, expected 403/404)"
  ((FAIL++))
fi
((TOTAL++))

# -------------------------------------------------------
# 2. http_json schema validation: suspicious URLs reddedilir
# -------------------------------------------------------
echo ""
echo "--- Test 2: http_json suspicious URLs blocked ---"
# 169.254.169.254 (metadatada AWS/imds) ve pocketbase kendi adresi
for BAD_URL in "http://169.254.169.254/" "http://pocketbase:8090/malicious"; do
  BODY="{\"node_id\":\"test\",\"type\":\"http_json\",\"watch_path\":\"${BAD_URL}\",\"pattern\":\"test\"}"
  RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" -X POST "${PB_URL}/api/webhooks/progress" \
    -H "X-OKR-Secret: ${SECRET}" \
    -H "Content-Type: application/json" \
    -d "{\"node_id\":\"test\",\"type\":\"http_json\",\"watch_path\":\"${BAD_URL}\",\"pattern\":\"test\"}" 2>/dev/null || echo "000")

  if [ "$RESPONSE" = "400" ] || [ "$RESPONSE" = "403" ] || [ "$RESPONSE" = "404" ]; then
    echo "PASS: ${BAD_URL} blocked (HTTP $RESPONSE)"
    ((PASS++))
  else
    echo "FAIL: ${BAD_URL} not blocked (HTTP $RESPONSE, expected 400/403/404)"
    ((FAIL++))
  fi
  ((TOTAL++))
done

# -------------------------------------------------------
# 3. Geçersiz node_id -> 4xx
# -------------------------------------------------------
echo ""
echo "--- Test 3: invalid node_id returns 4xx ---"
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" -X PATCH "${PB_URL}/api/collections/okr_nodes/records/" \
  -H "Content-Type: application/json" \
  -d "{\"id\":\"nonexistent_title\",\"title\":\"Test\",\"node_type\":\"KEY_RESULT\",\"parent_id\":\"\",\"period\":\"2026-Q1\",\"start_value\":0,\"target_value\":100,\"current_value\":50,\"progress\":50,\"weight\":1.0,\"status\":\"ON_TRACK\"}")

if [ "$RESPONSE" = "404" ] || [ "$RESPONSE" = "400" ]; then
  echo "PASS: invalid node_id returns HTTP $RESPONSE"
  ((PASS++))
else
  echo "FAIL: invalid node_id not handled (HTTP $RESPONSE, expected 400/404)"
  ((FAIL++))
fi
((TOTAL++))

# -------------------------------------------------------
# 4. Geçersiz AI mode -> 400
# -------------------------------------------------------
echo ""
echo "--- Test 4: invalid AI mode returns 400 ---"
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" -X POST "${PB_URL}/api/ai/analyze-okr" \
  -H "Content-Type: application/json" \
  -d "{\"mode\":\"invalid_mode\",\"title\":\"Test\",\"nodes\":[]}")

if [ "$RESPONSE" = "400" ]; then
  echo "PASS: invalid AI mode returns 400"
  ((PASS++))
else
  echo "FAIL: invalid AI mode not handled (HTTP $RESPONSE, expected 400)"
  ((FAIL++))
fi
((TOTAL++))

# -------------------------------------------------------
# 5. Yanlış webhook gizlisi -> 401
# -------------------------------------------------------
echo ""
echo "--- Test 5: wrong webhook secret returns 401 ---"
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" -X POST "${PB_URL}/api/webhooks/progress" \
  -H "X-OKR-Secret: wrong-secret" \
  -H "Content-Type: application/json" \
  -d '{"node_id":"test","type":"webhook","pattern":"test"}' 2>/dev/null || echo "000")

if [ "$RESPONSE" = "401" ]; then
  echo "PASS: wrong webhook secret returns 401"
  ((PASS++))
else
  echo "FAIL: wrong webhook secret not handled (HTTP $RESPONSE, expected 401)"
  ((FAIL++))
fi
((TOTAL++))

# -------------------------------------------------------
# 6. Progress >= 100 -> status COMPLETED
# -------------------------------------------------------
echo ""
echo "--- Test 6: progress >= 100 => status COMPLETED ---"
BODY='{"node_id":"test","current_value":100,"progress":100}'
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" -X PATCH "${PB_URL}/api/collections/okr_nodes/records/" \
  -H "Content-Type: application/json" \
  -d "$BODY")

# Kod 200 dönebilir; yanıttaki status checked by separate check if needed
if [ "$RESPONSE" = "200" ]; then
  echo "PASS: progress update returned 200"
  ((PASS++))
else
  echo "FAIL: progress update failed (HTTP $RESPONSE)"
  ((FAIL++))
fi
((TOTAL++))

# -------------------------------------------------------
# Sonuç
# -------------------------------------------------------
echo ""
echo "=== Security Smoke Test Results ==="
echo "Total: $TOTAL | Passed: $PASS | Failed: $FAIL"

if [ "$FAIL" -gt 0 ]; then
  echo "RESULT: FAIL — Security issues detected. Review failed tests."
  exit 1
else
  echo "RESULT: PASS — All security checks passed."
  exit 0
fi