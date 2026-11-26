"""
Benchmark Dijkstra vs Floyd-Warshall on the SIUE campus graph.

    python backend/run_experiment.py            # writes docs/results/
    python backend/run_experiment.py --runs 200

Counts (nodes visited, relaxation checks, distances) are deterministic.
Timings depend on the machine, so each measurement is the median of
``--runs`` repetitions after a warm-up, with step recording turned off so
only the algorithm itself is timed.
"""

from __future__ import annotations

import argparse
import csv
import json
import platform
import statistics
import sys
import time
from collections.abc import Callable
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))

from algorithms import AlgorithmResult, dijkstra, floyd_warshall  # noqa: E402
from campus_data import BUILDING_NAMES, EDGES, get_adjacency_list  # noqa: E402

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT = REPO_ROOT / "docs" / "results"

# (start, end, label): short, medium and long walks across campus.
ROUTES: list[tuple[str, str, str]] = [
    ("morris_university_center", "lovejoy_library", "MUC → Library"),
    ("peck_hall", "dunham_hall", "Peck → Dunham"),
    ("rendleman_hall", "engineering_building", "Rendleman → Engineering"),
    ("morris_university_center", "school_of_pharmacy_lab", "MUC → Pharmacy Lab"),
    ("lovejoy_library", "b_barnard_birger_hall", "Library → Birger Hall"),
    ("siue_recplex", "technology_and_management_center", "Rec Plex → TMC"),
    ("evergreen_residence_hall", "science_west_building", "Evergreen → Science West"),
    ("student_fitness_center", "100_north_research_drive", "Fitness Center → Research Dr"),
    ("parking_lot_p11", "parking_lot_p9", "Lot P11 → Lot P9"),
    ("woodland_residence_hall", "physics_observatory", "Woodland → Observatory"),
]

Algorithm = Callable[..., AlgorithmResult]


def median_ms(fn: Callable[[], Any], runs: int, warmup: int = 3) -> float:
    for _ in range(warmup):
        fn()
    samples = []
    for _ in range(runs):
        t0 = time.perf_counter()
        fn()
        samples.append((time.perf_counter() - t0) * 1000)
    return statistics.median(samples)


def per_route(graph: dict, runs: int) -> list[dict[str, Any]]:
    rows = []
    for start, end, label in ROUTES:
        d = dijkstra(graph, start, end, record_steps=False)
        fw = floyd_warshall(graph, start, end, record_steps=False)
        assert d.success and fw.success, f"no path for {label}"
        assert abs(d.route_cost - fw.route_cost) < 1e-6, f"algorithms disagree on {label}"
        rows.append(
            {
                "route": label,
                "distance_m": round(d.route_cost, 1),
                "hops": len(d.path) - 1,
                "dijkstra_ms": round(
                    median_ms(lambda s=start, e=end: dijkstra(graph, s, e, record_steps=False), runs), 4
                ),
                "floyd_warshall_ms": round(
                    median_ms(lambda s=start, e=end: floyd_warshall(graph, s, e, record_steps=False), runs), 4
                ),
                "dijkstra_nodes": d.nodes_visited,
                "floyd_warshall_nodes": fw.nodes_visited,
                "dijkstra_relaxations": d.edges_relaxed,
                "floyd_warshall_relaxations": fw.edges_relaxed,
            }
        )
    return rows


