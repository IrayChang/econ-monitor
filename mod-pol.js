mount('tpl-pol');
/* ---------- Policy: target range and administered rates, the real policy rate, the dual mandate, the FOMC calendar ---------- */
const Q = window.POL_DATA, DY = Q.days, MO = Q.months;
const d = k => Q.d[k] || DY.map(() => null), m = k => Q.m[k] || MO.map(() => null);
const lastI = a => { for (let t = a.length - 1; t >= 0; t--) if (a[t] != null) return t; return -1; };
const lastOn = (a, t) => { for (let j = t; j >= 0; j--) if (a[j] != null) return j; return -1; };
const f2 = v => v == null || !isFinite(v) ? 'n.a.' : v.toFixed(2);
const yoy = (a, k = 12) => a.map((v, t) => t >= k && v != null && a[t - k] ? (v / a[t - k] - 1) * 100 : null);
const comp12 = a => a.map((v, t) => { if (t < 11) return null; let p = 1; for (let j = t - 11; j <= t; j++) { if (a[j] == null) return null; p *= 1 + a[j] / 100; } return (p - 1) * 100; });
const minus = (a, b) => a.map((v, t) => v == null || b[t] == null ? null : v - b[t]);
const iso = dt => dt.toISOString().slice(0, 10);
const addDays = (s, n) => { const t = new Date(s + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return iso(t); };
const zhDate = s => `${+s.slice(5, 7)} 月 ${+s.slice(8)} 日`;
const mRange = x => x.start.slice(0, 7) === x.end.slice(0, 7) ? `${MON[+x.start.slice(5, 7) - 1]} ${+x.start.slice(8)}–${+x.end.slice(8)}, ${x.end.slice(0, 4)}` : `${fmtDate(x.start)} – ${fmtDate(x.end)}`;

const FFTL = d('FFTL'), FFTU = d('FFTU'), IORB = d('IORB'), RRPR = d('RRPR'), SRFR = d('SRFR'), EFFR = d('EFFR');
const LD = Math.max(lastI(FFTU), lastI(EFFR)), tR = lastOn(FFTU, LD), tE = lastOn(EFFR, LD);
// target-range changes: every business day the upper bound moved
const DEC = [];
for (let t = 1; t <= LD; t++) if (FFTU[t] != null && FFTU[t - 1] != null && Math.abs(FFTU[t] - FFTU[t - 1]) > 1e-6)
  DEC.push({ t, d: DY[t], lo: FFTL[t], hi: FFTU[t], bp: Math.round((FFTU[t] - FFTU[t - 1]) * 100) });
const lastDec = DEC[DEC.length - 1];

// FOMC calendar: the next meeting on or after today (US Eastern date is close enough to the local date here)
const today = iso(new Date()), MEET = Q.fomc || [];
const next = MEET.find(x => x.end >= today), prev = [...MEET].reverse().find(x => x.end < today);
const blackout = x => { // the second Saturday before the meeting's first day
  const s = new Date(x.start + 'T12:00:00Z'); let back = (s.getUTCDay() + 1) % 7; if (back === 0) back = 7; return addDays(x.start, -(back + 7)); };
const daysTo = s => Math.round((new Date(s + 'T12:00:00Z') - new Date(today + 'T12:00:00Z')) / 864e5);

// the target-range series can end a day before a new range takes effect (observation 0038): when IORB has moved since, say so
const RN = Q.range_note, rnText = RN ? `（${zhDate(RN.iorb_date)} 起 IORB 由 ${f2(RN.iorb_from)}% 調為 ${f2(RN.iorb_to)}%，${RN.bp > 0 ? '+' : ''}${RN.bp}bp${RN.meeting ? `，反映 ${zhDate(RN.meeting)} FOMC 會議的決定` : ''}；目標區間資料只到 ${zhDate(RN.range_through)}，下一次更新會補上）` : '';
document.getElementById('dt').textContent = `Daily to ${fmtDate(DY[LD])}`;
document.getElementById('hd').textContent = `聯邦資金目標區間 ${f2(FFTL[tR])}–${f2(FFTU[tR])}%${rnText}` + (next ? `，下次 FOMC ${next.start.slice(0, 7) === next.end.slice(0, 7) ? `${+next.start.slice(5, 7)} 月 ${+next.start.slice(8)}–${+next.end.slice(8)} 日` : `${zhDate(next.start)}–${zhDate(next.end)}`}${next.sep ? '（附經濟預測）' : ''}` : '');

// monthly gauges
const EFFRM = m('EFFR'), CORE = yoy(m('PCE_CORE')), HEAD = yoy(m('PCE_ALL')), TRIM = m('DAL_TM12'), MED = comp12(m('CLV_MED')), CCPI = yoy(m('CPI_CORE_NSA'))   /* NSA: BLS's Y/Y, as the CPI page and the Overview show it (observation 0044) */, UR = m('UNRATE'), STK = m('ATL_CSTK');
const RR_CORE = minus(EFFRM, CORE), RR_TRIM = minus(EFFRM, TRIM);
const lC = lastI(RR_CORE), lT = lastI(RR_TRIM);

/* ---------- lede ---------- */
(function lede() {
  const since = lastDec ? `${fmtDate(lastDec.d)} ${lastDec.bp > 0 ? '升息' : '降息'} ${Math.abs(lastDec.bp)} bp 後維持至今` : '';
  const nx = next ? `下次 FOMC 會議在 ${mRange(next)}（${daysTo(next.end) > 0 ? `${daysTo(next.end)} 天後公布決議` : '今天公布決議'}）${next.sep ? '，會同時公布經濟預測摘要（SEP）' : ''}；緘默期從 ${fmtDate(blackout(next))} 開始${today >= blackout(next) && today <= addDays(next.end, 1) ? '，目前正在緘默期' : ''}。` : '';
  const rr = lC >= 0 ? `以 ${mzh(MO[lC])}計，EFFR 月均 ${f2(EFFRM[lC])}% 減核心 PCE 年增 ${f2(CORE[lC])}%，實質政策利率為 <b>${f2(RR_CORE[lC])}%</b>` +
    (lT >= 0 ? `；改用截尾平均 PCE（${f2(TRIM[lT])}%）則為 <b>${f2(RR_TRIM[lT])}%</b>` : '') + '。' : '';
  document.getElementById('pp1').innerHTML = `<p>目標區間 ${f2(FFTL[tR])}–${f2(FFTU[tR])}%，${since}。${fmtDate(DY[tE])} EFFR ${f2(EFFR[tE])}%，IORB ${f2(IORB[lastOn(IORB, LD)])}%。${nx}</p>`;
  document.getElementById('prr').innerHTML = rr;
})();

/* ---------- the FOMC statement against the one before, word for word ---------- */
(function statement() {
  const ST = Q.stmts || []; if (!ST.length) return;
  document.getElementById('stSec').hidden = false;
  const sel = document.getElementById('stSel'), $i = id => document.getElementById(id);
  sel.innerHTML = ST.map((s, i) => `<option value="${i}">${fmtDate(s.d)}（對比 ${fmtDate(s.p)}）</option>`).join('');
  const show = i => {
    const s = ST[i], n = op => s.diff.flat().filter(x => x[0] === op).reduce((a, x) => a + x[1].split(' ').length, 0), add = n('+'), cut = n('-');
    $i('stH').innerHTML = s.headline ? `<b>${zhDate(s.d)}會議：</b>${esc(s.headline)}` : `${zhDate(s.d)}會議的聲明與 ${zhDate(s.p)}相比，新增 ${add} 個字、刪除 ${cut} 個字。`;
    $i('stP').innerHTML = s.points.length ? `<dl class="stpt">${s.points.map(p => `<dt>${esc(p.label)}</dt><dd>${esc(p.zh)}</dd>`).join('')}</dl>` : '';
    $i('stK').textContent = add + cut ? `新增 ${add} 個英文字，刪除 ${cut} 個` : '兩份聲明文字相同';
    $i('stD').innerHTML = s.diff.map(p => `<p>${p.map(([o, x]) => o === '=' ? esc(x) : o === '-' ? `<del>${esc(x)}</del>` : `<ins>${esc(x)}</ins>`).join(' ')}</p>`).join('');
    $i('stN').innerHTML = `原文：<a href="${esc(s.url)}" target="_blank" rel="noopener">${fmtDate(s.d)} 聲明</a>、<a href="${esc(s.purl)}" target="_blank" rel="noopener">${fmtDate(s.p)} 聲明</a>（聯準會理事會）。${s.points.length ? '差異重點由 Claude 撰寫，引用的原文由程式逐字核對。' : ''}`;
  };
  sel.addEventListener('change', () => show(+sel.value)); show(0);
})();

/* ---------- the minutes by topic: a Chinese digest beside the passages it rests on (pipeline/fomc_text.py checks them word for word) ---------- */
(function minutes() {
  const M = Q.minutes, P = Q.minutes_pending; if (!M) return;
  document.getElementById('miSec').hidden = false;
  const $i = id => document.getElementById(id);
  // the words the minutes use for how many participants held a view
  const WHO = /\b(all participants|almost all(?: participants)?|the vast majority|a majority(?: of participants)?|most(?: participants)?|many(?: participants)?|a number of(?: participants)?|several(?: participants)?|some(?: participants)?|a few(?: other)?(?: participants)?|a couple(?: of participants)?|none|participants generally)\b/gi;
  const first = s => esc(s).replace(/(^|\. )([^.]*)/g, (m, a, b) => { let n = 0; return a + b.replace(WHO, w => n++ ? w : `<b>${w}</b>`); });   // the first such word of each sentence
  const qs = (a, d) => a.map(q => `<blockquote lang="en">${first(q)}</blockquote>`).join('');
  $i('miH').innerHTML = `<b>${zhDate(M.d)}會議：</b>${esc(M.headline)}`;
  $i('miToc').innerHTML = M.topics.map(t => `<button type="button" data-k="${t.key}">${esc(t.name)}</button>`).join('');
  $i('miToc').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) document.getElementById('mi-' + b.dataset.k).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); });
  $i('miB').innerHTML = M.topics.map(t => `<article class="mit" id="mi-${t.key}"><div><h3>${esc(t.name)}</h3><p>${esc(t.zh)}</p>${t.change ? `<p class="chg"><span>與 ${zhDate(M.p)}會議相比</span>${esc(t.change)}</p>` : ''}</div>` +
    `<div class="orig">${qs(t.quotes)}${t.prev_quotes && t.prev_quotes.length ? `<details><summary>${fmtDate(M.p)} 紀要原文</summary>${qs(t.prev_quotes)}</details>` : ''}</div></article>`).join('');
  $i('miN').innerHTML = `原文：<a href="${esc(M.url)}" target="_blank" rel="noopener">${fmtDate(M.d)} 會議紀要</a>${M.purl ? `、<a href="${esc(M.purl)}" target="_blank" rel="noopener">${fmtDate(M.p)} 會議紀要</a>` : ''}（聯準會理事會）。中文整理由 Claude 依紀要撰寫，引用的原文由程式逐字核對。` +
    (P ? `較新的 <a href="${esc(P.url)}" target="_blank" rel="noopener">${fmtDate(P.d)} 會議紀要</a>已公布，中文整理尚未完成。` : '');
})();

