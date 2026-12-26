let sb = null, hls = null;
const S = { set: {}, titles: [], tg: [], genres: [], cats: [], countries: [], secs: [], ads: [], notifs: [], favs: [], hist: [], user: null, lang: 'fa', tab: 'home', sType: 'all', sGenre: null, curTitle: null, curEp: null, curEps: [], curEpIdx: -1, cues: [], lastSave: 0, activeSrcs: [], activeSubs: [], curUrl: '' };
const $ = (id) => document.getElementById(id);
const norm = (s) => (s || '').toLowerCase().replace(/[ي]/g, 'ی').replace(/[ك]/g, 'ک').replace(/[\u200c]/g, ' ').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
const voterKey = () => { if (S.user) return S.user.id; let k = localStorage.getItem('blad_voter'); if (!k) { k = 'g_' + Math.random().toString(36).slice(2); localStorage.setItem('blad_voter', k); } return k; };

function getClient() {
  if (!window.supabase) return null;
  if (!sb) sb = window.supabase.createClient('https://kspqjyhvammehxvuyova.supabase.co', 'sb_publishable_4QwLCY7x-_xyFmEX71RT4Q_ZGlNND7x');
  return sb;
}

async function boot() {
  try {
    $('pane-home').innerHTML = '<div class="text-center py-16 text-xs text-gray-400">در حال آماده‌سازی هوشمند...</div>';
    const c = getClient();
    if (!c) { $('pane-home').innerHTML = '<div class="text-center py-16 text-xs text-red-400">اتصال اینترنت یا سرور برقرار نشد.</div>'; return; }
    const [sR, tR, tgR, gR, caR, coR, secR, adR, nfR] = await Promise.all([
      c.from('app_settings').select('*').eq('id', 1).maybeSingle(),
      c.from('titles').select('*').eq('is_published', true).order('created_at', { ascending: false }),
      c.from('title_genres').select('*'), c.from('genres').select('*'),
      c.from('categories').select('*').order('sort_order'), c.from('countries').select('*').order('name_fa'),
      c.from('home_sections').select('*').eq('is_active', true).order('sort_order'),
      c.from('ads').select('*').eq('is_active', true),
      c.from('notifications').select('*').order('created_at', { ascending: false }).limit(10)
    ]);
    if (tR.error) { $('pane-home').innerHTML = `<div class="text-center py-16 text-xs text-red-400">خطا: ${tR.error.message}</div>`; return; }
    S.set = sR.data || { app_name: 'BLOODMOVIE', primary_color: '#E50914', background_color: '#07070B', default_language: 'fa', glass_mode: true };
    S.lang = localStorage.getItem('blad_lang') || S.set.default_language || 'fa';
    S.titles = tR.data || []; S.tg = tgR.data || []; S.genres = gR.data || [];
    S.cats = caR.data || []; S.countries = coR.data || [];
    S.secs = secR.data || []; S.ads = adR.data || []; S.notifs = nfR.data || [];
    try { const { data: auth } = await c.auth.getUser(); S.user = auth?.user || null; if (S.user) await loadUserData(); } catch (e) {}
    applyTheme(); populateFilters(); renderAll();
  } catch (err) { $('pane-home').innerHTML = `<div class="text-center py-16 text-xs text-red-400">خطا: ${err.message}</div>`; }
}

async function loadUserData() {
  const [f, h] = await Promise.all([
    sb.from('favorites').select('*, titles(*)').eq('user_id', S.user.id),
    sb.from('watch_history').select('*, titles(*)').eq('user_id', S.user.id).order('updated_at', { ascending: false })
  ]);
  S.favs = f.data || []; S.hist = h.data || [];
}

