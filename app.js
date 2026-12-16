/* EGYPTIAN LEAGUE 1 — تطبيق اللعبة */
const SUPABASE_URL = 'https://zzzskdcosyfqeiugomtf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_AghOA43ha2Q20UReZE2mNA_UBTjNHnM';

const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => '$' + Number(n || 0).toLocaleString('en-US');
const fmtTime = d => new Date(d).toLocaleString('ar-EG', {timeZone:'Africa/Cairo', weekday:'short', day:'numeric', month:'short', hour:'numeric', minute:'2-digit'});
const POS = {GK:'حارس',CB:'مدافع',LB:'ظهير أيسر',RB:'ظهير أيمن',CDM:'ارتكاز',CM:'وسط',CAM:'صانع ألعاب',RW:'جناح أيمن',LW:'جناح أيسر',ST:'مهاجم'};
const TRAIN = {speed:'سرعة', shooting:'تسديد', defense:'دفاع', keeping:'حراسة'};
const TACTICS = {balanced:'متوازن', attack:'هجومي', defend:'دفاعي', press:'ضغط عالي'};
const SHAPES = {
  '4-3-3':[['GK',.06,.5],['LB',.24,.12],['CB',.19,.37],['CB',.19,.63],['RB',.24,.88],['CM',.47,.26],['CDM',.37,.5],['CM',.47,.74],['LW',.73,.15],['ST',.8,.5],['RW',.73,.85]],
  '4-4-2':[['GK',.06,.5],['LB',.24,.12],['CB',.19,.37],['CB',.19,.63],['RB',.24,.88],['LW',.5,.12],['CM',.45,.38],['CM',.45,.62],['RW',.5,.88],['ST',.76,.37],['ST',.76,.63]],
  '3-5-2':[['GK',.06,.5],['CB',.19,.25],['CB',.17,.5],['CB',.19,.75],['LB',.45,.09],['CDM',.36,.5],['CAM',.6,.5],['CM',.47,.29],['RB',.45,.91],['ST',.78,.36],['ST',.78,.64]]
};
const BASE = new Map(PLAYERS_DB.map(r => [r[0], r]));

const store = {
  get(k){ try { return localStorage.getItem('el1_' + k); } catch { return this['_' + k] || null; } },
  set(k, v){ this['_' + k] = v; try { v === null ? localStorage.removeItem('el1_' + k) : localStorage.setItem('el1_' + k, v); } catch {} }
};
let token = store.get('token'), S = null, tab = 'home', skew = 0, lineupDraft = null, selected = null, view = {};
const now = () => Date.now() + skew;
let LOGOS = {}, logosAt = 0, marketCache = null;
const LAG = 9;   // المباراة بتتعرض متأخرة 9 ثواني: طلبات أقل، ووقت لتحضير الهجمة
async function loadLogos(force) { if (!force && Date.now() - logosAt < 600000) return; LOGOS = (await api('logos')).logos; logosAt = Date.now(); }

async function api(action, args = {}) {
  if (['buy','sell','bid','answer'].includes(action)) marketCache = null;
  let res, data;
  try {
    res = await fetch(SUPABASE_URL + '/rest/v1/rpc/api', {method:'POST', headers:{apikey:SUPABASE_KEY, 'Content-Type':'application/json'}, body:JSON.stringify({action, token, args})});
    data = await res.json();
  } catch { throw new Error('مفيش اتصال بالإنترنت'); }
  if (!res.ok || data.error) {
    if (data.message === 'AUTH') { setToken(null); closeMatch(); home(); throw new Error('الجلسة انتهت، ادخل الكود تاني'); }
    if (res.status === 404) throw new Error('قاعدة البيانات لسه متركبتش (شغّل supabase.sql)');
    throw new Error(data.error || data.message || 'حصل خطأ');
  }
  if (data.now) skew = Date.parse(data.now) - Date.now();
  return data;
}
function setToken(t){ token = t; store.set('token', t); if (!t) S = null; }
function toast(msg, bad){ const d = document.createElement('div'); d.textContent = msg; if (bad) d.className = 'bad'; $('#toast').append(d); setTimeout(() => d.remove(), 3800); }
async function run(fn){ try { await fn(); } catch (e) { toast(e.message, true); } }

/* نافذة إدخال عامة */
function ask(title, fields = [], ok = 'تأكيد') {
  return new Promise(resolve => {
    const m = $('#modal');
    m.innerHTML = `<form class="card"><h2>${esc(title)}</h2>${fields.map(f => `<label>${esc(f.label)}${
      f.options ? `<select name="${f.name}">${f.options.map(o => `<option value="${esc(o[0])}">${esc(o[1])}</option>`).join('')}</select>`
      : `<input name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value)}" ${f.type === 'file' ? 'accept="image/*"' : ''} autocomplete="off">`}</label>`).join('')}
      <div class="row"><button class="gold">${esc(ok)}</button><button type="button" data-x>إلغاء</button></div></form>`;
    m.hidden = false;
    const done = v => { m.hidden = true; m.innerHTML = ''; resolve(v); };
    $('[data-x]', m).onclick = () => done(null);
    $('form', m).onsubmit = e => { e.preventDefault(); const o = {}; for (const f of fields) { const el = e.target.elements[f.name]; o[f.name] = f.type === 'file' ? el.files[0] : el.value; } done(o); };
    $('input,select', m)?.focus();
  });
}
function shrinkImage(file) {
  return new Promise(res => {
    if (!file) return res('');
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 96; const s = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 96, 96); res(c.toDataURL('image/webp', .8)); URL.revokeObjectURL(img.src); };
    img.onerror = () => res('');
    img.src = URL.createObjectURL(file);
  });
}
const logo = (src, big) => src && src.startsWith('data:image/') ? `<img class="logo ${big ? 'big' : ''}" src="${esc(src)}" alt="">` : `<span class="logo ${big ? 'big' : ''}">🛡️</span>`;

/* ============ الواجهة الرئيسية ============ */
function home() {
  if (token) return enter();
  $('#app').innerHTML = `<div class="home">
    <img class="emblem" src="assets/app_logo.png" alt="" onerror="this.remove()">
    <h1>EGYPTIAN LEAGUE 1</h1>
    <div class="btns"><button class="gold" data-act="code">🔑 إدخال الكود</button><button class="neon" data-act="myteam">⚽ ادخل فريقك</button></div>
    <img class="dev" src="assets/desha_245.png" alt="المطور" onerror="this.remove()"></div>`;
}
async function enterCode() {
  const f = await ask('كود الفريق', [{name:'code', label:'الكود', type:'password'}], 'دخول');
  if (!f) return;
  setToken((await api('login', {code:f.code})).token); await enter();
}
async function newClub() {
  const {worlds, allow_register} = await api('worlds');
  if (!allow_register) return toast('التسجيل مقفول، اطلب كود من رئيس التطبيق', true);
  const f = await ask('سجّل ناديك — 100 مليون دولار هدية', [
    {name:'name', label:'اسم النادي'}, {name:'logo', label:'شعار النادي', type:'file'},
    {name:'world', label:'الدوري', options:worlds.map(w => [w.id, w.name])},
    {name:'code', label:'كود سري للنادي (6 على الأقل)', type:'password'}], 'إنشاء');
  if (!f) return;
  setToken((await api('register', {name:f.name, logo:await shrinkImage(f.logo), world:+f.world, code:f.code})).token); await enter();
}
async function enter() { tab = 'home'; await refresh(); if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); }

