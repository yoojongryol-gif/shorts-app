/* 쇼츠 오늘 편 — 순수 정적 PWA. 설정은 config.js. ?demo=1 이면 로그인 없이 demo/ 폴더 사용. */
(() => {
const C = window.APP_CONFIG, Q = new URLSearchParams(location.search), DEMO = Q.has('demo');
const $app = document.getElementById('app');
const I = {
  prev: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>', next: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6"/></svg>',
  dl: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  film: '<svg viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="18" rx="3"/><path d="M11 9.5v5l4-2.5z"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/></svg>',
  out: '<svg viewBox="0 0 24 24"><path d="M10 4H6a2 2 0 00-2 2v12a2 2 0 002 2h4M15 8l4 4-4 4M19 12H9"/></svg>'
};
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const TODAY = Q.get('today') || ymd(new Date());
const WD = ['일', '월', '화', '수', '목', '금', '토'];
let date = /^\d{4}-\d\d-\d\d$/.test(Q.get('date') || '') ? Q.get('date') : TODAY;
let ep = null, blobs = null, slideIdx = 0, mode = 'slide', token = 0, user = null, FB = null;
const objUrls = [];

/* ---- 업로드 완료 체크: 지금은 localStorage. TODO(서버 저장): 클라이언트 쓰기가 막혀 있어 규칙/함수 추가 후 이 두 함수만 교체 ---- */
const doneKey = d => 'shorts.done.' + d;
const getDone = d => { try { return JSON.parse(localStorage.getItem(doneKey(d)) || '{}'); } catch (e) { return {}; } };
const setDone = (d, o) => { try { localStorage.setItem(doneKey(d), JSON.stringify(o)); } catch (e) { } };

function toast(t) { const e = document.createElement('div'); e.className = 'toast'; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 6000); }

/* ---- Firebase (로그인 모드에서만 로드) ---- */
async function loadFB() {
  if (FB) return FB;
  const [A, U, F, S] = await Promise.all(['app', 'auth', 'firestore', 'storage'].map(n => import(C.sdkBase + 'firebase-' + n + '.js')));
  const app = A.initializeApp(C.firebase, 'shorts');
  const auth = U.initializeAuth(app, { persistence: [U.indexedDBLocalPersistence, U.browserLocalPersistence] });
  FB = { A, U, F, S, app, auth, db: F.getFirestore(app), st: S.getStorage(app) };
  return FB;
}
const errMsg = e => { const c = (e && e.code) || ''; if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return '이메일 또는 비밀번호가 맞지 않아요.'; if (/invalid-email/.test(c)) return '이메일 형식을 확인해 주세요.'; if (/too-many/.test(c)) return '시도가 너무 많아요. 잠시 후 다시 해 주세요.'; if (/network/.test(c)) return '인터넷 연결을 확인해 주세요.'; if (/permission|unauth/.test(c)) return '이 계정은 볼 권한이 없어요.'; return '문제가 생겼어요. 잠시 후 다시 시도해 주세요.'; };

/* ---- 데이터 ---- */
async function fetchEpisode(d) {
  if (DEMO) return demoEpisode(d);
  const { F, db } = await loadFB();
  /* 12-23: 없는 문서를 직접 열면 규칙이 '권한 없음'으로 답함 → 내 편만 조건으로 찾아 빈 날은 '올릴 편이 없어요'로 */
  const snap = await F.getDocs(F.query(F.collection(db, C.collection), F.where('owner_uid', '==', user.uid), F.where('date', '==', d)));
  const hit = snap.docs.find(x => x.id === `${C.ownerId}_${d}`);
  return hit ? hit.data() : null;
}
const DEMOS = { '2026-12-14': { series: '그때 우리', title: '그 사람의 번호를 아직 외우고 있다면', status: 'ready', slides: 8 }, '2026-12-13': { series: '오늘의 한 줄 #2', title: '공자가 말한 내 스승, 누구였을까?', status: 'ready', video: true }, '2026-12-12': { series: '오늘의 한 줄', title: '오늘 편은 그림 한도 때문에 대기 중', status: 'quota_wait' } };
async function demoEpisode(d) {
  const m = DEMOS[d]; if (!m) return null;
  let caption = ''; if (m.status === 'ready') { try { caption = await (await fetch(`${C.demoDir}/${d}/caption.txt`)).text(); } catch (e) { } }
  return { date: d, series: m.series, title: m.title, status: m.status, caption, qa_ok: true, _demo: m };
}
async function loadBlobs(e, d, tk) {
  const files = [];
  if (DEMO) { const m = e._demo; if (m.video) files.push({ kind: 'video', name: 'video_phone.mp4', url: `${C.demoDir}/${d}/video_phone.mp4` }); for (let i = 1; i <= (m.slides || 0); i++) files.push({ kind: 'slide', name: `s${i}.jpg`, url: `${C.demoDir}/${d}/s${i}.jpg` }); }
  else {
    const list = e.files || [];
    const v = list.find(f => f.name === C.videoFile); if (v) files.push({ kind: 'video', name: v.name, path: v.path });
    list.map(f => ({ f, m: C.slidePattern.exec(f.name) })).filter(x => x.m).sort((a, b) => a.m[1] - b.m[1]).forEach(x => files.push({ kind: 'slide', name: x.f.name.split('/').pop(), path: x.f.path }));
  }
  const out = [];
  for (const f of files) {
    let blob;
    if (f.url) blob = await (await fetch(f.url)).blob();
    else { const { S, st } = await loadFB(); blob = await S.getBlob(S.ref(st, f.path)); }
    if (tk !== token) return null;
    const type = f.kind === 'video' ? 'video/mp4' : 'image/jpeg';
    const file = new File([blob], f.name, { type }), url = URL.createObjectURL(file); objUrls.push(url);
    out.push({ kind: f.kind, file, url });
  }
  return out;
}

/* ---- 화면 ---- */
function topbar() {
  const d = parse(date), isToday = date === TODAY;
  return `<div class="top"><button class="ib" id="prev" aria-label="이전 날짜">${I.prev}</button>
  <div class="date">${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})<small>${isToday ? '오늘' : date}</small></div>
  <button class="ib" id="next" aria-label="다음 날짜" ${date >= TODAY ? 'disabled' : ''}>${I.next}</button>
  ${DEMO ? '' : `<button class="ib" id="out" aria-label="로그아웃">${I.out}</button>`}</div>${DEMO ? '<span class="demo">데모</span>' : ''}`;
}
function bindNav() {
  const g = id => document.getElementById(id);
  g('prev').onclick = () => go(addDays(date, -1)); g('next').onclick = () => go(addDays(date, 1));
  if (g('out')) g('out').onclick = async () => { await FB.U.signOut(FB.auth); };
  let x0 = null; const el = document.querySelector('.scroll,.empty');
  if (el) { el.addEventListener('touchstart', e => { x0 = e.target.closest('.track,video') ? null : e.touches[0].clientX; }, { passive: true }); el.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 80) { if (dx > 0) go(addDays(date, -1)); else if (date < TODAY) go(addDays(date, 1)); } x0 = null; }, { passive: true }); }
}
function go(d) { date = d; const u = new URL(location.href); u.searchParams.set('date', d); history.replaceState(null, '', u); render(); }

