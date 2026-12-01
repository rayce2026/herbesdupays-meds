// Herbes du Pays & Meds — serveur Cloudflare (Pages, mode avancé)
// Liaisons à configurer dans Cloudflare : base D1 nommée DB, secret ADMIN_PASSWORD.
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const clip = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const TYPES = ["plante", "nom", "medicament", "avis"];

async function isAdmin(req, env) {
  const h = req.headers.get("authorization") || "";
  const given = h.startsWith("Bearer ") ? h.slice(7) : "";
  const want = env.ADMIN_PASSWORD || "";
  if (!want || given.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}


// ---- Photos des plantes : résolues et mises en cache par le serveur (plus fiable que depuis le téléphone) ----
const PSCI = {"P01": "Combretum micranthum", "P02": "Hibiscus sabdariffa", "P03": "Vernonia amygdalina", "P04": "Ocimum gratissimum", "P05": "Momordica charantia", "P06": "Phyllanthus amarus", "P07": "Cymbopogon citratus", "P08": "Adansonia digitata", "P09": "Vitellaria paradoxa", "P10": "Cola nitida", "P11": "Garcinia kola", "P12": "Xylopia aethiopica", "P13": "Tetrapleura tetraptera", "P14": "Annona muricata", "P15": "Psidium guajava", "P16": "Azadirachta indica", "P17": "Nigella sativa", "P18": "Senna alata", "P19": "Senna occidentalis", "P20": "Senna alexandrina", "P21": "Tamarindus indica", "P22": "Euphorbia hirta", "P23": "Ageratum conyzoides", "P24": "Kigelia africana", "P25": "Nauclea latifolia", "P26": "Lippia multiflora", "P27": "Chrysanthellum americanum", "P28": "Carapa procera", "P29": "Zanthoxylum zanthoxyloides", "P30": "Mitracarpus hirtus", "P31": "Bryophyllum pinnatum", "P32": "Anacardium occidentale", "P33": "Mitragyna inermis", "P34": "Picralima nitida", "P35": "Cissampelos owariensis", "P36": "Portulaca oleracea", "P37": "Capsicum frutescens", "P38": "Parkia biglobosa", "P39": "Chromolaena odorata", "P40": "Securidaca longipedunculata", "P41": "Abrus precatorius", "P42": "Jatropha curcas", "P43": "Calotropis procera", "P44": "Ricinus communis", "P45": "Catharanthus roseus", "P46": "Brugmansia suaveolens", "P47": "Ruta graveolens", "P48": "Ephedra spp.", "P49": "Argemone mexicana", "P50": "Ginkgo biloba", "P51": "Hypericum perforatum", "P52": "Panax ginseng", "P53": "Trigonella foenum-graecum", "P54": "Camellia sinensis", "P55": "Centella asiatica", "P56": "Mucuna pruriens", "P57": "Garcinia gummi-gutta", "P58": "Harpagophytum procumbens", "P59": "Crataegus spp.", "P60": "Spondias mombin", "P61": "Artemisia annua", "P62": "Moringa oleifera", "P63": "Zingiber officinale", "P64": "Heliotropium indicum", "P65": "Uvaria chamae", "P66": "Stevia rebaudiana"}; // remplacé à la construction : identifiant → nom scientifique
const UA = { "user-agent": "HerbesDuPaysMeds/1.0 (https://herbesdupaysetmeds.org; contact@herbesdupaysetmeds.org)" };
const stripH = s => (s || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
const tfetch = (u, ms = 8000, o = {}) => { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return fetch(u, { ...o, headers: { ...UA, ...(o.headers || {}) }, signal: c.signal }).finally(() => clearTimeout(t)); };
async function inatMeta(sci) {
  try { const r = await tfetch(`https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(sci)}&per_page=5`); if (!r.ok) return null;
    const j = await r.json(); const tx = (j.results || []).find(x => (x.name || "").toLowerCase() === sci.toLowerCase()) || (j.results || [])[0]; const ph = tx && tx.default_photo;
    if (!ph || !ph.license_code) return null;
    return { src: (ph.medium_url || ph.url || "").replace("/square.", "/medium."), author: (ph.attribution || "iNaturalist").replace(/^\(c\)\s*/i, "© ").slice(0, 90), lic: ph.license_code.toUpperCase(), desc: `https://www.inaturalist.org/taxa/${tx.id}` };
  } catch (_) { return null; }
}
async function wikiMeta(sci) {
  let file = null; const s = sci.trim().replace(/\s+/g, "_");
  for (const w of ["en", "fr"]) {
    try { const r = await tfetch(`https://${w}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(s)}`); if (!r.ok) continue;
      const j = await r.json(); const u = (j.originalimage || j.thumbnail || {}).source || "";
      const m = u.match(/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^\/]+)/);
      if (m) { file = decodeURIComponent(m[1]); break; }
    } catch (_) {}
  }
  if (!file) return null;
  try { const r = await tfetch(`https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=800&titles=${encodeURIComponent("File:" + file)}`);
    const j = await r.json(); const pg = Object.values((j.query || {}).pages || {})[0] || {}; const ii = (pg.imageinfo || [])[0];
    if (ii) { const md = ii.extmetadata || {}; const lic = stripH((md.LicenseShortName || {}).value); if (/fair use|non-free/i.test(lic)) return null;
      return { src: ii.thumburl || ii.url, author: stripH((md.Artist || {}).value).slice(0, 80) || "Wikimedia Commons", lic, desc: ii.descriptionurl || "" }; }
  } catch (_) {}
  return null;
}
async function photoMeta(pid, ctx) {
  const key = new Request("https://cache.herbesdupaysetmeds.org/photo-meta/" + pid);
  const hit = await caches.default.match(key); if (hit) return hit.json();
  const sci = PSCI[pid]; if (!sci) return null;
  const m = (await inatMeta(sci)) || (await wikiMeta(sci));
  const res = new Response(JSON.stringify(m), { headers: { "content-type": "application/json", "cache-control": m ? "public, max-age=2592000" : "public, max-age=3600" } });
  ctx && ctx.waitUntil ? ctx.waitUntil(caches.default.put(key, res.clone())) : await caches.default.put(key, res.clone());
  return m;
}
async function photoImage(pid, ctx) {
  const key = new Request("https://cache.herbesdupaysetmeds.org/photo-img/" + pid);
  const hit = await caches.default.match(key); if (hit) return hit;
  const m = await photoMeta(pid, ctx); if (!m || !m.src) return new Response("", { status: 404, headers: { "cache-control": "public, max-age=3600" } });
  const r = await tfetch(m.src, 12000).catch(() => null);
  if (!r || !r.ok || !/^image\//.test(r.headers.get("content-type") || "")) return new Response("", { status: 502, headers: { "cache-control": "no-store" } });
  const res = new Response(r.body, { headers: { "content-type": r.headers.get("content-type"), "cache-control": "public, max-age=2592000, immutable", "access-control-allow-origin": "*" } });
  ctx && ctx.waitUntil ? ctx.waitUntil(caches.default.put(key, res.clone())) : await caches.default.put(key, res.clone());
  return res;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const CANON = "herbesdupaysetmeds.org";
    if (url.hostname.endsWith(".pages.dev") || url.hostname === "www." + CANON) {
      return Response.redirect("https://" + CANON + url.pathname + url.search, 301);
    }
    const p = url.pathname;
    const mi = p.match(/^\/img\/(P\d{2,3})$/);
    if (mi && req.method === "GET") { try { return await photoImage(mi[1], ctx); } catch (_) { return new Response("", { status: 502 }); } }
    const mm = p.match(/^\/api\/photo\/(P\d{2,3})$/);
    if (mm && req.method === "GET") { try { const m = await photoMeta(mm[1], ctx); return new Response(JSON.stringify(m ? { author: m.author, lic: m.lic, desc: m.desc } : null), { status: m ? 200 : 404, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=86400" } }); } catch (_) { return J({ error: "photo" }, 502); } }
    if (!p.startsWith("/api/")) return env.ASSETS.fetch(req);
    if (!env.DB) return J({ error: "base de données non reliée" }, 503);
    try {
      if (p === "/api/approved" && req.method === "GET") {
        const r = await env.DB.prepare("SELECT pid, lang, name FROM suggestions WHERE type='nom' AND status='ok' ORDER BY id").all();
        return new Response(JSON.stringify({ items: r.results || [] }), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300" } });
      }
      if (p === "/api/suggest" && req.method === "POST") {
        const len = +(req.headers.get("content-length") || 0);
        if (len > 4000) return J({ error: "trop long" }, 413);
        const b = await req.json().catch(() => null);
        if (!b) return J({ error: "format" }, 400);
        const type = TYPES.includes(b.type) ? b.type : "plante";
        const name = clip(b.name, type === "avis" ? 500 : 200);
        if (!name) return J({ error: "nom manquant" }, 400);
        if (type === "nom" && !clip(b.pid, 10)) return J({ error: "plante manquante" }, 400);
        // Avis : privés, jamais renvoyés par /api/approved. sci = note 1 à 5 ; use = aide ressentie ; pid = prénom ou initiales.
        if (type === "avis") { const n = clip(b.sci, 1); b.sci = /^[1-5]$/.test(n) ? n : ""; b.pid = clip(b.pid, 40); b.use = ["oui", "un peu", "non", "pas encore"].includes(b.use) ? b.use : ""; }
        const ip = req.headers.get("cf-connecting-ip") || "";
        const day = new Date().toISOString().slice(0, 10);
        const key = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + day));
        const who = [...new Uint8Array(key)].slice(0, 8).map(x => x.toString(16).padStart(2, "0")).join("");
        const n = await env.DB.prepare("SELECT COUNT(*) AS c FROM suggestions WHERE who=? AND created_at>=?").bind(who, day).first();
        if (n && n.c >= 30) return J({ error: "limite du jour atteinte" }, 429);
        await env.DB.prepare("INSERT INTO suggestions (type, pid, sci, name, lang, pays, use, who, status, created_at) VALUES (?,?,?,?,?,?,?,?,'new',?)")
          .bind(type, clip(b.pid, type === "avis" ? 40 : 10), clip(b.sci, 120), name, clip(b.lang, 60), clip(b.pays, 120), clip(b.use, 300), who, new Date().toISOString()).run();
        return J({ ok: true });
      }
      if (p.startsWith("/api/admin/")) {
        if (!(await isAdmin(req, env))) return J({ error: "mot de passe incorrect" }, 401);
        if (p === "/api/admin/list" && req.method === "GET") {
          const st = ["new", "ok", "non", "vue"].includes(url.searchParams.get("status")) ? url.searchParams.get("status") : "new";
          const r = await env.DB.prepare("SELECT id, type, pid, sci, name, lang, pays, use, status, created_at FROM suggestions WHERE status=? ORDER BY id DESC LIMIT 500").bind(st).all();
          return J({ items: r.results || [] });
        }
        if (p === "/api/admin/set" && req.method === "POST") {
          const b = await req.json().catch(() => ({}));
          const st = ["ok", "non", "vue", "new"].includes(b.status) ? b.status : null;
          if (!st || !Number.isInteger(b.id)) return J({ error: "format" }, 400);
          await env.DB.prepare("UPDATE suggestions SET status=? WHERE id=?").bind(st, b.id).run();
          return J({ ok: true });
        }
      }
      return J({ error: "introuvable" }, 404);
    } catch (e) {
      return J({ error: "erreur serveur" }, 500);
    }
  }
};
