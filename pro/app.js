let sb = null, hls = null;
const S = { set: {}, titles: [], tg: [], genres: [], countries: [], secs: [], ads: [], notifs: [], favs: [], hist: [], user: null, lang: 'fa', tab: 'home', sType: 'all', sGenre: null, curTitle: null, curEp: null, cues: [], lastSave: 0, activeSrcs: [], activeSubs: [] };
const $ = (id) => document.getElementById(id);

function getClient() {
  if (!window.supabase) return null;
  if (!sb) sb = window.supabase.createClient('https://kspqjyhvammehxvuyova.supabase.co', 'sb_publishable_4QwLCY7x-_xyFmEX71RT4Q_ZGlNND7x');
  return sb;
}

async function boot() {
  try {
    $('pane-home').innerHTML = '<div class="text-center py-16 text-xs text-gray-400">در حال دریافت فیلم‌ها...</div>';
    const c = getClient();
    if (!c) { $('pane-home').innerHTML = '<div class="text-center py-16 text-xs text-red-400">فایل اتصال لود نشد؛ اینترنت را چک کن.</div>'; return; }
    const [sR, tR, tgR, gR, coR, secR, adR, nfR] = await Promise.all([
      c.from('app_settings').select('*').eq('id', 1).maybeSingle(),
      c.from('titles').select('*').eq('is_published', true).order('created_at', { ascending: false }),
      c.from('title_genres').select('*'),
      c.from('genres').select('*'),
      c.from('countries').select('*'),
      c.from('home_sections').select('*').eq('is_active', true).order('sort_order'),
      c.from('ads').select('*').eq('is_active', true),
      c.from('notifications').select('*').order('created_at', { ascending: false }).limit(10)
    ]);
    if (tR.error) { $('pane-home').innerHTML = `<div class="text-center py-16 text-xs text-red-400">خطای دیتابیس: ${tR.error.message}</div>`; return; }
    S.set = sR.data || { app_name: 'BLOODMOVIE', primary_color: '#E50914', background_color: '#07070B', default_language: 'fa' };
    S.lang = localStorage.getItem('blad_lang') || S.set.default_language || 'fa';
    S.titles = tR.data || []; S.tg = tgR.data || []; S.genres = gR.data || []; S.countries = coR.data || [];
    S.secs = secR.data || []; S.ads = adR.data || []; S.notifs = nfR.data || [];
    try { const { data: auth } = await c.auth.getUser(); S.user = auth?.user || null; if (S.user) await loadUserData(); } catch (e) {}
    applyTheme(); renderAll();
  } catch (err) {
    $('pane-home').innerHTML = `<div class="text-center py-16 text-xs text-red-400">خطا: ${err.message}</div>`;
  }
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
  if (S.set.maintenance_mode) { $('maintBox').classList.remove('hidden'); $('maintMsg').innerText = S.set.maintenance_message || 'در حال به‌روزرسانی...'; $('mainApp').classList.add('hidden'); return; }
  $('maintBox').classList.add('hidden'); $('mainApp').classList.remove('hidden');
  $('brandName').innerText = S.set.app_name || 'BLOODMOVIE';
  $('brandTag').innerText = S.lang === 'fa' ? (S.set.tagline_fa || '') : (S.set.tagline_en || '');
  if (S.set.logo_url) { $('brandLogo').src = S.set.logo_url; $('brandLogo').classList.remove('hidden'); }
}

function switchTab(t) {
  S.tab = t;
  document.querySelectorAll('.p-pane').forEach(x => x.classList.add('hidden'));
  $('pane-' + t).classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(b => {
    const active = b.dataset.tab === t; b.style.color = active ? 'var(--p)' : '#7C7C92'; b.classList.toggle('bg-white/10', active);
  });
  if (t === 'list') renderListTab(); if (t === 'profile') renderProfile();
}

const tName = (x) => S.lang === 'fa' ? x.title_fa : (x.title_en || x.title_fa);
const cardHtml = (x, rank = null) => `<div onclick="openTitle('${x.id}')" class="shrink-0 w-32 cursor-pointer active:scale-95 transition"><div class="relative w-32 h-48 rounded-2xl overflow-hidden bg-white/5 ring-1 ring-white/10"><img src="${x.poster_url || x.banner_url || ''}" class="w-full h-full object-cover" /><div class="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"></div><span class="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/70 text-[10px] font-bold text-amber-400">★ ${x.imdb_rating || '8.0'}</span>${rank ? `<span class="absolute -bottom-2 right-1 text-5xl font-black text-white/90">${rank}</span>` : ''}</div><div class="mt-2 text-xs font-bold truncate">${tName(x)}</div><div class="text-[10px] text-gray-400">${x.release_year || ''}</div></div>`;