/* ---------- policy settings table ---------- */
(function settings() {
  const rows = [['聯邦資金目標區間：下限', FFTL], ['聯邦資金目標區間：上限', FFTU], ['準備金利率（IORB）', IORB], ['隔夜逆回購利率（ON RRP，下限）', RRPR],
    ['常備附買回操作利率（SRP，上限）', SRFR], ['有效聯邦資金利率（EFFR）', EFFR]];
  const back = { '1 mo ago': 21, '1 yr ago': 252 };
  let h = `<thead><tr><th>%</th><th class="vl">${fmtDate(DY[LD])}</th>${Object.keys(back).map(k => `<th class="vl">${k}</th>`).join('')}</tr></thead><tbody>`;
  for (const [n, a] of rows) { const t = lastOn(a, LD); h += `<tr><td>${n}</td><td class="vl"><b>${f2(a[t])}</b></td>${Object.values(back).map(k => `<td class="vl">${f2(a[lastOn(a, t - k)])}</td>`).join('')}</tr>`; }
  const sp = EFFR[tE] != null && FFTL[tR] != null ? Math.round((EFFR[tE] - FFTL[tR]) * 100) : null;
  h += `<tr><td>EFFR 高於目標區間下限（bp）</td><td class="vl"><b>${sp == null ? 'n.a.' : sp}</b></td><td class="vl"></td><td class="vl"></td></tr>`;
  document.getElementById('pt').innerHTML = h + '</tbody>';
})();

