# chartie

A flowchart app for students to learn and practise algorithms in IT classes. The interface is in Turkish. It runs in the browser on a computer, or as a Windows 10/11 program with no installation and no internet connection.

## Use it online

**[chartie.ahmo.dev](https://chartie.ahmo.dev)** is the same app in a computer's browser. It does not support phones: they show a note asking for a computer.

- Drawings and progress stay in that browser on that computer. They are not uploaded anywhere.
- *Kaydet* downloads the drawing as a `.chartie` file, and *Aç* opens it on another computer or in the Windows program.
- The internet is needed to open the page, not to keep working in it. For computers without internet, download the program.

## Download

For Windows 10/11. No GitHub account needed. Both run without installation or internet:

| File | Use it when |
| --- | --- |
| [**chartie.exe**](https://github.com/ahmojunior/chartie/releases/latest/download/chartie.exe) | You want one file to download and run. It unpacks itself on every launch, so it starts more slowly. |
| [**chartie.zip**](https://github.com/ahmojunior/chartie/releases/latest/download/chartie.zip) | The computer is used again and again. Extract it once and run `chartie.exe` in the folder; it starts faster. |

The files are not code-signed, so Windows may ask for confirmation the first time (*Ek bilgi → Yine de çalıştır*).

## Features

- **Two ways to draw**, chosen in *Ayarlar* (settings):
  - *Otomatik yerleşim:* add shapes with the **+** on an arrow or drag them onto it. Layout and arrows are automatic, so every diagram is well formed.
  - *Serbest çizim:* place shapes anywhere and connect them yourself, as on paper.
- **Shapes** follow the Turkish high school IT textbook: start/end, input, process, output, decision, loop, predefined process and connector.
- **Run it:** step by step or at three speeds, with the current shape highlighted, a screen for input and output, a variable table, and Mikey explaining what just happened.
- **İzleme tablosu** (trace table): each step of the run is a row with what was done, the value of every variable and what was printed. Values set in that step are highlighted. Click a row, or move with the arrow keys, to go back to that step: its shape lights up in the diagram. Open it with the button next to *Değişkenler* or with F9.
- **Öğren:** short lessons with Mikey and quick quizzes.
- **Örnekler:** ready diagrams for sequential, decision, loop and array programs.
- **Alıştırmalar:** tasks checked automatically by running the student's diagram with several inputs.
- Undo/redo, autosave, light and dark themes, and `.chartie` files.

## Writing inside the shapes

| Shape | Examples |
| --- | --- |
| Veri Girişi (input) | `puan` · `"Puanını giriniz", puan` · `a, b` · a plain sentence such as `Puanını giriniz.` (see below) |
| İşlem (process) | `toplam = a + b` · `i++` · `alan = k * k` · `d = dizi(5)` · plain Turkish such as `Hamuru yoğur.` (shown, not computed) |
| Yazdırma (output) | `"Toplam: ", toplam` |
| Karar (decision) | `puan < 70` · `a = b veya a = 0` · `sayi mod 2 = 0` |
| Döngü (loop) | `i < 11 i++` · `i >= 2 i -= 2` · `tahmin != gizli` |

An input shape may hold only the sentence, as in the textbook. The first time the diagram is run or checked, chartie asks which variable the value goes into and completes the shape: `Puanını giriniz.` becomes `"Puanını giriniz.", puan`.

Decimals can be written with a comma or a dot: `fiyat * 0,2`, `x > 2.5`. Where commas separate values, in arrays and in `rastgele(a, b)`, they always separate: `[2,5]` has two elements, so write `[2.5, 3]` there. Elsewhere `2,5` is one number, while `2, 5` with a space and `1,2,3` are separate values.

A loop checks its condition, runs the body, then applies the step (`i++`) and checks again. So `i = 1` followed by `i < 11 i++` prints 1 to 10.

Operators: `+ - * / mod ^`, `= != <> < > <= >=`, `ve veya değil`. Functions: `karekök`, `mutlak`, `yuvarla`, `tam`, `rastgele(a, b)`, `uzunluk`, `dizi(n)`. Array indexes start at 0.

The *predefined process* shape is a descriptive step: it does not call a sub-diagram yet.

## Development

Needs Node.js 22.

```bash
npm install
npm start         # run the app
npm test          # core tests
npm run test:web  # the web version in a real browser (Chrome, or Edge with BROWSER=msedge)
npm run dist      # build dist/chartie.exe and dist/chartie.zip
```

GitHub Actions builds both on every push and opens them on Windows to check that they start. Builds of `main` are also published as releases.

The web version is `app/` itself, with no build step. Every push is checked in Chrome, and `main` is published to GitHub Pages (`.github/workflows/web.yml`). `window.chartieNative` exists only in the desktop app; without it, `app.js` saves by downloading and behaves as a browser tab.

The app is plain HTML, CSS and JavaScript (`app/`) inside a small Electron shell (`electron/`), with no framework or bundler. `app/js/lang.js` parses the text in the shapes (no `eval`), `model.js` holds the diagram, `interpreter.js` runs it, `trace.js` keeps the steps for the trace table and `layout.js` places it.

## Credits

Mikey comes from [capi](https://github.com/ahmojunior/capi). Fonts: Work Sans, Bricolage Grotesque and Caveat (SIL Open Font License, see `app/fonts/`). Licensed under AGPL-3.0.