function applyTheme() {
  const p = S.set.primary_color || '#E50914', bg = S.set.background_color || '#07070B';
  document.documentElement.dir = S.lang === 'fa' ? 'rtl' : 'ltr';
  document.documentElement.style.setProperty('--p', p);
  document.body.style.background = bg;
  $('glassOrbs').classList.toggle('hidden', S.set.glass_mode === false);
  if (S.set.maintenance_mode) { $('maintBox').classList.remove('hidden'); $('maintMsg').innerText = S.set.maintenance_message || 'در حال به‌روزرسانی...'; $('mainApp').classList.add('hidden'); return; }
  $('maintBox').classList.add('hidden'); $('mainApp').classList.remove('hidden');
  $('brandName').innerText = S.set.app_name || 'BLOODMOVIE';
  $('brandTag').innerText = S.lang === 'fa' ? (S.set.tagline_fa || '') : (S.set.tagline_en || '');
  if (S.set.logo_url) { $('brandLogo').src = S.set.logo_url; $('brandLogo').classList.remove('hidden'); }
}

function populateFilters() {
  $('fCountry').innerHTML = `<option value="">${S.lang === 'fa' ? 'همه کشورها' : 'All Countries'}</option>` + S.countries.map(c => `<option value="${c.id}">${S.lang === 'fa' ? c.name_fa : c.name_en}</option>`).join('');
  $('fCat').innerHTML = `<option value="">${S.lang === 'fa' ? 'همه دسته‌ها' : 'All Categories'}</option>` + S.cats.map(c => `<option value="${c.id}">${S.lang === 'fa' ? c.name_fa : c.name_en}</option>`).join('');
}

function switchTab(t) {
  S.tab = t;
  document.querySelectorAll('.p-pane').forEach(x => x.classList.add('hidden'));
  $('pane-' + t).classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(b => {
    const active = b.dataset.tab === t; b.style.color = active ? 'var(--p)' : '#8E8EA4';
    b.classList.toggle('bg-white/15', active);
  });
  if (t === 'list') renderListTab(); if (t === 'profile') renderProfile();
}

const glassCls = () => S.set.glass_mode !== false ? 'bg-white/[0.06] backdrop-blur-xl ring-1 ring-white/15 shadow-xl' : 'bg-[#14141C] ring-1 ring-white/10';
const tName = (x) => S.lang === 'fa' ? x.title_fa : (x.title_en || x.title_fa);
const cardHtml = (x, rank = null) => `
  <div onclick="openTitle('${x.id}')" class="shrink-0 w-32 cursor-pointer active:scale-95 transition">
    <div class="relative w-32 h-48 rounded-2xl overflow-hidden ${glassCls()}">
      <img src="${x.poster_url || x.banner_url || ''}" class="w-full h-full object-cover" />
      <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent"></div>
      <span class="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[10px] font-bold text-amber-400">★ ${x.imdb_rating || '8.0'}</span>
      ${rank ? `<span class="absolute -bottom-2 right-1 text-5xl font-black text-white/95 drop-shadow">${rank}</span>` : ''}
    </div>
    <div class="mt-2 text-xs font-bold truncate">${tName(x)}</div>
    <div class="text-[10px] text-gray-400">${x.release_year || ''} • ${x.type === 'movie' ? (S.lang === 'fa' ? 'فیلم' : 'Movie') : (S.lang === 'fa' ? 'سریال' : 'Series')}</div>
  </div>`;

function donateCardHtml() {
  if (S.set.donate_enabled === false) return '';
  const url = (S.set.donate_url || '').trim();
  const action = url ? `window.open('${url}','_blank')` : `alert('لینک دونیت هنوز در پنل مدیریت ثبت نشده است.')`;
  return `
    <div class="rounded-3xl p-5 ${glassCls()} bg-gradient-to-br from-rose-600/20 via-white/[0.04] to-amber-500/10 space-y-2.5">
      <div class="flex items-center justify-between"><h3 class="font-black text-sm text-rose-300">❤️ ${S.set.donate_title_fa || 'حمایت از مدیران'}</h3><span class="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300">حمایت مالی</span></div>
      <p class="text-xs text-gray-300 leading-5">${S.set.donate_text_fa || 'با حمایت خود به نگهداری سرورها کمک کنید.'}</p>
      <button onclick="${action}" style="background:var(--p)" class="w-full py-2.5 rounded-xl text-xs font-extrabold shadow-lg active:scale-95 transition">${S.set.donate_button_fa || 'حمایت و دونیت ❤️'}</button>
    </div>`;
}