/* ---------- target range path and decisions ---------- */
(function path() {
  const el = document.getElementById('pc1'); el.innerHTML = '<div class="plot"></div><div class="tb"></div>';
  const plot = el.querySelector('.plot'), tb = el.querySelector('.tb'), months = DY.slice(0, LD + 1), RR = { '1Y': 252, '2Y': 504, '5Y': 1260, Max: 0 };
  let r = store.get('pc1') || 'Max'; if (!(r in RR)) r = 'Max';
  const draw = () => {
    const N = months.length, start = RR[r] ? Math.max(0, N - RR[r]) : 0;
    hv(plot, { W: 460, H: 330, months, start, title: 'Federal Funds Target Range and EFFR', sub: '%, daily', src: 'Federal Reserve Board; Federal Reserve Bank of New York',
      bands: [{ name: 'Target range', lo: FFTL.slice(0, LD + 1), hi: FFTU.slice(0, LD + 1), c: '--c1', op: .22 }],
      series: [{ name: 'Effective federal funds rate', v: EFFR.slice(0, LD + 1), c: '--c2', axis: 'L' }], fmt: v => v.toFixed(2) });
    tb.innerHTML = `<span class="seg" role="group" aria-label="Range">${Object.keys(RR).map(k => `<button type="button" data-r="${k}" aria-pressed="${k === r}">${k}</button>`).join('')}</span>`;
  };
  tb.addEventListener('click', ev => { const b = ev.target.closest('button[data-r]'); if (!b) return; r = b.dataset.r; store.set('pc1', r); draw(); });
  refit(el, draw); draw(); SC.pc1 = { draw };
  const rows = DEC.slice(-12).reverse();
  document.getElementById('pdec').innerHTML = `<table><thead><tr><th>目標區間生效日</th><th class="vl">新區間，%</th><th class="vl">調整，bp</th></tr></thead><tbody>` +
    (rows.length ? rows.map(x => `<tr><td>${fmtDate(x.d)}</td><td class="vl">${f2(x.lo)}–${f2(x.hi)}</td><td class="vl"><b style="color:var(${x.bp > 0 ? '--rd' : '--bl'})">${x.bp > 0 ? '+' : '−'}${Math.abs(x.bp)}</b></td></tr>`).join('')
      : `<tr><td colspan="3">資料期間內沒有調整</td></tr>`) + `</tbody></table><p class="note">生效日是新區間開始適用的營業日，通常是 FOMC 決議的隔天。資料自 ${fmtDate(DY[0])} 起。</p>`;
})();

