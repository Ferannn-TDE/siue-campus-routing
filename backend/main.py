"""SIUE Campus Routing API (FastAPI)."""

from __future__ import annotations

import json
import math
import os
from datetime import datetime
from typing import Any, Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from algorithms import ALGORITHM_INFO, ALGORITHMS, AlgorithmResult, Graph, floyd_warshall_trace
from campus_data import (
    BUILDING_CATEGORIES,
    BUILDING_NAMES,
    BUILDINGS,
    DATA_DIR,
    EDGES,
    get_adjacency_list,
    get_graph_data,
    path_distance,
)

API_VERSION = "2.1.0"

app = FastAPI(
    title="SIUE Campus Routing API",
    description="Shortest-path routing (Dijkstra, Floyd-Warshall) over the SIUE campus graph",
    version=API_VERSION,
)

# Comma-separated list, e.g. "https://my-app.vercel.app,http://localhost:3000"
DEFAULT_ORIGINS = "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001"
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", DEFAULT_ORIGINS).split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _load_json(filename: str) -> dict[str, Any]:
    with open(DATA_DIR / filename) as fh:
        return json.load(fh)


_ACCESSIBILITY_RAW = _load_json("accessibility.json")
_SCHEDULES_RAW = _load_json("schedules.json")

ACCESSIBILITY: dict[str, dict[str, Any]] = {b["building_id"]: b for b in _ACCESSIBILITY_RAW["buildings"]}
SCHEDULES: dict[str, dict[str, Any]] = {b["building_id"]: b for b in _SCHEDULES_RAW["building_hours"]}
RUSH_HOURS: list[dict[str, Any]] = _SCHEDULES_RAW["rush_hours"]

STAIR_PENALTY_M = 8.0  # extra cost per stair step when "avoid stairs" is on


# ---------------------------------------------------------------------------
# Preference-aware edge costs
# ---------------------------------------------------------------------------


def _time_to_minutes(t: str) -> int:
    """'HH:MM' -> minutes since midnight, or -1 if the string is malformed."""
    try:
        h, m = t.split(":")
        return int(h) * 60 + int(m)
    except ValueError:
        return -1


def _active_rush_hour(departure_time: str) -> dict[str, Any] | None:
    minute = _time_to_minutes(departure_time)
    if minute < 0:
        return None
    for rh in RUSH_HOURS:
        if _time_to_minutes(rh["start_time"]) <= minute <= _time_to_minutes(rh["end_time"]):
            return rh
    return None


def _crowd_multiplier(departure_time: str) -> float:
    rush = _active_rush_hour(departure_time) if departure_time else None
    return rush.get("crowd_multiplier", 1.0) if rush else 1.0


def _min_entrance_stairs(building_id: str) -> int:
    entrances = ACCESSIBILITY.get(building_id, {}).get("entrances", [])
    return min((e.get("stairs_count", 0) for e in entrances), default=0)


def _wheelchair_accessible(building_id: str) -> bool:
    # Buildings with no accessibility record are assumed accessible.
    return ACCESSIBILITY.get(building_id, {}).get("wheelchair_accessible", True)


class RoutePreferences(BaseModel):
    wheelchair_only: bool = False
    avoid_stairs: bool = False
    max_stairs: int = 999
    departure_time: str = ""  # "HH:MM"; empty means no time preference

    def is_default(self) -> bool:
        return self == RoutePreferences()


def build_preference_graph(prefs: RoutePreferences) -> Graph:
    """Adjacency list whose weights are route *costs* adjusted for preferences.

    * wheelchair_only: edges touching a non-accessible building are removed.
    * avoid_stairs: edges touching a building whose easiest entrance has more
      than ``max_stairs`` steps are removed; otherwise each stair adds
      ``STAIR_PENALTY_M`` to the cost.
    * departure_time: every cost is multiplied by the active rush-hour crowd
      multiplier.
    """
    crowd = _crowd_multiplier(prefs.departure_time)
    graph: dict[str, list[tuple[str, float]]] = {bid: [] for bid in BUILDINGS}

    for edge in EDGES:
        src, tgt = edge.source, edge.target
        if prefs.wheelchair_only and not (_wheelchair_accessible(src) and _wheelchair_accessible(tgt)):
            continue

        cost = edge.weight * crowd
        if prefs.avoid_stairs:
            stairs = max(_min_entrance_stairs(src), _min_entrance_stairs(tgt))
            if stairs > prefs.max_stairs:
                continue
            cost += stairs * STAIR_PENALTY_M

        graph[src].append((tgt, cost))
        graph[tgt].append((src, cost))

    return graph


