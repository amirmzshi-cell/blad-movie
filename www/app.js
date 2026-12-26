let sb = null, hls = null;
const S = { set: {}, titles: [], genres: [], cats: [], secs: [], ads: [], notifs: [], favs: [], hist: [], user: null, lang: 'fa', tab: 'home', sType: 'all', sGenre: null, curTitle: null, curEp: null, cues: [], lastSave: 0, activeSrcs: [], activeSubs: [] };
const $ = (id) => document.getElementById(id);

function getClient() {
  if (!window.supabase) return null;
  if (!sb) sb = window.supabase.createClient('https://kspqjyhvammehxvuyova.supabase.co', 'sb_publishable_4QwLCY7x-_xyFmEX71RT4Q_ZGlNND7x');
  return sb;
}

async function boot() {
  const c = getClient();
  if (!c) return setTimeout(boot, 500);
  const [{ data: s }, { data: t }, { data: g }, { data: ca }, { data: sec }, { data: ad }, { data: nf }, { data: auth }] = await Promise.all([
    c.from('app_settings').select('*').eq('id', 1).maybeSingle(),
    c.from('titles').select('*, title_genres(genre_id)').eq('is_published', true).order('created_at', { ascending: false }),
    c.from('genres').select('*'), c.from('categories').select('*').order('sort_order'),
    c.from('home_sections').select('*').eq('is_active', true).order('sort_order'),
    c.from('ads').select('*').eq('is_active', true),
    c.from('notifications').select('*').order('created_at', { ascending: false }).limit(10),
    c.auth.getUser()
  ]);
  S.set = s || { app_name: 'BLAD MOVIE', primary_color: '#E50914', background_color: '#09090D', default_language: 'fa' };
  S.lang = localStorage.getItem('blad_lang') || S.set.default_language || 'fa';
  S.titles = t || []; S.genres = g || []; S.cats = ca || []; S.secs = sec || []; S.ads = ad || []; S.notifs = nf || [];
  S.user = auth?.user || null;
  if (S.user) await loadUserData();
  applyTheme();
  renderAll();
}

async function loadUserData() {
  const [f, h] = await Promise.all([
    sb.from('favorites').select('*, titles(*)').eq('user_id', S.user.id),
    sb.from('watch_history').select('*, titles(*)').eq('user_id', S.user.id).order('updated_at', { ascending: false })
  ]);
  S.favs = f.data || []; S.hist = h.data || [];
}

function applyTheme() {
  document.documentElement.dir = S.lang === 'fa' ? 'rtl' : 'ltr';
  document.body.style.background = S.set.background_color || '#09090D';
  if (S.set.maintenance_mode) {
    $('maintBox').classList.remove('hidden');
    $('maintMsg').innerText = S.set.maintenance_message || 'در حال به‌روزرسانی...';
    $('mainApp').classList.add('hidden');
    return;
  }
  $('maintBox').classList.add('hidden');
  $('mainApp').classList.remove('hidden');
  $('brandName').innerText = S.set.app_name || 'BLAD MOVIE';
  $('brandName').style.color = S.set.primary_color || '#E50914';
  $('brandTag').innerText = S.lang === 'fa' ? (S.set.tagline_fa || '') : (S.set.tagline_en || '');
  if (S.set.logo_url) { $('brandLogo').src = S.set.logo_url; $('brandLogo').classList.remove('hidden'); }
}

function switchTab(t) {
  S.tab = t;
  document.querySelectorAll('.p-pane').forEach(x => x.classList.add('hidden'));
  $('pane-' + t).classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(b => b.style.color = b.dataset.tab === t ? (S.set.primary_color || '#E50914') : '#8A8A9E');
  if (t === 'list') renderListTab();
  if (t === 'profile') renderProfile();
}

const tName = (x) => S.lang === 'fa' ? x.title_fa : (x.title_en || x.title_fa);
const cardHtml = (x) => `<div onclick="openTitle('${x.id}')" class="shrink-0 w-32 cursor-pointer"><img src="${x.poster_url || x.banner_url || ''}" class="w-32 h-48 object-cover rounded-xl bg-white/5" /><div class="mt-1.5 text-xs font-bold truncate">${tName(x)}</div><div class="text-[10px] text-amber-400">⭐ ${x.imdb_rating || 0}</div></div>`;

