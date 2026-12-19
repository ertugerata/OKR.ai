#!/usr/bin/env bash
# Line Limit Checker for OKR.ai
# Enforces AGENTS.md rules:
# - Backend files (backend/**) <= 600 lines
# - Frontend files (frontend/src/**) <= 1000 lines

set -euo pipefail

BACKEND_LIMIT=600
FRONTEND_LIMIT=1000

RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
NC='\033[0m' # No Color

violations=0
warnings=0

echo "=== Line Limit Check ==="
echo "Backend limit: $BACKEND_LIMIT lines"
echo "Frontend limit: $FRONTEND_LIMIT lines"
echo ""

# Check backend files
echo "Checking backend files..."
while IFS= read -r file; do
    if [[ -f "$file" ]]; then
        # Skip auto-generated types.d.ts
        if [[ "$file" == "backend/pb_data/types.d.ts" ]]; then
            continue
        fi
        lines=$(wc -l < "$file")
        if [[ $lines -gt $BACKEND_LIMIT ]]; then
            echo -e "${RED}✗ VIOLATION${NC}: $file has $lines lines (limit: $BACKEND_LIMIT)"
            ((violations++))
        elif [[ $lines -gt $((BACKEND_LIMIT * 80 / 100)) ]]; then
            echo -e "${YELLOW}⚠ WARNING${NC}: $file has $lines lines (approaching limit: $BACKEND_LIMIT)"
            ((warnings++))
        fi
    fi
done < <(find backend -type f \( -name "*.js" -o -name "*.ts" -o -name "*.json" \) ! -path "*/node_modules/*" ! -path "*/.git/*" 2>/dev/null)

# Check frontend files
echo ""
echo "Checking frontend files..."
while IFS= read -r file; do
    if [[ -f "$file" ]]; then
        lines=$(wc -l < "$file")
        if [[ $lines -gt $FRONTEND_LIMIT ]]; then
            echo -e "${RED}✗ VIOLATION${NC}: $file has $lines lines (limit: $FRONTEND_LIMIT)"
            ((violations++))
        elif [[ $lines -gt $((FRONTEND_LIMIT * 80 / 100)) ]]; then
            echo -e "${YELLOW}⚠ WARNING${NC}: $file has $lines lines (approaching limit: $FRONTEND_LIMIT)"
            ((warnings++))
        fi
    fi
done < <(find frontend/src -type f \( -name "*.ts" -o -name "*.tsx" -o -name "*.css" \) ! -path "*/node_modules/*" ! -path "*/.git/*" 2>/dev/null)

echo ""
echo "=== Summary ==="
echo -e "Violations: ${RED}$violations${NC}"
echo -e "Warnings:   ${YELLOW}$warnings${NC}"

if [[ $violations -gt 0 ]]; then
    echo -e "${RED}FAIL: Line limit violations detected. Please refactor.${NC}"
    exit 1
else
    echo -e "${GREEN}PASS: All files within line limits.${NC}"
    exit 0
fi