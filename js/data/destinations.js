// Popular travel spots with their own landmark, plus city search for everywhere else.
import { CITIES } from '../../data/cities.js';
import { CITIES_ZH } from '../../data/cities-zh.js';
import { ZH_CITIES } from '../../data/zh-cities.js';
import { CN_CITIES } from '../../data/cn-cities.js';
import { distanceKm } from '../geo.js';

// [name, 中文, country, lat, lon, landmark]
const SPOTS = [
  ['Paris','巴黎','FR',48.86,2.35,'eiffel'], ['London','伦敦','GB',51.51,-0.13,'bigben'],
  ['Barcelona','巴塞罗那','ES',41.40,2.17,'sagrada'], ['Rome','罗马','IT',41.89,12.49,'colosseum'],
  ['Venice','威尼斯','IT',45.44,12.33,'castle'], ['Amsterdam','阿姆斯特丹','NL',52.37,4.90,'windmill'],
  ['Munich','慕尼黑','DE',48.14,11.58,'castle'], ['Edinburgh','爱丁堡','GB',55.95,-3.19,'castle'],
  ['Prague','布拉格','CZ',50.08,14.44,'castle'], ['Athens','雅典','GR',37.98,23.73,'parthenon'],
  ['Santorini','圣托里尼','GR',36.39,25.46,'santorini'], ['Istanbul','伊斯坦布尔','TR',41.01,28.98,'mosque'],
  ['Moscow','莫斯科','RU',55.75,37.62,'basil'], ['Cairo','开罗','EG',30.04,31.24,'pyramid'],
  ['Marrakesh','马拉喀什','MA',31.63,-8.01,'mosque'], ['Dubai','迪拜','AE',25.20,55.27,'burj'],
  ['Agra','阿格拉','IN',27.18,78.04,'taj'], ['Malé','马累','MV',4.17,73.51,'bungalow'],
  ['Bali','巴厘岛','ID',-8.41,115.19,'pagoda'], ['Bangkok','曼谷','TH',13.76,100.50,'watarun'],
  ['Phuket','普吉岛','TH',7.88,98.39,'beach'], ['Singapore','新加坡','SG',1.29,103.85,'merlion'],
  ['Hong Kong','香港','HK',22.32,114.17,'skyline'], ['Shanghai','上海','CN',31.23,121.47,'pearl'],
  ['Beijing','北京','CN',39.90,116.41,'heaven'], ['Taipei','台北','TW',25.03,121.57,'taipei'],
  ['Tokyo','东京','JP',35.68,139.69,'tokyotower'], ['Kyoto','京都','JP',35.01,135.77,'pagoda'],
  ['Seoul','首尔','KR',37.57,126.98,'cntower'], ['Sydney','悉尼','AU',-33.87,151.21,'opera'],
  ['New York','纽约','US',40.71,-74.01,'liberty'], ['San Francisco','旧金山','US',37.77,-122.42,'goldengate'],
  ['Los Angeles','洛杉矶','US',34.05,-118.24,'beach'], ['Chicago','芝加哥','US',41.88,-87.63,'skyline'],
  ['Honolulu','檀香山','US',21.31,-157.86,'beach'], ['Toronto','多伦多','CA',43.65,-79.38,'cntower'],
  ['Mexico City','墨西哥城','MX',19.43,-99.13,'ruins'], ['Cancun','坎昆','MX',21.16,-86.85,'beach'],
  ['Cusco','库斯科','PE',-13.53,-71.97,'ruins'], ['Rio de Janeiro','里约热内卢','BR',-22.91,-43.17,'christ'],
  ['Easter Island','复活节岛','CL',-27.11,-109.35,'moai'],
];

