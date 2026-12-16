# SwipeShare

**Live site:** https://swipeshare.centipedes.me

## Local Development

```bash
npm install
```

### Environment variables

The front end and back end each read their **own** `.env` file, so you need two files: `front-end/.env` and `back-end/.env`. A single `.env` in the project root will **not** be picked up by either app.

Create both files from the examples:

```bash
cp front-end/.env.example front-end/.env
```

```bash
cp back-end/.env.example back-end/.env
```

Then fill in the values:

**`front-end/.env`**

| Variable                | Description                                                                 |
| ----------------------- | --------------------------------------------------------------------------- |
| `VITE_ENABLE_MOCKS`     | `true` to use the mock backend, otherwise leave empty or `false`            |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth client ID (must be the same value as `GOOGLE_CLIENT_ID` below) |

**`back-end/.env`**

| Variable           | Description                                                   |
| ------------------ | ------------------------------------------------------------- |
| `PORT`             | Port for the back-end server (default `1234`)                 |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID                                        |
| `JWT_SECRET`       | Any long random string used to sign login tokens              |
| `DB_URL`           | MongoDB connection string (the server won't start without it) |

Google sign-in only works from origins listed under **Authorized JavaScript origins** for the OAuth client in Google Cloud Console. Open the app at `http://localhost:5173` (the Vite default), and make sure that URL is on the list.

### Run the app

This starts the front end and back end together:

```bash
npm run dev
```

Then open http://localhost:5173.

### Other commands

To run the linter:

```bash
npm run lint
```

To run the formatter:

```bash
npm run format
```

To view API documentation:

```bash
npm run docs
```

## Deployment

Swipeshare is deployed on digitalOcean with a docker compose. The backend runs in one container and the frontend is on a Caddy by another. It handles the HTTPS and forwards the /api to the backend. 

On the server, create a `.env` file in the project root (this one is only used by Docker Compose):

| Variable           | Purpose                                        |
| ------------------ | -------------------------------------------------- |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID                             |
| `JWT_SECRET`       | Any long random string used to sign login tokens   |
| `DB_URL`           | MongoDB connection string                          |
| `SITE_ADDRESS`     | The site's domain, (ours is) `swipeshare.centipedes.me` |

Then build and start the containers:

```bash
docker compose up -d --build
```

The live URL must also be listed under **Authorized JavaScript origins** for the OAuth client in Google Cloud Console.

## Mock Backend

Add your route in `front-end/src/mocks/handlers.js`, then `fetch` from front end as usual. Mocking is off by default; set `VITE_ENABLE_MOCKS=true` in `front-end/.env` to enable it.

Please design your API according to the OpenAPI standard, and write the API doc in `docs/openapi.yaml`.

## Resources

[Dining Hall List](https://apiv4.dineoncampus.com/sites/5cab70a48e45bf099f4a9970/locations-public?for_map=true&locale=en)
