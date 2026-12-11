// Keep in sync with CENTER / DIST_M in backend/python_engine/config.py (20 km around Zero Mile)
export const BBOX = { south: 20.9649, north: 21.3267, west: 78.8956, east: 79.2808 }
export const CENTER = [21.1458, 79.0882]
export const inStudyArea = ([lat, lon]) => lat >= BBOX.south && lat <= BBOX.north && lon >= BBOX.west && lon <= BBOX.east
export const TRIP_DEFAULTS = { speedKmh: 60, mileageKmpl: 15, fuelPricePerL: 105 }