/* ============ الهيكل ============ */
const TABS = [['home','🏠 الرئيسية'],['lineup','📋 التشكيلة'],['squad','👥 اللاعبين'],['market','💰 السوق'],['comps','🏆 البطولات'],['matches','📅 الماتشات'],['chat','💬 الشات'],['club','🏛️ النادي'],['settings','⚙️ الإعدادات']];
async function refresh() { S = await api('state'); await loadLogos(); await render(); notify(); }
async function render() {
  if (!S) return;
  const t = S.team, want = tab;
  if (!$('.shell')) $('#app').innerHTML = '<div class="shell"><header></header><nav></nav><main></main></div>';
  $('header').innerHTML = `${logo(LOGOS[t.id])}<div><b>${esc(t.name)}</b><div class="mut">${esc(S.world.name)} — موسم ${S.world.season} — ${S.world.transfers_open ? '🟢 الانتقالات مفتوحة' : '🔴 الانتقالات مقفولة'}</div></div><span class="money">${money(t.money)}</span>`;
  $('nav').innerHTML = TABS.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}${k === 'market' && S.offers_count ? ` <span class="badge">${S.offers_count}</span>` : ''}</button>`).join('');
  const html = await PAGES[tab]();
  if (want === tab && $('main')) $('main').innerHTML = html;
}
const nextMatch = () => S.matches.find(m => m.status !== 'done');
const matchCard = m => `<div class="card mcard" data-act="match" data-id="${m.id}">
  <div>${logo(LOGOS[m.home])}<div>${esc(m.hn)}</div></div>
  <div><div class="sc">${m.status === 'scheduled' ? 'VS' : `${m.hs} - ${m.as}`}</div>${m.pen_h != null ? `<div class="mut">ترجيح ${m.pen_h}-${m.pen_a}</div>` : ''}
  <div class="mut">${m.status === 'live' ? '🔴 مباشر' : fmtTime(m.kickoff)}</div><div class="mut">${esc(m.comp)}</div></div>
  <div>${logo(LOGOS[m.away])}<div>${esc(m.an)}</div></div></div>`;

/* ============ الصفحات ============ */
const PAGES = {
  home() {
    const m = nextMatch(), last = S.matches.filter(x => x.status === 'done').slice(-3).reverse(), n = S.squad.length;
    const avg = n ? Math.round(S.squad.reduce((a, p) => a + p.rating, 0) / n) : 0;
    return `<div class="grid"><div><h2>الماتش الجاي</h2>${m ? matchCard(m) : '<div class="card">مفيش ماتشات. ادخل بطولة من صفحة البطولات.</div>'}
      <div class="card">👥 اللاعبين: <b>${n}</b> — متوسط التقييم: <b>${avg}</b>${n < 17 ? `<p class="mut">محتاج ${17 - n} لاعب كمان عشان تكمل 17 (أساسي واحتياطي).</p><button class="gold" data-tab="market">روح للسوق</button>` : ''}</div></div>
      <div><h2>آخر النتائج</h2>${last.map(matchCard).join('') || '<div class="card mut">لسه مفيش نتائج</div>'}</div></div>`;
  },
  async fillLineup() { lineupDraft.lineup = (await api('auto_xi', {formation:lineupDraft.formation})).lineup; return lineupDraft.lineup.some(Boolean) ? this.lineup() : '<p class="mut">مفيش 11 لاعب جاهزين</p>'; },
  lineup() {
    const t = S.team;
    lineupDraft ||= {formation:t.formation, tactic:t.tactic, lineup:Array.from({length:11}, (_, i) => t.lineup[i] || 0), captain:t.captain, pen:t.pen_taker, corner:t.corner_taker};
    const d = lineupDraft, P = new Map(S.squad.map(p => [p.id, p]));
    if (!d.lineup.some(Boolean) && S.squad.length >= 11) return this.fillLineup();
    d.lineup = d.lineup.map(id => P.has(id) ? id : 0);
    const chips = SHAPES[d.formation].map(([pos, x, y], i) => { const p = P.get(d.lineup[i]);
      return `<div class="chip ${p && (p.injured || p.suspended || p.pos !== pos) ? 'off' : ''} ${selected === 's' + i ? 'sel' : ''}" data-slot="${i}" style="left:${y * 80 + 10}%;top:${(1 - x) * 90 + 3}%">
        <b>${p ? p.rating : '+'}</b><span>${p ? esc(p.name) : pos}</span><span class="mut">${pos}${p ? ` ⚡${p.energy}` : ''}</span></div>`; }).join('');
    const bench = S.squad.filter(p => !d.lineup.includes(p.id)).map(p => `<div data-pid="${p.id}" class="${selected === 'p' + p.id ? 'sel' : ''}">
      <span><span class="ovr">${p.rating}</span> ${esc(p.name)}</span><span class="mut">${p.pos} ⚡${p.energy}${p.injured ? ' 🚑' : ''}${p.suspended ? ' 🟥' : ''}</span></div>`).join('');
    const who = (k, label) => `<label class="mut">${label} <select data-set="${k}"><option value="">—</option>${S.squad.map(p => `<option value="${p.id}" ${d[k] === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>`;
    return `<div class="row" style="margin-bottom:8px"><select data-set="formation">${Object.keys(SHAPES).map(f => `<option ${f === d.formation ? 'selected' : ''}>${f}</option>`).join('')}</select>
      <select data-set="tactic">${Object.entries(TACTICS).map(([k, v]) => `<option value="${k}" ${k === d.tactic ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <button data-act="auto">✨ أفضل تشكيلة</button><button class="gold" data-act="saveTactics">💾 حفظ</button></div>
      <div class="row">${who('captain','©️ الكابتن')}${who('pen','🎯 الجزاء')}${who('corner','🚩 الركنيات')}</div>
      <p class="mut">اسحب لاعب فوق التاني، أو دوس على الاتنين، عشان تبدلهم.</p>
      <div class="lineup"><div class="pitch">${chips}</div><div class="bench"><h3>الاحتياطي</h3>${bench || '<p class="mut">مفيش</p>'}</div></div>`;
  },
  squad() {
    const used = S.team.custom_used || 0;
    return `<button class="gold" data-act="createPlayer" ${used >= 5 ? 'disabled' : ''}>➕ اصنع لاعب (${used}/5)</button><h2>لاعيبتك (${S.squad.length}/25)</h2><p class="mut">التمرينة بـ 2,500$: بتزود الطاقة 25 ومعاها ميزة التدريب لمدة 15 ماتش.</p><div class="card scroll"><table>
    <tr><th>اللاعب</th><th>المركز</th><th>التقييم</th><th>السن</th><th>الطاقة</th><th>أهداف/صناعة</th><th>الحالة</th><th>التدريب</th><th></th></tr>
    ${S.squad.map(p => `<tr><td>${esc(p.name)}</td><td>${POS[p.pos]}</td><td><span class="ovr ${p.rating >= 90 ? 'star' : ''}">${p.rating}</span></td><td>${p.age}</td>
      <td><span class="bar"><i style="width:${p.energy}%"></i></span> ${p.energy}</td><td>${p.goals}/${p.assists}</td>
      <td>${p.injured ? `🚑 ${p.injured} ماتش` : p.suspended ? '🟥 موقوف' : p.boost_left ? `💪 ${TRAIN[p.boost_type]} (${p.boost_left})` : '✅'}</td>
      <td><select class="sm" id="tr${p.id}">${Object.entries(TRAIN).map(([k, v]) => `<option value="${k}" ${k === (p.pos === 'GK' ? 'keeping' : ['CB','LB','RB','CDM'].includes(p.pos) ? 'defense' : 'shooting') ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <button class="sm neon" data-act="train" data-id="${p.id}">تمرين</button></td>
      <td><button class="sm danger" data-act="sell" data-id="${p.id}" data-v="${Math.floor(p.price * 0.9)}">بيع</button></td></tr>`).join('')}</table></div>`;
  },
  async market() {
    view.sub ||= 'buy';
    const head = `<div class="row" style="margin-bottom:8px">${[['buy','🛒 اللاعبين'],['auctions','🔨 المزادات'],['offers','🔄 العروض']].map(([k, l]) => `<button class="${view.sub === k ? 'neon' : ''}" data-act="sub" data-v="${k}">${l}</button>`).join('')}</div>`;
    if (view.sub === 'offers') {
      const {offers} = await api('offers'), st = {pending:'⏳ مستني', accepted:'✅ اتقبل', rejected:'❌ اترفض', cancelled:'اتلغى'};
      return head + (offers.map(o => `<div class="card row"><div>${o.incoming ? '📥 من ' + esc(o.from_name) : '📤 إلى ' + esc(o.to_name)}: عاوز <b>${esc(o.player)}</b> مقابل <b>${money(o.cash)}</b>${o.swap ? ' + ' + esc(o.swap) : ''}</div>
        <span class="mut">${st[o.status]}</span>${o.status === 'pending' ? (o.incoming ? `<button class="gold sm" data-act="answer" data-id="${o.id}" data-v="accept">قبول</button><button class="sm danger" data-act="answer" data-id="${o.id}" data-v="reject">رفض</button>` : `<button class="sm" data-act="answer" data-id="${o.id}" data-v="cancel">إلغاء</button>`) : ''}</div>`).join('') || '<div class="card mut">مفيش عروض</div>');
    }
    if (!marketCache || Date.now() - marketCache.at > 30000) marketCache = {at:Date.now(), data:await api('market')};
    const mk = marketCache.data, teams = mk.teams || {}, auc = new Map(mk.auctions.map(a => [a.player, a]));
    const all = mk.players.map(r => { const b = BASE.get(r[1]); return {id:r[0], rating:r[2], price:r[3], age:r[4], team:r[5], name:b ? b[1] : r[6], pos:b ? b[2] : r[7], nat:b ? b[3] : r[8]}; });
    view.all = all;
    const q = view.q || '', fp = view.pos || '', free = view.free !== false;
    let list = view.sub === 'auctions' ? all.filter(p => p.rating >= 90 && !p.team) : all.filter(p => (!q || p.name.includes(q)) && (!fp || p.pos === fp) && (!free || !p.team) && p.team !== S.team.id && (p.team || p.rating < 90) && (!view.max || p.price <= view.max * 1e6));
    list.sort((a, b) => (auc.has(b.id) - auc.has(a.id)) || b.rating - a.rating);
    const total = list.length; list = list.slice(0, 80);
    const filters = view.sub === 'auctions' ? `<p class="mut">النجوم (90+) بالمزاد: 10 دقايق من أول مزايدة، ومسموح لك ${S.star_limit} نجوم.</p>` :
      `<div class="row"><input id="fq" placeholder="ابحث بالاسم" value="${esc(q)}"><select id="fp"><option value="">كل المراكز</option>${Object.entries(POS).map(([k, v]) => `<option value="${k}" ${k === fp ? 'selected' : ''}>${v}</option>`).join('')}</select>
       <input id="fm" type="number" placeholder="أقصى سعر (مليون)" value="${esc(view.max || '')}" style="width:150px"><label><input type="checkbox" id="ff" ${free ? 'checked' : ''}> المتاحين بس</label><button data-act="filter">🔍 بحث</button></div><p class="mut">${total} لاعب — النجوم (90+) المتاحين هتلاقيهم في المزادات.</p>`;
    return head + filters + `<div class="card scroll"><table><tr><th>اللاعب</th><th>المركز</th><th>التقييم</th><th>السن</th><th>الجنسية</th><th>السعر</th><th></th></tr>${list.map(p => {
      const a = auc.get(p.id);
      const btn = p.team ? `<span class="mut">${esc(teams[p.team])}</span> <button class="sm" data-act="offer" data-id="${p.id}">عرض</button>`
        : p.rating >= 90 ? `<button class="sm gold" data-act="bid" data-id="${p.id}" data-v="${a ? a.bid + 100000 : p.price}">🔨 زايد</button>${a ? ` <span class="mut">${money(a.bid)} — ${esc(teams[a.team])} — باقي ${Math.max(0, Math.ceil((Date.parse(a.ends) - now()) / 60000))} د</span>` : ''}`
        : `<button class="sm neon" data-act="buy" data-id="${p.id}">شراء</button>`;
      return `<tr><td>${esc(p.name)}</td><td>${POS[p.pos]}</td><td><span class="ovr ${p.rating >= 90 ? 'star' : ''}">${p.rating}</span></td><td>${p.age}</td><td>${esc(p.nat)}</td><td>${money(p.price)}</td><td>${btn}</td></tr>`; }).join('')}</table></div>`;
  },
  async comps() {
    const {comps} = await api('comps'), me = S.team.id, types = {league:'دوري', cup:'كأس (خروج مغلوب)', groups:'مجموعات + إقصائي'}, sts = {open:'التسجيل مفتوح', running:'شغالة', finished:'خلصت'};
    if (view.comp) {
      const v = await api('comp', {id:view.comp}), c = v.comp;
      const groups = c.type === 'cup' ? [] : [...new Set(v.table.map(r => r.grp))];
      const tables = groups.map(g => `<div class="card scroll">${c.type === 'groups' ? `<h3>المجموعة ${g + 1}</h3>` : ''}<table><tr><th>#</th><th>الفريق</th><th>لعب</th><th>ف</th><th>ت</th><th>خ</th><th>له</th><th>عليه</th><th>نقط</th></tr>
        ${v.table.filter(r => r.grp === g).map((r, i) => `<tr class="${r.team_id === me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf}</td><td>${r.ga}</td><td><b>${r.pts}</b></td></tr>`).join('')}</table></div>`).join('');
      const top = (title, rows) => `<div class="card"><h3>${title}</h3><table>${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name || r.team)}</td><td class="mut">${r.name ? esc(r.team) : ''}</td><td><b>${r.n}</b></td></tr>`).join('') || '<tr><td class="mut">لسه</td></tr>'}</table></div>`;
      const rounds = [...new Set(v.matches.map(m => m.round))];
      return `<div class="row"><button data-act="back">→ رجوع</button><h2>${esc(c.name)}</h2><span class="mut">${sts[c.status]}${c.champion ? ' — 🏆 ' + esc(c.champion) : ''} — الجايزة ${money(c.prize)}</span></div>
        ${c.status === 'open' ? `<div class="card">المشتركين ${c.teams.length}/${c.size}: ${c.teams.map(t => esc(t.name)).join('، ')}</div>` : ''}
        ${tables}<div class="grid">${top('⚽ الهدافين', v.scorers)}${top('🎁 صناع الأهداف', v.assists)}${top('🧤 أنضف شباك', v.clean)}</div>
        ${rounds.map(r => { const ms = v.matches.filter(m => m.round === r); return `<h3>${ms[0].stage === 'ko' ? (ms.length === 1 ? 'دور إقصائي' : 'دور الـ' + ms.length * 2) : 'الجولة ' + r}</h3><div class="grid">${ms.map(matchCard).join('')}</div>`; }).join('')}`;
    }
    return `<h2>البطولات</h2>${comps.map(c => { const joined = c.teams.some(t => t.id === me);
      return `<div class="card row"><div><b>${esc(c.name)}</b><div class="mut">${types[c.type]} — ${c.teams.length}/${c.size} فريق — ${sts[c.status]} — جايزة ${money(c.prize)}</div></div>
      ${joined ? `<button class="neon" data-act="openComp" data-id="${c.id}">عرض</button>` : c.status === 'open' && c.teams.length < c.size ? `<button class="gold" data-act="join" data-id="${c.id}">🔑 اشترك</button>` : ''}</div>`; }).join('') || '<div class="card mut">رئيس التطبيق لسه معملش بطولات</div>'}`;
  },
  matches() {
    const next = S.matches.filter(m => m.status !== 'done'), done = S.matches.filter(m => m.status === 'done').reverse();
    return `<div class="grid"><div><h2>الماتشات الجاية</h2>${next.map(matchCard).join('') || '<p class="mut">مفيش</p>'}</div><div><h2>الماتشات السابقة</h2>${done.map(matchCard).join('') || '<p class="mut">مفيش</p>'}</div></div>`;
  },
  async chat() {
    const c = await api('chat');
    return `<h2>شات المدربين</h2><div class="card">${c.chat.map(x => `<div class="row" style="margin-bottom:4px"><b style="color:var(--sky)">${esc(x.team)}:</b> <span>${esc(x.txt)}</span>${x.team_id !== S.team.id ? `<button class="sm" data-act="report" data-id="${x.id}">🚩 إبلاغ</button><button class="sm" data-act="block" data-id="${x.team_id}" data-v="1">⛔ حظر</button>` : ''}</div>`).join('') || '<p class="mut">ابدأ الكلام</p>'}</div>
      <div class="row"><input id="say" maxlength="200" placeholder="اكتب رسالة" style="flex:1"><button class="gold" data-act="say">إرسال</button></div>
      ${c.blocked.length ? `<h3>المحظورين</h3><div class="row">${c.blocked.map(b => `<button class="sm" data-act="block" data-id="${b.id}" data-v="">${esc(b.name)} — فك الحظر</button>`).join('')}</div>` : ''}`;
  },
  async club() {
    const c = await api('club', {vs:view.vs || ''});
    const rec = c.h2h.reduce((r, m) => { const mine = m.home === S.team.id, f = mine ? m.hs : m.as, a = mine ? m.as : m.hs; r[f > a ? 0 : f === a ? 1 : 2]++; return r; }, [0,0,0]);
    return `<div class="grid"><div><div class="card"><h2>🏆 قاعة البطولات</h2>${c.trophies.map(t => `<div>🏆 ${esc(t)}</div>`).join('') || '<p class="mut">لسه مفيش بطولات</p>'}</div>
      <div class="card"><h2>⚔️ سجل المواجهات</h2><select data-vs><option value="">اختار فريق</option>${c.rivals.map(r => `<option value="${r.id}" ${r.id == view.vs ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select>
      ${view.vs ? `<p>فوز ${rec[0]} — تعادل ${rec[1]} — خسارة ${rec[2]}</p>${c.h2h.map(matchCard).join('')}` : ''}</div>
      <div class="card"><h2>💼 سجل الصفقات</h2>${c.transfers.map(x => `<div class="mut">${esc(x.txt)} — ${fmtTime(x.at)}</div>`).join('') || '<p class="mut">مفيش</p>'}</div></div>
      <div class="card"><h2>📰 الأخبار</h2>${c.news.map(x => `<p>${esc(x.txt)}<br><span class="mut">${fmtTime(x.at)}</span></p>`).join('') || '<p class="mut">مفيش أخبار</p>'}</div></div>`;
  },
  settings() {
    return `<h2>الإعدادات</h2><div class="card row">${logo(LOGOS[S.team.id], 1)}<button data-act="logoChange">تغيير الشعار</button></div>
      <div class="card row"><button data-act="notif">🔔 تفعيل الإشعارات</button><button data-act="sound">${store.get('mute') ? '🔇 الصوت مقفول' : '🔊 الصوت شغال'}</button></div>
      <div class="card"><p class="mut">بعد تسجيل الخروج الكود يبقى متاح لحد تاني.</p><button class="danger" data-act="logout">تسجيل خروج</button></div>`;
  }
};

/* ============ الأوامر ============ */
const reload = async msg => { if (msg) toast(msg); await refresh(); };
const ACT = {
  async createPlayer() {
    const f = await ask('اصنع لاعب — كل نقطة طاقة بـ 50,000$', [{name:'name', label:'اسم اللاعب'}, {name:'nat', label:'الجنسية', value:'مصر'},
      {name:'pos', label:'المركز', options:Object.entries(POS)}, {name:'rating', label:'الطاقة (60 لـ 90)', type:'number', value:70}], 'التالي');
    if (!f) return;
    const r = +f.rating;
    if (!Number.isInteger(r) || r < 60 || r > 90) return toast('الطاقة من 60 لـ 90', true);
    if (!await ask(`${f.name}: طاقة ${r} بسعر ${money(r * 50000)}`, [], 'ادفع واصنع')) return;
    await api('create_player', {name:f.name, nat:f.nat, pos:f.pos, rating:r}); marketCache = null; await reload('اللاعب انضم لفريقك ⭐');
  },
  code: enterCode, myteam: () => token ? enter() : newClub(),
  match: el => openMatch(+el.dataset.id),
  async auto() { lineupDraft.lineup = (await api('auto_xi', {formation:lineupDraft.formation})).lineup; await render(); },
  async saveTactics() { await api('tactics', lineupDraft); lineupDraft = null; await reload('اتحفظت التشكيلة ✅'); },
  async train(el) { await api('train', {player:+el.dataset.id, type:$('#tr' + el.dataset.id).value}); await reload('تمرينة تمام 💪 (-2,500$)'); },
  async sell(el) { if (!await ask(`تبيع اللاعب بـ ${money(el.dataset.v)}؟`, [], 'بيع')) return; await api('sell', {player:+el.dataset.id}); lineupDraft = null; await reload('اتباع'); },
  async buy(el) { if (!await ask('تأكيد الشراء؟', [], 'شراء')) return; await api('buy', {player:+el.dataset.id}); await reload('مبروك الصفقة ✍️'); },
  async bid(el) { const f = await ask('المزايدة بالدولار', [{name:'v', label:'المبلغ', type:'number', value:el.dataset.v}], 'زايد'); if (!f) return; await api('bid', {player:+el.dataset.id, bid:+f.v}); await reload('اتسجلت مزايدتك 🔨'); },
  async offer(el) { const f = await ask('عرض شراء / تبادل', [{name:'cash', label:'المبلغ', type:'number', value:0}, {name:'swap', label:'لاعب تبادل (اختياري)', options:[['', 'بدون'], ...S.squad.map(p => [p.id, `${p.name} (${p.rating})`])]}], 'ابعت'); if (!f) return; await api('offer', {player:+el.dataset.id, cash:+f.cash, swap:f.swap}); toast('العرض اتبعت'); },
  async answer(el) { await api('answer', {id:+el.dataset.id, do:el.dataset.v}); lineupDraft = null; await reload('تم'); },
  async sub(el) { view.sub = el.dataset.v; await render(); },
  async filter() { view.q = $('#fq').value.trim(); view.pos = $('#fp').value; view.max = +$('#fm').value || 0; view.free = $('#ff').checked; await render(); },
  async join(el) { const f = await ask('باسورد البطولة', [{name:'password', label:'الباسورد', type:'password'}], 'اشترك'); if (!f) return; await api('join', {id:+el.dataset.id, password:f.password}); await reload('اشتركت في البطولة 🏆'); },
  async openComp(el) { view.comp = +el.dataset.id; await render(); },
  async back() { view.comp = null; await render(); },
  async say() { const i = $('#say'); await api('say', {txt:i.value}); i.value = ''; await render(); },
  async report(el) { await api('report', {id:+el.dataset.id}); toast('وصل البلاغ للرئيس'); },
  async block(el) { await api('block', {team:+el.dataset.id, on:!!el.dataset.v}); await render(); },
  async logoChange() { const f = await ask('شعار جديد', [{name:'logo', label:'الصورة', type:'file'}]); if (!f?.logo) return; await api('profile', {logo:await shrinkImage(f.logo)}); await loadLogos(true); await reload('اتغير الشعار'); },
  notif() { if (window.Notification) Notification.requestPermission().then(p => toast(p === 'granted' ? 'الإشعارات اتفعلت' : 'المتصفح رافض الإشعارات')); else toast('الجهاز مش بيدعم الإشعارات', true); },
  async sound() { store.set('mute', store.get('mute') ? null : '1'); await render(); },
  async logout() { if (!await ask('تسجيل خروج؟', [], 'خروج')) return; await api('logout'); setToken(null); lineupDraft = null; view = {}; marketCache = null; logosAt = 0; home(); }
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]'), a = e.target.closest('[data-act]');
  if (t) return run(async () => { tab = t.dataset.tab; view = {}; lineupDraft = null; selected = null; if (tab === 'home' || tab === 'matches') S = await api('state'); await render(); $('main').scrollTop = 0; });
  if (a && ACT[a.dataset.act] && !a.disabled) { a.disabled = true; run(() => ACT[a.dataset.act](a)).finally(() => a.disabled = false); }
});
document.addEventListener('change', e => {
  const s = e.target.dataset.set;
  if (s && lineupDraft) { lineupDraft[s] = ['captain','pen','corner'].includes(s) ? (+e.target.value || null) : e.target.value; run(render); }
  if (e.target.matches('[data-vs]')) { view.vs = e.target.value; run(render); }
});

/* سحب وإفلات / لمس لتبديل اللاعيبة */
let grab = null;
const keyOf = el => { const x = el?.closest?.('[data-slot],[data-pid]'); return x ? (x.dataset.slot !== undefined ? 's' + x.dataset.slot : 'p' + x.dataset.pid) : null; };
document.addEventListener('pointerdown', e => { grab = tab === 'lineup' ? keyOf(e.target) : null; });
document.addEventListener('pointerup', e => {
  if (!grab || !lineupDraft) return;
  const to = keyOf(document.elementFromPoint(e.clientX, e.clientY)), from = grab; grab = null;
  if (!to) return;
  let a = from, b = to;
  if (a === b) { if (!selected || selected === a) { selected = selected ? null : a; return run(render); } a = selected; }
  const L = lineupDraft.lineup;
  if (a[0] === 's' && b[0] === 's') [L[a.slice(1)], L[b.slice(1)]] = [L[b.slice(1)], L[a.slice(1)]];
  else if (a[0] === 's') L[a.slice(1)] = +b.slice(1);
  else if (b[0] === 's') L[b.slice(1)] = +a.slice(1);
  selected = null; run(render);
});

/* ============ الإشعارات ============ */
function notify() {
  const m = nextMatch(); if (!m) return;
  const left = Date.parse(m.kickoff) - now(), key = `${m.id}_${left > 0 ? 'soon' : 'now'}`;
  if (left > 15 * 60000 || store.get('noted') === key) return;
  store.set('noted', key);
  const text = left > 0 ? `⏰ ماتش ${m.hn} ضد ${m.an} كمان ${Math.ceil(left / 60000)} دقيقة` : `⚽ ماتش ${m.hn} ضد ${m.an} بدأ!`;
  toast(text);
  try { if (window.Notification?.permission === 'granted') new Notification('EGYPTIAN LEAGUE 1', {body:text, icon:'assets/app_logo.png'}); } catch {}
  if (left <= 0 && $('#match').hidden && $('#modal').hidden) openMatch(m.id);
}

/* ============ الصوت ============ */
let audio = null, crowdGain = null;
function startCrowd() {
  if (audio || store.get('mute')) return;
  try {
    audio = new AudioContext();
    const buf = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate), d = buf.getChannelData(0);
    let v = 0; for (let i = 0; i < d.length; i++) { v = (v + 0.04 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 3; }
    const src = audio.createBufferSource(); src.buffer = buf; src.loop = true;
    const filter = audio.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 600; filter.Q.value = .5;
    crowdGain = audio.createGain(); crowdGain.gain.value = .12;
    src.connect(filter).connect(crowdGain).connect(audio.destination); src.start();
  } catch {}
}
function cheer() { if (!audio) return; const t = audio.currentTime; crowdGain.gain.cancelScheduledValues(t); crowdGain.gain.setValueAtTime(.7, t); crowdGain.gain.exponentialRampToValueAtTime(.12, t + 5); }
function say(text) {
  if (store.get('mute') || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[\u{1F000}-\u{1FFFF}☀-➿⏱]/gu, '')); u.lang = 'ar-EG'; u.rate = 1.1; speechSynthesis.speak(u);
}

/* ============ المباراة 2D ============ */
let M = null;
const W = 600, H = 900, F = {x:30, y:60, w:540, h:810};
const MPS = 8 / 3;   // ثواني العرض لكل دقيقة لعب
const SHOTS = ['goal','save','miss'];
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const other = s => s === 'h' ? 'a' : 'h';
// u: من مرمى الفريق (0) لمرمى الخصم (1) — v: عرض الملعب
const at = (s, u, v) => s === 'h' ? {x:F.x + v * F.w, y:F.y + (1 - u) * F.h} : {x:F.x + (1 - v) * F.w, y:F.y + u * F.h};
const uv = (s, p) => s === 'h' ? {u:1 - (p.y - F.y) / F.h, v:(p.x - F.x) / F.w} : {u:(p.y - F.y) / F.h, v:1 - (p.x - F.x) / F.w};

async function openMatch(id) {
  closeMatch();
  M = {id, data:null, T:0, shown:0, watched:false, ended:false, P:new Map(), ball:{x:W / 2, y:H / 2, z:0}, owner:null, flight:null,
       poss:'h', hold:0, pause:0, script:{}, fx:[], last:performance.now(), rec:null};
  const el = $('#match'); el.hidden = false; el.classList.remove('ended');
  el.innerHTML = `<div class="top"><button data-m="close">✕ خروج</button><b id="mTitle"></b><button class="sm" data-m="rec" id="bRec">⏺️ تسجيل</button></div>
    <div class="stage"><canvas width="${W}" height="${H}"></canvas><div class="over" id="mOver" hidden></div></div><div class="side card" id="mSide"></div><div class="feed" id="mFeed"></div>`;
  el.onclick = e => { const b = e.target.closest('[data-m]'); if (b) run(() => matchAct(b)); };
  await poll(true);
  if (!M) return;
  if (!M.ended) startCrowd();
  M.timer = setInterval(() => { if (!document.hidden) run(() => poll()); }, 6000);
  M.raf = requestAnimationFrame(frame);
}
function closeMatch() {
  if (M) { clearInterval(M.timer); cancelAnimationFrame(M.raf); if (M.rec?.state === 'recording') M.rec.stop(); M = null; }
  audio?.close(); audio = null; window.speechSynthesis?.cancel();
  $('#match').hidden = true;
}
// توقيت عرض كل حدث (مرتب ومتباعد عشان الحركة تلحق)
function timeline(events) {
  let prev = -1;
  for (const e of events) {
    const gap = e.t === 'pen' ? 2.8 : SHOTS.includes(e.t) ? 1.8 : e.t === 'corner' ? 1.4 : .5;
    e.te = prev = Math.max(e.m * MPS, prev + gap);
  }
}
const elapsed = d => (now() - Date.parse(d.started_at)) / 1000 - LAG;
const endTime = d => (d.events.at(-1)?.te || 0) + 3;
async function poll(first) {
  if (!M) return;
  const cur = M;
  if (!first && cur.data?.status === 'done') return;
  if (!first && cur.data?.status === 'scheduled' && Date.parse(cur.data.kickoff) - now() > 10000) return;
  const have = cur.data?.events || [];
  const d = await api('match', {id:cur.id, from:have.length});
  if (M !== cur || (cur.data?.events.length || 0) !== have.length) return;
  d.events = have.concat(d.events); timeline(d.events);
  const was = cur.data?.status; cur.data = d;
  if (d.status === 'live') cur.watched = true;
  $('#mTitle').textContent = `${d.hn} × ${d.an}`;
  if (first) {
    cur.T = d.status === 'live' ? Math.max(0, elapsed(d)) : 0;
    cur.shown = d.events.filter(e => e.te <= cur.T).length;
    if (d.status === 'done') { showEnd(); return; }   // الماتش الخلصان مبيتعادش
  }
  if (was === 'live' && d.status === 'done') run(refresh);
  if (!cur.ended) { panel(); feed(); }
}
function showEnd() {
  M.ended = true; M.shown = M.data.events.length;
  if (M.rec?.state === 'recording') M.rec.stop();
  $('#match').classList.add('ended'); $('#bRec').hidden = true; $('#mOver').hidden = true;
  panel(); feed();
}
const visible = () => M.data.events.slice(0, M.shown);
function score() {
  if (M.ended) return [M.data.hs, M.data.as];
  return ['h','a'].map(s => visible().filter(e => e.t === 'goal' && e.s === s).length);
}
function feed() {
  $('#mFeed').innerHTML = visible().reverse().map(e => `<div class="${e.t === 'goal' ? 'goal' : ''}">${e.m}' ${e.s ? esc(e.s === 'h' ? M.data.hn : M.data.an) + ': ' : ''}${esc(e.txt)}</div>`).join('');
}
function panel() {
  const d = M.data, side = $('#mSide');
  if (side.contains(document.activeElement)) return;
  if (M.ended) {
    const s = d.stats, row = (l, a, b) => `<tr><td>${a}</td><th>${l}</th><td>${b}</td></tr>`;
    side.innerHTML = `<div class="final">${esc(d.hn)} <span dir="rtl">${d.hs} - ${d.as}</span> ${esc(d.an)}</div>${d.pen_h != null ? `<p class="mut" style="text-align:center">ترجيح ${d.pen_h}-${d.pen_a}</p>` : ''}` +
      (s ? `<h3>📊 الإحصائيات</h3><table>${row('الاستحواذ', s.poss + '%', 100 - s.poss + '%')}${row('تسديدات', s.h.shots, s.a.shots)}${row('على المرمى', s.h.on_t, s.a.on_t)}${row('ركنيات', s.h.corners, s.a.corners)}${row('أخطاء', s.h.fouls, s.a.fouls)}</table>
      <h3>⭐ رجل المباراة: ${esc(s.motm)}</h3><table>${Object.values(s.ratings).sort((a, b) => b.r - a.r).map(p => `<tr><td>${esc(p.n)}</td><td class="mut">${esc(p.s === 'h' ? d.hn : d.an)}</td><td><b>${p.r}</b></td></tr>`).join('')}</table>` : '');
  } else if (d.status === 'live' && d.my) {
    const opts = l => l.map(p => `<option value="${p.id}">${esc(p.name)} (${p.pos})</option>`).join('');
    const keep = [...side.querySelectorAll('select')].map(s => s.value);
    side.innerHTML = `<div class="row"><select id="sOut">${opts(d.my.on)}</select>⬅️<select id="sIn">${opts(d.my.bench)}</select><button class="neon sm" data-m="sub" ${d.my.subs >= 5 || !d.my.bench.length ? 'disabled' : ''}>🔁 تبديل (${d.my.subs}/5)</button></div>
      <div class="row" style="margin-top:6px"><select id="mForm">${Object.keys(SHAPES).map(f => `<option ${f === d.my.formation ? 'selected' : ''}>${f}</option>`).join('')}</select>
      <select id="mTac">${Object.entries(TACTICS).map(([k, v]) => `<option value="${k}" ${k === d.my.tactic ? 'selected' : ''}>${v}</option>`).join('')}</select><button class="sm" data-m="tactic">📋 تطبيق</button></div>`;
    side.querySelectorAll('select').forEach((s, i) => { if (keep[i] && [...s.options].some(o => o.value === keep[i])) s.value = keep[i]; });
  } else side.innerHTML = d.status === 'scheduled' ? `<p class="mut">${fmtTime(d.kickoff)}</p>` : '';
}
async function matchAct(b) {
  const a = b.dataset.m;
  if (a === 'close') { closeMatch(); return refresh(); }
  if (a === 'ready') { await api('ready', {id:M.id}); return poll(true); }
  if (a === 'sub') { await api('sub', {id:M.id, out:+$('#sOut').value, in:+$('#sIn').value}); document.activeElement.blur(); toast('تم التبديل'); return poll(); }
  if (a === 'tactic') { await api('match_tactic', {id:M.id, formation:$('#mForm').value, tactic:$('#mTac').value}); document.activeElement.blur(); toast('الخطة اتغيرت'); return poll(); }
  if (a === 'rec') record(b);
}
function record(btn) {
  if (M.rec?.state === 'recording') { M.rec.stop(); btn.textContent = '⏺️ تسجيل'; return; }
  const canvas = $('#match canvas');
  if (!window.MediaRecorder || !canvas.captureStream) return toast('التسجيل مش مدعوم هنا، استخدم مسجل شاشة الموبايل', true);
  const chunks = [], rec = new MediaRecorder(canvas.captureStream(30)), name = `match-${M.id}`;
  rec.ondataavailable = e => chunks.push(e.data);
  rec.onstop = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, {type:rec.mimeType})); a.download = name + (rec.mimeType.includes('mp4') ? '.mp4' : '.webm'); a.click(); };
  rec.start(); M.rec = rec; btn.textContent = '⏹️ حفظ'; toast('بدأ التسجيل');
}
function overlay() {
  const d = M.data, el = $('#mOver');
  let html = '';
  if (d.status === 'scheduled') {
    const left = (Date.parse(d.kickoff) - now()) / 1000;
    if (left > 0) { const h = Math.floor(left / 3600), m = Math.floor(left / 60) % 60, s = Math.floor(left % 60);
      html = `<div>الماتش يبدأ بعد</div><div class="count">${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}</div>`; }
    else { const c = Math.max(0, Math.ceil(30 + left)), mine = d.mine === 'h' ? d.ready_h : d.ready_a;
      html = `<div>هل أنت جاهز للدخول؟</div><div class="count">${c}</div>${d.mine ? (mine ? '<div>✅ جاهز، مستنيين المنافس…</div>' : '<button class="gold" data-m="ready">أنا جاهز</button>') : ''}`; }
  }
  if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
  el.hidden = !html;
}
function frame(ts) {
  if (!M) return;
  M.raf = requestAnimationFrame(frame);
  if (!M.data || M.ended) return;
  const dt = Math.min(.05, (ts - M.last) / 1000); M.last = ts;
  const d = M.data;
  overlay();
  if (d.status !== 'scheduled' && d.started_at) {
    const cap = d.status === 'done' ? endTime(d) : d.sim_min * MPS + 4;
    const target = Math.min(elapsed(d), cap);
    M.T = target - M.T > 4 ? target : Math.max(M.T, Math.min(target, M.T + dt * 1.15));
    while (M.shown < d.events.length && d.events[M.shown].te <= M.T) resolve(d.events[M.shown++]);
    if (d.status === 'done' && M.watched && M.T >= endTime(d) - .05) return showEnd();
  }
  syncPlayers();
  const playing = d.status !== 'scheduled' && M.T > 0;
  if (playing) direct(dt);
  movePlayers(dt, playing);
  moveBall(dt);
  draw(ts);
}

