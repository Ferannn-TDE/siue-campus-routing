"""
Shortest-path algorithms for the campus graph.

Both algorithms work on any undirected or directed graph given as an
adjacency list ``{node: [(neighbor, weight), ...]}`` with non-negative
weights, and return an ``AlgorithmResult`` that includes an optional
step-by-step trace for the frontend visualizer.

Metric definitions (identical for both algorithms so they can be compared):

* ``nodes_visited``: nodes the algorithm fully processed. For Dijkstra this is
  the number of nodes popped and settled before reaching the target; for
  Floyd-Warshall it is |V|, since every node is used as an intermediate.
* ``edges_relaxed``: relaxation checks, i.e. how many times the algorithm
  evaluated ``dist[u] + w < dist[v]`` for a candidate path, whether or not the
  distance improved.
"""

from __future__ import annotations

import heapq
import math
import time
from collections.abc import Mapping
from dataclasses import dataclass, field
from typing import Any

Graph = Mapping[str, list[tuple[str, float]]]
Step = dict[str, Any]

INF = math.inf


@dataclass
class AlgorithmResult:
    algorithm_name: str
    path: list[str]
    path_names: list[str]
    route_cost: float
    execution_time_ms: float
    nodes_visited: int
    edges_relaxed: int
    success: bool
    error_message: str = ""
    steps: list[Step] = field(default_factory=list)


def _failure(name: str, message: str, **kwargs: Any) -> AlgorithmResult:
    defaults: dict[str, Any] = {
        "path": [],
        "path_names": [],
        "route_cost": 0.0,
        "execution_time_ms": 0.0,
        "nodes_visited": 0,
        "edges_relaxed": 0,
    }
    defaults.update(kwargs)
    return AlgorithmResult(algorithm_name=name, success=False, error_message=message, **defaults)


def _validate(name: str, graph: Graph, start: str, end: str) -> AlgorithmResult | None:
    if start not in graph:
        return _failure(name, f"Start node '{start}' not found")
    if end not in graph:
        return _failure(name, f"End node '{end}' not found")
    return None


def _snapshot(distances: Mapping[str, float]) -> dict[str, float]:
    """Distances for the visualizer; unreachable nodes are encoded as -1."""
    return {k: (v if v != INF else -1) for k, v in distances.items()}


def dijkstra(
    graph: Graph,
    start: str,
    end: str,
    names: Mapping[str, str] | None = None,
    record_steps: bool = True,
) -> AlgorithmResult:
    """Single-pair Dijkstra with a binary heap and early exit at ``end``.

    Time O((V + E) log V), space O(V).
    """
    name = "Dijkstra"
    if (error := _validate(name, graph, start, end)) is not None:
        return error
    label = names.get if names else (lambda n, _=None: n)

    t0 = time.perf_counter()
    distances: dict[str, float] = {node: INF for node in graph}
    distances[start] = 0.0
    predecessors: dict[str, str | None] = {node: None for node in graph}
    visited: set[str] = set()
    heap: list[tuple[float, str]] = [(0.0, start)]
    nodes_visited = 0
    edges_relaxed = 0
    steps: list[Step] = []

    def record(action: str, current: str, message: str, **extra: Any) -> None:
        if record_steps:
            steps.append(
                {
                    "step": len(steps),
                    "action": action,
                    "current": current,
                    "distances": _snapshot(distances),
                    "visited": list(visited),
                    "queue": [n for _, n in heap],
                    "message": message,
                    "nodesVisited": nodes_visited,
                    "edgesRelaxed": edges_relaxed,
                    **extra,
                }
            )

    record("initialize", start, f"Initialize: set distance to {label(start, start)} = 0")

    while heap:
        current_dist, current = heapq.heappop(heap)
        if current in visited:
            record("skip", current, f"Skip: {label(current, current)} already visited")
            continue

        visited.add(current)
        nodes_visited += 1
        record("visit", current, f"Visit: {label(current, current)} (distance: {current_dist:.1f}m)")

        if current == end:
            record("found", end, f"Found destination: {label(end, end)}!")
            break

        for neighbor, weight in graph[current]:
            if neighbor in visited:
                continue
            edges_relaxed += 1
            new_dist = current_dist + weight
            if new_dist < distances[neighbor]:
                distances[neighbor] = new_dist
                predecessors[neighbor] = current
                heapq.heappush(heap, (new_dist, neighbor))
                record(
                    "update",
                    current,
                    f"Update: {label(neighbor, neighbor)} distance = {new_dist:.1f}m "
                    f"(via {label(current, current)})",
                    updated=neighbor,
                    newDistance=new_dist,
                )

    if distances[end] == INF:
        record("exhausted", start, f"Queue empty: {label(end, end)} is unreachable")

    elapsed_ms = (time.perf_counter() - t0) * 1000

    if distances[end] == INF:
        return _failure(
            name,
            "No path found",
            execution_time_ms=elapsed_ms,
            nodes_visited=nodes_visited,
            edges_relaxed=edges_relaxed,
            steps=steps,
        )

    path: list[str] = []
    node: str | None = end
    while node is not None:
        path.append(node)
        node = predecessors[node]
    path.reverse()

    return AlgorithmResult(
        algorithm_name=name,
        path=path,
        path_names=[label(n, n) for n in path],
        route_cost=distances[end],
        execution_time_ms=elapsed_ms,
        nodes_visited=nodes_visited,
        edges_relaxed=edges_relaxed,
        success=True,
        steps=steps,
    )