/* ---------- rate outlook: SEP dot plot and medians against the New York Fed market survey ---------- */
(function outlook() {
  const SEP = Q.sep || {}, SME = Q.sme || {}, sd = Object.keys(SEP).sort(), md = Object.keys(SME).sort();
  if (!sd.length && !md.length) return;
  document.getElementById('pathSec').hidden = false;
  const S = sd.length ? SEP[sd[sd.length - 1]] : null, P = sd.length > 1 ? SEP[sd[sd.length - 2]] : null, M = md.length ? SME[md[md.length - 1]] : null;
  const mid = FFTL[tR] != null ? (FFTL[tR] + FFTU[tR]) / 2 : null;
  const yl = y => y === 'Longer run' ? '長期' : `${y} 年底`;
  // lede
  let txt = '';
  if (S) {
    const f = S.vars.ffr, prevOf = y => { if (!P) return null; const j = P.years.indexOf(y); return j < 0 ? null : P.vars.ffr.median[j]; };
    txt += `${fmtDate(S.date)} 的 SEP，聯邦資金利率中位數：` + S.years.map((y, j) => `${yl(y)} <b>${f2(f.median[j])}%</b>${prevOf(y) == null ? '' : `（前次 ${f2(prevOf(y))}）`}`).join('、') + `。目前目標區間中點 ${f2(mid)}%。`;
    const ur = S.vars.ur, pc = S.vars.core;
    txt += `同一份預測的 ${S.years[0]} 年底核心 PCE ${f2(pc.median[0])}%、失業率 ${f2(ur.median[0])}%，長期失業率 ${f2(ur.median[ur.median.length - 1])}%。`;
  }
  if (M) {
    const nx = M.path.find(x => x.d >= today);
    const pick = ['2027', '2028'].map(y => [y, M.path.find(x => x.d === `${y}-12-31`)]).filter(([, x]) => x && x !== nx);
    txt += ` 紐約聯準銀行 SME（問卷 ${fmtDate(M.release)} 發出，調查 ${fmtDate(M.meeting)} 會議前的看法）的中位數預期：` +
      (nx ? `${nx.h.replace(/\./g, '')} 會議後 <b>${f2(nx.p50)}%</b>、` : '') + pick.map(([y, x]) => `${y} 年底 ${f2(x.p50)}%`).join('、') +
      (M.lr ? `，長期 ${f2(M.lr.p50)}%` : '') + '。';
  }
  document.getElementById('ppath').innerHTML = txt;

  // dot plot: each participant's year-end midpoint, the median (bar) and the previous SEP's median (hollow diamond)
  (function dots() {
    const el = document.getElementById('pc4'); if (!S || !S.dots) return;
    const draw = () => {
      const W = fitW(el, 460), H = 330, pl = 40, pr = 40, pt = 50, pb = 46, x0 = pl, x1 = W - pr, ya = pt, yb = H - pb;
      const ys = S.years, rates = ys.flatMap(y => Object.keys(S.dots[y] || {}).map(Number)), all = rates.concat(mid == null ? [] : [mid]);
      const lo0 = Math.min(...all) - 0.25, hi0 = Math.max(...all) + 0.25, nLg = 2 + (P ? 1 : 0) + (mid != null ? 1 : 0);
      const gy = nice(lo0, hi0 + (hi0 - lo0) * 0.11 * nLg, 6), Y = v => yb - (v - gy.lo) / (gy.hi - gy.lo) * (yb - ya);   // headroom for the legend
      const cw = (x1 - x0) / ys.length, CX = j => x0 + cw * (j + 0.5), maxN = Math.max(...ys.flatMap(y => Object.values(S.dots[y] || {}))), r = Math.min(3.2, cw * 0.8 / maxN / 2.3), sp = r * 2.3;
      let g = '';
      for (let v = gy.lo; v <= gy.hi + 1e-9; v += gy.step) g += `<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" stroke="${css('--grid')}"/><text x="${x0 - 5}" y="${Y(v) + 3.5}" font-size="11" text-anchor="end">${fmtT(v, gy.step)}</text><text x="${x1 + 5}" y="${Y(v) + 3.5}" font-size="11">${fmtT(v, gy.step)}</text>`;
      if (mid != null) g += `<line x1="${x0}" x2="${x1}" y1="${Y(mid)}" y2="${Y(mid)}" stroke="${css('--axis')}" stroke-dasharray="3 3"/>`;
      ys.forEach((y, j) => {
        if (j) g += `<line x1="${x0 + cw * j}" x2="${x0 + cw * j}" y1="${ya}" y2="${yb}" stroke="${css('--grid')}"/>`;
        g += `<text x="${CX(j)}" y="${yb + 15}" font-size="11" text-anchor="middle">${y === 'Longer run' ? 'Longer run' : y}</text>`;
        for (const [rt, n] of Object.entries(S.dots[y] || {})) for (let k = 0; k < n; k++) {
          const off = (k - (n - 1) / 2) * sp; g += `<circle cx="${CX(j) + off}" cy="${Y(+rt)}" r="${r}" fill="${css('--c1')}"><title>${y}: ${(+rt).toFixed(3)}% (${n})</title></circle>`;
        }
        const md_ = S.vars.ffr.median[j]; if (md_ != null) g += `<line x1="${CX(j) - cw * 0.42}" x2="${CX(j) + cw * 0.42}" y1="${Y(md_)}" y2="${Y(md_)}" stroke="${css('--c2')}" stroke-width="2"/>`;
        const pj = P ? P.years.indexOf(y) : -1, pm = pj >= 0 ? P.vars.ffr.median[pj] : null;
        if (pm != null) { const cx = CX(j) + cw * 0.36, cy = Y(pm); g += `<path d="M${cx} ${cy - 5}L${cx + 5} ${cy}L${cx} ${cy + 5}L${cx - 5} ${cy}Z" fill="none" stroke="${css('--c4')}" stroke-width="1.4"/>`; }
      });
      g += `<rect x="${x0}" y="${ya}" width="${x1 - x0}" height="${yb - ya}" fill="none" stroke="${css('--frame')}" stroke-width=".8"/>`;
      g += `<text x="${W / 2}" y="16" font-size="12.5" text-anchor="middle" style="fill:${css('--ink')}">FOMC Dot Plot, ${MON[+S.date.slice(5, 7) - 1]} ${S.date.slice(0, 4)}</text>`;
      g += `<text x="${W / 2}" y="31" font-size="11" text-anchor="middle" style="fill:${css('--ink')}">Year-end midpoint of target range, %</text>`;
      const lg = [['circle', '--c1', 'Participant'], ['bar', '--c2', 'Median'], ...(P ? [['dia', '--c4', `Median, ${MON[+P.date.slice(5, 7) - 1]} ${P.date.slice(0, 4)}`]] : []), ...(mid != null ? [['dash', '--axis', 'Current midpoint']] : [])];
      lg.forEach(([k, c, n], i) => { const lx = x0 + 8, ly = ya + 12 + i * 14, col = css(c);
        g += k === 'circle' ? `<circle cx="${lx + 6}" cy="${ly - 3}" r="3" fill="${col}"/>` : k === 'bar' ? `<line x1="${lx}" x2="${lx + 13}" y1="${ly - 3}" y2="${ly - 3}" stroke="${col}" stroke-width="2"/>`
          : k === 'dia' ? `<path d="M${lx + 6} ${ly - 7}L${lx + 10} ${ly - 3}L${lx + 6} ${ly + 1}L${lx + 2} ${ly - 3}Z" fill="none" stroke="${col}" stroke-width="1.4"/>` : `<line x1="${lx}" x2="${lx + 13}" y1="${ly - 3}" y2="${ly - 3}" stroke="${col}" stroke-dasharray="3 3"/>`;
        g += `<text x="${lx + 18}" y="${ly}" font-size="11" style="fill:${col}">${n}</text>`; });
      g += `<text x="${x0 - 30}" y="${H - 4}" font-size="11">Source:  Federal Reserve Board, Summary of Economic Projections</text>`;
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="FOMC dot plot">${g}</svg>`;
    };
    refit(el, draw); draw(); SC.pc4 = { draw };
  })();

  // paths over calendar time: the target-range midpoint so far, SEP year-end medians (latest and previous), SME median with its 25th–75th band
  (function paths() {
    const el = document.getElementById('pc5');
    const T = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
    const hist = []; for (let t = 0; t <= LD; t++) if (DY[t] >= '2025-01-01' && FFTL[t] != null && (t === LD || FFTU[t] !== FFTU[t + 1] || DY[t].slice(5, 7) !== (DY[t + 1] || '').slice(5, 7))) hist.push([T(DY[t]), (FFTL[t] + FFTU[t]) / 2]);
    const sepPts = s => s ? s.years.map((y, j) => y === 'Longer run' ? null : [T(`${y}-12-31`), s.vars.ffr.median[j]]).filter(p => p && p[1] != null) : [];
    const smePts = M ? M.path.filter(x => x.p50 != null).map(x => [T(x.d), x.p50, x.p25, x.p75]) : [];
    const draw = () => {
      const W = fitW(el, 460), H = 330, pl = 40, pr = 40, pt = 50, pb = 46, x0 = pl, x1 = W - pr, ya = pt, yb = H - pb;
      const xs = [...hist, ...sepPts(S), ...sepPts(P), ...smePts].map(p => p[0]), vs = [...hist.map(p => p[1]), ...sepPts(S).map(p => p[1]), ...sepPts(P).map(p => p[1]), ...smePts.flatMap(p => [p[2], p[3]])].filter(v => v != null);
      const lo0 = Math.min(...vs) - 0.1, hi0 = Math.max(...vs) + 0.1, nLg = 1 + (S ? 1 : 0) + (P ? 1 : 0) + (M ? 1 : 0);
      const xa = Math.min(...xs), xb = Math.max(...xs), gy = nice(lo0, hi0 + (hi0 - lo0) * 0.11 * nLg, 6);   // headroom for the legend
      const X = v => x0 + (v - xa) / (xb - xa) * (x1 - x0), Y = v => yb - (v - gy.lo) / (gy.hi - gy.lo) * (yb - ya);
      let g = '';
      for (let v = gy.lo; v <= gy.hi + 1e-9; v += gy.step) g += `<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" stroke="${css('--grid')}"/><text x="${x0 - 5}" y="${Y(v) + 3.5}" font-size="11" text-anchor="end">${fmtT(v, gy.step)}</text><text x="${x1 + 5}" y="${Y(v) + 3.5}" font-size="11">${fmtT(v, gy.step)}</text>`;
      for (let y = new Date(xa).getUTCFullYear() + 1; T(`${y}-01-01`) <= xb; y++) { const x = X(T(`${y}-01-01`)); g += `<line x1="${x}" x2="${x}" y1="${yb}" y2="${yb + 5}" stroke="${css('--axis')}"/><text x="${x}" y="${yb + 16}" font-size="11" text-anchor="middle">${y}</text>`; }
      const tx = X(T(today)); g += `<line x1="${tx}" x2="${tx}" y1="${ya}" y2="${yb}" stroke="${css('--grid')}" stroke-dasharray="2 3"/>`;
      if (smePts.length) { let up = '', dn = ''; smePts.forEach(p => { if (p[2] == null || p[3] == null) return; up += (up ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[3]).toFixed(1); dn = 'L' + X(p[0]).toFixed(1) + ' ' + Y(p[2]).toFixed(1) + dn; });
        if (up) g += `<path d="${up}${dn}Z" fill="${css('--c3')}" fill-opacity=".2"/>`; }
      const line = (pts, c, dash, step) => { if (!pts.length) return ''; let d = ''; pts.forEach((p, i) => { d += i ? (step ? `H${X(p[0]).toFixed(1)}V${Y(p[1]).toFixed(1)}` : `L${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`) : `M${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`; });
        return `<path d="${d}" fill="none" stroke="${css(c)}" stroke-width="1.6" ${dash ? 'stroke-dasharray="4 2.5"' : ''}/>`; };
      const pts = (p, c, hollow) => p.map(q => `<circle cx="${X(q[0])}" cy="${Y(q[1])}" r="3.2" fill="${hollow ? 'none' : css(c)}" stroke="${css(c)}" stroke-width="1.4"/>`).join('');
      g += line(hist, '--ink', 0, 1) + line(smePts, '--c3', 0) + line(sepPts(P), '--c4', 1) + pts(sepPts(P), '--c4', 1) + line(sepPts(S), '--c2', 0) + pts(sepPts(S), '--c2');
      g += `<rect x="${x0}" y="${ya}" width="${x1 - x0}" height="${yb - ya}" fill="none" stroke="${css('--frame')}" stroke-width=".8"/>`;
      g += `<text x="${W / 2}" y="16" font-size="12.5" text-anchor="middle" style="fill:${css('--ink')}">Policy Rate Path: FOMC Median vs. Market Survey</text>`;
      g += `<text x="${W / 2}" y="31" font-size="11" text-anchor="middle" style="fill:${css('--ink')}">Midpoint of target range, %</text>`;
      const lg = [['--ink', 'Actual (target-range midpoint)', 0], ...(S ? [['--c2', `SEP median, ${MON[+S.date.slice(5, 7) - 1]} ${S.date.slice(0, 4)}`, 0]] : []), ...(P ? [['--c4', `SEP median, ${MON[+P.date.slice(5, 7) - 1]} ${P.date.slice(0, 4)}`, 1]] : []),
        ...(M ? [['--c3', `SME median, ${MON[+M.release.slice(5, 7) - 1]} ${M.release.slice(0, 4)} (band: 25th–75th)`, 0]] : [])];
      lg.forEach(([c, n, dash], i) => { const lx = x0 + 8, ly = ya + 12 + i * 14, col = css(c); g += `<line x1="${lx}" x2="${lx + 13}" y1="${ly - 3}" y2="${ly - 3}" stroke="${col}" stroke-width="1.6" ${dash ? 'stroke-dasharray="4 2.5"' : ''}/><text x="${lx + 18}" y="${ly}" font-size="11" style="fill:${col}">${n}</text>`; });
      g += `<text x="${x0 - 30}" y="${H - 4}" font-size="11">Source:  Federal Reserve Board (SEP, target range); FRBNY (SME)</text>`;
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Policy rate path">${g}</svg>`;
    };
    refit(el, draw); draw(); SC.pc5 = { draw };
  })();

  // SEP medians, latest against the previous, for every variable; then the SME path
  (function tables() {
    let h = '';
    if (S) {
      const names = { gdp: '實質 GDP 成長（Q4/Q4）', ur: '失業率（Q4 平均）', pce: 'PCE 物價（Q4/Q4）', core: '核心 PCE 物價（Q4/Q4）', ffr: '聯邦資金利率（年底）' };
      h += `<thead><tr><th>SEP 中位數，%</th>${S.years.map(y => `<th class="vl">${y === 'Longer run' ? '長期' : y}</th>`).join('')}</tr></thead><tbody>`;
      for (const k of ['gdp', 'ur', 'pce', 'core', 'ffr']) {
        const v = S.vars[k]; if (!v) continue;
        h += `<tr><td><b>${names[k]}</b> <span class="note">${fmtDate(S.date)}</span></td>${v.median.map(x => `<td class="vl"><b>${x == null ? '—' : f2(x)}</b></td>`).join('')}</tr>`;
        if (P && P.vars[k]) h += `<tr><td class="note">前次 ${fmtDate(P.date)}</td>${S.years.map(y => { const j = P.years.indexOf(y), x = j < 0 ? null : P.vars[k].median[j]; return `<td class="vl note">${x == null ? '—' : f2(x)}</td>`; }).join('')}</tr>`;
      }
      h += '</tbody>';
    }
    if (M) {
      h += `<thead><tr><th>SME 聯邦資金利率眾數預測，%</th><th class="vl" colspan="${S ? S.years.length : 3}">第 25 / 中位數 / 第 75 百分位</th></tr></thead><tbody>` +
        M.path.map(x => `<tr><td>${x.h.replace(/\./g, '')}</td><td class="vl" colspan="${S ? S.years.length : 3}">${f2(x.p25)} / <b>${f2(x.p50)}</b> / ${f2(x.p75)}</td></tr>`).join('') +
        (M.lr ? `<tr><td>長期</td><td class="vl" colspan="${S ? S.years.length : 3}">${f2(M.lr.p25)} / <b>${f2(M.lr.p50)}</b> / ${f2(M.lr.p75)}</td></tr>` : '') + '</tbody>';
    }
    document.getElementById('psep').innerHTML = h;
    document.getElementById('pnote2').textContent = `資料來源：聯準會理事會 Summary of Economic Projections（${sd.map(fmtDate).join('、')}）；紐約聯準銀行 Survey of Market Expectations 資料檔（最新一期${M ? `問卷 ${fmtDate(M.release)} 發出` : ' n.a.'}，全體受訪者）。SEP 的利率中位數四捨五入到 0.1，點陣圖是 1/8 個百分點的區間中點；SME 數值為該行資料檔所列，四捨五入到小數點後兩位（例如 3.875 顯示為 3.88）。SME 結果約在會議後三週公布。`;
  })();
})();

