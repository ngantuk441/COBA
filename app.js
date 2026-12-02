'use strict';
/* BATIKSYNC – HTML/CSS/JS + Firebase Auth & Realtime Database */
const C = window.APP_CONFIG, $ = s => document.querySelector(s);
const CONFIGURED = !/^ISI_/.test(FIREBASE_CONFIG.apiKey);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const p2 = n => String(n).padStart(2, '0');
const fmt = ms => ms ? new Date(ms).toLocaleString('id-ID') : '—';
const hms = ms => { const s = Math.floor(ms / 1000); return [s / 3600 | 0, s % 3600 / 60 | 0, s % 60].map(p2).join(':'); };
const ymd = ms => { const d = new Date(ms); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
const n1 = v => v == null || isNaN(v) ? '—' : Number(v).toFixed(1);
function ts(v) { if (v == null || v === '') return null; if (typeof v === 'number') return v < 1e12 ? v * 1000 : v;
  if (String(v).trim() !== '' && !isNaN(Number(v))) return ts(Number(v)); const d = Date.parse(v); return isNaN(d) ? null : d; }

/* ---------- Suara (Web Audio, tanpa file) ---------- */
let muted = localStorage.bs_mute === '1', ac;
function tone(seq) { if (muted) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
  seq.forEach(([f, t, d]) => { const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.05, s + .02); g.gain.exponentialRampToValueAtTime(.0001, s + d);
    o.connect(g); g.connect(ac.destination); o.start(s); o.stop(s + d + .05); }); } catch (e) {} }
const snd = { login: () => tone([[660, 0, .35], [990, .09, .5]]), daftar: () => tone([[523, 0, .3], [784, .1, .3], [1047, .2, .5]]), ok: () => tone([[880, 0, .4]]) };
function toggleMute() { muted = !muted; localStorage.bs_mute = muted ? '1' : '0'; document.querySelectorAll('.mute').forEach(b => b.textContent = muted ? '🔇' : '🔊'); if (!muted) snd.ok(); }
const muteBtn = () => `<button class="mute" type="button" onclick="toggleMute()" aria-label="Bunyikan atau bisukan suara">${muted ? '🔇' : '🔊'}</button>`;

/* ---------- Firebase ---------- */
let auth, db;
if (CONFIGURED) { firebase.initializeApp(FIREBASE_CONFIG); auth = firebase.auth(); db = firebase.database(); }

/* ---------- DEMO MODE (tanpa Firebase) ---------- */
let DEMO = false;
const DEMO_USERS = {
  demo_admin: { name: 'Administrator Demo', email: 'admin-demo@batiksync.local', phone: '6281234567890', waDaily: true, waMonthly: true, role: 'admin' },
  demo_pengguna: { name: 'Pengrajin Demo', email: 'pengguna-demo@batiksync.local', phone: '6281234567890', waDaily: true, waMonthly: true, role: 'pengguna' },
  demo_mitra: { name: 'Pemilik Usaha Demo', email: 'mitra-demo@batiksync.local', phone: '6281234567890', waDaily: true, waMonthly: true, role: 'mitra' }
};
function demoSeed() {
  const now = Date.now(), history = {}, activities = {};
  for (let i = 29; i >= 0; i--) {
    const t = now - i * 60000, c = +(134 + Math.sin(i / 3) * 3 + Math.cos(i / 5) * 1.4).toFixed(2);
    history['demo_' + i] = { temperatureC: c, temperatureF: +(c * 9 / 5 + 32).toFixed(2), status: 'normal', timestamp: t };
  }
  const today = new Date(); today.setHours(8, 30, 0, 0);
  for (let i = 0; i < 5; i++) {
    const start = today.getTime() - i * 86400000 + (i ? 0 : 0), end = start + (45 + i * 12) * 60000;
    activities['demo_' + i] = { start, end, status: 'done', pausedMs: 0, note: ['Pembuatan motif parang', 'Pola batik kawung', 'Pengisian isen-isen', 'Pembuatan motif flora', 'Penyelesaian pola kain'][i] };
  }
  return {
    users: DEMO_USERS,
    smartCanting: {
      latest: Object.values(history).at(-1),
      history,
      config: { powerW: 40 },
      dailyReports: {}, monthlyReports: {}
    },
    activities: { demo_admin: activities, demo_pengguna: activities, demo_mitra: activities }
  };
}
let DEMO_DATA = null;
function pathParts(p) { return String(p || '').split('/').filter(Boolean); }
function demoGet(path) { return pathParts(path).reduce((v,k) => v == null ? undefined : v[k], DEMO_DATA); }
function demoSet(path, value) {
  const parts = pathParts(path); if (!parts.length) { DEMO_DATA = value; return; }
  let node = DEMO_DATA; for (const k of parts.slice(0,-1)) node = node[k] || (node[k] = {});
  if (value === null) delete node[parts.at(-1)]; else node[parts.at(-1)] = value;
}
function demoRef(path) {
  let p = path || '';
  const ref = {
    once: async () => ({ val: () => structuredClone(demoGet(p) ?? null), exists: () => demoGet(p) != null }),
    on: (event, cb) => { const val = p === '.info/connected' ? true : demoGet(p) ?? null; cb({ val: () => structuredClone(val) }); },
    off: () => {},
    limitToLast: () => ref,
    child: key => demoRef([p,key].filter(Boolean).join('/')),
    set: async value => { demoSet(p, value); },
    update: async value => { const old = demoGet(p) || {}; demoSet(p, {...old,...value}); },
    remove: async () => demoSet(p, null),
    push: value => {
      const key = 'demo_' + Date.now() + '_' + Math.random().toString(36).slice(2,7);
      const child = demoRef([p,key].filter(Boolean).join('/'));
      if (value !== undefined) child.set(value);
      return child;
    }
  };
  return ref;
}
function chooseDemo() {
  const roles = `<div class="warn">Mode DEMO aktif: data suhu, aktivitas, dan laporan adalah simulasi, bukan data sensor asli.</div>
    <label for="demo-role">Lihat dashboard sebagai</label>
    <select id="demo-role"><option value="pengguna">Pengguna / Pengrajin</option><option value="mitra">Pemilik / Mitra</option><option value="admin">Admin</option></select>
    <button class="btn full" type="button" id="start-demo">Buka Dashboard Demo</button>
    <button class="link" type="button" onclick="authView('login')">Kembali ke login</button>`;
  const box = document.createElement('div');
  box.className = 'card authcard';
  box.innerHTML = `<div class="logo">${LOGO}</div>${muteBtn()}<h2>BATIKSYNC Demo</h2><small>Pratinjau dashboard tanpa Firebase</small>${roles}`;
  $('#root').innerHTML = `<div class="auth"><div class="brand"><h1>BATIKSYNC</h1><br><p><b>SMART IOT INTEGRATION FOR CONNECTED BATIK PRODUCTION</b></p><br><p>Pratinjau dashboard monitoring canting dan aktivitas produksi.</p></div></div>`;
  $('#root').firstElementChild.appendChild(box);
  $('#start-demo').onclick = () => startDemo($('#demo-role').value);
}
function startDemo(role) {
  DEMO = true; DEMO_DATA = demoSeed(); db = { ref: demoRef };
  const uid = 'demo_' + role, profile = DEMO_USERS[uid];
  snd.ok();
  boot({ uid, email: profile.email, displayName: profile.name });
}
const S = { user: null, profile: null, viewUid: null, users: {}, cfg: {}, page: 'dashboard', upd: null, registering: false };
let L = null, H30 = [], HALL = null, charts = {}, conn = false, tick = null, offs = [];

