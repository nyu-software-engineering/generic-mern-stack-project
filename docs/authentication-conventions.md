# Doin Sprint 3 — Authentication, Authorization, and Validation Conventions

Related issue: #161  
Status: Proposed for team review

## 1. Scope and architecture

Replace Sprint 2's `Mock-User-Id` authentication with signed JWTs and revocable MongoDB-backed sessions. Preserve the merged Sprint 2 workflows (PR #195), existing public response shapes, salted password hashes, and feature-specific errors. Follow `instructions-3-database.md` and coordinate database conventions with #160 (PR #199).

| Decision | Convention |
| --- | --- |
| JWT library / algorithm | `jsonwebtoken` / HS256 |
| Lifetime | Fixed seven days (604800 seconds), no sliding renewal |
| Token transport | Browser-managed HttpOnly cookie |
| Revocation | MongoDB session record checked on every protected request |
| Password hashing | Existing salted `scrypt`, timing-safe verification |
| Identity interface | `requireAuth`, `req.currentUser.id` (string) |
| Frontend | Centralized AuthContext built on existing `useSession` logic |
| CSRF | Exact trusted-Origin allowlist on unsafe API methods |
| Rate limiting | Separate production quotas for login and registration by client IP |
| Refresh tokens | Out of scope |

## 2. JWT signing and verification

Use `JWT_SECRET`, loaded on the server through dotenv, generated from at least 32 cryptographically random bytes. For a consistent encoding, use 64 hexadecimal characters and decode to bytes before signing or verification. Reject missing or malformed configuration before listening; never provide an insecure default. Keep separate development, test and production secrets. Do not commit actual credentials or expose them to Vite or browser code.

The following claims are mandatory:

| Claim | Meaning |
| --- | --- |
| `sub` | String ID of the account, following #160/#165 |
| `jti` | Fresh random UUID identifying the session |
| `iss` | `doin-api` |
| `aud` | `doin-web` |
| `iat` | Issued-at time in Unix seconds |
| `exp` | Issued-at plus 604800 seconds |

Explicitly allow only HS256 in verification. Validate signature, issuer, audience, expiration and the presence/types of all required claims. Reject future-issued tokens beyond a small documented clock tolerance and tokens whose lifetime exceeds the configured maximum. Do not trust decoded but unverified claims. Do not include email, password hashes, roles or private profile information. No raw JWTs in JSON, URLs, logs or database records.

## 3. Session model and lifecycle

Implement `back-end/src/models/Session.js` in #167, using the shared Mongoose connection. Coordinate with #160; this fourth collection is an explicit addition to the proposed three-collection architecture. Use string user references; if the ID design changes in review, keep the API identity a string.

| Field | Type | Rules |
| --- | --- | --- |
| `_id` | string | Random UUID; identical to the JWT `jti` |
| `userId` | string ref to User | Required; identical to JWT `sub` |
| `createdAt` | Date | Required, server-generated |
| `expiresAt` | Date | Required, derived from JWT `exp` |
| `revokedAt` | Date or null | Defaults to null; set on revocation |

Index `expiresAt` with `expireAfterSeconds: 0`; index `userId` for future account-level session management. `_id` is already unique. The dates are intentional session-specific fields and do not alter the public User/Event/ConnectionRequest response shapes. Sessions are internal only, not public API resources. TTL deletion is asynchronous: every authentication check must independently enforce expiration.

Every successful login or registration issues a fresh session ID and token. Use one issuance timestamp: `createdAt` corresponds to JWT `iat`, `expiresAt` corresponds to JWT `exp`, and the browser cookie expires at the same seven-day deadline. Never reuse a client-provided session ID.

After successful credential validation, if the request carries a verified, active session cookie, create the new session and revoke only the session identified by that cookie (`jti` and `sub`) in one MongoDB transaction. Do not revoke other sessions belonging to either account; sessions on other devices remain independent. Use conditional updates to ensure the session being replaced is still active. If it changed concurrently, abort the replacement rather than silently creating a second replacement. An absent, invalid, expired, revoked or missing previous session does not require revocation. Never revoke a session using unverified claims.

Verify transaction compatibility with the configured Atlas cluster. If the transaction or session creation fails, do not send a replacement cookie or report successful authentication. An account created during registration may still exist and can log in again. Send the cookie only after the database commit succeeds. A committed response that is lost in transit may leave an unused session until expiration; see section 14. Do not seed sessions or reset sessions on startup.

