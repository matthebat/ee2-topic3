// Shared behaviour for every page: left-edge topic rail, "Why" on/off switch, wide tables scroll in their own box.
// Each page's <body> carries data-root (relative path to the site root), and on topic pages data-topic + data-page.
(function () {
  const TOPICS = [
    { n: '3A', slug: 'topic3a', title: 'Three-Phase Systems: Definitions' },
    { n: '3B', slug: 'topic3b', title: 'Three-Phase Systems: Power & PF Correction' },
  ];
  const PAGES = [['index.html', 'Lecture & tutorial'], ['practice.html', 'Practice problems'], ['quiz.html', 'Quiz (MCQ)']];
  const mem = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  };

  document.addEventListener('DOMContentLoaded', () => {
    const b = document.body, root = b.dataset.root || './', cur = b.dataset.topic || '', page = b.dataset.page || '';

    // ---------- sidebar ----------
    const sb = document.createElement('div');
    sb.id = 'sb';
    sb.innerHTML = `
      <div class="sb-rail">
        <a class="sb-home" href="${root}index.html" title="All topics">EE2</a>
        ${TOPICS.map((t) => `<a class="sb-badge${t.slug === cur ? ' on' : ''}" href="${root}${t.slug}/index.html" title="Topic ${t.n}: ${t.title}">${t.n}</a>`).join('')}
        <a class="sb-badge" href="${root}quiz.html" title="Mixed quiz" style="border-radius:10px;font-size:.7rem">MIX</a>
      </div>
      <div class="sb-panel">
        <h4><a href="${root}index.html" style="text-decoration:none;color:inherit">EE2 · Topic 3</a></h4>
        <p class="small">Three-phase power systems</p>
        ${TOPICS.map((t) => `<div class="sb-t"><span>${t.n}</span>${t.title}</div>` +
          PAGES.map(([p, l]) => `<a class="sb-sub${t.slug === cur && p === page ? ' on' : ''}" href="${root}${t.slug}/${p}">${l}</a>`).join('')).join('')}
        <div class="sb-t"><span>★</span>Both topics</div>
        <a class="sb-sub${!cur && page === 'quiz' ? ' on' : ''}" href="${root}quiz.html">Mixed quiz (3A + 3B)</a>
      </div>
      <button class="sb-mbtn" type="button">Topics</button>`;
    b.prepend(sb);
    b.classList.add('has-sb');
    sb.querySelector('.sb-mbtn').onclick = () => sb.classList.toggle('open');
    document.addEventListener('click', (e) => { if (!sb.contains(e.target)) sb.classList.remove('open'); });

    // ---------- wide tables ----------
    document.querySelectorAll('table').forEach((tb) => {
      if (tb.parentElement.classList.contains('tbl')) return;
      const box = document.createElement('div'); box.className = 'tbl';
      tb.replaceWith(box); box.appendChild(tb);
    });

    // ---------- Why on/off ----------
    const whys = document.querySelectorAll('.why');
    const nav = document.querySelector('nav');
    if (whys.length && nav) {
      const html = document.documentElement;
      whys.forEach((w) => { const li = w.closest('li'); if (li) li.classList.add('has-why'); });
      const pill = document.createElement('a');
      pill.className = 'why-pill'; pill.setAttribute('role', 'button'); pill.tabIndex = 0;
      const paint = () => {
        const off = html.classList.contains('why-off');
        pill.classList.toggle('on', !off);
        pill.textContent = off ? 'Why: off' : 'Why: on';
        pill.title = off ? 'Show the explanation under every step (or tap a step to peek)' : 'Hide the step explanations';
      };
      const flip = (e) => {
        e.preventDefault();
        const off = !html.classList.contains('why-off');
        html.classList.toggle('why-off', off);
        mem.set('whyOff', off ? '1' : '0');
        document.querySelectorAll('li.peek').forEach((li) => li.classList.remove('peek'));
        paint();
      };
      pill.addEventListener('click', flip);
      pill.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') flip(e); });
      nav.insertBefore(pill, nav.firstChild);
      paint();
      document.addEventListener('click', (e) => {
        if (!html.classList.contains('why-off')) return;
        if (e.target.closest('a, button, input, select, summary, label')) return;
        const li = e.target.closest('li.has-why');
        if (li && !window.getSelection().toString()) li.classList.toggle('peek');
      });
    }

    // ---------- quiz progress badges on the home page ----------
    document.querySelectorAll('[data-mcq]').forEach((el) => {
      const id = el.dataset.mcq;
      let p = {}; try { p = JSON.parse(mem.get('mcq:' + id) || '{}'); } catch (e) { /* ignore */ }
      const n = +mem.get('mcq:' + id + ':n') || 0;
      const m = Object.values(p).filter((x) => x.s >= 2).length;
      if (n) el.textContent = `${m}/${n}`;
    });
  });
})();
