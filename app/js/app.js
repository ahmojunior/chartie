/* Uygulamanın geri kalanı: sekmeler, çalıştırma paneli, dosyalar, dersler, örnekler, alıştırmalar, ayarlar. */
(function (root) {
  "use strict";

  const C = root.Chartie, M = C.model, L = C.lang, R = C.render;
  const $ = id => document.getElementById(id);
  const el = (tag, attrs, children) => {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (k === "text") e.textContent = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? "" : v);
    }
    for (const c of [].concat(children || [])) if (c) e.append(c);
    return e;
  };
  const button = (text, onclick, cls) => el("button", { type: "button", text, onclick, class: cls });

  const native = root.chartieNative; // yalnızca masaüstü uygulamasında bulunur; yoksa tarayıcıdayız

  if (document.documentElement.classList.contains("phone")) { // düzenleyici hiç başlamaz
    $("phone").querySelector(".buddy").prepend(C.mikey("sad"));
    $("address").textContent = (location.host + location.pathname).replace(/\/(index\.html)?$/, "");
    return;
  }

  /* ---------- saklama ---------- */

  const storage = area => ({ // area: "localStorage" ya da "sessionStorage"; tarayıcı ikisini de yasaklamış olabilir
    get(key, fallback) {
      try { const v = root[area].getItem("chartie." + key); return v === null ? fallback : JSON.parse(v); }
      catch (e) { return fallback; }
    },
    set(key, value) {
      try { root[area].setItem("chartie." + key, JSON.stringify(value)); return true; }
      catch (e) { return false; } // yer yoksa otomatik kayıt atlanır
    },
    clear() { try { Object.keys(root[area]).filter(k => k.startsWith("chartie.")).forEach(k => root[area].removeItem(k)); } catch (e) { /* yok say */ } }
  });
  const store = storage("localStorage");
  /* Tarayıcıda uygulama birkaç sekmede açılabilir. Her sekme kendi çizimini ve yerini de hatırlar ki
     yenilenince öbür sekmenin çizimi gelmesin; yeni açılan sekme en son çizimle başlar. */
  const tab = storage("sessionStorage");
  const recall = (key, fallback) => tab.get(key, store.get(key, fallback));
  const keep = (key, value) => { const here = tab.set(key, value); return store.set(key, value) || here; };
  const parseDoc = text => { try { return text ? M.deserialize(text) : null; } catch (e) { return null; } };

  const settings = Object.assign({ drawing: "auto", theme: "system", speed: "350", trace: false }, store.get("settings", {}));
  const done = new Set(store.get("done", []));
  const read = new Set(store.get("read", []));
  let exercise = null;       // üzerinde çalışılan alıştırma
  let dirty = !!recall("dirty", false); // kendi çizimi dosyaya kaydedilmemiş mi

  /* ---------- pencere içi soru ---------- */

  function dialog(title, body, actions) {
    const d = $("dialog");
    d.textContent = "";
    d.append(el("h2", { text: title }), ...[].concat(body).map(b => typeof b === "string" ? el("p", { text: b }) : b),
      el("div", { class: "actions" }, actions.map(([label, fn, cls]) => button(label, () => { d.close(); if (fn) fn(); }, cls))));
    d.showModal();
  }
  const isEmpty = d => d.mode === "auto" ? !d.body.length : d.nodes.length <= 2;
  /* alıştırmadayken de öğrencinin kendi çizimi korunur */
  const confirmLoss = then => {
    const work = exercise ? parseDoc(recall("work")) : editor.doc;
    if (!dirty || !work || isEmpty(work)) return then();
    dialog("Çizimin kaydedilmedi", "Devam edersen kaydetmediğin çizim kaybolur.", [["Vazgeç"],
      ["Kaydet", () => { if (exercise) closeExercise(); save().then(ok => ok && then()); }],
      ["Devam et", then, "primary"]]);
  };

  /* ---------- düzenleyici ---------- */

  const editor = new C.Editor($("board"), () => {
    stop();
    if (!exercise) setDirty(true);
    persist();
    sync();
  });

  editor.onInterrupt = () => stop();

  let kept = true; // otomatik kayıt çalışıyor mu
  const persist = () => { kept = exercise ? store.set("ex." + exercise.id, editor.snapshot()) : keep("work", editor.snapshot()); };
  function setDirty(v) { dirty = v; keep("dirty", v); }
  function sync() {
    if (document.activeElement !== $("title")) $("title").value = editor.doc.title;
    $("undo").disabled = !editor.history.length;
    $("redo").disabled = !editor.future.length;
    renderPalette();
  }

  /* ayarlardaki çizim şekline çevirir; çevrilemiyorsa olduğu gibi bırakır */
  function preferred(doc) {
    if (doc.mode === settings.drawing) return doc;
    if (settings.drawing === "free") return toFree(doc);
    const empty = !doc.edges.length && doc.nodes.every(n => n.type === "start" || n.type === "end");
    const body = empty ? [] : M.toTree(doc);
    return body ? M.autoDoc(body, doc.title) : doc;
  }
  function toFree(doc) {
    if (!doc.body.length) return M.freeDoc(doc.title);
    const l = C.layout.auto(doc.body, R.measure), g = M.compile(doc.body);
    const at = new Map(l.nodes.map(n => [n.id, n]));
    return { mode: "free", title: doc.title, nodes: g.nodes.map(n => ({ ...n, x: Math.round(at.get(n.id).x), y: Math.round(at.get(n.id).y) })), edges: g.edges };
  }

  function openDoc(doc, { asWork = true, changed = false, fromFile = false } = {}) {
    stop();
    if (native && !fromFile) native.forget(); // "Kaydet" önceki dosyanın üzerine yazmasın
    if (asWork) exercise = null;
    $("screen").textContent = "";
    trace = new C.Trace();
    showVars();
    editor.load(preferred(doc));
    if (asWork) setDirty(changed);
    persist();
    renderTask();
    sync();
    show("draw");
    editor.fit();
  }

  const newDoc = () => settings.drawing === "free" ? M.freeDoc() : M.autoDoc();
  const closeExercise = () => openDoc(parseDoc(recall("work")) || newDoc(), { changed: dirty });

  function renderPalette() {
    const host = $("palette"), free = editor.doc.mode === "free";
    if (host.dataset.mode !== editor.doc.mode) {
      host.dataset.mode = editor.doc.mode;
      host.textContent = "";
      const types = free ? [...C.PALETTE, "connector"] : C.PALETTE; // Başla ve Bitir alanda hazır durur
      for (const type of types) {
        const b = el("button", { type: "button", class: "pal", "data-type": type, title: M.NAMES[type] }, [R.icon(type), el("span", { text: C.SHORT[type] })]);
        b.addEventListener("pointerdown", e => editor.fromPalette(e, type));
        b.addEventListener("click", e => { if (e.detail === 0) editor.addNear(type); }); // klavyeyle
        host.append(b);
      }
    }
    $("palette-help").textContent = free
      ? "Şekli alana sürükle. Şeklin altındaki (ya da yanındaki) yuvarlaktan çekip başka bir şekle bırakarak ok çiz."
      : "Okların üzerindeki + düğmesine bas ya da şekli oraya sürükle.";
  }

  /* ---------- Mikey ---------- */

  const bubble = el("div", { class: "bubble", role: "status" });
  let mikeySvg = C.mikey("idle");
  $("buddy").append(mikeySvg, bubble);
  function say(mood, text) {
    if (mikeySvg.dataset.mood !== mood) {
      const next = C.mikey(mood);
      mikeySvg.replaceWith(next);
      mikeySvg = next;
    }
    bubble.textContent = text;
  }
  const pick = a => a[Math.floor(Math.random() * a.length)];

  /* ---------- çalıştırma ---------- */

  let runner = null, timer = null, playing = false;
  let trace = new C.Trace(); // son çalıştırmanın adımları; program durunca da, diyagram düzeltilirken de kalır

  function printLine(text, cls) {
    const screen = $("screen");
    screen.append(el("div", { class: cls || "line", text }));
    while (screen.childNodes.length > 500) screen.firstChild.remove();
    screen.scrollTop = screen.scrollHeight;
  }
  /* Değişkenler paneli ve izleme tablosu i. adımın sonunu gösterir; i verilmezse son adımı, mark false ise işaretlemeden */
  function showVars(mark = true, i = trace.rows.length - 1) {
    const row = trace.rows[i], body = $("vars");
    body.textContent = "";
    if (row) trace.names.forEach((name, c) => {
      if (row.values[c] !== undefined) body.append(el("tr", { class: mark && row.set.includes(c) ? "changed" : null }, [el("th", { text: name }), el("td", { text: row.values[c] })]));
    });
    if (!body.rows.length) body.append(el("tr", null, el("td", { class: "none", text: "Henüz değişken yok." })));
    $("vars-step").textContent = row && i < trace.rows.length - 1 ? `· ${i + 1}. adım` : "";
    table.show(trace, mark ? i : -1);
  }
  /* bir adıma geri bakar: şekli parlar, değişkenler o adımdaki değerleriyle görünür, Mikey o adımı yeniden anlatır */
  function look(i) {
    const row = trace.rows[i];
    setPlaying(false);
    if (!row) return;
    if (editor.selected) editor.select(null);
    editor.setActive(row.nodeId);
    showVars(true, i);
    say(row.failed ? "sad" : "think", row.note);
  }
  const table = new C.TraceTable($("trace"), look);

  function openTrace(open) {
    const inside = $("trace").contains(document.activeElement), fitted = editor.fits();
    settings.trace = open;
    store.set("settings", settings);
    $("trace").hidden = !open;
    $("trace").parentNode.classList.toggle("tracing", open);
    $("trace-open").setAttribute("aria-expanded", String(open));
    table.draw();
    if (fitted && !editor.fits()) editor.fit(); // çizim alanı daraldı
    if (editor.active) editor.reveal(editor.active);
    if (!open && inside) $("trace-open").focus();
    if (open && trace.rows.length && $("ask").hidden) table.table.focus({ preventScroll: true });
  }
  function setPlaying(v) {
    playing = v;
    $("run").textContent = v ? "❚❚ Duraklat" : runner && runner.state !== "done" && runner.state !== "error" ? "▶ Devam" : "▶ Çalıştır";
    if (!v) clearTimeout(timer);
  }

  function begin() {
    editor.closePopups();
    $("screen").textContent = "";
    $("ask").hidden = true;
    runner = new C.interpreter.Runner(M.graphOf(editor.doc));
    trace = new C.Trace(runner);
    table.follow = true;
    editor.select(null);
    editor.setError(null);
    showVars();
    if (runner.state === "error") { report(runner.next()); return false; }
    editor.locked = true;
    say("think", "Başlıyoruz! Parlayan şekli takip et.");
    return true;
  }

  function report(ev) {
    editor.setActive(null);
    if (ev.nodeId) editor.setError(ev.nodeId);
    printLine(ev.message, "problem");
    showVars(false);
    say("sad", "Küçük bir sorun var. " + ev.message);
    runner = null;
    editor.locked = false;
    $("ask").hidden = true;
    setPlaying(false);
  }

  /* "Puanını giriniz." gibi kutularda değerin hangi değişkene yazılacağını sorar, yanıtı kutuya ekler; hepsi belli olunca devam eder */
  function withNames(then) {
    editor.closePopups();
    const g = M.graphOf(editor.doc);
    if (M.check(g)) return then(); // önce bağlantılar tamamlansın
    const { nodes, names } = C.interpreter.unnamedInputs(g), node = nodes[0];
    if (!node) return then();
    editor.select({ node: node.id });
    editor.reveal(node.id);
    // birden fazla seçenek varsa tahmin etme, öğrenci seçsin
    const sure = nodes.length === 1 && names.length === 1;
    const input = el("input", { id: "varname", value: sure ? names[0] : "", placeholder: "puan", maxlength: 60, autocomplete: "off", spellcheck: "false", "aria-label": "Değişkenin adı" });
    const note = el("p", { class: "note", role: "status" });
    const choices = el("div", { class: "names", hidden: sure || !names.length },
      names.slice(0, 8).map(n => button(n, () => { input.value = n; check(); input.focus(); })));
    let named = null; // kutunun yeni metni
    dialog("Hangi değişkene yazılsın?", [`“${L.parseInput(node.text).prompt}” kutusuna girilen değer hangi değişkende saklansın?`, choices, input, note],
      [["Vazgeç"], ["Tamam", () => {
        editor.change(() => { editor.source(node.id).text = named; });
        withNames(then);
      }, "primary"]]);
    const ok = $("dialog").querySelector(".primary");
    const check = () => {
      let problem = "";
      try { named = L.nameInput(node.text, input.value); }
      catch (e) { if (!(e instanceof L.LangError)) throw e; named = null; problem = input.value.trim() && e.message; }
      ok.disabled = !named;
      note.textContent = problem || "Birden fazla değer girilecekse virgülle ayır: a, b";
      note.classList.toggle("problem", !!problem);
    };
    input.addEventListener("input", check);
    input.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); ok.click(); } });
    check();
    input.focus();
    input.select();
  }

  /* bir şekil çalıştırır; devam edilebiliyorsa true döner */
  function advance(quiet) {
    const ev = runner.next();
    trace.add(ev);
    if (ev.type === "error") { report(ev); return false; }
    if (ev.type === "output") printLine(ev.text);
    if (ev.type === "done") {
      editor.setActive(quiet ? null : ev.nodeId);
      showVars(false);
      say("happy", pick(["Harika, program bitti!", "Bitti! Ekrana bir bak.", "Başardın!"]));
      editor.locked = false;
      runner = null;
      setPlaying(false);
      printLine("— program bitti —", "end");
      return false;
    }
    if (!quiet || ev.type === "input") {
      editor.setActive(ev.nodeId);
      showVars();
      if (ev.note) say("think", ev.note);
    }
    if (ev.type === "input") {
      $("asklabel").textContent = ev.prompt ? `${ev.prompt} (${ev.name})` : `${ev.name} değerini gir:`;
      $("ask").hidden = false;
      $("answer").value = "";
      $("answer").focus();
      return false;
    }
    return true;
  }

  function loop() {
    if (!playing || !runner || runner.state === "input") return;
    const delay = Number($("speed").value);
    if (!delay) {
      for (let i = 0; i < 200; i++) if (!advance(true)) return;
      showVars();
    } else if (!advance()) return;
    timer = setTimeout(loop, delay || 0);
  }

  function run() {
    if (playing) return look(trace.rows.length - 1);
    const play = () => { table.follow = true; setPlaying(true); loop(); };
    if (runner) return play();
    withNames(() => { if (begin()) play(); });
  }
  function stepOnce() {
    if (playing) setPlaying(false);
    if (!runner) return withNames(() => { if (begin()) { advance(); setPlaying(false); } });
    if (runner.state === "input") return $("answer").focus();
    table.follow = true;
    advance();
    if (runner) setPlaying(false);
  }
  function stop() {
    if (runner) say("idle", "Durdurdum. Hazır olunca yine çalıştır.");
    runner = null;
    editor.locked = false;
    editor.setActive(null);
    editor.setError(null);
    $("ask").hidden = true;
    setPlaying(false);
    showVars(false);
  }

  $("ask").addEventListener("submit", e => {
    e.preventDefault();
    if (!runner || runner.state !== "input") return;
    const text = $("answer").value;
    if (!text.trim()) return;
    const label = $("asklabel").textContent;
    const ev = runner.provide(text);
    trace.add(ev);
    printLine(`${label} ${text}`, "typed");
    if (ev.type === "error") return report(ev);
    editor.setActive(ev.nodeId); // bu arada tablodan başka bir adıma bakılmış olabilir
    showVars();
    if (ev.type === "input") {
      $("asklabel").textContent = ev.prompt ? `${ev.prompt} (${ev.name})` : `${ev.name} değerini gir:`;
      $("answer").value = "";
      return;
    }
    $("ask").hidden = true;
    say("think", ev.note);
    if (playing) timer = setTimeout(loop, Number($("speed").value));
  });

  /* ---------- alıştırma kartı ---------- */

  function renderTask() {
    const box = $("task");
    box.hidden = !exercise;
    box.textContent = "";
    if (!exercise) return;
    const hint = el("p", { class: "hint", text: "İpucu: " + exercise.hint, hidden: true });
    const result = el("p", { class: "result", role: "status" });
    box.append(
      el("div", { class: "head" }, [
        el("h3", { text: exercise.title }),
        done.has(exercise.id) ? el("span", { class: "badge-done", text: "✓ Çözüldü" }) : null,
        button("İpucu", () => { hint.hidden = !hint.hidden; }),
        button("Kontrol et", () => checkExercise(result), "primary"),
        button("Kapat", closeExercise)
      ]),
      el("p", { text: exercise.task }), hint, result);
  }

  function checkExercise(result) {
    stop();
    withNames(() => showCheck(result, C.exercises.verify(exercise, editor.doc)));
  }
  function showCheck(result, r) {
    result.textContent = r.message;
    result.className = "result " + (r.ok ? "ok" : "no");
    editor.setError(r.ok ? null : r.nodeId || null);
    if (r.ok) {
      done.add(exercise.id);
      store.set("done", [...done]);
      say("happy", pick(["Harika!", "Süpersin!", "Aynen böyle!", "Bravo!"]));
    } else say("sad", pick(["Olsun, birlikte öğreniyoruz.", "Az kaldı!", "Bir dahakine olacak."]));
  }

  function openExercise(ex) {
    stop();
    editor.closePopups();
    exercise = ex;
    const saved = parseDoc(store.get("ex." + ex.id));
    openDoc(saved || { ...newDoc(), title: ex.title }, { asWork: false });
    say("think", ex.task);
  }

  /* ---------- sayfalar ---------- */

  let view = "draw";
  function show(name) {
    if (name !== "draw") { stop(); editor.closePopups(); }
    view = name;
    tab.set("place", { view, exercise: exercise && exercise.id });
    for (const b of document.querySelectorAll("nav button")) b.setAttribute("aria-selected", String(b.dataset.view === name));
    for (const s of document.querySelectorAll(".view")) s.hidden = s.id !== "view-" + name;
    if (name === "learn") renderLessons();
    if (name === "examples") renderExamples();
    if (name === "exercises") renderExercises();
  }

  function renderExamples() {
    const page = $("view-examples");
    page.textContent = "";
    page.append(el("h1", { text: "Örnekler" }), el("p", { class: "lead", text: "Bir örnek seç, çalıştır ve adım adım incele. İstediğin gibi değiştirebilirsin." }));
    for (const group of [...new Set(C.EXAMPLES.map(e => e.group))]) {
      page.append(el("h2", { text: group }), el("div", { class: "cards" }, C.EXAMPLES.filter(e => e.group === group).map(ex => {
        const card = el("button", { type: "button", class: "card", "data-example": ex.id, onclick: () => confirmLoss(() => {
          openDoc(M.autoDoc(M.fromSpec(ex.spec), ex.title));
          say("idle", ex.about);
        }) }, [el("div", { class: "preview" }, R.figure(ex.spec)), el("h3", { text: ex.title }), el("p", { text: ex.about })]);
        return card;
      })));
    }
  }

  function renderExercises() {
    const page = $("view-exercises");
    const list = C.exercises.EXERCISES;
    page.textContent = "";
    page.append(el("h1", { text: "Alıştırmalar" }),
      el("p", { class: "lead", text: `Diyagramını çiz, “Kontrol et” ile farklı değerlerle denensin. ${done.size} / ${list.length} çözüldü.` }),
      el("progress", { max: list.length, value: done.size }));
    const levels = ["İlk adımlar", "Karar", "Döngü", "Ustalık"];
    levels.forEach((name, i) => {
      page.append(el("h2", { text: name }), el("div", { class: "cards" }, list.filter(e => e.level === i + 1).map(ex =>
        el("button", { type: "button", class: "card" + (done.has(ex.id) ? " done" : ""), "data-exercise": ex.id, onclick: () => openExercise(ex) },
          [el("h3", { text: (done.has(ex.id) ? "✓ " : "") + ex.title }), el("p", { text: ex.task })]))));
    });
  }

  /* ---------- konu anlatımı ---------- */

  let lesson = null, pageNo = 0, answered = new Set();

  function renderLessons() {
    const host = $("view-learn");
    host.textContent = "";
    if (!lesson) {
      host.append(el("h1", { text: "Öğren" }), el("p", { class: "lead", text: "Mikey anlatıyor. Sırayla ilerlemek en iyisi." }),
        el("div", { class: "cards" }, C.LESSONS.map((l, i) =>
          el("button", { type: "button", class: "card lesson" + (read.has(l.id) ? " done" : ""), "data-lesson": l.id, onclick: () => { lesson = l; pageNo = 0; answered = new Set(); renderLessons(); } },
            [el("span", { class: "num", text: read.has(l.id) ? "✓" : String(i + 1) }), el("h3", { text: l.title }), el("p", { text: l.sub })]))));
      return;
    }
    const p = lesson.pages[pageNo], quizzes = [].concat(p.quiz || []);
    const buddy = C.mikey("idle");
    const talk = el("div", { class: "bubble", text: p.say });
    const buddyRow = el("div", { class: "buddy" }, [buddy, talk]);
    const last = pageNo === lesson.pages.length - 1;
    const solved = () => quizzes.every((_, i) => answered.has(pageNo + "." + i));
    const next = button(last ? "Bitir" : "Devam", () => {
      if (!last) { pageNo++; return renderLessons(); }
      read.add(lesson.id);
      store.set("read", [...read]);
      lesson = null;
      renderLessons();
    }, "primary");
    next.id = "lesson-next";
    next.disabled = !solved();

    const card = el("article", { class: "lessoncard" }, [el("h2", { text: p.title }), p.text ? el("p", { text: p.text }) : null]);
    if (p.list) card.append(el("ul", null, p.list.map(t => el("li", { text: t }))));
    if (p.table) card.append(el("table", { class: "syntax" }, el("tbody", null, p.table.map(([a, b]) => el("tr", null, [el("td", null, el("code", { text: a })), el("td", { text: b })])))));
    if (p.shapes) card.append(el("div", { class: "shapes" }, p.shapes.map(([type, name]) => el("figure", null, [R.icon(type), el("figcaption", { text: name })]))));
    if (p.diagram) card.append(el("div", { class: "diagram" }, R.figure(p.diagram)),
      button("Bu diyagramı dene", () => confirmLoss(() => { openDoc(M.autoDoc(M.fromSpec(p.diagram), lesson.title)); say("idle", "Çalıştır'a ya da Adım'a bas!"); }), "try"));
    quizzes.forEach((q, i) => {
      const why = el("p", { class: "why" });
      const choices = q.choices.map((text, n) => button(text, () => {
        const right = n === q.answer;
        choices[n].classList.add(right ? "right" : "wrong");
        why.textContent = right ? "Doğru! " + q.why : "Tekrar dene.";
        const face = C.mikey(right ? "happy" : "sad");
        buddyRow.firstChild.replaceWith(face);
        talk.textContent = right ? pick(["Harika!", "Aynen böyle!", "Bravo!"]) : pick(["Az kaldı!", "Olsun, bir daha bak."]);
        if (right) { answered.add(pageNo + "." + i); choices.forEach(c => { c.disabled = true; }); }
        next.disabled = !solved();
      }, "choice"));
      card.append(el("fieldset", null, [el("legend", { text: q.q }), ...choices, why]));
    });

    host.append(el("div", { class: "lessonwrap" }, [
      el("div", { class: "lessonhead" }, [button("← Konular", () => { lesson = null; renderLessons(); }), el("h1", { text: lesson.title }),
        el("progress", { max: lesson.pages.length, value: pageNo + 1 })]),
      buddyRow, card,
      el("div", { class: "pager" }, [pageNo ? button("Geri", () => { pageNo--; renderLessons(); }) : el("span"), next])
    ]));
    host.scrollTop = 0;
  }

  /* ---------- dosyalar ---------- */

  async function save() {
    editor.closePopups();
    const text = editor.snapshot(), name = (editor.doc.title.replace(/[\\/:*?"<>|]+/g, " ").trim() || "diyagram") + ".chartie";
    try {
      if (native) {
        if (!await native.save(text, name)) return false;
      } else {
        const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
        el("a", { href: url, download: name }).click();
        setTimeout(() => URL.revokeObjectURL(url), 10000); // bazı tarayıcılar indirmeye hemen başlamaz
      }
    } catch (e) {
      dialog("Kaydedilemedi", "Dosya yazılamadı. Başka bir klasör dene.", [["Tamam", null, "primary"]]);
      return false;
    }
    if (!exercise) setDirty(false);
    say("happy", native ? "Kaydettim!" : "İndirdim! Dosyan “İndirilenler” klasöründe.");
    return true;
  }

  function openText(text, fromFile) {
    let doc;
    try { doc = M.deserialize(text); }
    catch (e) { return dialog("Dosya açılamadı", e.message, [["Tamam", null, "primary"]]); }
    openDoc(doc, { fromFile });
    say("idle", `“${doc.title}” açıldı.`);
  }

  function open() {
    confirmLoss(async () => {
      if (!native) return $("file").click();
      try {
        const text = await native.open();
        if (text !== null) openText(text, true);
      } catch (e) { dialog("Dosya açılamadı", "Dosya okunamadı ya da çok büyük.", [["Tamam", null, "primary"]]); }
    });
  }
  async function openFile(f) {
    if (f.size >= 1e6) return dialog("Dosya açılamadı", "Dosya çok büyük.", [["Tamam", null, "primary"]]);
    openText(await f.text());
  }
  $("file").addEventListener("change", () => {
    const f = $("file").files[0];
    $("file").value = "";
    if (f) openFile(f);
  });
  addEventListener("dragover", e => e.preventDefault());
  addEventListener("drop", e => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) confirmLoss(() => openFile(f));
  });

  const startNew = () => confirmLoss(() => {
    openDoc(newDoc());
    say("idle", "Tertemiz bir sayfa. Hadi bakalım!");
  });

  /* ---------- ayarlar ---------- */

  function applyTheme() {
    if (settings.theme === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = settings.theme;
  }

  function setDrawing(value) {
    settings.drawing = value;
    store.set("settings", settings);
    stop();
    editor.closePopups();
    const before = editor.doc, after = preferred(before);
    if (after !== before) {
      editor.load(after);
      persist();
      sync();
    } else if (before.mode !== value) {
      dialog("Bu çizim serbest kalacak", "Açık olan serbest çizim otomatik yerleşime çevrilemiyor (bağlantıları tamamlanmamış ya da oklar karışık). Yeni diyagramlar otomatik yerleşimle açılacak.", [["Tamam", null, "primary"]]);
    }
  }

  const REPO = "https://github.com/ahmojunior/chartie";
  const link = (text, href) => el("a", { text, href, target: "_blank", rel: "noopener" });

  function openSettings() {
    const radios = (name, value, options, onpick) => el("fieldset", null, [el("legend", { text: name }), ...options.map(([v, label, note]) =>
      el("label", { class: "option" }, [el("input", { type: "radio", name, value: v, checked: v === value, onchange: () => onpick(v) }),
        el("span", null, [el("b", { text: label }), note ? el("small", { text: note }) : null])]))]);
    dialog("Ayarlar", [
      radios("Çizim şekli", settings.drawing, [
        ["auto", "Otomatik yerleşim", "Okun üzerindeki + ile şekil eklenir, düzen kendiliğinden oluşur."],
        ["free", "Serbest çizim", "Şekilleri sürükleyip okları kendin bağlarsın."]], setDrawing),
      radios("Görünüm", settings.theme, [["system", native ? "Windows ile aynı" : "Bilgisayarla aynı"], ["light", "Açık"], ["dark", "Koyu"]], v => { settings.theme = v; store.set("settings", settings); applyTheme(); }),
      ...(native ? [] : [el("p", { class: "about" }, ["Çizimlerin yalnızca bu tarayıcıda saklanır. Başka bir bilgisayarda devam etmek için “Kaydet” ile dosyasını indir. İnternetsiz kullanmak için ",
        link("Windows sürümü", REPO + "/releases/latest/download/chartie.exe"), " de var."])]),
      el("p", { class: "about" }, ["chartie — açık kaynak (AGPL-3.0). Mikey, capi projesinden. ", native ? null : link("Kaynak kodu", REPO)])
    ], [["İlerlememi sil", () => dialog("Emin misin?", `Çözülen alıştırmalar, okunan konular ve otomatik kaydedilen çizimler bu ${native ? "bilgisayardan" : "tarayıcıdan"} silinir.`, [["Vazgeç"], ["Sil", () => {
      store.clear();
      tab.clear();
      done.clear();
      read.clear();
      lesson = null;
      openDoc(newDoc());
      store.set("settings", settings);
    }, "primary"]])], ["Tamam", null, "primary"]]);
  }

  /* ---------- düğmeler ve kısayollar ---------- */

  document.querySelectorAll("nav button").forEach(b => b.addEventListener("click", () => {
    if (b.dataset.view === "learn" && view === "learn") lesson = null;
    show(b.dataset.view);
  }));
  $("new").addEventListener("click", startNew);
  $("open").addEventListener("click", open);
  $("save").addEventListener("click", save);
  $("settings").addEventListener("click", openSettings);
  $("run").addEventListener("click", run);
  $("step").addEventListener("click", stepOnce);
  $("stop").addEventListener("click", stop);
  $("trace-open").addEventListener("click", () => openTrace($("trace").hidden));
  $("trace-close").addEventListener("click", () => openTrace(false));
  $("speed").value = settings.speed;
  $("speed").addEventListener("change", () => { settings.speed = $("speed").value; store.set("settings", settings); });
  $("undo").addEventListener("click", () => editor.undo());
  $("redo").addEventListener("click", () => editor.redo());
  $("delete").addEventListener("click", () => editor.remove());
  $("zoomin").addEventListener("click", () => editor.zoom(1.2));
  $("zoomout").addEventListener("click", () => editor.zoom(1 / 1.2));
  $("fit").addEventListener("click", () => editor.fit());
  $("title").addEventListener("change", () => editor.setTitle($("title").value.trim() || "Adsız diyagram"));

  addEventListener("keydown", e => {
    if ($("dialog").open) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    const ctrl = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
    const take = fn => { e.preventDefault(); fn(); };
    if (ctrl && key === "s") return take(save);
    if (ctrl && key === "o") return take(open);
    if (ctrl && key === "n") return take(startNew);
    if (view !== "draw") return;
    if (e.key === "F5") return take(run);
    if (e.key === "F10") return take(stepOnce);
    if (e.key === "F9") return take(() => openTrace($("trace").hidden));
    if (e.key === "Escape") return take(() => { editor.closeMenu(); editor.pendingPort = null; if (runner) stop(); else editor.select(null); });
    if (typing) return;
    if (ctrl && key === "z") return take(() => e.shiftKey ? editor.redo() : editor.undo());
    if (ctrl && key === "y") return take(() => editor.redo());
    if (ctrl && key === "c") return take(() => editor.copy());
    if (ctrl && key === "v") return take(() => editor.paste());
    if (e.key === "Delete" || e.key === "Backspace") return take(() => editor.remove());
    if (e.key === "Enter" && editor.selected && editor.selected.node && document.activeElement === editor.svg)
      return take(() => editor.editText(editor.selected.node));
  });

  /* ---------- tarayıcı sekmesi ---------- */

  if (!native) {
    $("new").title = "Yeni diyagram"; // Ctrl+N tarayıcının kendi kısayolu, sayfaya ulaşmaz
    addEventListener("pagehide", () => editor.closePopups()); // kutuya yazılmakta olan metin kaybolmasın
    // çizim kendiliğinden saklandığı için yalnızca tarayıcı saklamaya izin vermiyorsa uyar
    addEventListener("beforeunload", e => { if (!kept && (exercise || dirty) && !isEmpty(editor.doc)) e.preventDefault(); });
    addEventListener("storage", e => { // öbür sekmede çözülen alıştırma ve okunan konu burada unutulmasın
      for (const [key, set] of [["done", done], ["read", read]]) {
        if (e.key !== "chartie." + key) continue;
        set.clear();
        for (const id of store.get(key, [])) set.add(id);
      }
    });
  }

  /* ---------- açılış ---------- */

  applyTheme();
  openTrace(!!settings.trace);
  document.fonts.load('600 15px "Work Sans"', "aşğİ").finally(() => {
    const wasDirty = dirty, place = tab.get("place", {}); // sayfa yenilendiyse kaldığı yer
    openDoc(parseDoc(recall("work")) || newDoc(), { changed: wasDirty });
    showVars();
    say("idle", "Merhaba, ben Mikey! Yeni başlıyorsan üstteki “Öğren” sekmesine bak.");
    const ex = C.exercises.EXERCISES.find(e => e.id === place.exercise);
    if (ex) openExercise(ex);
    if ($("view-" + place.view)) show(place.view);
    document.body.dataset.ready = "1";
  });
})(this);