## 4. Cookie and transport security

| Attribute | Production | Local HTTP development/testing |
| --- | --- | --- |
| Name | `__Host-doin_session` | `doin_session` |
| HttpOnly | true | true |
| Secure | true | false, only for explicit local/test configuration |
| SameSite | Strict | Strict |
| Path | `/` | `/` |
| Domain | Omitted (host-only) | Omitted |
| Max-Age | 604800 seconds | 604800 seconds |

Express `res.cookie` takes `maxAge` in milliseconds (604800000 at issuance). Align the JWT, database session and cookie to the same seven-day absolute deadline; calculate the remaining cookie lifetime at response time so processing delays do not extend the session. Never extend it on ordinary API calls. Use the same name and path and matching security options when clearing it, without a conflicting maxAge/expires option. Production requires HTTPS; do not permit an insecure-cookie production override. Never read/store JWTs in React state, localStorage or sessionStorage. No fallback to a bearer header or Mock-User-Id in application routes.

Use relative `/api` requests through Vite's proxy and the same-origin production Express app. The browser processes Set-Cookie automatically and attaches the cookie to eligible requests; frontend JavaScript never reads the token or manually constructs a Cookie or Authorization header. Fetch uses same-origin credentials (or explicit `credentials: 'same-origin'`). If a separately hosted frontend is introduced, review the cookie site boundary, CORS and CSRF design before changing this convention. For explicitly supported cross-origin credentialed requests use exact allowed origins, `credentials: true` in CORS and `credentials: 'include'` in fetch; never combine credentials with a wildcard origin. SameSite=Strict may prevent cookies on genuinely cross-site requests.

HttpOnly restricts direct token reads, not authenticated actions by injected scripts. Preserve safe React rendering and image validation; do not log cookie headers or token values.

## 5. CSRF and configuration

Implement shared `requireTrustedOrigin` in #167, applied to all unsafe API methods (POST, PATCH, PUT, DELETE and any other non-safe method), including registration, login, logout, and bodyless RSVP/disconnect operations. Allow GET, HEAD and OPTIONS without this check; GET/HEAD must not mutate data. Compare the browser Origin exactly to a validated allowlist; reject missing, `null`, malformed or untrusted origins with 403 `INVALID_ORIGIN`. Do not derive trust from user-controlled Host/forwarded headers. CORS is not a substitute for this check.

Require `application/json` for endpoints accepting a JSON body; do not require a body on bodyless operations. Preserve existing malformed JSON and payload size errors. For curl, Supertest and browser test helpers, supply the approved Origin explicitly. Do not add a production CSRF bypass for tests.

#163 documents `JWT_SECRET`, `APP_ALLOWED_ORIGINS` (comma-separated exact scheme/host/port origins), `NODE_ENV`, and the agreed database environment variables in `.env.example` using placeholders only. Local allowlist includes the actual Vite origins (normally `http://localhost:5173` and `http://127.0.0.1:5173`); production uses its exact HTTPS application origin. Validate configuration at startup. Clear the legacy Mock-User-Id CORS permission; include Content-Type and only other explicitly required headers.

## 6. Authentication endpoints

- `POST /api/auth/register`: validate input, trim the name, trim and lowercase the email, validate and hash the password exactly as submitted (no trimming or normalization) with the existing salted scrypt design, enforce database email uniqueness, create the account and a session. Return 201 with the existing public user object and Set-Cookie.
- `POST /api/auth/login`: validate input, trim and lowercase the email, verify the password exactly as submitted, preserve timing-safe password verification and comparable password work for unknown accounts. Reject invalid credentials using a generic 401. Create a fresh session and return 200 with the existing public user object and Set-Cookie.
- `GET /api/users/me`: require a valid session and return the existing public user object.
- `POST /api/auth/logout`: require a trusted Origin, but not a currently active session. For a valid signed token with an active unexpired matching session, atomically set `revokedAt` before clearing the cookie. Return 204 with no body. Missing, expired, malformed, already revoked or nonexistent sessions may be cleared idempotently with 204. Do not use an unverified token to revoke a session. If a database error prevents revocation of a potentially active session, return a sanitized server error and do not claim successful server-side logout. Subsequent protected requests using a successfully revoked token must fail, including from another client holding a copy. Requests already authorized and in flight are not necessarily cancelled.