/* ---------- real policy rate ---------- */
const lineChart = (id, def, o) => {
  const el = document.getElementById(id); el.innerHTML = '<div class="plot"></div><div class="tb"></div>';
  const plot = el.querySelector('.plot'), tb = el.querySelector('.tb'), RR = { '5Y': 60, '10Y': 120, Max: 0 }, L = Math.max(...o.series.map(s => lastI(s.v)));
  let r = store.get(id) || def; if (!(r in RR)) r = def;
  const draw = () => {
    const first = Math.max(0, MO.findIndex((_, i) => o.series.some(s => s.v[i] != null))), start = RR[r] ? Math.max(first, L + 1 - RR[r]) : first;
    hv(plot, { W: 460, H: 330, months: MO.slice(0, L + 1), start, title: o.title, sub: o.sub, src: o.src, ref: o.ref,
      series: o.series.map(s => ({ ...s, v: s.v.slice(0, L + 1), axis: s.axis || 'L' })), fmt: v => v.toFixed(2) });
    tb.innerHTML = `<span class="seg" role="group" aria-label="Range">${Object.keys(RR).map(k => `<button type="button" data-r="${k}" aria-pressed="${k === r}">${k}</button>`).join('')}</span>`;
  };
  tb.addEventListener('click', ev => { const b = ev.target.closest('button[data-r]'); if (!b) return; r = b.dataset.r; store.set(id, r); draw(); });
  refit(el, draw); draw(); SC[id] = { draw };
};
lineChart('pc2', 'Max', { title: 'Real Policy Rate', sub: 'EFFR (monthly avg.) less 12-month inflation, %', src: 'FRBNY; BEA; Federal Reserve Bank of Dallas', ref: 0,
  series: [{ name: 'Less core PCE inflation', v: RR_CORE, c: '--c1' }, { name: 'Less trimmed-mean PCE inflation', v: RR_TRIM, c: '--c2' }] });