function renderAll() { renderHome(); renderSearch(); renderListTab(); renderProfile(); switchTab(S.tab); }

function renderHome() {
  const hero = S.titles.filter(x => x.is_featured);
  const slider = hero.length ? hero : S.titles.slice(0, 5);
  const banner = S.set.ads_enabled ? S.ads.find(a => a.placement === 'home_banner') : null;
  let html = `<div class="flex gap-3 overflow-x-auto pb-2 snap-x">${slider.map(x => `<div onclick="openTitle('${x.id}')" class="shrink-0 w-[85vw] max-w-md h-48 rounded-2xl overflow-hidden relative snap-center cursor-pointer bg-white/5"><img src="${x.banner_url || x.poster_url || ''}" class="w-full h-full object-cover" /><div class="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black via-black/70 to-transparent"><div class="font-bold text-base">${tName(x)}</div><div class="text-xs text-amber-400">⭐ ${x.imdb_rating || 0} • ${x.release_year || ''}</div></div></div>`).join('')}</div>`;
  if (S.hist.length) html += `<div><h3 class="font-bold text-sm mb-2">${S.lang === 'fa' ? '▶ ادامه تماشا' : '▶ Continue Watching'}</h3><div class="flex gap-3 overflow-x-auto pb-2">${S.hist.map(h => h.titles ? cardHtml(h.titles) : '').join('')}</div></div>`;
  if (banner) html += `<a href="${banner.target_url || '#'}" target="_blank" class="block rounded-xl overflow-hidden h-20"><img src="${banner.media_url}" class="w-full h-full object-cover" /></a>`;
  S.secs.filter(s => s.section_type !== 'hero_slider').forEach(sec => {
    const items = sec.section_type === 'trending' ? [...S.titles].sort((a, b) => (b.views_count || 0) - (a.views_count || 0)) : S.titles;
    html += `<div><h3 class="font-bold text-sm mb-2">${S.lang === 'fa' ? sec.title_fa : sec.title_en}</h3><div class="flex gap-3 overflow-x-auto pb-2">${items.slice(0, 12).map(cardHtml).join('')}</div></div>`;
  });
  $('pane-home').innerHTML = html || `<p class="text-center text-gray-400 py-12">${S.lang === 'fa' ? 'هنوز فیلمی اضافه نشده است.' : 'No movies yet.'}</p>`;
}

function renderSearch() {
  const q = ($('searchInput')?.value || '').trim().toLowerCase();
  const list = S.titles.filter(x => {
    if (S.sType !== 'all' && x.type !== S.sType) return false;
    if (S.sGenre && !x.title_genres?.some(g => g.genre_id === S.sGenre)) return false;
    if (q && !(x.title_fa || '').toLowerCase().includes(q) && !(x.title_en || '').toLowerCase().includes(q)) return false;
    return true;
  });
  $('genreChips').innerHTML = S.genres.map(g => `<button onclick="S.sGenre=S.sGenre===${g.id}?null:${g.id};renderSearch()" class="shrink-0 px-3 py-1 rounded-full text-xs ${S.sGenre === g.id ? 'bg-red-600' : 'bg-white/10'}">${S.lang === 'fa' ? g.name_fa : g.name_en}</button>`).join('');
  $('searchResults').innerHTML = list.map(x => `<div onclick="openTitle('${x.id}')" class="cursor-pointer"><img src="${x.poster_url || x.banner_url || ''}" class="w-full h-44 object-cover rounded-xl bg-white/5" /><div class="mt-1 text-xs font-bold truncate">${tName(x)}</div></div>`).join('');
}

function renderListTab() {
  $('favListBox').innerHTML = (S.favs.length ? S.favs : []).map(f => f.titles ? `<div onclick="openTitle('${f.title_id}')" class="flex gap-3 bg-[#14141C] p-2.5 rounded-xl items-center cursor-pointer"><img src="${f.titles.poster_url || ''}" class="w-14 h-20 object-cover rounded-lg" /><div><div class="font-bold text-sm">${tName(f.titles)}</div><div class="text-xs text-amber-400">⭐ ${f.titles.imdb_rating || 0}</div></div></div>` : '').join('') || `<p class="text-xs text-gray-400 text-center py-8">${S.lang === 'fa' ? 'لیست خالی است (ابتدا وارد حساب شوید)' : 'Empty list'}</p>`;
}

