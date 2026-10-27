// Adapted from drone-groundstation's UTMGrid and GeographicGrid; React lifecycle replaced by Leaflet events.

import {UTM_MAX_LATITUDE,UTM_MIN_LATITUDE,isUtmLatitudeSupported,projectToZone,utmToWgs84,wgs84ToUtm} from './utm.mjs';


/**
 * Picks the grid line spacing (in whole kilometers) for a given viewport
 * width.
 *
 * Consulta: `viewportKm`, the current map viewport's width in kilometers.
 *
 * Como opera: target spacing is viewport_km / 5 (aiming for roughly 5
 * grid lines visible at once, regardless of zoom level), then that target
 * is snapped to the nearest power of 2 via
 * `2 ** round(log2(target))` -- this is what makes spacing jump cleanly
 * between 1km/2km/4km/8km/16km rather than landing on awkward values like
 * 3.7km. Floored at 1km (`Math.max(1, spacing)`) since the grid must only
 * ever show whole kilometers, never finer.
 *
 * Retorna: spacing in kilometers (always a power of 2, minimum 1).
 * Usado em: draw(), to compute `spacingM` (spacing converted to meters)
 * used for both the vertical and horizontal grid line loops.
 */
function niceSpacingKm(viewportKm) {
  const target = Math.max(viewportKm / 5, 1)
  const spacing = Math.pow(2, Math.round(Math.log2(target)))
  return Math.max(1, spacing)
}

const SAMPLE_STEPS = 12 // points sampled along each grid line for reprojection accuracy

/**
 * Visual prominence for one grid line, by priority tier -- per direct
 * spec: lines landing on a round 10km UTM boundary (e.g. 640000mE ->
 * "640") are the most important to pick out at a glance, so they're
 * drawn thickest/most opaque; multiples of 4km are next, multiples of
 * 2km after that, everything else (only reachable when the computed
 * spacing itself is 1km, since spacing is always a power of 2 -- see
 * niceSpacingKm()) gets the baseline weight.
 *
 * This governs prominence only, not which lines get drawn -- every
 * line at the current spacing is still drawn (see draw()'s main loops),
 * just styled according to whichever tier its own km value satisfies.
 * A line's tier is independent of the current spacing: at spacing=4km
 * every line already qualifies for at least the "multiple of 4" tier
 * (so the "multiple of 2" check never demotes anything), while at
 * spacing=1km all four tiers can appear side by side in the same view.
 *
 * Returns: {width, opacity} for drawLine()'s stroke-width/opacity
 * attributes. Used in: draw()'s vertical and horizontal line loops.
 */
function priorityStyle(kmValue) {
  if (kmValue % 10 === 0) return { width: 3, opacity: 0.9 }
  if (kmValue % 4 === 0) return { width: 1.5, opacity: 0.75 }
  if (kmValue % 2 === 0) return { width: 1.25, opacity: 0.7 }
  return { width: 1, opacity: 0.65 }
}