function renderAll() { renderHome(); renderSearch(); renderListTab(); renderProfile(); switchTab(S.tab); }

function renderHome() {
  if (!S.titles.length) { $('pane-home').innerHTML = `<div class="text-center py-20 text-gray-400 text-sm">هنوز فیلم منتشرشده‌ای وجود ندارد.</div>`; return; }
  const hero = S.titles.filter(x => x.is_featured);
  const slider = hero.length ? hero : S.titles.slice(0, 5);
  const banner = S.set.ads_enabled ? S.ads.find(a => a.placement === 'home_banner') : null;
  let html = `<div class="flex gap-3 overflow-x-auto snap-x no-scrollbar -mx-4 px-4">${slider.map(x => `<div onclick="openTitle('${x.id}')" class="shrink-0 w-[90vw] max-w-md h-[360px] rounded-3xl overflow-hidden relative snap-center cursor-pointer ring-1 ring-white/15 bg-white/5"><img src="${x.banner_url || x.poster_url || ''}" class="w-full h-full object-cover" /><div class="absolute inset-0 bg-gradient-to-t from-[#07070B] via-[#07070B]/40 to-transparent"></div><div class="absolute inset-x-0 bottom-0 p-5 space-y-2"><div class="flex items-center gap-2 text-[11px] font-bold"><span class="px-2 py-0.5 rounded-full bg-amber-400 text-black">IMDb ${x.imdb_rating || '8.0'}</span><span class="px-2 py-0.5 rounded-full bg-white/15">${x.release_year || ''}</span></div><h2 class="text-2xl font-black">${tName(x)}</h2><div class="flex gap-2 pt-1"><span style="background:var(--p)" class="flex-1 py-2.5 rounded-xl text-center text-xs font-extrabold">▶ تماشای آنلاین</span><span class="px-4 py-2.5 rounded-xl bg-white/15 text-xs font-bold">+ جزئیات</span></div></div></div>`).join('')}</div>`;
  if (S.hist.length) html += `<div><h3 class="font-extrabold text-sm mb-3">ادامه تماشا</h3><div class="flex gap-3 overflow-x-auto no-scrollbar">${S.hist.map(h => h.titles ? cardHtml(h.titles) : '').join('')}</div></div>`;
  if (banner) html += `<a href="${banner.target_url || '#'}" target="_blank" class="block rounded-2xl overflow-hidden h-24 ring-1 ring-white/10"><img src="${banner.media_url}" class="w-full h-full object-cover" /></a>`;
  S.secs.filter(s => s.section_type !== 'hero_slider').forEach(sec => {
    const isTrend = sec.section_type === 'trending';
    const items = isTrend ? [...S.titles].sort((a, b) => (b.views_count || 0) - (a.views_count || 0)) : S.titles;
    html += `<div><h3 class="font-extrabold text-sm mb-3">${S.lang === 'fa' ? sec.title_fa : sec.title_en}</h3><div class="flex gap-3 overflow-x-auto no-scrollbar">${items.slice(0, 10).map((x, i) => cardHtml(x, isTrend ? i + 1 : null)).join('')}</div></div>`;
  });
  $('pane-home').innerHTML = html;
}

function renderSearch() {
  const q = ($('searchInput')?.value || '').trim().toLowerCase();
  const list = S.titles.filter(x => {
    if (S.sType !== 'all' && x.type !== S.sType) return false;
    if (S.sGenre && !S.tg.some(g => g.title_id === x.id && g.genre_id === S.sGenre)) return false;
    if (q && !(x.title_fa || '').toLowerCase().includes(q) && !(x.title_en || '').toLowerCase().includes(q)) return false;
    return true;
  });
  $('genreChips').innerHTML = S.genres.map(g => `<button onclick="S.sGenre=S.sGenre===${g.id}?null:${g.id};renderSearch()" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold ${S.sGenre === g.id ? 'text-white' : 'bg-white/5 text-gray-300'}" style="${S.sGenre === g.id ? 'background:var(--p)' : ''}">${S.lang === 'fa' ? g.name_fa : g.name_en}</button>`).join('');
  $('searchResults').innerHTML = list.map(x => `<div onclick="openTitle('${x.id}')" class="cursor-pointer"><div class="relative aspect-[2/3] rounded-2xl overflow-hidden bg-white/5"><img src="${x.poster_url || x.banner_url || ''}" class="w-full h-full object-cover" /></div><div class="mt-1.5 text-xs font-bold truncate">${tName(x)}</div></div>`).join('');
}

