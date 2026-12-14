#!/bin/bash
BASE_URL="${1:-http://localhost:8080}"

echo "Testing HobbyHub at $BASE_URL"

curl -fsS -o /dev/null "$BASE_URL/" || exit 1
echo "PASS: Homepage"

curl -fsS -o /dev/null "$BASE_URL/login" || exit 1
echo "PASS: Login page"

curl -fsS -o /dev/null "$BASE_URL/discover" || exit 1
echo "PASS: Discover page"

curl -fsS -o /dev/null "$BASE_URL/chat" || exit 1
echo "PASS: Chat page"

HEALTH=$(curl -fsS "$BASE_URL/api/health") || exit 1

if [ "$HEALTH" = '{"status":"ok"}' ]; then
    echo "PASS: Backend health check"
else
    echo "FAIL: Backend health check"
    exit 1
fi

curl -fsS -o /dev/null "$BASE_URL/api/hobbies" || exit 1
echo "PASS: Hobbies API"

STATUS=$(curl -sS -o /dev/null -w "%{http_code}" "$BASE_URL/api/profile")

if [ "$STATUS" = "401" ]; then
    echo "PASS: Profile requires authentication"
else
    echo "FAIL: Profile authentication"
    exit 1
fi

echo "All smoke tests passed!"