/* ---------- اللاعيبة ---------- */
function syncPlayers() {
  const d = M.data; if (!d.sides) return;
  const alive = new Set();
  for (const s of ['h','a']) {
    const side = d.sides[s], shape = SHAPES[side.formation] || SHAPES['4-3-3'];
    side.on.forEach((pid, i) => {
      if (!pid) return;
      const num = side.nums[pid], key = s + num;
      alive.add(key);
      let p = M.P.get(key);
      if (!p) { const start = M.P.size >= 20 ? {x:F.x - 10, y:H / 2} : at(s, shape[i][1] * .5, shape[i][2]); p = {key, s, num, ...start, vx:0, vy:0, dive:0, seed:Math.random() * 9}; M.P.set(key, p); }
      Object.assign(p, {role:shape[i][0], bu:shape[i][1], bv:shape[i][2], gk:i === 0});
    });
  }
  for (const k of [...M.P.keys()]) if (!alive.has(k)) { M.P.delete(k); if (M.owner?.key === k) M.owner = null; }
}
const team = s => [...M.P.values()].filter(p => p.s === s);
const find = (s, num) => M.P.get(s + num);
const keeper = s => team(s).find(p => p.gk);
const nearest = (list, pt) => list.reduce((b, p) => !b || dist(p, pt) < dist(b, pt) ? p : b, null);

