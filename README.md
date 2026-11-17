# GameCards frontend

React 18, TypeScript, and Vite client for the local GameCards two-player duel application.

## Run locally

Use Node.js (20.11.1 tested) and npm 9+ (10.4.0 tested); npm 6 cannot install this lockfile reliably. See the shared macOS guide for toolchain selection. Node 20 is an EOL reproduction baseline, not a production recommendation.

Start PostgreSQL and the Spring backend from the sibling `GameCards` repository first. Then:

```bash
npm ci
npm run dev
```

Open `http://localhost:5173`. Runtime endpoints come from `.env` (optional) or these local defaults:

```dotenv
VITE_API_BASE_URL=http://localhost:8080
VITE_WS_BASE_URL=http://localhost:8080
```

Copy `.env.example` to `.env` to override them. Do not append `/api` or `/ws`; the client adds endpoint paths.

## Validate

```bash
npm ci
npm run lint
npm test
npm run build
```

The complete architecture, Docker setup, environment-variable reference, two-user test flow, database reset instructions, and troubleshooting guide are in the backend repository's `docs/LOCAL_DEVELOPMENT.md` and documentation index.

## Engineering audit (2026-11-02–03)

Shared documentation is maintained in the sibling backend repository:

- [Documentation index](../GameCards/docs/README.md)
- [Current state and verification](../GameCards/docs/PROJECT_STATE.md)
- [Version comparison](../GameCards/docs/VERSION_COMPARISON.md)
- [Architecture and API](../GameCards/docs/ARCHITECTURE.md)
- [Game mechanics and complete catalog](../GameCards/docs/GAME_MECHANICS.md)
- [macOS setup](../GameCards/docs/LOCAL_DEVELOPMENT.md)
- [Deployment preparation](../GameCards/docs/DEPLOYMENT.md)
- [Prioritized roadmap](../GameCards/docs/DEVELOPMENT_ROADMAP.md)
- [Code reading guide](../GameCards/docs/CODE_READING_GUIDE.md)

These relative links work in the documented sibling checkout. On GitHub, open
[the backend docs directory](https://github.com/s23245/GameCards/tree/main/docs)
after you review and commit the audit; this audit has not been committed or pushed.

The added Dockerfile builds static assets into a Caddy image. Supply both Vite URL
build arguments, and use the backend's deployment example for routing and TLS.
It is a preparation artifact, not a deployment or a claim of production readiness.
