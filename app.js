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
const LAG = 7;   // المباراة بتتعرض متأخرة 7 ثواني عشان نطلب من السيرفر مرات أقل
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
  lineup() {
    const t = S.team;
    lineupDraft ||= {formation:t.formation, tactic:t.tactic, lineup:Array.from({length:11}, (_, i) => t.lineup[i] || 0), captain:t.captain, pen:t.pen_taker, corner:t.corner_taker};
    const d = lineupDraft, P = new Map(S.squad.map(p => [p.id, p]));
    d.lineup = d.lineup.map(id => P.has(id) ? id : 0);
    const chips = SHAPES[d.formation].map(([pos, x, y], i) => { const p = P.get(d.lineup[i]);
      return `<div class="chip ${p && (p.injured || p.suspended || p.pos !== pos) ? 'off' : ''} ${selected === 's' + i ? 'sel' : ''}" data-slot="${i}" style="left:${x * 92 + 3}%;top:${y * 86 + 6}%">
        <b>${p ? p.rating : '+'}</b><span>${p ? esc(p.name) : pos}</span><span class="mut">${pos}${p ? ` ⚡${p.energy}` : ''}</span></div>`; }).join('');
    const bench = S.squad.filter(p => !d.lineup.includes(p.id)).map(p => `<div data-pid="${p.id}" class="${selected === 'p' + p.id ? 'sel' : ''}">
      <span><span class="ovr">${p.rating}</span> ${esc(p.name)}</span><span class="mut">${p.pos} ⚡${p.energy}${p.injured ? ' 🚑' : ''}${p.suspended ? ' 🟥' : ''}</span></div>`).join('');
    const who = (k, label) => `<label class="mut">${label} <select data-set="${k}"><option value="">—</option>${S.squad.map(p => `<option value="${p.id}" ${d[k] === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>`;
    return `<div class="row" style="margin-bottom:8px"><select data-set="formation">${Object.keys(SHAPES).map(f => `<option ${f === d.formation ? 'selected' : ''}>${f}</option>`).join('')}</select>
      <select data-set="tactic">${Object.entries(TACTICS).map(([k, v]) => `<option value="${k}" ${k === d.tactic ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <button data-act="auto">✨ أفضل تشكيلة</button><button class="gold" data-act="saveTactics">💾 حفظ</button></div>
      <div class="row">${who('captain','©️ الكابتن')}${who('pen','🎯 الجزاء')}${who('corner','🚩 الركنيات')}</div>
      <p class="mut">اسحب لاعب فوق التاني، أو دوس على الاتنين، عشان تبدلهم.</p>
      <div class="lineup" style="height:max(300px,calc(100% - 100px))"><div class="pitch">${chips}</div><div class="bench"><h3>الاحتياطي</h3>${bench || '<p class="mut">مفيش</p>'}</div></div>`;
  },
  squad() {
    return `<h2>لاعيبتك (${S.squad.length}/25)</h2><p class="mut">التمرينة بـ 2,500$: بتزود الطاقة 25 ومعاها ميزة التدريب لمدة 15 ماتش.</p><div class="card scroll"><table>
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
  if (t) return run(async () => { tab = t.dataset.tab; view = {}; lineupDraft = null; selected = null; await render(); $('main').scrollTop = 0; });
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
const W = 900, H = 520;
async function openMatch(id) {
  closeMatch();
  M = {id, data:null, replay:null, shown:0, dots:{}, ball:{x:W/2, y:H/2}, holder:null, nextPass:0, shot:null, rec:null, last:performance.now()};
  const el = $('#match'); el.hidden = false;
  el.innerHTML = `<div class="top"><button data-m="close">✕ خروج</button><b id="mTitle"></b><div class="row">
    <button class="sm" data-m="replay" id="bReplay" hidden>⏮️ إعادة الماتش</button><button class="sm" data-m="speed" id="bSpeed" hidden>x1</button><button class="sm" data-m="rec">⏺️ تسجيل</button></div></div>
    <div class="stage"><canvas width="${W}" height="${H}"></canvas><div class="over" id="mOver" hidden></div></div><div class="side card" id="mSide"></div><div class="feed" id="mFeed"></div>`;
  el.onclick = e => { const b = e.target.closest('[data-m]'); if (b) run(() => matchAct(b)); };
  startCrowd();
  await poll(true);
  if (M) { M.timer = setInterval(() => { if (!document.hidden) run(() => poll()); }, 6000); M.raf = requestAnimationFrame(frame); }
}
function closeMatch() {
  if (M) { clearInterval(M.timer); cancelAnimationFrame(M.raf); if (M.rec?.state === 'recording') M.rec.stop(); M = null; }
  audio?.close(); audio = null; window.speechSynthesis?.cancel();
  $('#match').hidden = true;
}
async function poll(first) {
  if (!M) return;
  const cur = M;
  if (!first && cur.data?.status === 'done') return;
  if (cur.data?.status === 'scheduled' && !first && Date.parse(cur.data.kickoff) - now() > 10000) return;   // لسه بدري، مفيش داعي نسأل
  const have = cur.data?.events || [];
  const d = await api('match', {id:cur.id, from:have.length});
  if (M !== cur || (cur.data?.events.length || 0) !== have.length) return;
  d.events = have.concat(d.events);
  const was = cur.data?.status; cur.data = d;
  $('#mTitle').textContent = `${d.hn} × ${d.an} — ${d.comp}`;
  $('#bReplay').hidden = d.status !== 'done' || !d.sides;
  if (first) cur.shown = d.events.filter(e => e.m <= minute()).length;   // متنطقش القديم
  if (d.status === 'live') cur.watched = true;
  if (was === 'live' && d.status === 'done') { run(refresh); }
  panel(); feed();
}
function minute() {
  const d = M.data;
  if (M.replay) return M.replay.min;
  if (d.status === 'scheduled') return 0;
  const t = Math.max(0, ((now() - Date.parse(d.started_at)) / 1000 - LAG) * 90 / 240);
  if (d.status === 'done') return M.watched && t < d.sim_min ? t : 999;   // كمل عرض آخر دقايق
  return Math.min(d.sim_min, t);
}
function score() {
  const d = M.data, min = minute(), seen = d.events.filter(e => e.m <= min);
  if (d.status === 'done' && !M.replay && min === 999) return [d.hs, d.as];
  return ['h','a'].map(s => seen.filter(e => e.t === 'goal' && e.s === s).length);
}
function feed() {
  const min = minute(), list = M.data.events.filter(e => e.m <= min);
  $('#mFeed').innerHTML = list.slice().reverse().map(e => `<div class="${e.t === 'goal' ? 'goal' : ''}">${e.m}' ${e.s ? (e.s === 'h' ? esc(M.data.hn) : esc(M.data.an)) + ': ' : ''}${esc(e.txt)}
    ${e.t === 'goal' && M.data.status === 'done' ? `<button class="sm" data-m="goal" data-v="${e.m}">🎬 إعادة</button>` : ''}</div>`).join('');
}
function panel() {
  const d = M.data, side = $('#mSide');
  if (side.contains(document.activeElement)) return;
  if (d.status === 'live' && d.my) {
    const opts = l => l.map(p => `<option value="${p.id}">${esc(p.name)} (${p.pos})</option>`).join('');
    const keep = [...side.querySelectorAll('select')].map(s => s.value);
    side.innerHTML = `<h3>🔁 التبديلات (${d.my.subs}/5)</h3><label class="mut">خارج</label><select id="sOut">${opts(d.my.on)}</select><label class="mut">داخل</label><select id="sIn">${opts(d.my.bench)}</select>
      <button class="neon" data-m="sub" ${d.my.subs >= 5 || !d.my.bench.length ? 'disabled' : ''}>تبديل</button><h3>📋 التكتيك</h3>
      <select id="mForm">${Object.keys(SHAPES).map(f => `<option ${f === d.my.formation ? 'selected' : ''}>${f}</option>`).join('')}</select>
      <select id="mTac">${Object.entries(TACTICS).map(([k, v]) => `<option value="${k}" ${k === d.my.tactic ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <button data-m="tactic">تطبيق</button>`;
    side.querySelectorAll('select').forEach((s, i) => { if (keep[i] && [...s.options].some(o => o.value === keep[i])) s.value = keep[i]; });
  } else if (d.status === 'done' && d.stats && !M.replay && minute() === 999) {
    const s = d.stats, row = (l, a, b) => `<tr><td>${a}</td><th>${l}</th><td>${b}</td></tr>`;
    side.innerHTML = `<h3>📊 الإحصائيات</h3><table>${row('الاستحواذ', s.poss + '%', 100 - s.poss + '%')}${row('تسديدات', s.h.shots, s.a.shots)}${row('على المرمى', s.h.on_t, s.a.on_t)}${row('ركنيات', s.h.corners, s.a.corners)}${row('أخطاء', s.h.fouls, s.a.fouls)}</table>
      <h3>⭐ رجل المباراة</h3><b>${esc(s.motm)}</b><h3>تقييم اللاعيبة</h3><table>${Object.values(s.ratings).sort((a, b) => b.r - a.r).map(p => `<tr><td>${esc(p.n)}</td><td class="mut">${esc(p.s === 'h' ? d.hn : d.an)}</td><td><b>${p.r}</b></td></tr>`).join('')}</table>`;
  } else side.innerHTML = `<p class="mut">${fmtTime(d.kickoff)}</p>`;
}
async function matchAct(b) {
  const a = b.dataset.m;
  if (a === 'close') { closeMatch(); return refresh(); }
  if (a === 'ready') { await api('ready', {id:M.id}); return poll(true); }
  if (a === 'sub') { await api('sub', {id:M.id, out:+$('#sOut').value, in:+$('#sIn').value}); document.activeElement.blur(); toast('تم التبديل'); return poll(); }
  if (a === 'tactic') { await api('match_tactic', {id:M.id, formation:$('#mForm').value, tactic:$('#mTac').value}); document.activeElement.blur(); toast('الخطة اتغيرت'); return poll(); }
  if (a === 'replay') { M.replay = {min:0, end:999, speed:1}; M.shown = 0; $('#bSpeed').hidden = false; $('#bSpeed').textContent = 'x1'; panel(); return; }
  if (a === 'speed' && M.replay) { M.replay.speed = M.replay.speed >= 4 ? 1 : M.replay.speed * 2; b.textContent = 'x' + M.replay.speed; }
  if (a === 'goal') { const g = +b.dataset.v; M.replay = {min:Math.max(0, g - 3), end:g + 2, speed:.6}; M.shown = M.data.events.filter(e => e.m <= M.replay.min).length; }
  if (a === 'rec') record(b);
}
function record(btn) {
  if (M.rec?.state === 'recording') { M.rec.stop(); btn.textContent = '⏺️ تسجيل'; return; }
  const canvas = $('#match canvas');
  if (!window.MediaRecorder || !canvas.captureStream) return toast('التسجيل مش مدعوم هنا، استخدم مسجل شاشة الموبايل', true);
  const chunks = [], rec = new MediaRecorder(canvas.captureStream(30)), name = `match-${M.id}`;
  rec.ondataavailable = e => chunks.push(e.data);
  rec.onstop = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, {type:rec.mimeType})); a.download = name + (rec.mimeType.includes('mp4') ? '.mp4' : '.webm'); a.click(); };
  rec.start(); M.rec = rec; btn.textContent = '⏹️ إيقاف وحفظ'; toast('بدأ التسجيل');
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
  if (!M.data) return;
  const dt = Math.min(.1, (ts - M.last) / 1000); M.last = ts;
  if (M.replay) {
    M.replay.min += dt * 90 / 240 * M.replay.speed;
    const last = Math.max(...M.data.events.map(e => e.m)) + 2;
    if (M.replay.min >= Math.min(M.replay.end, last)) { M.replay = null; M.shown = M.data.events.length; $('#bSpeed').hidden = true; panel(); feed(); }
  }
  overlay();
  if (M.watched && M.data.status === 'done' && !M.replay && minute() === 999) { M.watched = false; panel(); feed(); }
  const d = M.data, min = minute(), visible = d.events.filter(e => e.m <= min);
  if (visible.length !== M.shown) {
    const fresh = visible.slice(M.shown); M.shown = visible.length; feed();
    if (fresh.length && fresh.length < 6) {
      const e = fresh.find(x => x.t === 'goal') || fresh[fresh.length - 1];
      if (['goal','save','miss','pen'].includes(e.t)) M.shot = {e, t:0};
      if (e.t === 'goal') cheer();
      if (['goal','red','info','injury','save'].includes(e.t)) say(e.txt);
    }
  }
  draw(dt, ts, min);
}
function draw(dt, ts, min) {
  const c = $('#match canvas').getContext('2d'), d = M.data, playing = d.status === 'live' || !!M.replay;
  for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#0b5f35' : '#0d6b3c'; c.fillRect(i * W / 10, 0, W / 10, H); }
  c.strokeStyle = '#ffffffaa'; c.lineWidth = 2;
  c.strokeRect(20, 20, W - 40, H - 40); c.beginPath(); c.moveTo(W / 2, 20); c.lineTo(W / 2, H - 20); c.stroke();
  c.beginPath(); c.arc(W / 2, H / 2, 60, 0, 7); c.stroke();
  for (const x of [20, W - 130]) { c.strokeRect(x, H / 2 - 110, 110, 220); }
  c.fillStyle = '#fff5'; c.fillRect(6, H / 2 - 40, 14, 80); c.fillRect(W - 20, H / 2 - 40, 14, 80);

  const players = [];
  if (d.sides) for (const s of ['h','a']) {
    const side = d.sides[s], shape = SHAPES[side.formation] || SHAPES['4-3-3'];
    side.on.forEach((pid, i) => {
      if (!pid) return;
      const num = side.nums[pid], key = s + num;
      let [, x, y] = shape[i];
      let px = 20 + x * (W - 40), py = 20 + y * (H - 40);
      if (s === 'a') { px = W - px; py = H - py; }
      if (playing && i > 0) {
        px += (M.ball.x - W / 2) * .38 + Math.sin(ts / 900 + num * 1.7 + (s === 'a')) * 22;
        py += (M.ball.y - H / 2) * .22 + Math.cos(ts / 1100 + num * 2.3) * 18;
      }
      const dot = M.dots[key] ||= {x:px, y:py}, k = Math.min(1, dt * 2.5);
      dot.x += (Math.max(30, Math.min(W - 30, px)) - dot.x) * k; dot.y += (Math.max(30, Math.min(H - 30, py)) - dot.y) * k;
      players.push({s, num, key, ...dot});
    });
  }
  // حركة الكورة
  if (M.shot) {
    const {e} = M.shot; M.shot.t += dt;
    const from = players.find(p => p.s === e.s && p.num === e.num) || {x:W / 2, y:H / 2};
    const goal = {x:e.s === 'h' ? W - 14 : 14, y:H / 2 + (e.t === 'miss' ? 90 : e.t === 'save' ? 28 : -14)};
    const k = Math.max(0, Math.min(1, (M.shot.t - .5) / .6));
    const tx = from.x + (goal.x - from.x) * k, ty = from.y + (goal.y - from.y) * k;
    M.ball.x += (tx - M.ball.x) * Math.min(1, dt * 14); M.ball.y += (ty - M.ball.y) * Math.min(1, dt * 14);
    if (M.shot.t > 2.4) { M.shot = null; M.nextPass = 0; }
  } else if (playing && players.length) {
    if (ts > M.nextPass) {
      const next = d.events.find(e => e.s && e.m > min - 1);
      const side = Math.random() < .65 && next ? next.s : Math.random() < .5 ? 'h' : 'a';
      const mates = players.filter(p => p.s === side);
      M.holder = mates[Math.floor(Math.random() * mates.length)]?.key; M.nextPass = ts + 500 + Math.random() * 700;
    }
    const h = players.find(p => p.key === M.holder);
    if (h) { M.ball.x += (h.x + 10 - M.ball.x) * Math.min(1, dt * 6); M.ball.y += (h.y + 8 - M.ball.y) * Math.min(1, dt * 6); }
  }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 15px Cairo, sans-serif';
  for (const p of players) {
    c.beginPath(); c.arc(p.x, p.y, 15, 0, 7); c.fillStyle = p.s === 'h' ? '#1450d8' : '#f5c542'; c.fill(); c.stroke();
    c.fillStyle = p.s === 'h' ? '#fff' : '#111'; c.fillText(p.num, p.x, p.y + 1);
  }
  c.beginPath(); c.arc(M.ball.x, M.ball.y, 7, 0, 7); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#000'; c.stroke();
  // لوحة النتيجة (جوه الفيديو المسجل)
  const [hs, as] = score(), clock = min === 999 ? 'انتهت' : Math.floor(min) + "'";
  c.fillStyle = '#030716dd'; c.fillRect(W / 2 - 230, 4, 460, 40);
  c.fillStyle = '#fff'; c.fillText(d.hn, W / 2 - 150, 24, 150); c.fillText(d.an, W / 2 + 150, 24, 150);
  c.fillStyle = '#f5c542'; c.font = 'bold 22px Cairo, sans-serif'; c.direction = 'ltr'; c.fillText(`${hs} - ${as}`, W / 2, 24);
  c.font = 'bold 13px Cairo, sans-serif'; c.fillStyle = '#22f5d4'; c.fillText(M.replay ? '🎬 إعادة ' + clock : clock, W / 2 + 58, 24);
  if (M.shot?.e.t === 'goal' && M.shot.t > 1) { c.font = '900 70px Cairo, sans-serif'; c.fillStyle = '#f5c542'; c.fillText('جووووول!', W / 2, H / 2); }
}

/* تحديث دوري */
setInterval(() => {
  if (!token || !S || !$('#match').hidden || !$('#modal').hidden || document.hidden) return;
  const typing = document.activeElement?.matches?.('input,select');
  run(async () => { if (typing || tab === 'lineup') { S = await api('state'); notify(); } else await refresh(); });
}, 45000);
run(async () => home());