function movePlayers(dt, playing) {
  const sc = M.script, ball = M.ball;
  const pressers = playing ? team(other(M.poss)).filter(p => !p.gk).sort((a, b) => dist(a, ball) - dist(b, ball)).slice(0, 2) : [];
  for (const p of M.P.values()) {
    const has = p.s === M.poss, b = uv(p.s, ball);
    let t, speed = 85;
    if (!playing || M.pause > 0 && sc.restart) t = at(p.s, p.gk ? .04 : p.bu * .58, p.bv);        // وقفة ضربة البداية
    else if (p.gk) {
      t = at(p.s, clamp(.035 + b.u * .07, .035, .1), clamp(.5 + (b.v - .5) * .35, .38, .62)); speed = 120;
    } else {
      let u = p.bu + (b.u - .45) * .62 + (has ? .09 : -.07);
      let v = p.bv + (b.v - .5) * (has ? .18 : .4);
      if (has) v += (p.bv - .5) * .18;                      // فتح الملعب في الهجوم
      u = clamp(u + Math.sin(M.T * .9 + p.seed) * .025, .08, has ? .91 : .8);
      v = clamp(v + Math.cos(M.T * .7 + p.seed * 2) * .025, .04, .96);
      t = at(p.s, u, v);
    }
    if (pressers.includes(p) && M.owner) { t = {x:M.owner.x + (p === pressers[0] ? 9 : -26), y:M.owner.y + (p.s === 'h' ? 14 : -14)}; speed = 100; }
    if (p === M.owner && !p.gk) {                           // المراوغة والتقدم بالكورة
      const me = uv(p.s, p); t = at(p.s, clamp(me.u + .09, .05, .88), clamp(me.v + Math.sin(M.T * 2 + p.seed) * .05, .06, .94)); speed = 62;
    }
    if (M.flight?.to === p) { t = M.flight.end; speed = 150; }
    if (sc.runner === p) { t = sc.spot; speed = 165; }
    if (sc.tackler === p) { t = {x:ball.x, y:ball.y}; speed = 170; }
    if (sc.cheer && p.s === sc.cheer.s && !p.gk) { t = {x:sc.cheer.x + Math.cos(p.seed) * 40, y:sc.cheer.y + Math.sin(p.seed) * 40}; speed = 130; }
    if (p.dive > 0) { t = p.diveTo; speed = 260; p.dive -= dt; }

    const dx = t.x - p.x, dy = t.y - p.y, len = Math.hypot(dx, dy) || 1, want = Math.min(speed, len * 3);
    const k = Math.min(1, dt * (p.dive > 0 ? 14 : 5));     // تسارع تدريجي
    p.vx += (dx / len * want - p.vx) * k; p.vy += (dy / len * want - p.vy) * k;
    p.x = clamp(p.x + p.vx * dt, 14, W - 14); p.y = clamp(p.y + p.vy * dt, 40, H - 14);
  }
  // اللاعيبة متركبش فوق بعض
  const all = [...M.P.values()];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
    if (l > 0 && l < 24) { const push = (24 - l) / 2 * Math.min(1, dt * 8); a.x -= dx / l * push; a.y -= dy / l * push; b.x += dx / l * push; b.y += dy / l * push; }
  }
}

