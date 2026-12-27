// แท็บ "คลิปเข้าไลฟ์" บน Live Performance Dashboard (27/12/2026) — อ่าน data/clips_index.json + data/clips_<ช่อง>_<YYYY-MM>.json (สร้างโดย video_store.py บน VPS)
// ทุกช่องแยกกัน ไม่มีปุ่มรวม · หน้าตาใช้สไตล์เดียวกับแท็บสินค้า (products.js)
(() => {
  const L = (th, en) => (LANG === 'th' ? th : en);
  const S = { brand: 'steapex', unit: 'month', at: null, sort: 'views', desc: true, q: '', type: '', chan: false };
  let INDEX = null, token = 0;
  const cache = {};
  const get = (f) => (cache[f] = cache[f] || fetch('data/' + f, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); }).catch((e) => { delete cache[f]; throw e; }));
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const D = (s) => new Date(s + 'T00:00:00Z'), iso = (d) => d.toISOString().slice(0, 10), add = (s, n) => iso(new Date(+D(s) + n * 86400000));
  const monday = (s) => add(s, -((D(s).getUTCDay() + 6) % 7)), dm = (s) => `${s.slice(8)}/${s.slice(5, 7)}`, dmy = (s) => `${dm(s)}/${s.slice(0, 4)}`;
  const mName = (ym) => `${(LANG === 'th' ? MONTH_NAMES_TH : MONTH_NAMES_EN)[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
  const posted = (id) => iso(new Date(Number(BigInt(id) >> 32n) * 1000 + 7 * 3600000));      // 32 บิตบนของเลขคลิป = เวลาลงคลิป
  const div = (a, b, k = 1) => (a != null && b > 0 ? (a / b) * k : null);
  const int = (v) => Math.round(v).toLocaleString('en-US'), baht = (v) => '฿' + int(v), pc = (v) => v.toFixed(2) + '%', f1 = (v) => v.toFixed(1) + '%';
  const show = (f, v) => (v == null ? '–' : f(v));
  const tName = (k) => (k ? (INDEX.types[k] || [k, k])[LANG === 'th' ? 0 : 1] : L('ยังไม่ได้จัดแนว', 'Not sorted yet'));

  // กุญแจของช่วง: รายไลฟ์ = เลขไลฟ์ · สัปดาห์ = วันจันทร์ · เดือน = YYYY-MM · ทั้งหมด = all
  const keyOf = (u, x) => (u === 'live' ? x.id : u === 'week' ? monday(x.day) : u === 'month' ? x.day.slice(0, 7) : 'all');
  const label = (u, k, x) => (u === 'live' ? `${dmy(x.day)} ${x.at}` : u === 'week' ? `${dm(k)} - ${dmy(add(k, 6))}` : u === 'month' ? mName(k) : L('ทั้งหมดที่มี', 'All data'));

  function sum(lives, names) {
    const by = new Map(), t = { views: 0, impressions: 0, gmv: null, all: 0, wait: 0 };
    for (const x of lives) {
      t.views += x.t[0] || 0; t.impressions += x.t[1] || 0; t.all += x.t[3] || 0;
      const paid = !x.rows.length || x.rows.some((r) => r[3] != null);                         // ไลฟ์ที่ TikTok ยังไม่สรุปยอดขายรายคลิป
      if (paid) t.gmv = (t.gmv || 0) + (x.t[2] || 0); else t.wait++;
      for (const [id, v, i, g] of x.rows) {
        const c = by.get(id) || { id, name: names[id][0], type: names[id][1], pic: names[id][2], views: 0, impressions: 0, gmv: null, lives: 0 };
        by.set(id, c); c.views += v || 0; c.impressions += i || 0; if (g != null) c.gmv = (c.gmv || 0) + g; if (v > 0) c.lives++;
      }
    }
    const rate = (c) => Object.assign(c, { rate: div(c.views, c.impressions, 100), per: div(c.gmv, c.views) });
    const rows = [...by.values()].map(rate), g = new Map();
    for (const c of rows) { const y = g.get(c.type) || { type: c.type, n: 0, views: 0, impressions: 0, gmv: null, live: 0 }; g.set(c.type, y); y.n++; y.live += c.views > 0; y.views += c.views; y.impressions += c.impressions; if (c.gmv != null) y.gmv = (y.gmv || 0) + c.gmv; }
    return { rows, total: rate(t), types: [...g.values()].map(rate).sort((a, b) => (a.type === '') - (b.type === '') || b.views - a.views) };
  }

  const COLS = [['plays', 'วิวบนหน้าช่อง', 'Channel views', int], ['views', 'เข้าไลฟ์ (ครั้ง)', 'LIVE visits', int], ['impressions', 'คนเห็น (ครั้ง)', 'Impressions', int], ['rate', 'เห็นแล้วเข้า', 'Visit rate', pc], ['gmv', 'ยอดขาย', 'GMV', baht], ['per', 'ยอดขายต่อการเข้า 1 ครั้ง', 'GMV per visit', baht], ['lives', 'พาเข้ากี่ไลฟ์', 'LIVEs helped', int], ['posted', 'วันที่ลงคลิป', 'Posted', dmy]];
  const btn = (cls, v, on, text) => `<button class="sort-btn ${on ? 'on' : ''}" data-${cls}="${esc(v)}" aria-pressed="${!!on}">${esc(text)}</button>`;
  const link = (id) => `https://www.tiktok.com/@${S.brand.startsWith('corolla') ? 'corolla' : 'steapex'}/video/${id}`;
  const pic = (c) => (c.pic ? `<img loading="lazy" alt="" src="data/clip/${c.id}.webp">` : '<span class="vd-nopic" aria-hidden="true">▶</span>');

  const css = document.createElement('style');
  css.textContent = `
  #prodWrap .vd-tip { background:var(--surface); border:1px solid var(--border); border-left:4px solid var(--accent); border-radius:12px; padding:12px 16px; margin-bottom:12px; font-size:13.5px; line-height:1.65; } #prodWrap .vd-tip b { font-weight:800; } #prodWrap .vd-tip ul { margin:4px 0 0; padding-left:20px; } #prodWrap .vd-tip small { color:var(--text-muted); font-size:12px; }
  #prodWrap .vd-top { display:grid; grid-template-columns:repeat(auto-fill,minmax(230px,1fr)); gap:10px; }
  #prodWrap .vd-c { display:flex; gap:10px; min-width:0; padding:8px; border:1px solid var(--border); border-radius:10px; color:var(--text); text-decoration:none; } #prodWrap a.vd-c:hover { background:var(--surface-2); }
  #prodWrap :is(.vd-c,.vd-p) :is(img,.vd-nopic) { width:60px; height:80px; border-radius:6px; object-fit:cover; flex:none; background:var(--surface-2); display:grid; place-items:center; color:var(--text-muted); } #prodWrap .vd-p :is(img,.vd-nopic) { width:36px; height:48px; }
  #prodWrap .vd-c > div { min-width:0; } #prodWrap .vd-n { font-size:12px; line-height:1.35; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; } #prodWrap .vd-v { font-size:18px; font-weight:800; font-variant-numeric:tabular-nums; } #prodWrap .vd-s { font-size:11.5px; color:var(--text-muted); }
  #prodWrap .vd-p { display:flex; gap:8px; align-items:center; width:300px; white-space:normal; } #prodWrap .vd-p a { color:inherit; text-decoration:none; } #prodWrap .vd-p a:hover { text-decoration:underline; }
  #prodWrap .vd-types td, #prodWrap .vd-types th { cursor:default; } #prodWrap .vd-types tr[data-t] { cursor:pointer; } #prodWrap .vd-types tr.on td { background:var(--surface-2); font-weight:700; } #prodWrap .vd-types td:first-child { white-space:normal; min-width:150px; }
  #prodWrap .vd-bar { display:block; height:8px; min-width:2px; border-radius:0 4px 4px 0; background:var(--accent); margin-top:4px; } #prodWrap .vd-types button { all:unset; cursor:pointer; } #prodWrap .vd-types button:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
  @media (max-width:760px) { #prodWrap .vd-p { width:190px; } #prodWrap .vd-top { grid-template-columns:minmax(0,1fr); } #prodWrap .vd-types :is(th,td) { padding:8px 7px; } #prodWrap .vd-types td:first-child { min-width:118px; } }`;
  document.head.append(css);

  function table(d) {
    const q = S.q.trim().toLowerCase(), k = S.sort;
    $('vdCount').textContent = S.chan ? L(`${int(d.channel.length)} คลิปบนหน้าช่อง · เคยพาคนเข้าไลฟ์ในช่วงนี้ ${int(d.channel.filter((c) => c.lives > 0).length)} คลิป`, `${int(d.channel.length)} clips on the channel · ${int(d.channel.filter((c) => c.lives > 0).length)} brought LIVE visits in this period`) : '';
    const rows = (S.chan ? d.channel : d.rows).filter((c) => (S.type === '' || c.type === (S.type === '-' ? '' : S.type)) && (!q || c.name.toLowerCase().includes(q) || c.id.includes(q)))
      .sort((a, b) => (a[k] == null) - (b[k] == null) || (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * (S.desc ? -1 : 1) || b.impressions - a.impressions);
    const head = (h, x) => `<th data-k="${h}" tabindex="0" class="${k === h ? 'on' : ''}" aria-sort="${k === h ? (S.desc ? 'descending' : 'ascending') : 'none'}">${x}${k === h ? (S.desc ? ' ▼' : ' ▲') : ''}</th>`;
    $('vdTable').innerHTML = !rows.length ? `<div class="pd-msg">${L('ไม่พบคลิป', 'No clips found')}</div>`
      : `<table><thead><tr>${head('name', `${L('คลิป', 'Clip')} (${rows.length})`)}${head('type', L('แนวคลิป', 'Clip type'))}${COLS.map((c) => head(c[0], L(c[1], c[2]))).join('')}</tr></thead><tbody>${rows.slice(0, 200).map((c) =>
        `<tr><td><div class="vd-p">${pic(c)}<div><a class="pd-n" href="${link(c.id)}" target="_blank" rel="noopener noreferrer" title="${esc(c.name)}">${esc(c.name) || L('(ไม่มีแคปชั่น)', '(no caption)')}</a></div></div></td><td>${esc(tName(c.type))}</td>${COLS.map((x) => `<td>${show(x[3], c[x[0]])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    $('vdMore').textContent = rows.length > 200 ? L(`โชว์ 200 คลิปแรกจาก ${rows.length} คลิป`, `Showing the first 200 of ${rows.length} clips`) : '';
    $('vdTable').querySelectorAll('th').forEach((th) => {
      th.onclick = () => { if (S.sort === th.dataset.k) S.desc = !S.desc; else { S.sort = th.dataset.k; S.desc = !['name', 'type'].includes(S.sort); } table(d); };
      th.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); th.click(); } };
    });
  }

  window.renderVideos = async function () {
    setMCMode(true); showMonthBar(null); TR_TOKEN++;
    $('mcWrap').hidden = true; $('monthlyTrafficWrap').hidden = true;
    const w = $('prodWrap'), my = ++token; w.hidden = false;
    const stale = () => my !== token || w.hidden || currentTab !== 'btnVideos';
    $('metaLine').textContent = L('คลิปที่พาคนเข้าไลฟ์ แยกทีละช่อง', 'Clips that bring people into LIVE, one channel at a time');
    w.innerHTML = `<div class="pd-msg">${L('กำลังโหลด…', 'Loading…')}</div>`;
    try {
      INDEX = INDEX || await get('clips_index.json');
      const b = INDEX.brands.find((x) => x.key === S.brand) || INDEX.brands[0]; S.brand = b.key;
      const files = await Promise.all(b.months.map((m) => get(`clips_${b.key}_${m}.json`)));
      if (stale()) return;
      $('footTime').textContent = INDEX.generatedAt;
      const chan = b.channel ? await get(`clips_${b.key}_channel.json`) : null; if (stale()) return;
      const names = Object.assign({}, ...files.map((f) => f.names)), lives = files.flatMap((f) => f.lives), groups = new Map();
      for (const x of lives) { const k = keyOf(S.unit, x); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); }
      const list = [...groups.keys()].reverse();
      if (!groups.has(S.at)) S.at = list[0];
      const cur = groups.get(S.at), d = sum(cur, names), T = d.total, i = list.indexOf(S.at), big = Math.max(1, ...d.types.map((x) => x.views));
      const have = new Map(d.rows.map((c) => [c.id, c])), day7 = (t) => iso(new Date(t * 1000 + 7 * 3600000));
      d.channel = (chan ? chan.clips : []).map(([id, name, at, plays, type, pic]) => Object.assign(have.get(id) || { id, name, type, pic, views: 0, impressions: null, gmv: null, lives: 0, rate: null, per: null }, { plays, posted: day7(at) }));
      for (const c of d.rows) if (!c.posted) { c.posted = posted(c.id); c.plays = null; }
      const kpi = (n, v, s = '') => `<div class="pd-kpi"><div class="pd-k">${n}</div><div class="pd-v">${v}</div><div class="pd-d">${s}</div></div>`;
      const top = d.rows.filter((c) => c.views > 0).sort((a, c) => c.views - a.views || c.impressions - a.impressions).slice(0, 8), tip = INDEX.tips[b.key];
      w.innerHTML = `
        <div class="pd-bar"><div class="pd-g">${INDEX.brands.map((x) => btn('b', x.key, x.key === b.key, x.label)).join('')}</div></div>
        <div class="pd-bar"><div class="pd-g">${[['live', L('รายไลฟ์', 'By LIVE')], ['week', L('รายสัปดาห์', 'Weekly')], ['month', L('รายเดือน', 'Monthly')], ['all', L('ทั้งหมด', 'All')]].map(([u, n]) => btn('u', u, u === S.unit, n)).join('')}</div>
          ${S.unit === 'all' ? '' : `<div class="pd-g"><button class="sort-btn" id="vdPrev" aria-label="${L('ช่วงก่อนหน้า', 'Previous')}" ${i >= list.length - 1 ? 'disabled' : ''}>◀</button>
            <select id="vdAt" aria-label="${L('เลือกช่วงเวลา', 'Period')}">${list.map((k) => `<option value="${k}" ${k === S.at ? 'selected' : ''}>${label(S.unit, k, groups.get(k)[0])}</option>`).join('')}</select>
            <button class="sort-btn" id="vdNext" aria-label="${L('ช่วงถัดไป', 'Next')}" ${i <= 0 ? 'disabled' : ''}>▶</button></div>`}
          <span class="pd-k">${cur.length} ${L('ไลฟ์', 'LIVEs')} · ${dmy(cur[0].day)}${cur.length > 1 ? ` - ${dmy(cur[cur.length - 1].day)}` : ''}</span></div>
        ${tip ? `<div class="vd-tip"><b>${L('คลิปแนวไหนเหมาะกับดึงคนเข้าไลฟ์', 'Which clips suit bringing people into LIVE')} · ${esc(b.label)}</b><ul>${tip[LANG === 'th' ? 'th' : 'en'].map((x) => `<li>${esc(x)}</li>`).join('')}</ul><small>${esc(tip[LANG === 'th' ? 'src' : 'srcEn'])}</small></div>` : ''}
        <div class="pd-kpis">${kpi(L('เข้าไลฟ์จากคลิป (ครั้ง)', 'LIVE visits from clips'), int(T.views), `${show(f1, div(T.views, T.all, 100))} ${L('ของการเข้าทั้งหมด', 'of all visits')}`)}${kpi(L('คนเห็นคลิป (ครั้ง)', 'Clip impressions'), int(T.impressions))}${kpi(L('เห็นแล้วเข้าไลฟ์', 'Visit rate'), show(pc, T.rate))}${kpi(L('ยอดขายจากคลิป', 'GMV from clips'), show(baht, T.gmv), T.wait ? L(`รอยอดอีก ${T.wait} ไลฟ์`, `${T.wait} LIVE(s) pending`) : '')}${kpi(L('คลิปที่พาคนเข้าได้', 'Clips with visits'), int(d.rows.filter((c) => c.views > 0).length))}</div>
        <div class="pd-card" style="margin-bottom:12px"><div class="pd-t">${L('แนวคลิปที่พาคนเข้าไลฟ์', 'Clip types that bring people into LIVE')}</div><div class="pd-s">${L('กดแถวเพื่อดูเฉพาะคลิปแนวนั้น', 'Click a row to see only that type')}</div>
          <div style="overflow-x:auto"><table class="vd-types"><thead><tr><th>${L('แนวคลิป', 'Type')}</th><th>${L('จำนวนคลิป', 'Clips')}</th><th>${L('เข้าไลฟ์ (ครั้ง)', 'LIVE visits')}</th><th>${L('เห็นแล้วเข้า', 'Visit rate')}</th><th>${L('ยอดขาย', 'GMV')}</th><th>${L('ยอดขายต่อการเข้า 1 ครั้ง', 'GMV per visit')}</th></tr></thead><tbody>${d.types.map((x) => `<tr data-t="${x.type || '-'}" class="${S.type === (x.type || '-') ? 'on' : ''}"><td><button aria-pressed="${S.type === (x.type || '-')}">${esc(tName(x.type))}</button><i class="vd-bar" style="width:${(x.views / big) * 100}%"></i></td><td>${int(x.n)}</td><td>${int(x.views)}</td><td>${show(pc, x.rate)}</td><td>${show(baht, x.gmv)}</td><td>${show(baht, x.per)}</td></tr>`).join('')}</tbody></table></div></div>
        <div class="pd-card" style="margin-bottom:12px"><div class="pd-t">${L('คลิปที่พาคนเข้าไลฟ์มากสุด', 'Clips with the most LIVE visits')}</div><div class="pd-s">${L('กดคลิปเพื่อเปิดดูใน TikTok', 'Click a clip to open it on TikTok')}</div>
          ${top.length ? `<div class="vd-top">${top.map((c, n) => `<a class="vd-c" href="${link(c.id)}" target="_blank" rel="noopener noreferrer">${pic(c)}<div><div class="vd-v">${n + 1}. ${int(c.views)} <span class="vd-s">${L('ครั้ง', 'visits')}</span></div><div class="vd-s">${L('เห็นแล้วเข้า', 'Rate')} ${show(pc, c.rate)} · ${show(baht, c.gmv)}</div><div class="vd-n">${esc(c.name)}</div><div class="vd-s">${esc(tName(c.type))}</div></div></a>`).join('')}</div>` : `<div class="pd-msg">${L('ช่วงนี้ไม่มีคลิปที่พาคนเข้าไลฟ์', 'No clip brought visits in this period')}</div>`}</div>
        <div class="pd-bar">${chan ? `<div class="pd-g">${btn('c', '0', !S.chan, L('คลิปที่พาคนเข้าไลฟ์', 'Clips linked to LIVE'))}${btn('c', '1', S.chan, L('คลิปทั้งหมดบนหน้าช่อง', 'All channel clips'))}</div>` : ''}<span class="pd-k" id="vdCount"></span><div class="pd-g" style="flex:1"><input id="vdQ" type="search" placeholder="${L('ค้นแคปชั่นหรือเลขคลิป', 'Search caption or ID')}" value="${esc(S.q)}"></div></div>
        <div class="pd-scroll" id="vdTable"></div><div class="pd-note" id="vdMore"></div>
        <div class="pd-note">${L(`ที่มา: กล่อง "การเข้าชมวิดีโอที่นำไปสู่ LIVE" ในหน้าสรุปแต่ละไลฟ์ของ TikTok Shop · อัปเดตวันละครั้งช่วงเช้า · "ครั้ง" คือจำนวนครั้งที่เข้า คนเดียวเข้าหลายครั้งได้ · TikTok ให้รายชื่อคลิปอันดับต้นๆ ของแต่ละไลฟ์เท่านั้น ตัวเลขรวมด้านบนนับทุกคลิป ส่วนตารางนับเฉพาะคลิปที่ TikTok ให้รายชื่อ · ยอดขายรายคลิปขึ้นหลังไลฟ์จบ · วิวบนหน้าช่อง = ยอดวิวสะสมตั้งแต่ลงคลิปถึง ${chan ? dmy(chan.at) : '-'} ไม่ใช่เฉพาะช่วงที่เลือก · – = TikTok ไม่มีข้อมูลให้ หรือคลิปนั้นไม่ได้อยู่บนหน้าช่อง · แนวคลิปจัดจากภาพปกและแคปชั่น`,
          'Source: the "Video to LIVE" box on each TikTok Shop LIVE summary · Updated once a day in the morning · Visits can include the same person more than once · TikTok lists only the top clips of each LIVE: the totals above count every clip, the tables count listed clips only · GMV per clip appears after the LIVE ends · Channel views are lifetime totals, not only this period · – = no data from TikTok, or the clip is not on the channel page · Clip types were sorted from covers and captions')}</div>`;
      table(d);
      w.querySelectorAll('[data-b]').forEach((x) => { x.onclick = () => { S.brand = x.dataset.b; S.at = S.unit === 'live' ? null : S.at; S.type = ''; renderVideos(); }; });
      w.querySelectorAll('[data-u]').forEach((x) => { x.onclick = () => { S.at = keyOf(x.dataset.u, cur[cur.length - 1]); S.unit = x.dataset.u; renderVideos(); }; });
      w.querySelectorAll('tr[data-t]').forEach((x) => { x.onclick = () => { S.type = S.type === x.dataset.t ? '' : x.dataset.t; w.querySelectorAll('tr[data-t]').forEach((y) => { const on = y.dataset.t === S.type; y.classList.toggle('on', on); y.querySelector('button').setAttribute('aria-pressed', on); }); table(d); }; });
      w.querySelectorAll('[data-c]').forEach((x) => { x.onclick = () => { S.chan = x.dataset.c === '1'; w.querySelectorAll('[data-c]').forEach((y) => { y.classList.toggle('on', y === x); y.setAttribute('aria-pressed', y === x); }); table(d); }; });
      $('vdQ').oninput = (e) => { S.q = e.target.value; table(d); };
      if (S.unit !== 'all') {
        $('vdAt').onchange = (e) => { S.at = e.target.value; renderVideos(); };
        $('vdPrev').onclick = () => { S.at = list[i + 1]; renderVideos(); };
        $('vdNext').onclick = () => { S.at = list[i - 1]; renderVideos(); };
      }
    } catch (e) {
      if (!stale()) w.innerHTML = `<div class="pd-msg">${L('โหลดข้อมูลคลิปไม่สำเร็จ ลองรีเฟรชหน้า', 'Could not load clip data, please refresh')}</div>`; console.error(e);
    }
  };
})();