def _no_path_message(prefs: RoutePreferences | None) -> str:
    if prefs is None:
        return "No path found"
    if prefs.wheelchair_only:
        return "No wheelchair-accessible path between these buildings"
    if prefs.avoid_stairs and prefs.max_stairs < 999:
        return f"No path with at most {prefs.max_stairs} stairs per building"
    return "No path found"


# ---------------------------------------------------------------------------
# Request / response models
# ---------------------------------------------------------------------------


class PathRequest(BaseModel):
    start: str
    end: str
    algorithm: str | None = None
    preferences: RoutePreferences | None = None


class PathResponse(BaseModel):
    algorithm: str
    path: list[str]
    pathNames: list[str]
    totalDistance: float  # real walking distance in metres
    routeCost: float  # weighted cost the algorithm minimised (== totalDistance with no preferences)
    executionTimeMs: float
    nodesVisited: int
    edgesRelaxed: int
    success: bool
    errorMessage: str = ""
    steps: list[dict[str, Any]]
    crowdMultiplier: float = 1.0
    preferencesApplied: bool = False


class ComparisonResponse(BaseModel):
    dijkstra: PathResponse
    floydWarshall: PathResponse
    winner: str
    summary: dict[str, Any]


def _to_response(result: AlgorithmResult, prefs: RoutePreferences | None, crowd: float) -> PathResponse:
    error = result.error_message
    if not result.success and error == "No path found":
        error = _no_path_message(prefs)
    return PathResponse(
        algorithm=result.algorithm_name,
        path=result.path,
        pathNames=result.path_names,
        totalDistance=round(path_distance(result.path), 1) if result.success else 0.0,
        routeCost=round(result.route_cost, 1),
        executionTimeMs=round(result.execution_time_ms, 3),
        nodesVisited=result.nodes_visited,
        edgesRelaxed=result.edges_relaxed,
        success=result.success,
        errorMessage=error,
        steps=result.steps,
        crowdMultiplier=round(crowd, 2),
        preferencesApplied=prefs is not None,
    )


def _run(algorithm: str, request: PathRequest) -> PathResponse:
    """Run one algorithm, applying preferences only if they differ from defaults."""
    prefs = request.preferences if request.preferences and not request.preferences.is_default() else None
    graph = build_preference_graph(prefs) if prefs else get_adjacency_list()
    crowd = _crowd_multiplier(prefs.departure_time) if prefs else 1.0
    result = ALGORITHMS[algorithm](graph, request.start, request.end, names=BUILDING_NAMES)
    return _to_response(result, prefs, crowd)


# ---------------------------------------------------------------------------
# Graph and metadata endpoints
# ---------------------------------------------------------------------------


@app.get("/")
async def root() -> dict[str, str]:
    return {"status": "ok", "message": "SIUE Campus Routing API", "version": API_VERSION}


@app.get("/api/graph")
async def get_graph() -> dict[str, Any]:
    return get_graph_data()


@app.get("/api/buildings")
async def get_buildings() -> dict[str, Any]:
    return {
        "buildings": [
            {
                "id": bid,
                "name": b.name,
                "shortName": b.short_name,
                "type": b.building_type,
                "x": b.x,
                "y": b.y,
                "latitude": b.latitude,
                "longitude": b.longitude,
                "elevation": b.elevation,
            }
            for bid, b in BUILDINGS.items()
        ]
    }


@app.get("/api/buildings/categories")
async def get_building_categories() -> dict[str, Any]:
    return {
        "categories": BUILDING_CATEGORIES,
        "counts": {cat: len(ids) for cat, ids in BUILDING_CATEGORIES.items()},
    }


@app.get("/api/algorithms")
async def get_algorithms() -> dict[str, Any]:
    return {"algorithms": ALGORITHM_INFO}


# ---------------------------------------------------------------------------
# Accessibility and schedule endpoints
# ---------------------------------------------------------------------------


@app.get("/api/accessibility")
async def get_accessibility() -> dict[str, Any]:
    return {
        "buildings": list(ACCESSIBILITY.values()),
        "total": len(ACCESSIBILITY),
        "standards": _ACCESSIBILITY_RAW["metadata"].get("accessibility_standards", {}),
    }


@app.get("/api/accessibility/{building_id}")
async def get_building_accessibility(building_id: str) -> dict[str, Any]:
    info = ACCESSIBILITY.get(building_id)
    if not info:
        raise HTTPException(status_code=404, detail=f"No accessibility data for building: {building_id}")
    return info