def all_pairs(graph: dict, runs: int) -> dict[str, float]:
    """Cost of answering every (start, end) query: repeated Dijkstra vs one Floyd-Warshall run."""
    nodes = list(graph)
    pairs = [(a, b) for a in nodes for b in nodes if a != b]

    def every_pair_dijkstra() -> None:
        for a, b in pairs:
            dijkstra(graph, a, b, record_steps=False)

    first = nodes[0]
    return {
        "queries": len(pairs),
        "dijkstra_all_pairs_ms": round(median_ms(every_pair_dijkstra, max(3, runs // 20), warmup=1), 2),
        "floyd_warshall_once_ms": round(
            median_ms(lambda: floyd_warshall(graph, first, first, record_steps=False), runs), 2
        ),
    }


def markdown(rows: list[dict[str, Any]], totals: dict[str, float], meta: dict[str, Any]) -> str:
    lines = [
        f"Graph: {meta['nodes']} nodes, {meta['edges']} edges. "
        f"Median of {meta['runs']} runs on {meta['machine']} (Python {meta['python']}).",
        "",
        "| Route | Distance (m) | Dijkstra (ms) | Floyd-Warshall (ms) | Nodes visited (D / FW) "
        "| Relaxation checks (D / FW) |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for r in rows:
        lines.append(
            f"| {r['route']} | {r['distance_m']:.1f} | {r['dijkstra_ms']:.3f} | {r['floyd_warshall_ms']:.3f} "
            f"| {r['dijkstra_nodes']} / {r['floyd_warshall_nodes']} "
            f"| {r['dijkstra_relaxations']:,} / {r['floyd_warshall_relaxations']:,} |"
        )
    lines += [
        "",
        f"All {totals['queries']:,} start/end pairs: repeated Dijkstra took "
        f"{totals['dijkstra_all_pairs_ms']:.1f} ms in total; one Floyd-Warshall run took "
        f"{totals['floyd_warshall_once_ms']:.1f} ms.",
    ]
    return "\n".join(lines) + "\n"


def mermaid_chart(totals: dict[str, float]) -> str:
    """Total time to answer q queries: q x (mean Dijkstra query) vs one Floyd-Warshall run."""
    per_query = totals["dijkstra_all_pairs_ms"] / totals["queries"]
    fw = totals["floyd_warshall_once_ms"]
    counts = [1, 25, 50, 100, 150, 200, 300, 400]
    dijkstra_line = ", ".join(f"{q * per_query:.2f}" for q in counts)
    fw_line = ", ".join(f"{fw:.2f}" for _ in counts)
    crossover = fw / per_query
    return (
        f"Mean Dijkstra query: {per_query:.3f} ms. Floyd-Warshall pays for itself after "
        f"about {crossover:.0f} queries.\n\n"
        "```mermaid\n"
        "xychart-beta\n"
        '    title "Total time to answer q queries (ms)"\n'
        f'    x-axis "Queries (q)" [{", ".join(map(str, counts))}]\n'
        f'    y-axis "ms" 0 --> {max(counts[-1] * per_query, fw) * 1.1:.0f}\n'
        f"    line [{dijkstra_line}]\n"
        f"    line [{fw_line}]\n"
        "```\n"
    )


def main() -> None:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--runs", type=int, default=100, help="timed repetitions per measurement")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="output directory")
    args = parser.parse_args()

    graph = get_adjacency_list()
    meta = {
        "nodes": len(graph),
        "edges": len(EDGES),
        "runs": args.runs,
        "python": platform.python_version(),
        "machine": f"{platform.system()} {platform.machine()}",
    }
    rows = per_route(graph, args.runs)
    totals = all_pairs(graph, args.runs)

    args.out.mkdir(parents=True, exist_ok=True)
    with open(args.out / "experiment_results.csv", "w", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    with open(args.out / "summary.json", "w") as fh:
        json.dump({"meta": meta, "all_pairs": totals, "routes": rows}, fh, indent=2, ensure_ascii=False)
    md = markdown(rows, totals, meta)
    (args.out / "results.md").write_text(md + "\n" + mermaid_chart(totals), encoding="utf-8")

    print(md)
    for i, (start, end, _) in enumerate(ROUTES, 1):
        print(f"  {i:>2}. {BUILDING_NAMES[start]} → {BUILDING_NAMES[end]}")
    print(f"\nWrote {args.out.relative_to(REPO_ROOT) if args.out.is_relative_to(REPO_ROOT) else args.out}/")


if __name__ == "__main__":
    main()