/**
 * Renders an adaptive worldwide WGS84 UTM grid overlay on the map, with
 * whole-kilometer edge labels. In Brazil this remains compatible with the
 * former SIRGAS2000 display at the grid's meter-level precision.
 *
 * Consulta: nothing as props -- reads everything it needs from Leaflet's
 * map instance (via useMap()) and re-triggers its own redraw whenever the
 * map moves, zooms, or resizes (via useMapEvents()).
 *
 * Como opera, at a high level: this draws directly into a raw SVG element
 * (via the DOM API -- createElementNS, setAttribute, etc.) rather than
 * using react-leaflet's declarative <Polyline>/<Marker> components. That's
 * a deliberate choice: the grid needs to fully rebuild on every single
 * pan/zoom (dozens of lines and labels, recalculated from scratch each
 * time), and manipulating one persistent SVG element imperatively is
 * simpler and faster here than having React reconcile potentially dozens
 * of line/text component instances every frame.
 *
 * draw() does the real work, in order:
 * 1. Resizes the SVG canvas to match the current map viewport pixel size.
 * 2. Clears any previously-drawn lines/labels (redraw from scratch each
 *    time -- simpler than trying to diff/update existing SVG elements).
 * 3. Determines which UTM zone and hemisphere apply from the viewport's
 *    center, then converts every corner with that SAME pair. A shared zone
 *    prevents discontinuities at zone boundaries; a shared hemisphere does
 *    the same at the equator, where north and south use different false-
 *    northing conventions. Polar portions outside standard UTM coverage
 *    (80°S to 84°N) are clipped, and the grid is hidden if the center itself
 *    is outside that domain.
 * 4. Picks a grid spacing via niceSpacingKm() based on the viewport's
 *    width. In the far half of the map's zoom range, only edge labels are
 *    retained so a regional overview stays readable; internal grid lines
 *    appear from the midpoint through the near half of the range.
 * 5. For each grid line (vertical = constant easting, horizontal =
 *    constant northing) that falls within the visible UTM bounds: samples
 *    SAMPLE_STEPS points along that line in UTM space, converts each
 *    sample point back to lat/lon (via utmToWgs84), then to a screen pixel
 *    (via Leaflet's map.latLngToContainerPoint), and draws a polyline
 *    through those pixels. Multiple sample points are used (not just the
 *    two line endpoints) because a straight UTM line doesn't reproject as
 *    a perfectly straight line once converted to the map's Web Mercator
 *    display -- more samples = a more accurate curve. Each line's stroke
 *    width/opacity comes from priorityStyle() (own docstring above),
 *    a 4-tier visual hierarchy by the line's km value: multiples of 10
 *    thickest, then 4, then 2, everything else baseline.
 * 6. For each grid line, also computes and queues a text label showing
 *    its whole-kilometer coordinate value, positioned where that line
 *    crosses the relevant screen edge (vertical lines labeled top+bottom
 *    with their easting; horizontal lines labeled left+right with their
 *    northing). Labels are collected into a separate `labels` array and
 *    appended to the SVG only after all lines are drawn, so label text
 *    always renders visually on top of the grid lines, never underneath.
 *
 * Retorna: a portal containing one absolutely-positioned <svg> in a custom
 * Leaflet pane above imagery and below markers/tooltips, with pointerEvents
 * disabled so it never blocks map dragging/clicking.
 * Usado em: App.jsx, rendered as a child of <MapContainer> (needs
 * useMap()'s map context) in a dedicated z450 pane so grid lines sit above
 * map imagery but below the breadcrumb, markers, and drawing instructions.
 */