lineChart('pc3', '10Y', { title: 'Policy Rate vs. Inflation', sub: '%', src: 'FRBNY; BEA; Federal Reserve Bank of Dallas', ref: 2,
  series: [{ name: 'EFFR (monthly avg.)', v: EFFRM, c: '--ink' }, { name: 'Core PCE, % y/y', v: CORE, c: '--c1' }, { name: 'Trimmed-mean PCE, % y/y', v: TRIM, c: '--c2' }] });

/* ---------- dual mandate scorecard ---------- */
(function mandate() {
  const sk = Object.keys(Q.sep || {}).sort().pop(), URLR = sk ? Q.sep[sk].vars.ur.median[Q.sep[sk].vars.ur.median.length - 1] : null;
  const rows = [['物價'], ['PCE 年增', HEAD, 2], ['核心 PCE 年增', CORE, 2], ['截尾平均 PCE 年增（達拉斯）', TRIM, 2], ['Median CPI 年增（克里夫蘭）', MED, null],
    ['核心 CPI 年增', CCPI, null], ['核心 sticky CPI 年增（亞特蘭大）', STK, null], ['就業'], ['失業率（目標欄：最新 SEP 的長期中位數）', UR, URLR]];
  let h = `<thead><tr><th>%</th><th class="vl">最新</th><th class="vl">月份</th><th class="vl">3 個月前</th><th class="vl">12 個月前</th><th class="vl">目標</th></tr></thead><tbody>`;
  for (const [n, a, tg] of rows) {
    if (!a) { h += `<tr class="gh"><td colspan="6">${n}</td></tr>`; continue; }
    const t = lastI(a); if (t < 0) continue;
    const gap = tg == null ? '' : ` <span class="note">(${a[t] - tg > 0 ? '+' : '−'}${Math.abs(a[t] - tg).toFixed(2)})</span>`;
    h += `<tr><td>${n}</td><td class="vl"><b>${f2(a[t])}</b>${gap}</td><td class="vl note">${mzh(MO[t])}</td><td class="vl">${f2(a[t - 3])}</td><td class="vl">${f2(a[t - 12])}</td><td class="vl">${tg == null ? '—' : f2(tg)}</td></tr>`;
  }
  document.getElementById('pdm').innerHTML = h + '</tbody>';
})();

