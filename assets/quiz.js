// Multiple-choice "learn it by heart" engine. Question banks are loaded as plain scripts that push onto
// window.QUIZ_BANKS = [{ id, title, short, questions: [{ id, sec, q, a, d: [3 wrong], why }] }], so the pages
// also work when opened straight from disk. Options are shuffled every time; a wrong answer comes back 3–5
// questions later; a question is "mastered" after 2 correct answers in a row. Progress is kept in localStorage.
(function () {
  const root = document.getElementById('quiz');
  if (!root) return;
  const MASTER = 2;
  const MATH = { delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }], throwOnError: false };
  const render = (el) => { if (window.renderMathInElement) window.renderMathInElement(el, MATH); };
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  };
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const big = (s) => String(s).split('\\(').join('\\(\\displaystyle ');
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

  const banks = window.QUIZ_BANKS || [];
  const all = [], prog = {};
  for (const b of banks) {
    prog[b.id] = ls.get('mcq:' + b.id, {});
    ls.set('mcq:' + b.id + ':n', b.questions.length);
    for (const q of b.questions) all.push(Object.assign({ key: b.id + '/' + q.id, bank: b }, q));
  }
  const P = (q) => (prog[q.bank.id][q.id] = prog[q.bank.id][q.id] || { s: 0, r: 0, w: 0 });
  const mastered = (q) => P(q).s >= MASTER;
  const save = (bank) => ls.set('mcq:' + bank.id, prog[bank.id]);
  const mixed = () => banks.length > 1;
  const groupOf = (q) => (mixed() ? q.bank.short : q.sec || 'General');
  const key = root.dataset.key || 'quiz';
  let queue = [], cur = null, answered = false, sess = null;
  let opts = Object.assign({ mode: 'learn', n: 20, secs: null }, ls.get('mcq-opts:' + key, {}));

  function setup() {
    cur = null;
    const groups = [...new Set(all.map(groupOf))];
    if (!opts.secs || !opts.secs.every((s) => groups.includes(s))) opts.secs = groups.slice();
    const nM = all.filter(mastered).length, nMiss = all.filter((q) => P(q).w > 0 && !mastered(q)).length;
    root.innerHTML = `
    <div class="card qz-setup">
      <div class="qz-mast"><div class="qz-bar"><i style="width:${(100 * nM / all.length).toFixed(1)}%"></i></div>
        <span><b>${nM}</b> / ${all.length} mastered</span></div>
      <p class="small">A question counts as mastered after ${MASTER} correct answers in a row. Wrong answers come back later in the round until you get them right.</p>
      <div class="qz-lbl">Mode</div>
      <div class="qz-seg" data-k="mode">
        <button data-v="learn">Learn <small>not-yet-mastered first</small></button>
        <button data-v="missed">Missed <small>${nMiss} you got wrong</small></button>
        <button data-v="all">Everything <small>shuffled</small></button>
      </div>
      <div class="qz-lbl">Questions per round</div>
      <div class="qz-seg" data-k="n">
        <button data-v="10">10</button><button data-v="20">20</button><button data-v="40">40</button><button data-v="0">All</button>
      </div>
      <details class="qz-secs"${groups.length > 1 ? '' : ' hidden'}><summary>${mixed() ? 'Topics' : 'Sections'} (<span id="qzSecN"></span>)</summary>
        <div class="chips">${groups.map((g) => `<label><input type="checkbox" value="${esc(g)}"${opts.secs.includes(g) ? ' checked' : ''}> ${g}</label>`).join('')}</div>
        <div class="row"><button type="button" id="qzAllS">All</button><button type="button" id="qzNoS">None</button></div>
      </details>
      <div class="row"><button class="primary" id="qzGo">Start round</button><span class="small" id="qzAvail"></span>
        <button class="qz-reset" id="qzReset" title="Forget all progress for this quiz">Reset progress</button></div>
    </div>`;
    render(root);
    const sync = () => {
      root.querySelectorAll('.qz-seg').forEach((s) => s.querySelectorAll('button').forEach((b) => b.classList.toggle('on', String(opts[s.dataset.k]) === b.dataset.v)));
      const n = root.querySelector('#qzSecN'); if (n) n.textContent = `${opts.secs.length} of ${groups.length}`;
      const pool = choosePool();
      root.querySelector('#qzAvail').textContent = pool.length ? `${Math.min(pool.length, opts.n || pool.length)} questions this round` : 'Nothing to ask in this mode';
      root.querySelector('#qzGo').disabled = !pool.length;
      ls.set('mcq-opts:' + key, opts);
    };
    root.querySelectorAll('.qz-seg button').forEach((b) => b.addEventListener('click', () => {
      const k = b.parentElement.dataset.k; opts[k] = k === 'n' ? +b.dataset.v : b.dataset.v; sync();
    }));
    const boxes = [...root.querySelectorAll('.qz-secs input')];
    boxes.forEach((c) => c.addEventListener('change', () => { opts.secs = boxes.filter((x) => x.checked).map((x) => x.value); sync(); }));
    const setAll = (v) => { boxes.forEach((x) => (x.checked = v)); opts.secs = v ? groups.slice() : []; sync(); };
    root.querySelector('#qzAllS').onclick = () => setAll(true);
    root.querySelector('#qzNoS').onclick = () => setAll(false);
    root.querySelector('#qzGo').onclick = start;
    root.querySelector('#qzReset').onclick = (e) => {
      const b = e.currentTarget;
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to reset'; return; }
      for (const bk of banks) { prog[bk.id] = {}; save(bk); }
      setup();
    };
    sync();
  }

  function choosePool() {
    let pool = all.filter((q) => opts.secs.includes(groupOf(q)));
    if (opts.mode === 'missed') pool = pool.filter((q) => P(q).w > 0 && !mastered(q));
    return pool;
  }

  function start() {
    let pool = shuffle(choosePool());
    if (opts.mode === 'learn') pool.sort((x, y) => (mastered(x) - mastered(y)) || (P(x).s - P(y).s));
    if (opts.n) pool = pool.slice(0, opts.n);
    queue = pool.slice();
    sess = { total: pool.length, first: 0, done: 0, missed: new Set(), seen: new Set() };
    next();
  }

  function next() {
    if (!queue.length) return finish();
    cur = queue.shift(); answered = false;
    const options = shuffle([{ t: cur.a, ok: true }, ...cur.d.map((t) => ({ t, ok: false }))]);
    const retry = sess.seen.has(cur.key);
    root.innerHTML = `
    <div class="qz-top"><div class="qz-bar"><i style="width:${(100 * sess.done / sess.total).toFixed(1)}%"></i></div>
      <span class="small">${sess.done} / ${sess.total} cleared${queue.length ? ` · ${queue.length + 1} to go` : ''}</span>
      <button id="qzQuit">End round</button></div>
    <div class="card qz-q">
      <div class="tag">${groupOf(cur)}${retry ? ' · <span class="qz-again">again</span>' : ''}${mastered(cur) ? ' · <span class="qz-m">mastered</span>' : ''}</div>
      <div class="qz-stem">${cur.q}</div>
      <div class="qz-opts">${options.map((o, i) => `<button class="qz-opt" data-ok="${o.ok ? 1 : 0}"><span class="qz-k">${'ABCD'[i]}</span><span class="qz-t">${big(o.t)}</span></button>`).join('')}</div>
      <div id="qzFb"></div>
    </div>
    <p class="small qz-keys">Keys: 1–4 or A–D to answer, Enter for the next question.</p>`;
    render(root);
    root.querySelectorAll('.qz-opt').forEach((b) => b.addEventListener('click', () => choose(b)));
    root.querySelector('#qzQuit').onclick = finish;
    sess.seen.add(cur.key);
  }

  function choose(btn) {
    if (answered) return;
    answered = true;
    const ok = btn.dataset.ok === '1', p = P(cur), firstTime = !sess.missed.has(cur.key);
    root.querySelectorAll('.qz-opt').forEach((b) => {
      b.disabled = true;
      if (b.dataset.ok === '1') b.classList.add('ok'); else if (b === btn) b.classList.add('no');
    });
    if (ok) { p.r++; p.s++; sess.done++; if (firstTime) sess.first++; }
    else {
      p.w++; p.s = 0; sess.missed.add(cur.key);
      queue.splice(Math.min(queue.length, 3 + Math.floor(Math.random() * 3)), 0, cur);
    }
    save(cur.bank);
    const fb = root.querySelector('#qzFb');
    fb.innerHTML = `<div class="qz-fb ${ok ? 'g' : 'b'}"><b>${ok ? (p.s === MASTER ? 'Correct ✓ Mastered!' : 'Correct ✓') : 'Not this one ✗ It will come back in a moment.'}</b>
      ${cur.why ? `<div class="qz-why">${cur.why}</div>` : ''}</div>
      <div class="row"><button class="primary" id="qzNext">${queue.length ? 'Next question →' : 'Finish round'}</button></div>`;
    render(fb);
    const nb = root.querySelector('#qzNext'); nb.onclick = next; nb.focus({ preventScroll: true });
    fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function finish() {
    const missed = all.filter((q) => sess && sess.missed.has(q.key));
    const nM = all.filter(mastered).length;
    cur = null;
    root.innerHTML = `
    <div class="card qz-end">
      <h2>Round done</h2>
      <p class="qz-big"><b>${sess.first}</b> / ${sess.total} right first time</p>
      <div class="qz-mast"><div class="qz-bar"><i style="width:${(100 * nM / all.length).toFixed(1)}%"></i></div><span><b>${nM}</b> / ${all.length} mastered overall</span></div>
      ${missed.length ? `<h3>Worth another look (${missed.length})</h3><ol class="qz-rev">${missed.map((q) => `<li><div>${q.q}</div><div class="qz-ans">✓ ${q.a}</div></li>`).join('')}</ol>` : '<p>Clean round, nothing missed.</p>'}
      <div class="row"><button class="primary" id="qzAgain">New round</button>${missed.length ? '<button id="qzMiss">Drill the missed ones</button>' : ''}<button id="qzMenu">Options</button></div>
    </div>`;
    render(root);
    root.querySelector('#qzAgain').onclick = start;
    root.querySelector('#qzMenu').onclick = setup;
    const m = root.querySelector('#qzMiss');
    if (m) m.onclick = () => { queue = shuffle(missed); sess = { total: missed.length, first: 0, done: 0, missed: new Set(), seen: new Set() }; next(); };
    window.scrollTo({ top: root.offsetTop - 20, behavior: 'smooth' });
  }

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !cur || !root.querySelector('.qz-q')) return;
    const k = e.key.toLowerCase(), i = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
    if (!answered && i >= 0) { const b = root.querySelectorAll('.qz-opt')[i]; if (b) { e.preventDefault(); choose(b); } }
    else if (answered && (k === 'enter' || k === ' ')) { e.preventDefault(); next(); }
  });

  if (!all.length) root.innerHTML = '<div class="card">Could not load the questions.</div>';
  else if (window.renderMathInElement) setup();
  else window.addEventListener('load', setup);
})();
