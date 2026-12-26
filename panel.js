let sb = null;
let state = { titles: [], genres: [], categories: [], countries: [], editId: null, seriesId: null, seasonId: null };
const $ = (id) => document.getElementById(id);
const setMsg = (t) => { if ($('loginMsg')) $('loginMsg').innerText = t; };
const getClient = () => {
  if (!window.supabase) return null;
  if (!sb) sb = window.supabase.createClient('https://kspqjyhvammehxvuyova.supabase.co', 'sb_publishable_4QwLCY7x-_xyFmEX71RT4Q_ZGlNND7x');
  return sb;
};

async function init() {
  try {
    const c = getClient();
    if (!c) return setMsg('فایل اتصال لود نشد؛ اینترنت را چک کن و صفحه را تازه کن.');
    const { data: { user } } = await c.auth.getUser();
    if (user) {
      const { data: p, error } = await c.from('profiles').select('role').eq('id', user.id).maybeSingle();
      if (error) return setMsg('خطا در دیتابیس: ' + error.message);
      if (p && p.role === 'admin') {
        $('loginBox').classList.add('hidden');
        $('appBox').classList.remove('hidden');
        loadAll();
        return;
      }
      setMsg('این حساب هنوز مدیر نیست.');
    } else {
      setMsg('آماده ورود ✅');
    }
  } catch (e) { setMsg('خطای اتصال به سرور.'); }
  $('loginBox').classList.remove('hidden');
  $('appBox').classList.add('hidden');
}

async function handleLogin() {
  const email = $('loginEmail').value.trim(), password = $('loginPass').value;
  if (!email || !password) return setMsg('ایمیل و رمز را بنویس.');
  setMsg('در حال بررسی...');
  try {
    const c = getClient();
    if (!c) return setMsg('اتصال برقرار نیست.');
    const { error } = await c.auth.signInWithPassword({ email, password });
    if (error) return setMsg('خطا: ' + error.message);
    await init();
  } catch (e) { setMsg('مشکل ارتباط با سرور.'); }
}

async function logout() { if (sb) await sb.auth.signOut(); init(); }
function switchTab(name) {
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.add('hidden'));
  $('tab-' + name).classList.remove('hidden');
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.toggle('bg-red-600', b.dataset.tab === name);
    b.classList.toggle('bg-white/5', b.dataset.tab !== name);
  });
}

async function uploadFile(input, targetId, folder) {
  const file = input.files[0]; if (!file) return;
  const path = `${folder}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, '')}`;
  const { error } = await sb.storage.from('blad-media').upload(path, file);
  if (error) return alert('خطا: ' + error.message);
  $(targetId).value = sb.storage.from('blad-media').getPublicUrl(path).data.publicUrl;
}

