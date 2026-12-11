# GeoCool backend
- `src/` Spring Boot 3 (Java 17): validates requests, logs searches (H2 by default, MySQL optional), forwards to Python.
- `python_engine/` routing engine built on your Random Forest model and dataset.
  - `data/processed/edge_suitability.csv` your dataset, `data/edge_scores.csv` the RF prediction per road (made by `train_model.py`)
  - `model_scripts/` your original scripts (1 to 5), unchanged, for reference and for rebuilding the dataset