Authentication responses and protected personalized API responses use `Cache-Control: no-store`. Never expose `email`, `credentials`, signing secrets, session records or internal Mongoose fields. Seed users without credentials cannot authenticate. Do not use password hash fields as part of the public user serializer.

## 7. Shared authentication middleware

`requireAuth` (in `back-end/src/middleware/requireAuth.js`, or equivalent shared module) must:

1. Read only the configured authentication cookie (e.g. using `cookie-parser`).
2. Verify all JWT claims and the allowed algorithm.
3. After verifying JWT expiration, retrieve the session by verified `jti` and `sub` without filtering on `revokedAt` or `expiresAt`. Independently verify that the record belongs to the subject, that its expiration matches JWT `exp`, that it has not expired, and that it is not revoked. Do not rely on TTL cleanup. Classify failures deterministically: missing cookie as `AUTH_REQUIRED`; invalid signature/claims, missing or mismatched session, or inconsistent expiry as `INVALID_TOKEN`; expired JWT or otherwise valid expired session as `TOKEN_EXPIRED`; and an otherwise valid, unexpired revoked session as `SESSION_REVOKED`. Expiration takes precedence over revocation. An expired JWT can be rejected before the database lookup.
4. Retrieve the associated account; verify that it exists and is eligible for login.
5. Attach the sanitized verified user to `req.currentUser`, with a string `id` and the public fields required by existing routes; do not attach credentials. Optionally expose internal verified session metadata on a separate server-only property.
6. Call `next()` only on success. Missing/invalid/expired/revoked sessions return 401. Database failures return a sanitized server error, not a false 401.

Feature developers use `req.currentUser.id` for the actor. URL IDs select resources, not acting identities. Do not accept identity from Mock-User-Id or the request body. Remove old mock middleware and runtime storage dependencies in #188, with no production fallback during migration.

## 8. API access and authorization

The following endpoint classification intentionally changes previously anonymous discovery endpoints to authenticated reads; coordinate with #171/#172/#177 and update the affected regression tests. "Public profile" means a limited response shape visible to authenticated members, not unauthenticated internet access.

| Method | Path (relative to `/api`) | Access |
| --- | --- | --- |
| GET | `/health` | Public |
| POST | `/auth/register`, `/auth/login` | Public + trusted Origin |
| POST | `/auth/logout` | Trusted Origin; idempotent without active session |
| GET | `/interests`, `/events/categories`, `/events/timezones` | Public |
| GET | `/users/me`, `/users`, `/users/:userId` | Authenticated; exclude self from discovery |
| PATCH | `/users/:userId` | Profile owner |
| POST | `/users/:userId/interests` | Account owner |
| POST | `/profiles` | Authenticated account; own initial profile |
| GET | `/events`, `/events/:eventId` | Authenticated |
| POST | `/events` | Authenticated; actor becomes organizer |
| PATCH, DELETE | `/events/:eventId` | Event organizer |
| POST, DELETE | `/events/:eventId/rsvp` | Authenticated guest, own participation only |
| GET | `/users/:userId/events` | Account owner |
| POST | `/connections/requests` | Authenticated; actor becomes sender |
| PATCH | `/connections/requests/:requestId` | Recipient accepts/declines; sender cancels pending request |
| GET | `/users/:userId/connection-requests`, `/users/:userId/connections` | Account owner |
| DELETE | `/users/:userId/connections/:personId` | Account owner; either participant may disconnect |

Static assets and frontend navigation remain accessible. Register/login do not require a completed profile; incomplete accounts can restore sessions and finish onboarding. Preserve existing frontend onboarding routing. Feature-specific checks must enforce host/guest separation, capacity, cancellation, valid relationship status transitions, and no duplicate active connections in either direction. Concurrency-sensitive writes require conditional atomic updates or database constraints, not only read-then-write checks. Public aggregate profile statistics must not expose private lists.

## 9. Frontend authentication state

Introduce one AuthProvider/AuthContext (or equivalent single shared provider) around the existing `useSession` logic, rather than duplicating session state. Expose the public user, status/loading/error, login, register, logout and user refresh/update functions. Keep the existing loading, onboarding, signed-in, signed-out and retry states.