export function drawUtmGrid(map, svg) {

    if (!svg) return
    const size = map.getSize()
    // The custom pane moves with Leaflet's mapPane. Anchor the SVG at the
    // current viewport's layer point, then retain the existing 0..width and
    // 0..height container-point drawing coordinates inside it.
    const viewportOrigin = {x:0,y:0}
    svg.style.left = `${viewportOrigin.x}px`
    svg.style.top = `${viewportOrigin.y}px`
    svg.setAttribute('width', size.x)
    svg.setAttribute('height', size.y)
    while (svg.firstChild) svg.removeChild(svg.firstChild)

    const bounds = map.getBounds()
    const center = map.getCenter()
    if (!isUtmLatitudeSupported(center.lat)) return
    const { zone, hemisphere } = wgs84ToUtm(center.lat, center.lng)
    const north = Math.min(bounds.getNorth(), UTM_MAX_LATITUDE)
    const south = Math.max(bounds.getSouth(), UTM_MIN_LATITUDE)
    if (south > north) return

    const corners = [
      projectToZone(north, bounds.getWest(), zone, hemisphere),
      projectToZone(north, bounds.getEast(), zone, hemisphere),
      projectToZone(south, bounds.getWest(), zone, hemisphere),
      projectToZone(south, bounds.getEast(), zone, hemisphere),
    ]
    const minX = Math.min(...corners.map((c) => c.x))
    const maxX = Math.max(...corners.map((c) => c.x))
    const minY = Math.min(...corners.map((c) => c.y))
    const maxY = Math.max(...corners.map((c) => c.y))

    const viewportKm = (maxX - minX) / 1000
    const spacingM = niceSpacingKm(viewportKm) * 1000
    const nearHalfStartsAt = Math.ceil((map.getMinZoom() + map.getMaxZoom()) / 2)
    const showInternalGrid = map.getZoom() >= nearHalfStartsAt

    const ns = 'http://www.w3.org/2000/svg'
    const labels = []

    // Draws one grid line as an SVG polyline through the given screen
    // points, styled by priorityStyle() per its own km value.
    function drawLine(points, style) {
      const el = document.createElementNS(ns, 'polyline')
      el.setAttribute('points', points.join(' '))
      el.setAttribute('stroke', 'black')
      el.setAttribute('stroke-width', String(style.width))
      el.setAttribute('fill', 'none')
      el.setAttribute('opacity', String(style.opacity))
      svg.appendChild(el)
    }

    // Queues one edge-coordinate label as plain black text -- an earlier
    // version added a white stroke/halo for legibility over varied map
    // backgrounds, but it rendered incorrectly (reported as visibly
    // wrong, not just unnecessary) and was removed per direct request
    // rather than debugged further, since plain text at this size/weight
    // is legible enough on its own against this map style.
    function addLabel(x, y, text) {
      const t = document.createElementNS(ns, 'text')
      t.setAttribute('x', x)
      t.setAttribute('y', y)
      t.setAttribute('font-size', '16')
      t.setAttribute('font-family', 'monospace')
      t.setAttribute('font-weight', 'bold')
      t.setAttribute('fill', 'black')
      t.textContent = text
      labels.push(t)
    }

    // Vertical lines -- constant easting, labeled top/bottom in whole km
    const startX = Math.floor(minX / spacingM) * spacingM
    for (let x = startX; x <= maxX; x += spacingM) {
      if (showInternalGrid) {
        const pts = []
        for (let i = 0; i <= SAMPLE_STEPS; i++) {
          const y = minY + ((maxY - minY) * i) / SAMPLE_STEPS
          const { lat, lon } = utmToWgs84(x, y, zone, hemisphere)
          const p = map.latLngToContainerPoint([lat, lon])
          pts.push(`${p.x},${p.y}`)
        }
        const kmValue = Math.round(x / 1000)
        drawLine(pts, priorityStyle(kmValue))
      }
      const kmValue = Math.round(x / 1000)

      const kmLabel = String(kmValue)
      // Shifted +4 right of the vertical line's own x-position per
      // direct request -- was centered directly on the line, which
      // meant the label text visually overlapped/interlapped with the
      // grid line itself. Horizontal-line labels get the equivalent
      // down-shift below.
      const topLL = utmToWgs84(x, maxY, zone, hemisphere)
      const top = map.latLngToContainerPoint([topLL.lat, topLL.lon])
      addLabel(top.x + 4, 20, kmLabel)
      const bottomLL = utmToWgs84(x, minY, zone, hemisphere)
      const bottom = map.latLngToContainerPoint([bottomLL.lat, bottomLL.lon])
      addLabel(bottom.x + 4, size.y - 10, kmLabel)
    }

    // Horizontal lines -- constant northing, labeled left/right in whole km
    const startY = Math.floor(minY / spacingM) * spacingM
    for (let y = startY; y <= maxY; y += spacingM) {
      if (showInternalGrid) {
        const pts = []
        for (let i = 0; i <= SAMPLE_STEPS; i++) {
          const x = minX + ((maxX - minX) * i) / SAMPLE_STEPS
          const { lat, lon } = utmToWgs84(x, y, zone, hemisphere)
          const p = map.latLngToContainerPoint([lat, lon])
          pts.push(`${p.x},${p.y}`)
        }
        const kmValue = Math.round(y / 1000)
        drawLine(pts, priorityStyle(kmValue))
      }
      const kmValue = Math.round(y / 1000)

      const kmLabel = String(kmValue)
      const leftLL = utmToWgs84(minX, y, zone, hemisphere)
      const left = map.latLngToContainerPoint([leftLL.lat, leftLL.lon])
      addLabel(4, left.y + 20, kmLabel)
      const rightLL = utmToWgs84(maxX, y, zone, hemisphere)
      const right = map.latLngToContainerPoint([rightLL.lat, rightLL.lon])
      addLabel(size.x - 45, right.y + 20, kmLabel)
    }

    labels.forEach((l) => svg.appendChild(l))
  
}


const WEB_MERCATOR_MAX_LATITUDE = 85.05112878
const ONE_MINUTE_DETAIL_ZOOM = 10
const ARC_MINUTES_PER_DEGREE = 60
const FULL_CIRCLE_MINUTES = 360 * ARC_MINUTES_PER_DEGREE
const HALF_CIRCLE_MINUTES = FULL_CIRCLE_MINUTES / 2
const LABEL_SPACING_MINUTES = [
  1,
  5,
  10,
  15,
  30,
  60,
  120,
  300,
  600,
  900,
  1800,
  2700,
  5400,
  10800,
]