const errTxt = e => ({ 'auth/invalid-credential': 'Email atau kata sandi salah.', 'auth/wrong-password': 'Email atau kata sandi salah.', 'auth/user-not-found': 'Akun tidak ditemukan.',
  'auth/email-already-in-use': 'Email sudah terdaftar.', 'auth/weak-password': 'Kata sandi minimal 8 karakter.', 'auth/invalid-email': 'Format email tidak valid.', 'auth/too-many-requests': 'Terlalu banyak percobaan. Coba lagi nanti.' }[e.code] || e.message);
const setMsg = (t, ok) => { const m = $('#msg'); if (m) { m.textContent = t; m.className = 'msg ' + (ok ? 'ok' : 'err'); } };
const LOGO = `<svg width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="29" fill="none" stroke="#bf9455" stroke-width="3"/><path d="M18 40a16 16 0 0 0 28 0" fill="none" stroke="#bf9455" stroke-width="3" stroke-linecap="round"/><path d="M26 34 44 18" stroke="#bf9455" stroke-width="4" stroke-linecap="round"/><ellipse cx="25" cy="35" rx="6" ry="4" fill="#bf9455" transform="rotate(-38 25 35)"/></svg>`;

/* ---------- Halaman autentikasi ---------- */
function authView(mode = 'login', role = 'pengguna') {
  clearAll(); const warn = CONFIGURED ? '' : '<div class="warn">Firebase belum dikonfigurasi. Mode Demo tetap bisa digunakan untuk melihat dashboard.</div>';
  const tabs = mode === 'lupa' ? '' : `<div class="tabs"><button type="button" class="${mode === 'login' ? 'on' : ''}" onclick="authView('login')">Masuk</button><button type="button" class="${mode === 'daftar' ? 'on' : ''}" onclick="authView('daftar')">Daftar</button></div>`;
  let f;
  if (mode === 'login') f = `<label for="em">Email</label><input id="em" type="email" autocomplete="username" required><label for="pw">Kata sandi</label><input id="pw" type="password" autocomplete="current-password" required><button class="btn full" id="go">Masuk</button><button class="btn full demo-btn" type="button" onclick="chooseDemo()">Masuk sebagai Demo</button><div class="k demo-hint">Preview dashboard dengan data simulasi tanpa Firebase.</div><div class="auth-links"><button type="button" class="link" onclick="authView('lupa')">Lupa kata sandi?</button></div>`;
  else if (mode === 'lupa') f = `<p>Masukkan email akun Anda. Tautan reset kata sandi akan dikirim.</p><label for="em">Email</label><input id="em" type="email" required><button class="btn full" id="go">Kirim tautan reset</button><div class="auth-links"><button type="button" class="link" onclick="authView('login')">Kembali ke login</button></div>`;
  else f = `<label>Daftar sebagai</label>
    <label class="role ${role === 'pengguna' ? 'on' : ''}"><input type="radio" name="rl" value="pengguna" ${role === 'pengguna' ? 'checked' : ''}><span><b>Pengguna</b><small>Pengrajin, peserta pelatihan, siswa PKL</small></span></label>
    <label class="role ${role === 'mitra' ? 'on' : ''}"><input type="radio" name="rl" value="mitra" ${role === 'mitra' ? 'checked' : ''}><span><b>Pemilik/Mitra</b><small>Pantau performa dan ringkasan usaha</small></span></label>
    <label for="nm">Nama lengkap</label><input id="nm" autocomplete="name" required>
    <label for="ph">Nomor WhatsApp</label><input id="ph" type="tel" inputmode="tel" placeholder="Contoh: 081234567890" required><small class="field-hint">Gunakan nomor aktif yang terhubung ke WhatsApp.</small>
    <label for="em">Email</label><input id="em" type="email" autocomplete="email" required><label for="pw">Kata sandi</label><input id="pw" type="password" minlength="8" placeholder="Minimal 8 karakter" required>
    <label class="consent"><input id="waok" type="checkbox" checked><span>Saya bersedia menerima / membuka ringkasan laporan melalui WhatsApp.</span></label>
    <button class="btn full" id="go">Daftar sebagai ${role === 'mitra' ? 'pemilik/mitra' : 'pengguna'}</button>`;
  $('#root').innerHTML = `<div class="auth"><div class="brand"><div class="brand-mark">BATIKSYNC</div><div class="brand-rule"></div><p class="brand-kicker">SMART IOT INTEGRATION FOR<br>CONNECTED BATIK PRODUCTION</p><p class="brand-copy">Pantau suhu malam canting, kelola aktivitas produksi, dan bagikan laporan dalam satu dashboard.</p><div class="brand-stamp">✦ &nbsp; SMART CANTING &nbsp; ✦</div></div>
  <div class="card authcard"><div class="logo">${LOGO}</div>${muteBtn()}<h2>Smart Canting</h2><small>Suhu ideal malam ${C.idealMin}–${C.idealMax} °C</small>${warn}${tabs}<form id="af">${f}</form><div class="msg" id="msg" role="status"></div><div class="auth-foot">BATIKSYNC · Connected Batik Production</div></div><div class="batik-orb orb-one"></div><div class="batik-orb orb-two"></div></div>`;
  document.querySelectorAll('input[name=rl]').forEach(r => r.onchange = () => authView('daftar', r.value));
  $('#af').onsubmit = async e => { e.preventDefault(); if (!CONFIGURED) return setMsg('Firebase belum dikonfigurasi. Gunakan Masuk sebagai Demo untuk melihat dashboard.'); $('#go').disabled = true;
    try {
      const em = $('#em').value.trim();
      if (mode === 'login') { snd.login(); await auth.signInWithEmailAndPassword(em, $('#pw').value); }
      else if (mode === 'lupa') { await auth.sendPasswordResetEmail(em); snd.ok(); setMsg('Jika email terdaftar, tautan reset telah dikirim.', true); }
      else { snd.daftar(); const nm = $('#nm').value.trim(), phoneRaw = $('#ph').value.trim(), phone = normalizePhone(phoneRaw), rl = document.querySelector('input[name=rl]:checked').value;
        if (!phone) { setMsg('Nomor WhatsApp belum valid. Gunakan nomor dengan kode negara, misalnya 6281234567890.'); return; }
        S.registering = true; const cr = await auth.createUserWithEmailAndPassword(em, $('#pw').value);
        await db.ref('users/' + cr.user.uid).set({ name: nm, email: em, phone, waDaily: $('#waok').checked, waMonthly: $('#waok').checked, role: rl, createdAt: firebase.database.ServerValue.TIMESTAMP });
        S.registering = false; boot(cr.user); }
    } catch (x) { S.registering = false; setMsg(errTxt(x)); } finally { const g = $('#go'); if (g) g.disabled = false; } };
}
function normalizePhone(v) { let n = String(v || '').replace(/[^\d]/g, ''); if (n.startsWith('0')) n = '62' + n.slice(1); if (n.startsWith('8')) n = '62' + n; return /^62\d{8,13}$/.test(n) ? n : ''; }
if (CONFIGURED) auth.onAuthStateChanged(u => { if (S.registering) return; u ? boot(u) : (S.user = null, authView()); }); else authView();

