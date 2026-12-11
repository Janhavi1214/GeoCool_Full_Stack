// Sample data in the same shape the Python engine returns, so the UI works without a backend.
const KEY = 'geocool_mock_history'
const read = () => JSON.parse(localStorage.getItem(KEY) || '[]')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function metres(a, b) {
  const R = 6371000, rad = Math.PI / 180
  const dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
const trip = (m, sp, mi, pr) => { const km = m / 1000; return { distance_km: +km.toFixed(2), time_min: +(km / sp * 60).toFixed(1), fuel_l: +(km / mi).toFixed(3), fuel_cost: +(km / mi * pr).toFixed(2) } }

export async function mockRoute(p) {
  await wait(800)
  const sp = p.speedKmh ?? 60, mi = p.mileageKmpl ?? 15, pr = p.fuelPricePerL ?? 105
  const s = [p.startLat, p.startLon], e = [p.endLat, p.endLon]
  const N = 10, bulge = 0.12, pts = []
  for (let i = 0; i <= N; i++) {
    const t = i / N, k = bulge * Math.sin(Math.PI * t)
    pts.push([s[0] + (e[0] - s[0]) * t - k * (e[1] - s[1]), s[1] + (e[1] - s[1]) * t + k * (e[0] - s[0])])
  }
  const segments = []
  for (let i = 0; i < N; i++) {
    const score = 0.55 + 0.14 * (0.5 + 0.5 * Math.sin(i * 1.7 + s[0] * 500))
    segments.push({ coordinates: [[pts[i][1], pts[i][0]], [pts[i + 1][1], pts[i + 1][0]]], score: +score.toFixed(3),
      tier: score >= 0.63 ? 'cool' : score >= 0.575 ? 'moderate' : 'exposed', length_m: metres(pts[i], pts[i + 1]) })
  }
  const direct = metres(s, e), geoDist = segments.reduce((a, x) => a + x.length_m, 0)
  const ts = trip(direct, sp, mi, pr), tg = trip(geoDist, sp, mi, pr)
  const list = read()
  list.unshift({ id: Date.now(), startLat: p.startLat, startLon: p.startLon, endLat: p.endLat, endLon: p.endLon, createdAt: new Date().toISOString() })
  localStorage.setItem(KEY, JSON.stringify(list.slice(0, 20)))
  return {
    status: 'success',
    data: {
      standard_route: { distance_meters: Math.round(direct), average_suitability: 0.59, coordinates: [[s[1], s[0]], [e[1], e[0]]] },
      geocool_route: { distance_meters: Math.round(geoDist), average_suitability: 0.63, coordinates: segments.flatMap((x) => x.coordinates), segments },
      trip: { speed_kmh: sp, mileage_kmpl: mi, fuel_price: pr, standard: ts, geocool: tg,
        extra: { distance_km: +(tg.distance_km - ts.distance_km).toFixed(2), time_min: +(tg.time_min - ts.time_min).toFixed(1), fuel_l: +(tg.fuel_l - ts.fuel_l).toFixed(3),
          fuel_cost: +(tg.fuel_cost - ts.fuel_cost).toFixed(2), distance_pct: +((geoDist - direct) / direct * 100).toFixed(1) } },
      environment: { standard: { lst: 41.2, ndvi: 0.17, population: 90, slope: 2 }, geocool: { lst: 39.8, ndvi: 0.24, population: 70, slope: 1.8 } },
      air_quality: null,
      explanation: 'Sample data: this route has cooler land surface and more greenery than the shortest route.',
      data_source: 'demo', data_coverage_pct: 100,
    },
  }
}
export const mockHistory = async () => { await wait(200); return read() }
