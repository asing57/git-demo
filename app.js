/* IPO Signal Desk — prototype UI. Vanilla JS, no build step. */
{
const D = window.DATA;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ld = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } };
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- dates & numbers ---------- */
const pd = s => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const pdt = s => { const d = pd(s); const [h, mi] = (s.slice(11) || '00:00').split(':').map(Number); d.setHours(h, mi); return d; };
const TODAY = pd(D.ASOF), NOW = pdt(D.ASOF);
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const fD = d => `${WD[d.getDay()]} ${d.getDate()} ${MO[d.getMonth()]}`;
const fT = s => { if (!s) return '—'; const d = pdt(s); return `${d.getDate()} ${MO[d.getMonth()]} ${s.slice(11, 16)}`; };
const ageH = s => (NOW - pdt(s)) / 36e5;
const ago = s => { const h = ageH(s); if (h < 1) return 'under an hour ago'; if (h < 36) return `${Math.round(h)} h ago`; return `${Math.round(h / 24)} days ago`; };
const inr = (n, dp = 0) => Number(n).toLocaleString('en-IN', { maximumFractionDigits: dp, minimumFractionDigits: 0 });
const cr = n => `₹${inr(n, n < 100 ? 1 : 0)} Cr`;
const pct = (x, dp = 1) => `${(x * 100).toFixed(dp)}%`;
const times = x => `${x >= 100 ? inr(x, 0) : x.toFixed(1)}×`;
const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
const nowStamp = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/* ---------- state ---------- */
let role = ld('isd.role', 'viewer');
const roleName = { viewer: 'Investor', analyst: 'Analyst', admin: 'Product owner' };
let watch = ld('isd.watch', { aravali: { gmp: true, sub: true, dates: true, docs: false, gmpPct: 10 } });
let alertPref = ld('isd.alertpref', { mode: 'digest', qf: '22:00', qt: '07:00' });
let brief = ld('isd.brief', { opt: true, last3: '210', time: '08:00', tz: 'Asia/Kolkata', freq: 'open', sec: { open: true, soon: true, changes: true, review: true }, watchOnly: false, consentAt: '2026-12-02 18:42' });
let res = ld('isd.res', {});
let ops = ld('isd.ops', [['2026-12-12 06:00', 'System', 'Tanvi Textiles GMP marked stale (no update in 36 h)'], ['2026-12-12 09:12', 'System', 'Kaveri Agro GMP conflict detected: IPO Premium ₹9 vs Chittorgarh ₹14']]);
let refresh = ld('isd.refresh', {});
let jobs = ld('isd.jobs', clone(D.failures));
let flt = 'all', q = '';

const CRIT = [
  { id: 'growth', name: 'Revenue growth, CAGR FY24–FY26', cls: 'Fact', w: 15, op: '>=', th: 12, unit: '%', req: true, on: true },
  { id: 'margin', name: 'PAT margin, FY26', cls: 'Fact', w: 15, op: '>=', th: 8, unit: '%', req: true, on: true },
  { id: 'lev', name: 'Debt to net worth, latest', cls: 'Fact', w: 10, op: '<=', th: 0.8, unit: '×', req: false, on: true },
  { id: 'cash', name: 'Cash conversion, CFO ÷ EBITDA FY26', cls: 'Fact', w: 10, op: '>=', th: 0.6, unit: '×', req: false, on: true },
  { id: 'val', name: 'Issue P/E ÷ peer median P/E', cls: 'Estimate', w: 20, op: '<=', th: 1.0, unit: '×', req: true, on: true },
  { id: 'fresh', name: 'Fresh issue share of offer', cls: 'Fact', w: 10, op: '>=', th: 40, unit: '%', req: false, on: true },
  { id: 'qib', name: 'QIB subscription, latest', cls: 'Fact', w: 15, op: '>=', th: 2, unit: '×', req: false, on: true },
  { id: 'gmp', name: 'GMP implied premium', cls: 'Sentiment', w: 5, op: '>=', th: 10, unit: '%', req: false, on: false }
];
let fw = ld('isd.fw', {
  status: 'draft', version: 0,
  draft: { criteria: clone(CRIT), review: 70, watch: 50, minCov: 70 },
  pub: null,
  audit: [
    ['2026-12-02 11:20', 'Analyst', 'Created framework draft with 8 criteria'],
    ['2026-12-09 16:05', 'Analyst', 'Valuation weight 15 → 20'],
    ['2026-12-09 16:06', 'Analyst', 'GMP criterion switched off: sentiment input, excluded by default']
  ]
});
const saveFw = () => sv('isd.fw', fw);

// apply analyst conflict resolutions to the dataset
for (const ipo of D.ipos) {
  const r = res[ipo.id];
  if (!r || !ipo.gmp.alt.length) continue;
  const g = ipo.gmp;
  if (r.choice === 'alt') { const a = g.alt[0]; g.alt = [{ s: g.now.s, v: g.now.v, t: g.now.t }]; g.now = D.F(a.v, a.s, a.t, 'unofficial', { resolved: r }); }
  else if (r.choice === 'main') g.now = { ...g.now, st: 'unofficial', resolved: r };
  else g.now = { ...g.now, resolved: r };
}

const byId = id => D.ipos.find(i => i.id === id);
function stat(ipo) {
  const d = ipo.dates, o = pd(d.open), c = pd(d.close), l = pd(d.list);
  if (TODAY < o) return { k: 'up', t: 'Upcoming', n: `Opens ${fD(o)}` };
  if (TODAY <= c) return { k: 'open', t: 'Open', n: `Closes ${fD(c)}` };
  if (TODAY < l) return { k: 'closed', t: 'Closed', n: `Lists ${fD(l)}` };
  return { k: 'listed', t: 'Listed', n: `Listed ${fD(l)}` };
}

/* ---------- provenance registry + value renderer ---------- */
let P = [];
const ST = {
  verified: 'Verified against the cited source.',
  estimated: 'Estimated or derived from cited inputs. See method.',
  unofficial: 'Unofficial grey-market report. Not regulated, not verified, changes often and can be wrong.',
  stale: 'Older than the freshness limit for this field. May be out of date.',
  conflict: 'Sources disagree. All reports are shown and none is treated as verified.',
  unavailable: 'Not available yet.'
};
function V(f, text, label, ipo) {
  const i = P.push({ f, text, label, ipo }) - 1;
  if (!f || f.st === 'unavailable') return `<button class="v" data-i="${i}" aria-label="${esc(label)}: unavailable, show details"><span class="na">${esc(f?.short || 'Unavailable')}</span><i class="dot d-unavailable"></i></button>`;
  return `<button class="v" data-i="${i}" aria-label="${esc(label)}: ${esc(text)}, ${f.st}, show source"><span>${esc(text)}</span><i class="dot d-${f.st}"></i></button>`;
}
function Vcalc(text, label, ipo, inputs, note, st = 'estimated') {
  const i = P.push({ f: { st, s: 'calc', t: D.ASOF, note }, text, label, ipo, inputs }) - 1;
  return `<button class="v" data-i="${i}" aria-label="${esc(label)}: ${esc(text)}, show inputs"><span>${esc(text)}</span><i class="dot d-${st}"></i></button>`;
}
const srcLink = id => { const s = D.sources[id]; if (!s) return ''; return s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name); };

function openDrawer(html) { $('#dpane').innerHTML = `<button class="x" data-close aria-label="Close">×</button>` + html; $('#drawer').classList.add('on'); $('#dpane .x').focus(); }
function closeDrawer() { $('#drawer').classList.remove('on'); }
function showProv(i) {
  const p = P[i]; if (!p) return;
  const f = p.f || { st: 'unavailable' }, ipo = p.ipo ? byId(p.ipo) : null, s = D.sources[f.s];
  let h = `<h2 id="dtitle">${esc(p.label)}</h2>${ipo ? `<p class="mute">${esc(ipo.name)}</p>` : ''}`;
  h += `<p class="big" style="margin:14px 0">${f.st === 'unavailable' ? '<span class="na">Unavailable</span>' : esc(p.text)}</p>`;
  h += `<p><i class="dot d-${f.st}"></i> <b>${f.st[0].toUpperCase() + f.st.slice(1)}.</b> ${ST[f.st]}</p>`;
  if (f.st === 'unavailable') {
    h += `<div class="warn gr"><b>Why:</b> ${esc(f.why || 'No permitted source has reported this value.')}<br><b>Connection needed:</b> ${esc(f.need || 'A permitted, documented data source.')}</div>`;
  } else {
    h += `<dl class="kv"><dt>Source</dt><dd>${srcLink(f.s) || '—'}</dd><dt>Source type</dt><dd>${esc(s?.kind || '—')}</dd><dt>Retrieved</dt><dd>${fT(f.t)}</dd><dt>Age at snapshot</dt><dd>${f.t ? ago(f.t) : '—'}</dd></dl>`;
  }
  if (f.note) h += `<p class="small" style="margin-top:12px"><b>Method:</b> ${esc(f.note)}</p>`;
  if (p.inputs) h += `<h3 style="margin-top:18px">Inputs</h3><ul class="list">${p.inputs.map(x => `<li>${esc(x[0])}: <b>${esc(x[1])}</b> <span class="src">· ${esc(D.sources[x[2]]?.name || x[2])}${x[3] ? ', ' + fT(x[3]) : ''}</span></li>`).join('')}</ul>`;
  if (f.resolved) h += `<div class="warn am">Conflict resolved by ${esc(f.resolved.by)} at ${fT(f.resolved.at)}: ${esc(f.resolved.label)}. Note: “${esc(f.resolved.note)}”</div>`;
  if (ipo && p.f === ipo.gmp.now && ipo.gmp.alt.length) h += `<h3 style="margin-top:18px">Other reports</h3><ul class="list">${ipo.gmp.alt.map(a => `<li>₹${a.v} <span class="src">· ${esc(D.sources[a.s].name)}, ${fT(a.t)}</span></li>`).join('')}</ul>`;
  const raw = { ...f }; delete raw.resolved;
  h += `<details style="margin-top:18px"><summary>Raw record</summary><p class="small mute">Raw source records are stored apart from normalised values. Sample shown.</p><pre class="small">${esc(JSON.stringify({ field: p.label, ipo: p.ipo, ...raw }, null, 2))}</pre></details>`;
  openDrawer(h);
}