async function boot(u) {
  const snap = await db.ref('users/' + u.uid).once('value'), pr = snap.val();
  if (!pr) { await auth.signOut(); authView(); return setMsg('Profil akun tidak ditemukan. Hubungi admin.'); }
  if (pr.role === 'device') { await auth.signOut(); authView(); return setMsg('Akun perangkat tidak dapat masuk ke dashboard.'); }
  S.user = u; S.profile = pr; S.viewUid = u.uid;
  const cs = await db.ref('smartCanting/config').once('value'); S.cfg = cs.val() || {};
  if (pr.role === 'admin') { const us = await db.ref('users').once('value'); S.users = us.val() || {}; }
  startLive(); go('dashboard');
}
function startLive() {
  clearLive();
  const a = db.ref('smartCanting/latest'), b = db.ref('smartCanting/history').limitToLast(30), c = db.ref('.info/connected');
  a.on('value', s => { L = s.val(); S.upd && S.upd(); }); b.on('value', s => { H30 = Object.values(s.val() || {}); S.upd && S.upd(); });
  c.on('value', s => { conn = !!s.val(); S.upd && S.upd(); });
  offs = [() => a.off(), () => b.off(), () => c.off()]; tick = setInterval(() => S.upd && S.upd(), 5000);
}
function clearLive() { offs.forEach(f => f()); offs = []; clearInterval(tick); }
function clearAll() { clearLive(); S.upd = null; Object.values(charts).forEach(c => c.destroy()); charts = {}; clearInterval(S.tm); }

/* ---------- Layout dengan sidebar ---------- */
const MENU = [['dashboard', 'Dashboard'], ['monitoring', 'Monitoring Suhu'], ['aktivitas', 'Aktivitas Produksi'], ['panduan', 'Panduan Membatik'], ['harian', 'Laporan Harian'], ['bulanan', 'Laporan Bulanan'], ['riwayat', 'Riwayat Laporan'], ['users', 'Manajemen Pengguna'], ['pengaturan', 'Pengaturan']];
const ROLE = { admin: 'Admin', pengguna: 'Pengguna', mitra: 'Pemilik/Mitra' };
function go(page) {
  if (page === 'users' && S.profile.role !== 'admin') page = 'dashboard';
  Object.values(charts).forEach(c => c.destroy()); charts = {}; clearInterval(S.tm); S.upd = null; S.page = page;
  const items = MENU.filter(m => m[0] !== 'users' || S.profile.role === 'admin').map(m => `<button class="${m[0] === page ? 'on' : ''}" onclick="go('${m[0]}')">${m[1]}</button>`).join('');
  $('#root').innerHTML = `<div class="app"><nav class="side"><div class="t">BATIKSYNC</div><div class="who">${esc(S.profile.name)}<br>${ROLE[S.profile.role]}${DEMO ? '<br><span class="demo-tag">● MODE DEMO</span>' : ''}</div>${items}<button onclick="logout()">Logout</button></nav><main id="main"></main></div>`;
  PAGES[page]();
}
async function logout() { snd.ok(); clearAll(); if (DEMO) { DEMO = false; db = null; DEMO_DATA = null; authView('login'); return; } await auth.signOut(); }

