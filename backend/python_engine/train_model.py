"""Trains your Random Forest (same settings as 3_train_model.py) and writes data/edge_scores.csv.
Run once if you change data/processed/edge_suitability.csv:  python train_model.py   (about 1-2 minutes)"""
import joblib
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import r2_score
from sklearn.model_selection import train_test_split

import config as C

df = pd.read_csv(C.TRAIN_CSV, dtype={"edge_id": str})
X, y = df[C.FEATURES], df["composite_suitability_score"]
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=42)
rf = RandomForestRegressor(n_estimators=100, random_state=42, n_jobs=-1).fit(Xtr, ytr)
print(f"R2 on held-out 20%: {r2_score(yte, rf.predict(Xte)):.4f}")

C.MODELS.mkdir(exist_ok=True)
joblib.dump(rf, C.MODEL_PKL, compress=3)
df["predicted_score"] = rf.predict(X)
# many road pieces share one OSM id, so average per id (the routing engine looks roads up by id)
out = df.groupby("edge_id").agg({**{f: "mean" for f in C.FEATURES}, "predicted_score": "mean"}).reset_index()
out.round(4).to_csv(C.SCORES_CSV, index=False)
print(f"Saved {C.MODEL_PKL.name} and {C.SCORES_CSV.name} ({len(out)} roads)")
