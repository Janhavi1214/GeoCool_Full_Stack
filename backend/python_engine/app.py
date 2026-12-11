"""GeoCool routing engine. Run: python app.py  (port 5000). Called by Spring Boot at POST /calculate."""
import logging

from flask import Flask, jsonify, request

from engine import Engine, RouteError

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
app = Flask(__name__)
engine = Engine()          # loaded once at startup, not per request


def error(msg, code):
    return jsonify(status="error", message=msg), code


@app.post("/calculate")
def calculate():
    d = request.get_json(silent=True) or {}
    try:
        pts = [float(d[k]) for k in ("start_lat", "start_lon", "end_lat", "end_lon")]
        opt = {k: (None if d.get(k) is None else float(d[k])) for k in ("speed_kmh", "mileage_kmpl", "fuel_price")}
    except (KeyError, TypeError, ValueError):
        return error("start_lat, start_lon, end_lat and end_lon are required numbers.", 400)
    try:
        return jsonify(status="success", data=engine.route(*pts, speed=opt["speed_kmh"], mileage=opt["mileage_kmpl"], price=opt["fuel_price"]))
    except RouteError as e:
        return error(str(e), 422)


@app.get("/health")
def health():
    return jsonify(engine.info)


if __name__ == "__main__":
    app.run(port=5000)