/* ---------- Data sensor ---------- */
function readState(l) {
  if (!l || typeof l.temperatureC !== 'number' || !isFinite(l.temperatureC)) return { ok: false, msg: 'Menunggu data sensor' };
  const st = String(l.status || '').toLowerCase(); if (['error', 'disconnected', 'fault', 'offline'].includes(st)) return { ok: false, msg: 'Sensor tidak tersedia (' + st + ')' };
  if (l.temperatureC === 0) return { ok: false, msg: 'Pembacaan 0 °C tidak dianggap valid. Periksa thermocouple dan sensor MAX6675.' };
  return { ok: true }; }
function liveHTML() {
  const r = readState(L), t = L && ts(L.timestamp), stale = t && Date.now() - t > C.staleSeconds * 1000;
  const fb = DEMO ? '<span class="pill wait">DATA SIMULASI · DEMO</span>' : (conn ? '<span class="pill">Firebase terhubung</span>' : '<span class="pill bad">Firebase terputus</span>');
  let big, sub, rng = '';
  if (r.ok) { const x = L.temperatureC, f = typeof L.temperatureF === 'number' ? L.temperatureF : x * 9 / 5 + 32; big = x.toFixed(2) + ' °C'; sub = f.toFixed(2) + ' °F';
    rng = `<span class="pill ${x >= C.idealMin && x <= C.idealMax ? '' : 'wait'}">${x < C.idealMin ? 'Di bawah rentang ideal' : x > C.idealMax ? 'Di atas rentang ideal' : 'Dalam rentang ideal'} (${C.idealMin}–${C.idealMax} °C)</span>`; }
  else { big = '—'; sub = esc(r.msg); }
  return `<div class="k">Suhu terbaru</div><div class="big">${big}</div><div class="k">${sub}</div><div class="row">${fb} ${rng} ${stale ? '<span class="pill bad">Data lama</span>' : ''}</div>
  <div class="k">Pembaruan: ${t ? fmt(t) : L && L.timestamp != null ? 'format timestamp tidak dikenali (' + esc(L.timestamp) + ')' : 'belum ada'}</div>
  <div class="grid" style="margin:12px 0 0"><div><div class="k">Status sensor</div><div class="v">${L && L.status ? esc(L.status) : 'belum tersedia'}</div></div><div><div class="k">Jumlah titik grafik</div><div class="v">${valid30().length}</div></div></div>`; }
const valid30 = () => H30.filter(x => typeof x.temperatureC === 'number' && x.temperatureC !== 0);
function chart(id, type, labels, sets) {
  if (charts[id]) charts[id].destroy(); const cv = document.getElementById(id); if (!cv) return;
  charts[id] = new Chart(cv, { type, data: { labels, datasets: sets.map((s, i) => ({ borderColor: i ? '#5c3d2e' : '#bf9455', backgroundColor: i ? '#5c3d2e55' : '#bf945599', tension: .25, spanGaps: false, ...s })) }, options: { responsive: true, maintainAspectRatio: false, animation: false } }); }
function tempChart(id) { const rows = H30.map(x => ({ t: ts(x.timestamp), c: typeof x.temperatureC === 'number' && x.temperatureC !== 0 ? x.temperatureC : null }));
  chart(id, 'line', rows.map((r, i) => r.t ? new Date(r.t).toLocaleTimeString('id-ID') : '#' + (i + 1)), [{ label: 'Suhu (°C)', data: rows.map(r => r.c) }]); }
const statsOf = arr => { const v = arr.filter(x => typeof x === 'number' && x !== 0); return v.length ? { min: Math.min(...v), max: Math.max(...v), avg: v.reduce((a, b) => a + b, 0) / v.length, n: v.length } : null; };
const statCards = s => s ? `<div class="grid"><div class="card"><div class="k">Minimum</div><div class="v">${n1(s.min)} °C</div></div><div class="card"><div class="k">Maksimum</div><div class="v">${n1(s.max)} °C</div></div><div class="card"><div class="k">Rata-rata</div><div class="v">${n1(s.avg)} °C</div></div></div>` : '<p class="k">Belum ada data suhu valid untuk statistik.</p>';

/* ---------- Aktivitas ---------- */
const AREF = () => db.ref('activities/' + S.viewUid);
const dur = (a, now = Date.now()) => Math.max(0, (a.end || (a.status === 'paused' ? a.pauseStart : now)) - a.start - (a.pausedMs || 0));
async function loadActs() { const s = await AREF().once('value'); return Object.entries(s.val() || {}).map(([id, a]) => ({ id, ...a })).sort((a, b) => b.start - a.start); }
const kwhOf = ms => S.cfg.powerW > 0 ? ms / 3600000 * S.cfg.powerW / 1000 : null;
function userSel() { if (S.profile.role !== 'admin') return ''; return `<label class="k" for="usel">Lihat data akun</label><select id="usel" style="max-width:320px">${Object.entries(S.users).filter(([, u]) => u.role !== 'device').map(([id, u]) => `<option value="${id}" ${id === S.viewUid ? 'selected' : ''}>${esc(u.name)} (${ROLE[u.role] || u.role})</option>`).join('')}</select>`; }
function bindSel() { const s = $('#usel'); if (s) s.onchange = () => { S.viewUid = s.value; go(S.page); }; }

