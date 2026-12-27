// แท็บ "สินค้า" บน Live Performance Dashboard (21/12/2026) — อ่าน data/products_index.json + data/products_<ช่อง>_<YYYY-MM>.json (สร้างโดย product_store.py บน VPS)
// ทุกช่องแยกกัน ไม่มีปุ่มรวม (เจ้าของกำหนด) · ทั้งไลฟ์นับเป็นวันที่เริ่มไลฟ์ เหมือนแท็บรายวัน · อัตราทุกตัวคิดใหม่จากยอดรวมของช่วง ห้ามเฉลี่ย
(() => {
  const L = (th, en) => (LANG === 'th' ? th : en);
  const S = { brand: 'steapex', unit: 'day', at: null, sort: 'gmv', desc: true, q: '', metric: 'gmv', pid: '', pname: '', a: null, b: null, same: true, by: 'a' };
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
    for (const r of rows) { r.share = div(r.gmv, total.gmv, 100); r.ishare = div(r.impressions, total.impressions, 100); r.refundRate = r.refund == null ? null : div(r.refund, r.gmv, 100); }
    return { rows, total: rates(total), lives, has };
  }

  const int = (v) => Math.round(v).toLocaleString('en-US'), baht = (v) => '฿' + int(v), pc = (v) => v.toFixed(2) + '%';
  const COLS = [
    ['gmv', 'GMV', 'GMV', baht], ['share', 'สัดส่วน', 'Share', (v) => v.toFixed(1) + '%'], ['items', 'ขายได้ (ชิ้น)', 'Items sold', int], ['orders', 'ออเดอร์', 'Orders', int],
    ['impressions', 'การแสดงผล', 'Impressions', int], ['ishare', 'สัดส่วนการแสดงผล', 'Impr. share', (v) => v.toFixed(1) + '%'], ['clicks', 'คลิก', 'Clicks', int], ['ctr', 'CTR', 'CTR', pc], ['cart', 'เพิ่มลงตะกร้า', 'Add to cart', int], ['cartRate', 'ตะกร้า/คลิก', 'Cart rate', pc],
    ['ctor', 'CTOR', 'CTOR', pc], ['aov', 'AOV', 'AOV', baht], ['gpm', 'GMV/พันการแสดงผล', 'GMV/1K impr.', baht], ['pay', 'จ่ายสำเร็จ', 'Payment rate', pc], ['buyers', 'ลูกค้า', 'Customers', int], ['refundRate', 'อัตราคืนเงิน', 'Refund rate', pc],
    ['direct_gmv', 'GMV ตรง', 'Direct GMV', baht], ['direct_items', 'ชิ้น (ตรง)', 'Direct items', int], ['stock', 'สต็อก', 'Stock', int], ['price', 'ราคาขาย', 'Price', baht],
  ];
  const TIPS = {
    ctr: ['คลิก ÷ การแสดงผลสินค้า', 'Clicks ÷ impressions'], ctor: ['ออเดอร์ที่จ่ายแล้ว ÷ คลิก', 'Paid orders ÷ clicks'], aov: ['GMV ÷ ออเดอร์หลัก (ออเดอร์เดียวซื้อหลายแบบนับ 1)', 'GMV ÷ main orders'],
    orders: ['ออเดอร์ SKU ที่จ่ายเงินแล้ว', 'Paid SKU orders'], pay: ['ออเดอร์ที่จ่ายแล้ว ÷ ออเดอร์ที่สร้าง', 'Paid ÷ created orders'], buyers: ['รวมจากทุกไลฟ์ คนเดิมที่ซื้อหลายไลฟ์ถูกนับซ้ำ', 'Summed per LIVE; repeat buyers are counted again'],
    direct_gmv: ['ยอดที่ TikTok นับเป็นการขายตรงจากสินค้านี้', 'GMV TikTok attributes directly to this product'], direct_items: ['จำนวนชิ้นที่ TikTok นับเป็นการขายตรง', 'Items TikTok attributes directly'],
    stock: ['สต็อกตอนที่อ่านล่าสุด · ไลฟ์ก่อน 18/12/2026 เป็นสต็อกของวันที่ดึงย้อนหลัง', 'Stock at last read; for LIVEs before 18/12/2026 it is the stock on the backfill date'], price: ['ราคาตอนที่อ่านล่าสุด', 'Price at last read'],
  };
  const cell = (c, r) => (r[c[0]] == null ? '–' : c[3](r[c[0]]));

  // ---- กราฟ: ① ยอดตามเวลา (กดแท่ง = ไปช่วงนั้น) ② 10 สินค้าของช่วงที่เลือก (กดแท่ง = ดูเฉพาะสินค้านั้นในกราฟ ①) ----
  const METRICS = ['gmv', 'items', 'orders', 'impressions', 'clicks', 'ctr', 'cart', 'ctor', 'aov'], RATE = new Set(['ctr', 'ctor', 'aov']), SPAN = { day: 30, week: 30, month: 12 };
  const col = (k) => COLS.find((c) => c[0] === k), mName = (k) => L(col(k)[1], col(k)[2]);
  const short = (k, v) => { const n = v >= 1e6 ? +(v / 1e6).toFixed(2) + 'M' : v >= 1e4 ? +(v / 1e3).toFixed(1) + 'K' : (+v.toFixed(v < 10 ? 2 : 0)).toLocaleString('en-US'); return k === 'ctr' || k === 'ctor' ? n + '%' : k === 'gmv' || k === 'aov' ? '฿' + n : n; };
  const ceil = (v) => { const e = 10 ** Math.floor(Math.log10(v)), f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 4 ? 4 : f <= 5 ? 5 : f <= 8 ? 8 : 10) * e; };
  function tip(el, html) {
    const t = $('pdTip'), box = $('prodWrap').getBoundingClientRect(), a = el.getBoundingClientRect();
    t.innerHTML = html; t.hidden = false;
    t.style.left = Math.max(0, Math.min(box.width - t.offsetWidth, a.left - box.left + a.width / 2 - t.offsetWidth / 2)) + 'px';
    const top = a.top - box.top - t.offsetHeight - 8; t.style.top = (a.top - t.offsetHeight < 8 ? a.bottom - box.top + 8 : top) + 'px';
  }
  function hover(root, html) {
    root.querySelectorAll('[data-i]').forEach((e) => {
      const on = () => tip(e.querySelector('i') || e, html(+e.dataset.i)), off = () => { $('pdTip').hidden = true; };
      e.onmouseenter = e.onfocus = on; e.onmouseleave = e.onblur = off;
      e.onkeydown = (k) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[k.key]; if (d) { k.preventDefault(); root.querySelector(`[data-i="${+e.dataset.i + d}"]`)?.focus(); } };
    });
  }
  const short24 = (b, ranges) => (b.key === 'corolla' && ranges.some((p) => p.from <= '2026-07-08' && p.to >= '2026-06-24') ? L('ช่วง 24/06 - 08/07/2026 TikTok ส่งรายการสินค้ามาไม่ครบ ยอดช่วงนั้นต่ำกว่าจริง', 'TikTok returned an incomplete product list for 24/06 - 08/07/2026, so values there are understated') : '');
  let chartNo = 0, redraw = null;
  async function charts(b, list, cur) {
    const my = ++chartNo, k = S.metric, f = col(k)[3], at = list.indexOf(S.at), n = SPAN[S.unit];
    const from = at < n ? 0 : Math.min(at - Math.floor(n / 2), Math.max(0, list.length - n)), ps = list.slice(from, from + n).reverse();
    const pts = await Promise.all(ps.map(async (a) => {
      const e = endOf(S.unit, a), x = await load(b, a, e > b.last ? b.last : e), src = S.pid ? x.rows.find((r) => r.id === S.pid) : x.total;
      return { a, v: src?.[k] ?? null, lives: x.lives, part: S.unit !== 'day' && (e > b.last || a < b.first), from: a < b.first ? b.first : a, to: e > b.last ? b.last : e };
    }));
    if (my !== chartNo || !$('pdTrend')) return;
    $('pdTip').hidden = true;
    const uName = { day: L('รายวัน', 'by day'), week: L('รายสัปดาห์', 'by week'), month: L('รายเดือน', 'by month') }[S.unit];
    $('pdTrendT').textContent = `${mName(k)} ${uName}`; $('pdTrendS').textContent = S.pid ? S.pname : L('ทุกสินค้าในช่อง ', 'All products in ') + b.label;
    const top = ceil(Math.max(0, ...pts.map((p) => p.v || 0)) || 1), el = $('pdTrend');
    const maxI = pts.reduce((m, p, i) => ((p.v || 0) > (pts[m].v || 0) ? i : m), 0), selI = pts.findIndex((p) => p.a === S.at);
    const draw = () => {
      const cw = (el.clientWidth - 46) / pts.length, every = Math.max(1, Math.ceil((S.unit === 'month' ? 54 : 40) / cw)), far = Math.abs(maxI - selI) * cw > 56;
      el.innerHTML = `<div class="pd-y">${[1, .75, .5, .25, 0].map((q) => `<span style="bottom:${q * 100}%">${short(k, top * q)}</span>`).join('')}</div>
        <div class="pd-plot">${[1, .75, .5, .25, 0].map((q) => `<u style="bottom:${q * 100}%"></u>`).join('')}${pts.map((p, i) => `<button class="pd-c ${i === selI ? 'on' : ''}" data-i="${i}" tabindex="${i === selI ? 0 : -1}" aria-label="${esc(label(S.unit, p.a))} ${p.v == null ? L('ไม่มีข้อมูล', 'no data') : f(p.v)}"><i style="height:${((p.v || 0) / top) * 100}%">${p.v && (i === selI || (i === maxI && far)) ? `<b class="${i === 0 ? 'l' : i === pts.length - 1 ? 'r' : ''}">${short(k, p.v)}</b>` : ''}</i></button>`).join('')}</div>
        <div class="pd-x">${pts.map((p, i) => `<span>${(pts.length - 1 - i) % every ? '' : S.unit === 'month' ? (LANG === 'th' ? MONTH_NAMES_TH : MONTH_NAMES_EN)[+p.a.slice(5, 7) - 1] : dm(p.a)}</span>`).join('')}</div>`;
      hover(el, (i) => { const p = pts[i]; return `<strong>${p.v == null ? (p.lives ? L('ไม่มีสินค้านี้', 'Product not listed') : L('ไม่มีไลฟ์', 'No LIVE')) : f(p.v)}</strong><br>${esc(label(S.unit, p.a))}${p.lives ? ` · ${p.lives} ${L('ไลฟ์', 'LIVEs')}` : ''}${p.part ? `<br>${L('นับเฉพาะ', 'Only')} ${dm(p.from)} - ${dm(p.to)}` : ''}`; });
      el.querySelectorAll('.pd-c').forEach((e) => { e.onclick = () => { S.at = pts[+e.dataset.i].a; renderProducts(); }; });
    };
    draw(); redraw = draw;
    $('pdWarn').textContent = short24(b, pts);

    // ② อัตรา (CTR/CTOR/AOV) จัดอันดับเฉพาะ 10 ตัวที่ขายดีสุด ไม่งั้นสินค้าที่คลิกไม่กี่ครั้งจะขึ้นที่ 1
    const rate = RATE.has(k), has = cur.rows.filter((x) => x[k] > 0), by = (q) => (x, y) => (y[q] || 0) - (x[q] || 0);
    const best = (rate ? has.sort(by('gmv')).slice(0, 10) : has).sort(by(k)).slice(0, 10), m = best[0]?.[k] || 1, box = $('pdTop');
    $('pdTopT').textContent = rate ? `${mName(k)} ${L('ของ 10 สินค้าที่ GMV สูงสุด', 'of the 10 products with the highest GMV')}` : `${L('10 สินค้าที่ ', 'Top 10 products by ')}${mName(k)}${L(' สูงสุด', '')}`; $('pdTopS').textContent = `${b.label} · ${label(S.unit, S.at)}`;
    box.innerHTML = best.map((x, i) => `<button class="pd-r ${x.id === S.pid ? 'on' : ''}" data-i="${i}" tabindex="${i ? -1 : 0}" aria-pressed="${x.id === S.pid}" aria-label="${esc(x.name)} ${f(x[k])}"><span>${esc(x.name)}</span><em><i style="width:${(x[k] / m) * 100}%"></i><b>${short(k, x[k])}</b></em></button>`).join('') || `<div class="pd-msg">${L('ไม่มียอดในช่วงนี้', 'No data in this period')}</div>`;
    hover(box, (i) => `<strong>${f(best[i][k])}</strong>${!rate && cur.total[k] ? ` · ${((best[i][k] / cur.total[k]) * 100).toFixed(1)}%` : ''}<br>${esc(best[i].name)}`);
    box.querySelectorAll('.pd-r').forEach((e) => { e.onclick = () => { const x = best[+e.dataset.i]; pick(x.id === S.pid ? null : x); charts(b, list, cur); }; });
  }
  function pick(x) {
    S.pid = x?.id || ''; S.pname = x?.name || '';
    const s = $('pdPid'); if (!s) return;
    if (x && ![...s.options].some((o) => o.value === x.id)) s.add(new Option(x.name, x.id));
    s.value = S.pid;
  }
  addEventListener('resize', () => { if (redraw && $('pdTrend')?.clientWidth) redraw(); });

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
  #prodWrap { position:relative; }
  #prodWrap .pd-charts { display:grid; grid-template-columns:minmax(0,3fr) minmax(0,2fr); gap:12px; margin-bottom:12px; }
  #prodWrap .pd-card { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:14px 16px; min-width:0; }
  #prodWrap .pd-t { font-size:14px; font-weight:800; } #prodWrap .pd-s { font-size:12px; color:var(--text-muted); margin:2px 0 14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  #prodWrap #pdTrend { position:relative; height:290px; padding:20px 0 24px 46px; box-sizing:border-box; }
  #prodWrap .pd-plot { position:relative; height:100%; display:flex; } #prodWrap .pd-plot u { position:absolute; left:0; right:0; height:1px; background:var(--border); pointer-events:none; }
  #prodWrap .pd-y { position:absolute; left:0; top:20px; bottom:24px; width:40px; } #prodWrap .pd-y span { position:absolute; right:0; transform:translateY(50%); font-size:10.5px; color:var(--text-muted); font-variant-numeric:tabular-nums; }
  #prodWrap .pd-x { display:flex; height:24px; align-items:flex-end; } #prodWrap .pd-x span { flex:1 1 0; width:0; display:flex; justify-content:center; white-space:nowrap; font-size:10.5px; color:var(--text-muted); }
  #prodWrap .pd-c { flex:1 1 0; min-width:0; height:100%; padding:0 1px; border:0; background:none; cursor:pointer; display:flex; align-items:flex-end; justify-content:center; position:relative; font:inherit; }
  #prodWrap .pd-c i { display:block; position:relative; width:100%; max-width:24px; border-radius:4px 4px 0 0; background:color-mix(in srgb, var(--accent) 50%, var(--surface)); } #prodWrap :is(.pd-c.on,.pd-c:hover) i { background:var(--accent); }
  #prodWrap .pd-c b { font-style:normal; position:absolute; bottom:100%; left:50%; transform:translateX(-50%); font-size:11px; color:var(--text); padding-bottom:3px; white-space:nowrap; } #prodWrap .pd-c b.l { left:0; transform:none; } #prodWrap .pd-c b.r { left:auto; right:0; transform:none; }
  #prodWrap .pd-r { display:grid; grid-template-columns:minmax(0,44%) minmax(0,1fr); gap:10px; align-items:center; width:100%; height:29px; padding:0 4px; border:0; border-radius:6px; background:none; color:var(--text); font:inherit; font-size:12px; text-align:left; cursor:pointer; } #prodWrap :is(.pd-r:hover,.pd-r.on) { background:var(--surface-2); } #prodWrap .pd-r.on { font-weight:800; }
  #prodWrap .pd-r span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } #prodWrap .pd-r em { display:flex; align-items:center; gap:6px; font-style:normal; padding-right:56px; } #prodWrap .pd-r i { flex:none; height:14px; min-width:2px; border-radius:0 4px 4px 0; background:var(--accent); } #prodWrap .pd-r b { white-space:nowrap; font-size:11px; font-variant-numeric:tabular-nums; }
  #prodWrap #pdTip { position:absolute; z-index:9; max-width:280px; pointer-events:none; background:var(--surface); color:var(--text); border:1px solid var(--border); border-radius:8px; box-shadow:var(--shadow); padding:8px 10px; font-size:12px; line-height:1.5; } #prodWrap #pdTip strong { font-size:14px; }
  #prodWrap #pdPid { max-width:min(340px,100%); } #prodWrap #pdWarn:not(:empty) { font-size:12px; color:var(--text-muted); margin-top:8px; } #prodWrap #pdWarn:not(:empty)::before { content:'⚠️ '; }
  #prodWrap button.pd-n { border:0; background:none; padding:0; color:inherit; font:inherit; text-align:left; cursor:pointer; } #prodWrap button.pd-n:hover { text-decoration:underline; }
  #prodWrap .pd-dot { display:inline-block; width:10px; height:10px; border-radius:3px; } #prodWrap :is(.pd-dot.a,.pd-r i.a) { background:var(--accent); } #prodWrap :is(.pd-dot.b,.pd-r i.b) { background:color-mix(in srgb, var(--text-muted) 70%, var(--surface)); }
  #prodWrap .pd-two { height:42px; cursor:default; } #prodWrap .pd-two em + em { margin-top:2px; } #prodWrap .pd-two i { height:12px; } #prodWrap .pd-mv { cursor:default; height:42px; } #prodWrap .pd-mv em { padding-right:84px; } #prodWrap .pd-r i.g { background:var(--good); } #prodWrap .pd-r i.d { background:var(--bad); }
  #prodWrap .pd-same { font-size:13px; cursor:pointer; } #prodWrap .pd-same input { min-width:0; width:auto; accent-color:var(--accent); } #prodWrap .pd-range { margin:-2px 0 12px; } #prodWrap td small { display:block; font-size:11px; color:var(--text-muted); } #prodWrap td small span { font-weight:700; } #prodWrap .pd-only { display:inline-block; font-size:10.5px; font-weight:700; color:var(--text-muted); border:1px solid var(--border); border-radius:6px; padding:0 6px; margin-top:3px; }
  @media (max-width:980px) { #prodWrap .pd-charts { grid-template-columns:minmax(0,1fr); } }
  @media (max-width:760px) { .topctrl { flex-shrink:1; max-width:100%; } .switcher { flex-shrink:1; flex-wrap:wrap; } .switcher button { padding:8px 11px; } #prodWrap .pd-p { width:170px; } #prodWrap .pd-p img { display:none; } #prodWrap .pd-g:has(input[type=search]) { flex-basis:100% !important; } #prodWrap input { min-width:0; width:100%; } #prodWrap .pd-kpis { grid-template-columns:repeat(2,1fr); } }`;
  document.head.append(css);

  const delta = (a, b) => { if (a == null || !b) return ''; const p = (a / b - 1) * 100; return `<span class="${p >= 0 ? 'up' : 'dn'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p).toFixed(1)}%</span>`; };
  const sorted = (rows) => { const k = S.sort; return [...rows].sort((a, b) => (a[k] == null) - (b[k] == null) || (k === 'name' ? a.name.localeCompare(b.name, 'th') : a[k] - b[k]) * (S.desc ? -1 : 1)); };

  let onPick = () => {};
  function table(rows) {
    const q = S.q.trim().toLowerCase();
    shown = sorted(rows.filter((r) => !q || r.name.toLowerCase().includes(q) || r.id.includes(q)));
    const head = (k, text) => `<th data-k="${k}" tabindex="0" class="${S.sort === k ? 'on' : ''}" aria-sort="${S.sort === k ? (S.desc ? 'descending' : 'ascending') : 'none'}" title="${esc(TIPS[k] ? TIPS[k][LANG === 'th' ? 0 : 1] : '')}">${text}${S.sort === k ? (S.desc ? ' ▼' : ' ▲') : ''}</th>`;
    $('pdTable').innerHTML = !shown.length ? `<div class="pd-msg">${L('ไม่พบสินค้าที่ค้นหา', 'No matching product')}</div>`
      : `<table><thead><tr>${head('name', `${L('สินค้า', 'Product')} (${shown.length})`)}${COLS.map((c) => head(c[0], L(c[1], c[2]))).join('')}</tr></thead><tbody>${shown.map((r) =>
        `<tr><td><div class="pd-p">${/^https:\/\//.test(r.image) ? `<img loading="lazy" referrerpolicy="no-referrer" alt="" src="${esc(r.image)}">` : ''}<div><button class="pd-n" data-p="${esc(r.id)}" title="${esc(r.name)}">${esc(r.name)}</button><div class="pd-id">${esc(r.id)}</div></div></div></td>${COLS.map((c) => `<td>${cell(c, r)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    $('pdTable').querySelectorAll('[data-p]').forEach((e) => { e.onclick = () => { pick(rows.find((x) => x.id === e.dataset.p)); onPick(); $('pdTrendT').closest('.pd-card').scrollIntoView({ block: 'center' }); }; });
    $('pdTable').querySelectorAll('img').forEach((i) => { i.onerror = () => i.remove(); });
    $('pdTable').querySelectorAll('th').forEach((th) => {
      th.onclick = () => { const k = th.dataset.k; if (S.sort === k) S.desc = !S.desc; else { S.sort = k; S.desc = k !== 'name'; } table(rows); };
      th.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); th.click(); } };
    });
  }

  function csv(b) {
    save(`products_${b.key}_${S.unit}_${S.at}.csv`, [[L('รหัสสินค้า', 'Product ID'), L('ชื่อสินค้า', 'Product'), ...COLS.map((c) => L(c[1], c[2]))], ...shown.map((r) => ['\t' + r.id, r.name, ...COLS.map((c) => (r[c[0]] == null ? '' : +r[c[0]].toFixed(2)))])]);
  }
  function save(name, lines) {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.map((x) => x.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  const btn = (cls, v, on, text) => `<button class="sort-btn ${on ? 'on' : ''}" data-${cls}="${v}" aria-pressed="${!!on}">${esc(text)}</button>`;
  const brandBar = (b) => `<div class="pd-bar"><div class="pd-g">${INDEX.brands.map((x) => btn('b', x.key, x.key === b.key, x.label)).join('')}</div></div>`;
  const unitBar = () => `<div class="pd-g">${[['day', L('รายวัน', 'Daily')], ['week', L('รายสัปดาห์', 'Weekly')], ['month', L('รายเดือน', 'Monthly')], ['cmp', L('เทียบเดือน', 'Compare months')]].map(([u, n]) => btn('u', u, u === S.unit, n)).join('')}</div>`;
  const metricBar = () => `<div class="pd-g">${METRICS.map((k) => btn('m', k, k === S.metric, mName(k))).join('')}</div>`;
  function wire(w, b) {
    w.querySelectorAll('[data-b]').forEach((x) => { x.onclick = () => { S.brand = x.dataset.b; S.pid = S.pname = ''; renderProducts(); }; });
    w.querySelectorAll('[data-u]').forEach((x) => { x.onclick = () => {
      const was = S.unit === 'cmp' ? endOf('month', S.a || startOf('month', b.last)) : S.at ? endOf(S.unit, S.at) : b.last;
      S.unit = x.dataset.u; if (S.unit !== 'cmp') S.at = was > b.last ? b.last : was;
      renderProducts();
    }; });
    w.querySelectorAll('[data-m]').forEach((x) => { x.onclick = () => { S.metric = x.dataset.m; w.querySelectorAll('[data-m]').forEach((y) => { y.classList.toggle('on', y === x); y.setAttribute('aria-pressed', y === x); }); onPick(); }; });
  }

  // ---- เทียบเดือน A กับเดือน B (ช่องเดียวกัน) ----
  // ไม่มีสต็อก/ราคา: ของเดือนเก่าเป็นค่าตอนดึงย้อนหลัง ไม่ใช่ค่าของเดือนนั้น เทียบกันไม่ได้
  const CC = COLS.filter((c) => c[0] !== 'stock' && c[0] !== 'price');
  async function compare(b, w, my) {
    const list = [...b.months].sort().reverse().map((m) => m + '-01'), name = (a) => label('month', a);
    if (!list.includes(S.a)) S.a = list[0];
    if (!list.includes(S.b) || (S.b === S.a && list.length > 1)) S.b = list[list.indexOf(S.a) + 1] || list.find((m) => m !== S.a) || S.a;
    const full = (a) => { const e = endOf('month', a); return { from: a < b.first ? b.first : a, to: e > b.last ? b.last : e, part: a < b.first || e > b.last }; };
    let A = full(S.a), B = full(S.b); const part = A.part || B.part;
    if (part && S.same) {                                        // เดือนที่ข้อมูลไม่เต็ม → ใช้วันที่ช่วงเดียวกันทั้งสองเดือน
      const lo = [A, B].map((x) => x.from.slice(8)).sort().pop(), hi = [A, B].map((x) => x.to.slice(8)).sort()[0];
      const cut = (m, x) => ({ ...x, from: m.slice(0, 8) + lo, to: m.slice(0, 8) + hi });
      if (lo <= hi) { A = cut(S.a, A); B = cut(S.b, B); }
    }
    const [da, db] = await Promise.all([load(b, A.from, A.to), load(b, B.from, B.to)]);
    if (my !== token || w.hidden || currentTab !== 'btnProducts') return;
    const ma = new Map(da.rows.map((x) => [x.id, x])), mb = new Map(db.rows.map((x) => [x.id, x]));
    const rows = [...new Set([...ma.keys(), ...mb.keys()])].map((id) => { const x = ma.get(id), y = mb.get(id); return { id, name: (x || y).name, image: (x || y).image, a: x || {}, b: y || {}, only: !y ? S.a : !x ? S.b : '' }; });
    const isRate = (k) => !['gmv', 'items', 'orders', 'impressions', 'clicks', 'cart', 'buyers', 'direct_gmv', 'direct_items'].includes(k);
    const diff = (r, k) => { const x = r.a[k], y = r.b[k]; return isRate(k) ? (x == null || y == null ? null : x - y) : x == null && y == null ? null : (x || 0) - (y || 0); };
    const rng = (x) => `${dm(x.from)} - ${dm(x.to)}`, opts = (v) => list.map((m) => `<option value="${m}" ${m === v ? 'selected' : ''}>${name(m)}</option>`).join('');
    const kpi = (k, f, x, y) => `<div class="pd-kpi"><div class="pd-k">${k}</div><div class="pd-v">${x == null ? '–' : f(x)}</div><div class="pd-d">${delta(x, y)}</div><div class="pd-k">${name(S.b)}: ${y == null ? '–' : f(y)}</div></div>`;
    w.innerHTML = `${brandBar(b)}
      <div class="pd-bar">${unitBar()}
        <div class="pd-g"><i class="pd-dot a"></i><select id="pdA" aria-label="${L('เดือนที่ดู', 'Month A')}">${opts(S.a)}</select><span>${L('เทียบกับ', 'vs')}</span><i class="pd-dot b"></i><select id="pdB" aria-label="${L('เดือนที่เอามาเทียบ', 'Month B')}">${opts(S.b)}</select>
          <button class="sort-btn" id="pdSwap" title="${L('สลับเดือน', 'Swap months')}" aria-label="${L('สลับเดือน', 'Swap months')}">⇄</button></div>
        ${part ? `<label class="pd-g pd-same"><input type="checkbox" id="pdSame" ${S.same ? 'checked' : ''}>${L('นับวันที่ช่วงเดียวกัน', 'Same days only')}</label>` : ''}
        <div class="pd-g" style="flex:1"><input id="pdQ" type="search" placeholder="${L('ค้นชื่อหรือรหัสสินค้า', 'Search name or ID')}" value="${esc(S.q)}"></div>
        <button class="sort-btn" id="pdCsv">${L('⬇ ดาวน์โหลด', '⬇ Download')}</button>
      </div>
      <div class="pd-note pd-range">${name(S.a)}: ${rng(A)} (${da.lives} ${L('ไลฟ์', 'LIVEs')}) · ${name(S.b)}: ${rng(B)} (${db.lives} ${L('ไลฟ์', 'LIVEs')})${part && !S.same ? ` · ⚠️ ${L('จำนวนวันไม่เท่ากัน', 'Day counts differ')}` : ''}<div id="pdWarn">${short24(b, [A, B])}</div></div>
      <div class="pd-kpis">${METRICS.map((k) => kpi(mName(k), col(k)[3], da.total[k], db.total[k])).join('')}${kpi(L('จำนวนไลฟ์', 'LIVEs'), int, da.lives, db.lives)}</div>
      <div class="pd-bar">${metricBar()}</div>
      <div class="pd-charts">
        <div class="pd-card"><div class="pd-t" id="pdPairT"></div><div class="pd-s"><i class="pd-dot a"></i> ${name(S.a)} &nbsp; <i class="pd-dot b"></i> ${name(S.b)}</div><div id="pdPair"></div></div>
        <div class="pd-card"><div class="pd-t" id="pdMoveT"></div><div class="pd-s">${name(S.a)} ${L('เทียบกับ', 'vs')} ${name(S.b)}</div><div id="pdMove"></div></div>
      </div>
      <div class="pd-bar"><div class="pd-g"><span class="pd-k">${L('เรียงตารางตาม', 'Sort table by')}</span>${btn('s', 'a', S.by === 'a', name(S.a))}${btn('s', 'b', S.by === 'b', name(S.b))}${btn('s', 'd', S.by === 'd', L('ส่วนต่าง', 'Change'))}</div></div>
      <div class="pd-scroll" id="pdTable"></div><div id="pdTip" hidden></div>
      <div class="pd-note">${L(`ในตาราง ตัวบน = ${name(S.a)} · ตัวล่าง = ${name(S.b)} · ▲▼ = เปลี่ยนไปกี่ % จาก ${name(S.b)} · กดหัวตารางเพื่อเรียงลำดับ · ไม่มีสต็อกและราคา เพราะไม่ได้เก็บค่าของเดือนเก่าไว้ · ลูกค้านับซ้ำได้ถ้าซื้อหลายไลฟ์`,
        `In the table: top = ${name(S.a)}, bottom = ${name(S.b)} · ▲▼ = % change from ${name(S.b)} · Click a column to sort · Stock and price are left out because past values were not recorded · Customers can repeat across LIVEs`)}</div>`;

    const draw = () => {
      const k = S.metric, f = col(k)[3], rate = RATE.has(k), big = (r, q) => Math.max(r.a[q] || 0, r.b[q] || 0);
      const top = [...rows].filter((r) => big(r, k) > 0).sort((x, y) => big(y, rate ? 'gmv' : k) - big(x, rate ? 'gmv' : k)).slice(0, 10), m = Math.max(...top.map((r) => big(r, k)), 0) || 1;
      $('pdTip').hidden = true;
      $('pdPairT').textContent = rate ? `${mName(k)} ${L('ของ 10 สินค้าที่ GMV สูงสุด', 'of the 10 products with the highest GMV')}` : `${L('10 สินค้าที่ ', 'Top 10 products by ')}${mName(k)}${L(' สูงสุด', '')}`;
      const bar = (c, v) => `<em><i class="${c}" style="width:${((v || 0) / m) * 100}%"></i><b>${v == null ? '–' : short(k, v)}</b></em>`;
      const say = (r) => `<strong>${esc(r.name)}</strong><br>${name(S.a)}: ${r.a[k] == null ? '–' : f(r.a[k])}<br>${name(S.b)}: ${r.b[k] == null ? '–' : f(r.b[k])} ${delta(r.a[k], r.b[k])}`;
      const aria = (r) => `${esc(r.name)} ${name(S.a)} ${r.a[k] == null ? '–' : f(r.a[k])} ${name(S.b)} ${r.b[k] == null ? '–' : f(r.b[k])}`;
      const none = `<div class="pd-msg">${L('ไม่มียอดในช่วงนี้', 'No data in this period')}</div>`;
      $('pdPair').innerHTML = top.map((r, i) => `<div class="pd-r pd-two" data-i="${i}" tabindex="${i ? -1 : 0}" role="img" aria-label="${aria(r)}"><span>${esc(r.name)}</span><div>${bar('a', r.a[k])}${bar('b', r.b[k])}</div></div>`).join('') || none;
      hover($('pdPair'), (i) => say(top[i]));
      const mv = (rate ? top : rows).map((r) => [r, diff(r, k)]).filter((x) => x[1]), up = mv.filter((x) => x[1] > 0).sort((x, y) => y[1] - x[1]).slice(0, 5), dn = mv.filter((x) => x[1] < 0).sort((x, y) => x[1] - y[1]).slice(0, 5).reverse(), all = [...up, ...dn], mm = Math.max(...all.map((x) => Math.abs(x[1])), 0) || 1;
      $('pdMoveT').textContent = `${mName(k)} ${L('ที่เพิ่มและลดมากสุด', '- biggest gains and drops')}`;
      $('pdMove').innerHTML = all.map(([r, d], i) => `<div class="pd-r pd-mv" data-i="${i}" tabindex="${i ? -1 : 0}" role="img" aria-label="${aria(r)}"><span>${esc(r.name)}</span><em><i class="${d > 0 ? 'g' : 'd'}" style="width:${(Math.abs(d) / mm) * 100}%"></i><b>${d > 0 ? '▲ +' : '▼ -'}${short(k, Math.abs(d))}</b></em></div>`).join('') || none;
      hover($('pdMove'), (i) => say(all[i][0]));
    };
    const tab = () => {
      const q = S.q.trim().toLowerCase(), k = CC.some((c) => c[0] === S.sort) || S.sort === 'name' ? S.sort : 'gmv', v = (r) => (S.by === 'd' ? diff(r, k) : r[S.by][k]);
      shown = rows.filter((r) => !q || r.name.toLowerCase().includes(q) || r.id.includes(q)).sort((x, y) => (k === 'name' ? x.name.localeCompare(y.name, 'th') * (S.desc ? -1 : 1) : (v(x) == null) - (v(y) == null) || (v(x) - v(y)) * (S.desc ? -1 : 1) || 0));
      const head = (h, text) => `<th data-k="${h}" tabindex="0" class="${k === h ? 'on' : ''}" aria-sort="${k === h ? (S.desc ? 'descending' : 'ascending') : 'none'}" title="${esc(TIPS[h] ? TIPS[h][LANG === 'th' ? 0 : 1] : '')}">${text}${k === h ? (S.desc ? ' ▼' : ' ▲') : ''}</th>`;
      const val = (c, x) => (x[c[0]] == null ? '–' : c[3](x[c[0]]));
      $('pdTable').innerHTML = !shown.length ? `<div class="pd-msg">${L('ไม่พบสินค้าที่ค้นหา', 'No matching product')}</div>`
        : `<table><thead><tr>${head('name', `${L('สินค้า', 'Product')} (${shown.length})`)}${CC.map((c) => head(c[0], L(c[1], c[2]))).join('')}</tr></thead><tbody>${shown.map((r) =>
          `<tr><td><div class="pd-p">${/^https:\/\//.test(r.image) ? `<img loading="lazy" referrerpolicy="no-referrer" alt="" src="${esc(r.image)}">` : ''}<div><div class="pd-n" title="${esc(r.name)}">${esc(r.name)}</div><div class="pd-id">${esc(r.id)}</div>${r.only ? `<div class="pd-only">${L('มีเฉพาะ ', 'Only in ')}${name(r.only)}</div>` : ''}</div></div></td>${CC.map((c) => `<td><b>${val(c, r.a)}</b><small>${val(c, r.b)}</small><small>${delta(r.a[c[0]], r.b[c[0]]) || '&nbsp;'}</small></td>`).join('')}</tr>`).join('')}</tbody></table>`;
      $('pdTable').querySelectorAll('img').forEach((i) => { i.onerror = () => i.remove(); });
      $('pdTable').querySelectorAll('th').forEach((th) => {
        th.onclick = () => { if (k === th.dataset.k) S.desc = !S.desc; else S.desc = th.dataset.k !== 'name'; S.sort = th.dataset.k; tab(); };
        th.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); th.click(); } };
      });
    };
    chartNo++; redraw = null; onPick = draw; draw(); tab(); wire(w, b);
    $('pdA').onchange = (e) => { const o = S.a; S.a = e.target.value; if (S.a === S.b) S.b = o; renderProducts(); };
    $('pdB').onchange = (e) => { const o = S.b; S.b = e.target.value; if (S.a === S.b) S.a = o; renderProducts(); };
    $('pdSwap').onclick = () => { [S.a, S.b] = [S.b, S.a]; renderProducts(); };
    if ($('pdSame')) $('pdSame').onchange = (e) => { S.same = e.target.checked; renderProducts(); };
    $('pdQ').oninput = (e) => { S.q = e.target.value; tab(); };
    w.querySelectorAll('[data-s]').forEach((x) => { x.onclick = () => { S.by = x.dataset.s; w.querySelectorAll('[data-s]').forEach((y) => { y.classList.toggle('on', y === x); y.setAttribute('aria-pressed', y === x); }); tab(); }; });
    $('pdCsv').onclick = () => { const n2 = (v) => (v == null ? '' : +v.toFixed(2)); save(`products_${b.key}_${S.a.slice(0, 7)}_vs_${S.b.slice(0, 7)}.csv`, [
      [L('รหัสสินค้า', 'Product ID'), L('ชื่อสินค้า', 'Product'), ...CC.flatMap((c) => [`${L(c[1], c[2])} ${name(S.a)}`, `${L(c[1], c[2])} ${name(S.b)}`, `${L(c[1], c[2])} ${L('เปลี่ยน %', 'change %')}`])],
      ...shown.map((r) => ['\t' + r.id, r.name, ...CC.flatMap(([k]) => [n2(r.a[k]), n2(r.b[k]), r.a[k] == null || !r.b[k] ? '' : n2((r.a[k] / r.b[k] - 1) * 100)])])]); };
  }

  window.renderProducts = async function () {
    setMCMode(true); showMonthBar(null); TR_TOKEN++;
    $('mcWrap').hidden = true; $('monthlyTrafficWrap').hidden = true;
    const w = $('prodWrap'), my = ++token; w.hidden = false;
    $('metaLine').textContent = L('ยอดรายสินค้าจากไลฟ์ แยกทีละช่อง', 'Product performance from LIVE, one channel at a time');
    if (!INDEX) w.innerHTML = `<div class="pd-msg">${L('กำลังโหลด…', 'Loading…')}</div>`;
    try {
      INDEX = INDEX || await get('products_index.json');
      if (my !== token || w.hidden || currentTab !== 'btnProducts') return;
      $('footTime').textContent = INDEX.generatedAt;
      const b = INDEX.brands.find((x) => x.key === S.brand) || INDEX.brands[0]; S.brand = b.key;
      if (S.unit === 'cmp') return await compare(b, w, my);
      const list = periods(b);
      S.at = S.at ? startOf(S.unit, S.at) : list[0];
      if (!list.includes(S.at)) S.at = S.at > list[0] ? list[0] : list[list.length - 1];
      const i = list.indexOf(S.at), end = endOf(S.unit, S.at), upto = end > b.last ? b.last : end;
      // ช่วงที่ยังไม่จบ เทียบกับช่วงก่อนหน้าในจำนวนวันเท่ากัน
      const pa = startOf(S.unit, add(S.at, -1)), pe = endOf(S.unit, pa), pu = end > b.last ? add(pa, daysIn(S.at, upto).length - 1) : pe, prevTo = pu > pe ? pe : pu;
      const [cur, prev] = await Promise.all([load(b, S.at, upto), pa >= startOf(S.unit, b.first) ? load(b, pa, prevTo) : null]);
      if (my !== token || w.hidden || currentTab !== 'btnProducts') return;
      const T = cur.total, P = prev?.has ? prev.total : {};
      const kpi = (name, v, f, p) => `<div class="pd-kpi"><div class="pd-k">${name}</div><div class="pd-v">${v == null ? '–' : f(v)}</div><div class="pd-d">${delta(v, p)}</div></div>`;
      w.innerHTML = `
        ${brandBar(b)}
        <div class="pd-bar">
          ${unitBar()}
          <div class="pd-g"><button class="sort-btn" id="pdPrev" aria-label="${L('ช่วงก่อนหน้า', 'Previous')}" ${i >= list.length - 1 ? 'disabled' : ''}>◀</button>
            <select id="pdAt" aria-label="${L('เลือกช่วงเวลา', 'Period')}">${list.map((a) => `<option value="${a}" ${a === S.at ? 'selected' : ''}>${label(S.unit, a)}</option>`).join('')}</select>
            <button class="sort-btn" id="pdNext" aria-label="${L('ช่วงถัดไป', 'Next')}" ${i <= 0 ? 'disabled' : ''}>▶</button></div>
          <div class="pd-g" style="flex:1"><input id="pdQ" type="search" placeholder="${L('ค้นชื่อหรือรหัสสินค้า', 'Search name or ID')}" value="${esc(S.q)}"></div>
          <button class="sort-btn" id="pdCsv">${L('⬇ ดาวน์โหลด', '⬇ Download')}</button>
        </div>
        ${!cur.has ? `<div class="pd-scroll"><div class="pd-msg">${L('ช่วงนี้ไม่มีไลฟ์ของช่องนี้', 'No LIVE in this period')}</div></div>` : `
        <div class="pd-kpis">${kpi('GMV', T.gmv, baht, P.gmv)}${kpi(L('ขายได้ (ชิ้น)', 'Items sold'), T.items, int, P.items)}${kpi(L('ออเดอร์', 'Orders'), T.orders, int, P.orders)}${kpi(L('การแสดงผล', 'Impressions'), T.impressions, int, P.impressions)}${kpi(L('คลิก', 'Clicks'), T.clicks, int, P.clicks)}${kpi('CTR', T.ctr, pc, P.ctr)}${kpi(L('เพิ่มลงตะกร้า', 'Add to cart'), T.cart, int, P.cart)}${kpi('CTOR', T.ctor, pc, P.ctor)}${kpi('AOV', T.aov, baht, P.aov)}${kpi(L('จำนวนไลฟ์', 'LIVEs'), cur.lives, int, null)}</div>
        <div class="pd-bar">
          ${metricBar()}
          <select id="pdPid" aria-label="${L('สินค้าในกราฟ', 'Product in chart')}"><option value="">${L('กราฟ: ทุกสินค้าในช่องนี้', 'Chart: all products')}</option>${[...cur.rows].sort((x, y) => (y.gmv || 0) - (x.gmv || 0)).map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select>
        </div>
        <div class="pd-charts">
          <div class="pd-card"><div class="pd-t" id="pdTrendT"></div><div class="pd-s" id="pdTrendS"></div><div id="pdTrend"></div><div id="pdWarn"></div></div>
          <div class="pd-card"><div class="pd-t" id="pdTopT"></div><div class="pd-s" id="pdTopS"></div><div id="pdTop"></div></div>
        </div>
        <div class="pd-scroll" id="pdTable"></div>`}
        <div id="pdTip" hidden></div>
        <div class="pd-note">${prev?.has ? L(`▲▼ เทียบกับ ${dm(pa)}${pa === prevTo ? '' : ` - ${dm(prevTo)}`}${end > b.last && S.unit !== 'day' ? ' (จำนวนวันเท่ากัน เพราะช่วงนี้ยังไม่จบ)' : ''}`, `▲▼ vs ${dm(pa)}${pa === prevTo ? '' : ` - ${dm(prevTo)}`}`) + '<br>' : ''}
        ${L('กดแท่งกราฟตามเวลาเพื่อไปช่วงนั้น · กดชื่อสินค้าเพื่อดูกราฟเฉพาะตัว · กดหัวตารางเพื่อเรียงลำดับ · ไลฟ์ที่ข้ามเที่ยงคืนนับเป็นวันที่เริ่มไลฟ์ · CTR CTOR AOV คิดใหม่จากยอดรวมของช่วงที่เลือก · ลูกค้านับซ้ำได้ถ้าซื้อหลายไลฟ์ · สต็อกและราคาเป็นค่าที่อ่านล่าสุด',
          'Click a time bar to open that period · Click a product to chart it alone · Click a column to sort · A LIVE counts on the day it started · Rates are recalculated from period totals · Customers can repeat across LIVEs · Stock and price are the latest read')}</div>`;
      if (cur.has) {
        onPick = () => charts(b, list, cur);
        table(cur.rows); if (S.pid) pick({ id: S.pid, name: S.pname });
        $('pdPid').onchange = (e) => { pick(cur.rows.find((x) => x.id === e.target.value) || (e.target.value ? { id: S.pid, name: S.pname } : null)); onPick(); };
      }
      wire(w, b);
      $('pdAt').onchange = (e) => { S.at = e.target.value; renderProducts(); };
      $('pdPrev').onclick = () => { S.at = list[i + 1]; renderProducts(); };
      $('pdNext').onclick = () => { S.at = list[i - 1]; renderProducts(); };
      $('pdQ').oninput = (e) => { S.q = e.target.value; if (cur.has) table(cur.rows); };
      $('pdCsv').disabled = !cur.has; $('pdCsv').onclick = () => csv(b);
      if (cur.has) await charts(b, list, cur);
    } catch (e) {
      if (my === token) { w.innerHTML = `<div class="pd-msg">${L('โหลดข้อมูลสินค้าไม่สำเร็จ ลองรีเฟรชหน้า', 'Could not load product data, please refresh')}</div>`; console.error(e); }
    }
  };
})();
