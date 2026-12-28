/**
 * File GPX e TCX. Sono testo XML molto regolare: si leggono con espressioni regolari,
 * così funzionano allo stesso modo nel telefono e nelle prove automatiche.
 */

/** Il contenuto del primo elemento con quel nome, ignorando il prefisso (`gpxtpx:hr`). */
function tag(xml, name) {
  const match = xml.match(
    new RegExp(`<(?:[\\w-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`),
  );
  return match ? match[1].trim() : null;
}

const number = (text) => {
  if (text == null || text === '') return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
};

const blocks = (xml, name) =>
  xml.match(new RegExp(`<(?:[\\w-]+:)?${name}[\\s>][\\s\\S]*?(?:</(?:[\\w-]+:)?${name}>)`, 'g')) ||
  [];

const sportFrom = (text) => {
  if (!text) return 'running';
  if (/run|corsa/i.test(text)) return 'running';
  if (/bik|cycl|cicl/i.test(text)) return 'cycling';
  if (/walk|cammin/i.test(text)) return 'walking';
  return 'other';
};

function relativeTimes(points) {
  const withTime = points.filter((p) => p.time != null);
  if (!withTime.length) throw new Error('Nel file non ci sono gli orari dei punti');
  const start = withTime[0].time;
  return {
    start,
    points: withTime.map(({ time, ...p }) => ({ ...p, t: (time - start) / 1000 })),
  };
}

export function parseGpx(xml) {
  const raw = xml.match(/<(?:[\w-]+:)?trkpt\b[^>]*?(?:\/>|>[\s\S]*?<\/(?:[\w-]+:)?trkpt>)/g);
  if (!raw) throw new Error('Il file GPX non contiene un percorso');
  const points = raw.map((block) => ({
    time: Date.parse(tag(block, 'time')) || null,
    lat: number(block.match(/\blat="([^"]+)"/)?.[1]),
    lon: number(block.match(/\blon="([^"]+)"/)?.[1]),
    alt: number(tag(block, 'ele')),
    hr: number(tag(block, 'hr')),
    d: null,
  }));
  return {
    ...relativeTimes(points),
    sport: sportFrom(tag(tag(xml, 'trk') || '', 'type')),
    laps: [],
    summary: {},
  };
}

export function parseTcx(xml) {
  const trackpoints = blocks(xml, 'Trackpoint');
  if (!trackpoints.length) throw new Error('Il file TCX non contiene un percorso');
  const points = trackpoints.map((block) => ({
    time: Date.parse(tag(block, 'Time')) || null,
    lat: number(tag(block, 'LatitudeDegrees')),
    lon: number(tag(block, 'LongitudeDegrees')),
    alt: number(tag(block, 'AltitudeMeters')),
    d: number(tag(block, 'DistanceMeters')),
    hr: number(tag(tag(block, 'HeartRateBpm') || '', 'Value')),
  }));
  const laps = blocks(xml, 'Lap').map((lap) => {
    // I totali del giro stanno prima del percorso: si guarda solo quella parte.
    const head = lap.split(/<(?:[\w-]+:)?Track>/)[0];
    return {
      m: number(tag(head, 'DistanceMeters')),
      sec: number(tag(head, 'TotalTimeSeconds')),
      hr: number(tag(tag(head, 'AverageHeartRateBpm') || '', 'Value')),
    };
  });
  const total = (key) => {
    const values = laps.map((l) => l[key]).filter((v) => v != null);
    return values.length ? values.reduce((a, b) => a + b, 0) : null;
  };
  return {
    ...relativeTimes(points),
    sport: sportFrom(xml.match(/<(?:[\w-]+:)?Activity\s+Sport="([^"]+)"/)?.[1]),
    laps,
    summary: { m: total('m'), sec: total('sec') },
  };
}