function renderListTab() { $('favListBox').innerHTML = S.favs.length ? S.favs.map(f => f.titles ? `<div onclick="openTitle('${f.title_id}')" class="flex gap-3 bg-white/5 p-2.5 rounded-2xl items-center cursor-pointer"><img src="${f.titles.poster_url || ''}" class="w-16 h-24 object-cover rounded-xl" /><div><div class="font-bold text-sm">${tName(f.titles)}</div></div></div>` : '').join('') : `<p class="text-xs text-gray-400 text-center py-12">لیست خالی است.</p>`; }
function renderProfile() {
  $('profileAuthBox').innerHTML = S.user
    ? `<div class="bg-white/5 p-4 rounded-2xl flex justify-between items-center"><span class="text-sm font-bold">${S.user.email}</span><button onclick="sb.auth.signOut().then(()=>{S.user=null;S.favs=[];S.hist=[];renderAll()})" class="text-xs bg-red-600/20 text-red-400 px-3 py-2 rounded-xl font-bold">خروج</button></div>`
    : `<div class="bg-white/5 p-4 rounded-2xl space-y-3"><input id="uEmail" type="email" placeholder="Email" class="w-full rounded-xl bg-black/50 p-3 text-sm" dir="ltr" /><input id="uPass" type="password" placeholder="Password" class="w-full rounded-xl bg-black/50 p-3 text-sm" dir="ltr" /><div class="flex gap-2"><button onclick="uAuth(false)" style="background:var(--p)" class="flex-1 py-2.5 rounded-xl text-xs font-bold">ورود</button><button onclick="uAuth(true)" class="flex-1 py-2.5 rounded-xl text-xs bg-white/10 font-bold">ثبت‌نام</button></div></div>`;
  $('notifsBox').innerHTML = S.notifs.map(n => `<div class="bg-white/5 p-3 rounded-2xl"><div class="text-xs font-bold text-amber-400">${n.title_fa}</div><div class="text-xs text-gray-300 mt-1">${n.body_fa}</div></div>`).join('');
}
async function uAuth(isUp) { const res = isUp ? await sb.auth.signUp({ email: $('uEmail').value.trim(), password: $('uPass').value }) : await sb.auth.signInWithPassword({ email: $('uEmail').value.trim(), password: $('uPass').value }); if (res.error) return alert(res.error.message); S.user = res.data.user; if (S.user) await loadUserData(); renderAll(); }
function toggleLang() { S.lang = S.lang === 'fa' ? 'en' : 'fa'; localStorage.setItem('blad_lang', S.lang); applyTheme(); renderAll(); }

