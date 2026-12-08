// Baitut Tauhid prayer-time rules, San Pietro in Casale (44.7006 N, 11.4119 E, Europe/Rome).
// Only the Jama'at time is shown. Fajr is calculated; the other prayers are fixed values set by the Imam.
const LAT = 44.7006, LON = 11.4119, TZ = 'Europe/Rome';

// Fixed times set by the Imam. 'from' = first day (YYYY-MM-DD). Update when he changes them.
const FIXED = [
  { from: '2026-11-01', zuhrAsr: '13:30', maghribIsha: '20:15' },
  { from: '2026-11-28', zuhrAsr: '13:30', maghribIsha: '20:00' },
  // DST starts Sun 28 Mar 2027: add a new entry then, with the Imam's new times.
];
const JUMUAH = '13:25'; // one fixed time all year (latest solar noon is 13:20.9)

const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;

// NOAA solar equations. Returns sunrise in minutes after local midnight (Rome), accuracy about +/-1 min.
function sunriseMinutes(y, m, d) {
  const jd = Date.UTC(y, m - 1, d, 12) / 86400000 + 2440587.5;
  const T = (jd - 2451545) / 36525;
  const L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = Math.sin(rad(M)) * (1.914602 - T * (0.004817 + 0.000014 * T))
          + Math.sin(rad(2 * M)) * (0.019993 - 0.000101 * T) + Math.sin(rad(3 * M)) * 0.000289;
  const lam = L0 + C - 0.00569 - 0.00478 * Math.sin(rad(125.04 - 1934.136 * T));
  const eps = 23.439291 - T * 0.0130042 + 0.00256 * Math.cos(rad(125.04 - 1934.136 * T));
  const decl = Math.asin(Math.sin(rad(eps)) * Math.sin(rad(lam)));
  const y2 = Math.tan(rad(eps / 2)) ** 2;
  const eqt = 4 * deg(y2 * Math.sin(2 * rad(L0)) - 2 * e * Math.sin(rad(M))
            + 4 * e * y2 * Math.sin(rad(M)) * Math.cos(2 * rad(L0))
            - 0.5 * y2 * y2 * Math.sin(4 * rad(L0)) - 1.25 * e * e * Math.sin(2 * rad(M)));
  const ha = deg(Math.acos(Math.cos(rad(90.833)) / (Math.cos(rad(LAT)) * Math.cos(decl)) - Math.tan(rad(LAT)) * Math.tan(decl)));
  const utcMin = 720 - 4 * (LON + ha) - eqt;
  return utcMin + romeOffsetMinutes(y, m, d);
}

function romeOffsetMinutes(y, m, d) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, timeZoneName: 'shortOffset' })
    .formatToParts(new Date(Date.UTC(y, m - 1, d, 12))).find(x => x.type === 'timeZoneName').value;
  const mm = /GMT([+-]\d+)/.exec(p); return (mm ? +mm[1] : 0) * 60;
}

const pad = n => String(n).padStart(2, '0');
const fmt = min => `${pad(Math.floor(min / 60))}:${pad(Math.round(min % 60))}`;
const ceil5 = min => Math.ceil(min / 5) * 5;
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

// Fajr start = sunrise - 90 min. Jama'at = start + 5 min, rounded UP to 5 min.
// The value is held for a whole block and uses the LATEST start in the block, so the Jama'at is
// never before the true start. Blocks start on Saturday (after Jumu'ah), never on Monday.
const BLOCK_ANCHOR = Date.UTC(2026, 11, 5); // Saturday 5 Dec 2026
const BLOCK_DAYS = 14;                       // 14 matches the Dec 2026 timetable; use 7 for weekly changes
function fajrJamaat(y, m, d) {
  const day = Date.UTC(y, m - 1, d);
  const k = Math.floor((day - BLOCK_ANCHOR) / 86400000 / BLOCK_DAYS);
  let worst = 0;
  for (let i = 0; i < BLOCK_DAYS; i++) {
    const x = new Date(BLOCK_ANCHOR + (k * BLOCK_DAYS + i) * 86400000);
    worst = Math.max(worst, sunriseMinutes(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()) - 90);
  }
  return fmt(ceil5(worst + 5));
}

// Special days set by the Imam, e.g. { '2026-11-24': { fajr: '06:00' } }
const OVERRIDES = {};
for (const k of ['2026-11-24', '2026-11-25']) OVERRIDES[k] = { fajr: '06:00' };
for (let d = 26; d <= 30; d++) OVERRIDES['2026-11-' + d] = { fajr: '06:15' };
for (let d = 1; d <= 4; d++) OVERRIDES['2026-12-0' + d] = { fajr: '06:15' };

function prayerTimes(y, m, d) {
  const key = iso(y, m, d);
  const fixed = [...FIXED].reverse().find(f => f.from <= key) || FIXED[0];
  const isFriday = new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 5;
  const out = {
    date: key,
    fajr: fajrJamaat(y, m, d),
    zuhr: isFriday ? JUMUAH : fixed.zuhrAsr,
    asr: isFriday ? 'after Jumu\\'ah' : fixed.zuhrAsr,
    maghribIsha: fixed.maghribIsha,
    isJumuah: isFriday,
  };
  return Object.assign(out, OVERRIDES[key]);
}
if (typeof module !== 'undefined') module.exports = { prayerTimes, sunriseMinutes };