/* ---------- الكورة ---------- */
function kick(end, opt = {}) {
  const from = {x:M.ball.x, y:M.ball.y}, len = dist(from, end);
  M.flight = {from, end, t:0, dur:opt.dur || clamp(len / (opt.speed || 330), .18, 1.3), to:opt.to || null, arc:opt.arc ?? (len > 230 ? 34 : 0), shot:!!opt.shot, after:opt.after};
  M.owner = null;
}
function pass(to, opt = {}) {
  const lead = {x:clamp(to.x + to.vx * .35, F.x + 8, F.x + F.w - 8), y:clamp(to.y + to.vy * .35, F.y + 8, F.y + F.h - 8)};
  kick(lead, {...opt, to});
}
function give(p) { M.owner = p; M.poss = p.s; M.flight = null; M.hold = rnd(.35, 1.1); }
function moveBall(dt) {
  const f = M.flight, b = M.ball;
  if (f) {
    f.t += dt;
    const k = Math.min(1, f.t / f.dur), e = f.shot ? k : 1 - (1 - k) * (1 - k * .6);
    b.x = f.from.x + (f.end.x - f.from.x) * e; b.y = f.from.y + (f.end.y - f.from.y) * e; b.z = Math.sin(Math.PI * k) * f.arc;
    if (k >= 1) { M.flight = null; b.z = 0; if (f.to && M.P.has(f.to.key)) give(f.to); f.after?.(); }
  } else if (M.owner) {
    const o = M.owner, sp = Math.hypot(o.vx, o.vy), dir = sp > 5 ? {x:o.vx / sp, y:o.vy / sp} : {x:0, y:o.s === 'h' ? -1 : 1};
    b.x += (o.x + dir.x * 12 - b.x) * Math.min(1, dt * 14); b.y += (o.y + dir.y * 12 - b.y) * Math.min(1, dt * 14); b.z = 0;
  }
}
// اختيار التمريرة: للأمام، مسافة مناسبة، وزميل مش مراقب
function choosePass(from, towardU) {
  const foes = team(other(from.s)), me = uv(from.s, from);
  let best = null, top = -1e9;
  for (const m of team(from.s)) {
    if (m === from || m.gk && me.u > .3) continue;
    const q = uv(from.s, m), len = dist(from, m), open = Math.min(...foes.map(f => dist(f, m)), 120);
    const s = (q.u - me.u) * 150 + open * .9 - Math.abs(len - 160) * .35 + (towardU ? -Math.abs(q.u - towardU) * 90 : 0) + rnd(0, 75);
    if (s > top) { top = s; best = m; }
  }
  return best;
}