def floyd_warshall(
    graph: Graph,
    start: str,
    end: str,
    names: Mapping[str, str] | None = None,
    record_steps: bool = True,
) -> AlgorithmResult:
    """All-pairs Floyd-Warshall, then reads off the ``start`` -> ``end`` path.

    Time O(V^3), space O(V^2). The trace follows how the ``start`` row of the
    distance matrix improves as each intermediate node ``k`` is allowed.
    """
    name = "Floyd-Warshall"
    if (error := _validate(name, graph, start, end)) is not None:
        return error
    label = names.get if names else (lambda n, _=None: n)

    t0 = time.perf_counter()
    node_ids = list(graph.keys())
    index = {nid: i for i, nid in enumerate(node_ids)}
    n = len(node_ids)

    dist = [[INF] * n for _ in range(n)]
    next_hop: list[list[int | None]] = [[None] * n for _ in range(n)]
    for i in range(n):
        dist[i][i] = 0.0
        next_hop[i][i] = i
    for u, neighbors in graph.items():
        ui = index[u]
        for v, weight in neighbors:
            vi = index[v]
            if weight < dist[ui][vi]:
                dist[ui][vi] = weight
                next_hop[ui][vi] = vi

    s, t = index[start], index[end]
    edges_relaxed = 0
    steps: list[Step] = []

    def start_row() -> dict[str, float]:
        return {nid: (dist[s][j] if dist[s][j] != INF else -1) for nid, j in index.items()}

    if record_steps:
        steps.append(
            {
                "step": 0,
                "action": "initialize",
                "current": start,
                "iteration": 0,
                "distances": start_row(),
                "visited": [start],
                "queue": [],
                "message": "Initialize distance matrix with direct edges and zero self-distances.",
                "nodesVisited": 0,
                "edgesRelaxed": 0,
            }
        )

    for k in range(n):
        row_k = dist[k]
        improved: list[str] = []
        for i in range(n):
            d_ik = dist[i][k]
            if d_ik == INF:
                continue
            row_i = dist[i]
            for j in range(n):
                d_kj = row_k[j]
                if d_kj == INF:
                    continue
                edges_relaxed += 1
                candidate = d_ik + d_kj
                if candidate < row_i[j]:
                    row_i[j] = candidate
                    next_hop[i][j] = next_hop[i][k]
                    if i == s:
                        improved.append(node_ids[j])

        if record_steps and improved:
            via = node_ids[k]
            steps.append(
                {
                    "step": len(steps),
                    "action": "iteration",
                    "iteration": k + 1,
                    "current": via,
                    "relaxed": improved,
                    "distances": start_row(),
                    "visited": [start],
                    "queue": [],
                    "message": f"Iteration {k + 1}: updated distances from "
                    f"{label(start, start)} via {label(via, via)}.",
                    "nodesVisited": k + 1,
                    "edgesRelaxed": edges_relaxed,
                }
            )

    if record_steps and dist[s][t] == INF:
        steps.append(
            {
                "step": len(steps),
                "action": "exhausted",
                "current": start,
                "distances": start_row(),
                "visited": [start],
                "queue": [],
                "message": f"All {n} intermediates tried: {label(end, end)} is unreachable.",
                "nodesVisited": n,
                "edgesRelaxed": edges_relaxed,
            }
        )

    elapsed_ms = (time.perf_counter() - t0) * 1000

    if dist[s][t] == INF:
        return _failure(
            name,
            "No path found",
            execution_time_ms=elapsed_ms,
            nodes_visited=n,
            edges_relaxed=edges_relaxed,
            steps=steps,
        )

    path_idx = [s]
    while path_idx[-1] != t:
        hop = next_hop[path_idx[-1]][t]
        assert hop is not None  # guaranteed when dist[s][t] is finite
        path_idx.append(hop)
    path = [node_ids[i] for i in path_idx]

    if record_steps:
        steps.append(
            {
                "step": len(steps),
                "action": "found",
                "current": end,
                "distances": start_row(),
                "visited": path,
                "queue": [],
                "message": f"Path found from {label(start, start)} to {label(end, end)}.",
                "nodesVisited": n,
                "edgesRelaxed": edges_relaxed,
            }
        )

    return AlgorithmResult(
        algorithm_name=name,
        path=path,
        path_names=[label(nid, nid) for nid in path],
        route_cost=dist[s][t],
        execution_time_ms=elapsed_ms,
        nodes_visited=n,
        edges_relaxed=edges_relaxed,
        success=True,
        steps=steps,
    )