const LINE_STYLES = {
  degree: { width: 3, opacity: 0.9 },
  'half-degree': { width: 2, opacity: 0.78 },
  'five-minute': { width: 1.25, opacity: 0.66 },
  'one-minute': { width: 0.75, opacity: 0.46 },
}

/**
 * Chooses a readable border-label interval from the visible angular span.
 * Returns: an integer spacing in arc-minutes.
 * Used in: draw(), independently for longitude and latitude labels.
 */
function chooseLabelSpacingMinutes(spanDegrees, targetLabels = 5) {
  const safeTarget = Math.max(1, targetLabels)
  const targetMinutes = Math.max(1, Math.abs(spanDegrees) * ARC_MINUTES_PER_DEGREE / safeTarget)
  return LABEL_SPACING_MINUTES.find((spacing) => spacing >= targetMinutes)
    ?? LABEL_SPACING_MINUTES.at(-1)
}

/**
 * Finds the first integer-minute coordinate aligned at or inside a bound.
 * Returns: an aligned coordinate in arc-minutes.
 * Used in: draw() before each visible line or label loop.
 */
function firstAlignedMinute(minDegrees, spacingMinutes) {
  return Math.ceil((minDegrees * ARC_MINUTES_PER_DEGREE - 1e-9) / spacingMinutes) * spacingMinutes
}

/**
 * Classifies a line using the confirmed 1 degree, 30', 5', and 1' hierarchy.
 * Returns: a key in LINE_STYLES.
 * Used in: drawLine().
 */
function lineTier(totalMinutes) {
  const minute = Math.abs(Math.round(totalMinutes))
  if (minute % 60 === 0) return 'degree'
  if (minute % 30 === 0) return 'half-degree'
  if (minute % 5 === 0) return 'five-minute'
  return 'one-minute'
}

/**
 * Formats one integer-minute latitude or longitude without seconds.
 * Longitude wraps to 180 W..180 E so repeated Leaflet worlds stay familiar.
 * Returns: a label such as `25°30′S` or `80°00′W`.
 * Used in: draw() for the four map borders.
 */
function formatMinutes(totalMinutes, axis) {
  let normalized = Math.round(totalMinutes)
  if (axis === 'lon') {
    normalized = ((normalized + HALF_CIRCLE_MINUTES) % FULL_CIRCLE_MINUTES + FULL_CIRCLE_MINUTES)
      % FULL_CIRCLE_MINUTES - HALF_CIRCLE_MINUTES
    if (normalized === -HALF_CIRCLE_MINUTES && totalMinutes > 0) normalized = HALF_CIRCLE_MINUTES
  }

  const absolute = Math.abs(normalized)
  const degrees = Math.floor(absolute / ARC_MINUTES_PER_DEGREE)
  const minutes = absolute % ARC_MINUTES_PER_DEGREE
  const hemisphere = axis === 'lat'
    ? (normalized < 0 ? 'S' : 'N')
    : (normalized < 0 ? 'W' : 'E')
  return `${degrees}°${String(minutes).padStart(2, '0')}′${hemisphere}`
}

/**
 * Renders a latitude/longitude grid independently from the UTM projection.
 *
 * Reads: Leaflet's current bounds, zoom range, and viewport size. The parent
 * mounts this component only when geographic mode is selected.
 * How: distant zooms retain adaptive border labels but omit internal lines,
 * matching the UTM overview behavior. In the near half of the zoom range,
 * zoom 9 draws through the 5' tier and zoom 10+ adds every 1' line. Whole
 * degrees are strongest, followed by 30', 5', and 1'. Labels remain adaptive
 * so the border stays readable and use degrees plus whole minutes only.
 * Returns: a portal containing a pointer-transparent SVG in a Leaflet pane.
 * Used in: App.jsx as the alternative to UTMGrid.
 */