function renderProfile() {
  const c = S.set.primary_color || '#E50914';
  $('profileAuthBox').innerHTML = S.user
    ? `<div class="bg-[#14141C] p-4 rounded-2xl flex justify-between items-center"><span class="text-sm font-bold">${S.user.email}</span><button onclick="sb.auth.signOut().then(()=>{S.user=null;S.favs=[];S.hist=[];renderAll()})" class="text-xs bg-red-600/30 text-red-300 px-3 py-1.5 rounded-lg">${S.lang === 'fa' ? 'خروج' : 'Logout'}</button></div>`
    : `<div class="bg-[#14141C] p-4 rounded-2xl space-y-2.5"><input id="uEmail" type="email" placeholder="Email" class="w-full rounded-xl bg-black/50 p-2.5 text-sm" dir="ltr" /><input id="uPass" type="password" placeholder="Password" class="w-full rounded-xl bg-black/50 p-2.5 text-sm" dir="ltr" /><div class="flex gap-2"><button onclick="uAuth(false)" style="background:${c}" class="flex-1 py-2.5 rounded-xl text-xs font-bold">${S.lang === 'fa' ? 'ورود' : 'Login'}</button><button onclick="uAuth(true)" class="flex-1 py-2.5 rounded-xl text-xs bg-white/10 font-bold">${S.lang === 'fa' ? 'ثبت‌نام' : 'Sign Up'}</button></div></div>`;
  $('notifsBox').innerHTML = S.notifs.map(n => `<div class="bg-[#14141C] p-3 rounded-xl"><div class="text-xs font-bold text-amber-400">${n.title_fa}</div><div class="text-xs text-gray-300 mt-1">${n.body_fa}</div></div>`).join('');
}

async function uAuth(isUp) {
  const email = $('uEmail').value.trim(), password = $('uPass').value;
  const res = isUp ? await sb.auth.signUp({ email, password }) : await sb.auth.signInWithPassword({ email, password });
  if (res.error) return alert(res.error.message);
  S.user = res.data.user; if (S.user) await loadUserData(); renderAll();
}

function toggleLang() { S.lang = S.lang === 'fa' ? 'en' : 'fa'; localStorage.setItem('blad_lang', S.lang); applyTheme(); renderAll(); }

async function openTitle(id) {
  S.curTitle = S.titles.find(x => x.id === id);
  if (!S.curTitle) return;
  $('dImg').src = S.curTitle.banner_url || S.curTitle.poster_url || '';
  $('dName').innerText = tName(S.curTitle);
  $('dMeta').innerText = `⭐ ${S.curTitle.imdb_rating || 0} • ${S.curTitle.release_year || ''}`;
  $('dDesc').innerText = S.lang === 'fa' ? (S.curTitle.description_fa || '') : (S.curTitle.description_en || S.curTitle.description_fa || '');
  const isFav = S.favs.some(f => f.title_id === id);
  $('dFavBtn').innerText = isFav ? '❤️' : '🤍';
  $('dSeasons').innerHTML = ''; $('dEpisodes').innerHTML = ''; $('dPlayBtn').classList.add('hidden');
  if (S.curTitle.type === 'movie') {
    const [{ data: vs }, { data: sub }] = await Promise.all([sb.from('video_sources').select('*').eq('title_id', id), sb.from('subtitles').select('*').eq('title_id', id)]);
    S.activeSrcs = vs || []; S.activeSubs = sub || [];
    if (S.activeSrcs.length) { $('dPlayBtn').classList.remove('hidden'); $('dPlayBtn').style.background = S.set.primary_color || '#E50914'; $('dPlayBtn').onclick = () => startPlayer(null, S.activeSrcs, S.activeSubs); }
  } else {
    const { data: se } = await sb.from('seasons').select('*').eq('title_id', id).order('season_number');
    $('dSeasons').innerHTML = (se || []).map(s => `<button onclick="loadSeasonEps('${s.id}')" class="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-bold shrink-0">${s.name_fa || 'فصل ' + s.season_number}</button>`).join('');
    if (se?.[0]) loadSeasonEps(se[0].id);
  }
  $('detailModal').classList.remove('hidden');
}

