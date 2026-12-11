import { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, GeoJSON, Rectangle, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { getOptimalRoute, getHistory, USE_MOCK } from './api'
import { BBOX, CENTER, inStudyArea, TRIP_DEFAULTS } from './config'

const TIERS = {
  cool: { label: 'Cool (score 0.63 and above)', color: '#2f9e5b' },
  moderate: { label: 'Moderate (0.575 to 0.63)', color: '#e0a526' },
  exposed: { label: 'Hot / exposed (below 0.575)', color: '#e4572e' },
  unknown: { label: 'No model data', color: '#9aa3a0' },
}
const pin = (text, color) =>
  L.divIcon({ className: '', html: `<span class="pin" style="background:${color}">${text}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] })
const fmt = (p) => (p ? `${p[0].toFixed(5)}, ${p[1].toFixed(5)}` : 'Not set')
const km = (m) => `${(m / 1000).toFixed(2)} km`
const signed = (n, d, unit = '') => `${n < 0 ? '\u2212' : '+'}${Math.abs(n).toFixed(d)}${unit}`
const dur = (min) => (min >= 60 ? `${Math.floor(min / 60)} h ${Math.round(min % 60)} min` : `${min.toFixed(1)} min`)

function Clicks({ onPick }) {
  useMapEvents({ click: (e) => onPick([e.latlng.lat, e.latlng.lng]) })
  return null
}
function Fit({ bounds }) {
  const map = useMap()
  useEffect(() => { if (bounds) map.fitBounds(bounds, { padding: [40, 40] }) }, [bounds, map])
  return null
}

export default function App() {
  const [tab, setTab] = useState('plan')
  const [start, setStart] = useState(null)
  const [end, setEnd] = useState(null)
  const [speed, setSpeed] = useState(TRIP_DEFAULTS.speedKmh)
  const [mileage, setMileage] = useState(TRIP_DEFAULTS.mileageKmpl)
  const [price, setPrice] = useState(TRIP_DEFAULTS.fuelPricePerL)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [runId, setRunId] = useState(0)
  const [showStd, setShowStd] = useState(true)
  const [history, setHistory] = useState([])
  const [histState, setHistState] = useState('idle')

  const bounds = useMemo(() => (result ? L.geoJSON(result.geocool.geojson).getBounds() : null), [result])

  function pick(p) {
    if (loading) return
    if (!inStudyArea(p)) return setError('That point is outside the dashed study area. Click inside it.')
    setError('')
    if (!start) setStart(p)
    else if (!end) setEnd(p)
  }
  function reset() { setStart(null); setEnd(null); setResult(null); setError('') }

  async function run() {
    const sp = Number(speed), mi = Number(mileage), pr = Number(price)
    if (!(sp >= 5 && sp <= 200)) return setError('Speed must be between 5 and 200 km/h.')
    if (!(mi >= 1 && mi <= 100)) return setError('Mileage must be between 1 and 100 km/l.')
    if (!(pr >= 1 && pr <= 1000)) return setError('Fuel price must be between 1 and 1000 per litre.')
    setError(''); setResult(null); setLoading(true)
    try {
      setResult(await getOptimalRoute({ startLat: start[0], startLon: start[1], endLat: end[0], endLon: end[1], speedKmh: sp, mileageKmpl: mi, fuelPricePerL: pr }))
      setRunId((n) => n + 1)
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }

  useEffect(() => {
    if (tab !== 'history') return
    setHistState('loading')
    getHistory().then((h) => { setHistory(h); setHistState('ok') }).catch((e) => { setError(e.message); setHistState('error') })
  }, [tab])

  function reuse(h) {
    setStart([h.startLat, h.startLon]); setEnd([h.endLat, h.endLon]); setResult(null); setError(''); setTab('plan')
  }

  const status = !start ? 'Click the map to place the start point.' : !end ? 'Now click the map to place the end point.' : 'Both points set. Check the trip settings and generate.'
  const g = result?.geocool, s = result?.standard, t = result?.trip
  const meterPos = g ? Math.min(Math.max((g.score - 0.45) / 0.3, 0), 1) * 100 : 0

  return (
    <div className="app">
      <aside className="panel">
        <header>
          <h1>GeoCool route planner</h1>
          <p className="sub">Nagpur{USE_MOCK && <span className="badge">Sample data</span>}</p>
        </header>

        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'plan'} onClick={() => setTab('plan')}>Plan</button>
          <button role="tab" aria-selected={tab === 'history'} onClick={() => setTab('history')}>Recent searches</button>
        </div>

        {error && <div className="error" role="alert">{error}</div>}

        {tab === 'plan' && (
          <div className="body">
            <p className="hint">{status}</p>
            <dl className="points">
              <dt><span className="dot a">A</span> Start</dt><dd>{fmt(start)}</dd>
              <dt><span className="dot b">B</span> End</dt><dd>{fmt(end)}</dd>
            </dl>
            <button className="ghost" onClick={reset} disabled={!start && !end}>Reset points</button>

            <fieldset>
              <legend>Trip settings</legend>
              <div className="fields">
                <label>Speed (km/h)<input type="number" min="5" max="200" value={speed} onChange={(e) => setSpeed(e.target.value)} /></label>
                <label>Mileage (km/l)<input type="number" min="1" max="100" value={mileage} onChange={(e) => setMileage(e.target.value)} /></label>
                <label>Fuel price (per l)<input type="number" min="1" max="1000" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
              </div>
            </fieldset>

            <button className="primary" onClick={run} disabled={!start || !end || loading}>
              {loading ? (<><span className="spin" aria-hidden="true" /> Finding route</>) : 'Generate GeoCool route'}
            </button>

            {result && (
              <section className="result" aria-live="polite">
                <h2>Result</h2>
                {result.dataSource !== 'real' && <p className="note">Demo road grid: these routes do not follow real streets. Install osmnx so the engine can download the Nagpur road network.</p>}
                {result.coverage < 90 && <p className="note">Only {result.coverage.toFixed(0)}% of this route has model scores. The rest uses a neutral 0.5.</p>}

                <h3>Cost of choosing the cooler route</h3>
                <div className="tiles">
                  <div><b>{signed(t.extra.min, 1, ' min')}</b><span>Additional time</span></div>
                  <div><b>{signed(t.extra.fuelL, 2, ' L')}</b><span>Additional fuel</span></div>
                  <div><b>{signed(t.extra.cost, 2)}</b><span>Additional fuel cost</span></div>
                </div>
                <p className="hint" style={{ marginTop: -8, marginBottom: 14 }}>
                  {t.extra.km > 0 ? `${t.extra.km.toFixed(2)} km (${t.extra.pct.toFixed(1)}%) longer` : 'Not longer than the shortest route'}, at {t.speed} km/h, {t.mileage} km/l, {t.price} per litre.
                </p>

                <table className="compare">
                  <thead><tr><th></th><th>GeoCool</th><th>Shortest</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">Distance</th><td><b>{km(g.distanceM)}</b></td><td>{km(s.distanceM)}</td></tr>
                    <tr><th scope="row">Travel time</th><td><b>{dur(t.geo.min)}</b></td><td>{dur(t.std.min)}</td></tr>
                    <tr><th scope="row">Fuel used</th><td><b>{t.geo.fuelL.toFixed(2)} L</b></td><td>{t.std.fuelL.toFixed(2)} L</td></tr>
                    <tr><th scope="row">Fuel cost</th><td><b>{t.geo.cost.toFixed(2)}</b></td><td>{t.std.cost.toFixed(2)}</td></tr>
                    <tr><th scope="row">Coolness score</th><td><b>{g.score.toFixed(3)}</b></td><td>{s.score.toFixed(3)}</td></tr>
                    {result.env?.geocool?.lst != null && result.env?.standard?.lst != null && (
                      <>
                        <tr><th scope="row">Land temp.</th><td><b>{result.env.geocool.lst.toFixed(1)} °C</b></td><td>{result.env.standard.lst.toFixed(1)} °C</td></tr>
                        <tr><th scope="row">Greenery (NDVI)</th><td><b>{result.env.geocool.ndvi.toFixed(2)}</b></td><td>{result.env.standard.ndvi.toFixed(2)}</td></tr>
                      </>
                    )}
                  </tbody>
                </table>

                <div className="meter" title={`Coolness score ${g.score.toFixed(3)}`}>
                  <i style={{ left: `${meterPos}%` }} />
                  <span>Hotter</span><span>Cooler</span>
                </div>

                {g.tiers && (
                  <>
                    <div className="tierbar">
                      {Object.keys(TIERS).map((k) => <i key={k} style={{ width: `${g.tiers[k]}%`, background: TIERS[k].color }} />)}
                    </div>
                    <ul className="legend">
                      {Object.keys(TIERS).filter((k) => g.tiers[k] >= 0.5).map((k) => (
                        <li key={k}><s style={{ background: TIERS[k].color }} />{TIERS[k].label}: {g.tiers[k].toFixed(0)}%</li>
                      ))}
                    </ul>
                  </>
                )}

                <h3>Why this route</h3>
                <p className="explain">{result.explanation}</p>
                {result.air && <p className="aq">Live PM2.5 in Nagpur: {result.air.pm25} µg/m³ ({result.air.source}). Shown for information; it does not change the route score.</p>}
                <label className="check" style={{ flexDirection: 'row', alignItems: 'center', fontWeight: 500 }}>
                  <input type="checkbox" checked={showStd} onChange={(e) => setShowStd(e.target.checked)} /> Show shortest route (dashed)
                </label>
              </section>
            )}
          </div>
        )}

        {tab === 'history' && (
          <div className="body">
            {histState === 'loading' && <p className="hint">Loading searches...</p>}
            {histState === 'ok' && history.length === 0 && <p className="hint">No searches yet. Generate a route and it will appear here.</p>}
            <ul className="list">
              {history.map((h) => (
                <li key={h.id}>
                  <button className="item" onClick={() => reuse(h)}>
                    <b>{new Date(h.createdAt).toLocaleString()}</b>
                    <span>A {h.startLat.toFixed(4)}, {h.startLon.toFixed(4)}</span>
                    <span>B {h.endLat.toFixed(4)}, {h.endLon.toFixed(4)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>

      <main className="map">
        <MapContainer center={CENTER} zoom={11} scrollWheelZoom>
          <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <Rectangle bounds={[[BBOX.south, BBOX.west], [BBOX.north, BBOX.east]]} pathOptions={{ color: '#14302b', weight: 1.5, dashArray: '4 6', fill: false }} interactive={false} />
          <Clicks onPick={pick} />
          <Fit bounds={bounds} />
          {start && <Marker position={start} icon={pin('A', '#2f9e5b')} />}
          {end && <Marker position={end} icon={pin('B', '#14302b')} />}
          {result && showStd && (
            <GeoJSON key={`s${runId}`} data={{ type: 'Feature', geometry: result.standard.geometry }} style={{ color: '#5b6b67', weight: 3, dashArray: '6 8' }} />
          )}
          {result && (
            <GeoJSON key={`g${runId}`} data={result.geocool.geojson} style={(f) => ({ color: TIERS[f.properties?.tier]?.color || '#2f9e5b', weight: 6, opacity: 0.95 })} />
          )}
        </MapContainer>
      </main>
    </div>
  )
}
