import pytest
from fastapi.testclient import TestClient

from main import app

client = TestClient(app)

MUC, LIBRARY = "morris_university_center", "lovejoy_library"


def post(endpoint: str, **body):
    response = client.post(endpoint, json=body)
    assert response.status_code == 200, response.text
    return response.json()


def test_health():
    assert client.get("/").json()["status"] == "ok"


def test_graph_endpoint():
    data = client.get("/api/graph").json()
    assert len(data["nodes"]) == 57
    assert len(data["edges"]) > 0
    assert {"id", "name", "x", "y", "type"} <= set(data["nodes"][0])


def test_buildings_and_algorithms_endpoints():
    assert len(client.get("/api/buildings").json()["buildings"]) == 57
    assert set(client.get("/api/algorithms").json()["algorithms"]) == {"dijkstra", "floydWarshall"}


@pytest.mark.parametrize("algorithm", ["dijkstra", "floydWarshall"])
def test_find_path(algorithm):
    data = post("/api/path", start=MUC, end=LIBRARY, algorithm=algorithm)
    assert data["success"]
    assert data["path"][0] == MUC and data["path"][-1] == LIBRARY
    assert data["totalDistance"] == data["routeCost"] > 0
    assert data["preferencesApplied"] is False
    assert data["steps"]


def test_find_path_defaults_to_dijkstra():
    assert post("/api/path", start=MUC, end=LIBRARY)["algorithm"] == "Dijkstra"


def test_unknown_algorithm_is_rejected():
    response = client.post("/api/path", json={"start": MUC, "end": LIBRARY, "algorithm": "aStar"})
    assert response.status_code == 400


def test_unknown_building_returns_failure():
    data = post("/api/path", start="not_a_building", end=LIBRARY)
    assert data["success"] is False
    assert "not found" in data["errorMessage"]


def test_compare_agrees():
    data = post("/api/compare", start=MUC, end=LIBRARY)
    assert data["summary"]["allPathsEqual"] is True
    assert data["dijkstra"]["totalDistance"] == data["floydWarshall"]["totalDistance"]
    assert data["winner"] == "dijkstra"  # settles fewer nodes than Floyd-Warshall's |V|


def test_default_preferences_are_not_applied():
    prefs = {"wheelchair_only": False, "avoid_stairs": False, "max_stairs": 999, "departure_time": ""}
    data = post("/api/path", start=MUC, end=LIBRARY, preferences=prefs)
    assert data["preferencesApplied"] is False


def test_rush_hour_changes_cost_but_not_distance():
    plain = post("/api/path", start=MUC, end=LIBRARY)
    rush = post("/api/path", start=MUC, end=LIBRARY, preferences={"departure_time": "10:00"})
    assert rush["preferencesApplied"] is True
    assert rush["crowdMultiplier"] == 1.7
    assert rush["totalDistance"] == plain["totalDistance"]
    assert rush["routeCost"] == pytest.approx(plain["routeCost"] * 1.7, abs=0.2)


def test_wheelchair_only_blocks_inaccessible_building():
    # The Physics Observatory is the only building marked not wheelchair accessible.
    data = post("/api/path", start="physics_observatory", end=LIBRARY, preferences={"wheelchair_only": True})
    assert data["success"] is False
    assert data["errorMessage"] == "No wheelchair-accessible path between these buildings"

    for algorithm in ("dijkstra", "floydWarshall"):
        ok = post(
            "/api/path", start=MUC, end=LIBRARY, algorithm=algorithm, preferences={"wheelchair_only": True}
        )
        assert ok["success"] and "physics_observatory" not in ok["path"]


def test_max_stairs_blocks_buildings_over_the_limit():
    # Alumni Hall's easiest entrance has 6 steps.
    data = post(
        "/api/path", start="alumni_hall", end=LIBRARY, preferences={"avoid_stairs": True, "max_stairs": 3}
    )
    assert data["success"] is False
    assert "at most 3 stairs" in data["errorMessage"]


def test_avoid_stairs_adds_cost_only():
    data = post("/api/path", start="rendleman_hall", end=LIBRARY, preferences={"avoid_stairs": True})
    assert data["success"]
    assert data["routeCost"] > data["totalDistance"]


def test_accessibility_endpoints():
    assert client.get("/api/accessibility").json()["total"] == 57
    assert client.get(f"/api/accessibility/{LIBRARY}").status_code == 200
    assert client.get("/api/accessibility/nope").status_code == 404


@pytest.mark.parametrize(("time", "rush"), [("10:00", True), ("03:00", False), ("bad", False)])
def test_schedule_status(time, rush):
    data = client.get("/api/schedules/status", params={"time": time}).json()
    assert data["is_rush_hour"] is rush
    assert data["crowd_multiplier"] >= 1.0


def test_steps_endpoint():
    data = client.get("/api/path/steps/dijkstra", params={"start": MUC, "end": LIBRARY}).json()
    assert data["success"] and data["totalSteps"] == len(data["steps"]) > 0


def test_floyd_warshall_matrix_endpoint():
    data = post("/api/floyd-warshall/matrix")
    n = len(data["nodes"])
    assert n == 57
    assert len(data["initial"]) == n and len(data["initial"][0]) == n
    assert len(data["updates"]) == n
    blocked = post("/api/floyd-warshall/matrix", preferences={"wheelchair_only": True})
    observatory = blocked["nodes"].index("physics_observatory")
    assert all(d == -1 for j, d in enumerate(blocked["initial"][observatory]) if j != observatory)


def test_steps_carry_cumulative_counters():
    data = post("/api/path", start=MUC, end=LIBRARY, algorithm="floydWarshall")
    last = data["steps"][-1]
    assert (last["nodesVisited"], last["edgesRelaxed"]) == (data["nodesVisited"], data["edgesRelaxed"])


def test_rush_hour_windows_do_not_overlap():
    # Both ends of a window are inclusive, so windows must not share a minute.
    from main import RUSH_HOURS, _time_to_minutes

    windows = sorted(
        (_time_to_minutes(r["start_time"]), _time_to_minutes(r["end_time"]), r["id"]) for r in RUSH_HOURS
    )
    for start, end, rid in windows:
        assert start <= end, rid
    for (_, prev_end, prev_id), (next_start, _, next_id) in zip(windows, windows[1:], strict=False):
        assert prev_end < next_start, f"{prev_id} overlaps {next_id}"


def test_lunch_hand_off_uses_post_lunch_multiplier():
    assert (
        client.get("/api/schedules/status", params={"time": "12:49"}).json()["active_rush_hour"]["id"]
        == "lunch_rush"
    )
    assert (
        client.get("/api/schedules/status", params={"time": "12:50"}).json()["active_rush_hour"]["id"]
        == "post_lunch"
    )