- On startup/refresh, call `GET /api/users/me` regardless of legacy stored IDs. A persistent cookie survives browser closure until expiration or revocation.
- Login/register use the returned public user object; browser stores the cookie automatically.
- Remove `doin.currentUserId` from sessionStorage and remove mock headers. Derive any UI user ID from verified session state; never treat it as authentication proof.
- Centralize authentication-related 401 handling for protected requests in the shared API helper/AuthContext. If the response belongs to the current authentication generation, clear user state and private cached data, redirect to login and display an appropriate message. Show a session-expired message for `TOKEN_EXPIRED` and, when a previously signed-in user loses a cookie, a generic session-ended/sign-in-again message for `AUTH_REQUIRED`. For `SESSION_REVOKED` or `INVALID_TOKEN`, prompt the user to sign in again without claiming a known cause of expiry. An anonymous initial `/users/me` 401 simply establishes signed-out state without an unnecessary expiry message. A login 401 is an invalid-credentials error, not a global logout event. A 403 or network failure must not automatically clear the session. Never attempt to clear HttpOnly cookies from JavaScript.
- Preserve abort/race protection: old responses must not overwrite a newer login or logout, even when logging in as the same user. Use a client-side session generation counter or equivalent, not token access.
- Serialize registration, login and logout in a single tab through AuthContext. Do not start another cookie-changing authentication request until the previous request settles; disable authentication controls while an operation is pending. Ordinary protected endpoints must not set or clear authentication cookies. A generation counter protects React state but cannot undo a late Set-Cookie response. Do not rely on aborting a request to undo server-side effects.
- After an uncertain network failure during an authentication operation, revalidate using `/api/users/me` before trusting session state or attempting another authentication operation. Do not automatically retry cookie-changing operations or assume the server did not commit them.
- Logout calls the server endpoint and clears user state, private cached data, and obsolete storage after successful completion; navigate to the signed-out page. If the request fails, show an error and offer retry rather than claiming revocation succeeded.
- Revalidate on application startup and relevant page restoration/focus; handle expiry/revocation in subsequent protected requests. Other devices retain their own sessions. Tabs sharing the cookie may have temporarily stale frontend state until revalidation; Web Locks and advanced cross-tab coordination are deferred.

No refresh-token endpoint, rolling expiry or remember-me UI for Sprint 3.

## 10. Production rate limiting and security headers (#267)

| Endpoint | Requests per client per 15 minutes | Rationale |
| --- | ---: | --- |
| `POST /api/auth/login` | 20 | Allows for ordinary sign-in retries while limiting password verification work. |
| `POST /api/auth/register` | 10 | Signups are less frequent, and each valid request hashes a password and can create an account. |

After the trusted-origin check, `express-rate-limit` counts each request to the matching endpoint before JSON parsing, including successful and invalid submissions. The limiter uses the library's default IP key, with one quota per IPv4 address or IPv6 `/56`. People on the same public IP or IPv6 prefix share a quota. The endpoint responds with `RateLimit` and `RateLimit-Policy` headers. Once the quota is exhausted, it returns HTTP 429 with `RATE_LIMITED`, an endpoint-specific message shown by the frontend, and `Retry-After` in seconds. All authentication responses keep `Cache-Control: no-store`, and logout remains available to revoke a session.

Each Express application creates a separate in-memory store for each endpoint. A window starts with a client's first counted request. Counters reset on process restart and are local to each backend process. Multiple serving processes would require a shared store to enforce the same limit across instances. Per-IP limits cannot fully prevent distributed attempts against one account. Account-based rate limiting is deferred. Enforcement is enabled in production. Tests can exercise the actual limits with a production-mode app and isolated persistence.

### Nginx reverse proxy

By default Express trusts only the `127.0.0.1` peer in production, including its IPv4-mapped form. `APP_TRUST_PROXY_IP`, when set, replaces that address with one validated IPv4 peer. Configuration accepts `127.0.0.1` or a private IPv4 address. Development and test ignore forwarded headers. In the Droplet's HTTPS proxy location, have Nginx overwrite `X-Forwarded-For`, `X-Forwarded-Proto` and `X-Forwarded-Host` and clear `Forwarded`. [Express proxy guidance](https://expressjs.com/en/guide/behind-proxies/) · [Nginx header directives](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_set_header)

```nginx
proxy_pass http://127.0.0.1:5000;
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $remote_addr;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-Host $host;
proxy_set_header Forwarded "";
```