async function loadAll() {
  const [t, g, c, co, s, sec, ads, users] = await Promise.all([
    sb.from('titles').select('*, title_genres(genre_id)').order('created_at', { ascending: false }),
    sb.from('genres').select('*'), sb.from('categories').select('*').order('sort_order'),
    sb.from('countries').select('*'), sb.from('app_settings').select('*').eq('id', 1).maybeSingle(),
    sb.from('home_sections').select('*').order('sort_order'), sb.from('ads').select('*').order('created_at', { ascending: false }),
    sb.from('profiles').select('*').order('created_at', { ascending: false })
  ]);
  state.titles = t.data || []; state.genres = g.data || []; state.categories = c.data || []; state.countries = co.data || [];
  $('statTitles').innerText = state.titles.length;
  $('statViews').innerText = state.titles.reduce((a, b) => a + (b.views_count || 0), 0);
  $('statUsers').innerText = (users.data || []).length;
  $('titlesList').innerHTML = state.titles.map(x => `<div class="rounded-2xl border border-white/10 bg-[#14141C] overflow-hidden"><div class="h-40 bg-black/60 relative">${x.banner_url || x.poster_url ? `<img src="${x.banner_url || x.poster_url}" class="w-full h-full object-cover" />` : ''}<span class="absolute top-2 right-2 bg-black/75 px-2 py-1 rounded text-xs">${x.type === 'movie' ? '🎬 فیلم' : '📺 سریال'}</span></div><div class="p-4 space-y-2"><div class="font-bold truncate">${x.title_fa}</div><div class="text-xs text-gray-400">${x.release_year || ''} • ⭐ ${x.imdb_rating || 0}</div><div class="flex gap-2 pt-2"><button type="button" onclick="openTitleModal('${x.id}')" class="flex-1 bg-white/10 py-1.5 rounded-lg text-xs">ویرایش</button>${x.type === 'series' ? `<button type="button" onclick="openSeries('${x.id}')" class="flex-1 bg-indigo-600 py-1.5 rounded-lg text-xs">فصل و قسمت</button>` : ''}<button type="button" onclick="delTitle('${x.id}')" class="bg-red-600/30 text-red-300 px-3 py-1.5 rounded-lg text-xs">حذف</button></div></div></div>`).join('');
  if (s.data) {
    $('setAppName').value = s.data.app_name || ''; $('setLang').value = s.data.default_language || 'fa';
    $('setTagFa').value = s.data.tagline_fa || ''; $('setTagEn').value = s.data.tagline_en || '';
    $('setLogo').value = s.data.logo_url || ''; $('setPrimary').value = s.data.primary_color || '#E50914';
    $('setBg').value = s.data.background_color || '#09090D'; $('setAds').checked = !!s.data.ads_enabled; $('setMaint').checked = !!s.data.maintenance_mode;
  }
  $('sectionsList').innerHTML = (sec.data || []).map(x => `<div class="flex justify-between items-center rounded-xl bg-black/40 p-2.5 text-xs"><span>${x.sort_order}. ${x.title_fa}</span><button type="button" onclick="delRow('home_sections',${x.id})" class="text-red-400">حذف</button></div>`).join('');
  $('genresList').innerHTML = state.genres.map(x => `<span class="bg-white/10 px-3 py-1 rounded-full text-xs flex items-center gap-2">${x.name_fa}<button type="button" onclick="delRow('genres',${x.id})" class="text-red-400">×</button></span>`).join('');
  $('adsList').innerHTML = (ads.data || []).map(x => `<div class="flex justify-between items-center bg-black/40 p-2 rounded-lg text-xs"><span>${x.title}</span><button type="button" onclick="delRow('ads',${x.id})" class="text-red-400">حذف</button></div>`).join('');
  $('usersList').innerHTML = (users.data || []).map(u => `<div class="flex justify-between items-center bg-black/40 p-2.5 rounded-xl text-xs"><div><b>${u.full_name || 'کاربر'}</b> (${u.role})</div><div class="flex gap-1"><button type="button" onclick="toggleRole('${u.id}','${u.role}')" class="bg-white/10 px-2 py-1 rounded">نقش</button><button type="button" onclick="toggleBan('${u.id}',${u.is_banned})" class="bg-red-600/30 px-2 py-1 rounded">${u.is_banned ? 'آزاد' : 'مسدود'}</button></div></div>`).join('');
}

function addVideoRow(q='1080p', f='mp4', u='') { $('videoRows').insertAdjacentHTML('beforeend', `<div class="grid grid-cols-12 gap-1.5 v-row"><select class="col-span-3 rounded bg-black/60 border border-white/10 p-1.5 text-xs v-q"><option ${q==='480p'?'selected':''}>480p</option><option ${q==='720p'?'selected':''}>720p</option><option ${q==='1080p'?'selected':''}>1080p</option><option ${q==='4K'?'selected':''}>4K</option></select><select class="col-span-3 rounded bg-black/60 border border-white/10 p-1.5 text-xs v-f"><option value="mp4" ${f==='mp4'?'selected':''}>MP4</option><option value="hls" ${f==='hls'?'selected':''}>HLS</option></select><input value="${u}" placeholder="https://.../movie.mp4" class="col-span-6 rounded bg-black/60 border border-white/10 p-1.5 text-xs v-u" dir="ltr" /></div>`); }
function addSubRow(l='fa', u='') { $('subRows').insertAdjacentHTML('beforeend', `<div class="grid grid-cols-12 gap-1.5 s-row"><select class="col-span-3 rounded bg-black/60 border border-white/10 p-1.5 text-xs s-l"><option value="fa" ${l==='fa'?'selected':''}>فارسی</option><option value="en" ${l==='en'?'selected':''}>انگلیسی</option></select><input value="${u}" placeholder="https://.../sub.srt" class="col-span-9 rounded bg-black/60 border border-white/10 p-1.5 text-xs s-u" dir="ltr" /></div>`); }
function toggleMovieLinks() { $('movieLinksBox').classList.toggle('hidden', $('tType').value !== 'movie'); }