async function pageAktivitas() {
  const m = $('#main'); m.innerHTML = `<h2>Aktivitas Produksi</h2><p class="sub">${DEMO ? 'Mode demo: aktivitas disimpan sementara di browser selama sesi demo.' : 'Timer tersimpan di Firebase sehingga tetap berjalan setelah halaman dimuat ulang.'}</p>` + userSel() + '<div id="box">Memuat…</div>'; bindSel();
  const own = S.viewUid === S.user.uid, draw = async () => {
    const acts = await loadActs(), cur = acts.find(a => a.status === 'running' || a.status === 'paused');
    const ctl = !own ? '<p class="k">Anda melihat data akun lain (hanya baca).</p>' : cur
      ? `<div class="timer" id="tm">${hms(dur(cur))}</div><div class="k">Mulai ${fmt(cur.start)} · ${cur.status === 'paused' ? 'DIJEDA' : 'berjalan'}</div><label for="nt">Catatan aktivitas</label><textarea id="nt" rows="2">${esc(cur.note || '')}</textarea>
        <div class="row">${cur.status === 'running' ? '<button class="btn alt" id="bp">Jeda</button>' : '<button class="btn gold" id="br">Lanjutkan</button>'}<button class="btn" id="be">Akhiri aktivitas</button></div>`
      : '<div class="timer">00:00:00</div><div class="row"><button class="btn gold" id="bs">Mulai aktivitas</button></div>';
    const e = kwhOf(1) == null ? 'daya belum dikonfigurasi (Pengaturan)' : null;
    $('#box').innerHTML = `<div class="card">${ctl}</div><h3>Riwayat aktivitas</h3><div class="card tw"><table><tr><th>Mulai</th><th>Selesai</th><th>Durasi</th><th>Estimasi energi (kWh)</th><th>Catatan</th></tr>${acts.filter(a => a.end).map(a => `<tr><td>${fmt(a.start)}</td><td>${fmt(a.end)}</td><td>${hms(dur(a))}</td><td>${e || kwhOf(dur(a)).toFixed(3)}</td><td>${esc(a.note || '')}</td></tr>`).join('') || '<tr><td colspan="5">Belum ada aktivitas selesai.</td></tr>'}</table></div><p class="k">Energi adalah ESTIMASI = daya terkonfigurasi × durasi, bukan hasil pengukuran aktual.</p>`;
    const up = (o) => AREF().child(cur.id).update(o).then(draw), nt = () => ($('#nt') ? $('#nt').value : '');
    if ($('#bs')) $('#bs').onclick = () => { snd.ok(); AREF().push({ start: Date.now(), status: 'running', pausedMs: 0, note: '' }).then(draw); };
    if ($('#bp')) $('#bp').onclick = () => up({ status: 'paused', pauseStart: Date.now(), note: nt() });
    if ($('#br')) $('#br').onclick = () => up({ status: 'running', pausedMs: (cur.pausedMs || 0) + Date.now() - cur.pauseStart, pauseStart: null, note: nt() });
    if ($('#be')) $('#be').onclick = () => { snd.ok(); const n = Date.now(); up({ status: 'done', end: n, pausedMs: (cur.pausedMs || 0) + (cur.status === 'paused' ? n - cur.pauseStart : 0), pauseStart: null, note: nt() }); };
    clearInterval(S.tm); if (cur && cur.status === 'running') S.tm = setInterval(() => { const t = $('#tm'); if (t) t.textContent = hms(dur(cur)); }, 1000);
  }; draw();
}

/* ---------- Statistik laporan ---------- */
async function histAll() { if (!HALL) { const s = await db.ref('smartCanting/history').limitToLast(5000).once('value'); HALL = Object.values(s.val() || {}).map(x => ({ t: ts(x.timestamp), c: x.temperatureC })).filter(x => x.t && typeof x.c === 'number' && x.c !== 0); } return HALL; }
function makeStats(acts, Hs) {
  const s = { n: acts.length, days: new Set(acts.map(a => ymd(a.start))).size, dur: 0, first: null, last: null, sum: 0, cnt: 0, min: null, max: null, sq: 0, inr: 0, notes: [] };
  acts.forEach(a => { const d = dur(a); s.dur += d; s.first = s.first == null ? a.start : Math.min(s.first, a.start); s.last = s.last == null ? a.end : Math.max(s.last, a.end); if (a.note) s.notes.push(ymd(a.start) + ': ' + a.note);
    Hs.forEach(h => { if (h.t >= a.start && h.t <= a.end) { s.sum += h.c; s.sq += h.c * h.c; s.cnt++; s.min = s.min == null ? h.c : Math.min(s.min, h.c); s.max = s.max == null ? h.c : Math.max(s.max, h.c); if (h.c >= C.idealMin && h.c <= C.idealMax) s.inr++; } }); });
  s.kwh = kwhOf(s.dur); return s; }
const avg = s => s.cnt ? s.sum / s.cnt : null, sdv = s => s.cnt >= 5 ? Math.sqrt(Math.max(0, s.sq / s.cnt - avg(s) ** 2)) : null;
const rowsOf = s => [['Jumlah aktivitas', s.n], ['Hari aktif', s.days], ['Total durasi', hms(s.dur)], ['Mulai pertama', fmt(s.first)], ['Selesai terakhir', fmt(s.last)], ['Suhu rata-rata (°C)', n1(avg(s))], ['Suhu minimum (°C)', n1(s.min)], ['Suhu maksimum (°C)', n1(s.max)],
  ['Kestabilan: simpangan baku (°C)', sdv(s) == null ? 'data belum cukup' : n1(sdv(s))], ['Sampel dalam rentang ideal', s.cnt ? Math.round(s.inr / s.cnt * 100) + '%' : '—'], ['Jumlah sampel suhu', s.cnt],
  ['Estimasi energi (kWh, ESTIMASI)', s.kwh == null ? 'daya belum dikonfigurasi' : s.kwh.toFixed(3)], ['Catatan', s.notes.join(' | ') || '—']];
