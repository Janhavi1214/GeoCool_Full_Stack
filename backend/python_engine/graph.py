"""Road network: download once with OSMnx, cache as a pickle."""
import logging
import math
import pickle

import networkx as nx
import numpy as np

import config as C

log = logging.getLogger("geocool")


def haversine(lat1, lon1, lat2, lon2):
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def _simplify(M):
    """OSMnx MultiDiGraph -> plain DiGraph (shortest parallel edge kept), storing the OSM id as a string."""
    G = nx.DiGraph()
    for n, d in M.nodes(data=True):
        G.add_node(n, x=float(d["x"]), y=float(d["y"]))
    for u, v, d in M.edges(data=True):
        if u == v:
            continue
        length = float(d.get("length", 0))
        if G.has_edge(u, v) and G[u][v]["length"] <= length:
            continue
        geom = d.get("geometry")
        coords = list(geom.coords) if geom is not None else [(M.nodes[u]["x"], M.nodes[u]["y"]), (M.nodes[v]["x"], M.nodes[v]["y"])]
        osmid = d.get("osmid")
        G.add_edge(u, v, length=length, coords=[(float(x), float(y)) for x, y in coords], eid=str(osmid),
                   eid0=str(osmid[0]) if isinstance(osmid, list) and osmid else str(osmid))
    return G


def _synthetic_graph(ids):
    """Demo grid over the study area, used only if the OSM download is impossible."""
    rng = np.random.default_rng(42)
    b, rows, cols = C.BBOX, 60, 60
    lats, lons = np.linspace(b["south"], b["north"], rows), np.linspace(b["west"], b["east"], cols)
    G, pos, k = nx.DiGraph(), {}, 0
    for r in range(rows):
        for c in range(cols):
            pos[r * cols + c] = (lons[c] + rng.uniform(-0.001, 0.001), lats[r] + rng.uniform(-0.001, 0.001))
            G.add_node(r * cols + c, x=pos[r * cols + c][0], y=pos[r * cols + c][1])

    def link(a, b_):
        nonlocal k
        (x1, y1), (x2, y2) = pos[a], pos[b_]
        length = haversine(y1, x1, y2, x2)
        eid = ids[k % len(ids)]
        k += 1
        G.add_edge(a, b_, length=length, coords=[(x1, y1), (x2, y2)], eid=eid, eid0=eid)
        G.add_edge(b_, a, length=length, coords=[(x2, y2), (x1, y1)], eid=eid, eid0=eid)

    for r in range(rows):
        for c in range(cols):
            if c + 1 < cols:
                link(r * cols + c, r * cols + c + 1)
            if r + 1 < rows:
                link(r * cols + c, (r + 1) * cols + c)
    return G


def load_graph(ids):
    """Returns (graph, source) where source is 'osm' or 'synthetic'."""
    try:
        if C.GRAPH_PKL.exists():
            with open(C.GRAPH_PKL, "rb") as f:
                G = pickle.load(f)
        else:
            import osmnx as ox
            log.info("Downloading Nagpur roads from OpenStreetMap (first run only, can take 5-15 minutes)...")
            M = ox.graph_from_point(C.CENTER, dist=C.DIST_M, network_type=C.NETWORK_TYPE)
            G = _simplify(M)
            with open(C.GRAPH_PKL, "wb") as f:
                pickle.dump(G, f)
        src = "osm"
    except Exception as e:
        log.warning("Could not load OSM roads (%s). Using a synthetic demo grid: results are NOT real roads.", e)
        G, src = _synthetic_graph(ids), "synthetic"
    keep = max(nx.strongly_connected_components(G), key=len)
    return G.subgraph(keep).copy(), src