/* ---------- metrics & review framework ---------- */
function metrics(ipo) {
  const f = ipo.fin, m = {};
  m.cagr = (f.rev[2] / f.rev[0]) ** 0.5 - 1;
  m.margin = f.pat[2] / f.rev[2];
  m.de = f.debt[3] / f.nw[3];
  m.cash = f.cfo[2] / f.ebitda[2];
  m.pe = ipo.mcap.v ? ipo.mcap.v / f.pat[2] : null;
  m.peRel = m.pe && ipo.peerPE.v ? m.pe / ipo.peerPE.v : null;
  m.fresh = ipo.size.v ? ipo.fresh.v / ipo.size.v : null;
  const qr = ipo.sub?.rows.find(r => r[0] === 'QIB'); m.qib = qr ? qr[1] : null;
  const rr = ipo.sub?.rows.find(r => /Retail|Individual/.test(r[0])); m.retail = rr ? rr[1] : null;
  m.gmpPct = ipo.gmp.now.v != null && ipo.band.v && ['unofficial', 'stale'].includes(ipo.gmp.now.st) ? ipo.gmp.now.v / ipo.band.v[1] : null;
  return m;
}
function metric(id, ipo) {
  const m = metrics(ipo), f = ipo.fin, s = f.s, t = f.t;
  switch (id) {
    case 'growth': return { v: m.cagr * 100, x: pct(m.cagr), in: [['Revenue FY24', cr(f.rev[0]), s, t], ['Revenue FY26', cr(f.rev[2]), s, t]] };
    case 'margin': return { v: m.margin * 100, x: pct(m.margin), in: [['PAT FY26', cr(f.pat[2]), s, t], ['Revenue FY26', cr(f.rev[2]), s, t]] };
    case 'lev': return { v: m.de, x: m.de.toFixed(2) + '×', in: [['Borrowings H1 FY27', cr(f.debt[3]), s, t], ['Net worth H1 FY27', cr(f.nw[3]), s, t]] };
    case 'cash': return { v: m.cash, x: m.cash.toFixed(2) + '×', in: [['Operating cash flow FY26', cr(f.cfo[2]), s, t], ['EBITDA FY26', cr(f.ebitda[2]), s, t]] };
    case 'val': return m.peRel == null ? { v: null, why: ipo.mcap.why || 'Market cap unavailable' } : { v: m.peRel, x: m.peRel.toFixed(2) + '×', in: [['Issue P/E at upper band', m.pe.toFixed(1) + '×', 'calc', ipo.mcap.t], ['Post-issue market cap (est.)', cr(ipo.mcap.v), 'calc', ipo.mcap.t], ['PAT FY26', cr(f.pat[2]), s, t], ['Peer median P/E (est.)', ipo.peerPE.v.toFixed(1) + '×', ipo.peerPE.s, ipo.peerPE.t]] };
    case 'fresh': return { v: m.fresh * 100, x: pct(m.fresh, 0), in: [['Fresh issue', cr(ipo.fresh.v), ipo.fresh.s, ipo.fresh.t], ['Total issue', cr(ipo.size.v), ipo.size.s, ipo.size.t]] };
    case 'qib': return m.qib == null ? { v: null, why: 'Bidding not started' } : { v: m.qib, x: times(m.qib), in: [[`QIB subscription (${ipo.sub.label})`, times(m.qib), ipo.sub.s, ipo.sub.asof]] };
    case 'gmp': return m.gmpPct == null ? { v: null, why: 'No usable GMP (missing, conflicting or unavailable)' } : { v: m.gmpPct * 100, x: pct(m.gmpPct), in: [['GMP (unofficial)', '₹' + ipo.gmp.now.v, ipo.gmp.now.s, ipo.gmp.now.t], ['Upper price band', '₹' + ipo.band.v[1], ipo.band.s, ipo.band.t]] };
  }
}
const OUT = {
  Review: ['Review', 'Meets most configured criteria. Worth a full reading of the offer document.'],
  Watch: ['Watch', 'Meets some criteria. Keep an eye on new data before forming a view.'],
  Further: ['Further research', 'Key required data is missing or coverage is too low to assess.'],
  None: ['No current view', 'Meets few configured criteria. No view is offered.']
};
function assess(ipo, cfg) {
  let wAll = 0, wHave = 0, got = 0, missReq = [];
  const rows = cfg.criteria.filter(c => c.on).map(c => {
    const r = metric(c.id, ipo); wAll += c.w;
    if (r.v == null) { if (c.req) missReq.push(c.name); return { c, r, s: null }; }
    let s;
    if (c.op === '>=') s = r.v >= c.th ? 1 : r.v >= c.th * 0.8 ? 0.5 : 0;
    else s = r.v <= c.th ? 1 : r.v <= c.th * 1.2 ? 0.5 : 0;
    wHave += c.w; got += c.w * s;
    return { c, r, s };
  });
  const score = wHave ? Math.round(got / wHave * 100) : 0, cov = wAll ? Math.round(wHave / wAll * 100) : 0;
  let o = 'None';
  if (missReq.length || cov < cfg.minCov) o = 'Further';
  else if (score >= cfg.review) o = 'Review';
  else if (score >= cfg.watch) o = 'Watch';
  return { rows, score, cov, o, missReq };
}
const outChip = o => `<span class="out ${o}">${OUT[o][0]}</span>`;

/* ---------- small renderers ---------- */
const chip = s => `<span class="chip ${s.k}">${s.t}</span>`;
function bandText(ipo) { return ipo.band.v ? `₹${ipo.band.v[0]}–${ipo.band.v[1]}` : ''; }
function gmpCell(ipo) {
  const g = ipo.gmp.now;
  if (g.st === 'unavailable') return V(g, '', 'GMP', ipo.id);
  const m = metrics(ipo);
  const p = m.gmpPct != null ? ` <span class="small mute">(${pct(m.gmpPct)})</span>` : '';
  return V(g, '₹' + g.v, 'GMP (unofficial)', ipo.id) + p;
}
function subCell(ipo) {
  if (!ipo.sub) return `<span class="na">From opening day</span>`;
  return Vcalc(times(ipo.sub.total), 'Total subscription', ipo.id, [[`Total (${ipo.sub.label})`, times(ipo.sub.total), ipo.sub.s, ipo.sub.asof]], `Exchange bid data, ${ipo.sub.label}`, 'verified') + `<div class="src">${esc(ipo.sub.label)} · ${fT(ipo.sub.asof)}</div>`;
}
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 3200); }
const isWatched = id => !!watch[id];
const starBtn = ipo => `<button class="star" data-star="${ipo.id}" aria-pressed="${isWatched(ipo.id)}" aria-label="${isWatched(ipo.id) ? 'Remove from' : 'Add to'} watchlist: ${esc(ipo.short)}">${isWatched(ipo.id) ? '★' : '☆'}</button>`;

