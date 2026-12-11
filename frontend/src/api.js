import axios from 'axios'
import { mockRoute, mockHistory } from './mock'
import { summarize } from './summary'

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'
const base = import.meta.env.VITE_API_URL || 'http://localhost:8080'
const http = axios.create({ baseURL: base, timeout: 60000 })

function fail(e) {
  if (e.response?.data?.message) return new Error(e.response.data.message)
  if (e.code === 'ERR_NETWORK') return new Error(`Cannot reach the backend at ${base}. Start it, or set VITE_USE_MOCK=true in .env.`)
  return new Error(e.message || 'Something went wrong.')
}

const leg = (t) => ({ km: t.distance_km, min: t.time_min, fuelL: t.fuel_l, cost: t.fuel_cost })

// Turns the engine's response into what the map and panel draw.
function normalize(res) {
  const d = res.data, g = d.geocool_route, s = d.standard_route, t = d.trip
  const geojson = {
    type: 'FeatureCollection',
    features: g.segments.map((x) => ({ type: 'Feature', properties: { tier: x.tier, score: x.score, lengthM: x.length_m }, geometry: { type: 'LineString', coordinates: x.coordinates } })),
  }
  return {
    geocool: { distanceM: g.distance_meters, score: g.average_suitability, geojson, tiers: summarize(geojson) },
    standard: { distanceM: s.distance_meters, score: s.average_suitability, geometry: { type: 'LineString', coordinates: s.coordinates } },
    trip: { speed: t.speed_kmh, mileage: t.mileage_kmpl, price: t.fuel_price, std: leg(t.standard), geo: leg(t.geocool),
      extra: { km: t.extra.distance_km, min: t.extra.time_min, fuelL: t.extra.fuel_l, cost: t.extra.fuel_cost, pct: t.extra.distance_pct } },
    env: d.environment,
    air: d.air_quality,
    explanation: d.explanation,
    dataSource: d.data_source,
    coverage: d.data_coverage_pct,
  }
}

// p: { startLat, startLon, endLat, endLon, speedKmh, mileageKmpl, fuelPricePerL }
export async function getOptimalRoute(p) {
  try {
    const res = USE_MOCK ? await mockRoute(p) : (await http.post('/api/v1/routes/get-optimal', p)).data
    return normalize(res)
  } catch (e) { throw USE_MOCK ? e : fail(e) }
}

export async function getHistory() {
  try { return USE_MOCK ? await mockHistory() : (await http.get('/api/v1/routes/history')).data } catch (e) { throw fail(e) }
}
