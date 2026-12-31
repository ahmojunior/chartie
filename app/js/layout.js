/* Şekillerin ölçüsü, otomatik yerleşim ve serbest çizimde ok yolları. DOM kullanmaz. */
(function (root) {
  "use strict";

  const LINE = 18, MAX_TEXT_W = 190, GAP = 44, PAD = 24;
  const approx = s => s.length * 8.2;

  function wrap(text, measure) {
    const lines = [];
    for (const raw of String(text).split("\n")) {
      let line = "";
      for (let word of raw.split(/\s+/).filter(Boolean)) {
        const next = line ? line + " " + word : word;
        if (measure(next) <= MAX_TEXT_W) { line = next; continue; }
        if (line) lines.push(line);
        while (measure(word) > MAX_TEXT_W && word.length > 1) {
          let cut = word.length - 1;
          while (cut > 1 && measure(word.slice(0, cut)) > MAX_TEXT_W) cut--;
          lines.push(word.slice(0, cut));
          word = word.slice(cut);
        }
        line = word;
      }
      lines.push(line);
    }
    return lines.length ? lines : [""];
  }

  const HINTS = { process: "işlem yaz", input: "değişken adı", output: "ne yazılsın?", sub: "alt işlem", "if": "koşul", loop: "i<11 i++" };

  function size(type, text, measure = approx) {
    if (type === "connector") return { w: 28, h: 28, lines: [], hint: false };
    const hint = !["start", "end"].includes(type) && !String(text).trim();
    const lines = wrap(type === "start" ? "Başla" : type === "end" ? "Bitir" : hint ? HINTS[type] : text, measure);
    const tw = Math.ceil(Math.max(...lines.map(measure))), th = lines.length * LINE;
    let w, h;
    switch (type) {
      case "start": case "end": w = Math.max(116, tw + 40); h = 44; break;
      case "input": w = Math.max(144, tw + 52); h = Math.max(46, th + 22); break;
      case "output": w = Math.max(132, tw + 30); h = Math.max(58, th + 34); break;
      case "sub": w = Math.max(148, tw + 48); h = Math.max(46, th + 22); break;
      case "if": h = Math.max(74, th * 2 + 40); w = Math.max(128, Math.ceil(tw / (1 - th / h)) + 18); break;
      case "loop": w = Math.max(144, tw + 64); h = Math.max(50, th + 26); break;
      default: w = Math.max(132, tw + 30); h = Math.max(46, th + 22);
    }
    return { w, h, lines, hint };
  }

  /* ---------- otomatik yerleşim ---------- */

  function auto(body, measure = approx) {
    const out = { nodes: [], lines: [], labels: [], slots: [], dots: [] };
    const node = (id, type, text, s, x, top) => out.nodes.push({ id, type, text, x, y: top + s.h / 2, ...s });
    const line = (points, arrow = false) => out.lines.push({ points, arrow });
    const label = (x, y, text, anchor = "middle") => out.labels.push({ x, y, text, anchor });

    function sequence(list, parent, branch) {
      const items = list.map(block);
      const left = Math.max(30, ...items.map(b => b.left)), right = Math.max(30, ...items.map(b => b.right));
      const h = items.reduce((sum, b) => sum + b.h + GAP, GAP);
      return {
        left, right, h,
        draw(x, top, arrowAtEnd = false) {
          let y = top;
          for (let i = 0; i <= items.length; i++) {
            const last = i === items.length;
            line([[x, y], [x, y + GAP]], !last || arrowAtEnd);
            out.slots.push({ x, y: y + GAP / 2, parent, branch, index: i });
            y += GAP;
            if (!last) { items[i].draw(x, y); y += items[i].h; }
          }
        }
      };
    }

    function block(s) {
      const z = size(s.type, s.text, measure);
      if (s.type === "if") {
        const yes = sequence(s.yes, s.id, "yes"), no = sequence(s.no, s.id, "no");
        const dNo = Math.max(z.w / 2 + 38, no.right + PAD), dYes = Math.max(z.w / 2 + 38, yes.left + PAD);
        const inner = Math.max(yes.h, no.h), lead = z.h / 2 + 6;
        return {
          left: dNo + no.left, right: dYes + yes.right, h: lead + inner,
          draw(x, top) {
            const mid = top + z.h / 2, branchTop = top + lead, merge = branchTop + inner;
            node(s.id, s.type, s.text, z, x, top);
            for (const [b, bx, side, name] of [[no, x - dNo, -1, "Hayır"], [yes, x + dYes, 1, "Evet"]]) {
              line([[x + side * z.w / 2, mid], [bx, mid], [bx, branchTop]]);
              label(x + side * (z.w / 2 + 6), mid - 6, name, side < 0 ? "end" : "start");
              b.draw(bx, branchTop);
              line([[bx, branchTop + b.h], [bx, merge], [x, merge]]);
            }
            out.dots.push({ x, y: merge });
          }
        };
      }
      if (s.type === "loop") {
        const inner = sequence(s.body, s.id, "body");
        const dl = Math.max(inner.left, z.w / 2) + PAD, dr = Math.max(inner.right, z.w / 2) + PAD + 8;
        return {
          left: dl, right: dr, h: z.h + inner.h + 34,
          draw(x, top) {
            const mid = top + z.h / 2, bodyTop = top + z.h, back = bodyTop + inner.h + 10, exit = back + 24;
            node(s.id, s.type, s.text, z, x, top);
            inner.draw(x, bodyTop);
            label(x + 14, bodyTop + 13, "Evet", "start");
            line([[x, bodyTop + inner.h], [x, back], [x - dl, back], [x - dl, mid], [x - z.w / 2, mid]], true);
            line([[x + z.w / 2, mid], [x + dr, mid], [x + dr, exit], [x, exit]]);
            label(x + z.w / 2 + 6, mid - 6, "Hayır", "start");
          }
        };
      }
      return { left: z.w / 2, right: z.w / 2, h: z.h, draw: (x, top) => node(s.id, s.type, s.text, z, x, top) };
    }

    const start = size("start", "", measure), end = size("end", "", measure);
    const seq = sequence(body, null, "root");
    node("start", "start", "", start, 0, 0);
    seq.draw(0, start.h, true);
    node("end", "end", "", end, 0, start.h + seq.h);
    out.bounds = {
      x: -Math.max(seq.left, start.w / 2) - PAD, y: -PAD,
      w: Math.max(seq.left, start.w / 2) + Math.max(seq.right, start.w / 2) + PAD * 2,
      h: start.h + seq.h + end.h + PAD * 2
    };
    return out;
  }

  /* ---------- serbest çizim ---------- */

  function portPoint(n, port) {
    if (n.type === "if") {
      if (port === "yes") return { x: n.x + n.w / 2, y: n.y, dir: 1 };
      return { x: n.x - n.w / 2, y: n.y, dir: -1 };
    }
    if (n.type === "loop" && port === "no") return { x: n.x + n.w / 2, y: n.y, dir: 1 };
    return { x: n.x, y: n.y + n.h / 2, dir: 0 };
  }

  function route(from, to, port, all) {
    const s = portPoint(from, port), top = to.y - to.h / 2, start = [s.x, s.y];
    // döngüye geri dönüş: kitaptaki gibi soldan girer
    if (to.type === "loop" && from.y > to.y) {
      const low = from.y + from.h / 2 + 16; // dönüş çizgisinin indiği en alt yer
      const between = all.filter(n => n.y - n.h / 2 <= low && n.y + n.h / 2 >= to.y);
      const lane = Math.min(...between.map(n => n.x - n.w / 2)) - 24;
      let turn = s.y;
      if (!s.dir) { // dönüş çizgisi başka bir şeklin arkasından geçmesin
        turn = s.y + 16;
        for (const n of between)
          if (n.id !== from.id && n.x - n.w / 2 < s.x && n.y - n.h / 2 <= turn && n.y + n.h / 2 >= s.y) turn = n.y + n.h / 2 + 12;
      }
      const lead = s.dir ? [] : [[s.x, turn]];
      return [start, ...lead, [lane, turn], [lane, to.y], [to.x - to.w / 2, to.y]];
    }
    const t = [to.x, top];
    if (s.dir === 0) {
      if (top >= s.y + 16) {
        if (Math.abs(s.x - to.x) < 2) return [start, t];
        const mid = top - Math.min(22, (top - s.y) / 2);
        return [start, [s.x, mid], [to.x, mid], t];
      }
      const lane = Math.min(from.x - from.w / 2, to.x - to.w / 2) - 28;
      return [start, [s.x, s.y + 16], [lane, s.y + 16], [lane, top - 20], [to.x, top - 20], t];
    }
    if (top > s.y + 8 && (to.x - s.x) * s.dir >= 0) return [start, [to.x, s.y], t];
    const lo = Math.min(s.y, top), hi = Math.max(s.y, top);
    const edges = all.filter(n => n.y >= lo - 1 && n.y <= hi + 1).map(n => n.x + s.dir * n.w / 2);
    const lane = (s.dir > 0 ? Math.max(s.x, ...edges) : Math.min(s.x, ...edges)) + s.dir * 24;
    return [start, [lane, s.y], [lane, top - 20], [to.x, top - 20], t];
  }

  function free(doc, measure = approx) {
    const nodes = doc.nodes.map(n => ({ ...n, ...size(n.type, n.text, measure) }));
    const byId = new Map(nodes.map(n => [n.id, n]));
    const out = { nodes, lines: [], labels: [], slots: [], dots: [] };
    for (const e of doc.edges) {
      const a = byId.get(e.from), b = byId.get(e.to);
      if (!a || !b) continue;
      const points = route(a, b, e.port, nodes);
      out.lines.push({ points, arrow: true, edge: e });
      if (e.port !== "next") {
        const s = portPoint(a, e.port), name = e.port === "yes" ? "Evet" : "Hayır";
        if (s.dir) out.labels.push({ x: s.x + s.dir * 6, y: s.y - 6, text: name, anchor: s.dir > 0 ? "start" : "end" });
        else out.labels.push({ x: s.x + 8, y: s.y + 14, text: name, anchor: "start" });
      }
    }
    const xs = nodes.flatMap(n => [n.x - n.w / 2, n.x + n.w / 2]).concat(out.lines.flatMap(l => l.points.map(p => p[0])));
    const ys = nodes.flatMap(n => [n.y - n.h / 2, n.y + n.h / 2]).concat(out.lines.flatMap(l => l.points.map(p => p[1])));
    out.bounds = { x: Math.min(...xs) - PAD, y: Math.min(...ys) - PAD, w: Math.max(...xs) - Math.min(...xs) + PAD * 2, h: Math.max(...ys) - Math.min(...ys) + PAD * 2 };
    return out;
  }

  const api = { wrap, size, auto, free, route, portPoint, LINE };
  if (typeof module !== "undefined") module.exports = api;
  else (root.Chartie = root.Chartie || {}).layout = api;
})(this);