def floyd_warshall_trace(graph: Graph) -> dict[str, Any]:
    """Full Floyd-Warshall run recorded compactly for the heatmap.

    Returns the node order, the initial distance matrix (-1 = no direct edge)
    and, for each intermediate ``k``, the cells that improved as
    ``[i, j, new_distance]``. Replaying the updates in order reproduces the
    final all-pairs matrix.
    """
    node_ids = list(graph.keys())
    index = {nid: i for i, nid in enumerate(node_ids)}
    n = len(node_ids)
    dist = [[INF] * n for _ in range(n)]
    for i in range(n):
        dist[i][i] = 0.0
    for u, neighbors in graph.items():
        for v, weight in neighbors:
            dist[index[u]][index[v]] = min(dist[index[u]][index[v]], weight)

    initial = [[round(d, 1) if d != INF else -1 for d in row] for row in dist]
    updates: list[list[list[float]]] = []
    for k in range(n):
        changed: list[list[float]] = []
        row_k = dist[k]
        for i in range(n):
            d_ik = dist[i][k]
            if d_ik == INF:
                continue
            row_i = dist[i]
            for j in range(n):
                if row_k[j] == INF:
                    continue
                candidate = d_ik + row_k[j]
                if candidate < row_i[j]:
                    row_i[j] = candidate
                    changed.append([i, j, round(candidate, 1)])
        updates.append(changed)

    return {"nodes": node_ids, "initial": initial, "updates": updates}


ALGORITHMS = {
    "dijkstra": dijkstra,
    "floydWarshall": floyd_warshall,
}

ALGORITHM_INFO: dict[str, dict[str, Any]] = {
    "dijkstra": {
        "name": "Dijkstra's Algorithm",
        "description": "Greedy single-source algorithm that always expands the nearest " "unvisited node.",
        "timeComplexity": "O((V + E) log V)",
        "spaceComplexity": "O(V)",
        "pros": [
            "Optimal for non-negative weights",
            "Efficient on sparse graphs",
            "Can stop as soon as the destination is settled",
        ],
        "cons": [
            "Cannot handle negative weights",
            "Answers one source per run",
        ],
        "bestFor": "One-off route queries on a sparse graph",
    },
    "floydWarshall": {
        "name": "Floyd-Warshall Algorithm",
        "description": "Dynamic programming algorithm that computes shortest paths between "
        "all pairs of nodes.",
        "timeComplexity": "O(V³)",
        "spaceComplexity": "O(V²)",
        "pros": [
            "Computes all-pairs shortest paths in one run",
            "Simple dynamic programming formulation",
            "Handles negative edges (without negative cycles)",
        ],
        "cons": [
            "Cubic time even for a single query",
            "Quadratic memory for the distance matrix",
        ],
        "bestFor": "Precomputing a full distance table that many queries will reuse",
    },
}