async function openTitleModal(id = null) {
  state.editId = id;
  $('tCat').innerHTML = '<option value="">دسته‌بندی...</option>' + state.categories.map(c => `<option value="${c.id}">${c.name_fa}</option>`).join('');
  $('tCountry').innerHTML = '<option value="">کشور...</option>' + state.countries.map(c => `<option value="${c.id}">${c.name_fa}</option>`).join('');
  const item = id ? state.titles.find(x => x.id === id) : null;
  const gIds = item?.title_genres?.map(x => x.genre_id) || [];
  $('tGenresBox').innerHTML = state.genres.map(g => `<label class="text-xs bg-black/40 px-2.5 py-1 rounded-full border border-white/10 flex items-center gap-1"><input type="checkbox" class="g-chk" value="${g.id}" ${gIds.includes(g.id)?'checked':''}/>${g.name_fa}</label>`).join('');
  $('tType').value = item?.type || 'movie'; $('tCat').value = item?.category_id || ''; $('tCountry').value = item?.country_id || '';
  $('tFa').value = item?.title_fa || ''; $('tEn').value = item?.title_en || ''; $('tYear').value = item?.release_year || 2026;
  $('tImdb').value = item?.imdb_rating || 8.0; $('tTrailer').value = item?.trailer_url || ''; $('tPoster').value = item?.poster_url || '';
  $('tBanner').value = item?.banner_url || ''; $('tDesc').value = item?.description_fa || ''; $('tFeatured').checked = !!item?.is_featured;
  $('tPub').checked = item ? !!item.is_published : true; $('videoRows').innerHTML = ''; $('subRows').innerHTML = '';
  if (id && item?.type === 'movie') {
    const [vs, subRes] = await Promise.all([sb.from('video_sources').select('*').eq('title_id', id), sb.from('subtitles').select('*').eq('title_id', id)]);
    (vs.data || []).forEach(v => addVideoRow(v.quality, v.format, v.video_url)); (subRes.data || []).forEach(s => addSubRow(s.language, s.subtitle_url));
  }
  if (!document.querySelectorAll('.v-row').length) addVideoRow();
  toggleMovieLinks(); $('titleModal').classList.remove('hidden');
}
function closeTitleModal() { $('titleModal').classList.add('hidden'); }

async function saveTitle() {
  const titleFa = $('tFa').value.trim(); if (!titleFa) return alert('نام فارسی الزامی است');
  const payload = { type: $('tType').value, category_id: $('tCat').value ? Number($('tCat').value) : null, country_id: $('tCountry').value ? Number($('tCountry').value) : null, title_fa: titleFa, title_en: $('tEn').value, release_year: Number($('tYear').value), imdb_rating: Number($('tImdb').value), trailer_url: $('tTrailer').value, poster_url: $('tPoster').value, banner_url: $('tBanner').value, description_fa: $('tDesc').value, is_featured: $('tFeatured').checked, is_published: $('tPub').checked };
  let tid = state.editId;
  if (tid) await sb.from('titles').update(payload).eq('id', tid);
  else { const { data, error } = await sb.from('titles').insert(payload).select().single(); if (error) return alert(error.message); tid = data.id; }
  await sb.from('title_genres').delete().eq('title_id', tid);
  const gSel = [...document.querySelectorAll('.g-chk:checked')].map(c => ({ title_id: tid, genre_id: Number(c.value) }));
  if (gSel.length) await sb.from('title_genres').insert(gSel);
  if (payload.type === 'movie') {
    await sb.from('video_sources').delete().eq('title_id', tid);
    const vList = [...document.querySelectorAll('.v-row')].map(r => ({ title_id: tid, quality: r.querySelector('.v-q').value, format: r.querySelector('.v-f').value, video_url: r.querySelector('.v-u').value.trim(), source_type: 'direct_link' })).filter(x => x.video_url);
    if (vList.length) await sb.from('video_sources').insert(vList);
    await sb.from('subtitles').delete().eq('title_id', tid);
    const sList = [...document.querySelectorAll('.s-row')].map(r => ({ title_id: tid, language: r.querySelector('.s-l').value, label: r.querySelector('.s-l').value === 'fa' ? 'فارسی' : 'English', subtitle_url: r.querySelector('.s-u').value.trim() })).filter(x => x.subtitle_url);
    if (sList.length) await sb.from('subtitles').insert(sList);
  }
  closeTitleModal(); loadAll();
}

