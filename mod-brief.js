mount('tpl-brief');
/* ---------- release brief: the checked bullets, the two charts this month's data made most worth showing, links ---------- */
(function () {
  const B = (window.BRIEF_DATA || {}).briefs || [];
  const cur = BRIEF_ID ? B.find(b => b.id === BRIEF_ID) : B[0];
  const $ = id => document.getElementById(id);
  if (!cur) { $('hd').textContent = BRIEF_ID ? `找不到報告 ${BRIEF_ID}` : '還沒有分析報告'; $('bkp').hidden = true; $('bch').hidden = true; return; }
  const KIND = { cpi: 'CPI', pce: 'PCE' }, PAGE = { cpi: 'CPI 頁', pce: 'PCE 頁' };
  $('dt').textContent = cur.pub ? `Released ${fmtDate(cur.pub)}` : cur.month;
  $('hd').textContent = `${cur.month_zh} ${KIND[cur.kind] || cur.kind.toUpperCase()}：分析報告`;
  $('bkp').innerHTML = `<h2>重點</h2><ol>${cur.bullets.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` +
    `<span class="src">${cur.source === 'claude' ? '文字由 Claude 根據事實表撰寫，每個數字都已核對過事實表。' : '文字由規則模板產生（撰寫的文字尚未完成，或沒有通過數字核對）。'}${(cur.kind === 'cpi' || cur.kind === 'pce') && cur.blocks_sum != null && cur.core_mom != null && cur.blocks_sum !== cur.core_mom ? ` 三個區塊的貢獻加總 ${cur.blocks_sum.toFixed(2)}，與核心月增 ${cur.core_mom.toFixed(2)} 的差距來自權重估算與四捨五入。` : ''}</span>`;
  // charts: line / bar / stack through the site's chart engine; hbar (one bar per item) drawn here
  const host = $('bcharts');
  host.innerHTML = cur.charts.map((c, k) => `<div class="hv" id="bc${k}"></div>`).join('');
  cur.charts.forEach((c, k) => {
    const el = document.getElementById(`bc${k}`);
    if (c.type === 'hbar') {
      const draw = () => {
        const W = fitW(el, 460), H = 330, pl = 12, pr = 40, pt = 50, pb = 46, x0 = pl, x1 = W - pr, ya = pt, yb = H - pb;
        const it = c.items, vmax = Math.max(...it.map(x => Math.abs(x.v)), 0.01), lo = Math.min(0, ...it.map(x => x.v)), hi = Math.max(0, ...it.map(x => x.v));
        const g0 = nice(lo, hi + (hi - lo) * 0.15, 4), X = v => x0 + (v - g0.lo) / (g0.hi - g0.lo) * (x1 - x0), rh = (yb - ya) / it.length;
        let g = '';
        for (let v = g0.lo; v <= g0.hi + 1e-9; v += g0.step) g += `<line x1="${X(v)}" x2="${X(v)}" y1="${ya}" y2="${yb}" stroke="${css('--grid')}"/><text x="${X(v)}" y="${yb + 15}" font-size="11" text-anchor="middle">${fmtT(v, g0.step)}</text>`;
        g += `<line x1="${X(0)}" x2="${X(0)}" y1="${ya}" y2="${yb}" stroke="${css('--axis')}"/>`;
        it.forEach((x, j) => { const y = ya + rh * j, bh = Math.min(26, rh * 0.5), xa = Math.min(X(0), X(x.v)), xb = Math.max(X(0), X(x.v));
          g += `<text x="${x0 + 2}" y="${y + rh * 0.5 - bh / 2 - 6}" font-size="11.5" style="fill:${css('--ink')}">${esc(x.name.length > 58 ? x.name.slice(0, 56) + '…' : x.name)}</text>`;
          g += `<rect x="${xa}" y="${y + rh * 0.5 - bh / 2}" width="${Math.max(1, xb - xa)}" height="${bh}" fill="${css(x.v >= 0 ? '--c2' : '--c1')}"/>`;
          g += `<text x="${xb + 5}" y="${y + rh * 0.5 + 4}" font-size="11">${(x.v >= 0 ? '+' : '−') + Math.abs(x.v).toFixed(2)}  ${esc(x.note || '')}</text>`; });
        g += `<rect x="${x0}" y="${ya}" width="${x1 - x0}" height="${yb - ya}" fill="none" stroke="${css('--frame')}" stroke-width=".8"/>`;
        g += `<text x="${W / 2}" y="16" font-size="12.5" text-anchor="middle" style="fill:${css('--ink')}">${esc(c.title)}</text><text x="${W / 2}" y="31" font-size="11" text-anchor="middle" style="fill:${css('--ink')}">${esc(c.sub)}</text>`;
        g += `<text x="${x0}" y="${H - 4}" font-size="11">Source:  ${esc(c.src)}</text>`;
        el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(c.title)}">${g}</svg>`;
      };
      refit(el, draw); draw(); SC['bc' + k] = { draw };
      return;
    }
    const months = c.months, start = Math.max(0, months.length - 36);
    const draw = () => hv(el, { W: 460, H: 330, months, start, title: c.title, sub: c.sub, src: c.src, ref: c.ref, bar: c.type === 'bar', stack: c.type === 'stack',
      series: c.series.map(s => ({ ...s, axis: s.axis || 'L' })), fmt: v => v.toFixed(2) });
    refit(el, draw); draw(); SC['bc' + k] = { draw };
  });
  const NAMES = { core_pace: '核心月增走勢', blocks: '核心的來源', outliers: '異常分項', underlying: '底層通膨對照', energy: '能源擺盪', trimmed: '核心對截尾平均', supply_demand: '供給與需求' };
  $('bwhy').textContent = '這兩張圖依本月數據挑選。各候選圖的分數與理由：' + cur.why.map(w => `${NAMES[w.id] || w.id} ${w.score.toFixed(2)}（${w.why}）`).join('；') + '。';
  $('blink').innerHTML = `<a href="#${cur.page}">看完整的${PAGE[cur.kind] || cur.page} →</a>`;
  $('blist').innerHTML = `<thead><tr><th>報告</th><th class="vl">公布日</th></tr></thead><tbody>` +
    B.map(b => `<tr${b.id === cur.id ? ' class="cur"' : ''}><td><a href="#brief-${b.id}">${esc(b.month_zh)} ${esc(KIND[b.kind] || b.kind)}</a></td><td class="vl">${b.pub ? fmtDate(b.pub) : ''}</td></tr>`).join('') + '</tbody>';
  $('bnote').textContent = '報告在數據公布當晚由夜間排程產生：程式先從官方數據算出事實表並依規則挑圖，再由 Claude 根據事實表撰寫重點；程式會核對文字裡的每個數字都出現在事實表中，沒通過就改用規則模板。核對只確認數字存在於事實表，不檢查它對應的是哪一項。';
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { for (const k in SC) SC[k].draw(); });
})();