function getSmartPicks() {
  const gScore = {};
  const localH = JSON.parse(localStorage.getItem('blad_guest_hist') || '[]');
  const seedIds = [...S.favs.map(f => f.title_id), ...S.hist.map(h => h.title_id), ...localH.map(h => h.id)];
  seedIds.forEach(tid => S.tg.filter(g => g.title_id === tid).forEach(g => { gScore[g.genre_id] = (gScore[g.genre_id] || 0) + 1; }));
  if (!Object.keys(gScore).length) return [];
  return S.titles.filter(t => !seedIds.includes(t.id)).map(t => ({
    t, sc: S.tg.filter(g => g.title_id === t.id).reduce((a, g) => a + (gScore[g.genre_id] || 0), 0)
  })).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 10).map(x => x.t);
}

function renderAll() { renderHome(); renderSearch(); renderListTab(); renderProfile(); switchTab(S.tab); }

function renderHome() {
  if (!S.titles.length) { $('pane-home').innerHTML = `<div class="text-center py-20 text-gray-400 text-sm">هنوز فیلم منتشرشده‌ای وجود ندارد.</div>` + donateCardHtml(); return; }
  const hero = S.titles.filter(x => x.is_featured), slider = hero.length ? hero : S.titles.slice(0, 5);
  const banner = S.set.ads_enabled ? S.ads.find(a => a.placement === 'home_banner') : null;
  const localH = JSON.parse(localStorage.getItem('blad_guest_hist') || '[]');
  const histItems = S.hist.length ? S.hist.map(h => h.titles).filter(Boolean) : localH.map(lh => S.titles.find(t => t.id === lh.id)).filter(Boolean);
  const smart = getSmartPicks();

  let html = `<div class="flex gap-3 overflow-x-auto snap-x no-scrollbar -mx-4 px-4">${slider.map(x => `
    <div onclick="openTitle('${x.id}')" class="shrink-0 w-[90vw] max-w-md h-[360px] rounded-3xl overflow-hidden relative snap-center cursor-pointer ${glassCls()}">
      <img src="${x.banner_url || x.poster_url || ''}" class="w-full h-full object-cover" />
      <div class="absolute inset-0 bg-gradient-to-t from-[#07070B] via-[#07070B]/40 to-transparent"></div>
      <div class="absolute inset-x-0 bottom-0 p-5 space-y-2">
        <div class="flex items-center gap-2 text-[11px] font-bold"><span class="px-2 py-0.5 rounded-full bg-amber-400 text-black">IMDb ${x.imdb_rating || '8.0'}</span><span class="px-2 py-0.5 rounded-full bg-white/15 backdrop-blur-md">${x.release_year || ''}</span></div>
        <h2 class="text-2xl font-black">${tName(x)}</h2>
        <div class="flex gap-2 pt-1"><span style="background:var(--p)" class="flex-1 py-2.5 rounded-xl text-center text-xs font-extrabold">▶ تماشای آنلاین</span><span class="px-4 py-2.5 rounded-xl bg-white/15 backdrop-blur-md text-xs font-bold">+ جزئیات</span></div>
      </div>
    </div>`).join('')}</div>`;

  if (histItems.length) html += `<div><h3 class="font-extrabold text-sm mb-3">▶ ادامه تماشا</h3><div class="flex gap-3 overflow-x-auto no-scrollbar">${histItems.slice(0, 10).map(x => cardHtml(x)).join('')}</div></div>`;
  if (smart.length) html += `<div><h3 class="font-extrabold text-sm mb-3 text-amber-300">✨ پیشنهاد هوشمند برای شما</h3><div class="flex gap-3 overflow-x-auto no-scrollbar">${smart.map(x => cardHtml(x)).join('')}</div></div>`;
  if (banner) html += `<a href="${banner.target_url || '#'}" target="_blank" class="block rounded-2xl overflow-hidden h-24 ${glassCls()}"><img src="${banner.media_url}" class="w-full h-full object-cover" /></a>`;

  S.secs.filter(s => s.section_type !== 'hero_slider').forEach(sec => {
    const isTrend = sec.section_type === 'trending';
    const items = isTrend ? [...S.titles].sort((a, b) => (b.views_count || 0) - (a.views_count || 0)) : S.titles;
    html += `<div><h3 class="font-extrabold text-sm mb-3">${S.lang === 'fa' ? sec.title_fa : sec.title_en}</h3><div class="flex gap-3 overflow-x-auto no-scrollbar">${items.slice(0, 10).map((x, i) => cardHtml(x, isTrend ? i + 1 : null)).join('')}</div></div>`;
  });
  html += donateCardHtml();
  $('pane-home').innerHTML = html;
}

