/* Çizim alanı: otomatik yerleşim ve serbest çizim düzenleme. */
(function (root) {
  "use strict";

  const C = root.Chartie, M = C.model, L = C.lang, Y = C.layout, R = C.render;
  const PALETTE = ["input", "process", "output", "if", "loop", "sub"];
  const SHORT = { start: "Başla", end: "Bitir", input: "Veri Girişi", process: "İşlem", output: "Yazdırma", "if": "Karar", loop: "Döngü", sub: "Tanımlı İşlem", connector: "Bağlantı" };
  const PLACEHOLDER = {
    process: ["toplam = a + b", "i++  ya da günlük dille: Hamuru yoğur."],
    input: ["puan", "ya da  \"Puanını giriniz\", puan"],
    output: ["\"Toplam: \", toplam", "Metinler tırnak içinde yazılır."],
    "if": ["puan < 70", "Kullan: = != < > <= >= ve veya değil mod"],
    loop: ["i < 11 i++", "Koşul ve her turda yapılacak artırma"],
    sub: ["Alt işlemin adı", "Açıklama adımı olarak çalışır."]
  };
  const PARSERS = { process: L.parseProcess, input: L.parseInput, output: L.parseOutput, "if": L.parseCondition, loop: L.parseLoop };

  function syntaxError(type, text) {
    if (!text.trim() || !PARSERS[type]) return "";
    try { PARSERS[type](text); return ""; } catch (e) { if (e instanceof L.LangError) return e.message; throw e; }
  }

  /* yazım kurallarına uyan kutunun altındaki ipucu */
  const tip = (type, text) => type === "input" && text.trim() && !L.parseInput(text).items.length
    ? "Çalıştırınca bu değerin hangi değişkene yazılacağı sorulur." : PLACEHOLDER[type][1];

  const el = (tag, attrs = {}, parent) => {
    const e = document.createElement(tag);
    for (const k in attrs) if (k === "text") e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };

  class Editor {
    constructor(host, onChange) {
      this.host = host;
      this.onChange = onChange;
      this.doc = M.autoDoc();
      this.view = { x: 0, y: 30, k: 1 };
      this.selected = null;    // { node } | { edge: "from/port" }
      this.active = null;
      this.errorNode = null;
      this.history = [];
      this.future = [];
      this.clipboard = null;
      this.locked = false;     // program çalışırken; düzenlemeye başlanırsa önce durdurulur
      this.onInterrupt = () => {};
      this.svg = R.svg("svg", { class: "chart canvas", tabindex: "0", "aria-label": "Akış diyagramı çizim alanı" }, host);
      this.world = R.svg("g", {}, this.svg);
      this.overlay = el("div", { class: "overlay" }, host);
      this.svg.addEventListener("pointerdown", e => this.pointerDown(e));
      this.svg.addEventListener("dblclick", e => this.doubleClick(e));
      this.svg.addEventListener("wheel", e => this.wheel(e), { passive: false });
      new ResizeObserver(() => this.applyView()).observe(host);
    }

    unlock() { if (this.locked) this.onInterrupt(); }

    /* ---------- belge ve geçmiş ---------- */

    load(doc) {
      this.closePopups(false);
      this.doc = doc;
      this.history = [];
      this.future = [];
      this.selected = this.active = this.errorNode = null;
      this.render();
      this.fit();
    }
    snapshot() { return M.serialize(this.doc); }
    change(fn) {
      const before = this.snapshot();
      fn();
      if (this.snapshot() === before) return this.render();
      this.history.push(before);
      if (this.history.length > 100) this.history.shift();
      this.future = [];
      this.errorNode = null;
      this.render();
      this.onChange();
    }
    travel(from, to) {
      if (!from.length) return;
      this.unlock();
      this.closePopups(false);
      to.push(this.snapshot());
      this.doc = M.deserialize(from.pop());
      this.selected = this.errorNode = null;
      this.render();
      this.onChange();
    }
    undo() { this.travel(this.history, this.future); }
    redo() { this.travel(this.future, this.history); }
    setTitle(title) { if (title !== this.doc.title) this.change(() => { this.doc.title = title; }); }

    /* ---------- çizim ---------- */

    render() {
      this.layout = this.doc.mode === "auto" ? Y.auto(this.doc.body, R.measure) : Y.free(this.doc, R.measure);
      this.world.textContent = "";
      this.svg.classList.toggle("free", this.doc.mode === "free");
      R.draw(this.layout, this.world);
      for (const slot of this.layout.slots) {
        const g = R.svg("g", { class: "slot", transform: `translate(${slot.x} ${slot.y})` }, this.world);
        g.spot = slot;
        R.svg("circle", { class: "hit", r: 16 }, g);
        R.svg("circle", { class: "dot", r: 9 }, g);
        R.svg("path", { d: "M-4.5 0H4.5M0-4.5V4.5" }, g);
      }
      for (const g of this.world.querySelectorAll(".node")) {
        const n = this.nodeById(g.dataset.id);
        const problem = syntaxError(n.type, n.text);
        if (problem) {
          g.classList.add("bad");
          R.svg("title", {}, g).textContent = problem;
          const badge = R.svg("g", { class: "badge", transform: `translate(${n.w / 2 - 6} ${-n.h / 2 + 2})` }, g);
          R.svg("circle", { r: 9 }, badge);
          R.svg("text", { "text-anchor": "middle", "dominant-baseline": "central" }, badge).textContent = "!";
        }
        if (this.selected && this.selected.node === n.id) g.classList.add("selected");
        if (this.active === n.id) g.classList.add("active");
        if (this.errorNode === n.id) g.classList.add("error");
        if (this.doc.mode === "free") this.drawPorts(g, n);
      }
      if (this.selected && this.selected.edge) {
        const [from, port] = this.selected.edge.split("/");
        const g = [...this.world.querySelectorAll(".edge")].find(x => x.dataset.from === from && x.dataset.port === port);
        if (g) g.classList.add("selected");
      }
      this.applyView();
    }

    drawPorts(g, n) {
      for (const port of M.portsOf(n.type)) {
        const p = Y.portPoint(n, port);
        const c = R.svg("g", { class: `port p-${port}`, transform: `translate(${p.x - n.x} ${p.y - n.y})` }, g);
        c.dataset.port = port;
        R.svg("circle", { class: "hit", r: 13 }, c);
        R.svg("circle", { class: "dot", r: 6 }, c);
        R.svg("title", {}, c).textContent = port === "yes" ? "Evet oku: sürükleyip bir şekle bırak" : port === "no" ? "Hayır oku: sürükleyip bir şekle bırak" : "Oku sürükleyip bir şekle bırak";
      }
    }

    nodeById(id) { return this.layout.nodes.find(n => n.id === id); }
    nodeElement(id) { return [...this.world.querySelectorAll(".node")].find(g => g.dataset.id === id); }
    source(id) { return this.doc.mode === "auto" ? (M.find(this.doc.body, id) || {}).step : this.doc.nodes.find(n => n.id === id); }

    /* ---------- görünüm ---------- */

    applyView() {
      const w = this.host.clientWidth;
      const { x, y, k } = this.view;
      this.world.setAttribute("transform", `translate(${w / 2 + x} ${y}) scale(${k})`);
      this.host.style.backgroundSize = `${20 * k}px ${20 * k}px`;
      this.host.style.backgroundPosition = `${w / 2 + x}px ${y}px`;
      if (this.editing) this.placeEditor();
    }
    screenToWorld(cx, cy) {
      const r = this.svg.getBoundingClientRect(), { x, y, k } = this.view;
      return { x: (cx - r.left - r.width / 2 - x) / k, y: (cy - r.top - y) / k };
    }
    zoom(factor, cx, cy) {
      const r = this.svg.getBoundingClientRect();
      if (cx === undefined) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
      const p = this.screenToWorld(cx, cy);
      const k = Math.max(.25, Math.min(2.5, this.view.k * factor));
      this.view = { k, x: cx - r.left - r.width / 2 - p.x * k, y: cy - r.top - p.y * k };
      this.applyView();
    }
    fit() {
      const b = this.layout.bounds, w = this.host.clientWidth || 800, h = this.host.clientHeight || 600;
      const k = Math.max(.35, Math.min(1.15, (w - 40) / b.w, (h - 80) / b.h));
      this.view = { k, x: -(b.x + b.w / 2) * k, y: 56 - b.y * k };
      this.applyView();
    }
    /* diyagram sağdan soldan taşmıyor mu */
    fits() { return !this.layout || this.layout.bounds.w * this.view.k <= this.host.clientWidth; }
    reveal(id) {
      const n = this.nodeById(id);
      if (!n) return;
      const w = this.host.clientWidth, h = this.host.clientHeight, { x, y, k } = this.view;
      const sx = w / 2 + x + n.x * k, sy = y + n.y * k;
      if (sx < 60 || sx > w - 60) this.view.x = -n.x * k;
      if (sy < 60 || sy > h - 60) this.view.y = h / 2 - n.y * k;
      this.applyView();
    }
    wheel(e) {
      e.preventDefault();
      this.closeMenu();
      if (e.ctrlKey) return this.zoom(Math.exp(-e.deltaY * .0022), e.clientX, e.clientY);
      this.view.x -= e.shiftKey ? e.deltaY : e.deltaX;
      this.view.y -= e.shiftKey ? 0 : e.deltaY;
      this.applyView();
    }

    setActive(id) { this.active = id; this.mark("active", id); if (id) this.reveal(id); }
    setError(id) { this.errorNode = id; this.mark("error", id); if (id) this.reveal(id); }
    mark(cls, id) {
      for (const g of this.world.querySelectorAll(".node")) g.classList.toggle(cls, g.dataset.id === id);
    }
    select(sel) { this.selected = sel; this.render(); }

    /* ---------- fare ve dokunma ---------- */

    pointerDown(e) {
      if (e.button > 1) return;
      this.commitText();
      this.closeMenu();
      this.svg.focus();
      const port = e.target.closest(".port"), slot = e.target.closest(".slot"), node = e.target.closest(".node"), edge = e.target.closest(".edge");
      if (e.button === 0 && (port || slot || node || edge)) {
        this.unlock();
        if (port) return this.dragPort(e, port.closest(".node").dataset.id, port.dataset.port);
        if (slot) return this.openMenu(slot.spot, e.clientX, e.clientY);
        if (node) return this.dragNode(e, node.dataset.id);
        if (edge && edge.dataset.from) return this.select({ edge: edge.dataset.from + "/" + edge.dataset.port });
      }
      if (this.pendingPort && node) return;
      if (this.selected) this.select(null);
      const start = { x: e.clientX - this.view.x, y: e.clientY - this.view.y };
      this.drag(e, ev => { this.view.x = ev.clientX - start.x; this.view.y = ev.clientY - start.y; this.applyView(); });
    }

    drag(e, move, up) {
      const x = e.clientX, y = e.clientY;
      let moved = false;
      const onMove = ev => {
        if (!moved && Math.hypot(ev.clientX - x, ev.clientY - y) < 5) return;
        moved = true;
        move(ev);
      };
      const onUp = ev => {
        removeEventListener("pointermove", onMove);
        removeEventListener("pointerup", onUp);
        removeEventListener("pointercancel", onUp);
        if (up) up(ev, moved);
      };
      addEventListener("pointermove", onMove);
      addEventListener("pointerup", onUp);
      addEventListener("pointercancel", onUp);
    }

    dragNode(e, id) {
      e.preventDefault();
      if (this.pendingPort) { this.connect(this.pendingPort.from, this.pendingPort.port, id); return; }
      const wasSelected = this.selected && this.selected.node === id;
      this.selected = { node: id };
      this.render();
      const click = () => { if (wasSelected) this.editText(id); };
      if (this.doc.mode === "free") {
        const n = this.doc.nodes.find(x => x.id === id), from = this.screenToWorld(e.clientX, e.clientY), at = { x: n.x, y: n.y };
        const before = this.snapshot();
        return this.drag(e, ev => {
          const p = this.screenToWorld(ev.clientX, ev.clientY);
          n.x = Math.round((at.x + p.x - from.x) / 10) * 10;
          n.y = Math.round((at.y + p.y - from.y) / 10) * 10;
          this.render();
        }, (ev, moved) => {
          if (!moved) return click();
          if (this.snapshot() !== before) { this.history.push(before); this.future = []; this.onChange(); }
        });
      }
      if (id === "start" || id === "end") return;
      let ghost = null, target = null;
      this.drag(e, ev => {
        if (!ghost) ghost = this.ghost(this.source(id).type);
        this.moveGhost(ghost, ev);
        target = this.slotAt(ev, id);
      }, (ev, moved) => {
        if (!moved) return click();
        if (ghost) ghost.remove();
        this.highlightSlot(null);
        if (target) this.moveStep(id, target);
      });
    }

    ghost(type) {
      const g = el("div", { class: "ghost" }, document.body);
      g.appendChild(R.icon(type));
      return g;
    }
    moveGhost(g, ev) { g.style.left = ev.clientX + "px"; g.style.top = ev.clientY + "px"; }
    slotAt(ev, moving) {
      let best = null, dist = 40;
      for (const g of this.world.querySelectorAll(".slot")) {
        const r = g.querySelector(".dot").getBoundingClientRect();
        const d = Math.hypot(r.left + r.width / 2 - ev.clientX, r.top + r.height / 2 - ev.clientY);
        if (d < dist) { dist = d; best = g; }
      }
      // bir şekil kendi içine taşınamaz
      if (best && moving) {
        const s = this.source(moving), inside = new Set([moving]);
        M.branches(s).forEach(b => M.walk(b, x => inside.add(x.id)));
        if (inside.has(best.spot.parent)) best = null;
      }
      this.highlightSlot(best);
      return best && best.spot;
    }
    highlightSlot(g) { for (const s of this.world.querySelectorAll(".slot")) s.classList.toggle("over", s === g); }

    listFor(slot) {
      if (!slot.parent) return this.doc.body;
      return M.find(this.doc.body, slot.parent).step[slot.branch];
    }
    moveStep(id, slot) {
      this.change(() => {
        const at = M.find(this.doc.body, id), dest = this.listFor(slot);
        let index = slot.index;
        if (dest === at.list && at.index < index) index--;
        at.list.splice(at.index, 1);
        dest.splice(index, 0, at.step);
      });
    }

    /* palet öğesi sürüklenirken ya da tıklanınca */
    fromPalette(e, type) {
      if (e.button !== 0) return;
      e.preventDefault();
      this.unlock();
      this.commitText();
      this.closeMenu();
      let ghost = null, slot = null;
      this.drag(e, ev => {
        if (!ghost) ghost = this.ghost(type);
        this.moveGhost(ghost, ev);
        if (this.doc.mode === "auto") slot = this.slotAt(ev);
      }, (ev, moved) => {
        if (ghost) ghost.remove();
        this.highlightSlot(null);
        if (!moved) return this.addNear(type);
        if (this.doc.mode === "auto") { if (slot) this.insert(type, slot); return; }
        const r = this.svg.getBoundingClientRect();
        if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
          const p = this.screenToWorld(ev.clientX, ev.clientY);
          this.addFree(type, p.x, p.y);
        }
      });
    }

    addNear(type) {
      if (this.doc.mode === "auto") {
        const at = this.selected && this.selected.node && M.find(this.doc.body, this.selected.node);
        let slot = { parent: null, index: this.doc.body.length };
        if (at) {
          const owner = this.layout.slots.find(s => this.listFor(s) === at.list);
          slot = { parent: owner.parent, branch: owner.branch, index: at.index + 1 };
        }
        return this.insert(type, slot);
      }
      // serbest çizimde: seçili şeklin altına ya da görünen alanın ortasına
      const sel = this.selected && this.selected.node && this.nodeById(this.selected.node);
      const r = this.svg.getBoundingClientRect();
      const p = sel ? { x: sel.x, y: sel.y + 100 } : this.screenToWorld(r.left + r.width / 2, r.top + r.height / 2);
      while (this.doc.nodes.some(n => Math.abs(n.x - p.x) < 40 && Math.abs(n.y - p.y) < 40)) { p.x += 40; p.y += 40; }
      this.addFree(type, p.x, p.y);
    }

    insert(type, slot) {
      if (M.count(this.doc.body) >= 500) return;
      const s = M.step(type);
      this.change(() => this.listFor(slot).splice(slot.index, 0, s));
      this.selected = { node: s.id };
      this.render();
      this.reveal(s.id);
      this.editText(s.id);
    }

    addFree(type, x, y) {
      if (this.doc.nodes.length >= 500) return;
      if ((type === "start" || type === "end") && this.doc.nodes.some(n => n.type === type)) return;
      const n = { id: M.newId(), type, text: "", x: Math.round(x / 10) * 10, y: Math.round(y / 10) * 10 };
      this.change(() => this.doc.nodes.push(n));
      this.selected = { node: n.id };
      this.render();
      if (type !== "connector") this.editText(n.id);
    }

    connect(from, port, to) {
      this.pendingPort = null;
      this.svg.classList.remove("connecting");
      const target = this.doc.nodes.find(n => n.id === to);
      if (!target || target.type === "start") return this.render();
      // bir şekil kendisine yalnızca döngü ise bağlanabilir (boş gövde)
      if (from === to && !(target.type === "loop" && port === "yes")) return this.render();
      this.change(() => {
        this.doc.edges = this.doc.edges.filter(e => !(e.from === from && e.port === port));
        this.doc.edges.push({ from, to, port });
      });
    }

    dragPort(e, from, port) {
      e.preventDefault();
      e.stopPropagation();
      this.pendingPort = null;
      const p = Y.portPoint(this.nodeById(from), port);
      const wire = R.svg("line", { class: "temp", x1: p.x, y1: p.y, x2: p.x, y2: p.y }, this.world);
      this.svg.classList.add("connecting");
      const under = ev => {
        const hit = document.elementFromPoint(ev.clientX, ev.clientY);
        return hit && hit.closest(".node");
      };
      this.drag(e, ev => {
        const q = this.screenToWorld(ev.clientX, ev.clientY);
        wire.setAttribute("x2", q.x);
        wire.setAttribute("y2", q.y);
      }, (ev, moved) => {
        const node = moved && under(ev);
        if (node) return this.connect(from, port, node.dataset.id);
        if (!moved) { this.pendingPort = { from, port }; return; } // tıkla, sonra hedefe tıkla
        wire.remove();
        this.svg.classList.remove("connecting");
      });
    }

    doubleClick(e) {
      this.unlock();
      const node = e.target.closest(".node");
      if (node) this.editText(node.dataset.id);
      // dragNode yeniden çizdiği için hedef kaybolabilir
      else if (this.selected && this.selected.node) this.editText(this.selected.node);
    }

    /* ---------- menü ve metin düzenleme ---------- */

    openMenu(slot, cx, cy) {
      const menu = el("div", { class: "menu", role: "menu" }, document.body);
      for (const type of PALETTE) {
        const b = el("button", { type: "button", role: "menuitem", "data-type": type }, menu);
        b.appendChild(R.icon(type));
        el("span", { text: SHORT[type] }, b);
        b.addEventListener("click", () => { this.closeMenu(); this.insert(type, slot); });
      }
      if (this.clipboard) {
        const b = el("button", { type: "button", role: "menuitem", class: "paste", text: "Yapıştır" }, menu);
        b.addEventListener("click", () => { this.closeMenu(); this.paste(slot); });
      }
      const r = menu.getBoundingClientRect();
      menu.style.left = Math.max(8, Math.min(cx + 12, innerWidth - r.width - 8)) + "px";
      menu.style.top = Math.max(8, Math.min(cy - 20, innerHeight - r.height - 8)) + "px";
      this.menu = menu;
    }
    closeMenu() { if (this.menu) { this.menu.remove(); this.menu = null; } }

    editText(id) {
      this.commitText();
      const s = this.source(id);
      if (!s || ["start", "end", "connector"].includes(s.type)) return;
      const box = el("div", { class: "textedit" }, this.overlay);
      el("div", { class: "kind", text: M.NAMES[s.type] }, box);
      const area = el("textarea", { rows: "2", maxlength: "500", spellcheck: "false", placeholder: PLACEHOLDER[s.type][0], "aria-label": M.NAMES[s.type] + " metni" }, box);
      area.value = s.text;
      const note = el("div", { class: "note" }, box);
      const check = () => {
        const problem = syntaxError(s.type, area.value);
        note.textContent = problem || tip(s.type, area.value);
        note.classList.toggle("problem", !!problem);
        area.rows = Math.min(6, Math.max(2, area.value.split("\n").length));
      };
      area.addEventListener("input", check);
      area.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === "Escape") e.stopPropagation(); // Ctrl+S gibi kısayollar geçsin
        if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); this.commitText(); this.svg.focus(); }
        if (e.key === "Escape") { this.closeText(); this.svg.focus(); }
      });
      area.addEventListener("blur", () => this.commitText());
      this.editing = { id, box, area };
      check();
      this.placeEditor();
      area.focus();
      area.select();
    }
    placeEditor() {
      const n = this.nodeById(this.editing.id);
      if (!n) return this.closeText();
      const { x, y, k } = this.view, w = this.host.clientWidth, box = this.editing.box;
      const left = w / 2 + x + n.x * k - box.offsetWidth / 2, top = y + (n.y - n.h / 2) * k - 24;
      box.style.left = Math.max(6, Math.min(left, w - box.offsetWidth - 6)) + "px";
      box.style.top = Math.max(6, Math.min(top, this.host.clientHeight - box.offsetHeight - 6)) + "px";
    }
    closeText() {
      if (!this.editing) return;
      const { box } = this.editing;
      this.editing = null;
      box.remove();
    }
    commitText() {
      if (!this.editing) return;
      const { id, area } = this.editing, text = area.value.trim();
      this.closeText();
      const s = this.source(id);
      if (s && s.text !== text) this.change(() => { s.text = text; });
    }
    closePopups(commit = true) {
      if (commit) this.commitText(); else this.closeText();
      this.closeMenu();
      this.pendingPort = null;
    }

    /* ---------- silme, kopyalama ---------- */

    remove() {
      if (!this.selected) return;
      this.unlock();
      const { node, edge } = this.selected;
      this.change(() => {
        if (edge) this.doc.edges = this.doc.edges.filter(e => e.from + "/" + e.port !== edge);
        else if (node !== "start" && node !== "end") {
          if (this.doc.mode === "auto") { const at = M.find(this.doc.body, node); at.list.splice(at.index, 1); }
          else {
            this.doc.nodes = this.doc.nodes.filter(n => n.id !== node);
            this.doc.edges = this.doc.edges.filter(e => e.from !== node && e.to !== node);
          }
        } else return;
        this.selected = null;
      });
    }
    copy() {
      const id = this.selected && this.selected.node;
      if (!id || id === "start" || id === "end") return;
      const s = this.source(id);
      this.clipboard = JSON.parse(JSON.stringify(s));
    }
    paste(slot) {
      if (!this.clipboard) return;
      this.unlock();
      if (this.doc.mode === "free") {
        const c = this.clipboard;
        if (c.x === undefined) return;
        const n = { id: M.newId(), type: c.type, text: c.text, x: c.x + 30, y: c.y + 30 };
        this.clipboard = { ...n };
        this.change(() => this.doc.nodes.push(n));
        return this.select({ node: n.id });
      }
      if (this.clipboard.x !== undefined) return;
      if (!slot) {
        const at = this.selected && this.selected.node && M.find(this.doc.body, this.selected.node);
        const owner = at && this.layout.slots.find(x => this.listFor(x) === at.list);
        slot = owner ? { parent: owner.parent, branch: owner.branch, index: at.index + 1 } : { parent: null, index: this.doc.body.length };
      }
      if (M.count(this.doc.body) + M.count([this.clipboard]) > 500) return;
      const s = M.cloneStep(this.clipboard);
      this.change(() => this.listFor(slot).splice(slot.index, 0, s));
      this.select({ node: s.id });
    }
  }

  C.Editor = Editor;
  C.PALETTE = PALETTE;
  C.SHORT = SHORT;
})(this);
