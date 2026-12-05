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

document.getElementById('dt').textContent = `Daily to ${fmtDate(DY[LD])}`;
document.getElementById('hd').textContent = `聯邦資金目標區間 ${f2(FFTL[tR])}–${f2(FFTU[tR])}%` + (next ? `，下次 FOMC ${next.start.slice(0, 7) === next.end.slice(0, 7) ? `${+next.start.slice(5, 7)} 月 ${+next.start.slice(8)}–${+next.end.slice(8)} 日` : `${zhDate(next.start)}–${zhDate(next.end)}`}${next.sep ? '（附經濟預測）' : ''}` : '');

// monthly gauges
const EFFRM = m('EFFR'), CORE = yoy(m('PCE_CORE')), HEAD = yoy(m('PCE_ALL')), TRIM = m('DAL_TM12'), MED = comp12(m('CLV_MED')), CCPI = yoy(m('CPI_CORE')), UR = m('UNRATE'), STK = m('ATL_CSTK');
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
  const rows = [['物價'], ['PCE 年增', HEAD, 2], ['核心 PCE 年增', CORE, 2], ['截尾平均 PCE 年增（達拉斯）', TRIM, 2], ['Median CPI 年增（克里夫蘭）', MED, null],
    ['核心 CPI 年增', CCPI, null], ['核心 sticky CPI 年增（亞特蘭大）', STK, null], ['就業'], ['失業率', UR, null]];
  let h = `<thead><tr><th>%</th><th class="vl">最新</th><th class="vl">月份</th><th class="vl">3 個月前</th><th class="vl">12 個月前</th><th class="vl">目標</th></tr></thead><tbody>`;
  for (const [n, a, tg] of rows) {
    if (!a) { h += `<tr class="gh"><td colspan="6">${n}</td></tr>`; continue; }
    const t = lastI(a); if (t < 0) continue;
    const gap = tg == null ? '' : ` <span class="note">(${a[t] - tg > 0 ? '+' : '−'}${Math.abs(a[t] - tg).toFixed(2)})</span>`;
    h += `<tr><td>${n}</td><td class="vl"><b>${f2(a[t])}</b>${gap}</td><td class="vl note">${mzh(MO[t])}</td><td class="vl">${f2(a[t - 3])}</td><td class="vl">${f2(a[t - 12])}</td><td class="vl">${tg == null ? '—' : f2(tg)}</td></tr>`;
  }
  document.getElementById('pdm').innerHTML = h + '</tbody>';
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
  document.getElementById('pnote').textContent = `資料來源：聯準會理事會 FOMC 會議日程（核對：${Q.fomc_checked || 'n.a.'}）與對外溝通政策；目標區間與管理利率取自聯準會理事會與紐約聯準銀行；PCE 取自 BEA，截尾平均 PCE 取自達拉斯聯準銀行，median CPI 取自克里夫蘭聯準銀行，sticky CPI 取自亞特蘭大聯準銀行，失業率取自 BLS。會前數據只列本站追蹤的 BLS、BEA、Census 公布日。2027 年哪些會議附 SEP，理事會尚未標示。`;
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
