/* Yerleşim sonucunu SVG olarak çizer. */
(function (root) {
  "use strict";

  const C = root.Chartie, NS = "http://www.w3.org/2000/svg";

  function svg(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  const ctx = document.createElement("canvas").getContext("2d");
  const measure = text => { ctx.font = '600 15px "Work Sans", "Segoe UI", sans-serif'; return ctx.measureText(text).width; };

  function shapePath(type, w, h) {
    const x = w / 2, y = h / 2;
    const rect = `M${-x} ${-y}H${x}V${y}H${-x}Z`;
    switch (type) {
      case "start": case "end": case "connector": return `M${-x} 0A${x} ${y} 0 1 0 ${x} 0A${x} ${y} 0 1 0 ${-x} 0Z`;
      case "input": return `M${-x + 16} ${-y}H${x}L${x - 16} ${y}H${-x}Z`;
      case "output": return `M${-x} ${-y}H${x}V${y - 8}C${x / 2} ${y - 20} ${x / 6} ${y - 14} 0 ${y - 8}C${-x / 3} ${y + 4} ${-x * .7} ${y + 2} ${-x} ${y - 6}Z`;
      case "if": return `M0 ${-y}L${x} 0L0 ${y}L${-x} 0Z`;
      case "loop": return `M${-x} 0L${-x + 22} ${-y}H${x - 22}L${x} 0L${x - 22} ${y}H${-x + 22}Z`;
      case "sub": return rect + `M${-x + 11} ${-y}V${y}M${x - 11} ${-y}V${y}`;
      default: return rect;
    }
  }

  function drawNode(n, parent) {
    const g = svg("g", { class: `node t-${n.type}${n.hint ? " empty" : ""}`, transform: `translate(${n.x} ${n.y})`, "data-id": n.id }, parent);
    svg("path", { class: "shadowline", d: shapePath(n.type, n.w, n.h).split("M").slice(0, 2).join("M"), transform: "translate(3 3)" }, g);
    svg("path", { class: "shape", d: shapePath(n.type, n.w, n.h) }, g);
    const lines = n.lines || [], top = -(lines.length * C.layout.LINE) / 2 + C.layout.LINE / 2 - (n.type === "output" ? 4 : 0);
    lines.forEach((line, i) => {
      const t = svg("text", { y: top + i * C.layout.LINE, "text-anchor": "middle", "dominant-baseline": "central" }, g);
      t.textContent = line;
    });
    return g;
  }

  function arrowHead(points, parent, cls) {
    const [x, y] = points[points.length - 1];
    let k = points.length - 2;
    while (k > 0 && Math.abs(points[k][0] - x) < .5 && Math.abs(points[k][1] - y) < .5) k--;
    const a = Math.atan2(y - points[k][1], x - points[k][0]);
    const p = (d, s) => `${x - d * Math.cos(a) - s * Math.sin(a)},${y - d * Math.sin(a) + s * Math.cos(a)}`;
    svg("polygon", { class: cls, points: `${x},${y} ${p(10, 5)} ${p(10, -5)}` }, parent);
  }

  function draw(layout, parent) {
    const wires = svg("g", { class: "wires" }, parent);
    for (const l of layout.lines) {
      const g = svg("g", { class: "edge" }, wires);
      if (l.edge) { g.dataset.from = l.edge.from; g.dataset.port = l.edge.port; }
      const points = l.points.map(p => p.join(",")).join(" ");
      if (l.edge) svg("polyline", { class: "hit", points }, g);
      svg("polyline", { class: "wire", points }, g);
      if (l.arrow) arrowHead(l.points, g, "head");
    }
    for (const d of layout.dots) svg("circle", { class: "joint", cx: d.x, cy: d.y, r: 3.5 }, wires);
    for (const t of layout.labels) {
      const e = svg("text", { class: "branch", x: t.x, y: t.y, "text-anchor": t.anchor }, parent);
      e.textContent = t.text;
    }
    // dalgalı alt kenar, okun başladığı yerden yukarıda kalır: araya kısa bir çizgi
    for (const n of layout.nodes) if (n.type === "output") svg("line", { class: "wire", x1: n.x, y1: n.y + n.h / 2 - 12, x2: n.x, y2: n.y + n.h / 2 }, wires);
    for (const n of layout.nodes) drawNode(n, parent);
  }

  /* dersler ve örnek kartları için tek başına resim */
  function figure(spec, maxScale = 1) {
    const layout = C.layout.auto(C.model.fromSpec(spec), measure);
    const b = layout.bounds;
    const s = svg("svg", { class: "figure chart", viewBox: `${b.x} ${b.y} ${b.w} ${b.h}`, width: b.w * maxScale, height: b.h * maxScale });
    draw(layout, s);
    return s;
  }

  function icon(type, text = "") {
    const z = type === "connector" ? { w: 34, h: 34 } : { w: 74, h: type === "if" ? 46 : type === "output" ? 40 : 34 };
    const s = svg("svg", { class: "figure chart", viewBox: `${-z.w / 2 - 4} ${-z.h / 2 - 4} ${z.w + 10} ${z.h + 10}`, width: z.w + 10, height: z.h + 10, "aria-hidden": "true" });
    drawNode({ id: "", type, x: 0, y: 0, w: z.w, h: z.h, lines: text ? [text] : [] }, s);
    return s;
  }

  C.render = { svg, measure, shapePath, drawNode, draw, figure, icon };
})(this);
