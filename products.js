// แท็บ "สินค้า" บน Live Performance Dashboard (21/12/2026) — อ่าน data/products_index.json + data/products_<ช่อง>_<YYYY-MM>.json (สร้างโดย product_store.py บน VPS)
// ทุกช่องแยกกัน ไม่มีปุ่มรวม (เจ้าของกำหนด) · ทั้งไลฟ์นับเป็นวันที่เริ่มไลฟ์ เหมือนแท็บรายวัน · อัตราทุกตัวคิดใหม่จากยอดรวมของช่วง ห้ามเฉลี่ย
(() => {
  const L = (th, en) => (LANG === 'th' ? th : en);
  const S = { brand: 'steapex', unit: 'day', at: null, sort: 'gmv', desc: true, q: '' };
  let INDEX = null, token = 0, shown = [];
  const cache = {};
  const get = (f) => (cache[f] = cache[f] || fetch('data/' + f, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); }).catch((e) => { delete cache[f]; throw e; }));
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---- วันที่ (ใช้ UTC ล้วน กันโซนเวลาเครื่องคนดู) ----
  const D = (s) => new Date(s + 'T00:00:00Z'), iso = (d) => d.toISOString().slice(0, 10), add = (s, n) => iso(new Date(+D(s) + n * 86400000));
  const startOf = (u, s) => (u === 'day' ? s : u === 'month' ? s.slice(0, 8) + '01' : add(s, -((D(s).getUTCDay() + 6) % 7)));          // สัปดาห์ = จันทร์–อาทิตย์
  const endOf = (u, a) => (u === 'day' ? a : u === 'week' ? add(a, 6) : add(startOf('month', add(a, 32)), -1));
  const dm = (s) => `${s.slice(8)}/${s.slice(5, 7)}`;
  const label = (u, a) => (u === 'day' ? `${dm(a)}/${a.slice(0, 4)}` : u === 'week' ? `${dm(a)} - ${dm(add(a, 6))}/${add(a, 6).slice(0, 4)}` : `${(LANG === 'th' ? MONTH_NAMES_TH : MONTH_NAMES_EN)[+a.slice(5, 7) - 1]} ${a.slice(0, 4)}`);
  const daysIn = (a, b) => { const o = []; for (let d = a; d <= b; d = add(d, 1)) o.push(d); return o; };
  function periods(b) { const o = []; for (let a = startOf(S.unit, b.last); a >= startOf(S.unit, b.first); a = startOf(S.unit, add(a, -1))) o.push(a); return o; }

  const div = (a, b, k = 1) => (a != null && b > 0 ? (a / b) * k : null);
  const rates = (x) => Object.assign(x, { ctr: div(x.clicks, x.impressions, 100), cartRate: div(x.cart, x.clicks, 100), ctor: div(x.orders, x.clicks, 100), aov: div(x.gmv, x.main_orders), pay: div(x.orders, x.created_orders, 100), gpm: div(x.gmv, x.impressions, 1000) });
  // รวมยอดหลายวัน → {rows, total, lives, missing}
  async function load(b, from, to) {
    const list = daysIn(from, to), months = [...new Set(list.map((d) => d.slice(0, 7)))].filter((m) => b.months.includes(m));
    const files = Object.fromEntries(await Promise.all(months.map(async (m) => [m, await get(`products_${b.key}_${m}.json`)])));
    const by = new Map(); let lives = 0, has = 0;
    for (const d of list) {
      const f = files[d.slice(0, 7)], day = f?.days[d];
      if (!day) continue;
      lives += day.lives; has++;
      for (const [id, ...v] of day.rows) {
        const x = by.get(id) || { id, name: f.names[id]?.[0] || id, image: f.names[id]?.[1] || '' }; by.set(id, x);
        f.cols.forEach((c, i) => { if (v[i] == null) return; x[c] = c === 'stock' || c === 'price' ? v[i] : (x[c] || 0) + v[i]; });
      }
    }
    const rows = [...by.values()].map(rates), total = {};
    for (const r of rows) for (const c of ['gmv', 'items', 'orders', 'main_orders', 'created_orders', 'impressions', 'clicks', 'cart']) if (r[c] != null) total[c] = (total[c] || 0) + r[c];
    for (const r of rows) r.share = div(r.gmv, total.gmv, 100);
    return { rows, total: rates(total), lives, has };
  }

  const int = (v) => Math.round(v).toLocaleString('en-US'), baht = (v) => '฿' + int(v), pc = (v) => v.toFixed(2) + '%';
  const COLS = [
    ['gmv', 'GMV', 'GMV', baht], ['share', 'สัดส่วน', 'Share', (v) => v.toFixed(1) + '%'], ['items', 'ขายได้ (ชิ้น)', 'Items sold', int], ['orders', 'ออเดอร์', 'Orders', int],
    ['impressions', 'การแสดงผล', 'Impressions', int], ['clicks', 'คลิก', 'Clicks', int], ['ctr', 'CTR', 'CTR', pc], ['cart', 'เพิ่มลงตะกร้า', 'Add to cart', int], ['cartRate', 'ตะกร้า/คลิก', 'Cart rate', pc],
    ['ctor', 'CTOR', 'CTOR', pc], ['aov', 'AOV', 'AOV', baht], ['gpm', 'GMV/พันการแสดงผล', 'GMV/1K impr.', baht], ['pay', 'จ่ายสำเร็จ', 'Payment rate', pc], ['buyers', 'ลูกค้า', 'Customers', int],
    ['direct_gmv', 'GMV ตรง', 'Direct GMV', baht], ['direct_items', 'ชิ้น (ตรง)', 'Direct items', int], ['stock', 'สต็อก', 'Stock', int], ['price', 'ราคาขาย', 'Price', baht],
  ];
  const TIPS = {
    ctr: ['คลิก ÷ การแสดงผลสินค้า', 'Clicks ÷ impressions'], ctor: ['ออเดอร์ที่จ่ายแล้ว ÷ คลิก', 'Paid orders ÷ clicks'], aov: ['GMV ÷ ออเดอร์หลัก (ออเดอร์เดียวซื้อหลายแบบนับ 1)', 'GMV ÷ main orders'],
    orders: ['ออเดอร์ SKU ที่จ่ายเงินแล้ว', 'Paid SKU orders'], pay: ['ออเดอร์ที่จ่ายแล้ว ÷ ออเดอร์ที่สร้าง', 'Paid ÷ created orders'], buyers: ['รวมจากทุกไลฟ์ คนเดิมที่ซื้อหลายไลฟ์ถูกนับซ้ำ', 'Summed per LIVE; repeat buyers are counted again'],
    direct_gmv: ['ยอดที่ TikTok นับเป็นการขายตรงจากสินค้านี้', 'GMV TikTok attributes directly to this product'], direct_items: ['จำนวนชิ้นที่ TikTok นับเป็นการขายตรง', 'Items TikTok attributes directly'],
    stock: ['สต็อกตอนที่อ่านล่าสุด · ไลฟ์ก่อน 18/12/2026 เป็นสต็อกของวันที่ดึงย้อนหลัง', 'Stock at last read; for LIVEs before 18/12/2026 it is the stock on the backfill date'], price: ['ราคาตอนที่อ่านล่าสุด', 'Price at last read'],
  };
  const cell = (c, r) => (r[c[0]] == null ? '–' : c[3](r[c[0]]));

  const css = document.createElement('style');
  css.textContent = `
  #prodWrap .pd-bar { display:flex; flex-wrap:wrap; gap:8px 14px; align-items:center; margin-bottom:12px; }
  #prodWrap .pd-g { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
  #prodWrap select, #prodWrap input { background:var(--surface-2); color:var(--text); border:1px solid var(--border); border-radius:8px; padding:7px 10px; font:600 13px inherit; font-family:inherit; }
  #prodWrap input { min-width:200px; } #prodWrap :is(select,input,button,th):focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
  #prodWrap .sort-btn.on { color:#1a1006; }
  #prodWrap .pd-kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(125px,1fr)); gap:8px; margin-bottom:12px; }
  #prodWrap .pd-kpi { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:10px 12px; }
  #prodWrap .pd-k { font-size:11px; color:var(--text-muted); } #prodWrap .pd-v { font-size:18px; font-weight:800; font-variant-numeric:tabular-nums; } #prodWrap .pd-d { font-size:11px; font-weight:700; color:var(--text-muted); }
  #prodWrap .up { color:var(--good); } #prodWrap .dn { color:var(--bad); }
  #prodWrap .pd-scroll { overflow:auto; max-height:75vh; background:var(--surface); border:1px solid var(--border); border-radius:12px; }
  #prodWrap table { border-collapse:separate; border-spacing:0; font-size:12.5px; font-variant-numeric:tabular-nums; width:100%; }
  #prodWrap th, #prodWrap td { padding:8px 10px; text-align:right; white-space:nowrap; border-bottom:1px solid var(--border); }
  #prodWrap th { position:sticky; top:0; z-index:2; background:var(--surface-2); color:var(--text-muted); font-size:11px; cursor:pointer; user-select:none; } #prodWrap th.on { color:var(--accent); }
  #prodWrap :is(th,td):first-child { position:sticky; left:0; text-align:left; background:var(--surface); z-index:1; } #prodWrap th:first-child { z-index:3; background:var(--surface-2); }
  #prodWrap .pd-p { display:flex; gap:8px; align-items:center; width:290px; white-space:normal; } #prodWrap .pd-p img { width:38px; height:38px; border-radius:6px; object-fit:cover; flex:none; background:var(--surface-2); }
  #prodWrap .pd-n { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; line-height:1.35; } #prodWrap .pd-id { font-size:10.5px; color:var(--text-muted); user-select:all; }
  #prodWrap .pd-note { font-size:12px; color:var(--text-muted); line-height:1.6; margin-top:10px; } #prodWrap .pd-msg { padding:28px; text-align:center; color:var(--text-muted); }
  @media (max-width:760px) { .topctrl { flex-shrink:1; max-width:100%; } .switcher { flex-shrink:1; flex-wrap:wrap; } .switcher button { padding:8px 11px; } #prodWrap .pd-p { width:170px; } #prodWrap .pd-p img { display:none; } #prodWrap .pd-g:has(input) { flex-basis:100% !important; } #prodWrap input { min-width:0; width:100%; } #prodWrap .pd-kpis { grid-template-columns:repeat(2,1fr); } }`;
  document.head.append(css);

  const delta = (a, b) => { if (a == null || !b) return ''; const p = (a / b - 1) * 100; return `<span class="${p >= 0 ? 'up' : 'dn'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p).toFixed(1)}%</span>`; };
  const sorted = (rows) => { const k = S.sort; return [...rows].sort((a, b) => (a[k] == null) - (b[k] == null) || (k === 'name' ? a.name.localeCompare(b.name, 'th') : a[k] - b[k]) * (S.desc ? -1 : 1)); };

  function table(rows) {
    const q = S.q.trim().toLowerCase();
    shown = sorted(rows.filter((r) => !q || r.name.toLowerCase().includes(q) || r.id.includes(q)));
    const head = (k, text) => `<th data-k="${k}" tabindex="0" class="${S.sort === k ? 'on' : ''}" aria-sort="${S.sort === k ? (S.desc ? 'descending' : 'ascending') : 'none'}" title="${esc(TIPS[k] ? TIPS[k][LANG === 'th' ? 0 : 1] : '')}">${text}${S.sort === k ? (S.desc ? ' ▼' : ' ▲') : ''}</th>`;
    $('pdTable').innerHTML = !shown.length ? `<div class="pd-msg">${L('ไม่พบสินค้าที่ค้นหา', 'No matching product')}</div>`
      : `<table><thead><tr>${head('name', `${L('สินค้า', 'Product')} (${shown.length})`)}${COLS.map((c) => head(c[0], L(c[1], c[2]))).join('')}</tr></thead><tbody>${shown.map((r) =>
        `<tr><td><div class="pd-p">${/^https:\/\//.test(r.image) ? `<img loading="lazy" referrerpolicy="no-referrer" alt="" src="${esc(r.image)}">` : ''}<div><div class="pd-n" title="${esc(r.name)}">${esc(r.name)}</div><div class="pd-id">${esc(r.id)}</div></div></div></td>${COLS.map((c) => `<td>${cell(c, r)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    $('pdTable').querySelectorAll('img').forEach((i) => { i.onerror = () => i.remove(); });
    $('pdTable').querySelectorAll('th').forEach((th) => {
      th.onclick = () => { const k = th.dataset.k; if (S.sort === k) S.desc = !S.desc; else { S.sort = k; S.desc = k !== 'name'; } table(rows); };
      th.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); th.click(); } };
    });
  }

  function csv(b) {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [[L('รหัสสินค้า', 'Product ID'), L('ชื่อสินค้า', 'Product'), ...COLS.map((c) => L(c[1], c[2]))], ...shown.map((r) => ['\t' + r.id, r.name, ...COLS.map((c) => (r[c[0]] == null ? '' : +r[c[0]].toFixed(2)))])];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.map((x) => x.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `products_${b.key}_${S.unit}_${S.at}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  window.renderProducts = async function () {
    setMCMode(true); showMonthBar(null); TR_TOKEN++;
    $('mcWrap').hidden = true; $('monthlyTrafficWrap').hidden = true;
    const w = $('prodWrap'), my = ++token; w.hidden = false;
    $('metaLine').textContent = L('ยอดรายสินค้าจากไลฟ์ แยกทีละช่อง', 'Product performance from LIVE, one channel at a time');
    if (!INDEX) w.innerHTML = `<div class="pd-msg">${L('กำลังโหลด…', 'Loading…')}</div>`;
    try {
      INDEX = INDEX || await get('products_index.json');
      if (my !== token || w.hidden) return;
      $('footTime').textContent = INDEX.generatedAt;
      const b = INDEX.brands.find((x) => x.key === S.brand) || INDEX.brands[0]; S.brand = b.key;
      const list = periods(b);
      S.at = S.at ? startOf(S.unit, S.at) : list[0];
      if (!list.includes(S.at)) S.at = S.at > list[0] ? list[0] : list[list.length - 1];
      const i = list.indexOf(S.at), end = endOf(S.unit, S.at), upto = end > b.last ? b.last : end;
      // ช่วงที่ยังไม่จบ เทียบกับช่วงก่อนหน้าในจำนวนวันเท่ากัน
      const pa = startOf(S.unit, add(S.at, -1)), pe = endOf(S.unit, pa), pu = end > b.last ? add(pa, daysIn(S.at, upto).length - 1) : pe, prevTo = pu > pe ? pe : pu;
      const [cur, prev] = await Promise.all([load(b, S.at, upto), pa >= startOf(S.unit, b.first) ? load(b, pa, prevTo) : null]);
      if (my !== token || w.hidden) return;
      const btn = (cls, v, on, text) => `<button class="sort-btn ${on ? 'on' : ''}" data-${cls}="${v}" aria-pressed="${!!on}">${esc(text)}</button>`;
      const T = cur.total, P = prev?.has ? prev.total : {};
      const kpi = (name, v, f, p) => `<div class="pd-kpi"><div class="pd-k">${name}</div><div class="pd-v">${v == null ? '–' : f(v)}</div><div class="pd-d">${delta(v, p)}</div></div>`;
      w.innerHTML = `
        <div class="pd-bar"><div class="pd-g">${INDEX.brands.map((x) => btn('b', x.key, x.key === b.key, x.label)).join('')}</div></div>
        <div class="pd-bar">
          <div class="pd-g">${[['day', L('รายวัน', 'Daily')], ['week', L('รายสัปดาห์', 'Weekly')], ['month', L('รายเดือน', 'Monthly')]].map(([u, n]) => btn('u', u, u === S.unit, n)).join('')}</div>
          <div class="pd-g"><button class="sort-btn" id="pdPrev" aria-label="${L('ช่วงก่อนหน้า', 'Previous')}" ${i >= list.length - 1 ? 'disabled' : ''}>◀</button>
            <select id="pdAt" aria-label="${L('เลือกช่วงเวลา', 'Period')}">${list.map((a) => `<option value="${a}" ${a === S.at ? 'selected' : ''}>${label(S.unit, a)}</option>`).join('')}</select>
            <button class="sort-btn" id="pdNext" aria-label="${L('ช่วงถัดไป', 'Next')}" ${i <= 0 ? 'disabled' : ''}>▶</button></div>
          <div class="pd-g" style="flex:1"><input id="pdQ" type="search" placeholder="${L('ค้นชื่อหรือรหัสสินค้า', 'Search name or ID')}" value="${esc(S.q)}"></div>
          <button class="sort-btn" id="pdCsv">${L('⬇ ดาวน์โหลด', '⬇ Download')}</button>
        </div>
        ${!cur.has ? `<div class="pd-scroll"><div class="pd-msg">${L('ช่วงนี้ไม่มีไลฟ์ของช่องนี้', 'No LIVE in this period')}</div></div>` : `
        <div class="pd-kpis">${kpi('GMV', T.gmv, baht, P.gmv)}${kpi(L('ขายได้ (ชิ้น)', 'Items sold'), T.items, int, P.items)}${kpi(L('ออเดอร์', 'Orders'), T.orders, int, P.orders)}${kpi(L('การแสดงผล', 'Impressions'), T.impressions, int, P.impressions)}${kpi(L('คลิก', 'Clicks'), T.clicks, int, P.clicks)}${kpi('CTR', T.ctr, pc, P.ctr)}${kpi(L('เพิ่มลงตะกร้า', 'Add to cart'), T.cart, int, P.cart)}${kpi('CTOR', T.ctor, pc, P.ctor)}${kpi('AOV', T.aov, baht, P.aov)}${kpi(L('จำนวนไลฟ์', 'LIVEs'), cur.lives, int, null)}</div>
        <div class="pd-scroll" id="pdTable"></div>`}
        <div class="pd-note">${prev?.has ? L(`▲▼ เทียบกับ ${dm(pa)}${pa === prevTo ? '' : ` - ${dm(prevTo)}`}${end > b.last && S.unit !== 'day' ? ' (จำนวนวันเท่ากัน เพราะช่วงนี้ยังไม่จบ)' : ''}`, `▲▼ vs ${dm(pa)}${pa === prevTo ? '' : ` - ${dm(prevTo)}`}`) + '<br>' : ''}
        ${L('กดหัวตารางเพื่อเรียงลำดับ · ไลฟ์ที่ข้ามเที่ยงคืนนับเป็นวันที่เริ่มไลฟ์ · CTR CTOR AOV คิดใหม่จากยอดรวมของช่วงที่เลือก · ลูกค้านับซ้ำได้ถ้าซื้อหลายไลฟ์ · สต็อกและราคาเป็นค่าที่อ่านล่าสุด',
          'Click a column to sort · A LIVE counts on the day it started · Rates are recalculated from period totals · Customers can repeat across LIVEs · Stock and price are the latest read')}</div>`;
      if (cur.has) table(cur.rows);
      w.querySelectorAll('[data-b]').forEach((x) => { x.onclick = () => { S.brand = x.dataset.b; renderProducts(); }; });
      w.querySelectorAll('[data-u]').forEach((x) => { x.onclick = () => { const was = endOf(S.unit, S.at); S.unit = x.dataset.u; S.at = was > b.last ? b.last : was; renderProducts(); }; });
      $('pdAt').onchange = (e) => { S.at = e.target.value; renderProducts(); };
      $('pdPrev').onclick = () => { S.at = list[i + 1]; renderProducts(); };
      $('pdNext').onclick = () => { S.at = list[i - 1]; renderProducts(); };
      $('pdQ').oninput = (e) => { S.q = e.target.value; if (cur.has) table(cur.rows); };
      $('pdCsv').disabled = !cur.has; $('pdCsv').onclick = () => csv(b);
    } catch (e) {
      if (my === token) { w.innerHTML = `<div class="pd-msg">${L('โหลดข้อมูลสินค้าไม่สำเร็จ ลองรีเฟรชหน้า', 'Could not load product data, please refresh')}</div>`; console.error(e); }
    }
  };
})();
