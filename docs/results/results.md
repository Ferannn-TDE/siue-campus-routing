Graph: 57 nodes, 158 edges. Median of 100 runs on Darwin arm64 (Python 3.11.14).

| Route | Distance (m) | Dijkstra (ms) | Floyd-Warshall (ms) | Nodes visited (D / FW) | Relaxation checks (D / FW) |
|---|---:|---:|---:|---:|---:|
| MUC → Library | 205.8 | 0.027 | 8.734 | 8 / 57 | 29 / 98,494 |
| Peck → Dunham | 235.3 | 0.032 | 8.593 | 10 / 57 | 37 / 98,494 |
| Rendleman → Engineering | 491.4 | 0.058 | 8.596 | 20 / 57 | 73 / 98,494 |
| MUC → Pharmacy Lab | 683.1 | 0.090 | 8.618 | 37 / 57 | 122 / 98,494 |
| Library → Birger Hall | 529.0 | 0.062 | 8.637 | 23 / 57 | 78 / 98,494 |
| Rec Plex → TMC | 1871.3 | 0.119 | 8.621 | 56 / 57 | 158 / 98,494 |
| Evergreen → Science West | 657.1 | 0.036 | 8.612 | 12 / 57 | 37 / 98,494 |
| Fitness Center → Research Dr | 1263.1 | 0.111 | 8.588 | 50 / 57 | 147 / 98,494 |
| Lot P11 → Lot P9 | 1143.9 | 0.085 | 8.607 | 38 / 57 | 111 / 98,494 |
| Woodland → Observatory | 3287.2 | 0.122 | 8.579 | 57 / 57 | 158 / 98,494 |

All 3,192 start/end pairs: repeated Dijkstra took 237.6 ms in total; one Floyd-Warshall run took 8.6 ms.

Mean Dijkstra query: 0.074 ms. Floyd-Warshall pays for itself after about 116 queries.

```mermaid
xychart-beta
    title "Total time to answer q queries (ms)"
    x-axis "Queries (q)" [1, 25, 50, 100, 150, 200, 300, 400]
    y-axis "ms" 0 --> 33
    line [0.07, 1.86, 3.72, 7.44, 11.17, 14.89, 22.33, 29.78]
    line [8.64, 8.64, 8.64, 8.64, 8.64, 8.64, 8.64, 8.64]
```
