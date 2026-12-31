/* Diyagram modeli. İki biçim vardır:
   - auto (otomatik yerleşim): iç içe bir ağaç  { mode: "auto", body: [adım...] }
   - free (serbest çizim):     düğüm ve oklar   { mode: "free", nodes: [], edges: [] }
   Çalıştırma her zaman düğüm-ok biçimi üzerinde yapılır. */
(function (root) {
  "use strict";

  const STEP_TYPES = ["process", "input", "output", "sub", "if", "loop"];
  const NODE_TYPES = ["start", "end", "connector", ...STEP_TYPES];
  const NAMES = {
    start: "Başla", end: "Bitir", process: "İşlem", input: "Veri Girişi", output: "Yazdırma-Çıktı",
    sub: "Önceden Tanımlı İşlem", "if": "Karar", loop: "Döngü", connector: "Bağlantı"
  };
  const MAX_NODES = 500, MAX_TEXT = 500, MAX_DEPTH = 20;

  let seq = 0;
  const newId = () => "n" + Date.now().toString(36) + (seq++).toString(36);

  function step(type, text = "", parts) {
    const s = { id: newId(), type, text };
    if (type === "if") { s.yes = (parts && parts.yes) || []; s.no = (parts && parts.no) || []; }
    if (type === "loop") s.body = (parts && parts.body) || [];
    return s;
  }

  /* kısa yazım: örnekler ve dersler için  [["input","a"], ["if","a>0",[...],[...]], ["loop","i<3 i++",[...]]] */
  function fromSpec(spec) {
    return spec.map(([type, text, a, b]) =>
      step(type, text, type === "if" ? { yes: fromSpec(a || []), no: fromSpec(b || []) } : type === "loop" ? { body: fromSpec(a || []) } : null));
  }
  const autoDoc = (body = [], title = "Adsız diyagram") => ({ mode: "auto", title, body });
  const freeDoc = (title = "Adsız diyagram") => ({
    mode: "free", title,
    nodes: [{ id: "start", type: "start", text: "", x: 0, y: 0 }, { id: "end", type: "end", text: "", x: 0, y: 240 }],
    edges: []
  });

  const branches = s => s.type === "if" ? [s.yes, s.no] : s.type === "loop" ? [s.body] : [];

  function walk(body, fn) {
    body.forEach((s, i) => { fn(s, body, i); branches(s).forEach(b => walk(b, fn)); });
  }
  function find(body, id) {
    let found = null;
    walk(body, (s, list, index) => { if (s.id === id) found = { step: s, list, index }; });
    return found;
  }
  function count(body) { let n = 0; walk(body, () => n++); return n; }
  function cloneStep(s) {
    const c = { id: newId(), type: s.type, text: s.text };
    if (s.type === "if") { c.yes = s.yes.map(cloneStep); c.no = s.no.map(cloneStep); }
    if (s.type === "loop") c.body = s.body.map(cloneStep);
    return c;
  }

  /* ağaç → düğüm ve oklar */
  function compile(body) {
    const nodes = [{ id: "start", type: "start", text: "" }], edges = [], end = { id: "end", type: "end", text: "" };
    const link = (from, to, port = "next") => edges.push({ from, to, port });
    function emit(list, after) {
      let next = after;
      for (let i = list.length - 1; i >= 0; i--) {
        const s = list[i];
        nodes.push({ id: s.id, type: s.type, text: s.text });
        if (s.type === "if") {
          link(s.id, emit(s.yes, next), "yes");
          link(s.id, emit(s.no, next), "no");
        } else if (s.type === "loop") {
          link(s.id, emit(s.body, s.id), "yes");
          link(s.id, next, "no");
        } else link(s.id, next);
        next = s.id;
      }
      return next;
    }
    link("start", emit(body, "end"));
    nodes.push(end);
    return { nodes, edges };
  }

  const graphOf = doc => doc.mode === "auto" ? compile(doc.body) : { nodes: doc.nodes, edges: doc.edges };

  /* bağlantı (daire) düğümlerini aradan çıkarır */
  function withoutConnectors(g) {
    const isConn = new Set(g.nodes.filter(n => n.type === "connector").map(n => n.id));
    const nextOf = new Map(g.edges.filter(e => isConn.has(e.from)).map(e => [e.from, e.to]));
    const resolve = id => {
      const seen = new Set();
      while (isConn.has(id)) {
        if (seen.has(id) || !nextOf.has(id)) return null;
        seen.add(id);
        id = nextOf.get(id);
      }
      return id;
    };
    return {
      nodes: g.nodes.filter(n => !isConn.has(n.id)),
      edges: g.edges.filter(e => !isConn.has(e.from)).map(e => ({ ...e, to: resolve(e.to) })).filter(e => e.to)
    };
  }

  const portsOf = type => type === "end" ? [] : type === "if" || type === "loop" ? ["yes", "no"] : ["next"];

  /* çalıştırmadan önce bağlantıların denetimi */
  function check(g) {
    const byId = new Map(g.nodes.map(n => [n.id, n]));
    const out = new Map();
    g.edges.forEach(e => out.set(e.from + "/" + e.port, e.to));
    const start = g.nodes.find(n => n.type === "start");
    if (!start) return { message: "Diyagramda bir Başla şekli olmalı." };
    if (!g.nodes.some(n => n.type === "end")) return { message: "Diyagramda bir Bitir şekli olmalı." };
    const seen = new Set(), stack = [start.id];
    let reachesEnd = false;
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      const n = byId.get(id);
      if (n.type === "end") reachesEnd = true;
      for (const port of portsOf(n.type)) {
        const to = out.get(id + "/" + port);
        if (!to || !byId.has(to)) {
          const where = port === "yes" ? "“Evet” çıkışı" : port === "no" ? "“Hayır” çıkışı" : "çıkışı";
          return { nodeId: id, message: `${NAMES[n.type]} şeklinin ${where} bir yere bağlı değil.` };
        }
        stack.push(to);
      }
      if (!["start", "end", "connector"].includes(n.type) && !n.text.trim())
        return { nodeId: id, message: `${NAMES[n.type]} kutusu boş. İçine ne yapılacağını yaz.` };
    }
    if (!reachesEnd) return { message: "Başla'dan çıkan yol hiçbir zaman Bitir'e ulaşmıyor." };
    return null;
  }

  /* ---------- serbest çizim → ağaç (yalnızca yapısal diyagramlar çevrilebilir) ---------- */

  function postDominators(g) {
    const ids = g.nodes.map(n => n.id);
    const succ = new Map(ids.map(id => [id, []]));
    g.edges.forEach(e => succ.get(e.from).push(e.to));
    const end = g.nodes.find(n => n.type === "end").id;
    const all = new Set(ids);
    const pd = new Map(ids.map(id => [id, id === end ? new Set([end]) : new Set(all)]));
    for (let changed = true; changed;) {
      changed = false;
      for (const id of ids) {
        if (id === end) continue;
        let acc = null;
        for (const s of succ.get(id)) acc = acc === null ? new Set(pd.get(s)) : new Set([...acc].filter(x => pd.get(s).has(x)));
        acc = acc || new Set();
        acc.add(id);
        if (acc.size !== pd.get(id).size) { pd.set(id, acc); changed = true; }
      }
    }
    return pd;
  }

  /* çevrilemiyorsa null döner; sonuç yeniden derlenip aslıyla karşılaştırılır */
  function toTree(doc) {
    const g = withoutConnectors(doc);
    if (g.nodes.filter(n => n.type === "start").length !== 1 || g.nodes.filter(n => n.type === "end").length !== 1) return null;
    if (check({ nodes: g.nodes.map(n => ({ ...n, text: n.text || "x" })), edges: g.edges })) return null;
    const byId = new Map(g.nodes.map(n => [n.id, n]));
    const out = new Map(g.edges.map(e => [e.from + "/" + e.port, e.to]));
    const pd = postDominators(g);
    const used = new Set();
    // en yakın ortak sonraki düğüm: kendisi dışındakiler içinde en büyük pd kümesine sahip olan
    const join = id => [...pd.get(id)].filter(x => x !== id).sort((a, b) => pd.get(b).size - pd.get(a).size)[0];
    class Unstructured extends Error {}
    function parse(id, stop, depth) {
      const list = [];
      while (id !== stop) {
        const n = byId.get(id);
        if (!n || used.has(id) || n.type === "start" || n.type === "end" || depth > MAX_DEPTH) throw new Unstructured();
        used.add(id);
        const s = { id, type: n.type, text: n.text };
        list.push(s);
        if (n.type === "if") {
          const j = join(id);
          if (!j) throw new Unstructured();
          s.yes = parse(out.get(id + "/yes"), j, depth + 1);
          s.no = parse(out.get(id + "/no"), j, depth + 1);
          id = j;
        } else if (n.type === "loop") {
          s.body = parse(out.get(id + "/yes"), id, depth + 1);
          id = out.get(id + "/no");
        } else id = out.get(id + "/next");
      }
      return list;
    }
    let body;
    try { body = parse(out.get(g.nodes.find(n => n.type === "start").id + "/next"), g.nodes.find(n => n.type === "end").id, 0); }
    catch (e) { if (e instanceof Unstructured) return null; throw e; }
    if (count(body) !== g.nodes.length - 2) return null; // erişilemeyen şekil kaybolmasın
    const names = g2 => {
      const alias = id => { const n = g2.nodes.find(x => x.id === id); return n.type === "start" || n.type === "end" ? n.type : id; };
      return g2.edges.map(e => `${alias(e.from)}>${alias(e.to)}:${e.port}`).sort().join("|");
    };
    return names(compile(body)) === names(g) ? body : null;
  }

  /* ---------- dosya biçimi ---------- */

  const serialize = doc => JSON.stringify({ app: "chartie", version: 1, ...doc }, null, 2);

  /* öğrenciden gelen dosyaya güvenilmez: her alan denetlenip yeniden kurulur */
  function deserialize(text) {
    const bad = () => new Error("Bu dosya bir chartie diyagramı değil ya da bozulmuş.");
    let d;
    try { d = JSON.parse(text); } catch (e) { throw bad(); }
    if (!d || d.app !== "chartie" || (d.mode !== "auto" && d.mode !== "free")) throw bad();
    const str = v => { if (typeof v !== "string" || v.length > MAX_TEXT) throw bad(); return v; };
    const title = typeof d.title === "string" ? d.title.slice(0, 80) : "Adsız diyagram";
    let total = 0;
    const ids = new Set();
    const takeId = v => {
      if (typeof v !== "string" || !/^[\w-]{1,40}$/.test(v) || ids.has(v)) throw bad();
      ids.add(v);
      return v;
    };
    if (d.mode === "auto") {
      ids.add("start"); ids.add("end");
      const list = (arr, depth) => {
        if (!Array.isArray(arr) || depth > MAX_DEPTH) throw bad();
        return arr.map(s => {
          if (!s || !STEP_TYPES.includes(s.type) || ++total > MAX_NODES) throw bad();
          const r = { id: takeId(s.id), type: s.type, text: str(s.text) };
          if (s.type === "if") { r.yes = list(s.yes, depth + 1); r.no = list(s.no, depth + 1); }
          if (s.type === "loop") r.body = list(s.body, depth + 1);
          return r;
        });
      };
      return { mode: "auto", title, body: list(d.body, 0) };
    }
    if (!Array.isArray(d.nodes) || !Array.isArray(d.edges) || d.nodes.length > MAX_NODES) throw bad();
    const coord = v => { if (!Number.isFinite(v)) throw bad(); return Math.max(-100000, Math.min(100000, v)); };
    const nodes = d.nodes.map(n => {
      if (!n || !NODE_TYPES.includes(n.type)) throw bad();
      return { id: takeId(n.id), type: n.type, text: str(n.text), x: coord(n.x), y: coord(n.y) };
    });
    if (nodes.filter(n => n.type === "start").length !== 1) throw bad();
    const byId = new Map(nodes.map(n => [n.id, n])), used = new Set();
    const edges = d.edges.map(e => {
      const from = e && byId.get(e.from);
      if (!from || !byId.has(e.to) || !portsOf(from.type).includes(e.port) || used.has(e.from + "/" + e.port)) throw bad();
      used.add(e.from + "/" + e.port);
      return { from: e.from, to: e.to, port: e.port };
    });
    return { mode: "free", title, nodes, edges };
  }

  const api = { STEP_TYPES, NAMES, newId, step, fromSpec, autoDoc, freeDoc, branches, walk, find, count, cloneStep, compile, graphOf, withoutConnectors, portsOf, check, toTree, serialize, deserialize };
  if (typeof module !== "undefined") module.exports = api;
  else (root.Chartie = root.Chartie || {}).model = api;
})(this);
