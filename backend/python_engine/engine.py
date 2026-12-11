"""Routing with your Random Forest scores: shortest route vs GeoCool (coolest) route,
plus trip time / fuel trade-off and a plain-English explanation."""
import json
import logging
import math
import time
import urllib.request

import networkx as nx
import numpy as np
import pandas as pd

import config as C
from graph import load_graph

log = logging.getLogger("geocool")

# +1 = higher value is better for comfort, -1 = lower is better. pm is constant in your dataset, so it is left out.
DIRECTION = {"lst": -1, "ndvi": 1, "population": -1, "slope": -1}
TIERS = ("cool", "moderate", "exposed", "unknown")


class RouteError(Exception):
    pass


def tier_of(score, known):
    if not known:
        return "unknown"
    return "cool" if score >= C.COOL_MIN else "moderate" if score >= C.MODERATE_MIN else "exposed"


class Engine:
    def __init__(self):
        if not C.SCORES_CSV.exists():
            raise SystemExit(f"{C.SCORES_CSV} not found. Run:  python train_model.py")
        tab = pd.read_csv(C.SCORES_CSV, dtype={"edge_id": str})
        ids = tab["edge_id"].tolist()
        self.scores = tab["predicted_score"].to_numpy()
        self.feats = tab[C.FEATURES].to_numpy(float)
        self.fstd = self.feats.std(0)
        index = {e: i for i, e in enumerate(ids)}

        self.G, roads = load_graph(ids)
        hit = 0
        for _, _, d in self.G.edges(data=True):
            i = index.get(d["eid"], index.get(d["eid0"], -1))
            d["i"] = i
            hit += i >= 0
            d["score"] = float(self.scores[i]) if i >= 0 else C.DEFAULT_SCORE
            d["cost"] = d["length"] / (d["score"] + C.COOL_EPS)
        n = self.G.number_of_edges()
        self.info = {"roads": roads, "data_source": "real" if roads == "osm" else "demo", "edges": n,
                     "edges_with_model_score": int(hit), "coverage_pct": round(hit / n * 100, 1),
                     "model": "RandomForestRegressor (your dataset)", "shap": C.USE_SHAP}
        log.info("Graph ready: %s", self.info)

        self.nodes = list(self.G.nodes)
        self.xy = np.array([[self.G.nodes[k]["x"], self.G.nodes[k]["y"]] for k in self.nodes])
        self._aq, self._aq_t, self._explainer = None, 0.0, None

    # ---------- inputs
    def _inside(self, lat, lon, label):
        b, m = C.BBOX, 0.003
        if not (b["south"] - m <= lat <= b["north"] + m and b["west"] - m <= lon <= b["east"] + m):
            raise RouteError(f"{label} point is outside the study area (lat {b['south']:.3f}-{b['north']:.3f}, lon {b['west']:.3f}-{b['east']:.3f}).")

    def _snap(self, lat, lon, label):
        dx = (self.xy[:, 0] - lon) * math.cos(math.radians(lat)) * 111320
        dy = (self.xy[:, 1] - lat) * 110574
        d = np.hypot(dx, dy)
        i = int(d.argmin())
        if d[i] > C.MAX_SNAP_M:
            raise RouteError(f"{label} point is more than {C.MAX_SNAP_M} m from the nearest road.")
        return self.nodes[i]

    @staticmethod
    def _param(value, default, lo, hi, name):
        v = default if value is None else float(value)
        if not lo <= v <= hi:
            raise RouteError(f"{name} must be between {lo} and {hi}.")
        return v

    # ---------- route analysis
    def _describe(self, path):
        edges = [self.G[u][v] for u, v in zip(path[:-1], path[1:])]
        L = np.array([e["length"] for e in edges])
        idx = np.array([e["i"] for e in edges])
        known = idx >= 0
        sc = np.array([e["score"] for e in edges])
        total = float(L.sum())
        w = L * known
        feat = (self.feats[idx] * w[:, None]).sum(0) / w.sum() if w.sum() > 0 else np.full(len(C.FEATURES), np.nan)
        coords, segs = [], []
        for e, l, k in zip(edges, L, known):
            c = [[x, y] for x, y in e["coords"]]
            coords.extend(c if not coords else c[1:])
            segs.append({"coordinates": c, "score": round(e["score"], 3), "tier": tier_of(e["score"], k), "length_m": round(float(l), 1)})
        return {"total": total, "avg": float((sc * L).sum() / total), "feat": feat, "coords": coords, "segments": segs,
                "idx": idx[known], "coverage": float(w.sum() / total * 100)}

    def _trip(self, dist_m, speed, mileage, price):
        km = dist_m / 1000
        return {"distance_km": round(km, 2), "time_min": round(km / speed * 60, 1),
                "fuel_l": round(km / mileage, 3), "fuel_cost": round(km / mileage * price, 2)}

    def _air_quality(self):
        if time.time() - self._aq_t < 600:
            return self._aq
        self._aq_t = time.time()
        try:
            url = f"https://air-quality-api.open-meteo.com/v1/air-quality?latitude={C.CENTER[0]}&longitude={C.CENTER[1]}&current=pm2_5"
            with urllib.request.urlopen(url, timeout=4) as r:
                self._aq = {"pm25": json.load(r)["current"]["pm2_5"], "source": "Open-Meteo (live)"}
        except Exception as e:
            log.info("Live PM2.5 unavailable: %s", e)
            self._aq = None
        return self._aq

    def _shap_ranking(self, std, geo):
        """Features ranked by how much more they raise the GeoCool route's score (needs shap + trained model)."""
        try:
            import joblib
            import shap
            if self._explainer is None:
                self._explainer = shap.TreeExplainer(joblib.load(C.MODEL_PKL))

            def mean_shap(idx):
                idx = idx[:: max(1, len(idx) // 150)]
                return self._explainer.shap_values(self.feats[idx]).mean(0)
            diff = mean_shap(geo["idx"]) - mean_shap(std["idx"])
            return [f for f, v in sorted(zip(C.FEATURES, diff), key=lambda t: -t[1]) if v > 0 and f in DIRECTION]
        except Exception as e:
            log.warning("SHAP explanation skipped: %s", e)
            return None

    def _explain(self, std, geo):
        prefix = "Demo roads: " if self.info["data_source"] != "real" else ""
        sf, gf = std["feat"], geo["feat"]
        if geo["avg"] - std["avg"] < 0.003 or np.isnan(gf).any() or np.isnan(sf).any():
            return prefix + "The shortest route is already about as cool as any alternative here, so GeoCool follows almost the same path."
        top = self._shap_ranking(std, geo) if C.USE_SHAP else None
        if top is None:
            gains = {f: DIRECTION[f] * (gf[j] - sf[j]) / self.fstd[j] for j, f in enumerate(C.FEATURES) if f in DIRECTION}
            top = [f for f, g in sorted(gains.items(), key=lambda t: -t[1]) if g > 0.05]
        j = {f: C.FEATURES.index(f) for f in C.FEATURES}
        top = [f for f in top if DIRECTION[f] * (gf[j[f]] - sf[j[f]]) / self.fstd[j[f]] > 0.05]   # only real improvements
        phrase = {
            "lst": lambda: f"{abs(gf[j['lst']] - sf[j['lst']]):.1f} °C cooler land surface",
            "ndvi": lambda: f"more greenery (NDVI {gf[j['ndvi']]:.2f} vs {sf[j['ndvi']]:.2f})",
            "population": lambda: "lower population density",
            "slope": lambda: "flatter terrain",
        }
        why = " and ".join(phrase[f]() for f in top[:2]) or "slightly better conditions overall"
        extra = (geo["total"] - std["total"]) / std["total"] * 100
        return (f"{prefix}GeoCool scores {geo['avg']:.2f} for coolness versus {std['avg']:.2f} on the shortest route, "
                f"for a route {max(extra, 0):.0f}% longer. It is mainly better because of {why}.")

    # ---------- main entry point
    def route(self, slat, slon, elat, elon, speed=None, mileage=None, price=None):
        speed = self._param(speed, C.DEFAULT_SPEED_KMH, 5, 200, "Speed (km/h)")
        mileage = self._param(mileage, C.DEFAULT_MILEAGE_KMPL, 1, 100, "Mileage (km/l)")
        price = self._param(price, C.DEFAULT_FUEL_PRICE, 1, 1000, "Fuel price")
        self._inside(slat, slon, "Start")
        self._inside(elat, elon, "End")
        s, t = self._snap(slat, slon, "Start"), self._snap(elat, elon, "End")
        if s == t:
            raise RouteError("Start and end snap to the same road spot. Pick points further apart.")
        try:
            std = self._describe(nx.shortest_path(self.G, s, t, weight="length"))
            geo = self._describe(nx.shortest_path(self.G, s, t, weight="cost"))
        except nx.NetworkXNoPath:
            raise RouteError("No connected road path between these points.")

        by = {k: 0.0 for k in TIERS}
        for sg in geo["segments"]:
            by[sg["tier"]] += sg["length_m"]
        tot = sum(by.values()) or 1
        ts, tg = self._trip(std["total"], speed, mileage, price), self._trip(geo["total"], speed, mileage, price)
        env = lambda r: {f: (None if np.isnan(r["feat"][k]) else round(float(r["feat"][k]), 3)) for k, f in enumerate(C.FEATURES) if f != "pm"}
        return {
            "standard_route": {"distance_meters": round(std["total"]), "average_suitability": round(std["avg"], 3), "coordinates": std["coords"]},
            "geocool_route": {"distance_meters": round(geo["total"]), "average_suitability": round(geo["avg"], 3), "coordinates": geo["coords"],
                              "segments": geo["segments"], "tier_breakdown": {k + "_pct": round(v / tot * 100, 1) for k, v in by.items()}},
            "trip": {"speed_kmh": speed, "mileage_kmpl": mileage, "fuel_price": price, "standard": ts, "geocool": tg,
                     "extra": {"distance_km": round(tg["distance_km"] - ts["distance_km"], 2), "time_min": round(tg["time_min"] - ts["time_min"], 1),
                               "fuel_l": round(tg["fuel_l"] - ts["fuel_l"], 3), "fuel_cost": round(tg["fuel_cost"] - ts["fuel_cost"], 2),
                               "distance_pct": round((geo["total"] - std["total"]) / std["total"] * 100, 1)}},
            "environment": {"standard": env(std), "geocool": env(geo)},
            "air_quality": self._air_quality(),
            "explanation": self._explain(std, geo),
            "data_source": self.info["data_source"],
            "data_coverage_pct": round(geo["coverage"], 1),
        }