/* ---------- indicators FOMC participants cite (automation/fed_watch.json) ---------- */
(function watch() {
  const W = Q.watch || [], SP = Q.speeches || []; if (!W.length) return;
  document.getElementById('watchSec').hidden = false;
  const per = p => /Q\d$/.test(p) ? p.replace('-', ' ') : mzh(p);
  const val = (v, u) => v == null ? 'n.a.' : f2(v) + (u || '');
  const who = cs => cs.map(c => `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.official)} ${+c.date.slice(5, 7)}/${+c.date.slice(8)}</a>`).join('、');
  let h = `<thead><tr><th>指標</th><th class="vl">最新</th><th class="vl">期間</th><th class="vl">比較</th><th>補充</th><th>誰提到</th></tr></thead><tbody>`, g = '';
  for (const w of W) {
    if (w.group !== g) { g = w.group; h += `<tr class="gh"><td colspan="6">${esc(g)}</td></tr>`; }
    const ex = w.extra.filter(e => e[1] != null).map(e => `${esc(e[0])} ${typeof e[1] === 'number' ? (Number.isInteger(e[1]) ? e[1] : f2(e[1])) : esc(e[1])}`).join('；');
    h += `<tr><td style="white-space:normal;min-width:16em"><a href="#${w.page}">${esc(w.label)}</a>${w.how ? `<div class="note" style="white-space:normal">${esc(w.how)}</div>` : ''}</td><td class="vl"><b>${val(w.value, w.unit)}</b></td><td class="vl note">${per(w.period)}</td>` +
      `<td class="vl">${w.cmp == null ? '—' : `${esc(w.cmp_label)} ${val(w.cmp, w.unit)}`}</td><td style="white-space:normal;text-align:left;min-width:10em">${ex}</td><td style="white-space:normal;text-align:left">${who(w.cites)}</td></tr>`;
  }
  document.getElementById('pwt').innerHTML = h + '</tbody>';
  // the lead: one line per speech, newest first, with what that official looks at and where it stands now
  const byId = Object.fromEntries(W.map(w => [w.id, w]));
  const lines = [...SP].sort((a, b) => a.date < b.date ? 1 : -1).map(s => {
    const ids = [...new Set(s.points.flatMap(p => p.indicators))].filter(i => byId[i]).slice(0, 3);
    return `<b>${esc(s.official)}</b>（${esc(s.role)}，${+s.date.slice(5, 7)}/${+s.date.slice(8)}〈<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>〉）看的指標，最新：` +
      ids.map(i => `${esc(byId[i].short)} ${val(byId[i].value, byId[i].unit)}`).join('、') + '。';
  });
  document.getElementById('pwl').innerHTML = lines.join('<br>');
  document.getElementById('pwn').textContent = '每個指標的「誰提到」連到官方講稿，指標名稱下方是本站的算法。講稿清單在 automation/fed_watch.json，新的演講要先在官網讀過才會加入。';
})();

