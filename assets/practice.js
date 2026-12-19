// Practice engine + helpers shared by the topic practice pages.
// A page defines GENS = { id: { name, gen() -> {statement, svg, answers:[{label,type:'num'|'ang'|'sel',value,unit,options}], hint, link:[href,text], solution} } }
// and calls Practice.start(GENS, 'storage-key').
const T = String.raw;
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const S3 = Math.sqrt(3);
const sg = (x, n = 3) => Number(Number(x).toPrecision(n));
const deg = (x) => x * Math.PI / 180;
const rad2deg = (x) => x * 180 / Math.PI;
function texNum(x, sig = 3) {
  if (x === 0) return '0';
  let e = Math.floor(Math.log10(Math.abs(x)));
  if (e >= -2 && e <= 4) return String(Number(x.toPrecision(sig)));
  let m = Number((x / Math.pow(10, e)).toPrecision(sig));
  if (Math.abs(m) >= 10) { m /= 10; e += 1; m = Number(m.toPrecision(sig)); }
  return `${m}\\times10^{${e}}`;
}
function parseNum(s) {
  if (s == null) return NaN;
  s = String(s).trim().replace(/−/g, '-').replace(/\s/g, '').replace(/[×x\*]10\^?\(?(-?\d+)\)?/i, 'e$1');
  if (/^[-+]?\d*\.?\d+\/[-+]?\d*\.?\d+$/.test(s)) { const [a, b] = s.split('/'); return parseFloat(a) / parseFloat(b); }
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
  return parseFloat(s);
}
// tiny complex-number kit for phasor problems
const Cx = {
  c: (re, im = 0) => ({ re, im }),
  pol: (m, dg) => ({ re: m * Math.cos(deg(dg)), im: m * Math.sin(deg(dg)) }),
  add: (a, b) => ({ re: a.re + b.re, im: a.im + b.im }),
  sub: (a, b) => ({ re: a.re - b.re, im: a.im - b.im }),
  mul: (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }),
  div: (a, b) => { const d = b.re * b.re + b.im * b.im; return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d }; },
  conj: (a) => ({ re: a.re, im: -a.im }),
  abs: (a) => Math.hypot(a.re, a.im),
  ang: (a) => rad2deg(Math.atan2(a.im, a.re)),
  sc: (a, k) => ({ re: a.re * k, im: a.im * k }),
  par: (a, b) => Cx.div(Cx.mul(a, b), Cx.add(a, b)),
  tex: (a, n = 3) => { const r = sg(a.re, n), i = sg(a.im, n); return `${r}${i < 0 ? '-' : '+'}j${Math.abs(i)}`; },
  ptex: (a, n = 3) => `${sg(Cx.abs(a), n)}\\angle ${sg(Cx.ang(a), n)}^\\circ`,
};
const MATH = { delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }], throwOnError: false };
function renderMath(el) { if (window.renderMathInElement) window.renderMathInElement(el, MATH); }