/* ---------- views ---------- */
function vDashboard() {
  const L = D.ipos.map(i => ({ i, s: stat(i) }));
  const open = L.filter(x => x.s.k === 'open').sort((a, b) => pd(a.i.dates.close) - pd(b.i.dates.close));
  const up = L.filter(x => x.s.k === 'up' && (pd(x.i.dates.open) - TODAY) / 864e5 <= 7);
  const await_ = L.filter(x => x.s.k === 'closed');
  const flags = D.ipos.reduce((n, i) => n + [i.band, i.lot, i.size, i.mcap, i.anchor, i.gmp.now].filter(f => ['stale', 'conflict', 'unavailable'].includes(f.st)).length, 0);
  const first = open[0];
  const title = open.length ? `${words[open.length]} IPO${open.length > 1 ? 's' : ''} open now; ${first.i.short} closes ${WDL[pd(first.i.dates.close).getDay()]}` : 'No IPOs open today';
  const pub = fw.pub;
  const shown = L.filter(x => (flt === 'all' || (flt === 'closed' ? ['closed', 'listed'].includes(x.s.k) : x.s.k === flt)) && (!q || (x.i.name + x.i.sector + x.i.board).toLowerCase().includes(q.toLowerCase())));
  const rows = shown.map(({ i, s }) => `
    <tr class="row" data-go="${i.id}">
      <td>${starBtn(i)}</td>
      <td class="co"><a href="#ipo-${i.id}">${esc(i.short)}</a><div class="src">${esc(i.board)} · ${esc(i.sector)}</div></td>
      <td>${chip(s)}<div class="src">${s.n}</div></td>
      <td>${i.band.v ? V(i.band, bandText(i), 'Price band', i.id) : V({ ...i.band, short: 'Awaited' }, '', 'Price band', i.id)}<div class="src">${i.lot.v ? `Lot ${i.lot.v} · min ₹${inr(i.lot.v * i.band.v[1])}` : 'Lot with band'}</div></td>
      <td class="n">${V(i.size, cr(i.size.v), 'Issue size', i.id)}</td>
      <td>${gmpCell(i)}</td>
      <td>${subCell(i)}</td>
      <td>${pub ? outChip(assess(i, pub).o) : '<span class="small mute">Not published</span>'}</td>
    </tr>`).join('');
  // key dates
  const ev = [];
  for (const i of D.ipos) for (const [k, lab] of [['open', 'opens'], ['close', 'closes'], ['allot', 'allotment'], ['list', 'lists']]) { const d = pd(i.dates[k]); const dd = (d - TODAY) / 864e5; if (dd >= 0 && dd <= 12) ev.push([d, i, lab]); }
  ev.sort((a, b) => a[0] - b[0]);
  const byDay = []; for (const e of ev) { const last = byDay[byDay.length - 1]; if (last && +last[0] === +e[0]) last[1].push(e); else byDay.push([e[0], [e]]); }
  const tr = trackStats();
  return `
  <section class="hero band"><div class="wrap">
    <h1>${esc(title)}</h1>
    <p class="lede">${up.length ? `${words[up.length]} more open in the next seven days. ` : ''}Every figure links to its source and time. Grey market premium is shown as an unofficial report, never as a fact.</p>
    <div class="figs">
      <div><b>${open.length}</b><span>Open now</span></div>
      <div><b>${up.length}</b><span>Opening within 7 days</span></div>
      <div><b>${await_.length}</b><span>Awaiting listing</span></div>
      <div><b>${flags}</b><span>Values flagged stale, conflicting or missing</span></div>
    </div>
  </div></section>
  <div class="wrap">
    <section class="sec">
      <header><h2>Active and recent IPOs</h2>
        <div class="pill-row">
          <div class="seg" role="group" aria-label="Filter by status">${[['all', 'All'], ['open', 'Open'], ['up', 'Upcoming'], ['closed', 'Closed and listed']].map(([k, t]) => `<button data-flt="${k}" aria-pressed="${flt === k}">${t}</button>`).join('')}</div>
          <input type="search" id="q" placeholder="Search company or sector" value="${esc(q)}" aria-label="Search IPOs">
        </div>
      </header>
      <div class="scroll"><table class="stack">
        <thead><tr><th><span class="mute" aria-label="Watch">★</span></th><th>Company</th><th>Status</th><th>Price band</th><th class="n">Issue size</th><th>GMP, unofficial</th><th>Subscription</th><th>Review</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="8" class="mute">No IPOs match this filter.</td></tr>`}</tbody>
      </table></div>
      ${pub ? '' : `<p class="small mute">Review outcomes are not published: the review framework is awaiting approval by the product owner. Data and research notes are shown in the meantime.</p>`}
    </section>
    <div class="grid g32 sec">
      <section class="card"><header><h3>What changed since yesterday</h3><span class="src">Snapshot ${fT(D.ASOF)}</span></header>
        <ul class="list">${D.changes.map(c => `<li><a href="#ipo-${c[0]}"><b>${esc(byId(c[0]).short)}</b></a> ${c[1] === 'conflict' ? '<i class="dot d-conflict"></i>' : c[1] === 'stale' ? '<i class="dot d-stale"></i>' : c[1] === 'gmp' ? '<i class="dot d-unofficial"></i>' : '<i class="dot d-verified"></i>'} ${esc(c[2])}<div class="src">${esc(c[3])} · ${fT(c[4])}</div></li>`).join('')}</ul>
      </section>
      <section class="card"><header><h3>Key dates, next 12 days</h3></header>
        <ul class="list">${byDay.map(([d, es]) => `<li><b>${fD(d)}</b>${+d === +TODAY ? ' <span class="chip">Today</span>' : ''}<div class="small">${es.map(e => `<a href="#ipo-${e[1].id}">${esc(e[1].short)}</a> ${e[2]}`).join(' · ')}</div></li>`).join('')}</ul>
      </section>
    </div>
    <section class="card sec" style="background:var(--mist);border-color:transparent">
      <div class="grid g2" style="align-items:center">
        <div><h2>How reliable is GMP?</h2><p>Across ${tr.n} sample listings, the last reported GMP missed the actual listing price by <b>${tr.mae.toFixed(1)}%</b> on average, and called the direction right ${tr.dir} times out of ${tr.n}.</p></div>
        <div><a class="btn" href="#track-record">See the GMP track record</a></div>
      </div>
    </section>
  </div>`;
}

function steps(ipo) {
  const L = [['open', 'Opens'], ['close', 'Closes'], ['allot', 'Allotment'], ['refund', 'Refunds and demat credit'], ['list', 'Listing']];
  let nowSet = false;
  return `<div class="steps" aria-label="Issue timeline">${L.map(([k, t]) => { const d = pd(ipo.dates[k]); let c = d < TODAY ? 'done' : ''; if (!c && !nowSet) { c = 'now'; nowSet = true; } return `<div class="${c}"><b>${t}</b>${fD(d)}${c === 'now' ? ' · next' : ''}</div>`; }).join('')}</div>`;
}

function vIpo(id) {
  const ipo = byId(id); if (!ipo) return `<div class="wrap band"><h1>IPO not found</h1><p><a href="#dashboard">Back to dashboard</a></p></div>`;
  const s = stat(ipo), m = metrics(ipo), f = ipo.fin;
  const band = ipo.band.v ? V(ipo.band, bandText(ipo), 'Price band', id) : V(ipo.band, '', 'Price band', id);
  const minInv = ipo.band.v && ipo.lot.v ? Vcalc(`₹${inr(ipo.lot.v * ipo.band.v[1])}`, 'Minimum investment', id, [['Lot size', ipo.lot.v + ' shares', ipo.lot.s, ipo.lot.t], ['Upper price band', '₹' + ipo.band.v[1], ipo.band.s, ipo.band.t]], 'One lot × upper price band', 'verified') : V(NA2('Needs price band and lot'), '', 'Minimum investment', id);
  const sp = ipo.split.v;
  return `
  <section class="hero band"><div class="wrap">
    <p style="margin:0 0 12px"><a href="#dashboard" style="color:#fff">← All IPOs</a></p>
    <div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:flex-start">
      <div><h1>${esc(ipo.name)}</h1>
        <p class="lede">${esc(ipo.board)} · ${esc(ipo.exch)} · ${esc(ipo.sector)} · <b>${s.t}</b>, ${s.n[0].toLowerCase() + s.n.slice(1)}</p></div>
      <button class="btn" data-star="${ipo.id}" aria-pressed="${isWatched(id)}" style="background:#fff;color:#0b0b10;border-color:#fff">${isWatched(id) ? '★ Watching' : '☆ Add to watchlist'}</button>
    </div>
    ${steps(ipo)}
  </div></section>
  <div class="wrap">
    <div class="grid g2 sec">
      <section class="card"><header><h3>Issue details</h3><span class="src">Offer document and exchange notices</span></header>
        <dl class="kv">
          <dt>Price band</dt><dd>${band}</dd>
          <dt>Lot size</dt><dd>${ipo.lot.v ? V(ipo.lot, ipo.lot.v + ' shares', 'Lot size', id) : V(ipo.lot, '', 'Lot size', id)}</dd>
          <dt>Minimum investment</dt><dd>${minInv}</dd>
          <dt>Issue size</dt><dd>${V(ipo.size, cr(ipo.size.v), 'Issue size', id)}</dd>
          <dt>Fresh issue</dt><dd>${V(ipo.fresh, cr(ipo.fresh.v), 'Fresh issue', id)}</dd>
          <dt>Offer for sale</dt><dd>${V(ipo.ofs, cr(ipo.ofs.v), 'Offer for sale', id)}</dd>
          <dt>Reservation</dt><dd>${V(ipo.split, Object.entries(sp).map(([k, v]) => `${k} ${v}%`).join(' · '), 'Reservation', id)}</dd>
          <dt>Anchor investors</dt><dd>${ipo.anchor.v ? V(ipo.anchor, cr(ipo.anchor.v), 'Anchor allocation', id) : V({ ...ipo.anchor, short: 'Awaited' }, '', 'Anchor allocation', id)}</dd>
          <dt>Post-issue market cap</dt><dd>${ipo.mcap.v ? V(ipo.mcap, cr(ipo.mcap.v), 'Post-issue market cap', id) : V({ ...ipo.mcap, short: 'Needs price band' }, '', 'Post-issue market cap', id)}</dd>
          <dt>Lead managers</dt><dd class="small">${esc(ipo.lead)}</dd>
          <dt>Registrar</dt><dd class="small">${esc(ipo.registrar)}</dd>
        </dl>
        ${s.k === 'closed' ? `<div class="warn gr">Allotment is finalised on ${fD(pd(ipo.dates.allot))}. Check your status on the registrar's site with your own PAN; IPO Signal Desk never asks for your PAN.</div>` : ''}
      </section>
      ${gmpCard(ipo)}
    </div>
    <div class="grid g2 sec">
      ${subCard(ipo)}
      ${reviewCard(ipo)}
    </div>
    ${finCard(ipo, m)}
    ${summaryCard(ipo)}
    <div class="grid g2 sec">
      ${allotCard(ipo, m)}
      ${healthCard(ipo)}
    </div>
  </div>`;
}
const NA2 = why => ({ v: null, st: 'unavailable', why, need: 'Inputs above' });

let sparks = [];
function gmpCard(ipo) {
  const g = ipo.gmp, n = g.now, id = ipo.id, m = metrics(ipo);
  let body;
  if (n.st === 'unavailable') {
    body = `<p class="big na" style="font-size:28px">No GMP reported</p><div class="warn gr">${esc(n.why)}. ${esc(n.need)}.</div>`;
  } else {
    const est = m.gmpPct != null && n.st === 'unofficial' ? Vcalc(`₹${inr(ipo.band.v[1] + n.v)}`, 'Estimated listing price (from GMP)', id, [['Upper price band', '₹' + ipo.band.v[1], ipo.band.s, ipo.band.t], ['GMP (unofficial)', '₹' + n.v, n.s, n.t]], 'Upper band + GMP. Arithmetic on an unofficial input; not a forecast.') : null;
    const why = n.st === 'conflict' ? 'Not calculated: sources disagree.' : n.st === 'stale' ? 'Not calculated: GMP is stale.' : '';
    sparks.push(g.hist);
    body = `<div style="display:flex;gap:28px;flex-wrap:wrap;align-items:flex-end">
        <div><div class="small mute">Latest reported</div><div class="big">${V(n, '₹' + n.v, 'GMP (unofficial)', id)}</div></div>
        <div><div class="small mute">Implied premium</div><div style="font-size:22px;font-weight:600">${m.gmpPct != null && n.st !== 'conflict' ? Vcalc(pct(m.gmpPct), 'Implied premium', id, [['GMP (unofficial)', '₹' + n.v, n.s, n.t], ['Upper price band', '₹' + ipo.band.v[1], ipo.band.s, ipo.band.t]], 'GMP ÷ upper band') : '<span class="na">—</span>'}</div></div>
        <div><div class="small mute">Est. listing price</div><div style="font-size:22px;font-weight:600">${est || `<span class="na small">${why}</span>`}</div></div>
      </div>
      ${g.alt.length ? `<p class="small" style="margin-top:10px">Also reported: ${g.alt.map(a => `₹${a.v} on ${esc(D.sources[a.s].name)}, ${fT(a.t)}`).join('; ')}.</p>` : ''}
      ${g.hist.length > 1 ? `<svg class="spark" data-k="${sparks.length - 1}" height="120" width="100%" role="img" aria-label="GMP history: ${g.hist.map(h => h[0] + ' ₹' + h[1]).join(', ')}"></svg>` : ''}
      ${ipo.listing ? `<div class="warn gr">Listed at ${V(ipo.listing.price, '₹' + ipo.listing.price.v, 'Listing price', id)}. Last GMP implied ₹${ipo.band.v[1] + n.v}, so the listing came in ${pct((ipo.listing.price.v - (ipo.band.v[1] + n.v)) / (ipo.band.v[1] + n.v))} versus that estimate. Last close ${V(ipo.listing.last, '₹' + ipo.listing.last.v, 'Last close', id)}.</div>` : ''}`;
  }
  return `<section class="card"><header><h3>Grey market premium</h3><span class="chip unoff">Unofficial</span></header>
    ${body}
    <div class="warn">GMP is an informal, unregulated quote from grey-market dealers. It is not published by any exchange, can be thin or manipulated, and often differs from the listing price. ${ipo.board.startsWith('SME') ? '<b>SME issues trade thinly; treat GMP as especially unreliable.</b>' : ''}</div>
  </section>`;
}

function subCard(ipo) {
  const sb = ipo.sub;
  if (!sb) return `<section class="card"><header><h3>Subscription</h3></header><p class="big na" style="font-size:28px">Bidding not started</p><div class="warn gr">Category-wise figures appear from the opening day, ${fD(pd(ipo.dates.open))}. Source needed: exchange bid data (NSE/BSE), refreshed every 15 minutes in bidding hours.</div></section>`;
  const mx = Math.max(...sb.rows.map(r => r[1]));
  return `<section class="card"><header><h3>Subscription</h3><span class="src">${esc(sb.label)} · as of ${fT(sb.asof)} · ${srcLink(sb.s)}</span></header>
    <div style="display:flex;gap:28px;align-items:flex-end;margin-bottom:16px;flex-wrap:wrap"><div><div class="small mute">Total</div><div class="big">${Vcalc(times(sb.total), 'Total subscription', ipo.id, [[`Total (${sb.label})`, times(sb.total), sb.s, sb.asof]], 'Exchange consolidated bid data', 'verified')}</div></div><div><div class="small mute">Applications</div><div style="font-size:22px;font-weight:600">${sb.apps} lakh</div></div></div>
    <div class="bars">${sb.rows.map(r => `<div class="bar"><span>${esc(r[0])}</span><span class="track"><i style="width:${Math.max(1, r[1] / mx * 100)}%"></i></span><b>${times(r[1])}</b></div>`).join('')}</div>
    <p class="small mute" style="margin-top:12px">Times subscribed by shares bid, against shares offered in each category, excluding the anchor portion.</p>
  </section>`;
}

function breakdown(ipo, a) {
  return `<div class="scroll"><table class="stack"><thead><tr><th>Criterion</th><th>Value</th><th>Threshold</th><th>Result</th></tr></thead><tbody>${a.rows.map(({ c, r, s }) => `<tr><td>${esc(c.name)}<div class="src">${c.cls}${c.req ? ' · required' : ''} · weight ${c.w}</div></td><td>${r.v == null ? `<span class="na small">${esc(r.why || 'Missing')}</span>` : Vcalc(r.x, c.name, ipo.id, r.in, `Criterion of the review framework (${c.cls.toLowerCase()} input)`, c.cls === 'Fact' ? 'verified' : c.cls === 'Sentiment' ? 'unofficial' : 'estimated')}</td><td>${c.op === '>=' ? '≥' : '≤'} ${c.th}${c.unit}</td><td>${s == null ? '<span class="mute">Excluded</span>' : s === 1 ? '<b style="color:var(--gdeep)">Meets</b>' : s === 0.5 ? '<b style="color:var(--amber)">Near</b>' : '<b style="color:var(--red)">Misses</b>'}</td></tr>`).join('')}</tbody></table></div>`;
}
function reviewCard(ipo) {
  const pub = fw.pub;
  if (pub) {
    const a = assess(ipo, pub);
    return `<section class="card"><header><h3>Review assessment</h3><span class="src">Framework v${pub.version}, approved ${fT(pub.at)}</span></header>
      <div style="display:flex;gap:28px;align-items:flex-end;flex-wrap:wrap"><div><div class="small mute">Outcome</div><div class="big">${outChip(a.o)}</div></div><div><div class="small mute">Criteria score</div><div style="font-size:22px;font-weight:600">${a.score}/100</div></div><div><div class="small mute">Data coverage</div><div style="font-size:22px;font-weight:600">${a.cov}%</div></div></div>
      <p class="small">${OUT[a.o][1]}${a.missReq.length ? ' Missing: ' + esc(a.missReq.join(', ')) + '.' : ''}</p>
      ${breakdown(ipo, a)}
      <p class="small mute">A rules-based screen against criteria set by the product owner. Not a recommendation, not a forecast of returns, and not personalised advice.</p></section>`;
  }
  if (role === 'viewer') return `<section class="card"><header><h3>Review assessment</h3></header><p class="big" style="font-size:28px">${outChip('None')}</p><p>The review framework is awaiting approval. Until it is approved, IPO Signal Desk shows the data and research notes only and does not label any IPO.</p><p class="small mute">Switch the role to Analyst at the top to see the draft preview.</p></section>`;
  const a = assess(ipo, fw.draft);
  return `<section class="card" style="border-style:dashed"><header><h3>Review assessment</h3><span class="chip closed">Draft preview, hidden from investors</span></header>
    <div style="display:flex;gap:28px;align-items:flex-end;flex-wrap:wrap"><div><div class="small mute">Draft outcome</div><div class="big">${outChip(a.o)}</div></div><div><div class="small mute">Criteria score</div><div style="font-size:22px;font-weight:600">${a.score}/100</div></div><div><div class="small mute">Data coverage</div><div style="font-size:22px;font-weight:600">${a.cov}%</div></div></div>
    <p class="small">${OUT[a.o][1]}${a.missReq.length ? ' Missing: ' + esc(a.missReq.join(', ')) + '.' : ''}</p>
    ${breakdown(ipo, a)}
    <p class="small"><a href="#framework">Edit or submit the framework</a></p></section>`;
}

function finCard(ipo, m) {
  const f = ipo.fin, P4 = f.periods;
  const mg = (a, b) => a.map((x, k) => pct(x / b[k]));
  const row = (lab, arr, fmt = x => inr(x, Math.abs(x) < 100 ? 1 : 0)) => `<tr><td>${lab}</td>${arr.map(x => `<td class="n"${typeof x === 'number' && x < 0 ? ' style="color:var(--red)"' : ''}>${typeof x === 'number' ? fmt(x) : x}</td>`).join('')}</tr>`;
  const de = f.debt.map((x, k) => (x / f.nw[k]).toFixed(2) + '×');
  const mx = Math.max(...f.rev);
  const fsrc = { v: 1, s: f.s, t: f.t, st: 'verified', note: f.ref };
  return `<section class="card sec"><header><h3>Fundamentals</h3><span class="src">₹ crore · restated, consolidated · ${V(fsrc, f.ref, 'Financial statements', ipo.id)}</span></header>
    <div class="grid g32">
      <div class="scroll"><table><thead><tr><th>Period</th>${P4.map(p => `<th class="n">${p}</th>`).join('')}</tr></thead><tbody>
        ${row('Revenue', f.rev)}${row('EBITDA', f.ebitda)}${row('EBITDA margin', mg(f.ebitda, f.rev))}${row('Profit after tax', f.pat)}${row('PAT margin', mg(f.pat, f.rev))}${row('Net worth', f.nw)}${row('Total borrowings', f.debt)}${row('Debt to net worth', de)}${row('Operating cash flow', f.cfo)}
      </tbody></table><p class="small mute">H1 FY27 covers six months to 30 Sep 2026 and is not comparable with full years.</p></div>
      <div>
        <h4 style="margin:0 0 10px">Revenue and profit</h4>
        <div class="bars">${P4.map((p, k) => `<div class="bar"><span>${p}</span><span class="track"><i style="width:${f.rev[k] / mx * 100}%"></i></span><b>${inr(f.rev[k])}</b></div><div class="bar small"><span class="mute">PAT</span><span class="track"><i class="alt" style="width:${Math.max(0.5, f.pat[k] / mx * 100)}%"></i></span><b>${inr(f.pat[k], 1)}</b></div>`).join('')}</div>
        <h4 style="margin:18px 0 6px">Valuation context</h4>
        <dl class="kv">
          <dt>Issue P/E at upper band, FY26</dt><dd>${m.pe ? Vcalc(m.pe.toFixed(1) + '×', 'Issue P/E', ipo.id, [['Post-issue market cap (est.)', cr(ipo.mcap.v), 'calc', ipo.mcap.t], ['PAT FY26', cr(f.pat[2]), f.s, f.t]], 'Post-issue market cap ÷ FY26 PAT') : '<span class="na">Needs price band</span>'}</dd>
          <dt>Peer median P/E</dt><dd>${V(ipo.peerPE, ipo.peerPE.v.toFixed(1) + '×', 'Peer median P/E', ipo.id)}</dd>
          <dt>Revenue CAGR FY24–FY26</dt><dd>${pct(m.cagr)}</dd>
        </dl>
      </div>
    </div>
  </section>`;
}

function summaryCard(ipo) {
  const S = ipo.summary, E = ipo.evidence;
  const ids = Object.keys(E);
  const li = arr => `<ul class="list">${arr.map(([t, ev]) => `<li>${esc(t)}<span class="ev">${ev.map(e => `<button data-ev="${e}" aria-label="Show evidence ${ids.indexOf(e) + 1}">E${ids.indexOf(e) + 1}</button>`).join('')}</span></li>`).join('')}</ul>`;
  return `<section class="card sec"><header><h3>Research summary</h3><span class="src">Analyst interpretation of cited evidence (sample) · not verified fact</span></header>
    <div class="sumgrid">
      <div><h4>Strengths</h4>${li(S.strengths)}</div>
      <div><h4>Risks</h4>${li(S.risks)}</div>
      <div><h4>Notable changes</h4>${li(S.changes)}</div>
      <div><h4>Unanswered questions</h4>${li(S.questions)}</div>
    </div>
    <h4 style="margin:20px 0 6px">Evidence</h4>
    <ol class="list small" id="evlist">${ids.map((k, n) => `<li class="ev-item" id="ev-${k}"><b>E${n + 1}</b> ${esc(E[k][0])} <span class="src">· ${srcLink(E[k][1])}, retrieved ${fT(E[k][2])}</span></li>`).join('')}</ol>
  </section>`;
}

function allotCard(ipo, m) {
  if (m.retail == null) return `<section class="card"><header><h3>Retail allotment odds</h3></header><p class="na">Available once bidding starts.</p><p class="small mute">Uses the retail category subscription to estimate the chance that one application receives a lot.</p></section>`;
  const p = Math.min(1, 1 / m.retail);
  return `<section class="card"><header><h3>Retail allotment odds</h3><span class="chip">Rough estimate</span></header>
    <p>At ${times(m.retail)} retail subscription (${esc(ipo.sub.label)}), roughly <b>1 in ${Math.max(1, Math.round(m.retail))}</b> minimum applications would get a lot.</p>
    <label class="field"><span>Separate applications in your family (one per PAN)</span><input type="number" id="pans" min="1" max="10" value="1" inputmode="numeric"></label>
    <p class="big" id="odds" data-p="${p}">${pct(p, 0)}</p><p class="small mute" id="oddsl">Chance that at least one application is allotted.</p>
    <p class="small mute">Assumes a lottery among oversubscribed minimum-lot applications. Real odds are often higher because many apply for several lots. Applying for more lots does not raise the retail lottery chance. ${ipo.board.startsWith('SME') ? 'SME rules differ.' : ''}</p>
  </section>`;
}

function fieldsOf(ipo) { return [['Price band', ipo.band], ['Lot size', ipo.lot], ['Issue size', ipo.size], ['Anchor allocation', ipo.anchor], ['Market cap', ipo.mcap], ['Peer P/E', ipo.peerPE], ['GMP', ipo.gmp.now], ['Subscription', ipo.sub ? { st: 'verified', s: ipo.sub.s, t: ipo.sub.asof } : { st: 'unavailable' }], ['Financials', { st: 'verified', s: ipo.fin.s, t: ipo.fin.t }]]; }
function healthCard(ipo) {
  return `<section class="card"><header><h3>Data health</h3><span class="src">Checked at snapshot ${fT(D.ASOF)}</span></header>
    <ul class="list">${fieldsOf(ipo).map(([n, f]) => `<li style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><span><i class="dot d-${f.st}"></i> ${n}</span><span class="src">${f.st}${f.t ? ` · ${esc(D.sources[f.s]?.name || '')} · ${ago(f.t)}` : ''}</span></li>`).join('')}</ul>
  </section>`;
}

/* ---------- watchlist ---------- */
function vWatch() {
  const W = D.ipos.filter(i => watch[i.id]), others = D.ipos.filter(i => !watch[i.id]);
  const alerts = D.changes.filter(c => watch[c[0]]);
  return `<div class="wrap band">
    <h1>Watchlist</h1><p class="mute">${W.length ? `Following ${words[W.length].toLowerCase()} IPO${W.length > 1 ? 's' : ''}. Choose which changes alert you and when.` : 'You are not following any IPOs yet.'}</p>
    <div class="grid g32 sec">
      <div class="grid">${W.map(i => { const w = watch[i.id], s = stat(i); return `<section class="card"><header><h3><a href="#ipo-${i.id}" style="color:inherit">${esc(i.name)}</a></h3>${chip(s)}</header>
        <p class="small mute">${s.n} · ${i.band.v ? bandText(i) : 'Band awaited'} · GMP ${gmpCell(i)} · Subscription ${i.sub ? times(i.sub.total) : '—'}</p>
        <div class="grid g2" style="gap:4px 20px">
          ${[['gmp', 'GMP moves'], ['sub', 'Subscription updates'], ['dates', 'Key dates: open, close, allotment, listing'], ['docs', 'New filings and addenda']].map(([k, t]) => `<label class="chk"><input type="checkbox" data-wa="${i.id}" data-k="${k}" ${w[k] ? 'checked' : ''}> ${t}</label>`).join('')}
        </div>
        <label class="field" style="max-width:320px;margin-top:6px"><span>Alert when GMP moves by at least</span><select data-wa="${i.id}" data-k="gmpPct">${[5, 10, 20, 30].map(n => `<option value="${n}" ${w.gmpPct === n ? 'selected' : ''}>${n}% of the last alerted value</option>`).join('')}</select></label>
        <button class="btn" data-star="${i.id}">Stop following</button>
      </section>`; }).join('') || `<section class="card"><p>Add IPOs with the star on the dashboard, or below.</p></section>`}
      ${others.length ? `<section class="card"><h3>Add to watchlist</h3><div class="pill-row">${others.map(i => `<button class="btn" data-star="${i.id}">+ ${esc(i.short)}</button>`).join('')}</div></section>` : ''}
      </div>
      <div class="grid" style="align-content:start">
        <section class="card"><h3>Delivery</h3>
          <label class="chk"><input type="radio" name="am" value="instant" ${alertPref.mode === 'instant' ? 'checked' : ''}> In-app as they happen</label>
          <label class="chk"><input type="radio" name="am" value="digest" ${alertPref.mode === 'digest' ? 'checked' : ''}> Bundle into the daily WhatsApp briefing</label>
          <div class="grid g2" style="gap:10px;margin-top:8px"><label class="field"><span>Quiet from</span><input type="time" id="qf" value="${alertPref.qf}"></label><label class="field"><span>Until</span><input type="time" id="qt" value="${alertPref.qt}"></label></div>
          <p class="small mute">No alerts during quiet hours; they wait for the next briefing.</p>
        </section>
        <section class="card"><h3>Recent alerts</h3><ul class="list">${alerts.map(c => `<li><b>${esc(byId(c[0]).short)}</b>: ${esc(c[2])}<div class="src">${esc(c[3])} · ${fT(c[4])}</div></li>`).join('') || '<li class="mute">No alerts for followed IPOs.</li>'}</ul></section>
      </div>
    </div>
  </div>`;
}

/* ---------- WhatsApp briefing ---------- */
function briefText() {
  const d = TODAY, L = D.ipos.filter(i => !brief.watchOnly || watch[i.id]);
  const open = L.filter(i => stat(i).k === 'open'), soon = L.filter(i => stat(i).k === 'up');
  const out = [`*IPO Signal Desk · ${fD(d)}*`, `_Sample data. GMP is unofficial and can be wrong. Not investment advice._`, ''];
  const g = i => { const n = i.gmp.now; if (n.st === 'unavailable') return 'GMP: not reported'; const m = metrics(i); const tag = n.st === 'conflict' ? `conflicting reports (₹${[n.v, ...i.gmp.alt.map(a => a.v)].join(' / ₹')})` : n.st === 'stale' ? `₹${n.v}, stale` : `₹${n.v}${m.gmpPct != null ? ` (${pct(m.gmpPct)})` : ''}`; return `GMP ${tag} · ${D.sources[n.s].name}, ${fT(n.t)} · unofficial`; };
  if (brief.sec.open) {
    out.push('*Open now*');
    if (!open.length) out.push('None today.');
    for (const i of open) {
      out.push(`• *${i.short}* (${i.board}) closes ${fD(pd(i.dates.close))}`);
      out.push(`  ${bandText(i)} · lot ${i.lot.v} (₹${inr(i.lot.v * i.band.v[1])}) · ${cr(i.size.v)}`);
      if (i.sub) out.push(`  Subscribed ${times(i.sub.total)}, retail ${times(metrics(i).retail)} (${i.sub.label}, ${fT(i.sub.asof)})`);
      out.push(`  ${g(i)}`);
    }
    out.push('');
  }
  if (brief.sec.soon && soon.length) {
    out.push('*Opening soon*');
    for (const i of soon) out.push(`• *${i.short}* opens ${fD(pd(i.dates.open))} · ${i.band.v ? `${bandText(i)}, lot ${i.lot.v}` : 'price band awaited'} · ${cr(i.size.v)}${i.size.st === 'estimated' ? ' (indicative)' : ''}`);
    out.push('');
  }
  if (brief.sec.changes) {
    out.push('*What changed*');
    for (const c of D.changes.filter(c => !brief.watchOnly || watch[c[0]]).slice(0, 4)) out.push(`• ${byId(c[0]).short}: ${c[2]} (${c[3]})`);
    out.push('');
  }
  if (brief.sec.review) {
    out.push('*Worth reviewing*');
    if (!fw.pub) out.push('Review outcomes are not published yet; the framework is awaiting approval.');
    else {
      const R = L.filter(i => ['open', 'up'].includes(stat(i).k)).map(i => [i, assess(i, fw.pub)]).filter(x => x[1].o === 'Review');
      if (!R.length) out.push('No open or upcoming IPO meets the published criteria today.');
      for (const [i] of R) out.push(`• *${i.short}*: ${i.summary.strengths[0][0]}\n  Risk: ${i.summary.risks[0][0]}`);
    }
    out.push('');
  }
  out.push('Full research and sources: https://app.example.in/ipo', 'Reply STOP to unsubscribe.');
  return out.join('\n');
}
function waFmt(t) { return esc(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/_([^_\n]+)_/g, '<i>$1</i>'); }
function vBrief() {
  const tzs = [['Asia/Kolkata', 'India (IST)'], ['Asia/Dubai', 'Dubai (GST)'], ['Asia/Singapore', 'Singapore (SGT)'], ['Europe/London', 'London (GMT/BST)'], ['America/New_York', 'New York (ET)']];
  return `<div class="wrap band">
    <h1>Daily WhatsApp briefing</h1>
    <p class="mute" style="max-width:68ch">A short message at the time you choose: what is open, what closes soon, latest GMP with its timestamp, and what changed. Opt-in only; reply STOP or switch it off here at any time.</p>
    <div class="warn am" style="max-width:780px"><b>Delivery is not connected in this prototype.</b> Sending needs the WhatsApp Business Platform (directly or through an authorised provider), an approved message template and a verified sender number. Nothing is sent from here; the preview shows exactly what would go out.</div>
    <div class="grid g2 sec" style="align-items:start">
      <section class="card"><h3>Your briefing</h3>
        <label class="chk"><input type="checkbox" id="b-opt" ${brief.opt ? 'checked' : ''}> <span>I agree to receive a daily IPO briefing on WhatsApp from IPO Signal Desk. I can opt out any time by replying STOP.</span></label>
        <p class="small mute">${brief.opt ? `Consent recorded ${fT(brief.consentAt)} (sample).` : 'No consent recorded. No messages will be sent.'}</p>
        <label class="field"><span>WhatsApp number</span><input type="tel" id="b-ph" inputmode="tel" autocomplete="tel" placeholder="${brief.last3 ? '+91 ••••• •' + esc(brief.last3) + ' (saved)' : '+91 98765 43210'}"></label>
        <p class="small mute" style="margin-top:-6px">Stored encrypted on the server in production. This prototype keeps only the last three digits.</p>
        <div class="grid g2" style="gap:10px"><label class="field"><span>Time</span><input type="time" id="b-time" value="${brief.time}"></label>
        <label class="field"><span>Time zone</span><select id="b-tz">${tzs.map(([v, t]) => `<option value="${v}" ${brief.tz === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
        <label class="field"><span>How often</span><select id="b-freq">${[['daily', 'Every day'], ['weekdays', 'Weekdays only'], ['open', 'Only when an IPO is open or opening within 3 days']].map(([v, t]) => `<option value="${v}" ${brief.freq === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <fieldset style="border:0;padding:0;margin:0 0 8px"><legend class="small" style="font-weight:500">Include</legend>
          ${[['open', 'Open IPOs with GMP and subscription'], ['soon', 'Opening soon'], ['changes', 'What changed'], ['review', 'Worth reviewing (when the framework is published)']].map(([k, t]) => `<label class="chk"><input type="checkbox" data-bs="${k}" ${brief.sec[k] ? 'checked' : ''}> ${t}</label>`).join('')}
          <label class="chk"><input type="checkbox" id="b-wo" ${brief.watchOnly ? 'checked' : ''}> Only IPOs on my watchlist</label>
        </fieldset>
        <div class="pill-row"><button class="btn pri" id="b-save">Save preferences</button><button class="btn" disabled title="Needs WhatsApp Business Platform connection">Send test message</button>${brief.opt ? '<button class="btn" id="b-off">Turn off briefing</button>' : ''}</div>
        <p class="small mute" style="margin-top:10px">Next briefing: ${brief.opt ? `${brief.time} ${tzs.find(t => t[0] === brief.tz)[1]}, ${brief.freq === 'daily' ? 'tomorrow' : brief.freq === 'weekdays' ? 'Monday' : 'next day with an open IPO'}` : 'none (not opted in)'}.</p>
      </section>
      <section aria-label="Message preview"><div class="phone"><div class="bar0"><i>ISD</i>IPO Signal Desk<span style="margin-left:auto;font-weight:400;font-size:12px;opacity:.8">Business account</span></div><div class="msgs"><div class="bub" id="bub">${waFmt(briefText())}<span class="ts">${brief.time}</span></div></div></div><p class="small mute" style="text-align:center">Live preview from current data and your settings.</p></section>
    </div>
    <div class="grid g2 sec">
      <section class="card"><h3>Delivery history</h3><div class="scroll"><table class="stack"><thead><tr><th>Scheduled</th><th>Message</th><th>Status</th></tr></thead><tbody>${D.deliveries.map(r => `<tr><td>${fT(r[0])}</td><td>${r[1]}${r[3] ? `<div class="src">${esc(r[3])}</div>` : ''}</td><td><span class="chip ${r[2] === 'failed' ? 'closed' : r[2] === 'read' ? '' : 'up'}">${r[2]}</span></td></tr>`).join('')}</tbody></table></div><p class="small mute">Sample history. In production, statuses come from provider delivery callbacks (sent, delivered, read, failed).</p></section>
      <section class="card"><h3>Consent and privacy</h3><ul class="list small">
        <li>Messages only after explicit opt-in; consent time, wording version and channel are recorded.</li>
        <li>STOP, UNSUBSCRIBE or the switch above opts out immediately and is logged.</li>
        <li>Numbers are encrypted at rest, masked in the interface and never shared with data sources.</li>
        <li>Only template-approved, informational content; no promotional or advice language.</li>
        <li>Delivery failures retry once after 15 minutes, then show here.</li>
      </ul></section>
    </div>
  </div>`;
}

/* ---------- GMP track record ---------- */
function trackStats() {
  const R = D.track.map(([n, b, iss, g, act]) => { const imp = iss + g; return { n, b, iss, g, act, impG: g / iss, actG: (act - iss) / iss, err: (act - imp) / imp }; });
  return { R, n: R.length, mae: R.reduce((s, r) => s + Math.abs(r.err), 0) / R.length * 100, dir: R.filter(r => (r.g > 0) === (r.act > r.iss)).length };
}
function vTrack() {
  const t = trackStats(), mx = Math.max(...t.R.flatMap(r => [Math.abs(r.impG), Math.abs(r.actG)]));
  return `<div class="wrap band">
    <h1>Last GMP missed the listing price by ${t.mae.toFixed(1)}% on average</h1>
    <p class="mute" style="max-width:70ch">Implied gain from the final GMP report against the actual listing-day opening gain, for ${t.n} sample listings. GMP called the direction correctly ${t.dir} times out of ${t.n}. This page exists so GMP is judged by its record, not its headline.</p>
    <section class="card sec">
      <header><h3>Implied versus actual listing gain</h3><span class="src"><i class="dot d-unofficial"></i> GMP implied <i class="dot d-verified" style="margin-left:10px"></i> Actual (exchange open)</span></header>
      <div class="grid" style="gap:16px">${t.R.map(r => `<div><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${esc(r.n)} <span class="src">${r.b}</span></b><span class="small">Error <b style="color:${Math.abs(r.err) > 0.05 ? 'var(--red)' : 'var(--ink)'}">${r.err > 0 ? '+' : ''}${pct(r.err)}</b></span></div>
        <div class="bar small"><span class="mute">GMP implied</span><span class="track"><i style="background:var(--violet);width:${Math.max(0.5, Math.abs(r.impG) / mx * 100)}%"></i></span><b>${r.impG >= 0 ? '+' : ''}${pct(r.impG)}</b></div>
        <div class="bar small"><span class="mute">Actual</span><span class="track"><i style="width:${Math.max(0.5, Math.abs(r.actG) / mx * 100)}%;${r.actG < 0 ? 'background:var(--red)' : ''}"></i></span><b>${r.actG >= 0 ? '+' : ''}${pct(r.actG)}</b></div></div>`).join('')}</div>
      <p class="small mute" style="margin-top:14px">Sample data. Error = (actual open − implied price) ÷ implied price, where implied price = issue price + last GMP. Negative bars are losses.</p>
    </section>
    <div class="grid g2 sec">
      <section class="card"><h3>What GMP is</h3><p>The grey market premium is the price informal dealers quote for IPO shares before listing. It is not traded on an exchange, has no regulator and no published volume.</p><p>Related quotes: <b>kostak</b>, a fixed price for an application regardless of allotment, and <b>subject-to-sauda</b>, a price paid only if the application is allotted.</p></section>
      <section class="card"><h3>How we show it</h3><ul class="list small"><li>Always labelled unofficial, with source and time.</li><li>Conflicting reports shown side by side; no listing estimate until resolved.</li><li>Reports older than 24 hours in bidding are marked stale.</li><li>Never used in the review score unless the product owner switches the sentiment input on.</li></ul></section>
    </div>
  </div>`;
}

/* ---------- review framework ---------- */
function vFramework() {
  const ed = role !== 'viewer', d = fw.draft, pub = fw.pub;
  const dis = ed ? '' : 'disabled';
  const stTxt = fw.status === 'pending' ? 'Draft submitted, awaiting product-owner approval' : pub && fw.status === 'published' ? `Published v${pub.version}` : pub ? `Published v${pub.version}; newer draft in progress` : 'Draft, never published';
  const prev = D.ipos.map(i => { const a = assess(i, d), b = pub ? assess(i, pub) : null; return `<tr><td><a href="#ipo-${i.id}">${esc(i.short)}</a></td><td>${outChip(a.o)}<div class="src">${a.score}/100 · coverage ${a.cov}%</div></td><td>${b ? outChip(b.o) : '<span class="mute small">Not published</span>'}</td></tr>`; }).join('');
  const tot = d.criteria.filter(c => c.on).reduce((s, c) => s + c.w, 0);
  return `<div class="wrap band">
    <h1>Review framework</h1>
    <p class="mute" style="max-width:72ch">Transparent rules that screen each IPO against criteria the product owner sets. Facts, estimates and sentiment are kept apart, every result shows its inputs, and nothing is shown to investors until approved.</p>
    <div class="pill-row" style="margin-top:12px"><span class="chip ${fw.status === 'published' ? 'open' : 'closed'}">${stTxt}</span><span class="chip">Viewing as ${roleName[role]}</span></div>
    ${!ed ? '<div class="warn gr">Read-only for investors. Switch the role to Analyst or Product owner to edit.</div>' : ''}
    <section class="card sec"><header><h3>Criteria</h3><span class="src">Active weights total ${tot}; scores are normalised to 100</span></header>
      <div class="scroll"><table class="stack" id="crit"><thead><tr><th>On</th><th>Criterion</th><th>Input type</th><th>Weight</th><th>Rule</th><th>Required</th></tr></thead><tbody>
      ${d.criteria.map((c, k) => `<tr><td><input type="checkbox" data-c="${k}" data-f="on" ${c.on ? 'checked' : ''} ${dis} aria-label="Use ${esc(c.name)}" style="width:20px;height:20px;accent-color:var(--gdeep)"></td><td>${esc(c.name)}</td><td><span class="chip ${c.cls === 'Fact' ? '' : c.cls === 'Estimate' ? 'up' : 'unoff'}">${c.cls}</span></td><td><input type="number" class="wt" min="0" max="50" step="5" value="${c.w}" data-c="${k}" data-f="w" ${dis} aria-label="Weight for ${esc(c.name)}"></td><td><span style="white-space:nowrap">${c.op === '>=' ? '≥' : '≤'} <input type="number" class="wt" step="${c.unit === '%' ? 1 : 0.1}" value="${c.th}" data-c="${k}" data-f="th" ${dis} aria-label="Threshold for ${esc(c.name)}"> ${c.unit}</span></td><td><input type="checkbox" data-c="${k}" data-f="req" ${c.req ? 'checked' : ''} ${dis} aria-label="${esc(c.name)} required" style="width:20px;height:20px;accent-color:var(--gdeep)"></td></tr>`).join('')}
      </tbody></table></div>
      <p class="small mute">Scoring: meets the rule = full weight; within 20% of the threshold = half; otherwise none. Missing data is excluded and lowers coverage.</p>
      <div class="grid g2" style="margin-top:12px;gap:12px">
        <div class="pill-row" style="align-items:end">
          <label class="field"><span>Review if score ≥</span><input type="number" class="wt" data-t="review" value="${d.review}" ${dis}></label>
          <label class="field"><span>Watch if score ≥</span><input type="number" class="wt" data-t="watch" value="${d.watch}" ${dis}></label>
          <label class="field"><span>Min. data coverage %</span><input type="number" class="wt" data-t="minCov" value="${d.minCov}" ${dis}></label>
        </div>
        <div class="pill-row" style="align-items:end;justify-content:flex-end">
          ${role === 'analyst' && fw.status === 'draft' ? '<button class="btn pri" id="fw-submit">Submit for approval</button>' : ''}
          ${role === 'admin' && fw.status !== 'published' ? `<button class="btn pri" id="fw-approve">${fw.status === 'pending' ? 'Approve and publish' : 'Approve and publish draft'}</button>` : ''}
          ${ed && pub && fw.status !== 'published' ? '<button class="btn" id="fw-revert">Discard draft changes</button>' : ''}
          ${role === 'admin' && pub ? '<button class="btn" id="fw-unpub">Unpublish</button>' : ''}
        </div>
      </div>
    </section>
    <div class="grid g2 sec">
      <section class="card"><header><h3>Impact preview</h3><span class="src">Draft against published</span></header>
        <div class="scroll"><table><thead><tr><th>IPO</th><th>Draft</th><th>Published</th></tr></thead><tbody>${prev}</tbody></table></div></section>
      <section class="card"><h3>Outcomes</h3><ul class="list">${Object.keys(OUT).map(k => `<li>${outChip(k)}<div class="small">${OUT[k][1]}</div></li>`).join('')}</ul>
        <p class="small mute">There is no buy or avoid label. Outcomes describe how well an IPO fits configured criteria, not expected returns.</p></section>
    </div>
    <section class="card sec"><header><h3>Audit trail</h3><span class="src">Rule changes, approvals and generated assessments</span></header>
      <ul class="list small">${fw.audit.slice().reverse().map(a => `<li><b>${fT(a[0])}</b> · ${esc(a[1])} · ${esc(a[2])}</li>`).join('')}</ul></section>
  </div>`;
}
function fwLog(t) { fw.audit.push([nowStamp(), roleName[role], t]); }

/* ---------- data health ---------- */
function vHealth() {
  const ed = role !== 'viewer';
  const C = D.connectors, all = D.ipos.flatMap(i => fieldsOf(i).map(x => x[1]));
  const cnt = k => all.filter(f => f.st === k).length;
  const conf = D.ipos.filter(i => i.gmp.alt.length && (i.gmp.now.st === 'conflict' || i.gmp.now.resolved));
  const stc = { ok: ['open', 'Connected'], review: ['up', 'Terms review'], manual: ['closed', 'Manual entry'], blocked: ['closed', 'Not authorised'], off: ['listed', 'Not configured'] };
  const fields = ['Price band', 'Lot size', 'Issue size', 'Anchor allocation', 'Market cap', 'Peer P/E', 'GMP', 'Subscription', 'Financials'];
  return `<div class="wrap band">
    <h1>Data health</h1>
    <p class="mute" style="max-width:72ch">Where every number comes from, how fresh it is, and what needs attention. Third-party sites are treated as sources to be cleared, not as APIs.</p>
    <div class="figs" style="border-color:var(--line);color:var(--ink)">
      <div><b>${cnt('verified')}</b><span>Verified values</span></div>
      <div><b>${cnt('estimated') + cnt('unofficial')}</b><span>Estimated or unofficial</span></div>
      <div><b style="color:var(--amber)">${cnt('stale') + cnt('conflict')}</b><span>Stale or conflicting</span></div>
      <div><b style="color:var(--mute)">${cnt('unavailable')}</b><span>Unavailable</span></div>
    </div>
    <section class="card sec"><header><h3>Sources and permitted access</h3><span class="src">Production connects only to sources marked Connected</span></header>
      <div class="scroll"><table class="stack"><thead><tr><th>Source</th><th>Provides</th><th>Access method</th><th>Status</th><th>Refresh</th><th>Last check</th></tr></thead><tbody>
      ${C.map(c => `<tr><td><b>${esc(c.name)}</b></td><td class="small">${esc(c.provides)}</td><td class="small">${esc(c.access)}</td><td><span class="chip ${stc[c.status][0]}">${stc[c.status][1]}</span></td><td>${ed && !['manual', 'off'].includes(c.status) && c.refresh !== 'Link out' ? `<select data-rf="${c.id}" aria-label="Refresh for ${esc(c.name)}">${['5 min in bidding hours', '15 min in bidding hours', 'Hourly', 'Daily, 20:00', 'Not scheduled'].map(o => `<option ${(refresh[c.id] || c.refresh) === o ? 'selected' : ''}>${o}</option>`).join('')}</select>` : `<span class="small">${esc(refresh[c.id] || c.refresh)}</span>`}</td><td class="small">${c.last === '—' ? '—' : fT(c.last)}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="small mute">Refresh limits respect each source's published limits; bidding-hour polling stops outside 10:00–17:00 IST.</p>
    </section>
    <div class="grid g2 sec">
      <section class="card"><header><h3>Failed updates</h3><span class="src">${jobs.length} open</span></header>
        <ul class="list">${jobs.map(j => `<li><b>${esc(j.job)}</b> · ${esc(byId(j.ipo).short)}<div class="small">${esc(j.err)}</div><div class="src">${fT(j.at)} · attempts ${j.tries} · ${esc(j.next)}</div>${ed ? `<button class="btn" style="margin-top:6px" data-retry="${j.id}">Retry now</button>` : ''}</li>`).join('')}</ul>
      </section>
      <section class="card"><header><h3>Conflicts</h3><span class="src">Sources that disagree</span></header>
        ${conf.map(i => { const g = i.gmp, r = res[i.id]; return `<div><b>${esc(i.short)} · GMP</b><p class="small">${[g.now, ...g.alt].map(x => `₹${x.v} from ${esc(D.sources[x.s].name)} (${fT(x.t)})`).join(' · ')}</p>
          ${r ? `<div class="warn am">Resolved by ${esc(r.by)} at ${fT(r.at)}: ${esc(r.label)}. “${esc(r.note)}”</div>${ed ? `<button class="btn" data-unres="${i.id}">Reopen</button>` : ''}` : ed ? `<label class="field"><span>Resolution</span><select id="rc-${i.id}"><option value="both">Show both, keep flagged</option><option value="main">Prefer ${esc(D.sources[g.now.s].name)}</option><option value="alt">Prefer ${esc(D.sources[g.alt[0].s].name)}</option></select></label><label class="field"><span>Reason (logged)</span><input type="text" id="rn-${i.id}" placeholder="e.g. Called dealer desk; IPO Premium updated later"></label><button class="btn pri" data-res="${i.id}">Record resolution</button>` : '<p class="small mute">Analysts resolve conflicts.</p>'}</div>`; }).join('') || '<p class="mute">No open conflicts.</p>'}
      </section>
    </div>
    <section class="card sec"><header><h3>Field coverage</h3><span class="src">Status of each key field by IPO</span></header>
      <div class="scroll"><table class="matrix"><thead><tr><th>IPO</th>${fields.map(f => `<th class="small">${f}</th>`).join('')}</tr></thead><tbody>
      ${D.ipos.map(i => `<tr><td><a href="#ipo-${i.id}">${esc(i.short)}</a></td>${fieldsOf(i).map(([n, f]) => `<td><i class="dot d-${f.st}" title="${n}: ${f.st}" aria-label="${n}: ${f.st}"></i></td>`).join('')}</tr>`).join('')}
      </tbody></table></div>
    </section>
    <section class="card sec"><h3>Ingestion pipeline</h3>
      <div class="steps" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">${[['Fetch', 'Permitted connector or analyst entry with citation'], ['Store raw', 'Immutable raw record, hash and retrieval time'], ['Normalise', 'Company, dates, ₹ units, categories'], ['Validate', 'Ranges, required fields, freshness'], ['Reconcile', 'Compare sources; flag conflicts'], ['Publish', 'Versioned value with provenance']].map(([a, b]) => `<div class="done" style="border-color:var(--green)"><b>${a}</b><span class="small mute">${b}</span></div>`).join('')}</div>
    </section>
    <section class="card sec"><header><h3>Operations log</h3></header><ul class="list small">${ops.slice().reverse().map(a => `<li><b>${fT(a[0])}</b> · ${esc(a[1])} · ${esc(a[2])}</li>`).join('')}</ul></section>
  </div>`;
}
function opLog(t) { ops.push([nowStamp(), roleName[role], t]); sv('isd.ops', ops); }

/* ---------- blueprint (renders docs/PRODUCT_BLUEPRINT.md) ---------- */
let bpCache = null;
function md(src) {
  const inl = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const L = src.split('\n'), out = []; let i = 0, toc = [];
  while (i < L.length) {
    const l = L[i];
    if (/^```/.test(l)) { const b = []; i++; while (i < L.length && !/^```/.test(L[i])) b.push(L[i++]); i++; out.push(`<pre class="small card">${esc(b.join('\n'))}</pre>`); continue; }
    const h = l.match(/^(#{1,3}) (.*)/);
    if (h) { const id = 'bp-' + h[2].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); if (h[1].length === 2) toc.push([id, h[2]]); out.push(`<h${h[1].length} id="${id}">${inl(h[2])}</h${h[1].length}>`); i++; continue; }
    if (/^\|/.test(l)) { const rows = []; while (i < L.length && /^\|/.test(L[i])) rows.push(L[i++]); const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim()); const hd = cells(rows[0]); out.push(`<div class="scroll"><table class="stack"><thead><tr>${hd.map(c => `<th>${inl(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(2).map(r => `<tr>${cells(r).map(c => `<td>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue; }
    if (/^\s*[-*] /.test(l)) { const b = []; while (i < L.length && /^\s*[-*] /.test(L[i])) b.push(L[i++].replace(/^\s*[-*] /, '')); out.push(`<ul>${b.map(x => `<li>${inl(x)}</li>`).join('')}</ul>`); continue; }
    if (/^\d+\. /.test(l)) { const b = []; while (i < L.length && /^\d+\. /.test(L[i])) b.push(L[i++].replace(/^\d+\. /, '')); out.push(`<ol>${b.map(x => `<li>${inl(x)}</li>`).join('')}</ol>`); continue; }
    if (l.startsWith('> ')) { out.push(`<div class="warn gr">${inl(l.slice(2))}</div>`); i++; continue; }
    if (l.trim()) { const b = []; while (i < L.length && L[i].trim() && !/^(#|\||```|\s*[-*] |\d+\. |> )/.test(L[i])) b.push(L[i++]); out.push(`<p>${inl(b.join(' '))}</p>`); continue; }
    i++;
  }
  return { html: out.join('\n'), toc };
}
function vBlueprint() {
  if (bpCache) return bpView(bpCache);
  fetch('docs/PRODUCT_BLUEPRINT.md').then(r => { if (!r.ok) throw 0; return r.text(); }).then(t => { bpCache = md(t); if (route() === 'blueprint') render(); }).catch(() => { bpCache = { html: '<p>The blueprint could not be loaded here. It is in the repository at <code>docs/PRODUCT_BLUEPRINT.md</code>.</p>', toc: [] }; if (route() === 'blueprint') render(); });
  return `<div class="wrap band"><h1>Product blueprint</h1><p class="mute">Loading…</p></div>`;
}
function bpView(b) {
  return `<div class="wrap band doc"><h1>Product blueprint</h1><p class="mute">Requirements, architecture, data model, integrations, compliance and the phased plan. Same content as <code>docs/PRODUCT_BLUEPRINT.md</code> in the repository.</p>
  <nav class="scroll pill-row" style="flex-wrap:nowrap;margin:16px 0;padding-bottom:6px" aria-label="Blueprint sections">${b.toc.map(([id, t]) => `<a class="btn" href="#blueprint" data-jump="${id}" style="flex:none">${esc(t.replace(/^\d+\.\s*/, ''))}</a>`).join('')}</nav>${b.html}</div>`;
}

/* ---------- router ---------- */
const route = () => (location.hash || '#dashboard').slice(1);
let ro = null;
function render() {
  P = []; sparks = [];
  const r = route();
  const v = r.startsWith('ipo-') ? vIpo(r.slice(4)) : ({ dashboard: vDashboard, watchlist: vWatch, briefing: vBrief, 'track-record': vTrack, framework: vFramework, 'data-health': vHealth, blueprint: vBlueprint }[r] || vDashboard)();
  $('#view').innerHTML = v;
  $$('nav a').forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#' + r || (r.startsWith('ipo-') && a.getAttribute('href') === '#dashboard') ? 'page' : 'false'));
  const ipo = r.startsWith('ipo-') ? byId(r.slice(4)) : null;
  document.title = ipo ? `${ipo.short} · IPO Signal Desk` : 'IPO Signal Desk';
  if (ro) ro.disconnect();
  ro = new ResizeObserver(() => $$('svg.spark').forEach(drawSpark));
  $$('svg.spark').forEach(s => ro.observe(s));
}
function drawSpark(svg) {
  const h = sparks[+svg.dataset.k], W = svg.clientWidth, H = 120, pl = 8, pr = 8, pt = 22, pb = 22;
  if (!h || !W) return;
  const vs = h.map(x => x[1]), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
  const X = k => pl + k * (W - pl - pr) / (h.length - 1), Y = v => pt + (1 - (v - lo) / span) * (H - pt - pb);
  const pts = h.map((x, k) => `${X(k).toFixed(1)},${Y(x[1]).toFixed(1)}`).join(' ');
  const lab = (k, anchor) => `<text x="${X(k)}" y="${H - 4}" font-size="12" fill="var(--mute)" text-anchor="${anchor}">${esc(h[k][0])}</text><text x="${X(k)}" y="${Y(h[k][1]) - 8}" font-size="12" font-weight="600" fill="var(--ink)" text-anchor="${anchor}">₹${h[k][1]}</text>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `<polyline points="${pts}" fill="none" stroke="var(--violet)" stroke-width="2.5" stroke-linejoin="round"/>${h.map((x, k) => `<circle cx="${X(k)}" cy="${Y(x[1])}" r="3.5" fill="var(--violet)"/>`).join('')}${lab(0, 'start')}${lab(h.length - 1, 'end')}`;
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('[data-close]')) return closeDrawer();
  const v = t.closest('button.v'); if (v) { e.stopPropagation(); return showProv(+v.dataset.i); }
  const st = t.closest('[data-star]'); if (st) { const id = st.dataset.star; if (watch[id]) { delete watch[id]; toast(`Removed ${byId(id).short} from watchlist`); } else { watch[id] = { gmp: true, sub: true, dates: true, docs: false, gmpPct: 10 }; toast(`Following ${byId(id).short}`); } sv('isd.watch', watch); return render(); }
  const fl = t.closest('[data-flt]'); if (fl) { flt = fl.dataset.flt; return render(); }
  const ev = t.closest('[data-ev]'); if (ev) { const el = $('#ev-' + ev.dataset.ev); if (el) { $$('.ev-item.hl').forEach(x => x.classList.remove('hl')); el.classList.add('hl'); el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } return; }
  const jp = t.closest('[data-jump]'); if (jp) { e.preventDefault(); $('#' + jp.dataset.jump)?.scrollIntoView(); return; }
  const row = t.closest('tr.row'); if (row && !t.closest('a,button,input')) { location.hash = 'ipo-' + row.dataset.go; return; }
  if (t.id === 'b-save') { saveBrief(); return; }
  if (t.id === 'b-off') { brief.opt = false; sv('isd.brief', brief); toast('Briefing turned off. Opt-out logged.'); return render(); }
  if (t.id === 'fw-submit') { fw.status = 'pending'; fwLog('Submitted draft for approval'); saveFw(); toast('Submitted for approval'); return render(); }
  if (t.id === 'fw-approve') { fw.version++; const at = nowStamp(); fw.pub = { ...clone(fw.draft), version: fw.version, at, by: roleName[role] }; fw.status = 'published'; fwLog(`Approved and published v${fw.version}`); fwLog(`Generated assessments with v${fw.version} for ${D.ipos.length} IPOs: ` + D.ipos.map(i => `${i.short} ${OUT[assess(i, fw.pub).o][0]}`).join('; ')); saveFw(); toast(`Framework v${fw.version} published`); return render(); }
  if (t.id === 'fw-revert') { fw.draft = clone({ criteria: fw.pub.criteria, review: fw.pub.review, watch: fw.pub.watch, minCov: fw.pub.minCov }); fw.status = 'published'; fwLog('Discarded draft changes; draft reset to published version'); saveFw(); return render(); }
  if (t.id === 'fw-unpub') { fwLog(`Unpublished v${fw.pub.version}; investors see no outcomes`); fw.pub = null; fw.status = 'draft'; saveFw(); return render(); }
  const rt = t.closest('[data-retry]'); if (rt) { const j = jobs.find(x => x.id === rt.dataset.retry); j.tries++; j.at = nowStamp(); opLog(`Retried ${j.job} (${byId(j.ipo).short}): same result, ${j.err}`); sv('isd.jobs', jobs); toast('Retried: same result. This needs a licensed or permitted source, not more retries.'); return render(); }
  const rs = t.closest('[data-res]'); if (rs) { const id = rs.dataset.res, ch = $('#rc-' + id).value, note = $('#rn-' + id).value.trim(); if (!note) { toast('Add a reason; it is logged.'); $('#rn-' + id).focus(); return; } const label = $('#rc-' + id).selectedOptions[0].textContent; res[id] = { choice: ch, label, note, by: roleName[role], at: nowStamp() }; sv('isd.res', res); opLog(`Resolved ${byId(id).short} GMP conflict: ${label}. Reason: ${note}`); location.reload(); return; }
  const ur = t.closest('[data-unres]'); if (ur) { delete res[ur.dataset.unres]; sv('isd.res', res); opLog(`Reopened ${byId(ur.dataset.unres).short} GMP conflict`); location.reload(); return; }
});
function saveBrief() {
  const ph = $('#b-ph').value.replace(/\D/g, '');
  const wasOpt = brief.opt;
  brief.opt = $('#b-opt').checked;
  if (brief.opt && !ph && !brief.last3) { toast('Enter a WhatsApp number to opt in.'); $('#b-ph').focus(); return; }
  if (ph) { if (ph.length < 10) { toast('That number looks too short.'); return; } brief.last3 = ph.slice(-3); }
  if (brief.opt && !wasOpt) brief.consentAt = nowStamp();
  brief.time = $('#b-time').value || '08:00'; brief.tz = $('#b-tz').value; brief.freq = $('#b-freq').value;
  sv('isd.brief', brief); toast(brief.opt ? 'Preferences saved. Delivery starts once WhatsApp is connected.' : 'Saved. You are not opted in; nothing will be sent.'); render();
}
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { q = t.value; const pos = t.selectionStart; render(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); }
  if (t.id === 'pans') { const p = +$('#odds').dataset.p, n = Math.max(1, Math.min(10, +t.value || 1)); $('#odds').textContent = pct(1 - (1 - p) ** n, 0); $('#oddsl').textContent = n > 1 ? `Chance that at least one of ${n} applications is allotted.` : 'Chance that one application is allotted.'; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'role') { role = t.value; sv('isd.role', role); toast(`Viewing as ${roleName[role]}`); return render(); }
  if (t.dataset.wa) { const w = watch[t.dataset.wa]; w[t.dataset.k] = t.type === 'checkbox' ? t.checked : +t.value; sv('isd.watch', watch); toast('Alert preference saved'); return; }
  if (t.name === 'am') { alertPref.mode = t.value; sv('isd.alertpref', alertPref); return; }
  if (t.id === 'qf' || t.id === 'qt') { alertPref[t.id] = t.value; sv('isd.alertpref', alertPref); return; }
  if (t.dataset.bs) { brief.sec[t.dataset.bs] = t.checked; sv('isd.brief', brief); $('#bub').innerHTML = waFmt(briefText()) + `<span class="ts">${brief.time}</span>`; return; }
  if (t.id === 'b-wo') { brief.watchOnly = t.checked; sv('isd.brief', brief); $('#bub').innerHTML = waFmt(briefText()) + `<span class="ts">${brief.time}</span>`; return; }
  if (t.dataset.rf) { refresh[t.dataset.rf] = t.value; sv('isd.refresh', refresh); opLog(`Refresh for ${D.connectors.find(c => c.id === t.dataset.rf).name} set to ${t.value}`); toast('Refresh schedule saved'); return; }
  if (t.dataset.c != null && role !== 'viewer') {
    const c = fw.draft.criteria[+t.dataset.c], f = t.dataset.f, old = c[f];
    const nv = t.type === 'checkbox' ? t.checked : +t.value; if (old === nv) return;
    c[f] = nv;
    fwLog(f === 'on' ? `${c.name}: ${nv ? 'switched on' : 'switched off'}` : f === 'req' ? `${c.name}: ${nv ? 'now required' : 'no longer required'}` : `${c.name}: ${f === 'w' ? 'weight' : 'threshold'} ${old} → ${nv}`);
    fw.status = 'draft'; saveFw(); return render();
  }
  if (t.dataset.t && role !== 'viewer') { const k = t.dataset.t, old = fw.draft[k], nv = +t.value; if (old === nv) return; fw.draft[k] = nv; fwLog(`${{ review: 'Review threshold', watch: 'Watch threshold', minCov: 'Minimum coverage' }[k]} ${old} → ${nv}`); fw.status = 'draft'; saveFw(); return render(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
window.addEventListener('hashchange', () => { closeDrawer(); render(); window.scrollTo(0, 0); });
$('#role').value = role;
render();
}