async function openTitle(id) {
  S.curTitle = S.titles.find(x => x.id === id); if (!S.curTitle) return;
  $('dBg').src = S.curTitle.banner_url || S.curTitle.poster_url || ''; $('dPoster').src = S.curTitle.poster_url || S.curTitle.banner_url || '';
  $('dName').innerText = tName(S.curTitle); $('dMeta').innerText = `★ ${S.curTitle.imdb_rating || 0} • ${S.curTitle.release_year || ''}`;
  $('dDesc').innerText = S.curTitle.description_fa || '';
  const gIds = S.tg.filter(x => x.title_id === id).map(x => x.genre_id);
  $('dGenres').innerHTML = S.genres.filter(g => gIds.includes(g.id)).map(g => `<span class="px-2.5 py-1 rounded-full bg-white/10 text-[11px]">${g.name_fa}</span>`).join('');
  $('dFavBtn').innerText = S.favs.some(f => f.title_id === id) ? '❤️' : '🤍';
  $('dTrailerBtn').classList.toggle('hidden', !S.curTitle.trailer_url);
  if (S.curTitle.trailer_url) $('dTrailerBtn').onclick = () => startPlayer(null, [{ quality: 'Trailer', video_url: S.curTitle.trailer_url }], []);
  $('dSeasons').innerHTML = ''; $('dEpisodes').innerHTML = ''; $('dPlayBtn').classList.add('hidden');
  $('detailModal').classList.remove('hidden');
  if (S.curTitle.type === 'movie') {
    const [{ data: vs }, { data: sub }] = await Promise.all([sb.from('video_sources').select('*').eq('title_id', id), sb.from('subtitles').select('*').eq('title_id', id)]);
    S.activeSrcs = vs || []; S.activeSubs = sub || [];
    if (S.activeSrcs.length) { $('dPlayBtn').classList.remove('hidden'); $('dPlayBtn').onclick = () => startPlayer(null, S.activeSrcs, S.activeSubs); }
  } else {
    const { data: se } = await sb.from('seasons').select('*').eq('title_id', id).order('season_number');
    $('dSeasons').innerHTML = (se || []).map((s, i) => `<button onclick="loadSeasonEps('${s.id}', this)" class="s-tab px-4 py-2 rounded-xl text-xs font-bold shrink-0 ${i === 0 ? 'text-white' : 'bg-white/10'}" style="${i === 0 ? 'background:var(--p)' : ''}">${s.name_fa || 'فصل ' + s.season_number}</button>`).join('');
    if (se?.[0]) loadSeasonEps(se[0].id);
  }
}
async function loadSeasonEps(sid, btn) {
  if (btn) { document.querySelectorAll('.s-tab').forEach(b => { b.style.background = ''; b.classList.add('bg-white/10'); }); btn.style.background = 'var(--p)'; btn.classList.remove('bg-white/10'); }
  const { data } = await sb.from('episodes').select('*, video_sources(*), subtitles(*)').eq('season_id', sid).order('episode_number');
  $('dEpisodes').innerHTML = (data || []).map(ep => `<div onclick='startEp(${JSON.stringify(ep).replace(/'/g, "&#39;")})' class="bg-white/5 p-3.5 rounded-2xl flex justify-between items-center cursor-pointer"><span class="text-xs font-bold">▶ قسمت ${ep.episode_number}: ${ep.title_fa}</span><span class="text-[11px]">${ep.video_sources?.[0]?.quality || 'HD'}</span></div>`).join('');
}
function startEp(ep) { startPlayer(ep.id, ep.video_sources || [], ep.subtitles || []); }
async function toggleFav() {
  if (!S.user) { $('detailModal').classList.add('hidden'); return switchTab('profile'); }
  const id = S.curTitle.id;
  if (S.favs.some(f => f.title_id === id)) await sb.from('favorites').delete().eq('user_id', S.user.id).eq('title_id', id);
  else await sb.from('favorites').insert({ user_id: S.user.id, title_id: id });
  await loadUserData(); $('dFavBtn').innerText = S.favs.some(f => f.title_id === id) ? '❤️' : '🤍'; renderListTab();
}
function parseSub(raw) { const toS = (t) => { const p = t.replace(',', '.').trim().split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; }; return raw.replace(/\r/g, '').split('\n\n').map(b => { const l = b.split('\n').filter(Boolean), i = l.findIndex(x => x.includes('-->')); if (i === -1) return null; const [a, z] = l[i].split('-->'); return { s: toS(a), e: toS(z), t: l.slice(i + 1).join('\n') }; }).filter(Boolean); }
function loadSub(idx) { if (idx === -1) { S.cues = []; $('subBox').classList.add('hidden'); return; } const u = S.activeSubs[idx]?.subtitle_url; if (u) fetch(u).then(r => r.text()).then(txt => S.cues = parseSub(txt)).catch(() => {}); }
async function startPlayer(epId, srcs, subs) {
  if (!srcs.length) return; S.curEp = epId; S.activeSrcs = srcs; S.activeSubs = subs; S.cues = []; S.lastSave = 0;
  sb.rpc('increment_title_view', { p_title_id: S.curTitle.id }); $('playerModal').classList.remove('hidden');
  $('qualBtns').innerHTML = srcs.map((s, i) => `<button onclick="playSrc(${i})" class="px-3 py-1.5 rounded-lg bg-white/15 text-xs font-bold">${s.quality}</button>`).join('');
  $('subBtns').innerHTML = subs.length ? `<button onclick="loadSub(-1)" class="px-2.5 py-1 rounded bg-white/10 text-[11px]">زیرنویس خاموش</button>` + subs.map((s, i) => `<button onclick="loadSub(${i})" class="px-2.5 py-1 rounded bg-amber-500/20 text-amber-300 text-[11px]">${s.label || s.language}</button>`).join('') : '';
  playSrc(0); if (subs[0]) loadSub(0);
}
function playSrc(idx) { const url = S.activeSrcs[idx]?.video_url, v = $('vid'), t = v.currentTime || 0; if (hls) { hls.destroy(); hls = null; } if (url.includes('.m3u8') && window.Hls && Hls.isSupported()) { hls = new Hls(); hls.loadSource(url); hls.attachMedia(v); } else { v.src = url; } v.currentTime = t; v.play().catch(() => {}); }
function onVidTime() { const v = $('vid'), t = v.currentTime, cue = S.cues.find(c => t >= c.s && t <= c.e); $('subBox').innerText = cue ? cue.t : ''; $('subBox').classList.toggle('hidden', !cue); }
function closePlayer() { $('vid').pause(); if (hls) hls.destroy(); $('playerModal').classList.add('hidden'); }
boot();