const Practice = {
  start(GENS, KEY) {
    const chipsEl = document.getElementById('chips'), probEl = document.getElementById('prob'), scoreEl = document.getElementById('score');
    const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
    let enabled = store.get(KEY + 'enabled', Object.keys(GENS)).filter((x) => GENS[x]);
    let score = store.get(KEY + 'score', { right: 0, tried: 0 });
    for (const [id, g] of Object.entries(GENS)) {
      const l = document.createElement('label');
      l.innerHTML = `<input type="checkbox" ${enabled.includes(id) ? 'checked' : ''}> ${g.name}`;
      l.querySelector('input').onchange = (e) => { enabled = e.target.checked ? [...enabled, id] : enabled.filter((x) => x !== id); store.set(KEY + 'enabled', enabled); };
      chipsEl.appendChild(l);
    }
    const showScore = () => { scoreEl.innerHTML = `Score: <b>${score.right}</b> / ${score.tried} first-try correct`; };
    showScore();
    document.getElementById('resetScore').onclick = () => { score = { right: 0, tried: 0 }; store.set(KEY + 'score', score); showScore(); };

    let cur = null, counted = false, lastId = null;
    function newProblem() {
      const pool = enabled.length ? enabled : Object.keys(GENS);
      let id = pick(pool); if (pool.length > 1 && id === lastId) id = pick(pool); lastId = id;
      cur = GENS[id].gen(); cur.name = GENS[id].name; counted = false;
      probEl.innerHTML = `<div class="tag">${cur.name}</div>
      <p>${cur.statement}</p>${cur.svg || ''}
      <div id="ans">${cur.answers.map((a, i) => `<div class="ansrow"><label>${a.label}</label>${
        a.type === 'sel' ? `<select data-i="${i}"><option value="">choose…</option>${a.options.map((o) => `<option>${o}</option>`).join('')}</select>`
          : `<input type="text" data-i="${i}" autocomplete="off" inputmode="decimal"> <span class="unit">${a.unit || ''}</span>`}</div>`).join('')}</div>
      <div class="row"><button class="primary" id="check">Check</button><button id="hintB">Hint</button><button id="solB">Show solution</button><button id="next">Next problem ↻</button></div>
      <div class="feedback" id="fb"></div><div id="extra"></div>`;
      renderMath(probEl);
      probEl.querySelector('#check').onclick = check;
      probEl.querySelector('#next').onclick = newProblem;
      probEl.querySelector('#hintB').onclick = () => { const x = document.getElementById('extra'); x.innerHTML = `<div class="hint"><b>Hint:</b> ${cur.hint}<br><a href="${cur.link[0]}" target="_blank">Revise: ${cur.link[1]} ↗</a></div>`; renderMath(x); };
      probEl.querySelector('#solB').onclick = () => {
        if (!counted) { counted = true; score.tried++; store.set(KEY + 'score', score); showScore(); }
        const x = document.getElementById('extra');
        x.innerHTML = `<div class="sol"><b>Worked solution</b>${cur.solution}<a href="${cur.link[0]}" target="_blank">Revise: ${cur.link[1]} ↗</a></div>`; renderMath(x);
      };
      probEl.querySelectorAll('input').forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); }));
      const f = probEl.querySelector('input,select'); if (f) f.focus({ preventScroll: true });
    }
    function close(a, v) {
      if (a.type === 'ang') { const d = ((v - a.value) % 360 + 540) % 360 - 180; return Math.abs(d) <= 1.5; }
      if (a.value === 0) return Math.abs(v) < 1e-3;
      return Math.abs(v - a.value) <= Math.max(0.02 * Math.abs(a.value), 1e-12);
    }
    function check() {
      let all = true, blank = false;
      probEl.querySelectorAll('[data-i]').forEach((el) => {
        const a = cur.answers[+el.dataset.i]; let ok;
        if (a.type === 'sel') { ok = el.value === a.value; if (!el.value) blank = true; }
        else { const v = parseNum(el.value); if (el.value.trim() === '') blank = true; ok = !isNaN(v) && close(a, v); }
        el.classList.toggle('ok', ok); el.classList.toggle('no', !ok); all = all && ok;
      });
      const fb = document.getElementById('fb');
      if (blank && !all) { fb.className = 'feedback b'; fb.textContent = 'Fill in every box first.'; return; }
      if (!counted) { counted = true; score.tried++; if (all) score.right++; store.set(KEY + 'score', score); showScore(); }
      if (all) { fb.className = 'feedback g'; fb.textContent = 'Correct ✓  Open the solution to compare your method, or hit Next.'; }
      else { fb.className = 'feedback b'; fb.textContent = 'Not quite. Red boxes are wrong. Try again, use the Hint, or open the solution.'; }
    }
    document.getElementById('newBtn').onclick = newProblem;
    window.addEventListener('load', newProblem);
  },
};
