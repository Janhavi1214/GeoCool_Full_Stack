# GeoCool: Smart Urban Cooling Corridor Planner

React + Leaflet (5173)  ->  Spring Boot (8080)  ->  Python engine (5000)

## Run (3 terminals)
```
# 1. Python engine
cd backend/python_engine
pip install -r requirements.txt
python app.py        # first run downloads Nagpur roads (5-15 min), then caches them in data/nagpur_graph.pkl
                     # check http://localhost:5000/health  ->  roads: "osm", coverage_pct

# 2. Spring Boot (Java 17+, Maven)
cd backend
mvn spring-boot:run

# 3. Frontend
cd frontend
npm install
npm run dev          # http://localhost:5173
```
Frontend only? Set `VITE_USE_MOCK=true` in `frontend/.env`.

## What the model does
Your dataset gives each road (OSM id) a comfort score = 0.35*(1-LST) + 0.25*NDVI + 0.20*(1-PM) + 0.10*(1-population) + 0.10*(1-slope),
all min-max normalized. High score = cooler, greener, flatter, less crowded. A Random Forest learns this score from the 5 features
(`train_model.py`, same settings as your `3_train_model.py`). Because many road pieces share one OSM id, scores are averaged per id.

- **Shortest route:** minimizes length.
- **GeoCool route:** minimizes `length / (score + 0.01)`, exactly as in your `4_route_optimizer.py`.
- **Trip metrics (new):** time = km / speed, fuel = km / mileage, cost = fuel x price. The UI lets you set all three
  (defaults 60 km/h, 15 km/l, 105 per litre, from your `5_explain_route.py`). "Additional" values are GeoCool minus shortest.
- **Environment along the route:** length-weighted average land temperature and NDVI.
- **Live PM2.5** from Open-Meteo is displayed only. In your dataset PM is a constant (65) for every road, so it cannot change any score.
- **Explanation:** compares the average features of both routes. For SHAP, `pip install shap`, run `train_model.py`, then start the engine with
  `GEOCOOL_SHAP=1` (about 30 s per request, so also raise `python.service.timeout-seconds` in application.properties).

## Tiers (comfort score of each road piece)
Cool >= 0.63, Moderate 0.575 to 0.63, Hot / exposed < 0.575 (roughly terciles of your dataset). Change in `python_engine/config.py`.

## API
`POST /api/v1/routes/get-optimal` body `{startLat,startLon,endLat,endLon}` plus optional `speedKmh, mileageKmpl, fuelPricePerL`
`GET  /api/v1/routes/history`

## Notes
- If osmnx is missing or offline, the engine falls back to a demo grid and the UI says so. Install osmnx and delete nothing; the real graph is cached after the first download.
- `NETWORK_TYPE = "all"` (as in your scripts) includes footpaths. For car time and fuel, `"drive"` is more realistic (delete `data/nagpur_graph.pkl` after changing it).
- Study area: 20 km around Zero Mile. `frontend/src/config.js` must match `python_engine/config.py`.