function resetFilters() {
  $('searchInput').value = ''; $('fCountry').value = ''; $('fCat').value = '';
  $('fYear').value = ''; $('fMinImdb').value = ''; $('fSort').value = 'new';
  S.sType = 'all'; S.sGenre = null; renderSearch();
}

function renderSearch() {
  const q = norm($('searchInput')?.value || '').trim();
  const fCo = Number($('fCountry')?.value || 0), fCa = Number($('fCat')?.value || 0);
  const fYr = Number($('fYear')?.value || 0), fImdb = Number($('fMinImdb')?.value || 0), fSort = $('fSort')?.value || 'new';

  let list = S.titles.filter(x => {
    if (S.sType !== 'all' && x.type !== S.sType) return false;
    if (S.sGenre && !S.tg.some(g => g.title_id === x.id && g.genre_id === S.sGenre)) return false;
    if (fCo && x.country_id !== fCo) return false;
    if (fCa && x.category_id !== fCa) return false;
    if (fYr && Number(x.release_year) !== fYr) return false;
    if (fImdb && Number(x.imdb_rating || 0) < fImdb) return false;
    if (q && !norm(x.title_fa).includes(q) && !norm(x.title_en).includes(q) && !norm(x.description_fa).includes(q)) return false;
    return true;
  });

  if (fSort === 'imdb') list.sort((a, b) => (b.imdb_rating || 0) - (a.imdb_rating || 0));
  else if (fSort === 'views') list.sort((a, b) => (b.views_count || 0) - (a.views_count || 0));
  else if (fSort === 'year') list.sort((a, b) => (b.release_year || 0) - (a.release_year || 0));

  $('genreChips').innerHTML = S.genres.map(g => `<button onclick="S.sGenre=S.sGenre===${g.id}?null:${g.id};renderSearch()" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold ${S.sGenre === g.id ? 'text-white' : 'bg-white/5 text-gray-300 ring-1 ring-white/10'}" style="${S.sGenre === g.id ? 'background:var(--p)' : ''}">${S.lang === 'fa' ? g.name_fa : g.name_en}</button>`).join('');
  $('searchResults').innerHTML = list.length ? list.map(x => `<div onclick="openTitle('${x.id}')" class="cursor-pointer"><div class="relative aspect-[2/3] rounded-2xl overflow-hidden ${glassCls()}"><img src="${x.poster_url || x.banner_url || ''}" class="w-full h-full object-cover" /><span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[10px] text-amber-400">★ ${x.imdb_rating || 0}</span></div><div class="mt-1.5 text-xs font-bold truncate">${tName(x)}</div></div>`).join('') : '<div class="col-span-3 text-center py-10 text-xs text-gray-400">نتیجه‌ای با این فیلترها پیدا نشد.</div>';
}

