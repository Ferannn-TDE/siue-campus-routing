# SIUE Campus Routing: Algorithm Visualizer

[![CI](https://github.com/Ferannn-TDE/siue-campus-routing/actions/workflows/ci.yml/badge.svg)](https://github.com/Ferannn-TDE/siue-campus-routing/actions/workflows/ci.yml)

**An interactive map of the SIUE campus that finds walking routes with Dijkstra and Floyd-Warshall, animates each algorithm step by step, and benchmarks them against each other.**

<!-- TODO(screenshot): save a capture as docs/screenshot.png, then uncomment the line below.
![Campus map with a highlighted route and the algorithm comparison panel](docs/screenshot.png)
-->

A team project for a university algorithms course at Southern Illinois University Edwardsville (see [Team](#team)).

## Features

- **Campus graph from real coordinates**: 57 buildings digitized from Google Earth Pro, connected by 158 generated walkway and road edges.
- **Two shortest-path algorithms**: run Dijkstra or Floyd-Warshall on their own, or both side by side with timing, nodes visited and relaxation counts.
- **Step-by-step playback**: replay each algorithm's trace on the map, with play, pause, step and speed controls.
- **Route preferences**:
  - *Wheelchair only* excludes buildings marked inaccessible, and reports "no accessible path" when there isn't one.
  - *Avoid stairs* adds a cost per entrance step. An optional max-stairs limit excludes buildings over it.
  - *Departure time* applies a rush-hour crowd multiplier to every edge.

  Preferences change the **route cost** the algorithms minimise. The UI always shows the real walking distance in metres alongside it.
- **Accessibility summary** for the chosen route: rating, stairs, elevators, and any problem buildings.

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["Next.js + TypeScript UI<br/>SVG campus map, step player"]
    end
    subgraph "FastAPI backend (backend/)"
        API["main.py<br/>REST endpoints, preference-weighted graph"]
        ALG["algorithms.py<br/>Dijkstra, Floyd-Warshall"]
        GRAPH["campus_data.py<br/>loads buildings, generates edges"]
    end
    subgraph "data/"
        B[(buildings.json)]
        A[(accessibility.json)]
        S[(schedules.json)]
    end
    UI -- "JSON over HTTP" --> API
    API --> ALG
    API --> GRAPH
    GRAPH --> B
    API --> A
    API --> S
```

**How a request is handled:**
1. `POST /api/path` (or `/api/compare`) arrives with a start, an end and optional preferences.
2. If any preference differs from its default, the backend builds a copy of the adjacency list with adjusted weights, dropping blocked edges.
3. The chosen algorithm runs on that graph and returns the path, the route cost, its metrics and a step trace.
4. The real distance is then recomputed from the unweighted edges.

**How the graph is built** (`campus_data.py`):
1. Every pair of buildings within 600 m is connected (350 m for parking-to-parking), up to 6 edges per building. Edge weights are Haversine distances, and edges touching a parking lot cost 10% more.
2. Any disconnected pieces are then joined by their shortest connecting edge until all 57 buildings are reachable.

## Algorithms

| | Dijkstra | Floyd-Warshall |
|---|---|---|
| Problem solved | Single source (stops early at the target) | All pairs |
| Technique | Greedy + binary heap | Dynamic programming over intermediate nodes |
| Time | O((V + E) log V) | O(V³) |
| Space | O(V) | O(V²) |
| Negative edges | No | Yes (no negative cycles) |
| Wins when | You need one route, or a few | You need many routes on a fixed graph and can reuse the table |

Both algorithms report the same two metrics, so the comparison is fair:

- **Nodes visited**: nodes the algorithm fully processed. For Dijkstra, these are the nodes settled before reaching the target. For Floyd-Warshall, it's always |V|, because every node is used as an intermediate.
- **Relaxation checks**: how many times the algorithm compared `dist[u] + w < dist[v]` for a candidate path, whether or not the distance improved.

## Experiment results

`make experiment` (or `python backend/run_experiment.py`) times 10 routes of different lengths. Each time is the median of 100 runs after a warm-up, with step recording turned off. Counts and distances are deterministic; times depend on the machine. Raw output is in [`docs/results/`](docs/results/).

Graph: 57 nodes, 158 edges. Apple Silicon (Darwin arm64), Python 3.11.

| Route | Distance (m) | Dijkstra (ms) | Floyd-Warshall (ms) | Nodes visited (D / FW) | Relaxation checks (D / FW) |
|---|---:|---:|---:|---:|---:|
| MUC → Library | 205.8 | 0.027 | 8.636 | 8 / 57 | 29 / 98,494 |
| Peck → Dunham | 235.3 | 0.032 | 8.613 | 10 / 57 | 37 / 98,494 |
| Rendleman → Engineering | 491.4 | 0.056 | 8.605 | 20 / 57 | 73 / 98,494 |
| MUC → Pharmacy Lab | 683.1 | 0.091 | 8.616 | 37 / 57 | 122 / 98,494 |
| Library → Birger Hall | 529.0 | 0.062 | 8.646 | 23 / 57 | 78 / 98,494 |
| Rec Plex → TMC | 1871.3 | 0.120 | 8.613 | 56 / 57 | 158 / 98,494 |
| Evergreen → Science West | 657.1 | 0.037 | 8.620 | 12 / 57 | 37 / 98,494 |
| Fitness Center → Research Dr | 1263.1 | 0.111 | 8.636 | 50 / 57 | 147 / 98,494 |
| Lot P11 → Lot P9 | 1143.9 | 0.085 | 8.701 | 38 / 57 | 111 / 98,494 |
| Woodland → Observatory | 3287.2 | 0.124 | 8.697 | 57 / 57 | 158 / 98,494 |

The chart below shows the total time to answer *q* route queries. The rising line is *q* Dijkstra runs, at 0.074 ms each on average over all 3,192 pairs. The flat line is one Floyd-Warshall run, about 8.6 ms.

```mermaid
xychart-beta
    title "Total time to answer q queries (ms)"
    x-axis "Queries (q)" [1, 25, 50, 100, 150, 200, 300, 400]
    y-axis "ms" 0 --> 33
    line [0.07, 1.86, 3.72, 7.44, 11.17, 14.89, 22.33, 29.78]
    line [8.64, 8.64, 8.64, 8.64, 8.64, 8.64, 8.64, 8.64]
```

**What this shows:**

- **Both algorithms always agree on the route cost.** The tests check every one of the 3,192 start/end pairs.
- **For a single query, Dijkstra is 70–320× faster.** It stops once the target is settled, and on short routes that's after only 8–20 of the 57 nodes. Floyd-Warshall makes about 98k relaxation checks every time, wherever the route goes.
- **For many queries, Floyd-Warshall wins.** Answering all 3,192 pairs with repeated Dijkstra took 233 ms, against 8.7 ms for one Floyd-Warshall run. The break-even point is about 116 queries.
- **What this means for the app:** it handles one request at a time, so Dijkstra is the right default. Floyd-Warshall would make sense if the backend precomputed and cached the all-pairs table at startup.

## Tech stack

- **Backend:** Python 3.11+, FastAPI, Pydantic, Uvicorn. pytest and ruff for testing and linting.
- **Frontend:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Framer Motion, lucide-react.
- **CI:** GitHub Actions runs ruff and pytest on Python 3.11 and 3.13, and ESLint and `next build` on Node 20.

## Quick start

**Prerequisites:** Python 3.11+, Node.js 18.17+, and `make` (preinstalled on macOS and Linux).

```bash
git clone https://github.com/Ferannn-TDE/siue-campus-routing.git
cd siue-campus-routing
make install   # creates .venv and installs backend + frontend dependencies
make dev       # backend on :8000, frontend on :3000 (Ctrl+C stops both)
```

Open <http://localhost:3000> and either click two buildings on the map or pick them in the panel. Then choose an algorithm (or **Compare All**) and press **Find Path**. The API's interactive docs are at <http://localhost:8000/docs>.

<details>
<summary>Without make (e.g. Windows)</summary>

```bash
# Terminal 1: backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r backend/requirements-dev.txt
cd backend
uvicorn main:app --reload --port 8000

# Terminal 2: frontend
cd frontend
npm ci
npm run dev
```
</details>

**Configuration (optional):**
- **Frontend:** copy `frontend/.env.example` to `frontend/.env.local` and set `NEXT_PUBLIC_API_URL` if the backend isn't on port 8000 of the same host.
- **Backend:** set `CORS_ORIGINS` (comma-separated) to allow other frontend origins.

Deployment notes (Vercel + Render) are in [`docs/deployment.md`](docs/deployment.md).

## Testing

```bash
make test        # pytest: 94 tests
make lint        # ruff check + ruff format --check + ESLint
cd frontend && npm run build
```

The backend tests (`backend/tests/`) cover:

- **Correctness on small graphs:** a cheaper indirect route, a directed textbook example, unreachable nodes, the same start and end, unknown IDs, and the relaxation-count definitions.
- **The campus graph:** Dijkstra checked against an independent all-pairs reference on every pair, and Floyd-Warshall checked against Dijkstra.
- **The API, using FastAPI's `TestClient`:** every endpoint, plus preferences (wheelchair blocking, max-stairs blocking, rush-hour cost vs distance, and default preferences being ignored).

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/graph` | Nodes (buildings) and edges |
| GET | `/api/buildings`, `/api/buildings/categories` | Building list and category groups |
| GET | `/api/algorithms` | Algorithm metadata and complexity |
| POST | `/api/path` | One algorithm: `{start, end, algorithm?, preferences?}` |
| POST | `/api/compare` | Both algorithms with the same preferences |
| GET | `/api/path/steps/{algorithm}?start=&end=` | Step trace only |
| GET | `/api/accessibility`, `/api/accessibility/{id}` | Accessibility records |
| GET | `/api/schedules`, `/api/schedules/rush-hours`, `/api/schedules/status?time=HH:MM` | Building hours and rush-hour status |

Example request:

```bash
curl -s -X POST localhost:8000/api/path -H 'Content-Type: application/json' \
  -d '{"start":"morris_university_center","end":"lovejoy_library","algorithm":"dijkstra",
       "preferences":{"departure_time":"10:00"}}'
# -> {"path": [...], "totalDistance": 205.8, "routeCost": 349.9, "crowdMultiplier": 1.7, ...}
```

## Project structure

```
backend/
  main.py             FastAPI app, preference-weighted graph, endpoints
  algorithms.py       Dijkstra and Floyd-Warshall with step traces
  campus_data.py      Loads buildings, generates edges, distance helpers
  run_experiment.py   Benchmark that writes docs/results/
  tests/              pytest suite (algorithms + API)
data/                 buildings, accessibility and schedule JSON
docs/
  results/            Benchmark output (CSV, JSON, Markdown)
  deployment.md       Hosting notes
  research_paper.md   Course paper (describes an earlier design)
frontend/src/
  app/page.tsx        Main page and state
  components/         Map, selectors, preferences, results, step player
  lib/api.ts          Typed API client
  types/index.ts      Shared types
```

## Limitations

- **Edges are generated, not surveyed.** They come from building proximity rather than mapped sidewalks, so distances are straight-line approximations between building centroids.
- **Accessibility, hours and rush-hour data are estimates** compiled for the project, not official SIUE data.
- **An earlier OSM-based, multi-criteria version** of the backend (A\*, a Pareto optimizer, a time-window scheduler) exists in git history before commit `2bd378b`. The paper in `docs/` describes that design.

## Team

Built by **Frank Wember**, **Oluwaferanmi (Feran) Odedairo**, and **Shayne Tieman** for an algorithms course at SIUE. This repository is Feran's copy of the team project; the original repository is [FrankWember/Algo](https://github.com/FrankWember/Algo).

### My contributions

> **DRAFT: Feran to review and edit.** Based on my commits in the original repository (`98957e9`, `e8d2319`). Shared design work and discussions aren't reflected in git history.

- Collected the campus dataset:
  - 57 building coordinates and elevations digitized in Google Earth Pro (`data/buildings.json`)
  - per-building accessibility records (`data/accessibility.json`)
  - building hours and rush-hour windows (`data/schedules.json`)
- Replaced the earlier hand-placed graph with a loader that reads those coordinates and generates edges by Haversine proximity, with connectivity bridging (`backend/campus_data.py`).
- Added preference-aware routing (wheelchair, stairs, departure-time crowding) and the accessibility and schedule endpoints (`backend/main.py`).
- Added the Route Preferences panel and the accessibility and crowd sections of the results panel in the frontend.
- Updated the backend CORS settings.
- Wrote the course paper draft (`docs/research_paper.md`).

## License

[MIT](LICENSE). The copyright line names Oluwaferanmi Odedairo, but this is a team project and the code was written together with Frank Wember and Shayne Tieman.
