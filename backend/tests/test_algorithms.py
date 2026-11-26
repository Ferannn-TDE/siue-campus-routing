import math

import pytest

from algorithms import ALGORITHMS, dijkstra, floyd_warshall, floyd_warshall_trace
from campus_data import BUILDINGS, get_adjacency_list, path_distance

BOTH = list(ALGORITHMS.values())


def undirected(*edges: tuple[str, str, float]) -> dict[str, list[tuple[str, float]]]:
    graph: dict[str, list[tuple[str, float]]] = {}
    for u, v, w in edges:
        graph.setdefault(u, []).append((v, w))
        graph.setdefault(v, []).append((u, w))
    return graph


# A--1--B--2--C, plus a direct A--5--C that is longer; D--1--E is a separate component.
SMALL = undirected(("A", "B", 1), ("B", "C", 2), ("A", "C", 5), ("D", "E", 1))


@pytest.mark.parametrize("algorithm", BOTH)
def test_prefers_cheaper_indirect_route(algorithm):
    result = algorithm(SMALL, "A", "C")
    assert result.success
    assert result.path == ["A", "B", "C"]
    assert result.route_cost == 3


@pytest.mark.parametrize("algorithm", BOTH)
def test_textbook_graph(algorithm):
    # Directed example from CLRS (Dijkstra chapter): s->y->t->x = 9, s->y->z = 7.
    graph = {
        "s": [("t", 10), ("y", 5)],
        "t": [("x", 1), ("y", 2)],
        "y": [("t", 3), ("x", 9), ("z", 2)],
        "x": [("z", 4)],
        "z": [("s", 7), ("x", 6)],
    }
    assert algorithm(graph, "s", "x").route_cost == 9
    assert algorithm(graph, "s", "x").path == ["s", "y", "t", "x"]
    assert algorithm(graph, "s", "z").route_cost == 7
    assert algorithm(graph, "x", "s").route_cost == 11  # directed: x -> z -> s


@pytest.mark.parametrize("algorithm", BOTH)
def test_unreachable_node(algorithm):
    result = algorithm(SMALL, "A", "E")
    assert not result.success
    assert result.error_message == "No path found"
    assert result.path == []


@pytest.mark.parametrize("algorithm", BOTH)
def test_same_start_and_end(algorithm):
    result = algorithm(SMALL, "B", "B")
    assert result.success
    assert result.path == ["B"]
    assert result.route_cost == 0


@pytest.mark.parametrize("algorithm", BOTH)
@pytest.mark.parametrize(("start", "end"), [("nope", "A"), ("A", "nope")])
def test_unknown_node(algorithm, start, end):
    result = algorithm(SMALL, start, end)
    assert not result.success
    assert "not found" in result.error_message


@pytest.mark.parametrize("algorithm", BOTH)
def test_record_steps_off_gives_same_answer(algorithm):
    with_steps = algorithm(SMALL, "A", "C")
    without = algorithm(SMALL, "A", "C", record_steps=False)
    assert with_steps.steps and not without.steps
    assert (with_steps.path, with_steps.route_cost) == (without.path, without.route_cost)
    assert with_steps.edges_relaxed == without.edges_relaxed


def test_relaxation_counts_on_small_graph():
    # Dijkstra A->C: settle A (checks B, C), settle B (checks C), settle C.
    d = dijkstra(SMALL, "A", "C")
    assert (d.nodes_visited, d.edges_relaxed) == (3, 3)
    # Floyd-Warshall counts every finite dist[i][k] + dist[k][j] comparison.
    fw = floyd_warshall(SMALL, "A", "C")
    assert fw.nodes_visited == len(SMALL)
    assert fw.edges_relaxed == 3 * 9 + 2 * 4  # 3x3 checks per k in {A,B,C}, 2x2 per k in {D,E}


def test_names_are_used_for_path_names():
    result = dijkstra(SMALL, "A", "C", names={"A": "Alpha", "B": "Beta", "C": "Gamma"})
    assert result.path_names == ["Alpha", "Beta", "Gamma"]


# --- Campus graph -----------------------------------------------------------

CAMPUS = get_adjacency_list()
NODES = list(CAMPUS)