function renderListTab() { $('favListBox').innerHTML = S.favs.length ? S.favs.map(f => f.titles ? `<div onclick="openTitle('${f.title_id}')" class="flex gap-3 p-2.5 rounded-2xl items-center cursor-pointer ${glassCls()}"><img src="${f.titles.poster_url || ''}" class="w-16 h-24 object-cover rounded-xl" /><div><div class="font-bold text-sm">${tName(f.titles)}</div><div class="text-xs text-amber-400 mt-1">★ ${f.titles.imdb_rating || 0}</div></div></div>` : '').join('') : `<p class="text-xs text-gray-400 text-center py-12">لیست خالی است.</p>`; }

function renderProfile() {
  $('profileAuthBox').innerHTML = S.user
    ? `<div class="p-4 rounded-2xl flex justify-between items-center ${glassCls()}"><span class="text-sm font-bold">${S.user.email}</span><button onclick="sb.auth.signOut().then(()=>{S.user=null;S.favs=[];S.hist=[];renderAll()})" class="text-xs bg-red-600/25 text-red-300 px-3 py-2 rounded-xl font-bold">خروج</button></div>`
    : `<div class="p-4 rounded-2xl space-y-3 ${glassCls()}"><input id="uEmail" type="email" placeholder="Email" class="w-full rounded-xl bg-black/50 p-3 text-sm" dir="ltr" /><input id="uPass" type="password" placeholder="Password" class="w-full rounded-xl bg-black/50 p-3 text-sm" dir="ltr" /><div class="flex gap-2"><button onclick="uAuth(false)" style="background:var(--p)" class="flex-1 py-2.5 rounded-xl text-xs font-bold">ورود</button><button onclick="uAuth(true)" class="flex-1 py-2.5 rounded-xl text-xs bg-white/10 font-bold">ثبت‌نام</button></div></div>`;
  $('profileDonateBox').innerHTML = donateCardHtml();
  $('notifsBox').innerHTML = S.notifs.map(n => `<div class="p-3 rounded-2xl ${glassCls()}"><div class="text-xs font-bold text-amber-400">${n.title_fa}</div><div class="text-xs text-gray-300 mt-1">${n.body_fa}</div></div>`).join('');
}

async function uAuth(isUp) { const res = isUp ? await sb.auth.signUp({ email: $('uEmail').value.trim(), password: $('uPass').value }) : await sb.auth.signInWithPassword({ email: $('uEmail').value.trim(), password: $('uPass').value }); if (res.error) return alert(res.error.message); S.user = res.data.user; if (S.user) await loadUserData(); renderAll(); }
function toggleLang() { S.lang = S.lang === 'fa' ? 'en' : 'fa'; localStorage.setItem('blad_lang', S.lang); applyTheme(); populateFilters(); renderAll(); }

function renderSimilar(id, gIds) {
  const sims = S.titles.filter(x => x.id !== id).map(x => {
    const xG = S.tg.filter(g => g.title_id === x.id).map(g => g.genre_id);
    let sc = xG.filter(g => gIds.includes(g)).length * 3 + (x.type === S.curTitle.type ? 1 : 0) + (x.country_id && x.country_id === S.curTitle.country_id ? 1 : 0);
    return { x, sc };
  }).sort((a, b) => b.sc - a.sc).slice(0, 8).map(s => s.x);
  $('dSimilar').innerHTML = sims.length ? `<h3 class="font-extrabold text-sm pt-2">🎯 عناوین مشابه</h3><div class="flex gap-3 overflow-x-auto no-scrollbar pb-2">${sims.map(x => cardHtml(x)).join('')}</div>` : '';
}

