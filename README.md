# Doin

**Less scrolling. More doing.**

Doin is a hobby-based social discovery app that helps people meet others with shared interests and find activities to do together. Instead of endless scrolling, the goal is to make it easier to turn common interests into real-world connections and events.

> **Project status (December 2026)**
>
> Sprint 3 completed the MongoDB Atlas and JWT migration. Final integration verification covered all seven Sprint 3 user stories. [Issue #189](https://github.com/agile-students-fall2026/generic-mern-stack-project-doin/issues/189)

## The problem

Finding people who share your hobbies can be difficult, particularly when moving to a new city or starting university. Existing social platforms offer ways to communicate, but do not always make it easy to discover activity partners and organize shared experiences.

## What Doin offers

- Register, sign in, select interests, and set up or edit a profile.
- Find people by name, username, or shared interests and view public profiles.
- Discover, create, edit, and cancel events, with search and filters for active events.
- Join or leave events and see joined and hosted events in My Events.
- Send, accept, decline, or cancel connection requests and disconnect from an existing connection.

## Technology stack

| Layer | Technology |
| --- | --- |
| Front end | React, React Router, Vite, CSS, and Tailwind CSS |
| Back end | Node.js and Express.js |
| Database | MongoDB Atlas and Mongoose |
| Authentication | Signed JWTs, HTTP-only cookies, and revocable sessions stored in MongoDB |
| Testing | Mocha, Chai, Supertest, c8, Node.js test runner, and Playwright with Chromium |
| Project management | GitHub Issues and GitHub Projects |

## Repository structure

```text
.
├── front-end/         # React application and browser regression harnesses
├── back-end/          # Express API, Mongoose models, seeding, and tests
├── ux-design/         # App map, wireframes, and design resources
├── README.md          # Project overview and setup instructions
└── CONTRIBUTING.md    # Team workflow and contribution guidelines
```

## Run locally

Use Node.js **22.22.0 or newer**, npm, and access to the team's MongoDB Atlas cluster. Install dependencies from the repository root.

```bash
npm --prefix front-end ci
npm --prefix back-end ci
```

Set up the backend environment before starting Express. Run the API and Vite in separate terminals from the repository root. [Environment configuration](#environment-configuration)

```bash
npm --prefix back-end run dev
```

```bash
npm --prefix front-end run dev
```

Open the frontend URL printed by Vite, typically `http://localhost:5173`. Vite proxies `/api` and `/static` to `http://localhost:5000`. If the API port changes, update both proxy targets. [Vite configuration](front-end/vite.config.js)

With the default API port, check that the server is listening with `curl -i http://localhost:5000/api/health`. Express connects to MongoDB before it starts listening. The health endpoint reports whether the HTTP server responds.

Build the frontend before starting Express when you want a single server for the frontend and API.

```bash
npm --prefix front-end run build
npm --prefix back-end start
```

With the default API port, open `http://localhost:5000` and include that origin in `APP_ALLOWED_ORIGINS`. A production deployment uses `NODE_ENV=production`, a separate database and signing key, and the exact HTTPS application origin.

### Production image

Build from the repository root with a local Linux Docker engine. The Dockerfile pins the Node base image, and `npm ci` installs the versions recorded in each application's lockfile. Express serves the built React app, `/api`, and `/static` in one container.

```bash
docker build -t doin:local .
```

Supply `MONGODB_URI`, `JWT_SECRET`, and `APP_ALLOWED_ORIGINS` at runtime. Keep production values in private configuration outside the repository. The image defaults to production mode and Express uses port 5000 by default. Bind Express to `0.0.0.0` inside the container and publish the port only on host loopback for local verification.

For a local smoke test, use a fresh MongoDB container on a private Docker network. Run the following in Bash. The temporary signing key and database are only for this smoke test.

```bash
docker network create doin-smoke
docker run -d --rm --name doin-smoke-db --network doin-smoke mongo:8
JWT_SECRET="$(openssl rand -hex 32)" docker run -d --name doin-smoke-app \
  --network doin-smoke -p 127.0.0.1:5000:5000 \
  -e APP_LISTEN_HOST=0.0.0.0 -e APP_ALLOWED_ORIGINS=https://doin.example \
  -e MONGODB_URI=mongodb://doin-smoke-db:27017/doin_smoke -e JWT_SECRET doin:local

curl -fsS --retry 15 --retry-all-errors --retry-delay 1 --retry-max-time 30 \
  --max-time 5 http://127.0.0.1:5000/api/health
curl -fsS --max-time 5 http://127.0.0.1:5000/ | grep -F 'id="root"'
curl -fsS --max-time 5 http://127.0.0.1:5000/static/images/event-default.svg | grep -m1 '<svg'
docker exec doin-smoke-app id -u
docker stop -t 10 doin-smoke-app
docker inspect -f '{{.State.ExitCode}}' doin-smoke-app
docker rm doin-smoke-app
docker stop doin-smoke-db
docker network rm doin-smoke
```

Expect a nonzero UID and exit code `0` after the bounded stop. The HTTP checks cover public routes. Browser sign-in in production requires HTTPS for the session cookie.

### Production with Docker Compose (#281)

The supported production setup is native Linux Docker Engine 28 or newer on the Droplet, with Docker Compose 2.30 or newer for raw runtime env files. Compose builds the production Dockerfile, which runs Express as the image's `node` user. Express listens on `0.0.0.0:5000` in the container. Host Nginx uses `http://127.0.0.1:5000` and terminates HTTPS. Use Docker Desktop for local testing only. [Proxy trust boundary](docs/authentication-conventions.md#nginx-reverse-proxy)

Create a private file outside the checkout, for example `/etc/doin/compose.env`, with mode `0600` and ownership restricted to the deployment operator. Set `MONGODB_URI`, `JWT_SECRET`, and `APP_ALLOWED_ORIGINS` as literal, unquoted `KEY=value` lines. Compose supplies production mode, the bind address, port, and proxy peer. Use `config --quiet` for validation because rendered config and container inspection can display runtime values. [Docker port publishing](https://docs.docker.com/engine/network/port-publishing/) · [Compose environment files](https://docs.docker.com/reference/compose-file/services/#env_file)

```bash
export DOIN_ENV_FILE=/etc/doin/compose.env
docker compose config --quiet
docker compose build app
```

`docker compose stop app` sends SIGTERM and allows 30 seconds for Express to close HTTP and MongoDB. `docker compose start --wait app` starts the existing container. Run `docker compose up -d --no-build --wait` after editing the runtime file so Compose can recreate the container with the new values. The `unless-stopped` policy restarts an exited container unless it was deliberately stopped. The health check reports HTTP liveness. Database-aware readiness and the release smoke tests are tracked in [#279](https://github.com/agile-students-fall2026/generic-mern-stack-project-doin/issues/279).

#### Droplet cutover

1. Build the approved revision before the service window. Check that `172.30.250.0/29` is free in the host's LAN, VPN, and Docker routes. If the subnet needs to move, keep the configured peer equal to the bridge gateway and verify the observed peer during cutover. Keep the existing Nginx forwarding overrides and port 5000 firewall policy. [Nginx and proxy trust](docs/authentication-conventions.md#nginx-reverse-proxy)
2. Keep the same scoped Atlas URI, JWT signing key, and HTTPS origin in the private Compose file so existing data and sessions survive. Preserve the previous release, systemd unit, and its private environment for rollback. Set `unit` to the installed Doin service name and record both states in the cutover notes for use after a reboot or reconnect.

   ```bash
   unit=doin.service  # Replace with the installed Doin service name.
   sudo systemctl show -p ActiveState -p UnitFileState "$unit"
   ```

   The steps below cover `active` or `inactive` with `enabled` or `disabled`. Resolve any other state before starting the cutover so it can be restored accurately. [systemctl reference](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html)

3. In the approved service window, stop and disable the old unit. Verify `ActiveState=inactive` and `UnitFileState=disabled`, and confirm port 5000 has no listener and the loopback health request cannot connect before starting Compose. Stop the cutover if these checks fail.

   ```bash
   sudo systemctl disable --now "$unit"
   sudo systemctl show -p ActiveState -p UnitFileState "$unit"
   sudo ss -ltnp 'sport = :5000'
   ```

4. Start Compose and run the production checks before sign-off. Verify the actual Nginx socket peer on the app bridge, direct upstream isolation from unrelated containers and external clients, forwarding-header replacement, separate client quotas, HTTPS health, session restoration, and an Atlas-backed workflow. If the peer or isolation checks fail, abort cutover, roll back, and reassess the network configuration. Roll back if the other release checks fail as well. [Production security verification](back-end/TESTING.md#digitalocean-verification-267)

   ```bash
   docker compose up -d --no-build --wait --wait-timeout 60
   docker compose ps app
   docker compose port app 5000
   docker compose logs --tail 50 app
   curl -fsS http://127.0.0.1:5000/api/health
   ```

5. Reboot the Droplet during the approved window. After reconnecting, reload `DOIN_ENV_FILE` in the shell and rerun `systemctl show`, `ss`, `docker compose ps app`, and `docker compose port app 5000`. Verify the old unit is still inactive and disabled, Compose came up healthy without a manual start, and the only port 5000 upstream is the Compose mapping on `127.0.0.1`. Repeat the HTTPS health, session restoration, and port isolation checks. [Docker restart policies](https://docs.docker.com/engine/containers/start-containers-automatically/)

#### Rollback to systemd

Run `docker compose stop app`, then use `docker compose ps --all app`, `sudo ss -ltnp 'sport = :5000'`, and the loopback health request to confirm the container is stopped and the port is free before restoring the old unit. Use the preserved release, unit, and private environment with the recorded states:

- Restore boot activation with `sudo systemctl enable "$unit"` if it was enabled, or `sudo systemctl disable "$unit"` if it was disabled.
- Restore runtime state with `sudo systemctl start "$unit"` if it was active, or `sudo systemctl stop "$unit"` if it was inactive.

Check `systemctl show` against the saved states. If the unit was active, confirm systemd's Express process is the sole listener on `127.0.0.1:5000` and rerun the HTTPS health and session checks. If it was inactive, confirm the port is free. At the next approved reboot, verify that only the restored owner can listen on port 5000, that boot behavior matches the restored enablement, and that Compose remains stopped.

For a local Compose smoke test, use a temporary runtime file with a fresh signing key and a disposable MongoDB instance reachable from the Compose bridge. Use a replica set for login that replaces an active session. Point a local HTTPS reverse proxy at the published loopback port and set `APP_ALLOWED_ORIGINS` to that exact HTTPS origin. Production Compose has a single app service and uses Atlas for persistence.

The inactive Part B tools and activation requirements are documented in the [release runbook](docs/continuous-deployment.md).

## Back-end development

### Environment configuration

Obtain database access and the assigned database names from the team. Use separate Atlas users with `readWrite` permissions restricted to their assigned databases. Add your IP address to the Atlas project's network access list.

Create private `back-end/.env` and `back-end/.env.test` files from the template if they do not exist. Generate each `JWT_SECRET` privately with `openssl rand -hex 32`. Replace the placeholders and remove unused blank entries. Environment variables already set in the shell take precedence over file values. [Environment template](back-end/.env.example)

| Variable | Required value |
| --- | --- |
| `NODE_ENV` | `development` by default. Set `test` for Atlas test runs and `production` for deployments. Set `development` explicitly for seeding. |
| `PORT` | Backend HTTP port, 5000 by default when unset. Use `0` to request an ephemeral port. |
| `APP_LISTEN_HOST` | Optional IPv4 or IPv6 listen address. Omit it to use Node's default listener. Set `127.0.0.1` for the Droplet's systemd deployment. |
| `APP_TRUST_PROXY_IP` | Optional production proxy peer override, limited to one private IPv4 address or `127.0.0.1`. Leave it unset for systemd. Compose sets it to the bridge gateway. |
| `MONGODB_URI` | Required for development and production. Use the URI for that environment. Development seeding requires the database name `doin_dev`. |
| `TEST_MONGODB_URI` | Required in test mode. Explicitly name `doin_test` or `doin_test_<name>` in the URI. |
| `JWT_SECRET` | Exactly 64 hexadecimal characters for the Express app. Use an independent signing key in each environment. |
| `APP_ALLOWED_ORIGINS` | Comma-separated exact browser origins, including the scheme, actual frontend hostname, and port when it is part of the origin. |

Use the development settings in `back-end/.env`.

```dotenv
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb+srv://<dev-user>:<dev-password>@<cluster-host>/doin_dev
JWT_SECRET=<development-secret>
APP_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

The backend treats `http://localhost:5173` and `http://127.0.0.1:5173` as different origins. Match the URL actually open in the browser. If Vite starts on `http://localhost:5174`, include that exact origin and restart Express. Omit paths, trailing slashes, and wildcards. The allowlist applies to unsafe requests, including requests sent through the Vite proxy. Development and test CORS allow credentials from the configured origins.

Use the Atlas test settings in `back-end/.env.test`.

```dotenv
NODE_ENV=test
PORT=0
TEST_MONGODB_URI=mongodb+srv://<test-user>:<test-password>@<cluster-host>/doin_test_yourname
JWT_SECRET=<separate-test-secret>
APP_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Development and production use `MONGODB_URI`. Test mode uses `TEST_MONGODB_URI` with a separate database and restricted credentials. The ordinary Atlas integration command clears documents from its registered test collections. Reserve an isolated database for the run and keep development and production data out of it. Keep private environment files, credentials, and signing keys out of version control, Vite variables, logs, and browser code. [Database test setup](back-end/TESTING.md#atlas-integration-tests)

### Development seeding

Run `npm --prefix back-end run seed` from the repository root to add the canonical user, event, and connection request fixtures. Set `NODE_ENV=development` explicitly and name `doin_dev` in the development URI. Coordinate access before seeding a shared development database. The seed command validates fixtures, rejects account collisions, and preserves existing records. Express startup does not seed data.

### JWT authentication and persistence

Registration and login set an HTTP-only, `SameSite=Strict` cookie containing a signed JWT. Protected routes require a valid JWT and an active MongoDB session. `GET /api/users/me` restores the signed-in profile, and `POST /api/auth/logout` revokes the current session and clears its cookie. Production cookies also require HTTPS. The legacy `Mock-User-Id` header is rejected as an authentication mechanism. [Authentication conventions](docs/authentication-conventions.md) · [Authorization audit #190](back-end/TESTING.md#authorization-audit-190)

MongoDB stores accounts, profiles, interests, sessions, events, attendance, and relationship records. The legacy in-memory store at `back-end/src/data/store.js` is exclusively for isolated tests. The Express runtime and the migrated browser harnesses use MongoDB. Canonical seed templates in `back-end/src/data/seeds.js` provide data for development seeding and supported test fixtures. [Database architecture](docs/database-architecture.md)

### Application and static files

`back-end/src/app.js` exports `createApp`, which lets tests create isolated Express applications without opening a port. `back-end/src/server.js` validates the environment, opens the database connection, and starts the HTTP listener. Express serves backend public files under `/static` and serves the React build when `front-end/dist/index.html` exists at startup. HTML navigation falls back to the React index. Missing API routes, static files, and assets return 404.

### Back-end testing

Run the unit tests from the repository root. Configure the private test environment before running the Atlas integration suite.

```bash
npm --prefix back-end test
npm --prefix back-end run test:integration
```

The unit suite uses isolated fixtures and needs no Atlas connection. The integration script loads `back-end/.env.test`. [Database cleanup, focused runs, and coverage commands](back-end/TESTING.md)

### Front-end and browser testing

Run the frontend quality checks from the repository root.

```bash
npm --prefix front-end run lint
npm --prefix front-end run build
node --test front-end/test/api-session.test.js front-end/test/event-format.test.js
```

The eight migrated Playwright harnesses run the built app against Express with real JWT sessions and disposable Atlas test collections. The standalone JWT harness uses a local synthetic HTTP fixture for session and failure handling. [Browser setup and commands](back-end/TESTING.md#browser-integration)

### Final integration verification

The final verification passed **650 backend unit tests**, **170 Atlas integration tests**, and **117 Chromium scenarios** across eight migrated browser suites. The additional JWT, story acceptance, authorization, and Express restart checks passed. All seven Sprint 3 stories were verified, and the cleanup check found zero disposable Atlas collections. The full report covers the three production fixes, preserved Sprint 2 regressions, and verification limits. [Final verification record](back-end/TESTING.md#final-integration-verification-189)

## Project management and contributions

The team follows a Scrum workflow using GitHub Issues and a GitHub Project, with a Product Backlog and separate sprint backlogs and task boards.

- [Doin GitHub Project](https://github.com/orgs/agile-students-fall2026/projects/111)
- [Issues](https://github.com/agile-students-fall2026/generic-mern-stack-project-doin/issues)
- [CONTRIBUTING.md](CONTRIBUTING.md) for branches, pull requests, code review, and team conventions

Do not commit passwords, API keys, database credentials, or private `.env` files to the repository.

## Team

The team members and their **Sprint 0 roles** were:

| Member | GitHub | Sprint 0 role |
| --- | --- | --- |
| Elize Azzi | [ea3682](https://github.com/ea3682) | Stakeholder |
| Maurice Farfan | [MSF841](https://github.com/MSF841) | Developer |
| Alpartun Gunhan | [AlpartunG](https://github.com/AlpartunG) | Product Owner |
| Alp Ozbay | [ozbayalp](https://github.com/ozbayalp) | Scrum Master |

The team members and their **Sprint 1 roles** were:

| Member | GitHub | Sprint 1 role |
| --- | --- | --- |
| Elize Azzi | [ea3682](https://github.com/ea3682) | Scrum Master |
| Maurice Farfan | [MSF841](https://github.com/MSF841) | Product Owner |
| Alpartun Gunhan | [AlpartunG](https://github.com/AlpartunG) | Stakeholder |
| Alp Ozbay | [ozbayalp](https://github.com/ozbayalp) | Developer |

The team members and their **Sprint 2 roles** are:

| Member | GitHub | Sprint 2 role |
| --- | --- | --- |
| Elize Azzi | [ea3682](https://github.com/ea3682) | Developer |
| Maurice Farfan | [MSF841](https://github.com/MSF841) | Stakeholder |
| Alpartun Gunhan | [AlpartunG](https://github.com/AlpartunG) | Scrum Master |
| Alp Ozbay | [ozbayalp](https://github.com/ozbayalp) | Product Owner |

The team members and their **Sprint 3 roles** are:

| Member | GitHub | Sprint 3 role |
| --- | --- | --- |
| Elize Azzi | [ea3682](https://github.com/ea3682) | Product Owner |
| Maurice Farfan | [MSF841](https://github.com/MSF841) | Scrum Master |
| Alpartun Gunhan | [AlpartunG](https://github.com/AlpartunG) | Developer |
| Alp Ozbay | [ozbayalp](https://github.com/ozbayalp) | Stakeholder |

## Planned later features

Potential future additions, outside the current MVP, include direct messaging and more advanced interest-based recommendations.