@app.get("/api/schedules")
async def get_schedules() -> dict[str, Any]:
    return {
        "building_hours": list(SCHEDULES.values()),
        "rush_hours": RUSH_HOURS,
        "class_schedule": _SCHEDULES_RAW.get("class_schedule", {}),
        "high_traffic_buildings": _SCHEDULES_RAW.get("high_traffic_buildings", {}),
    }


@app.get("/api/schedules/rush-hours")
async def get_rush_hours() -> dict[str, Any]:
    return {"rush_hours": RUSH_HOURS}


@app.get("/api/schedules/status")
async def get_schedule_status(time: str | None = None) -> dict[str, Any]:
    """Rush-hour status for ``time`` (HH:MM, 24h), defaulting to the server's current time."""
    check_time = time or datetime.now().strftime("%H:%M")
    active = _active_rush_hour(check_time)
    return {
        "time": check_time,
        "crowd_multiplier": active.get("crowd_multiplier", 1.0) if active else 1.0,
        "active_rush_hour": active,
        "is_rush_hour": active is not None,
    }


# ---------------------------------------------------------------------------
# Routing endpoints
# ---------------------------------------------------------------------------


def _check_algorithm(algorithm: str) -> None:
    if algorithm not in ALGORITHMS:
        raise HTTPException(
            status_code=400,
            detail=f"Unknown algorithm: {algorithm}. Use one of: {', '.join(ALGORITHMS)}",
        )


@app.post("/api/path", response_model=PathResponse)
async def find_path(request: PathRequest) -> PathResponse:
    algorithm = request.algorithm or "dijkstra"
    _check_algorithm(algorithm)
    return _run(algorithm, request)


@app.post("/api/compare", response_model=ComparisonResponse)
async def compare_algorithms(request: PathRequest) -> ComparisonResponse:
    """Run both algorithms with identical preferences and compare them."""
    d = _run("dijkstra", request)
    fw = _run("floydWarshall", request)
    both_ok = d.success and fw.success

    def fewest(metric: Literal["executionTimeMs", "nodesVisited"]) -> str:
        if not both_ok:
            return "none"
        return "dijkstra" if getattr(d, metric) <= getattr(fw, metric) else "floydWarshall"

    summary = {
        "allPathsEqual": both_ok and math.isclose(d.routeCost, fw.routeCost, abs_tol=0.05),
        "fastestExecution": fewest("executionTimeMs"),
        "fewestNodesVisited": fewest("nodesVisited"),
        "analysis": _analysis(d, fw),
        "crowdMultiplier": d.crowdMultiplier,
        "preferencesApplied": d.preferencesApplied,
    }
    return ComparisonResponse(dijkstra=d, floydWarshall=fw, winner=fewest("nodesVisited"), summary=summary)


def _analysis(d: PathResponse, fw: PathResponse) -> str:
    if not (d.success and fw.success):
        return d.errorMessage or fw.errorMessage or "One or more algorithms failed to find a path."

    parts = []
    if math.isclose(d.routeCost, fw.routeCost, abs_tol=0.05):
        parts.append(f"Both algorithms found an optimal path of {d.totalDistance}m.")
    else:
        parts.append("Dijkstra and Floyd-Warshall returned different route costs, which indicates a bug.")
    parts.append(
        f"Dijkstra settled {d.nodesVisited} nodes and made {d.edgesRelaxed:,} relaxation checks; "
        f"Floyd-Warshall used all {fw.nodesVisited} nodes and made {fw.edgesRelaxed:,}."
    )
    faster = (
        ("Dijkstra", d.executionTimeMs)
        if d.executionTimeMs <= fw.executionTimeMs
        else ("Floyd-Warshall", fw.executionTimeMs)
    )
    parts.append(f"{faster[0]} was faster at {faster[1]:.3f}ms.")
    return " ".join(parts)


class MatrixRequest(BaseModel):
    preferences: RoutePreferences | None = None


@app.post("/api/floyd-warshall/matrix")
async def floyd_warshall_matrix(request: MatrixRequest) -> dict[str, Any]:
    """Initial distance matrix plus per-k improvements, for the heatmap view."""
    prefs = request.preferences if request.preferences and not request.preferences.is_default() else None
    graph = build_preference_graph(prefs) if prefs else get_adjacency_list()
    return floyd_warshall_trace(graph)


@app.get("/api/path/steps/{algorithm}")
async def get_algorithm_steps(algorithm: str, start: str, end: str) -> dict[str, Any]:
    _check_algorithm(algorithm)
    result = ALGORITHMS[algorithm](get_adjacency_list(), start, end, names=BUILDING_NAMES)
    return {
        "algorithm": algorithm,
        "totalSteps": len(result.steps),
        "steps": result.steps,
        "success": result.success,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
