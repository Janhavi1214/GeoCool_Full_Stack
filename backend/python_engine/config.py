"""All tunable settings in one place."""
import math
import os
from pathlib import Path

ROOT = Path(__file__).parent
DATA = ROOT / "data"
MODELS = ROOT / "models"
TRAIN_CSV = DATA / "processed" / "edge_suitability.csv"   # your dataset (from 2_build_real_dataset.py)
SCORES_CSV = DATA / "edge_scores.csv"                     # per-road RF prediction (made by train_model.py)
MODEL_PKL = MODELS / "rf_suitability_model.pkl"
GRAPH_PKL = DATA / "nagpur_graph.pkl"                     # road network cache

# Same area as your 4_route_optimizer.py: 20 km around Zero Mile, all road types
CENTER = (21.1458, 79.0882)
DIST_M = 20000
NETWORK_TYPE = "all"                                      # use "drive" if you only want roads cars can use
_dlat = DIST_M / 110574
_dlon = DIST_M / (111320 * math.cos(math.radians(CENTER[0])))
BBOX = dict(south=CENTER[0] - _dlat, north=CENTER[0] + _dlat, west=CENTER[1] - _dlon, east=CENTER[1] + _dlon)

FEATURES = ["lst", "ndvi", "pm", "population", "slope"]
DEFAULT_SCORE = 0.5            # roads missing from the dataset (same as your script)
COOL_EPS = 0.01                # cool cost = length / (score + 0.01), same as your script

# Score = how cool / comfortable a road is (higher is better). Thresholds are roughly terciles of the dataset.
COOL_MIN, MODERATE_MIN = 0.63, 0.575

# Trip defaults (same assumptions as your 5_explain_route.py); the UI can override them per request
DEFAULT_SPEED_KMH, DEFAULT_MILEAGE_KMPL, DEFAULT_FUEL_PRICE = 60.0, 15.0, 105.0

MAX_SNAP_M = 600
USE_SHAP = os.environ.get("GEOCOOL_SHAP") == "1"
