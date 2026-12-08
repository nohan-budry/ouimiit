# Ouimiit

Simple RSVP/availability planner for a small group. The UI lets users pick
availability per date, stores polls in SQLite at `data/ouimiit.sqlite`, and
shows a summary table.

“Ouimiit” is meant to be read with a French accent — it roughly sounds like “We meet.”

## Configuration

The poll API uses this shape; SQLite stores it across normalized tables:

```json
{
  "config": {
    "users": ["Adrien", "Basile"],
    "minPeople": 2,
    "dates": ["2026-02-02", "2026-02-03"]
  },
  "responses": {}
}
```

## Multiple polls

Pass a query param `id` to select a poll:

- `http://localhost:3000` shows the join form
- `http://localhost:3000/?id=team-a` loads the `team-a` poll from SQLite

Existing JSON poll files are not imported automatically. For a one-time v1-to-v2 migration, see [the migration guide](scripts/migrate-v1-to-v2/README.md).

## Install

Requires Node.js 26.0.0 or newer. The project uses Node's built-in `node:sqlite` module and is tested on Node 26.

```bash
npm ci
```

## Run (dev)

```bash
npm run dev
```

Open Vite at `http://localhost:5173` for frontend hot reload. Vite proxies `/api` to Express, which watches server code and defaults to port 3000.

### Run dev under a URL prefix

Set `OUIMIIT_BASE_PATH` to put the dev page, assets, and API behind the same prefix:

```bash
OUIMIIT_BASE_PATH=/ouimiit npm run dev
```

Open `http://localhost:5173/ouimiit/`. Leave the variable unset or empty to serve at `/`. `OUIMIIT_DEV_BASE_PATH` is still supported if you want Vite to use a different prefix from Express.

## Run (prod)

```bash
npm run build
npm start
```

Open `http://localhost:3000`. Express serves the built frontend and public files from `dist/`. Vite bundles Alpine.js from npm; Tailwind still loads from its CDN. The build copies the server and its SQL migrations into `dist/` and leaves `data/` untouched. Rebuild after changing the source files.

To serve production under a URL prefix, set `OUIMIIT_BASE_PATH` when starting Express. No rebuild is needed to change it:

```bash
OUIMIIT_BASE_PATH=/ouimiit npm start
```

Open `http://localhost:3000/ouimiit/`. The frontend, API, and public files all use the same prefix. Leave `OUIMIIT_BASE_PATH` unset or empty to serve at `/`. If you use a reverse proxy, forward the prefix unchanged. In Docker, pass the same variable with `-e OUIMIIT_BASE_PATH=/ouimiit`.

Run `npm test` for server tests or `npm run test:dist` to build and smoke-test the production output.

## Docker

The Docker image builds the app in a separate stage, then runs `dist/server/server.js` on port 3000 with only production npm dependencies installed.

Build and run:

```bash
docker build -t ghcr.io/nohan-budry/ouimiit:latest .
docker run --rm -p 3000:3000 ghcr.io/nohan-budry/ouimiit:latest
```

With a volume for persistent poll data:

```bash
docker run --rm -p 3000:3000 \
  -v "$(pwd)/data:/app/data" \
  ghcr.io/nohan-budry/ouimiit:latest
```

Docker Compose example:

```yaml
services:
  ouimiit:
    image: ghcr.io/nohan-budry/ouimiit:latest
    ports:
      - "3000:3000"
    volumes:
      - ./data:/app/data
```
