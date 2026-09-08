const CACHE_KEY = 'drugInfoCache';
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;

function getCached(key) {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cache = JSON.parse(raw);
    const entry = cache[key];
    if (!entry || Date.now() - entry.ts > CACHE_TTL) return null;
    return entry.data;
  } catch { return null; }
}

function setCache(key, data) {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const cache = raw ? JSON.parse(raw) : {};
    cache[key] = { data, ts: Date.now() };
    const keys = Object.keys(cache);
    if (keys.length > 200) {
      const oldest = keys.sort((a, b) => cache[a].ts - cache[b].ts).slice(0, keys.length - 200);
      oldest.forEach(k => delete cache[k]);
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {}
}

function cleanText(text) {
  if (!text) return '';
  return text.replace(/\s+/g, ' ').trim();
}

function parseList(text) {
  if (!text) return [];
  const cleaned = cleanText(text);
  const parts = cleaned.split(/[;\n\r\t]\s*/).map(s => s.trim()).filter(s => s.length > 2 && s.length < 300);
  return parts.length > 0 ? parts : [cleaned.substring(0, 200)];
}

function extractSection(text, maxLen = 800) {
  if (!text) return '';
  let t = cleanText(text);
  t = t.replace(/^Warnings\s*/i, '');
  if (t.length > maxLen) t = t.substring(0, maxLen) + '...';
  return t;
}

export async function fetchDrugInfo(drugName) {
  if (!drugName || drugName.length < 2) return null;

  const cacheKey = drugName.toLowerCase().trim();
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const queries = [
      `search=openfda.generic_name:${encodeURIComponent(drugName)}`,
      `search=openfda.brand_name:${encodeURIComponent(drugName)}`,
      `search=openfda.substance_name:${encodeURIComponent(drugName)}`,
    ];

    let result = null;
    for (const q of queries) {
      try {
        const res = await fetch(`https://api.fda.gov/drug/label.json?${q}&limit=1`, {
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.results && data.results.length > 0) {
            result = data.results[0];
            break;
          }
        }
      } catch {}
    }

    if (!result) return null;

    const openfda = result.openfda || {};
    const info = {
      name: drugName,
      brandName: (openfda.brand_name || [])[0] || drugName,
      genericName: (openfda.generic_name || [])[0] || drugName,
      manufacturer: (openfda.manufacturer_name || []).join(', ') || '',
      drugClass: (openfda.pharm_class_epc || []).join(', ') || '',
      route: (openfda.route || []).join(', ') || '',
      purpose: extractSection(result.purpose?.[0], 200),
      activeIngredient: extractSection(result.active_ingredient?.[0], 300),
      uses: parseList(result.indications_and_usage?.[0]).slice(0, 10),
      sideEffects: parseList(result.warnings?.[0]).slice(0, 10),
      dosage: extractSection(result.dosage_and_administration?.[0], 500),
      doNotUse: parseList(result.do_not_use?.[0]).slice(0, 5),
      askDoctor: parseList(result.ask_doctor?.[0]).slice(0, 5),
      pregnancy: extractSection(result.pregnancy_or_breast_feeding?.[0], 300),
      storage: extractSection(result.storage_and_handling?.[0], 200),
      fetchedAt: new Date().toISOString(),
    };

    setCache(cacheKey, info);
    return info;
  } catch (err) {
    console.error('Drug API error:', err);
    return null;
  }
}

export function searchLocalDrugs(query, drugDb) {
  if (!query || query.length < 2) return [];
  const q = query.toLowerCase();
  return drugDb.filter(d =>
    d.name.toLowerCase().includes(q) ||
    (d.nameAr && d.nameAr.includes(query))
  ).slice(0, 8);
}
