# Deployment notes

These notes describe how the [live demo](https://siue-campus-routing.vercel.app) is hosted: the backend on Render's free plan and the frontend on Vercel.

The frontend is a static Next.js app, and the backend is a stateless FastAPI service that loads `data/*.json` at startup. They can be hosted separately.

## Backend on Render (or Fly.io)

The repo has a Render Blueprint, [`render.yaml`](../render.yaml). In the Render dashboard choose **New → Blueprint**, connect the repository, and Render creates the service from it. It asks for `CORS_ORIGINS` once, at creation.

The Blueprint sets:

| Setting | Value |
|---|---|
| Plan, region | free, Ohio |
| Root directory | repo root (the backend reads `../data/`, so it must not be `backend/`) |
| Python | `PYTHON_VERSION=3.11.14` (Render needs a full version for this variable) |
| Build command | `pip install -r backend/requirements.txt` |
| Start command | `cd backend && uvicorn main:app --host 0.0.0.0 --port $PORT` |
| Health check path | `/` (a static `{"status": "ok"}`) |
| Auto-deploy | on commits to the connected branch that touch `backend/`, `data/` or `render.yaml` (a `buildFilter`); frontend and docs commits don't redeploy it |
| Env var `CORS_ORIGINS` | your frontend URL, e.g. `https://siue-campus-routing.vercel.app` (comma-separated for several), entered in the dashboard |

`CORS_ORIGINS` is prompted for only when the Blueprint is first created. To change it later, edit it under the service's **Environment** tab and save with a redeploy.

On Fly.io, use the same commands in a small Dockerfile based on `python:3.11-slim`. Copy both `backend/` and `data/` into the image.

## Frontend on Vercel

Import the repository and set **Root Directory** to `frontend`. Vercel detects Next.js automatically.

| Env var | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | the backend URL, e.g. `https://siue-campus-routing-api.onrender.com` |

`NEXT_PUBLIC_*` variables are baked in at build time, so redeploy the frontend after changing it.

### Map tiles

Map tiles come from an outside provider, set by three build-time env vars: `NEXT_PUBLIC_TILE_URL_LIGHT`, `NEXT_PUBLIC_TILE_URL_DARK` and `NEXT_PUBLIC_TILE_ATTRIBUTION` (see `frontend/.env.example`). When they are unset, the app uses the Stadia defaults below.

**Stadia Maps (default).** [Stadia](https://stadiamaps.com/) Alidade Smooth and Alidade Smooth Dark. They work on `localhost` with no setup. A deployed site needs a free Stadia account with the frontend's domain registered (see the checklist below); without that, tile requests from the deployed domain are refused and the map shows no basemap.

**CARTO (alternative).** CARTO's Positron and Dark Matter were the first choice, but as of November 2026 `basemaps.cartocdn.com` returns an "API key required" watermark on every tile, even on `localhost`. A free key is available at [carto.com/basemaps/apikey](https://carto.com/basemaps/apikey) (non-commercial use: up to 5M requests a month) and is passed as a `?key=` query parameter. To switch, set:

```
NEXT_PUBLIC_TILE_URL_LIGHT=https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=YOUR_KEY
NEXT_PUBLIC_TILE_URL_DARK=https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=YOUR_KEY
NEXT_PUBLIC_TILE_ATTRIBUTION=&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>
```

The key is a `NEXT_PUBLIC_` variable, so it ships in the browser bundle; that is expected for tile keys. These CARTO URLs have not been tested with a real key.

Avoid `tile.openstreetmap.org` for a deployed site: OSM's tile usage policy discourages heavy use by public apps.

## Deploy checklist

- [ ] Backend deployed, and `/` returns 200.
- [ ] Backend `CORS_ORIGINS` set to the frontend URL.
- [ ] Frontend `NEXT_PUBLIC_API_URL` set to the backend URL, then frontend redeployed.
- [ ] **Stadia: frontend domain registered.** Sign in at [client.stadiamaps.com](https://client.stadiamaps.com), create a property, and add the deployed domain (e.g. `siue-campus-routing.vercel.app`) under *Authentication*. Add preview domains too if you want tiles on Vercel previews. Skip this only if you switched to another tile provider.
- [ ] Open the deployed site and check that map tiles load in both light and dark mode (toggle in the top bar).

## Things to know

- Free Render instances sleep when idle. The first request after a pause can take 30+ seconds. The frontend shows a "Waking up the routing server" message and keeps retrying for up to 75 seconds before showing an error.
- Each Floyd-Warshall request does O(V³) work, about 9 ms for 57 nodes. That's fine at this size. For a larger graph, compute the all-pairs table once at startup and cache it.
