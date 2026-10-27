const WGS84_A = 6378137.0          // semi-major axis, meters
const WGS84_ECC_SQ = 0.00669438    // eccentricity squared
const UTM_K0 = 0.9996              // scale factor on the central meridian
const FALSE_EASTING = 500000.0
const FALSE_NORTHING_SOUTH = 10000000.0
export const UTM_MIN_LATITUDE = -80
export const UTM_MAX_LATITUDE = 84

/**
 * Reports whether a latitude is inside standard UTM coverage. UTM ends at
 * 80°S and 84°N; the polar caps use UPS instead.
 *
 * Returns: true for a finite latitude in the UTM domain. Used in: the map
 * grid and telemetry rail to avoid drawing or reporting invalid polar UTM.
 */
export function isUtmLatitudeSupported(lat) {
  return Number.isFinite(lat) && lat >= UTM_MIN_LATITUDE && lat <= UTM_MAX_LATITUDE
}

/**
 * Selects the standard UTM hemisphere designator from latitude. The equator
 * uses the northern convention, whose northing starts at zero there.
 *
 * Returns: 'N' or 'S'. Used by every automatic lat/lon-to-UTM conversion.
 */
export function hemisphereForLat(lat) {
  if (!isUtmLatitudeSupported(lat)) {
    throw new RangeError(`Latitude ${lat} is outside standard UTM coverage (${UTM_MIN_LATITUDE} to ${UTM_MAX_LATITUDE})`)
  }
  return lat < 0 ? 'S' : 'N'
}

function normalizedHemisphere(hemisphere) {
  const value = String(hemisphere).toUpperCase()
  if (value !== 'N' && value !== 'S') throw new RangeError(`Invalid UTM hemisphere: ${hemisphere}`)
  return value
}

function checkedZone(zone) {
  if (!Number.isInteger(zone) || zone < 1 || zone > 60) throw new RangeError(`Invalid UTM zone: ${zone}`)
  return zone
}

function normalizedLongitude(lon) {
  if (!Number.isFinite(lon)) throw new RangeError(`Invalid longitude: ${lon}`)
  const wrapped = ((lon + 180) % 360 + 360) % 360 - 180
  return wrapped === -180 && lon > 0 ? 180 : wrapped
}

function longitudeNearestZone(lon, zone) {
  let value = normalizedLongitude(lon)
  const centralMeridian = (zone - 1) * 6 - 180 + 3
  while (value - centralMeridian > 180) value -= 360
  while (value - centralMeridian < -180) value += 360
  return value
}

/**
 * Which UTM zone a longitude falls into, honoring the standard UTM
 * exceptions (Norway/Svalbard get widened zones) since those are part of
 * the UTM definition itself, not an edge case worth skipping.
 *
 * Returns: integer zone number. Used in: wgs84ToUtm().
 */
function utmZoneForLon(lat, lon) {
  hemisphereForLat(lat)
  const normalizedLon = normalizedLongitude(lon)
  let zone = Math.min(60, Math.max(1, Math.floor((normalizedLon + 180) / 6) + 1))
  if (lat >= 56.0 && lat < 64.0 && normalizedLon >= 3.0 && normalizedLon < 12.0) zone = 32
  if (lat >= 72.0 && lat < 84.0) {
    if (normalizedLon >= 0.0 && normalizedLon < 9.0) zone = 31
    else if (normalizedLon >= 9.0 && normalizedLon < 21.0) zone = 33
    else if (normalizedLon >= 21.0 && normalizedLon < 33.0) zone = 35
    else if (normalizedLon >= 33.0 && normalizedLon < 42.0) zone = 37
  }
  return zone
}

/**
 * Forward Snyder transverse-Mercator projection: lat/lon (in a GIVEN
 * zone, not necessarily the zone the point would auto-detect into) to
 * UTM x/y meters. Split out from wgs84ToUtm() specifically so
 * UTMGrid.jsx can project points that are geographically outside their
 * own natural zone but still need coordinates *within one shared zone*
 * (its viewport corners, at low zoom, routinely span into a neighboring
 * zone -- see that component's docstring) -- auto-detecting each corner's
 * zone independently would put them on inconsistent, non-comparable grids.
 *
 * `hemisphere` is optional for ordinary points, where latitude selects it.
 * The grid passes the viewport center's hemisphere explicitly so a viewport
 * straddling the equator remains one continuous projected surface.
 *
 * Returns: { x, y, hemisphere } in meters/designator. Used in:
 * wgs84ToUtm() and directly by UTMGrid.jsx.
 */