/* ---------- مخرج المباراة: بيبني الهجمة لحد الحدث الجاي ---------- */
function direct(dt) {
  const ev = M.data.events, i = M.shown;
  if (M.pause > 0) {
    // لو فيه تسديدة قربت، مفيش وقت للوقفة
    if (ev.slice(i, i + 3).some(e => SHOTS.includes(e.t) && e.te - M.T < 1.5)) { M.pause = 0; M.script = M.script.pen ? {pen:true} : {}; }
    else { M.pause -= dt; if (M.pause <= 0) { const r = M.script.restart; M.script = {}; r?.(); } return; }
  }
  let next = null;
  for (let k = i; k < ev.length && ev[k].te - M.T < 6; k++) if ([...SHOTS, 'corner', 'foul', 'pen'].includes(ev[k].t)) { next = ev[k]; break; }
  const left = next ? next.te - M.T : 99, sc = M.script;
  if (next?.t === 'pen') return penalty(next, left);
  if (next && sc.pen && SHOTS.includes(next.t)) return penalty(next, left);

  if (next?.t === 'corner' && left < 2.2) {
    const taker = find(next.s, next.num) || nearest(team(next.s), M.ball);
    if (taker && sc.ev !== next) {
      const right = taker.x > W / 2, spot = {x:right ? F.x + F.w - 6 : F.x + 6, y:next.s === 'h' ? F.y + 6 : F.y + F.h - 6};
      M.script = {ev:next, runner:taker, spot, corner:true}; M.poss = next.s;
      if (!M.flight) kick(spot, {speed:420, arc:12});
    }
    return;
  }
  if (next?.t === 'foul' && left < 1.3) {
    const tackler = find(next.s, next.num);
    if (tackler) {
      if (M.poss === next.s || !M.owner && !M.flight) { const v = nearest(team(other(next.s)).filter(p => !p.gk), tackler); if (v) give(v); }
      M.script = {ev:next, tackler};
      return;
    }
  }
  const soon = ev.slice(i, i + 3).find(e => SHOTS.includes(e.t) && e.te - M.T < .9);
  if (soon && !sc.pen) return attack(soon, soon.te - M.T, dt);
  if (next && SHOTS.includes(next.t) && left < 3.6) return attack(next, left, dt);

  // لعب عادي
  if (M.flight) return;
  if (!M.owner) { const p = nearest([...M.P.values()], M.ball); if (p) { if (dist(p, M.ball) < 18) give(p); else M.script = {runner:p, spot:{...M.ball}}; } return; }
  if (sc.runner) M.script = {};
  M.hold -= dt;
  const foe = nearest(team(other(M.owner.s)), M.owner);
  if (foe && dist(foe, M.owner) < 15 && Math.random() < dt * 1.2) return give(foe);     // قطع الكورة
  if (M.hold > 0) return;
  const to = choosePass(M.owner);
  if (!to) return;
  const mid = {x:(M.owner.x + to.x) / 2, y:(M.owner.y + to.y) / 2}, cut = nearest(team(other(M.owner.s)).filter(p => !p.gk), mid);
  if (cut && dist(cut, mid) < 26 && Math.random() < .45) pass(cut, {speed:300});          // تمريرة مقطوعة
  else pass(to, {speed:dist(M.owner, to) > 230 ? 380 : 300});
}
function attack(e, left, dt) {
  const s = e.s, shooter = find(s, e.num);
  if (!shooter) return;
  const helper = e.anum != null && find(s, e.anum);
  if (M.script.ev !== e) {
    const side = shooter.bv < .4 ? .34 : shooter.bv > .6 ? .66 : rnd(.38, .62);
    M.script = {ev:e, runner:shooter, spot:at(s, rnd(.8, .88), side)};
  }
  if (M.script.shot) return;
  M.poss = s;
  if (left <= .65) {                                                            // التسديدة
    if (dist(M.ball, shooter) > 40) { M.ball.x = shooter.x; M.ball.y = shooter.y + (s === 'h' ? -10 : 10); }
    const gk = keeper(other(s)), goalY = s === 'h' ? F.y : F.y + F.h, dir = s === 'h' ? -1 : 1, sideX = Math.random() < .5 ? -1 : 1;
    let end = {x:W / 2 + sideX * rnd(20, 46), y:goalY + dir * 20}, arc = rnd(0, 14);
    if (e.t === 'save') end = {x:W / 2 + sideX * rnd(12, 48), y:goalY - dir * rnd(14, 24)};
    if (e.t === 'miss') { const bar = e.txt.includes('العارضة'); end = bar ? {x:W / 2 + rnd(-30, 30), y:goalY} : {x:W / 2 + sideX * rnd(75, 150), y:goalY + dir * 28}; arc = bar ? 30 : rnd(8, 30); }
    if (gk) { gk.dive = Math.max(.2, left) + .25; gk.diveTo = e.t === 'save' ? end : {x:W / 2 + (e.t === 'goal' ? -sideX : sideX) * 36, y:goalY - dir * 16}; }
    M.script.shot = true; kick(end, {dur:Math.max(.22, left), arc, shot:true});
    return;
  }
  if (M.flight) return;
  if (!M.owner || M.owner.s !== s) {                                            // الفريق المهاجم يستخلص
    const p = nearest(team(s).filter(x => !x.gk && x !== shooter), M.ball) || shooter;
    if (M.script.corner) M.script.corner = false;
    return pass(p, {speed:520});
  }
  M.hold -= dt;
  if (M.owner === shooter) return;
  if (helper && M.owner !== helper && left > 1.7) { if (M.hold <= 0) pass(helper, {speed:420}); return; }
  if (left < 1.6) return pass(shooter, {dur:clamp(left - .75, .25, .8), arc:dist(M.owner, shooter) > 200 ? 30 : 0});
  if (M.hold <= 0) { const to = choosePass(M.owner, .65); if (to && to !== shooter) pass(to, {speed:380}); }
}
function penalty(e, left) {
  const s = e.s, shooter = find(s, e.num); if (!shooter) return;
  const spot = at(s, .89, .5);
  if (M.script.ev !== e) { M.script = {ev:e, pen:true, runner:shooter, spot:{x:spot.x, y:spot.y + (s === 'h' ? 22 : -22)}}; M.owner = null; M.flight = null; M.poss = s; }
  if (!M.script.shot) { M.ball.x = spot.x; M.ball.y = spot.y; M.ball.z = 0; }
  const gk = keeper(other(s)), goalY = s === 'h' ? F.y : F.y + F.h, dir = s === 'h' ? -1 : 1;
  if (left < .45 && !M.script.shot) {
    const scored = e.t === 'goal' || e.txt.startsWith('✅'), side = Math.random() < .5 ? -1 : 1;
    const end = {x:W / 2 + side * 40, y:goalY + dir * (scored ? 18 : -18)};
    if (gk) { gk.dive = .7; gk.diveTo = {x:W / 2 + (scored ? -side : side) * 40, y:goalY - dir * 14}; }
    M.script.shot = true; kick(end, {dur:Math.max(.2, left), arc:8, shot:true});
  }
}
function banner(text, color = '#fff') { M.fx.push({text, color, t:1.8, start:performance.now()}); }
function kickoff(s) {
  M.owner = null; M.flight = null; M.ball = {x:W / 2, y:H / 2, z:0}; M.poss = s; M.pause = 1.2;
  M.script = {restart:() => { const list = team(s).filter(p => !p.gk).sort((a, b) => dist(a, M.ball) - dist(b, M.ball)); if (list[0]) give(list[0]); }};
}
// لما الحدث يحصل فعلا
function resolve(e) {
  feed();
  if (['goal','red','info','injury','save'].includes(e.t)) say(e.txt);
  if (e.t === 'info') { if (e.m === 0 || e.m === 45) kickoff(e.m === 45 ? 'a' : 'h'); return; }
  syncPlayers();
  const s = e.s, p = find(s, e.num), goalEnd = s === 'h' ? F.y : F.y + F.h;
  const wasPen = M.script.pen;
  if (e.t === 'goal') {
    cheer(); banner('⚽ جووووول!', '#f5c542');
    M.flight = null; M.owner = null; M.ball = {x:clamp(M.ball.x, W / 2 - 46, W / 2 + 46), y:goalEnd + (s === 'h' ? -18 : 18), z:0};
    M.pause = 1.9; M.script = {cheer:{s, x:p ? p.x : W / 2, y:goalEnd + (s === 'h' ? 90 : -90)}, restart:() => kickoff(other(s))};
  } else if (e.t === 'save') {
    const gk = keeper(other(s)); banner('🧤 تصدي!');
    if (gk) { M.flight = null; M.ball.x = gk.x; M.ball.y = gk.y; give(gk); M.hold = 1.1; }
    M.script = {};
  } else if (e.t === 'miss') {
    banner(e.txt.includes('العارضة') ? 'العارضة!' : 'خارج المرمى');
    const gk = keeper(other(s)); M.pause = .9; M.owner = null; M.flight = null;
    M.script = {restart:() => { if (gk && M.P.has(gk.key)) { M.ball = {x:W / 2, y:s === 'h' ? F.y + 40 : F.y + F.h - 40, z:0}; give(gk); M.hold = .9; } }};
  } else if (e.t === 'corner') {
    const target = team(e.s).filter(x => !x.gk && x.num !== e.num);
    const nx = M.data.events[M.shown], to = nx && SHOTS.includes(nx.t) && find(nx.s, nx.num) || target[Math.floor(Math.random() * target.length)];
    if (to) { const spot = at(s, .9, rnd(.4, .6)); kick(spot, {dur:.7, arc:55, to}); }
    M.script = nx && to && find(nx.s, nx.num) === to ? {ev:nx, runner:to, spot:at(s, .9, .5)} : {};
  } else if (e.t === 'foul') {
    banner(e.txt.includes('جزاء') ? '🚨 ضربة جزاء!' : 'صافرة: خطأ');
    const victim = M.owner; M.pause = .9; M.flight = null;
    const pen = e.txt.includes('جزاء');
    M.script = pen ? {pen:true, restart:() => { M.script = {pen:true}; M.pause = 0; }} : {restart:() => { if (victim && M.P.has(victim.key)) { give(victim); M.hold = .5; } }};
    if (pen) M.pause = .3;
  } else if (e.t === 'yellow' || e.t === 'red') banner((e.t === 'red' ? '🟥 ' : '🟨 ') + (e.name || ''));
  else if (e.t === 'pen') { const scored = e.txt.startsWith('✅'); if (scored) cheer(); banner(scored ? '✅ هدف' : '❌ ضاعت'); M.pause = .8; M.script = {}; }
  else if (e.t === 'sub') banner('🔁 ' + (e.name || ''));
  else if (e.t === 'injury') { banner('🚑 إصابة'); M.pause = 1; M.script = {}; }
  if (wasPen && SHOTS.includes(e.t)) M.script.pen = false;
}