async function delTitle(id) { if (confirm('حذف شود؟')) { await sb.from('titles').delete().eq('id', id); loadAll(); } }
async function openSeries(id) {
  state.seriesId = id; const item = state.titles.find(x => x.id === id);
  $('seriesTitleName').innerText = 'فصل و قسمت: ' + (item?.title_fa || '');
  const { data } = await sb.from('seasons').select('*').eq('title_id', id).order('season_number');
  $('seasonsTabs').innerHTML = (data || []).map(s => `<button type="button" onclick="loadEps('${s.id}')" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-white/10">${s.name_fa || 'فصل '+s.season_number}</button>`).join('');
  if (data?.[0]) loadEps(data[0].id); else $('episodesList').innerHTML = '';
  $('seriesModal').classList.remove('hidden');
}
async function addSeason() { const num = Number($('newSeasonNum').value); await sb.from('seasons').insert({ title_id: state.seriesId, season_number: num, name_fa: 'فصل ' + num, name_en: 'Season ' + num }); $('newSeasonNum').value = num + 1; openSeries(state.seriesId); }
async function loadEps(sid) {
  state.seasonId = sid; const { data } = await sb.from('episodes').select('*, video_sources(*)').eq('season_id', sid).order('episode_number');
  $('episodesList').innerHTML = (data || []).map(ep => `<div class="flex justify-between items-center bg-white/5 p-2.5 rounded-xl text-xs"><span>قسمت ${ep.episode_number}: ${ep.title_fa}</span><button type="button" onclick="sb.from('episodes').delete().eq('id','${ep.id}').then(()=>loadEps('${sid}'))" class="text-red-400">حذف</button></div>`).join('');
}
async function addEpisode() {
  if (!state.seasonId) return alert('ابتدا یک فصل بسازید');
  const url = $('epUrl').value.trim(); if (!url) return alert('لینک پخش را بنویس');
  const num = Number($('epNum').value);
  const { data: ep, error } = await sb.from('episodes').insert({ season_id: state.seasonId, episode_number: num, title_fa: $('epTitle').value || ('قسمت ' + num) }).select().single();
  if (error) return alert(error.message);
  await sb.from('video_sources').insert({ episode_id: ep.id, quality: $('epQual').value, video_url: url, source_type: 'direct_link', format: 'mp4' });
  const sub = $('epSub').value.trim(); if (sub) await sb.from('subtitles').insert({ episode_id: ep.id, language: 'fa', label: 'فارسی', subtitle_url: sub });
  $('epNum').value = num + 1; $('epTitle').value = ''; $('epUrl').value = ''; $('epSub').value = ''; loadEps(state.seasonId);
}
async function saveTheme() { await sb.from('app_settings').update({ app_name: $('setAppName').value, default_language: $('setLang').value, tagline_fa: $('setTagFa').value, tagline_en: $('setTagEn').value, logo_url: $('setLogo').value, primary_color: $('setPrimary').value, background_color: $('setBg').value, ads_enabled: $('setAds').checked, maintenance_mode: $('setMaint').checked, updated_at: new Date().toISOString() }).eq('id', 1); alert('ذخیره شد!'); }
async function addSection() { await sb.from('home_sections').insert({ title_fa: $('secTitleFa').value, title_en: $('secTitleEn').value, section_type: $('secType').value, sort_order: 5 }); loadAll(); }
async function addGenre() { const fa = $('gFa').value, en = $('gEn').value; if (!fa || !en) return; await sb.from('genres').insert({ name_fa: fa, name_en: en, slug: en.toLowerCase().replace(/\s+/g, '-') }); $('gFa').value = ''; $('gEn').value = ''; loadAll(); }
async function sendNotif() { await sb.from('notifications').insert({ title_fa: $('nTitle').value, body_fa: $('nBody').value }); alert('ارسال شد!'); }
async function addAd() { await sb.from('ads').insert({ title: $('adTitle').value, placement: $('adPlace').value, media_url: $('adMedia').value, target_url: $('adTarget').value }); loadAll(); }
async function delRow(tbl, id) { await sb.from(tbl).delete().eq('id', id); loadAll(); }
async function toggleRole(id, r) { await sb.from('profiles').update({ role: r === 'admin' ? 'user' : 'admin' }).eq('id', id); loadAll(); }
async function toggleBan(id, b) { await sb.from('profiles').update({ is_banned: !b }).eq('id', id); loadAll(); }
init();