For systemd, set `APP_LISTEN_HOST=127.0.0.1` in its private environment and leave `APP_TRUST_PROXY_IP` unset. Production Compose is supported on native Linux Docker Engine. Express listens on `0.0.0.0:5000` inside the bridge, and Docker publishes `127.0.0.1:5000` on the host. The configured proxy peer is the bridge gateway `172.30.250.1`. Express trusts forwarded headers from any connection that arrives with that socket address. Host processes or other network paths can share the address. In local Docker Desktop tests, a container on the separate default bridge reached Express with the same socket peer as Nginx. [Docker Desktop networking](https://docs.docker.com/desktop/features/networking/)

Keep the host port private and unrelated containers off the app bridge. On the Droplet, verify the real Nginx socket peer on the app bridge, check that unrelated containers cannot reach Express directly, and repeat the forwarding and quota checks from two external client networks. Abort cutover and reassess the network configuration if the peer differs or isolation fails. If `proxy_intercept_errors` is enabled, turn it off for this location so clients receive Express's JSON 429. [Compose migration](../README.md#droplet-cutover) · [Production verification](../back-end/TESTING.md#digitalocean-verification-267)

### Helmet and Content Security Policy

Helmet applies to Express production pages, static files, API responses, and errors. It sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, and the remaining defaults including same-origin opener and resource isolation. Express disables `X-Powered-By` in every environment.

The policy allows same-origin scripts, styles, fonts and API calls. Images can load from the same origin, external HTTPS URLs, `data:` URLs for saved images, and `blob:` URLs for local file decoding during uploads. React sets the attendance progress width through the element's style property, which works with a same-origin-only stylesheet policy. The policy disallows framing and inline scripts. Nginx continues to own HTTP-to-HTTPS redirection. The current public origin is a literal IP, which browsers cannot store as an HSTS host. Revisit HSTS when a DNS hostname serves the app over trusted TLS. [Helmet defaults](https://helmet.js.org/) · [RFC 6797, section 8.1.1](https://www.rfc-editor.org/rfc/rfc6797#section-8.1.1)

Run the Droplet, browser, and quota checks after deployment. [DigitalOcean verification steps](../back-end/TESTING.md#digitalocean-verification-267)

## 11. Shared request validation and errors

Use express-validator or equivalent shared validators before sending request-derived data into database queries/writes. Preserve existing date/time/timezone rules, canonical interests/categories and aliases, image normalization and size restrictions, and field-specific validation. Validate IDs according to #160, including supported readable seed IDs; do not impose ObjectId-only validation. Validate query types and construct literal, safely escaped search filters.

Explicitly allowlist writable fields and construct database filters/updates from validated values; never pass arbitrary request bodies/query objects directly into Mongoose. Mongoose validation is a second layer, not a replacement for request validation. For partial updates validate the merged resulting state and enforce cross-field and concurrency invariants atomically. Preserve error shape `{ "error": { "code": "...", "message": "..." } }`.

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | VALIDATION_ERROR | Invalid request data |
| 400 | INVALID_JSON | Malformed JSON |
| 401 | INVALID_CREDENTIALS | Failed login |
| 401 | AUTH_REQUIRED | Missing cookie |
| 401 | INVALID_TOKEN | Invalid token/session or missing account |
| 401 | TOKEN_EXPIRED | Expired JWT/session |
| 401 | SESSION_REVOKED | Revoked session |
| 403 | FORBIDDEN | Valid identity lacks permission |
| 403 | INVALID_ORIGIN | CSRF origin check failed |
| 404 | NOT_FOUND | Missing resource |
| 409 | Existing feature-specific conflict codes | Conflict |
| 413 | PAYLOAD_TOO_LARGE | Existing parser limit |
| 415 | UNSUPPORTED_MEDIA_TYPE | Unsupported request encoding/type |
| 429 | RATE_LIMITED | Production login or registration quota exhausted |
| 500 | INTERNAL_SERVER_ERROR | Sanitized unexpected failure |

Preserve existing feature errors and status codes where not explicitly changed. Return 401 for authentication failures and 403 for authenticated permission failures. Never send stacks, database URIs, private data or tokens in errors or logs.

## 12. Tests and acceptance checks

Use isolated Atlas test fixtures, a separate test signing secret, controlled clocks or short-lived test tokens, and cookie-aware Supertest agents/helpers. Never reset development data. Cover:

- Register/login success, duplicate email, invalid credentials, password hashing, sanitized responses and Set-Cookie attributes.
- Missing, malformed, tampered, expired, wrong-algorithm, wrong-issuer/audience and missing-claim JWTs.
- Missing, expired, revoked, mismatched-user or otherwise invalid session records; nonexistent accounts; TTL lag; database failure handling.
- Replay a copied token after successful logout and verify 401; repeat logout safely; verify independent device sessions are unaffected; verify failed revocation is not reported as success.
- Trusted/untrusted/missing/null Origin on unsafe methods, including logout and bodyless routes; credentialed CORS where supported.
- Verify atomic replacement against Atlas, including successful replacement, transaction rollback on failure, and preservation of other sessions. Verify that an invalid previous cookie cannot revoke another session.
- Cross-account profile, event, RSVP, My Events and relationship permission checks; attempted Mock-User-Id bypass and protected reads.
- Browser refresh, browser closure/reopen with persistent cookies, logout, session expiration, stale async responses and network error handling. Verify aligned seven-day expiration, automatic cookie transmission, cookie unavailability to JavaScript, no token in storage, and production Secure attributes using suitable HTTPS test configuration. Verify single-tab authentication serialization, disabled pending controls, session revalidation after uncertain failures, and centralized protected-request 401 handling (including expiry messages and stale-response protection). Verify login 401, initial anonymous restoration, 403 and network errors are handled appropriately.
- Preserve Sprint 2 HTTP, image, event and relationship regression coverage, frontend lint/build and individual c8 coverage with `--fail-zero`.

## 13. Ownership and integration order

| Issue | Responsibility |
| --- | --- |
| #160 | Align database architecture with Session collection and string references |
| #163 | Environment, secrets, origins, security configuration |
| #164 | Isolated session fixtures, cookie-aware test helpers |
| #165 | User schema, string identity, credential privacy |
| #167 | Session model, JWT utilities, cookie helpers, requireAuth, CSRF, logout/revocation |
| #166 | Registration/login using #167 session issuance helpers |
| #168 | Interest updates and initial profile setup |
| #169 | AuthContext, API helper, session restoration and logout UI |
| #170 | Authentication/onboarding regressions |
| #171–#186 | Feature route authorization and shared validation, protected discovery |
| #188 | Remove all legacy runtime authentication and dynamic mock dependencies |
| #189 | Cross-feature/browser integration and persistence |
| #190 | Independent security audit |

#166 and #167 coordinate shared interfaces early. #167 needs the User model and configuration, and #166 consumes session issuance utilities from #167. Feature developers must use the agreed identity interface rather than implement separate JWT verification.

- Import `requireAuth` from `back-end/src/middleware/requireAuth.js` and place it before the protected handler. Use `req.currentUser.id` for the actor.
- After successful credential validation in #166, await `issueSession(req, res, user.id)` from `back-end/src/shared/sessions.js` before sending the public user response. The helper sets the cookie after persistence and propagates failures to the Express error handler. Logout uses `revokeSession(req)` and `clearSessionCookie(req, res)` from the same module.

## 14. Limitations and review

Seven days is an absolute project-specific lifetime. A stolen token can be replayed until expiry or revocation; HttpOnly and CSRF controls reduce particular risks but do not eliminate XSS or token theft. Server-side revocation adds a database lookup and availability dependency on every protected request. Refresh tokens, all-device logout, MFA, and advanced cross-tab coordination remain outside the current scope. Production rate limiting uses per-IP quotas as described in section 10. Single-tab serialization reduces cookie races but does not guarantee ordering across tabs or after uncertain network failures. Concurrent operations in different tabs may result in late cookie responses, a revoked cookie or an unused session; MongoDB transactions protect the server-side replacement operation but cannot make database commits and browser cookie delivery atomic. A lost response can leave the browser with an older revoked token; revalidation and reauthentication may be required. Web Locks and stronger cross-tab coordination are future production improvements. Revisit these limitations before scaling or production hardening.

This document records the revised architecture for team review; it is not evidence of implementation or passing tests. Team approval is required before marking #161 complete. Coordinate PR #199 to add the Session collection and correct any conflicting database assumptions; preserve existing disconnected status, case-insensitive username uniqueness and atomic relationship constraints from the backlog.

## References

- `instructions-3-database.md`, `docs/user-profile-data.md`, `docs/event-api-contracts.md`, PR #195 and proposed PR #199.
- RFC 8725: https://www.rfc-editor.org/rfc/rfc8725.html
- OWASP Session Management: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- OWASP CSRF Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
- OWASP Authentication: https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
- MongoDB TTL indexes: https://www.mongodb.com/docs/manual/core/index-ttl/
- jsonwebtoken: https://github.com/auth0/node-jsonwebtoken
