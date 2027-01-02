/* İzleme tablosunun görünümü. Uzun döngülerde binlerce satır olur, bu yüzden yalnızca ekranda görünenler çizilir. */
(function (root) {
  "use strict";

  const C = root.Chartie;
  const ROW = 28, HEAD = 30;  // satır ve başlık yüksekliği, style.css ile aynı
  const SPARE = 6;            // kaydırırken boşluk görünmesin diye fazladan çizilen satırlar
  const LONGEST = 40, LONGEST_VALUE = 24; // sütun genişliği sınırı (harf); kalanı … ile kısalır

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };

  class TraceTable {
    /* panel: #trace; onPick: bir satır seçilince sırasıyla çağrılır */
    constructor(panel, onPick) {
      this.panel = panel;
      this.onPick = onPick;
      this.host = panel.querySelector(".rows");
      this.empty = panel.querySelector(".none");
      this.count = panel.querySelector(".count");
      this.trace = null;
      this.at = -1;        // işaretli satır
      this.follow = true;  // en alttayken yeni satırlarla birlikte aşağı kayar
      this.table = el("table");
      this.table.setAttribute("role", "grid");
      this.table.setAttribute("aria-labelledby", "trace-title");
      this.table.tabIndex = 0;
      this.cols = el("colgroup");
      this.head = el("tr");
      this.body = el("tbody");
      const thead = el("thead");
      thead.append(this.head);
      this.table.append(this.cols, thead, this.body);
      this.host.append(this.table);

      this.host.addEventListener("scroll", () => {
        this.follow = this.host.scrollTop + this.host.clientHeight >= this.host.scrollHeight - ROW / 2;
        this.draw();
      });
      new ResizeObserver(() => this.draw()).observe(this.host);
      this.table.addEventListener("keydown", e => this.key(e));
      // çalışırken satırlar yeniden çizilir, "click" kaybolabilir: satır, basıldığı anda bulunur
      let down = null;
      this.host.addEventListener("pointerdown", e => { down = e.button === 0 ? { i: this.rowAt(e), x: e.clientX, y: e.clientY } : null; });
      this.host.addEventListener("pointerup", e => {
        if (down && down.i >= 0 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) this.pick(down.i);
        down = null;
      });
    }

    show(trace, at) {
      this.trace = trace;
      this.at = at;
      this.draw();
    }

    rowAt(e) {
      const r = this.host.getBoundingClientRect(), y = e.clientY - r.top;
      if (!this.trace || e.clientX - r.left >= this.host.clientWidth || y < HEAD || y >= this.host.clientHeight) return -1; // başlık ya da kaydırma çubuğu
      const i = Math.floor((y - HEAD + this.host.scrollTop) / ROW);
      return i < this.trace.rows.length ? i : -1;
    }

    key(e) {
      const page = Math.max(1, Math.floor((this.host.clientHeight - HEAD) / ROW) - 1);
      const move = { ArrowUp: -1, ArrowDown: 1, PageUp: -page, PageDown: page, Home: -Infinity, End: Infinity }[e.key];
      if (!move || e.ctrlKey || e.altKey || e.metaKey || !this.trace.rows.length) return;
      e.preventDefault();
      const last = this.trace.rows.length - 1, from = this.at >= 0 ? this.at : move < 0 ? last + 1 : -1;
      this.pick(Math.max(0, Math.min(last, from + move)));
    }

    pick(i) {
      const top = i * ROW, room = this.host.clientHeight - HEAD;
      if (top < this.host.scrollTop) this.host.scrollTop = top;
      else if (top + ROW > this.host.scrollTop + room) this.host.scrollTop = top + ROW - room;
      this.follow = i === this.trace.rows.length - 1;
      this.onPick(i);
    }

    draw() {
      const { trace, host } = this;
      if (!trace || this.panel.hidden) return;
      const total = trace.rows.length;
      host.hidden = !total;
      this.empty.hidden = !!total;
      this.count.textContent = total ? `${total} adım` : "";
      if (!total) return;
      this.columns();
      const fits = Math.ceil((host.clientHeight - HEAD) / ROW);
      const first = Math.max(0, Math.min(this.follow ? total : Math.floor(host.scrollTop / ROW), total - fits) - SPARE);
      const last = Math.min(total, first + fits + 2 * SPARE + 1);
      const gap = count => { const tr = el("tr"); tr.style.height = count * ROW + "px"; tr.setAttribute("aria-hidden", "true"); return tr; };
      const rows = [];
      for (let i = first; i < last; i++) rows.push(this.row(i));
      this.body.replaceChildren(gap(first), ...rows, gap(total - last));
      this.table.setAttribute("aria-rowcount", total + 1);
      if (this.at >= first && this.at < last) this.table.setAttribute("aria-activedescendant", "trace-" + this.at);
      else this.table.removeAttribute("aria-activedescendant");
      if (this.follow) host.scrollTop = host.scrollHeight;
    }

    row(i) {
      const { trace } = this, row = trace.rows[i], tr = el("tr");
      tr.id = "trace-" + i;
      tr.setAttribute("aria-rowindex", i + 2);
      tr.setAttribute("aria-selected", i === this.at);
      tr.classList.toggle("round", row.type === "loop");
      tr.classList.toggle("failed", row.failed);
      const cell = (cls, text) => { const td = el("td", cls, text); if (text.length > 12) td.title = text; tr.append(td); return td; };
      cell("num", String(i + 1));
      const what = el("div");
      what.append(C.render.icon(row.type), el("span", "", row.text));
      if (row.answer) what.append(el("b", "", "→ " + row.answer));
      cell("what", "").append(what);
      what.title = row.text;
      trace.names.forEach((_, c) => cell(row.set.includes(c) ? "set" : "", row.values[c] === undefined ? "" : row.values[c]));
      cell("out", row.out);
      return tr;
    }

    /* Sütun genişlikleri bütün satırlara göre belirlenir ki kaydırırken oynamasın.
       Her çağrıda yalnızca yeni satırlara bakılır. */
    columns() {
      const { trace, host } = this, { rows, names } = trace;
      if (this.measured !== trace) {
        this.measured = trace;
        this.seen = 0;
        this.longest = { what: 0, out: 5, names: [] };
      }
      const { longest } = this;
      const fit = (a, b, limit) => Math.min(limit, Math.max(a, b));
      names.forEach((name, c) => { longest.names[c] = Math.max(longest.names[c] || 3, Math.min(LONGEST_VALUE, name.length)); });
      for (let i = Math.max(0, this.seen - 1); i < rows.length; i++) { // son satır, değer girildikçe değişebilir
        const row = rows[i];
        longest.what = fit(longest.what, row.text.length + (row.answer ? row.answer.length + 3 : 0), LONGEST);
        if (!row.failed) longest.out = fit(longest.out, row.out.length, LONGEST); // hatanın tamamı Ekran'da yazar
        for (const c of row.set) longest.names[c] = fit(longest.names[c], row.values[c].length, LONGEST_VALUE);
      }
      this.seen = rows.length;

      if (!this.letter) {
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.font = getComputedStyle(this.table).font;
        this.letter = ctx.measureText("0").width;
      }
      const px = letters => Math.ceil(letters * this.letter) + 17; // iki yan boşluk ve çizgi
      const room = host.clientWidth, num = Math.max(54, px(String(rows.length).length));
      // [istenen, en az]: sığmazsa önce uzun yazılar kısalır, yine sığmazsa değişkenler yana kayar
      const wish = [[px(longest.what) + 34, px(16) + 34], ...longest.names.map(n => [px(n), px(8)]), [px(longest.out), px(5)]].map(([want, least]) => [want, Math.min(want, least)]);
      const sum = k => wish.reduce((total, w) => total + w[k], num);
      const cut = Math.max(0, Math.min(1, (sum(0) - room) / (sum(0) - sum(1) || 1)));
      const widths = [num, ...wish.map(([want, least]) => Math.floor(want - (want - least) * cut))], key = [...widths, room, ...names].join();
      if (this.shape === key) return;
      this.shape = key;
      this.cols.replaceChildren(...widths.map((w, c) => { const col = el("col"); if (c <= names.length + 1) col.style.width = w + "px"; return col; })); // artan yer Ekran'ın
      this.table.style.width = Math.max(room, widths.reduce((a, b) => a + b)) + "px";
      this.table.style.setProperty("--num", num + "px");
      this.head.replaceChildren(...["Adım", "İşlem", ...names, "Ekran"].map((name, c) => {
        const th = el("th", c === 0 ? "num" : c === 1 ? "what" : c <= names.length + 1 ? "name" : "out", name);
        th.scope = "col";
        th.title = name;
        return th;
      }));
    }
  }

  C.TraceTable = TraceTable;
})(this);