export function drawGeographicGrid(map, svg) {

    if (!svg) return

    const size = map.getSize()
    const viewportOrigin = {x:0,y:0}
    svg.style.left = `${viewportOrigin.x}px`
    svg.style.top = `${viewportOrigin.y}px`
    svg.setAttribute('width', size.x)
    svg.setAttribute('height', size.y)
    while (svg.firstChild) svg.removeChild(svg.firstChild)

    const bounds = map.getBounds()
    const west = bounds.getWest()
    const east = bounds.getEast()
    const south = Math.max(bounds.getSouth(), -WEB_MERCATOR_MAX_LATITUDE)
    const north = Math.min(bounds.getNorth(), WEB_MERCATOR_MAX_LATITUDE)
    if (west > east || south > north) return

    const nearHalfStartsAt = Math.ceil((map.getMinZoom() + map.getMaxZoom()) / 2)
    const showInternalGrid = map.getZoom() >= nearHalfStartsAt
    const internalSpacingMinutes = map.getZoom() >= ONE_MINUTE_DETAIL_ZOOM ? 1 : 5
    const longitudeLabelSpacing = chooseLabelSpacingMinutes(east - west)
    const latitudeLabelSpacing = chooseLabelSpacingMinutes(north - south)
    const ns = 'http://www.w3.org/2000/svg'
    const labels = []

    function drawLine(start, end, totalMinutes) {
      const style = LINE_STYLES[lineTier(totalMinutes)]
      const line = document.createElementNS(ns, 'line')
      line.setAttribute('x1', String(start.x))
      line.setAttribute('y1', String(start.y))
      line.setAttribute('x2', String(end.x))
      line.setAttribute('y2', String(end.y))
      line.setAttribute('stroke', 'black')
      line.setAttribute('stroke-width', String(style.width))
      line.setAttribute('opacity', String(style.opacity))
      svg.appendChild(line)
    }

    function addLabel(x, y, text, anchor = 'start') {
      const label = document.createElementNS(ns, 'text')
      label.setAttribute('x', String(x))
      label.setAttribute('y', String(y))
      label.setAttribute('font-size', '16')
      label.setAttribute('font-family', 'monospace')
      label.setAttribute('font-weight', 'bold')
      label.setAttribute('fill', 'black')
      label.setAttribute('text-anchor', anchor)
      label.textContent = text
      labels.push(label)
    }

    if (showInternalGrid) {
      const firstLongitudeMinute = firstAlignedMinute(west, internalSpacingMinutes)
      const eastMinute = east * ARC_MINUTES_PER_DEGREE
      for (let minute = firstLongitudeMinute; minute <= eastMinute + 1e-9; minute += internalSpacingMinutes) {
        const longitude = minute / ARC_MINUTES_PER_DEGREE
        drawLine(
          map.latLngToContainerPoint([north, longitude]),
          map.latLngToContainerPoint([south, longitude]),
          minute,
        )
      }

      const firstLatitudeMinute = firstAlignedMinute(south, internalSpacingMinutes)
      const northMinute = north * ARC_MINUTES_PER_DEGREE
      for (let minute = firstLatitudeMinute; minute <= northMinute + 1e-9; minute += internalSpacingMinutes) {
        const latitude = minute / ARC_MINUTES_PER_DEGREE
        drawLine(
          map.latLngToContainerPoint([latitude, west]),
          map.latLngToContainerPoint([latitude, east]),
          minute,
        )
      }
    }

    const firstLongitudeLabel = firstAlignedMinute(west, longitudeLabelSpacing)
    const eastMinute = east * ARC_MINUTES_PER_DEGREE
    for (let minute = firstLongitudeLabel; minute <= eastMinute + 1e-9; minute += longitudeLabelSpacing) {
      const longitude = minute / ARC_MINUTES_PER_DEGREE
      const top = map.latLngToContainerPoint([north, longitude])
      const bottom = map.latLngToContainerPoint([south, longitude])
      const text = formatMinutes(minute, 'lon')
      addLabel(top.x + 4, 20, text)
      addLabel(bottom.x + 4, size.y - 10, text)
    }

    const firstLatitudeLabel = firstAlignedMinute(south, latitudeLabelSpacing)
    const northMinute = north * ARC_MINUTES_PER_DEGREE
    for (let minute = firstLatitudeLabel; minute <= northMinute + 1e-9; minute += latitudeLabelSpacing) {
      const latitude = minute / ARC_MINUTES_PER_DEGREE
      const left = map.latLngToContainerPoint([latitude, west])
      const right = map.latLngToContainerPoint([latitude, east])
      const text = formatMinutes(minute, 'lat')
      addLabel(4, left.y + 20, text)
      addLabel(size.x - 4, right.y + 20, text, 'end')
    }

    labels.forEach((label) => svg.appendChild(label))
  
}