export function projectToZone(lat, lon, zone, hemisphere = hemisphereForLat(lat)) {
  if (!isUtmLatitudeSupported(lat)) {
    throw new RangeError(`Latitude ${lat} is outside standard UTM coverage (${UTM_MIN_LATITUDE} to ${UTM_MAX_LATITUDE})`)
  }
  const selectedZone = checkedZone(zone)
  const selectedHemisphere = normalizedHemisphere(hemisphere)
  const selectedLon = longitudeNearestZone(lon, selectedZone)
  const latRad = (lat * Math.PI) / 180
  const lonRad = (selectedLon * Math.PI) / 180
  const lonOriginRad = (((selectedZone - 1) * 6 - 180 + 3) * Math.PI) / 180
  const eccPrimeSq = WGS84_ECC_SQ / (1 - WGS84_ECC_SQ)

  const sinLat = Math.sin(latRad)
  const cosLat = Math.cos(latRad)
  const tanLat = Math.tan(latRad)

  const N = WGS84_A / Math.sqrt(1 - WGS84_ECC_SQ * sinLat * sinLat)
  const T = tanLat * tanLat
  const C = eccPrimeSq * cosLat * cosLat
  const A = cosLat * (lonRad - lonOriginRad)

  const e2 = WGS84_ECC_SQ
  const M =
    WGS84_A *
    ((1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 ** 3) / 256) * latRad -
      ((3 * e2) / 8 + (3 * e2 * e2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * latRad) +
      ((15 * e2 * e2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * latRad) -
      ((35 * e2 ** 3) / 3072) * Math.sin(6 * latRad))

  const x =
    UTM_K0 * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * eccPrimeSq) * A ** 5) / 120) +
    FALSE_EASTING

  let y =
    UTM_K0 *
    (M +
      N *
        tanLat *
        ((A * A) / 2 +
          ((5 - T + 9 * C + 4 * C * C) * A ** 4) / 24 +
          ((61 - 58 * T + T * T + 600 * C - 330 * eccPrimeSq) * A ** 6) / 720))

  if (selectedHemisphere === 'S') y += FALSE_NORTHING_SOUTH
  return { x, y, hemisphere: selectedHemisphere }
}

/**
 * WGS84 lat/lon -> UTM, auto-detecting the zone from the point itself
 * (via utmZoneForLon()) rather than requiring the caller to know it in
 * advance. Standard-issue Snyder transverse Mercator series, accurate to
 * roughly 1m -- the same formula behind most open-source lat/lon<->UTM
 * converters, nothing project-specific about the math itself.
 *
 * Returns: { x, y, zone, hemisphere } -- x/y in meters, zone as an integer,
 * hemisphere as 'N' or 'S'. Used in:
 * UTMGrid.jsx (to find which zone the current viewport's center falls
 * in, before reprojecting all four corners into that SAME zone via
 * projectToZone) and TelemetryPanel.jsx's UTM row.
 */
export function wgs84ToUtm(lat, lon) {
  const zone = utmZoneForLon(lat, lon)
  const hemisphere = hemisphereForLat(lat)
  const { x, y } = projectToZone(lat, lon, zone, hemisphere)
  return { x, y, zone, hemisphere }
}

/**
 * Inverse of projectToZone()/wgs84ToUtm(): UTM x/y meters in a given
 * zone back to lat/lon. Standard Snyder inverse transverse-Mercator
 * series (the paired inverse to the forward formula above -- same
 * source family, same ~1m accuracy class), using the "footprint
 * latitude" (mu -> phi1) expansion rather than an iterative solver.
 *
 * Reads: `x`, `y` in meters, `zone`, and the mandatory `hemisphere`
 * designator. Northing alone cannot identify a hemisphere because the
 * valid numeric ranges overlap.
 *
 * Returns: { lat, lon } in degrees. Used in: UTMGrid.jsx, to reproject
 * sampled UTM grid-line points back to lat/lon for screen placement via
 * Leaflet's latLngToContainerPoint().
 */
export function utmToWgs84(x, y, zone, hemisphere) {
  const selectedZone = checkedZone(zone)
  const selectedHemisphere = normalizedHemisphere(hemisphere)
  const e2 = WGS84_ECC_SQ
  const eccPrimeSq = e2 / (1 - e2)
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2))

  const easting = x - FALSE_EASTING
  const northing = y - (selectedHemisphere === 'S' ? FALSE_NORTHING_SOUTH : 0)

  const M = northing / UTM_K0
  const mu = M / (WGS84_A * (1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 ** 3) / 256))

  const phi1Rad =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu)

  const sinPhi1 = Math.sin(phi1Rad)
  const cosPhi1 = Math.cos(phi1Rad)
  const tanPhi1 = Math.tan(phi1Rad)

  const N1 = WGS84_A / Math.sqrt(1 - e2 * sinPhi1 * sinPhi1)
  const T1 = tanPhi1 * tanPhi1
  const C1 = eccPrimeSq * cosPhi1 * cosPhi1
  const R1 = (WGS84_A * (1 - e2)) / Math.pow(1 - e2 * sinPhi1 * sinPhi1, 1.5)
  const D = easting / (N1 * UTM_K0)

  const latRad =
    phi1Rad -
    ((N1 * tanPhi1) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * eccPrimeSq) * D ** 4) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * eccPrimeSq - 3 * C1 * C1) * D ** 6) / 720)

  const lonOriginRad = (((selectedZone - 1) * 6 - 180 + 3) * Math.PI) / 180
  const lonRad =
    lonOriginRad +
    (D -
      ((1 + 2 * T1 + C1) * D ** 3) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * eccPrimeSq + 24 * T1 * T1) * D ** 5) / 120) /
      cosPhi1

  return { lat: (latRad * 180) / Math.PI, lon: (lonRad * 180) / Math.PI }
}

/**
 * Convenience wrapper matching TelemetryPanel.jsx's needs: same as
 * wgs84ToUtm() but names x/y as easting/northing for the telemetry rail.
 * The zone and real hemisphere are retained because raw UTM numbers are
 * ambiguous without both designators.
 *
 * Returns: { easting, northing, zone, hemisphere }. Used in:
 * TelemetryPanel.jsx's UTM row.
 */
export function latLonToUtm(lat, lon) {
  const { x, y, zone, hemisphere } = wgs84ToUtm(lat, lon)
  return { easting: x, northing: y, zone, hemisphere }
}