async function loadSeasonEps(sid) {
  const { data } = await sb.from('episodes').select('*, video_sources(*), subtitles(*)').eq('season_id', sid).order('episode_number');
  $('dEpisodes').innerHTML = (data || []).map((ep, i) => `<div onclick='startEp(${JSON.stringify(ep).replace(/'/g, "&#39;")})' class="bg-white/5 p-3 rounded-xl flex justify-between items-center cursor-pointer text-xs"><span>▶ قسمت ${ep.episode_number}: ${ep.title_fa}</span><span class="text-red-400">${ep.video_sources?.[0]?.quality || ''}</span></div>`).join('');
}
function startEp(ep) { startPlayer(ep.id, ep.video_sources || [], ep.subtitles || []); }

async function toggleFav() {
  if (!S.user) { $('detailModal').classList.add('hidden'); return switchTab('profile'); }
  const id = S.curTitle.id;
  if (S.favs.some(f => f.title_id === id)) await sb.from('favorites').delete().eq('user_id', S.user.id).eq('title_id', id);
  else await sb.from('favorites').insert({ user_id: S.user.id, title_id: id });
  await loadUserData(); $('dFavBtn').innerText = S.favs.some(f => f.title_id === id) ? '❤️' : '🤍'; renderListTab();
}

function parseSub(raw) {
  const toS = (t) => { const p = t.replace(',', '.').trim().split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; };
  return raw.replace(/\r/g, '').split('\n\n').map(b => {
    const l = b.split('\n').filter(Boolean), i = l.findIndex(x => x.includes('-->'));
    if (i === -1) return null;
    const [a, z] = l[i].split('-->'); return { s: toS(a), e: toS(z), t: l.slice(i + 1).join('\n') };
  }).filter(Boolean);
}

async function startPlayer(epId, srcs, subs) {
  if (!srcs.length) return;
  S.curEp = epId; S.activeSrcs = srcs; S.activeSubs = subs; S.cues = []; S.lastSave = 0;
  sb.rpc('increment_title_view', { p_title_id: S.curTitle.id });
  $('playerModal').classList.remove('hidden');
  $('qualBtns').innerHTML = srcs.map((s, idx) => `<button onclick="playSrc(${idx})" class="px-3 py-1 rounded bg-white/15 text-xs font-bold">${s.quality}</button>`).join('');
  playSrc(0);
  if (subs[0]?.subtitle_url) fetch(subs[0].subtitle_url).then(r => r.text()).then(txt => S.cues = parseSub(txt)).catch(() => {});
  if (S.user) {
    let q = sb.from('watch_history').select('progress_seconds').eq('user_id', S.user.id).eq('title_id', S.curTitle.id);
    q = epId ? q.eq('episode_id', epId) : q.is('episode_id', null);
    const { data } = await q.maybeSingle();
    if (data?.progress_seconds) $('vid').currentTime = data.progress_seconds;
  }
}

function playSrc(idx) {
  const url = S.activeSrcs[idx]?.video_url, v = $('vid'), t = v.currentTime || 0;
  if (hls) { hls.destroy(); hls = null; }
  if (url.includes('.m3u8') && window.Hls && Hls.isSupported()) { hls = new Hls(); hls.loadSource(url); hls.attachMedia(v); }
  else { v.src = url; }
  v.currentTime = t; v.play().catch(() => {});
}

function onVidTime() {
  const v = $('vid'), t = v.currentTime;
  const cue = S.cues.find(c => t >= c.s && t <= c.e);
  $('subBox').innerText = cue ? cue.t : '';
  $('subBox').classList.toggle('hidden', !cue);
  if (S.user && Math.abs(t - S.lastSave) >= 8) {
    S.lastSave = t;
    let q = sb.from('watch_history').select('id').eq('user_id', S.user.id).eq('title_id', S.curTitle.id);
    q = S.curEp ? q.eq('episode_id', S.curEp) : q.is('episode_id', null);
    q.maybeSingle().then(({ data }) => {
      if (data) sb.from('watch_history').update({ progress_seconds: Math.floor(t), updated_at: new Date().toISOString() }).eq('id', data.id);
      else sb.from('watch_history').insert({ user_id: S.user.id, title_id: S.curTitle.id, episode_id: S.curEp, progress_seconds: Math.floor(t) });
    });
  }
}
function closePlayer() { $('vid').pause(); if (hls) hls.destroy(); $('playerModal').classList.add('hidden'); }
boot();