async function loadComments(tid) {
  const { data } = await sb.from('comments').select('*').eq('title_id', tid).order('created_at', { ascending: false });
  $('dComments').innerHTML = (data || []).map(cm => `
    <div class="p-3 rounded-2xl ${glassCls()} space-y-1.5">
      <div class="flex justify-between items-center text-[11px]"><b class="text-amber-300">${cm.author_name}</b><span class="text-gray-400">${new Date(cm.created_at).toLocaleDateString('fa-IR')}</span></div>
      <p class="text-xs text-gray-200 leading-5">${cm.body}</p>
      <div class="flex gap-3 pt-1 text-xs">
        <button onclick="voteComment('${cm.id}', 1)" class="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300">👍 <span id="lk-${cm.id}">${cm.likes_count || 0}</span></button>
        <button onclick="voteComment('${cm.id}', -1)" class="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300">👎 <span id="dl-${cm.id}">${cm.dislikes_count || 0}</span></button>
      </div>
    </div>`).join('') || '<div class="text-xs text-gray-400">هنوز نظری ثبت نشده؛ اولین نفر باشید!</div>';
}

async function postComment() {
  const body = $('cBody').value.trim(); if (!body) return alert('متن نظر را بنویسید');
  const author = $('cAuthor').value.trim() || (S.user?.email?.split('@')[0]) || 'کاربر';
  const { error } = await sb.from('comments').insert({ title_id: S.curTitle.id, user_id: S.user?.id || null, author_name: author, body });
  if (error) return alert(error.message);
  $('cBody').value = ''; loadComments(S.curTitle.id);
}

async function voteComment(cid, val) {
  const { data } = await sb.rpc('vote_comment', { p_comment_id: cid, p_voter_key: voterKey(), p_vote: val });
  if (data?.[0]) { $('lk-' + cid).innerText = data[0].likes_count; $('dl-' + cid).innerText = data[0].dislikes_count; }
}

async function openTitle(id) {
  S.curTitle = S.titles.find(x => x.id === id); if (!S.curTitle) return;
  $('dBg').src = S.curTitle.banner_url || S.curTitle.poster_url || ''; $('dPoster').src = S.curTitle.poster_url || S.curTitle.banner_url || '';
  $('dName').innerText = tName(S.curTitle);
  const co = S.countries.find(c => c.id === S.curTitle.country_id);
  $('dMeta').innerText = `★ ${S.curTitle.imdb_rating || 0} • ${S.curTitle.release_year || ''}${co ? ' • ' + co.name_fa : ''}`;
  $('dDesc').innerText = S.curTitle.description_fa || '';
  const gIds = S.tg.filter(x => x.title_id === id).map(x => x.genre_id);
  $('dGenres').innerHTML = S.genres.filter(g => gIds.includes(g.id)).map(g => `<span class="px-2.5 py-1 rounded-full bg-white/10 text-[11px]">${g.name_fa}</span>`).join('');
  $('dFavBtn').innerText = S.favs.some(f => f.title_id === id) ? '❤️' : '🤍';
  $('dTrailerBtn').classList.toggle('hidden', !S.curTitle.trailer_url);
  if (S.curTitle.trailer_url) $('dTrailerBtn').onclick = () => startPlayer(null, [{ quality: 'Trailer', video_url: S.curTitle.trailer_url }], []);
  $('dSeasons').innerHTML = ''; $('dEpisodes').innerHTML = ''; $('dPlayBtn').classList.add('hidden'); $('dMxBtn').classList.add('hidden');
  renderSimilar(id, gIds); loadComments(id);
  $('detailModal').scrollTop = 0; $('detailModal').classList.remove('hidden');

  if (S.curTitle.type === 'movie') {
    const [{ data: vs }, { data: sub }] = await Promise.all([sb.from('video_sources').select('*').eq('title_id', id), sb.from('subtitles').select('*').eq('title_id', id)]);
    S.activeSrcs = vs || []; S.activeSubs = sub || [];
    if (S.activeSrcs.length) {
      $('dPlayBtn').classList.remove('hidden'); $('dPlayBtn').onclick = () => startPlayer(null, S.activeSrcs, S.activeSubs);
      $('dMxBtn').classList.remove('hidde
