# Deployment notes

These notes describe one way to host the app. They are untested: the project is not currently deployed.

The frontend is a static Next.js app, and the backend is a stateless FastAPI service that loads `data/*.json` at startup. They can be hosted separately.

## Backend on Render (or Fly.io)

Create a **Web Service** from the repository. Leave the root directory at the repo root, because the backend reads `../data/`.

| Setting | Value |
|---|---|
| Runtime | Python 3.11+ |
| Build command | `pip install -r backend/requirements.txt` |
| Start command | `cd backend && uvicorn main:app --host 0.0.0.0 --port $PORT` |
| Health check path | `/` |
| Env var `CORS_ORIGINS` | your frontend URL, e.g. `https://siue-campus-routing.vercel.app` (comma-separated for several) |

On Fly.io, use the same commands in a small Dockerfile based on `python:3.11-slim`. Copy both `backend/` and `data/` into the image.

## Frontend on Vercel

Import the repository and set **Root Directory** to `frontend`. Vercel detects Next.js automatically.

| Env var | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | the backend URL, e.g. `https://siue-campus-routing-api.onrender.com` |

`NEXT_PUBLIC_*` variables are baked in at build time, so redeploy the frontend after changing it.

## Things to know

- Free Render instances sleep when idle. The first request after a pause can take 30+ seconds, and the frontend shows its "Connection Error" screen until the backend wakes up.
- Each Floyd-Warshall request does O(V³) work, about 9 ms for 57 nodes. That's fine at this size. For a larger graph, compute the all-pairs table once at startup and cache it.