const sumTable = rows => `<div class="card tw"><table>${rows.map(r => `<tr><th>${esc(r[0])}</th><td style="white-space:normal">${esc(r[1])}</td></tr>`).join('')}</table></div>`;
function dl(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const csvCell = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
function exportCSV(rep) { const lines = [[rep.title], ...rep.rows]; if (rep.days) { lines.push([], ['Tanggal', 'Aktivitas', 'Durasi', 'Suhu rata-rata (°C)', 'Min', 'Maks', 'Energi estimasi (kWh)']); rep.days.forEach(d => lines.push(d)); }
  dl(rep.file + '.csv', new Blob(['\ufeff' + lines.map(r => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })); }
function exportPDF(rep) { const doc = new jspdf.jsPDF(), W = 180; let y = 18; doc.setFontSize(14); doc.text('BATIKSYNC – ' + rep.title, 14, y); y += 8; doc.setFontSize(10);
  const put = t => doc.splitTextToSize(t, W).forEach(l => { if (y > 280) { doc.addPage(); y = 16; } doc.text(l, 14, y); y += 5.5; });
  put('Akun: ' + rep.owner); rep.rows.forEach(r => put(r[0] + ': ' + r[1]));
  if (rep.days) { y += 3; put('Rekap harian (tanggal | aktivitas | durasi | rata-rata °C | min | maks | kWh estimasi)'); rep.days.forEach(d => put(d.join(' | '))); }
  put('Catatan: energi adalah estimasi dari daya terkonfigurasi, bukan pengukuran aktual.'); doc.save(rep.file + '.pdf'); }
const exportBar = k => `<div class="row"><button class="btn alt" id="x-csv">Ekspor CSV</button><button class="btn alt" id="x-pdf">Ekspor PDF</button>${k ? '<button class="btn gold" id="x-save">Simpan ke arsip</button>' : ''}</div>`;
function shareReportWhatsApp(rep) { const enabled = rep.type === 'harian' ? S.profile.waDaily !== false : S.profile.waMonthly !== false; if (!enabled) { alert('Pengiriman laporan jenis ini sedang dinonaktifkan. Aktifkan di Pengaturan.'); return; } const phone = normalizePhone(S.profile.phone); if (!phone) { alert('Nomor WhatsApp belum tersimpan atau tidak valid. Perbarui di Pengaturan.'); return; } const lines = [`*${rep.title}*`, `Nama: ${rep.owner}`, ...rep.rows.map(r => `${r[0]}: ${r[1]}`), '', 'Laporan dibuat dari BATIKSYNC. Energi merupakan estimasi, bukan pengukuran aktual.']; if (rep.days) { lines.push('', '*Rekap harian:*'); rep.days.forEach(d => lines.push(d.join(' | '))); } window.open(`https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener'); }

const ownerName = () => (S.users[S.viewUid] || S.profile).name;

async function reportPage(kind) {
  const day = kind === 'harian', m = $('#main'), now = new Date();
  m.innerHTML = `<h2>Laporan ${day ? 'Harian' : 'Bulanan'}</h2><p class="sub">Dihitung dari aktivitas yang sudah diakhiri. Aktivitas dihitung pada tanggal mulainya.</p>${userSel()}
  <div class="row">${day ? `<input type="date" id="pd" value="${ymd(now)}" style="max-width:200px">` : `<select id="pm" style="max-width:160px">${Array.from({ length: 12 }, (_, i) => `<option value="${i}" ${i === now.getMonth() ? 'selected' : ''}>${new Date(2000, i).toLocaleString('id-ID', { month: 'long' })}</option>`).join('')}</select><input type="number" id="py" value="${now.getFullYear()}" style="max-width:110px">`}</div><div id="out">Memuat…</div>`; bindSel();
  const run = async () => {
    const [acts, Hs] = await Promise.all([loadActs(), histAll()]), done = acts.filter(a => a.end);
    let period, sel, days = null; if (day) { period = $('#pd').value; sel = done.filter(a => ymd(a.start) === period); } else { period = $('#py').value + '-' + p2(+$('#pm').value + 1); sel = done.filter(a => ymd(a.start).startsWith(period)); }
    const st = makeStats(sel, Hs), rows = rowsOf(st);
    if (!day) { const ds = [...new Set(sel.map(a => ymd(a.start)))].sort(); const per = ds.map(d => ({ d, s: makeStats(sel.filter(a => ymd(a.start) === d), Hs) }));
      days = per.map(({ d, s }) => [d, s.n, hms(s.dur), n1(avg(s)), n1(s.min), n1(s.max), s.kwh == null ? '—' : s.kwh.toFixed(3)]); st.per = per; }
    const rep = { type: kind, period, title: 'Laporan ' + (day ? 'Harian ' : 'Bulanan ') + period, file: `BATIKSYNC_${kind}_${period}`, owner: ownerName(), rows, days, savedAt: Date.now() };
    $('#out').innerHTML = (st.n ? '' : '<p class="warn">Tidak ada aktivitas selesai pada periode ini.</p>') + sumTable(rows) + (days ? `<div class="card"><div class="chart"><canvas id="c1"></canvas></div></div><div class="card"><div class="chart"><canvas id="c2"></canvas></div></div><div class="card tw"><table><tr><th>Tanggal</th><th>Aktivitas</th><th>Durasi</th><th>Rata-rata °C</th><th>Min</th><th>Maks</th><th>kWh (estimasi)</th></tr>${days.map(d => `<tr>${d.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="7">Tidak ada data.</td></tr>'}</table></div>` : '') + exportBar(true) + '<div class="row"><button class="btn whatsapp" id="x-wa">Bagikan ke WhatsApp</button></div><div class="msg" id="msg"></div>';
    if (days) { chart('c1', 'bar', st.per.map(p => p.d.slice(8)), [{ label: 'Durasi penggunaan (jam)', data: st.per.map(p => +(p.s.dur / 3600000).toFixed(2)) }]); chart('c2', 'line', st.per.map(p => p.d.slice(8)), [{ label: 'Suhu rata-rata (°C)', data: st.per.map(p => avg(p.s) == null ? null : +avg(p.s).toFixed(1)) }]); }
    $('#x-csv').onclick = () => exportCSV(rep); $('#x-pdf').onclick = () => exportPDF(rep); $('#x-wa').onclick = () => shareReportWhatsApp(rep);
    $('#x-save').onclick = async () => { const ref = db.ref(`smartCanting/${day ? 'dailyReports' : 'monthlyReports'}/${S.viewUid}/${period}`); const ex = await ref.once('value');
      if (ex.exists() && !confirm('Laporan periode ini sudah ada di arsip. Ganti dengan versi terbaru? (Tidak akan dibuat ganda.)')) return;
      await ref.set(rep); snd.ok(); setMsg('Laporan tersimpan di arsip.', true); };
  };
  document.querySelectorAll('#pd,#pm,#py').forEach(i => i.onchange = run); run();
}
async function pageRiwayat() {
  const m = $('#main'); m.innerHTML = '<h2>Riwayat Laporan</h2><p class="sub">Snapshot laporan yang telah diarsipkan.</p>' + userSel() + '<div id="out">Memuat…</div>'; bindSel();
  const [d, mo] = await Promise.all(['dailyReports', 'monthlyReports'].map(k => db.ref(`smartCanting/${k}/${S.viewUid}`).once('value'))), list = [...Object.values(d.val() || {}), ...Object.values(mo.val() || {})].sort((a, b) => b.savedAt - a.savedAt); window._R = list;
  $('#out').innerHTML = `<div class="card tw"><table><tr><th>Laporan</th><th>Disimpan</th><th></th></tr>${list.map((r, i) => `<tr><td>${esc(r.title)}</td><td>${fmt(r.savedAt)}</td><td><button class="btn sm" onclick="openRep(${i})">Buka</button> <button class="btn sm alt" onclick="exportCSV(_R[${i}])">CSV</button> <button class="btn sm alt" onclick="exportPDF(_R[${i}])">PDF</button></td></tr>`).join('') || '<tr><td colspan="3">Belum ada laporan tersimpan.</td></tr>'}</table></div><div id="det"></div>`;
}
function openRep(i) { const r = _R[i]; $('#det').innerHTML = `<h3>${esc(r.title)}</h3>` + sumTable(r.rows) + (r.days ? `<div class="card tw"><table><tr><th>Tanggal</th><th>Aktivitas</th><th>Durasi</th><th>Rata-rata °C</th><th>Min</th><th>Maks</th><th>kWh</th></tr>${r.days.map(d => `<tr>${d.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>` : ''); }

/* ---------- Halaman lain ---------- */
const GUIDE = [
  ['Persiapan alat dan bahan', ['Siapkan canting listrik, kain mori, gawangan, dan malam batik.', 'Pastikan kabel dan colokan utuh serta kering.', 'Siapkan alas kerja dan lap.']],
  ['Persiapan malam dan pemanasan canting', ['Nyalakan canting dan tunggu malam mencair.', `Pantau suhu di dashboard; suhu ideal malam ${C.idealMin}–${C.idealMax} °C.`, 'Mulai membatik setelah suhu berada dalam rentang ideal.']],
  ['Molani', ['Buat pola dasar pada kain dengan pensil.', 'Pastikan kain terentang rata pada gawangan.']],
  ['Nglowongi', ['Toreh garis pola dengan malam secara perlahan dan konstan.', 'Tiup ujung canting bila malam terlalu cepat membeku, jangan menyentuh bagian panas.']],
  ['Iseni', ['Isi bidang pola dengan isen-isen (titik, garis, motif kecil).', 'Jaga suhu tetap dalam rentang ideal agar malam meresap rata.']],
  ['Penyelesaian proses membatik', ['Periksa seluruh goresan malam sebelum tahap pewarnaan.', 'Akhiri aktivitas di BATIKSYNC dan tulis catatan.']],
  ['Penyimpanan dan keselamatan', ['Matikan dan cabut canting setelah selesai; biarkan dingin sebelum disimpan.', 'Jangan tinggalkan canting menyala tanpa pengawasan; jauhkan dari anak-anak dan bahan mudah terbakar.', 'Malam panas dapat melukai kulit; gunakan celemek dan hati-hati.']]];
function pagePanduan() { const key = 'bs_guide_' + S.user.uid, done = JSON.parse(localStorage[key] || '{}'), total = GUIDE.reduce((a, g) => a + g[1].length, 0);
  const pct = () => Math.round(Object.values(done).filter(Boolean).length / total * 100);
  $('#main').innerHTML = `<h2>Panduan Membatik</h2><p class="sub">Centang langkah yang sudah dipahami. Progres tersimpan di perangkat ini.</p><div class="bar"><i id="pg" style="width:${pct()}%"></i></div>` +
    GUIDE.map((g, i) => `<div class="card step"><div class="n">${i + 1}</div><div><b>${g[0]}</b><ul>${g[1].map((t, j) => `<li><label><input type="checkbox" data-k="${i}-${j}" ${done[i + '-' + j] ? 'checked' : ''}>${esc(t)}</label></li>`).join('')}</ul></div></div>`).join('');
  document.querySelectorAll('[data-k]').forEach(c => c.onchange = () => { done[c.dataset.k] = c.checked; localStorage[key] = JSON.stringify(done); $('#pg').style.width = pct() + '%'; }); }

function pageDashboard() { const r = S.profile.role, m = $('#main');
  m.innerHTML = `<h2>Halo, ${esc(S.profile.name)}</h2><p class="sub">${ROLE[r]} · ringkasan Smart Canting ${DEMO ? '· <b>MODE DEMO — seluruh data adalah simulasi</b>' : ''}</p><div class="card" id="live"></div><div id="st"></div><div class="card"><div class="chart"><canvas id="c0"></canvas></div></div><div id="dev"></div>`;
  S.upd = () => { $('#live').innerHTML = liveHTML(); $('#st').innerHTML = '<h3>Statistik 30 data terakhir</h3>' + statCards(statsOf(H30.map(x => x.temperatureC))); tempChart('c0'); }; S.upd();
  if (r !== 'pengguna') histAll().then(h => { const s = statsOf(h.map(x => x.c)); $('#dev').innerHTML = '<h3>Statistik penggunaan perangkat</h3>' + (s ? statCards(s) + `<p class="k">Berdasarkan ${s.n} pembacaan valid terakhir (maks. 5000) di smartCanting/history.</p>` : '<p class="k">Belum ada data riwayat valid.</p>'); }); }
function pageMonitoring() { $('#main').innerHTML = `<h2>Monitoring Suhu</h2><p class="sub">${DEMO ? 'Data simulasi untuk pratinjau, bukan pembacaan sensor aktual.' : 'Real-time dari smartCanting/latest dan smartCanting/history.'}</p><div class="card" id="live"></div><div id="st"></div><div class="card"><div class="chart"><canvas id="c0"></canvas></div></div><h3>Riwayat suhu</h3><div class="card tw" id="hist"></div>`;
  S.upd = () => { $('#live').innerHTML = liveHTML(); $('#st').innerHTML = statCards(statsOf(H30.map(x => x.temperatureC))); tempChart('c0');
    $('#hist').innerHTML = `<table><tr><th>Waktu</th><th>°C</th><th>°F</th><th>Status</th></tr>${H30.slice().reverse().map(x => `<tr><td>${x.timestamp != null && ts(x.timestamp) ? fmt(ts(x.timestamp)) : esc(x.timestamp ?? '—')}</td><td>${typeof x.temperatureC === 'number' && x.temperatureC !== 0 ? x.temperatureC.toFixed(2) : '—'}</td><td>${typeof x.temperatureF === 'number' ? x.temperatureF.toFixed(2) : '—'}</td><td>${esc(x.status ?? '—')}</td></tr>`).join('') || '<tr><td colspan="4">Belum ada riwayat.</td></tr>'}</table>`; }; S.upd(); }

function pageUsers() { const m = $('#main'), draw = () => { m.innerHTML = '<h2>Manajemen Pengguna</h2><p class="sub">Admin dibuat manual lewat Firebase Console (lihat README). Akun “device” dipakai ESP32 untuk menulis data.</p><div class="card tw"><table><tr><th>Nama</th><th>Email</th><th>Role</th><th></th></tr>' +
    Object.entries(S.users).map(([id, u]) => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td><select data-r="${id}" ${id === S.user.uid ? 'disabled' : ''}>${['pengguna', 'mitra', 'admin', 'device'].map(r => `<option ${u.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select></td><td>${id === S.user.uid ? '' : `<button class="btn sm alt" data-d="${id}">Hapus profil</button>`}</td></tr>`).join('') + '</table></div><p class="k">“Hapus profil” menghapus akses ke aplikasi; akun login tetap ada di Firebase Authentication dan dihapus lewat Console.</p>';
    document.querySelectorAll('[data-r]').forEach(s => s.onchange = async () => { await db.ref('users/' + s.dataset.r + '/role').set(s.value); S.users[s.dataset.r].role = s.value; snd.ok(); });
    document.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { if (confirm('Hapus profil pengguna ini?')) { await db.ref('users/' + b.dataset.d).remove(); delete S.users[b.dataset.d]; draw(); } }); }; draw(); }

function pagePengaturan() { const adm = S.profile.role === 'admin';
  $('#main').innerHTML = `<h2>Pengaturan</h2><div class="card"><b>Profil akun</b><p class="k">${esc(S.profile.name)} · ${ROLE[S.profile.role]}<br>${esc(S.profile.email)}</p>
  <label for="profile-phone">Nomor WhatsApp</label><input id="profile-phone" type="tel" value="${esc(S.profile.phone || '')}" placeholder="6281234567890">
  <div class="pref-row"><label><input id="pref-daily" type="checkbox" ${S.profile.waDaily !== false ? 'checked' : ''}> Laporan harian melalui WhatsApp</label><label><input id="pref-monthly" type="checkbox" ${S.profile.waMonthly !== false ? 'checked' : ''}> Laporan bulanan melalui WhatsApp</label></div>
  <button class="btn full" id="save-profile">Simpan profil WhatsApp</button><div class="msg" id="profile-msg"></div>
  <div class="row"><button class="btn alt" onclick="toggleMute()">Suara: ${muted ? 'mati' : 'nyala'} (ubah)</button><button class="btn alt" id="rs">Kirim email reset kata sandi</button></div></div>
  <div class="card"><b>Konfigurasi sistem</b><p class="k">Rentang ideal ${C.idealMin}–${C.idealMax} °C diatur di firebase-config.js.</p><label for="pw">Daya canting (Watt) untuk estimasi energi</label><input id="pw" type="number" min="0" step="any" value="${S.cfg.powerW ?? ''}" ${adm ? '' : 'disabled'} placeholder="Isi sesuai spesifikasi canting Anda">${adm ? '<button class="btn full" id="sv">Simpan konfigurasi</button>' : '<p class="k">Hanya admin yang dapat mengubah.</p>'}<div class="msg" id="msg"></div></div>`;
  $('#save-profile').onclick = async () => { const phone = normalizePhone($('#profile-phone').value); if (!phone) { $('#profile-msg').textContent = 'Nomor WhatsApp tidak valid. Contoh: 6281234567890.'; return; }
    const patch = { phone, waDaily: $('#pref-daily').checked, waMonthly: $('#pref-monthly').checked }; await db.ref('users/' + S.user.uid).update(patch); Object.assign(S.profile, patch); snd.ok(); $('#profile-msg').textContent = 'Profil WhatsApp berhasil disimpan.'; };
  $('#rs').onclick = async () => { if (DEMO) { alert('Fitur reset kata sandi hanya tersedia pada akun Firebase asli.'); return; } await auth.sendPasswordResetEmail(S.profile.email); snd.ok(); alert('Email reset dikirim.'); };
  if (adm) $('#sv').onclick = async () => { const v = parseFloat($('#pw').value); if (!(v > 0)) return setMsg('Masukkan daya lebih dari 0.'); await db.ref('smartCanting/config/powerW').set(v); S.cfg.powerW = v; snd.ok(); setMsg('Tersimpan.', true); }; }

const PAGES = { dashboard: pageDashboard, monitoring: pageMonitoring, aktivitas: pageAktivitas, panduan: pagePanduan, harian: () => reportPage('harian'), bulanan: () => reportPage('bulanan'), riwayat: pageRiwayat, users: pageUsers, pengaturan: pagePengaturan };