// Lower-case, strip accents, and fold letters that don't decompose (ø, æ, ß ...) so "Tromso" finds "Tromsø".
export const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ı/g, 'i').replace(/['’]/g, '').trim();
const HAN = /\p{Script=Han}/u;
const spots = SPOTS.map(([name, zh, cc, lat, lon, landmark]) => ({ name, zh, cc, lat, lon, landmark }));
const rowByName = new Map();
for (const row of CITIES) if (!rowByName.has(`${row[1]}|${row[0]}`)) rowByName.set(`${row[1]}|${row[0]}`, row); // the biggest one with that name
const zhByRow = new Map(CITIES.map((row, i) => [row, CITIES_ZH[i]]));
for (const c of ZH_CITIES) zhByRow.set(rowByName.get(`${c.cc}|${c.name}`), c.zh[0]); // checked by hand, so these win
const cnByName = new Map();
for (const c of CN_CITIES) cnByName.set(fold(c.name), [...(cnByName.get(fold(c.name)) || []), c]);
/** For a city in China: the same city with its Chinese name and province. */
const chinese = ([name, cc, lat, lon]) => {
  if (cc !== 'CN') return null;
  const km = c => distanceKm(c, { lat, lon });
  // The world list calls some cities by a district or an old name; then the city around it is meant
  return cnByName.get(fold(name))?.find(c => km(c) < 40) || CN_CITIES.filter(c => km(c) < 20).sort((a, b) => km(a) - km(b))[0] || null;
};
const toCity = row => ({ name: row[0], zh: zhByRow.get(row) || '', cc: row[1], lat: row[2], lon: row[3], landmark: 'town', ...chinese(row) });
const zhCities = ZH_CITIES.map(c => ({ names: c.zh, city: { ...toCity(rowByName.get(`${c.cc}|${c.name}`) || [c.name, c.cc, ...c.at]), zh: c.zh[0] } }));

/**
 * Every saved place needs both names, so that all of them follow the language of the site.
 * Places saved by older versions may have only one; look the other one up in the offline lists.
 */
export function withBothNames(place) {
  if (HAN.test(place.zh) && !HAN.test(place.name)) return place;
  const near = p => p.cc === place.cc && distanceKm(p, place) < 40;
  if (HAN.test(place.name)) { // saved with a Chinese name only
    const zh = place.name, city = [...spots, ...CN_CITIES, ...zhCities.map(c => c.city)].find(c => c.zh === zh && near(c));
    return city ? { ...place, name: city.name, zh, region: city.region || place.region, regionZh: city.regionZh || place.regionZh } : { ...place, zh };
  }
  const remote = place.name.startsWith('Near '), name = fold(remote ? place.name.slice(5) : place.name);
  const city = spots.find(s => fold(s.name) === name && near(s))
    || cnByName.get(name)?.find(near)
    || zhCities.find(c => fold(c.city.name) === name && near(c.city))?.city
    || CITIES.filter(row => row[1] === place.cc && fold(row[0]) === name).map(toCity).find(c => c.zh && (remote || near(c)));
  if (!city) return place;
  return { ...place, zh: remote ? `${city.zh}附近` : city.zh, region: place.region || city.region || '', regionZh: place.regionZh || city.regionZh || '' };
}

export const spotByName = name => spots.find(s => s.name === name);

export function search(query, limit = 8) {
  const q = fold(query);
  if (!q) return spots.slice(0, limit);
  // Chinese names: "苏州市" also finds 苏州, and 尼斯 comes before 威尼斯
  const zq = q.length > 2 ? q.replace(/市$/, '') : q;
  const rank = names => Math.min(...names.map(n => (n === zq ? 0 : n.startsWith(zq) ? 1 : n.includes(zq) ? 2 : 9)));
  const results = [
    ...spots.map(s => ({ city: s, rank: fold(s.name).includes(q) ? 0 : rank([s.zh]) })),
    ...zhCities.map(c => ({ city: c.city, rank: Math.min(rank(c.names), fold(c.city.name).startsWith(q) ? 3 : 9) })),
    ...CN_CITIES.map(c => ({ city: c, rank: fold(c.name) === q ? 0 : rank([c.zh]) })),
  ].filter(r => r.rank < 9).sort((a, b) => a.rank - b.rank).slice(0, limit).map(r => r.city);
  const duplicate = c => results.some(r => r.cc === c.cc && distanceKm(r, c) < 30);
  for (const test of [n => n.startsWith(q), n => n.includes(q)]) {
    for (const row of CITIES) {
      if (results.length >= limit) return results;
      if (!test(fold(row[0])) && !test(zhByRow.get(row))) continue;
      const city = toCity(row);
      if (!duplicate(city)) results.push(city);
    }
  }
  // Smaller places in China that the world list doesn't have
  for (const c of CN_CITIES) if (results.length < limit && fold(c.name).startsWith(q) && !duplicate(c)) results.push({ ...c });
  return results;
}

/**
 * Online place search for everything the offline list doesn't know (small towns, Chinese names).
 * Uses the free Open-Meteo geocoding service. Only the typed text is sent; photos never leave the browser.
 */
const GEO = 'https://geocoding-api.open-meteo.com/v1/';
const ask = async (path, params) => {
  const res = await fetch(`${GEO}${path}?${new URLSearchParams({ format: 'json', ...params })}`);
  if (!res.ok) throw new Error(`geocoding ${res.status}`);
  return res.json();
};
const find = async (name, language) => (await ask('search', { name, count: 10, language })).results || [];
const unique = list => [...new Map(list.map(r => [r.id, r])).values()];
// Cities, towns and islands only: no countries, regions, airports ...
const isTown = r => /^(PPL|ISL)/.test(r.feature_code || '');
/** The service knows many villages that share a city's name. Leave them out, unless there is nothing else with that name. */
const withoutVillages = (list, known) => {
  const big = list.filter(r => r.population > 0);
  return big.length || known ? big : list;
};
const byPeople = (a, b) => (b.population || 0) - (a.population || 0);

/** The service only finds Chinese names in Chinese, and lists some cities only with their ending (大阪市, 箱根町). */
async function findChinese(query) {
  const names = [query, ...(/[市町]$/.test(query) ? [query.slice(0, -1)] : [`${query}市`, `${query}町`])].filter(n => n.length > 1);
  const answers = await Promise.allSettled(names.map(n => find(n, 'zh')));
  if (answers.every(a => a.status === 'rejected')) throw answers[0].reason;
  const zh = withoutVillages(unique(answers.flatMap(a => a.value || [])).filter(isTown), search(query).length > 0).sort(byPeople).slice(0, 8);
  // Look up the English names too, for the English version of the site
  const en = await Promise.all(zh.map(r => ask('get', { id: r.id, language: 'en' }).catch(() => r)));
  return { en, zh };
}

export async function searchOnline(query) {
  const { en, zh } = HAN.test(query) ? await findChinese(query)
    : await Promise.all([find(query, 'en'), find(query, 'zh').catch(() => [])]).then(([en, zh]) => ({ en, zh }));
  const zhById = new Map(zh.map(r => [r.id, r]));
  const shortZh = name => (name.length > 2 && HAN.test(name) ? name.replace(/[市町]$/, '') : name);
  const found = en.filter(r => isTown(r) && (r.country_code !== 'CN' || r.population > 0 || HAN.test(query))).map(r => {
    const place = {
      name: r.name, zh: shortZh(zhById.get(r.id)?.name || ''), cc: r.country_code || '',
      region: r.admin1 || '', regionZh: (zhById.get(r.id)?.admin1 || '').split(' or ')[0],
      lat: +r.latitude.toFixed(2), lon: +r.longitude.toFixed(2), landmark: 'town',
    };
    // Online services may call a known destination by a longer name (for example,
    // "New York City"). Keep that name, but reuse the nearby destination's landmark.
    const known = spots.find(s => s.cc === place.cc && distanceKm(s, place) < 35);
    if (known) place.landmark = known.landmark;
    return place;
  });
  // Paris in Texas is 巴黎 too, even when the service has no Chinese name for it
  const zhByName = new Map([...search(query), ...found].filter(p => p.cc !== 'CN' && HAN.test(p.zh)).reverse().map(p => [fold(p.name), p.zh]));
  return found.map(p => (HAN.test(p.zh) || p.cc === 'CN' ? p : { ...p, zh: zhByName.get(fold(p.name)) || p.zh })).map(withBothNames);
}

/** Which place is this GPS point? Works fully offline. */
export function nearest(lat, lon) {
  const here = { lat, lon };
  const closest = list => list.reduce((best, p) => {
    const d = distanceKm(here, p);
    return d < best.d ? { p, d } : best;
  }, { p: null, d: Infinity });

  const spot = closest(spots);
  if (spot.d < 35) return { ...spot.p };

  // Prefer the biggest city within 25 km (the list is sorted by population)
  const big = CITIES.find(c => Math.abs(c[2] - lat) < 0.3 && distanceKm(here, { lat: c[2], lon: c[3] }) < 25);
  if (big) return toCity(big);

  let best = null, bestD = Infinity;
  for (const row of CITIES) {
    const d = distanceKm(here, { lat: row[2], lon: row[3] });
    if (d < bestD) { best = row; bestD = d; }
  }
  if (bestD < 80) return toCity(best);
  // Somewhere remote: keep the true coordinates and name it after the nearest city
  const { name, zh } = toCity(best);
  return { name: `Near ${name}`, zh: zh && `${zh}附近`, cc: best[1], lat: +lat.toFixed(2), lon: +lon.toFixed(2), landmark: 'town' };
}