def reference_all_pairs() -> dict[tuple[str, str], float]:
    """Plain Floyd-Warshall, written independently of the code under test."""
    dist = {(a, b): (0.0 if a == b else math.inf) for a in NODES for b in NODES}
    for u, neighbors in CAMPUS.items():
        for v, w in neighbors:
            dist[u, v] = min(dist[u, v], w)
    for k in NODES:
        for i in NODES:
            for j in NODES:
                if dist[i, k] + dist[k, j] < dist[i, j]:
                    dist[i, j] = dist[i, k] + dist[k, j]
    return dist


def test_campus_graph_is_connected():
    assert len(BUILDINGS) == len(NODES) == 57
    seen = {NODES[0]}
    stack = [NODES[0]]
    while stack:
        for v, _ in CAMPUS[stack.pop()]:
            if v not in seen:
                seen.add(v)
                stack.append(v)
    assert seen == set(NODES)


def test_dijkstra_matches_reference_on_every_campus_pair():
    ref = reference_all_pairs()
    for a in NODES:
        for b in NODES:
            result = dijkstra(CAMPUS, a, b, record_steps=False)
            assert result.success
            assert result.route_cost == pytest.approx(ref[a, b]), (a, b)
            assert path_distance(result.path) == pytest.approx(result.route_cost)


@pytest.mark.parametrize("i", range(len(NODES)))
def test_floyd_warshall_agrees_with_dijkstra_on_campus(i):
    # One query per start node; the end node rotates so every node is also an end.
    start, end = NODES[i], NODES[(i * 7 + 3) % len(NODES)]
    d = dijkstra(CAMPUS, start, end, record_steps=False)
    fw = floyd_warshall(CAMPUS, start, end, record_steps=False)
    assert d.success and fw.success
    assert fw.route_cost == pytest.approx(d.route_cost)
    assert path_distance(fw.path) == pytest.approx(fw.route_cost)
    assert fw.path[0] == start and fw.path[-1] == end


@pytest.mark.parametrize("algorithm", BOTH)
@pytest.mark.parametrize(("graph", "start", "end"), [(SMALL, "A", "C"), (SMALL, "A", "E"), (SMALL, "B", "B")])
def test_step_counters_are_cumulative_and_end_at_totals(algorithm, graph, start, end):
    result = algorithm(graph, start, end)
    nodes = [s["nodesVisited"] for s in result.steps]
    checks = [s["edgesRelaxed"] for s in result.steps]
    assert nodes == sorted(nodes) and checks == sorted(checks)
    assert (nodes[-1], checks[-1]) == (result.nodes_visited, result.edges_relaxed)


def test_floyd_warshall_relaxation_count_on_campus():
    """Every finite dist[i][k] + dist[k][j] comparison is counted.

    Pairs where either half is still infinite are skipped before comparing, so
    the count on the campus graph is below the 57^3 = 185,193 loop iterations.
    """
    dist = {(a, b): (0.0 if a == b else math.inf) for a in NODES for b in NODES}
    for u, neighbors in CAMPUS.items():
        for v, w in neighbors:
            dist[u, v] = min(dist[u, v], w)
    expected = 0
    for k in NODES:
        for i in NODES:
            if dist[i, k] == math.inf:
                continue
            for j in NODES:
                if dist[k, j] == math.inf:
                    continue
                expected += 1
                dist[i, j] = min(dist[i, j], dist[i, k] + dist[k, j])

    result = floyd_warshall(CAMPUS, NODES[0], NODES[1], record_steps=False)
    assert result.edges_relaxed == expected == 98_494
    assert result.edges_relaxed < len(NODES) ** 3 == 185_193


def test_floyd_warshall_trace_replays_to_all_pairs():
    trace = floyd_warshall_trace(CAMPUS)
    assert trace["nodes"] == NODES
    assert len(trace["updates"]) == len(NODES)
    matrix = [row[:] for row in trace["initial"]]
    for changed in trace["updates"]:
        for i, j, d in changed:
            matrix[i][j] = d
    ref = reference_all_pairs()
    for i, a in enumerate(NODES):
        for j, b in enumerate(NODES):
            assert matrix[i][j] == pytest.approx(ref[a, b], abs=0.06), (a, b)
