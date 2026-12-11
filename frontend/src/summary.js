// Share of the route (by length) in each tier, from the segment features.
export function summarize(fc) {
  const segs = fc?.type === 'FeatureCollection' ? fc.features : []
  const by = { cool: 0, moderate: 0, exposed: 0, unknown: 0 }
  segs.forEach((f) => { const t = f.properties?.tier; if (t in by) by[t] += f.properties.lengthM || 1 })
  const sum = Object.values(by).reduce((a, b) => a + b, 0)
  if (!sum) return null
  return Object.fromEntries(Object.entries(by).map(([k, v]) => [k, (v / sum) * 100]))
}
