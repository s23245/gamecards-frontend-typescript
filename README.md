# GameCards frontend

React 18, TypeScript and Vite client for a two-player fantasy card-battle game. Players choose cards; the Java backend resolves the duels.

## Requirements and backend

Use Node.js 24 LTS and npm 9+. Verification used Node 24.22.3 and npm 10.4.0. Check out this repository beside the Java backend as `gamecards-frontend-typescript` and `GameCards`.

The backend requires Java 17, PostgreSQL and Gradle Wrapper. With Docker running, start it in another terminal:

```sh
cd ../GameCards
./scripts/start-db.sh
./scripts/start-backend.sh
```

The default development database is `gamecards`, with user/password `gamecards`/`gamecards`, on `127.0.0.1:5433`. The [backend README](../GameCards/README.md) documents safe overrides and an existing-PostgreSQL alternative. Its local profile seeds data and updates the schema.

## Start the client

From this repository:

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open [GameCards](http://127.0.0.1:5173). Backend liveness is at [ping](http://localhost:8080/ping).

The optional ignored `.env` may override the defaults:

```dotenv
VITE_API_BASE_URL=http://localhost:8080
VITE_WS_BASE_URL=http://localhost:8080
```

Use origin URLs without `/api` or `/ws`. The client adds those paths and connects to `/ws/websocket`. Vite variables are public client configuration; never place secrets in them. Restart Vite after changing the file.

## Play with two local clients

Open two browser profiles, register separate accounts and log in. Press **Find Game** in both windows, then choose distinct heroes sequentially. Each round, select and confirm one offered card within 30 seconds. Combat is automatic. A match ends when a player loses all five match lives.

Keep the backend running throughout the match and avoid renaming accounts mid-game. Browser reconnection does not imply recovery after a backend restart.

## Validate

```sh
npm run lint
npm test
npm run build
```

`npm run preview -- --host 127.0.0.1 --port 5173 --strictPort` serves the generated `dist` bundle locally after a build. The normal development server and preview cannot use that port simultaneously.

## Troubleshooting

- Installation fails: check the Node/npm versions; the lockfile needs npm 9+.
- Requests fail: confirm the backend is running and the Vite base URLs match its origin.
- WebSocket or CORS error: add the frontend origin to backend `APP_CORS_ALLOWED_ORIGINS`, then restart the affected service.
- Two tabs act as one user: use separate browser profiles because authentication uses localStorage.

The [shared verification record](../GameCards/docs/TECHNICAL_VERIFICATION.md) lists dated results and known limitations. The revised [supervisor thesis](../GameCards/docs/GameCards_Thesis_PRO3_Supervisor_Draft.docx), [PDF](../GameCards/docs/GameCards_Thesis_PRO3_Supervisor_Draft.pdf), [2024 integration report](../GameCards/docs/2024_CONTENT_INTEGRATION_REPORT.md) and [manual review](../GameCards/docs/GAMECARDS_MANUAL_REVIEW.md) are in the backend repository. The [submission template](../GameCards/docs/GameCards_Thesis_PRO3_Submission_Template.docx) includes a blank official declaration for later completion. These links assume the sibling checkout described above. Docker/Amplify files are historical deployment preparation, not evidence of a live public service.