/* ---------- الرسم ---------- */
function draw(ts) {
  const c = $('#match canvas').getContext('2d'), d = M.data;
  c.fillStyle = '#030716'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#0b5f35' : '#0e6d3e'; c.fillRect(8, 40 + i * (H - 48) / 12, W - 16, (H - 48) / 12 + 1); }
  c.strokeStyle = '#ffffffb0'; c.lineWidth = 2;
  c.strokeRect(F.x, F.y, F.w, F.h);
  c.beginPath(); c.moveTo(F.x, F.y + F.h / 2); c.lineTo(F.x + F.w, F.y + F.h / 2); c.stroke();
  const mid = F.y + F.h / 2;
  c.beginPath(); c.arc(W / 2, mid, 66, 0, 7); c.stroke();
  for (const [y, dir] of [[F.y, 1], [F.y + F.h, -1]]) {
    c.strokeRect(W / 2 - 150, Math.min(y, y + dir * 125), 300, 125);
    c.strokeRect(W / 2 - 66, Math.min(y, y + dir * 48), 132, 48);
    c.beginPath(); c.arc(W / 2, y + dir * 88, 3, 0, 7); c.stroke();
    c.fillStyle = '#ffffff2a'; c.fillRect(W / 2 - 52, Math.min(y, y - dir * 22), 104, 22); c.strokeRect(W / 2 - 52, Math.min(y, y - dir * 22), 104, 22);
  }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const p of M.P.values()) {
    const sp = Math.hypot(p.vx, p.vy), bob = Math.sin(ts / 70 + p.seed) * Math.min(1.6, sp / 60);
    c.fillStyle = '#0006'; c.beginPath(); c.ellipse(p.x + 2, p.y + 12, 13, 6, 0, 0, 7); c.fill();
    c.beginPath();
    if (p.gk && p.dive > 0) c.ellipse(p.x, p.y, 22, 11, 0, 0, 7); else c.arc(p.x, p.y + bob, 14, 0, 7);
    c.fillStyle = p.gk ? (p.s === 'h' ? '#10b981' : '#ec4899') : p.s === 'h' ? '#1450d8' : '#f5c542'; c.fill();
    c.lineWidth = p === M.owner ? 3 : 1.5; c.strokeStyle = p === M.owner ? '#22f5d4' : '#fff'; c.stroke();
    c.fillStyle = p.s === 'a' && !p.gk ? '#111' : '#fff'; c.font = 'bold 14px Cairo, sans-serif'; c.fillText(p.num, p.x, p.y + bob + 1);
  }
  const b = M.ball;
  c.fillStyle = '#0007'; c.beginPath(); c.ellipse(b.x + b.z * .3, b.y + 5, 6, 3, 0, 0, 7); c.fill();
  c.beginPath(); c.arc(b.x, b.y - b.z, 6.5 + b.z / 16, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#000'; c.stroke();
  c.beginPath(); c.arc(b.x + Math.cos(b.x / 9) * 2, b.y - b.z + Math.sin(b.y / 9) * 2, 2, 0, 7); c.fillStyle = '#000'; c.fill();
  // لوحة النتيجة
  const [hs, as] = score(), min = Math.min(Math.floor(M.T / MPS), d.sim_min || 0);
  c.fillStyle = '#050b24'; c.fillRect(0, 0, W, 38);
  c.font = 'bold 18px Cairo, sans-serif'; c.fillStyle = '#6ea8ff'; c.fillText(d.hn, 110, 20, 180); c.fillStyle = '#f5c542'; c.fillText(d.an, W - 110, 20, 180);
  c.fillStyle = '#fff'; c.font = '900 22px Cairo, sans-serif'; c.direction = 'ltr'; c.fillText(`${hs} - ${as}`, W / 2 - 24, 20);
  c.fillStyle = '#22f5d4'; c.font = 'bold 15px Cairo, sans-serif'; c.fillText(min + "'", W / 2 + 42, 20);
  M.fx = M.fx.filter(f => ts - f.start < f.t * 1000);
  const f = M.fx.at(-1);
  if (f) { c.font = '900 42px Cairo, sans-serif'; c.lineWidth = 6; c.strokeStyle = '#000b'; c.strokeText(f.text, W / 2, H / 2 - 110, W - 40); c.fillStyle = f.color; c.fillText(f.text, W / 2, H / 2 - 110, W - 40); }
}

/* تحديث دوري */
setInterval(() => {
  if (!token || !S || !$('#match').hidden || !$('#modal').hidden || document.hidden) return;
  const typing = document.activeElement?.matches?.('input,select');
  run(async () => { if (typing || tab === 'lineup') { S = await api('state'); notify(); } else await refresh(); });
}, 45000);
run(async () => home());