/* ---------- FOMC calendar ---------- */
(function calendar() {
  const up = MEET.filter(x => x.end >= today).slice(0, 6), rel = Q.releases || [];
  let h = `<thead><tr><th>會議</th><th class="vl">SEP</th><th class="vl">緘默期開始</th><th style="text-align:left;white-space:normal">會前公布的主要數據</th></tr></thead><tbody>`;
  let from = prev ? addDays(prev.end, 1) : today;
  for (const x of up) {
    const lo = from > today ? from : today, due = rel.filter(r => r.d >= lo && r.d < x.end).map(r => `${zhDate(r.d)} ${r.n}`);
    h += `<tr><td>${mRange(x)}${x.label ? ` <span class="note">${x.label}</span>` : ''}</td><td class="vl">${x.sep === true ? '✓' : x.sep === false ? '' : '<span class="note">未標示</span>'}</td>` +
      `<td class="vl">${fmtDate(blackout(x))}</td><td style="text-align:left;white-space:normal;line-height:1.5">${due.length ? due.join('、') : '<span class="note">—</span>'}</td></tr>`;
    from = addDays(x.end, 1);
  }
  document.getElementById('pcal').innerHTML = h + '</tbody>';
  // years with a listed meeting whose SEP mark is still null; a fixed sentence went stale once fomc.json had the marks (observation 0045)
  const unm = [...new Set(MEET.filter(x => x.sep == null).map(x => x.end.slice(0, 4)))];
  document.getElementById('pnote').textContent = `資料來源：聯準會理事會 FOMC 會議日程（核對：${Q.fomc_checked || 'n.a.'}）與對外溝通政策；目標區間與管理利率取自聯準會理事會與紐約聯準銀行；PCE 取自 BEA，截尾平均 PCE 取自達拉斯聯準銀行，median CPI 取自克里夫蘭聯準銀行，sticky CPI 取自亞特蘭大聯準銀行，失業率取自 BLS。會前數據只列本站追蹤的 BLS、BEA、Census 公布日。${unm.length ? `${unm.join('、')} 年哪些會議附 SEP，理事會尚未標示。` : ''}`;
})();
/* ---------- policy stance: financial conditions (moved from the liquidity page) ---------- */
// Financial conditions: Chicago Fed NFCI (contributions stacked, index and adjusted index as lines) and the San Francisco Fed
// proxy funds rate against the effective funds rate; both weekly, dated the Friday each week ends, on their own axis
(function finConditions() {
  const FD = Q.fdates || [], f_ = k => (Q.f || {})[k] || FD.map(() => null);
  const NF = f_('NFCI'), NR = f_('NFCI_R'), NC = f_('NFCI_C'), NL = f_('NFCI_L'), AN = f_('ANFCI'), PF = f_('PFR'), PE = f_('PFR_EFFR');
  const LF = lastI(NF), LP = lastI(PF); if (LF < 0 && LP < 0) return;
  document.getElementById('fcSec').hidden = false;
  const yAgo = (a, t) => { const cut = `${+FD[t].slice(0, 4) - 1}${FD[t].slice(4)}`; let j = -1; for (let i = 0; i <= t; i++) if (FD[i] <= cut && a[i] != null) j = i; return j; };
  const sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
  let txt = '';
  if (LF >= 0) {
    const p1 = LF - 1, p4 = LF - 4, ya = yAgo(NF, LF);
    txt += `截至 ${fmtDate(FD[LF])} 當週，NFCI 為 <b>${f2(NF[LF])}</b>（${NF[LF] < 0 ? '比歷史平均寬鬆' : '比歷史平均緊'}），較前週 ${sg(NF[LF] - NF[p1])}、較 4 週前 ${sg(NF[LF] - NF[p4])}，一年前為 ${f2(NF[ya])}。` +
      `三類貢獻：風險 ${f2(NR[LF])}、信用 ${f2(NC[LF])}、槓桿 ${f2(NL[LF])}。調整後的 ANFCI 為 ${f2(AN[LF])}，${AN[LF] < 0 ? '以目前的景氣而言金融條件也偏寬鬆' : '以目前的景氣而言金融條件偏緊'}。`;
  }
  if (LP >= 0) {
    const gap = PF[LP] - PE[LP], ya = yAgo(PF, LP), g0 = ya >= 0 ? PF[ya] - PE[ya] : null;
    txt += `舊金山聯準銀行的代理聯邦資金利率（${fmtDate(FD[LP])} 當週）為 <b>${f2(PF[LP])}%</b>，EFFR ${f2(PE[LP])}%，高出 <b>${f2(gap)}</b> 個百分點${g0 == null ? '' : `（一年前高出 ${f2(g0)}）`}，代表整體金融條件${gap > 0 ? '比政策利率本身所代表的更緊' : '比政策利率本身所代表的更寬鬆'}。`;
  }
  document.getElementById('lfc').innerHTML = txt;
  const RR = { '2Y': 2, '5Y': 5, '10Y': 10, Max: 0 };
  const ranged = (id, def, build) => {
    const el = document.getElementById(id); el.innerHTML = '<div class="plot"></div><div class="tb"></div>';
    const plot = el.querySelector('.plot'), tb = el.querySelector('.tb'), L = build.last;
    let r = store.get(id) || def; if (!(r in RR)) r = def;
    const draw = () => {
      const first = FD.findIndex((_, i) => build.series.some(s => s.v[i] != null));
      const cut = RR[r] ? `${+FD[L].slice(0, 4) - RR[r]}${FD[L].slice(4)}` : '', start = Math.max(first, FD.findIndex(m => m > cut));
      hv(plot, { W: 460, H: 330, months: FD.slice(0, L + 1), start, title: build.title, sub: build.sub, src: build.src, stack: build.stack, ref: build.ref,
        series: build.series.map(s => ({ ...s, v: s.v.slice(0, L + 1), axis: 'L' })), fmt: v => v.toFixed(2) });
      tb.innerHTML = `<span class="seg" role="group" aria-label="Range">${Object.keys(RR).map(k => `<button type="button" data-r="${k}" aria-pressed="${k === r}">${k}</button>`).join('')}</span>`;
    };
    tb.addEventListener('click', ev => { const b = ev.target.closest('button[data-r]'); if (!b) return; r = b.dataset.r; store.set(id, r); draw(); });
    refit(el, draw); draw(); SC[id] = { draw };
  };
  if (LF >= 0) ranged('lf1', '5Y', { last: LF, stack: 1, title: 'Chicago Fed National Financial Conditions Index', sub: 'Contributions to the index; positive = tighter than average', src: 'Federal Reserve Bank of Chicago',
    series: [{ name: 'Risk', v: NR, c: '--c2' }, { name: 'Credit', v: NC, c: '--c1' }, { name: 'Leverage', v: NL, c: '--c3' },
      { name: 'NFCI', v: NF, c: '--ink', line: 1 }, { name: 'Adjusted NFCI', v: AN, c: '--c4', line: 1, dash: 1 }] });
  if (LP >= 0) ranged('lf2', 'Max', { last: LP, title: 'Proxy Funds Rate vs. Effective Funds Rate', sub: '%, weekly', src: 'Federal Reserve Bank of San Francisco',
    series: [{ name: 'Proxy funds rate', v: PF, c: '--c2' }, { name: 'Effective federal funds rate', v: PE, c: '--c1' }] });
})();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { for (const k in SC) SC[k].draw(); });