function renderLogin(msg) {
  $app.innerHTML = `<form class="login" id="lf"><div class="grow"></div><div class="logo">${I.film}</div><h1>${esc(C.appName)}</h1><div class="sub">하루기록과 같은 계정으로 들어와요.</div>
  <input id="em" type="email" autocomplete="username" placeholder="이메일" inputmode="email" required><input id="pw" type="password" autocomplete="current-password" placeholder="비밀번호" required>
  <div class="err" id="er">${esc(msg || '')}</div><button class="btn pri wide" style="min-height:56px;font-size:17px" type="submit">들어가기</button></form>`;
  document.getElementById('lf').onsubmit = async e => {
    e.preventDefault(); const er = document.getElementById('er'), b = e.target.querySelector('button'); b.disabled = true; er.textContent = '';
    try { await FB.U.signInWithEmailAndPassword(FB.auth, document.getElementById('em').value.trim(), document.getElementById('pw').value); }
    catch (x) { er.textContent = errMsg(x); b.disabled = false; }
  };
}
function renderEmpty(kind) {
  const wait = kind === 'wait';
  $app.innerHTML = `${topbar()}<div class="empty"><div class="ring">${wait ? I.moon : I.film}</div>
  <h1>${wait ? '오늘 편은 만드는 중이에요' : '이 날은 올릴 편이 없어요'}</h1>
  <p>${wait ? '그림 생성 한도 때문에 제작이 대기 중이에요. 한도가 풀리면 자동으로 이어서 만들어요.' : '이 날짜에 만들어진 쇼츠가 없어요. 좌우로 넘겨 다른 날을 볼 수 있어요.'}</p></div>`;
  bindNav();
}
function renderEpisode() {
  const done = getDone(date), vidB = blobs && blobs.find(b => b.kind === 'video'), slides = blobs ? blobs.filter(b => b.kind === 'slide') : [];
  /* 12-20: 영상·슬라이드가 둘 다 있으면 고르게 함(기본=슬라이드) — 사장님 "공유가 되도록, 슬라이드 형식" */
  const both = !!vidB && slides.length > 0;
  if (blobs) { if (!slides.length) mode = 'video'; else if (!vidB) mode = 'slide'; }
  const vid = mode === 'video' ? vidB : null;
  const label = vid ? '영상 공유' : '슬라이드 공유', n = vid ? 1 : slides.length;
  const seg = both ? `<div class="seg" role="tablist"><button class="${mode === 'slide' ? 'on' : ''}" data-m="slide" role="tab" aria-selected="${mode === 'slide'}">슬라이드 ${slides.length}장</button><button class="${mode === 'video' ? 'on' : ''}" data-m="video" role="tab" aria-selected="${mode === 'video'}">영상</button></div>` : '';
  const media = !blobs ? `<div class="media" style="aspect-ratio:9/16;max-height:60dvh;display:grid;place-items:center;color:#aaa;font-size:14px">불러오는 중…</div>`
    : vid ? `<div class="media"><video src="${vid.url}" controls playsinline preload="metadata"></video></div>`
    : `<div class="car"><div class="track" id="track">${slides.map((s, i) => `<img src="${s.url}" alt="슬라이드 ${i + 1}">`).join('')}</div><div class="dots" id="dots"></div></div>`;
  $app.innerHTML = `${topbar()}<div class="scroll"><span class="chip">${esc(ep.series)}</span><h1>${esc(ep.title)}</h1>${seg}${media}
  <div class="sec"><h2>캡션</h2><div class="cap">${esc(ep.caption)}</div><button class="btn wide" id="cp">${I.copy}캡션 복사</button></div>
  <div class="sec"><h2>올린 곳 체크</h2><div class="checks">${C.platforms.map(p => `<button class="chk${done[p.id] ? ' on' : ''}" data-p="${p.id}" aria-pressed="${!!done[p.id]}"><span class="box">${I.check}</span>${p.name}</button>`).join('')}</div>
  <div class="note">${I.info}<span>${esc(C.tiktokNote)}</span></div></div></div>
  <div class="bar"><div><button class="btn pri" id="sh" ${blobs ? '' : 'disabled'}>${I.share}${blobs ? label + (n > 1 ? ` (${n}장)` : '') : '파일 준비 중…'}</button>
  <div class="row"><button class="btn" id="dl" ${blobs ? '' : 'disabled'}>${I.dl}저장</button></div></div></div>`;
  bindNav();
  document.querySelectorAll('.seg button').forEach(b => b.onclick = () => { if (mode !== b.dataset.m) { mode = b.dataset.m; slideIdx = 0; renderEpisode(); } });
  document.getElementById('cp').onclick = async () => { try { await navigator.clipboard.writeText(ep.caption); toast('캡션을 복사했어요'); } catch (e) { const t = document.createElement('textarea'); t.value = ep.caption; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); toast('캡션을 복사했어요'); } catch (x) { toast('복사하지 못했어요'); } t.remove(); } };
  document.querySelectorAll('.chk').forEach(b => b.onclick = () => { const o = getDone(date); o[b.dataset.p] = !o[b.dataset.p]; setDone(date, o); b.classList.toggle('on', !!o[b.dataset.p]); b.setAttribute('aria-pressed', !!o[b.dataset.p]); });
  const tr = document.getElementById('track');
  if (tr) { const dots = document.getElementById('dots'); const paint = () => { dots.innerHTML = slides.map((_, i) => `<i class="${i === slideIdx ? 'on' : ''}"></i>`).join('') + `<span style="margin-left:6px">${slideIdx + 1}/${slides.length}</span>`; }; paint(); tr.onscroll = () => { const i = Math.round(tr.scrollLeft / tr.clientWidth); if (i !== slideIdx) { slideIdx = i; paint(); } }; }
  if (blobs) {
    const files = (vid ? [vid] : slides).map(b => b.file);
    document.getElementById('sh').onclick = async () => {
      /* 12-14 v3: 아이폰 진단용 — 단계별 결과를 화면에 표시 */
      const kb = Math.round(files.reduce((a, f) => a + f.size, 0) / 1024);
      if (!navigator.share) { toast('[v3] 이 브라우저는 공유 기능이 없어요(사파리로 열어 주세요). 저장으로 대신해요'); saveAll(files); return; }
      let ok = false; try { ok = !!(navigator.canShare && navigator.canShare({ files })); } catch (e) { toast('[v3] canShare 오류: ' + e.name); }
      if (!ok) { toast(`[v3] 파일 공유 불가 판정(파일 ${files.length}개, ${kb}KB, 형식 ${files[0] && files[0].type}). 저장으로 대신해요`); saveAll(files); return; }
      try { await navigator.share({ files }); } catch (e) { if (e && e.name === 'AbortError') return; toast('[v3] 공유 오류: ' + (e && (e.name + ' ' + (e.message || '')) || '알 수 없음')); }
    };
    document.getElementById('dl').onclick = () => saveAll(files);
  }
}
/* 2026-12-21: 슬라이드를 한 번에 받도록 ZIP(무압축) 한 파일로 저장 */
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
async function saveAll(files) {
  if (files.length === 1) { const a = document.createElement('a'); a.href = URL.createObjectURL(files[0]); a.download = `${date}_${files[0].name}`; document.body.appendChild(a); a.click(); a.remove(); return; }
  toast('한 파일로 묶는 중…');
  const enc = new TextEncoder(), chunks = [], central = []; let offset = 0;
  for (const f of files) {
    const data = new Uint8Array(await f.arrayBuffer()), name = enc.encode(`${date}_${f.name}`), crc = crc32(data);
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(6, 0x0800, true);
    head.setUint32(14, crc, true); head.setUint32(18, data.length, true); head.setUint32(22, data.length, true);
    head.setUint16(26, name.length, true);
    chunks.push(new Uint8Array(head.buffer), name, data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true);
    cen.setUint16(28, name.length, true); cen.setUint32(42, offset, true);
    central.push(new Uint8Array(cen.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cenSize = central.reduce((a, c) => a + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cenSize, true); end.setUint32(16, offset, true);
  const blob = new Blob([...chunks, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${date}_slides.zip`;
  document.body.appendChild(a); a.click(); a.remove();
  toast(`${files.length}장을 한 파일로 저장했어요`);
}

async function render() {
  const tk = ++token; blobs = null; slideIdx = 0; mode = 'slide'; objUrls.splice(0).forEach(u => URL.revokeObjectURL(u));
  $app.innerHTML = `${topbar()}<div class="empty"><p>불러오는 중…</p></div>`; bindNav();
  let e;
  try { e = await fetchEpisode(date); } catch (x) { if (tk !== token) return; $app.innerHTML = `${topbar()}<div class="empty"><h1>불러오지 못했어요</h1><p>${esc(errMsg(x))}</p><button class="btn pri" id="rt">다시 시도</button></div>`; bindNav(); document.getElementById('rt').onclick = render; return; }
  if (tk !== token) return;
  if (!e) return renderEmpty('none');
  if (e.status === 'quota_wait' || (e.status !== 'ready' && e.status !== 'published')) return renderEmpty('wait');
  ep = e; renderEpisode();
  try { blobs = await loadBlobs(e, date, tk); } catch (x) { if (tk !== token) return; toast('파일을 불러오지 못했어요'); return; }
  if (tk !== token || !blobs) return; renderEpisode();
}

async function boot() {
  if ('serviceWorker' in navigator && !DEMO && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
  if (DEMO) { if (Q.get('demo') === 'login') return renderLogin(); return render(); }
  try { await loadFB(); } catch (e) { return renderLogin('서버에 연결하지 못했어요.'); }
  FB.U.onAuthStateChanged(FB.auth, u => { user = u; if (u) render(); else { token++; renderLogin(); } });
}
boot();
})();
