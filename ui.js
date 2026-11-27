/* Qorako’l Edu Center — telefon versiyasi: ko'rinish va oqimlar */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const som = x => Q.fmtMoney(x) + " so'm";
  const app = $('#app');
  const S = { stu: { q: '', grade: 0, arch: false }, att: { date: null }, pay: { month: null, gid: 0, tab: 'month' }, exp: { month: null, canc: false }, trials: { scope: 'upcoming' }, groups: { arch: false }, teachers: { arch: false } };
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ok */ } } };

  /* ---------- mavzu ---------- */
  function applyTheme(theme, accent) {
    theme = theme || 'light'; accent = Q.ACCENTS[accent] ? accent : "To'q ko'k";
    const dark = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    const root = document.documentElement; root.dataset.theme = dark ? 'dark' : 'light';
    const [l, d] = Q.ACCENTS[accent], on = h => { const n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#111827' : '#fff'; };
    root.style.setProperty('--ac-l', l); root.style.setProperty('--ac-d', d); root.style.setProperty('--on-l', on(l)); root.style.setProperty('--on-d', on(d));
    const mt = $('meta[name=theme-color]'); if (mt) mt.content = dark ? '#0f141c' : '#ffffff';
    ls.set('qec_prefs', JSON.stringify({ theme, accent }));
  }
  function loadPrefs() { try { const p = JSON.parse(ls.get('qec_prefs', '{}')); applyTheme(p.theme || 'light', p.accent); } catch (e) { applyTheme('light'); } }
  matchMedia('(prefers-color-scheme: dark)').addEventListener && matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { try { const p = JSON.parse(ls.get('qec_prefs', '{}')); if (p.theme === 'auto') applyTheme('auto', p.accent); } catch (e) { /* ok */ } });

  /* ---------- umumiy ---------- */
  const logoImg = () => '<img class="logo-day" src="assets/logo-day.png" alt="logo"><img class="logo-night" src="assets/logo-night.png" alt="logo">';
  let toastT;
  function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => t.className = '', bad ? 4200 : 2200); }
  const go = h => { if (location.hash === h) render(); else location.hash = h; };
  const money = x => Q.fmtMoney(x);
  const badge = (cls, txt) => `<span class="badge ${cls}">${esc(txt)}</span>`;
  const PAYB = { paid: ['ok', "To'langan"], debt: ['bad', 'Qarz'], partial: ['warn', 'Qisman'], wait: ['wait', 'Kutilmoqda'], free: ['wait', 'Bepul'] };
  const initials = fio => fio.split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  const empty = t => `<div class="empty">${t}</div>`;
  const opts = (arr, sel, blank) => (blank !== undefined ? `<option value="">${esc(blank)}</option>` : '') + arr.map(o => { const v = typeof o === 'object' ? o.v : o, t = typeof o === 'object' ? o.t : o; return `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(t)}</option>`; }).join('');
  const gradeOpts = sel => opts([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(n => ({ v: n, t: n + '-sinf' })), sel, 'Tanlang');
  const groupOpts = (sel, blank = 'Guruhsiz') => opts(Q.listGroups().map(g => ({ v: g.id, t: g.name + ' · ' + g.subject })), sel, blank);

  /* ---------- sheet / forms ---------- */
  function openSheet(title, html) {
    closeSheet(); const el = document.createElement('div'); el.className = 'sheet-wrap'; el.id = 'sheet';
    el.innerHTML = `<div class="sheet-bg" data-close></div><div class="sheet"><div class="sh-head"><b>${esc(title)}</b><button class="x" data-close aria-label="Yopish">✕</button></div><div class="sh-body">${html}</div></div>`;
    document.body.appendChild(el); document.body.classList.add('noscroll'); requestAnimationFrame(() => el.classList.add('in')); return el;
  }
  function closeSheet() { const el = $('#sheet'); if (el) el.remove(); document.body.classList.remove('noscroll'); }
  function fieldHTML(f) {
    const v = f.value == null ? '' : f.value, req = f.required ? ' required' : '', ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
    let inp;
    if (f.type === 'select') inp = `<select name="${f.name}"${req}>${opts(f.options, v, f.blank)}</select>`;
    else if (f.type === 'textarea') inp = `<textarea name="${f.name}" rows="${f.rows || 3}"${req}${ph}${f.minlength ? ` minlength="${f.minlength}"` : ''}>${esc(v)}</textarea>`;
    else if (f.type === 'chips') inp = `<div class="chips">${f.options.map(o => `<label class="chip"><input type="checkbox" name="${f.name}" value="${esc(o.v)}"${(f.value || []).map(String).includes(String(o.v)) ? ' checked' : ''}><span>${esc(o.t)}</span></label>`).join('')}</div>`;
    else inp = `<input name="${f.name}" type="${f.type || 'text'}" value="${esc(v)}"${req}${ph}${f.inputmode ? ` inputmode="${f.inputmode}"` : ''}${f.autocomplete ? ` autocomplete="${f.autocomplete}"` : ' autocomplete="off"'}${f.minlength ? ` minlength="${f.minlength}"` : ''}>`;
    return `<div class="fld${f.half ? ' half' : ''}"><label>${esc(f.label)}</label>${inp}${f.hint ? `<small class="muted">${esc(f.hint)}</small>` : ''}</div>`;
  }
  function openForm({ title, fields, ok = 'Saqlash', danger, onSubmit, intro, extra = '' }) {
    const el = openSheet(title, `${intro ? `<p class="muted sh-intro">${intro}</p>` : ''}<form novalidate><div class="grid">${fields.map(fieldHTML).join('')}</div><div class="err" id="ferr"></div>${extra}<button class="btn ${danger ? 'danger' : 'pri'} wide" type="submit">${esc(ok)}</button></form>`);
    const form = $('form', el); const first = $('input:not([type=checkbox]),textarea,select', form); if (first && !/date|time/.test(first.type)) setTimeout(() => first.focus(), 250);
    form.addEventListener('submit', async e => {
      e.preventDefault(); const fd = new FormData(form), v = {};
      for (const f of fields) v[f.name] = f.type === 'chips' ? fd.getAll(f.name) : (fd.get(f.name) == null ? '' : String(fd.get(f.name)));
      const btn = $('button[type=submit]', form); btn.disabled = true;
      try { const r = await onSubmit(v); if (r !== false) { closeSheet(); render(); } else btn.disabled = false; }
      catch (err) { $('#ferr', el).textContent = err.message || String(err); btn.disabled = false; }
    });
    return el;
  }
  function askReason(title, intro, fn) {
    openForm({ title, intro, ok: "O'chirish", danger: true, fields: [{ name: 'reason', label: 'Sabab (majburiy, kamida 5 belgi)', type: 'textarea', required: true, minlength: Q.MIN_REASON, ph: 'Nima uchun o‘chirilmoqda?' }], onSubmit: v => { fn(v.reason); toast("O'chirildi"); } });
  }
  function confirmBox(title, text, ok, fn, danger) {
    openSheet(title, `<p>${text}</p><div class="row2"><button class="btn" data-close>Bekor qilish</button><button class="btn ${danger ? 'danger' : 'pri'}" id="cfok">${esc(ok)}</button></div>`);
    $('#cfok').onclick = async () => { try { await fn(); closeSheet(); } catch (e) { closeSheet(); toast(e.message, true); } };
  }
  const guard = fn => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message || String(e), true); } };

  /* ---------- marshrutlash ---------- */
  const NAV = [['home', 'Bosh', '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'],
    ['students', "O'quvchilar", '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.6.2 4.5 2 4.5 5"/>'],
    ['att', 'Davomat', '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M8 13l3 3 5-6"/>'],
    ['pay', "To'lovlar", '<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><path d="M2.5 10h19M6.5 15h4"/>'],
    ['more', 'Yana', '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>']];
  const TITLES = { home: 'Bosh sahifa', students: "O'quvchilar", att: 'Davomat', pay: "To'lovlar", more: 'Yana', groups: 'Guruhlar va jadval', teachers: "O'qituvchilar", trials: 'Sinov darslari', exp: 'Xarajatlar', bot: 'Yordamchi', settings: 'Profil va sozlamalar', journal: 'Nazorat jurnali', student: "O'quvchi" };
  const MAIN = ['home', 'students', 'att', 'pay', 'more'];

  function render() {
    closeSheet();
    const u = Q.user();
    if (Q.needsSetup()) return viewSetup();
    if (!u) return viewLogin();
    const parts = (location.hash || '#/home').replace(/^#\//, '').split('/'), name = parts[0] || 'home';
    $('#shell').hidden = false; $('#auth').hidden = true;
    const V = { home: viewHome, students: viewStudents, student: viewStudent, att: viewAtt, pay: viewPay, more: viewMore, groups: viewGroups, teachers: viewTeachers, trials: viewTrials, exp: viewExp, bot: viewBot, settings: viewSettings, journal: viewJournal };
    const fn = V[name] || viewHome;
    const tab = MAIN.includes(name) ? name : (name === 'student' ? 'students' : 'more');
    $('#nav').innerHTML = NAV.map(([k, t, ic]) => `<a href="#/${k}" class="${k === tab ? 'on' : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ic}</svg><span>${t}</span></a>`).join('');
    $('#back').hidden = MAIN.includes(name); $('#ttl').textContent = TITLES[name] || '';
    const y = window.scrollY; app.className = 'view v-' + name;
    try { app.innerHTML = fn(parts.slice(1)) || ''; } catch (e) { console.error(e); app.innerHTML = `<div class="card"><b>Xatolik</b><p class="muted">${esc(e.message)}</p></div>`; }
    if (window._keepScroll) { window.scrollTo(0, y); window._keepScroll = false; } else window.scrollTo(0, 0);
    if (name === 'bot') { const l = $('#chatlog'); if (l) l.scrollTop = l.scrollHeight; }
  }
  window.addEventListener('hashchange', render);
  $('#back').addEventListener('click', () => { if (history.length > 1) history.back(); else go('#/more'); });

  /* ---------- kirish / boshlang'ich sozlash ---------- */
  function showAuth(html) { $('#shell').hidden = true; const a = $('#auth'); a.hidden = false; a.innerHTML = html; return a; }
  function viewLogin() {
    const rec = Q.recoveryInfo(), left = Q.attemptsLeft();
    const a = showAuth(`<div class="auth-card"><div class="auth-logo">${logoImg()}</div><h1>${esc(Q.APP_NAME)}</h1><p class="muted c">Boshqaruv tizimiga kirish</p>
      <form id="lf" novalidate><div class="fld"><label>Login</label><input name="login" autocomplete="username" autocapitalize="none" required></div>
      <div class="fld"><label>Parol</label><input name="pw" type="password" autocomplete="current-password" required></div>
      <label class="chk"><input type="checkbox" id="keep" ${ls.get('qec_keep', '1') === '1' ? 'checked' : ''}> Shu telefonda kirgan holda qolish</label>
      <div class="err" id="lerr"></div><button class="btn pri wide" type="submit">Kirish</button></form>
      ${rec ? `<div class="recover"><b>Esdan chiqdimi?</b><p>${Q.RECOVER_AFTER} marta noto‘g‘ri urinish bo‘ldi. Saqlangan ma'lumot:</p><p>Login: <code>${esc(rec.login)}</code><br>Parol: <code>${esc(rec.pw)}</code></p></div>` : (Q.failCount() ? `<p class="muted c small">Noto‘g‘ri urinishlar: ${Q.failCount()}. ${left} ta urinishdan keyin login va parol ko‘rsatiladi.</p>` : '')}
      <details class="restore-d"><summary>Zaxira faylidan tiklash</summary><p class="muted small">Kompyuterdagi yoki avval saqlangan <b>.db</b> faylni tanlang.</p><label class="btn wide filebtn">Fayl tanlash<input type="file" id="rfile" accept=".db,application/octet-stream,application/x-sqlite3,*/*" hidden></label></details></div>`);
    $('#lf', a).addEventListener('submit', async e => {
      e.preventDefault(); const fd = new FormData(e.target), btn = $('button', e.target); btn.disabled = true; ls.set('qec_keep', $('#keep').checked ? '1' : '0');
      const u = await Q.authenticate(fd.get('login') || '', fd.get('pw') || '');
      if (u) { applyTheme(u.theme, u.accent); ls.set('qec_session', $('#keep').checked ? '1' : '0'); location.hash = '#/home'; render(); }
      else { viewLogin(); $('#lerr').textContent = "Login yoki parol noto'g'ri."; }
    });
    wireRestoreInput(a);
  }
  function wireRestoreInput(root) {
    const inp = $('#rfile', root); if (!inp) return;
    inp.addEventListener('change', async () => { const f = inp.files[0]; if (!f) return; try { await Q.importBytes(await f.arrayBuffer()); ls.set('qec_session', '0'); toast('Zaxira tiklandi: ' + Q.counts().students + " ta o'quvchi. Endi kiring."); render(); } catch (e) { toast(e.message, true); } inp.value = ''; });
  }
  function viewSetup() {
    const a = showAuth(`<div class="auth-card"><div class="auth-logo">${logoImg()}</div><h1>${esc(Q.APP_NAME)}</h1><p class="muted c">Birinchi ishga tushirish</p>
      <form id="sf" novalidate><div class="fld"><label>Ismingiz</label><input name="name" placeholder="Masalan: Administrator" autocomplete="name"></div>
      <div class="fld"><label>Login (kamida 3 belgi)</label><input name="login" autocapitalize="none" autocomplete="username" required></div>
      <div class="fld"><label>Parol (kamida 6 belgi)</label><input name="pw" type="password" autocomplete="new-password" required></div>
      <div class="err" id="serr"></div><button class="btn pri wide" type="submit">Yangi hisob yaratish</button></form>
      <div class="or"><span>yoki</span></div>
      <p class="muted small c">Kompyuterdagi dasturdan olingan zaxira (.db) faylini shu yerga yuklasangiz, barcha ma'lumotlar telefonga o‘tadi.</p>
      <label class="btn wide filebtn">Zaxira faylidan tiklash<input type="file" id="rfile" accept=".db,application/octet-stream,application/x-sqlite3,*/*" hidden></label></div>`);
    $('#sf', a).addEventListener('submit', async e => {
      e.preventDefault(); const fd = new FormData(e.target);
      try { await Q.createAdmin(fd.get('name') || '', fd.get('login') || '', fd.get('pw') || ''); await Q.authenticate(fd.get('login'), fd.get('pw')); ls.set('qec_session', '1'); await Q.flush(); location.hash = '#/home'; render(); }
      catch (err) { $('#serr').textContent = err.message; }
    });
    wireRestoreInput(a);
  }

  /* ---------- bosh sahifa ---------- */
  function viewHome() {
    const s = Q.homeStats(), today = Q.todayISO(), plan = Q.dayPlan(today), tr = Q.listTrials('upcoming').slice(0, 4), u = Q.user();
    return `<div class="hello"><div><span class="muted">Salom,</span><b>${esc(u.name)}</b></div><span class="date">${Q.DAYS[Q.wd(today) - 1]}, ${Q.fmtDate(today)}</span></div>
      <div class="stats"><div class="stat"><span class="l">Tushum · ${Q.MONTHS[+s.month.slice(5) - 1]}</span><span class="v">${money(s.income)}</span></div>
      <div class="stat"><span class="l">Xarajat</span><span class="v">${money(s.expense)}</span></div>
      <div class="stat"><span class="l">Foyda</span><span class="v ${s.profit < 0 ? 'neg' : ''}">${money(s.profit)}</span></div>
      <a class="stat link" href="#/pay" data-tab="debt"><span class="l">Qarzdorlar</span><span class="v">${s.debtors} <small>ta</small></span><span class="s">${som(s.debtTotal)}</span></a>
      <a class="stat link" href="#/students"><span class="l">O'quvchilar</span><span class="v">${s.students}</span><span class="s">${s.groups} ta guruh</span></a>
      <div class="stat"><span class="l">Davomat (oy)</span><span class="v">${s.attPct == null ? '—' : s.attPct + '%'}</span></div></div>
      <div class="sec"><h3>Bugungi darslar</h3><a href="#/att">Davomat →</a></div>
      ${plan.length ? `<div class="list">${plan.map(x => `<a class="item" href="#/att/${x.g.id}/${today}"><div class="time">${esc(x.time || '')}</div><div class="mid"><b>${esc(x.g.name)}</b><span class="muted">${esc(x.g.teacher || '')}${x.movedIn ? ' · ko‘chirilgan' : ''}</span></div>${x.lesson ? badge(x.lesson.status === 'held' ? 'ok' : 'warn', Q.LESSON[x.lesson.status]) : (x.marked ? badge('ok', 'Davomat bor') : badge('wait', 'Kutilmoqda'))}</a>`).join('')}</div>` : empty("Bugun jadvalda dars yo'q")}
      <div class="sec"><h3>Yaqin sinov darslari</h3><a href="#/trials">Hammasi →</a></div>
      ${tr.length ? `<div class="list">${tr.map(t => `<a class="item" href="#/trials"><div class="time">${t.date === today ? 'Bugun' : Q.fmtDate(t.date).slice(0, 5)}<br><small>${esc(t.time)}</small></div><div class="mid"><b>${esc(t.fio)}</b><span class="muted">${esc(t.subject)} · ${t.grade}-sinf</span></div></a>`).join('')}</div>` : empty('Rejalashtirilgan sinov darsi yo‘q')}
      ${s.top.length ? `<div class="sec"><h3>Eng katta qarzlar</h3><a href="#/pay" data-tab="debt">Hammasi →</a></div><div class="list">${s.top.map(d => `<a class="item" href="#/student/${d.s.id}"><div class="av">${esc(initials(d.s.fio))}</div><div class="mid"><b>${esc(d.s.fio)}</b><span class="muted">${esc(d.gname)} · ${d.days} kun</span></div><b class="neg">${money(d.total)}</b></a>`).join('')}</div>` : ''}`;
  }

  /* ---------- o'quvchilar ---------- */
  function studentList() {
    const f = S.stu, rows = Q.listStudents({ grade: f.grade || 0, q: f.q, active: f.arch ? 0 : 1 }), debt = {}; Q.debtors().forEach(d => debt[d.s.id] = d.total);
    if (!rows.length) return empty(f.arch ? 'Arxiv bo‘sh' : "O'quvchi topilmadi");
    return `<div class="list">${rows.map(s => `<a class="item" href="#/student/${s.id}"><div class="av">${esc(initials(s.fio))}</div><div class="mid"><b>${esc(s.fio)}</b><span class="muted">${s.grade}-sinf · ${esc(s.gname || 'Guruhsiz')}</span></div>${debt[s.id] ? badge('bad', 'Qarz ' + money(debt[s.id])) : ''}</a>`).join('')}</div><p class="muted c small">${rows.length} ta</p>`;
  }
  function viewStudents() {
    const f = S.stu;
    return `<div class="toolbar"><input id="sq" type="search" placeholder="Qidirish: ism yoki telefon" value="${esc(f.q)}"><button class="btn pri" data-act="stu-add">+ Qo‘shish</button></div>
      <div class="pills"><button class="pill ${!f.grade ? 'on' : ''}" data-act="stu-grade" data-v="0">Hammasi</button>${[1, 2, 3, 4, 5].map(n => `<button class="pill ${f.grade === n ? 'on' : ''}" data-act="stu-grade" data-v="${n}">${n}-sinf</button>`).join('')}<button class="pill ${f.arch ? 'on' : ''}" data-act="stu-arch">Arxiv</button></div>
      <div id="slist">${studentList()}</div>`;
  }
  function studentForm(s) {
    const e = !!s;
    openForm({
      title: e ? "O'quvchini tahrirlash" : "Yangi o'quvchi", ok: e ? 'Saqlash' : "Qo'shish",
      fields: [{ name: 'fio', label: 'F.I.Sh.', value: e && s.fio, required: true, autocomplete: 'name' }, { name: 'phone', label: 'Telefon', type: 'tel', value: e ? Q.fmtPhone(s.phone) : '', ph: '90 123 45 67', required: true },
        { name: 'grade', label: 'Sinf', type: 'select', options: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(n => ({ v: n, t: n + '-sinf' })), blank: 'Tanlang', value: e ? s.grade : '', half: true },
        { name: 'group_id', label: 'Guruh', type: 'select', options: Q.listGroups().map(g => ({ v: g.id, t: g.name })), blank: 'Guruhsiz', value: e ? s.group_id : '', half: true },
        { name: 'pay_day', label: "To'lov kuni", type: 'number', inputmode: 'numeric', value: e ? s.pay_day : 1, half: true }, { name: 'fee', label: "Individual to'lov (ixtiyoriy)", inputmode: 'numeric', value: e && s.fee != null ? s.fee : '', hint: "Bo'sh qolsa guruh narxi olinadi", half: true },
        { name: 'joined', label: 'Qabul sanasi', type: 'date', value: e ? s.joined : Q.todayISO() }, { name: 'note', label: 'Izoh', type: 'textarea', rows: 2, value: e && s.note }],
      onSubmit: v => { const a = [v.fio, v.phone, v.grade, v.group_id, v.pay_day, v.fee, v.joined]; e ? Q.updateStudent(s.id, a, v.note) : Q.addStudent(a, v.note); toast('Saqlandi'); }
    });
  }
  function viewStudent([id]) {
    const s = Q.getStudent(+id); if (!s) return empty("O'quvchi topilmadi");
    const m = Q.todayISO().slice(0, 7), row = Q.monthRows(m).find(r => r.s.id === s.id), hist = Q.studentHistory(s.id), deb = Q.debtors().find(d => d.s.id === s.id);
    const fee = Q.feeOf(s, s.gfee);
    return `<div class="card prof"><div class="av lg">${esc(initials(s.fio))}</div><h2>${esc(s.fio)}</h2><p class="muted">${s.grade}-sinf · ${esc(s.gname || 'Guruhsiz')}${s.active ? '' : ' · <b>arxivda</b>'}</p>
      <div class="kv"><span>Telefon</span><a href="tel:${esc(s.phone)}">${esc(Q.fmtPhone(s.phone))}</a><span>Oylik to'lov</span><b>${som(fee)}${s.fee != null ? ' (individual)' : ''}</b><span>To'lov kuni</span><b>har oyning ${s.pay_day}-kuni</b><span>Qabul sanasi</span><b>${Q.fmtDate(s.joined)}</b>${row ? `<span>${Q.fmtMonth(m)}</span><span>${badge(PAYB[row.status][0], PAYB[row.status][1])} ${money(row.paid)} / ${money(row.fee)}</span>` : ''}${s.note ? `<span>Izoh</span><b>${esc(s.note)}</b>` : ''}</div>
      ${deb ? `<div class="warnbox">Jami qarz: <b>${som(deb.total)}</b> (${deb.months.map(o => Q.fmtMonth(o.month)).join(', ')})</div>` : ''}
      ${s.active ? `<div class="row3"><a class="btn" href="tel:${esc(s.phone)}">Qo'ng'iroq</a><button class="btn" data-act="stu-edit" data-id="${s.id}">Tahrirlash</button><button class="btn pri" data-act="pay-add" data-id="${s.id}">+ To'lov</button></div><button class="btn danger-o wide mt" data-act="stu-del" data-id="${s.id}">O'chirish (arxivga)</button>`
      : `<p class="muted small">Sabab: ${esc(s.del_reason || '')} (${esc((s.del_at || '').slice(0, 10))})</p><button class="btn pri wide" data-act="stu-restore" data-id="${s.id}">Tiklash</button>`}</div>
      <div class="sec"><h3>To'lovlar tarixi</h3></div>
      ${hist.length ? `<div class="list">${hist.map(p => `<div class="item"><div class="mid"><b>${Q.fmtMonth(p.month)}</b><span class="muted">${Q.fmtDate(p.paid_date)} · ${esc(p.method)}${p.note ? ' · ' + esc(p.note) : ''}</span></div><b>${money(p.amount)}</b><button class="x sm" data-act="pay-cancel" data-id="${p.id}" aria-label="O'chirish">✕</button></div>`).join('')}</div>` : empty("To'lov yo'q")}`;
  }
  function paymentForm(sid, month, amount) {
    const s = Q.getStudent(sid), row = month ? null : Q.monthRows(Q.todayISO().slice(0, 7)).find(r => r.s.id === sid);
    const months = Q.monthList(Q.addMonths(Q.todayISO().slice(0, 7), -5), Q.addMonths(Q.todayISO().slice(0, 7), 2));
    const m0 = month || Q.todayISO().slice(0, 7), r0 = Q.monthRows(m0).find(r => r.s.id === sid);
    openForm({ title: "To'lov — " + s.fio, ok: 'Qabul qilish', fields: [{ name: 'month', label: 'Qaysi oy uchun', type: 'select', options: months.map(m => ({ v: m, t: Q.fmtMonth(m) })), value: m0 },
      { name: 'amount', label: "Summa (so'm)", inputmode: 'numeric', value: amount != null ? amount : (r0 && r0.left ? r0.left : ''), required: true, ph: '300000' },
      { name: 'paid_date', label: "To'lov sanasi", type: 'date', value: Q.todayISO(), half: true }, { name: 'method', label: 'Usul', type: 'select', options: Q.METHODS, half: true }, { name: 'note', label: 'Izoh', value: '' }],
      onSubmit: v => { Q.addPayment(sid, v.month, v.amount, v.paid_date, v.method, v.note); toast("To'lov qabul qilindi"); } });
  }

  /* ---------- davomat ---------- */
  function viewAtt(p) {
    if (p[0]) return viewRoster(+p[0], p[1] || Q.todayISO());
    const d = S.att.date || Q.todayISO(), plan = Q.dayPlan(d), planIds = new Set(plan.map(x => x.g.id)), others = Q.listGroups().filter(g => !planIds.has(g.id));
    return `<div class="datebar"><button class="btn" data-act="att-day" data-v="-1">‹</button><input type="date" id="attd" value="${d}" max="${Q.todayISO()}"><button class="btn" data-act="att-day" data-v="1">›</button></div>
      <p class="c muted">${Q.DAYS[Q.wd(d) - 1]}, ${Q.fmtDate(d)}${d === Q.todayISO() ? ' · bugun' : ''}</p>
      ${plan.length ? `<div class="list">${plan.map(x => `<a class="item" href="#/att/${x.g.id}/${d}"><div class="time">${esc(x.time || '')}</div><div class="mid"><b>${esc(x.g.name)}</b><span class="muted">${esc(x.g.teacher || '')} · ${x.g.cnt != null ? '' : ''}${Q.roster(x.g.id, d).length} o'quvchi${x.movedIn ? ' · ko‘chirilgan' : ''}</span></div>${x.lesson && x.lesson.status !== 'held' ? badge('warn', Q.LESSON[x.lesson.status]) : x.marked ? badge('ok', 'Belgilangan') : badge('wait', 'Kutilmoqda')}</a>`).join('')}</div>` : empty('Bu kunga jadvalda dars yo‘q')}
      ${others.length ? `<div class="sec"><h3>Rejadan tashqari</h3></div><div class="list">${others.map(g => `<a class="item" href="#/att/${g.id}/${d}"><div class="mid"><b>${esc(g.name)}</b><span class="muted">${esc(g.subject)}</span></div><span class="muted">›</span></a>`).join('')}</div>` : ''}`;
  }
  function viewRoster(gid, date) {
    const g = Q.getGroup(gid); if (!g) return empty('Guruh topilmadi'); const ros = Q.roster(gid, date), les = Q.getLesson(gid, date), future = date > Q.todayISO();
    return `<div class="card"><b>${esc(g.name)}</b><p class="muted">${Q.DAYS[Q.wd(date) - 1]}, ${Q.fmtDate(date)} · ${esc(g.time_start || '')}${g.teacher ? ' · ' + esc(g.teacher) : ''}</p>
      ${les ? `<div class="warnbox">${Q.LESSON[les.status]}${les.status === 'moved' ? ' → ' + Q.fmtDate(les.new_date) + ' ' + les.new_time : ''}${les.reason ? ' — ' + esc(les.reason) : ''}</div>` : ''}
      <button class="btn wide" data-act="lesson" data-g="${gid}" data-d="${date}">Dars holati (o'tdi / ko'chirildi / bekor)</button></div>
      ${future ? '<div class="warnbox">Kelajak sanasiga davomat kiritib bo‘lmaydi.</div>' : ''}
      ${ros.length ? `<div class="sec"><h3>${ros.length} ta o'quvchi</h3><button class="link-btn" data-act="all-p">Hammasi keldi</button></div><div class="list" id="roster">${ros.map(r => `<div class="item rs" data-sid="${r.id}" data-st="${r.status || ''}"><div class="mid"><b>${esc(r.fio)}</b></div><div class="seg">${['p', 'a', 'e'].map(k => `<button type="button" class="${k}${r.status === k ? ' on' : ''}" data-act="mark" data-k="${k}">${{ p: 'Keldi', a: 'Kelmadi', e: 'Sababli' }[k]}</button>`).join('')}</div></div>`).join('')}</div>
      <button class="btn pri wide fixed" data-act="att-save" data-g="${gid}" data-d="${date}">Davomatni saqlash</button>` : empty("Guruhda bu sanaga o'quvchi yo'q")}`;
  }

  /* ---------- to'lovlar ---------- */
  function viewPay() {
    const f = S.pay; f.month = f.month || Q.todayISO().slice(0, 7); const gid = f.gid || 0;
    const tabs = `<div class="tabs"><button class="${f.tab === 'month' ? 'on' : ''}" data-act="pay-tab" data-v="month">Oy bo‘yicha</button><button class="${f.tab === 'debt' ? 'on' : ''}" data-act="pay-tab" data-v="debt">Qarzdorlar</button><button class="${f.tab === 'hist' ? 'on' : ''}" data-act="pay-tab" data-v="hist">Tarix</button></div>`;
    const gsel = `<select id="pgs" class="gsel">${opts(Q.listGroups().map(g => ({ v: g.id, t: g.name })), gid, 'Barcha guruhlar')}</select>`;
    const mbar = `<div class="datebar"><button class="btn" data-act="pay-mon" data-v="-1">‹</button><b class="mon">${Q.fmtMonth(f.month)}</b><button class="btn" data-act="pay-mon" data-v="1">›</button></div>`;
    if (f.tab === 'debt') {
      const d = Q.debtors(gid || null);
      return tabs + gsel + (d.length ? `<div class="card sum">Jami qarz: <b>${som(d.reduce((a, x) => a + x.total, 0))}</b> · ${d.length} ta</div><div class="list">${d.map(x => `<div class="item"><a class="mid" href="#/student/${x.s.id}"><b>${esc(x.s.fio)}</b><span class="muted">${esc(x.gname)} · ${x.months.map(o => Q.MONTHS[+o.month.slice(5) - 1]).join(', ')} · ${x.days} kun</span></a><b class="neg">${money(x.total)}</b><button class="btn sm pri" data-act="pay-add" data-id="${x.s.id}" data-m="${x.months[0].month}" data-a="${x.months[0].left}">+</button></div>`).join('')}</div>` : empty("Qarzdor yo'q 🎉"));
    }
    if (f.tab === 'hist') {
      const [d1, d2] = Q.monthRange(f.month), rows = Q.listPayments(d1, d2, { gid: gid || null }), tot = rows.reduce((a, r) => a + r.amount, 0);
      return tabs + mbar + gsel + `<div class="card sum">Tushum: <b>${som(tot)}</b> · ${rows.length} ta</div>` + (rows.length ? `<div class="list">${rows.map(p => `<div class="item"><div class="mid"><b>${esc(p.fio)}</b><span class="muted">${Q.fmtDate(p.paid_date)} · ${esc(p.method)} · ${Q.fmtMonth(p.month)}</span></div><b>${money(p.amount)}</b><button class="x sm" data-act="pay-cancel" data-id="${p.id}" aria-label="O'chirish">✕</button></div>`).join('')}</div>` : empty("Bu oyda to'lov yo'q"));
    }
    const rows = Q.monthRows(f.month, gid || null), plan = rows.reduce((a, r) => a + r.fee, 0), got = rows.reduce((a, r) => a + Math.min(r.paid, r.fee), 0);
    return tabs + mbar + gsel + `<div class="card sum">Yig‘ildi: <b>${som(got)}</b> / ${som(plan)}<div class="bar"><i style="width:${plan ? Math.round(100 * got / plan) : 0}%"></i></div></div>` +
      (rows.length ? `<div class="list">${rows.map(r => `<div class="item" data-act="pay-add" data-id="${r.s.id}" data-m="${f.month}" data-a="${r.left || ''}"><div class="av">${esc(initials(r.s.fio))}</div><div class="mid"><b>${esc(r.s.fio)}</b><span class="muted">${r.s.gname ? esc(r.s.gname) + ' · ' : ''}muddat ${Q.fmtDate(r.due).slice(0, 5)}</span></div><div class="rt"><b>${money(r.paid)}</b><span class="muted">/ ${money(r.fee)}</span></div>${badge(PAYB[r.status][0], PAYB[r.status][1])}</div>`).join('')}</div>` : empty("O'quvchi yo'q"));
  }

  /* ---------- Yana ---------- */
  function viewMore() {
    const L = [['groups', 'Guruhlar va jadval', 'Guruhlar, kunlar, narxlar'], ['teachers', "O'qituvchilar", 'Ustozlar ro‘yxati'], ['trials', 'Sinov darslari', 'Yangi kelganlar uchun'], ['exp', 'Xarajatlar', 'Ijara, oylik, boshqalar'], ['bot', 'Yordamchi', 'Savol bering, eslatma qoldiring'], ['journal', 'Nazorat jurnali', 'Kim nima qilgani'], ['settings', 'Profil va sozlamalar', 'Login, mavzu, zaxira']];
    return `<div class="list menu">${L.map(([k, t, s]) => `<a class="item" href="#/${k}"><div class="mid"><b>${t}</b><span class="muted">${s}</span></div><span class="muted">›</span></a>`).join('')}</div>
      <button class="btn wide mt" data-act="logout">Chiqish</button><p class="muted c small mt">${esc(Q.APP_NAME)} · telefon versiyasi</p>`;
  }

  /* ---------- guruhlar ---------- */
  function groupForm(g) {
    const e = !!g;
    openForm({
      title: e ? 'Guruhni tahrirlash' : 'Yangi guruh', fields: [{ name: 'name', label: 'Guruh nomi', value: e && g.name, required: true, ph: 'Masalan: Matematika A' }, { name: 'subject', label: 'Fan', type: 'select', options: Q.SUBJECTS, value: e ? g.subject : '', blank: 'Tanlang', half: true },
        { name: 'teacher_id', label: "O'qituvchi", type: 'select', options: Q.teachersForSelect().map(t => ({ v: t.id, t: t.fio })), blank: 'Tanlanmagan', value: e ? g.teacher_id : '', half: true },
        { name: 'days', label: 'Dars kunlari', type: 'chips', options: Q.DAYS_SHORT.map((t, i) => ({ v: i + 1, t })), value: e ? (g.days || '').split(',') : [] },
        { name: 'ts', label: 'Boshlanishi', type: 'time', value: e && g.time_start, half: true }, { name: 'te', label: 'Tugashi', type: 'time', value: e && g.time_end, half: true },
        { name: 'room', label: 'Xona', value: e && g.room, half: true }, { name: 'fee', label: "Oylik to'lov (so'm)", inputmode: 'numeric', value: e ? g.fee : '', half: true }],
      onSubmit: v => { const a = [v.name, v.subject, v.teacher_id, v.days, v.ts, v.te, v.room, v.fee]; e ? Q.updateGroup(g.id, ...a) : Q.addGroup(...a); toast('Saqlandi'); }
    });
  }
  function viewGroups() {
    const arch = S.groups.arch, gs = Q.listGroups(false).filter(g => arch ? !g.active : g.active), sch = Q.schedule(), today = Q.wd(Q.todayISO());
    return `<div class="toolbar"><button class="btn pri" data-act="grp-add">+ Yangi guruh</button><button class="btn ${arch ? 'pri' : ''}" data-act="grp-arch">Arxiv</button></div>
      ${gs.length ? `<div class="list">${gs.map(g => `<div class="item col"><div class="rowh"><div class="mid"><b>${esc(g.name)}</b><span class="muted">${esc(g.subject)} · ${g.teacher ? esc(g.teacher) : "o'qituvchi yo'q"}</span></div><b>${money(g.fee)}</b></div>
        <div class="muted small">${Q.daysLabel(g.days) || '—'} · ${esc(g.time_start || '')}${g.time_end ? '–' + esc(g.time_end) : ''}${g.room ? ' · ' + esc(g.room) : ''} · ${g.cnt} o'quvchi</div>
        <div class="acts">${g.active ? `<button class="btn sm" data-act="grp-edit" data-id="${g.id}">Tahrirlash</button><button class="btn sm danger-o" data-act="grp-del" data-id="${g.id}">O'chirish</button>` : `<span class="muted small">Sabab: ${esc(g.del_reason || '')}</span><button class="btn sm pri" data-act="grp-restore" data-id="${g.id}">Tiklash</button>`}</div></div>`).join('')}</div>` : empty(arch ? 'Arxiv bo‘sh' : "Guruh yo'q. «Yangi guruh» tugmasini bosing.")}
      ${arch ? '' : `<div class="sec"><h3>Haftalik jadval</h3></div><div class="list">${[1, 2, 3, 4, 5, 6, 7].map(d => `<div class="item col"><b class="${d === today ? 'acc' : ''}">${Q.DAYS[d - 1]}</b>${sch[d].length ? sch[d].map(g => `<span class="muted small">${esc(g.time_start)} — ${esc(g.name)}</span>`).join('') : '<span class="muted small">dars yo‘q</span>'}</div>`).join('')}</div>`}`;
  }

  /* ---------- o'qituvchilar ---------- */
  function teacherForm(t) {
    const e = !!t;
    openForm({ title: e ? "O'qituvchini tahrirlash" : "Yangi o'qituvchi", fields: [{ name: 'fio', label: 'F.I.Sh.', value: e && t.fio, required: true }, { name: 'phone', label: 'Telefon', type: 'tel', value: e ? Q.fmtPhone(t.phone) : '', ph: '90 123 45 67' },
      { name: 'subjects', label: 'Fanlar', type: 'chips', options: Q.SUBJECTS.map(s => ({ v: s, t: s })), value: e ? (t.subjects || '').split(', ') : [] }, { name: 'note', label: 'Izoh', type: 'textarea', rows: 2, value: e && t.note }],
      onSubmit: v => { const a = [v.fio, v.phone, v.subjects, v.note]; e ? Q.updateTeacher(t.id, ...a) : Q.addTeacher(...a); toast('Saqlandi'); } });
  }
  function viewTeachers() {
    const arch = S.teachers.arch, rows = Q.listTeachers(arch ? 0 : 1);
    return `<div class="toolbar"><button class="btn pri" data-act="tch-add">+ Yangi o'qituvchi</button><button class="btn ${arch ? 'pri' : ''}" data-act="tch-arch">Arxiv</button></div>
      ${rows.length ? `<div class="list">${rows.map(x => `<div class="item col"><div class="rowh"><div class="av">${esc(initials(x.t.fio))}</div><div class="mid"><b>${esc(x.t.fio)}</b><span class="muted">${esc(x.t.subjects || '—')}</span></div>${x.t.phone ? `<a class="btn sm" href="tel:${esc(x.t.phone)}">📞</a>` : ''}</div>
        <div class="muted small">${x.groups.length ? esc(x.groups.join(', ')) : 'Guruhi yo‘q'} · ${x.studs} o'quvchi · shu oy ${x.lessons} dars</div>
        <div class="acts">${arch ? `<span class="muted small">Sabab: ${esc(x.t.del_reason || '')}</span><button class="btn sm pri" data-act="tch-restore" data-id="${x.t.id}">Tiklash</button>` : `<button class="btn sm" data-act="tch-edit" data-id="${x.t.id}">Tahrirlash</button><button class="btn sm danger-o" data-act="tch-del" data-id="${x.t.id}">O'chirish</button>`}</div></div>`).join('')}</div>` : empty(arch ? 'Arxiv bo‘sh' : "O'qituvchi yo'q")}`;
  }

  /* ---------- sinov darslari ---------- */
  function trialForm(t) {
    const e = !!t;
    openForm({ title: e ? 'Sinov darsini tahrirlash' : 'Yangi sinov darsi', fields: [{ name: 'fio', label: "O'quvchi F.I.Sh.", value: e && t.fio, required: true }, { name: 'phone', label: 'Telefon', type: 'tel', value: e ? Q.fmtPhone(t.phone) : '', ph: '90 123 45 67', required: true },
      { name: 'grade', label: 'Sinf', type: 'select', options: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(n => ({ v: n, t: n + '-sinf' })), blank: 'Tanlang', value: e ? t.grade : '', half: true }, { name: 'subject', label: 'Fan', type: 'select', options: Q.SUBJECTS, blank: 'Tanlang', value: e ? t.subject : '', half: true },
      { name: 'date', label: 'Sana', type: 'date', value: e ? t.date : Q.todayISO(), half: true }, { name: 'time', label: 'Soat', type: 'time', value: e ? t.time : '', half: true },
      { name: 'group_id', label: 'Guruh (ixtiyoriy)', type: 'select', options: Q.listGroups().map(g => ({ v: g.id, t: g.name })), blank: 'Tanlanmagan', value: e ? t.group_id : '' }, { name: 'note', label: 'Izoh', type: 'textarea', rows: 2, value: e && t.note }],
      onSubmit: v => { const a = [v.fio, v.phone, v.grade, v.subject, v.date, v.time, v.group_id, v.note]; e ? Q.updateTrial(t.id, ...a) : Q.addTrial(...a); toast('Saqlandi'); } });
  }
  function viewTrials() {
    const sc = S.trials.scope, rows = sc === 'arch' ? Q.listTrials('all', 0) : Q.listTrials(sc), today = Q.todayISO();
    const TB = { wait: 'wait', came: 'ok', absent: 'bad', joined: 'ok', declined: 'warn' };
    return `<div class="toolbar"><button class="btn pri" data-act="trl-add">+ Sinov darsi</button></div><div class="tabs"><button class="${sc === 'upcoming' ? 'on' : ''}" data-act="trl-scope" data-v="upcoming">Yaqin</button><button class="${sc === 'past' ? 'on' : ''}" data-act="trl-scope" data-v="past">O‘tgan</button><button class="${sc === 'arch' ? 'on' : ''}" data-act="trl-scope" data-v="arch">Arxiv</button></div>
      ${rows.length ? `<div class="list">${rows.map(t => `<div class="item col"><div class="rowh"><div class="time">${t.date === today ? 'Bugun' : Q.fmtDate(t.date).slice(0, 5)}<br><small>${esc(t.time)}</small></div><div class="mid"><b>${esc(t.fio)}</b><span class="muted">${esc(t.subject)} · ${t.grade}-sinf · ${esc(Q.fmtPhone(t.phone))}</span></div>${badge(TB[t.status], Q.TRIAL[t.status])}</div>${t.note ? `<div class="muted small">${esc(t.note)}</div>` : ''}
        <div class="acts">${!t.active ? `<span class="muted small">Sabab: ${esc(t.del_reason || '')}</span><button class="btn sm pri" data-act="trl-restore" data-id="${t.id}">Tiklash</button>` : `${t.status === 'wait' ? `<button class="btn sm" data-act="trl-st" data-id="${t.id}" data-v="came">Qatnashdi</button><button class="btn sm" data-act="trl-st" data-id="${t.id}" data-v="absent">Kelmadi</button>` : ''}${t.status !== 'joined' && t.status !== 'declined' ? `<button class="btn sm pri" data-act="trl-join" data-id="${t.id}">O'quvchi qilish</button>` : ''}${t.status !== 'joined' && t.status !== 'declined' ? `<button class="btn sm" data-act="trl-st" data-id="${t.id}" data-v="declined">Rad</button>` : ''}<a class="btn sm" href="tel:${esc(t.phone)}">📞</a><button class="btn sm" data-act="trl-edit" data-id="${t.id}">✎</button><button class="btn sm danger-o" data-act="trl-del" data-id="${t.id}">✕</button>`}</div></div>`).join('')}</div>` : empty('Yozuv yo‘q')}`;
  }

  /* ---------- xarajatlar ---------- */
  function viewExp() {
    const f = S.exp; f.month = f.month || Q.todayISO().slice(0, 7); const [d1, d2] = Q.monthRange(f.month), rows = Q.listExpenses(d1, d2, f.canc), tot = rows.reduce((a, r) => a + r.amount, 0), cat = {};
    rows.forEach(r => cat[r.category] = (cat[r.category] || 0) + r.amount);
    return `<div class="datebar"><button class="btn" data-act="exp-mon" data-v="-1">‹</button><b class="mon">${Q.fmtMonth(f.month)}</b><button class="btn" data-act="exp-mon" data-v="1">›</button></div>
      <div class="toolbar"><button class="btn pri" data-act="exp-add">+ Xarajat</button><button class="btn ${f.canc ? 'pri' : ''}" data-act="exp-canc">O‘chirilganlar</button></div>
      <div class="card sum">${f.canc ? "O'chirilgan" : 'Jami xarajat'}: <b>${som(tot)}</b>${!f.canc && Object.keys(cat).length ? `<div class="muted small mt">${Object.entries(cat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k)}: ${money(v)}`).join(' · ')}</div>` : ''}</div>
      ${rows.length ? `<div class="list">${rows.map(e => `<div class="item"><div class="mid"><b>${esc(e.category)}</b><span class="muted">${Q.fmtDate(e.date)}${e.gname ? ' · ' + esc(e.gname) : ''}${e.note ? ' · ' + esc(e.note) : ''}${f.canc ? ' · sabab: ' + esc(e.cancel_reason || '') : ''}</span></div><b>${money(e.amount)}</b>${f.canc ? '' : `<button class="x sm" data-act="exp-del" data-id="${e.id}" aria-label="O'chirish">✕</button>`}</div>`).join('')}</div>` : empty('Xarajat yo‘q')}`;
  }

  /* ---------- yordamchi ---------- */
  function viewBot() {
    const h = Q.chatHistory(30);
    return `<div class="chat"><div id="chatlog" class="chatlog">${h.length ? h.map(x => bubble(x.q, x.a)).join('') : `<div class="bubble bot"><p>Assalomu alaykum! Men tizimdagi ma'lumotlar bo‘yicha savollarga javob beraman va eslatmalarni eslab qolaman.</p></div>`}</div>
      <div class="chips-row">${Bot.EXAMPLES.map(x => `<button class="pill" data-act="bot-ex" data-q="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      <form class="chat-in" id="cf"><input name="q" placeholder="Savol yoki «Eslab qol: …»" autocomplete="off" enterkeyhint="send"><button class="btn pri" type="submit">Yuborish</button></form></div>`;
  }
  const bubble = (q, a) => `<div class="bubble me"><p>${esc(q)}</p></div><div class="bubble bot">${a}</div>`;
  function ask(q) {
    q = q.trim(); if (!q) return; let a; try { a = Bot.answer(q); } catch (e) { a = `<p>${esc(e.message)}</p>`; }
    try { Q.logChat(q, a); } catch (e) { /* ok */ }
    const l = $('#chatlog'); if (!l) return; l.insertAdjacentHTML('beforeend', bubble(q, a)); l.scrollTop = l.scrollHeight; $('#cf input').value = '';
  }

  /* ---------- jurnal ---------- */
  function viewJournal() {
    const t = Q.todayISO(), rows = Q.journal(Q.addDays(t, -60), t, 300);
    return rows.length ? `<div class="list">${rows.map(r => `<div class="item col"><div class="rowh"><b>${esc(r.action)}</b><span class="muted small">${esc((r.ts || '').slice(5, 16))}</span></div><span class="muted small">${esc(r.detail || '')}</span></div>`).join('')}</div>` : empty('Jurnal bo‘sh');
  }

  /* ---------- sozlamalar ---------- */
  function viewSettings() {
    const u = Q.user(), c = Q.counts(), p = JSON.parse(ls.get('qec_prefs', '{}')), size = Math.round(Q.dbSize() / 1024);
    return `<div class="card"><h3>Hisob</h3><p class="muted small">Login va parolni yangilash uchun joriy parolni kiriting.</p><button class="btn wide" data-act="acc-edit">Login / parol / ismni o‘zgartirish</button><p class="muted small mt">Joriy login: <b>${esc(u.login)}</b></p></div>
      <div class="card"><h3>Ko‘rinish</h3><div class="fld"><label>Mavzu</label><div class="pills">${[['light', 'Kunduzgi'], ['dark', 'Tungi'], ['auto', 'Avtomatik']].map(([k, t]) => `<button class="pill ${p.theme === k ? 'on' : ''}" data-act="theme" data-v="${k}">${t}</button>`).join('')}</div></div>
      <div class="fld"><label>Asosiy rang</label><div class="sw">${Object.entries(Q.ACCENTS).map(([k, [l]]) => `<button class="swatch ${p.accent === k ? 'on' : ''}" style="background:${l}" data-act="accent" data-v="${esc(k)}" aria-label="${esc(k)}"></button>`).join('')}</div></div><p class="muted small">Kunduzgi rejimda ko‘k, tungi rejimda oq logotip ko‘rinadi.</p></div>
      <div class="card"><h3>Zaxira nusxa</h3><p class="muted small">Bazada: ${c.students} ta o'quvchi, ${c.groups} ta guruh, ${c.payments} ta to'lov (${size} KB). Har kuni telefon ichida avtomatik nusxa olinadi (oxirgi 14 kun).</p>
      <button class="btn pri wide" data-act="bk-export">Zaxirani saqlash / yuborish (.db)</button>
      <p class="muted small">Faylni «Fayllar» ilovasiga, iCloud Drive yoki Telegram/pochtaga saqlang — telefon yo‘qolsa yoki Safari ma'lumoti tozalansa, shu fayldan tiklanadi. <b>Haftada bir marta</b> saqlab turing.</p>
      <label class="btn wide filebtn">Fayldan tiklash (.db)<input type="file" id="rfile2" accept=".db,application/octet-stream,application/x-sqlite3,*/*" hidden></label>
      <button class="btn wide mt" data-act="bk-auto">Telefon ichidagi avto-zaxiralar</button></div>
      <div class="card"><h3>Kompyuter bilan almashish</h3><p class="muted small">Kompyuterdagi dasturning zaxira fayli (.db) shu yerga tiklanadi va aksincha: bu yerdan saqlangan .db faylni kompyuter dasturida «Zaxiradan tiklash» orqali ochish mumkin. Ma'lumotlar o‘zi avtomatik almashmaydi.</p></div>
      <p class="muted c small">${esc(Q.APP_NAME)} · telefon versiyasi ${window.APP_VERSION}</p>`;
  }

  /* ---------- zaxira yordamchilari ---------- */
  async function exportBackup() {
    await Q.flush(); const d = new Date(Date.now() + 5 * 3600e3).toISOString(), name = `qec_${d.slice(0, 10).replace(/-/g, '')}_${d.slice(11, 16).replace(':', '')}.db`;
    const file = new File([Q.exportBytes()], name, { type: 'application/octet-stream' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast('Fayl yuklab olindi');
  }

  /* ---------- hodisalar (delegatsiya) ---------- */
  const A = {
    'stu-add': () => studentForm(), 'stu-edit': el => studentForm(Q.getStudent(+el.dataset.id)),
    'stu-grade': el => { S.stu.grade = +el.dataset.v; render(); }, 'stu-arch': () => { S.stu.arch = !S.stu.arch; render(); },
    'stu-del': el => askReason("O'quvchini o'chirish", "O'quvchi arxivga o'tadi, to'lov va davomat tarixi saqlanadi.", r => { Q.deleteStudent(+el.dataset.id, r); history.back(); }),
    'stu-restore': el => { Q.restoreStudent(+el.dataset.id); toast('Tiklandi'); render(); },
    'pay-add': el => paymentForm(+el.dataset.id, el.dataset.m, el.dataset.a ? +el.dataset.a : null),
    'pay-cancel': el => askReason("To'lovni o'chirish", "To'lov bekor qilinadi (jurnalda qoladi).", r => Q.cancelPayment(+el.dataset.id, r)),
    'pay-tab': el => { S.pay.tab = el.dataset.v; render(); }, 'pay-mon': el => { S.pay.month = Q.addMonths(S.pay.month, +el.dataset.v); render(); },
    'att-day': el => { const d = Q.addDays(S.att.date || Q.todayISO(), +el.dataset.v); if (d <= Q.todayISO()) { S.att.date = d; render(); } },
    'mark': el => { const row = el.closest('.rs'), k = el.dataset.k; row.dataset.st = row.dataset.st === k ? '' : k; $$('button', row).forEach(b => b.classList.toggle('on', b.dataset.k === row.dataset.st)); },
    'all-p': () => $$('.rs').forEach(r => { r.dataset.st = 'p'; $$('button', r).forEach(b => b.classList.toggle('on', b.dataset.k === 'p')); }),
    'att-save': guard(el => { const marks = {}; $$('.rs').forEach(r => { if (r.dataset.st) marks[r.dataset.sid] = r.dataset.st; }); if (!Object.keys(marks).length) throw new Error('Hech kim belgilanmagan'); const n = Q.saveAttendance(+el.dataset.g, el.dataset.d, marks); toast(`Saqlandi: keldi ${n.p}, kelmadi ${n.a}, sababli ${n.e}`); history.back(); }),
    'lesson': el => { const gid = +el.dataset.g, d = el.dataset.d, l = Q.getLesson(gid, d), g = Q.getGroup(gid); openForm({ title: 'Dars holati', fields: [{ name: 'status', label: 'Holat', type: 'select', options: Object.entries(Q.LESSON).map(([v, t]) => ({ v, t })), value: l ? l.status : 'held' }, { name: 'nd', label: "Yangi sana (ko'chirilsa)", type: 'date', value: l && l.new_date, half: true }, { name: 'nt', label: 'Yangi soat', type: 'time', value: (l && l.new_time) || g.time_start, half: true }, { name: 'reason', label: 'Sabab (o‘tmagan/ko‘chirilgan bo‘lsa majburiy)', type: 'textarea', rows: 2, value: l && l.reason }], onSubmit: v => { Q.setLesson(gid, d, v.status, v.nd, v.nt, v.reason); toast('Saqlandi'); } }); },
    'grp-add': () => groupForm(), 'grp-edit': el => groupForm(Q.getGroup(+el.dataset.id)), 'grp-arch': () => { S.groups.arch = !S.groups.arch; render(); },
    'grp-del': el => askReason('Guruhni o‘chirish', 'Guruhda faol o‘quvchi bo‘lmasligi kerak.', r => Q.deleteGroup(+el.dataset.id, r)), 'grp-restore': el => { Q.restoreGroup(+el.dataset.id); toast('Tiklandi'); render(); },
    'tch-add': () => teacherForm(), 'tch-edit': el => teacherForm(Q.one('SELECT * FROM teachers WHERE id=?', [+el.dataset.id])), 'tch-arch': () => { S.teachers.arch = !S.teachers.arch; render(); },
    'tch-del': el => askReason("O'qituvchini o'chirish", 'Faol guruhi bo‘lsa, avval guruhni boshqa ustozga o‘tkazing.', r => Q.deleteTeacher(+el.dataset.id, r)), 'tch-restore': el => { Q.restoreTeacher(+el.dataset.id); toast('Tiklandi'); render(); },
    'trl-add': () => trialForm(), 'trl-edit': el => trialForm(Q.one('SELECT * FROM trials WHERE id=?', [+el.dataset.id])), 'trl-scope': el => { S.trials.scope = el.dataset.v; render(); },
    'trl-st': guard(el => { Q.setTrialStatus(+el.dataset.id, el.dataset.v); toast('Holat yangilandi'); render(); }),
    'trl-del': el => askReason("Sinov darsini o'chirish", '', r => Q.deleteTrial(+el.dataset.id, r)), 'trl-restore': el => { Q.restoreTrial(+el.dataset.id); toast('Tiklandi'); render(); },
    'trl-join': el => { const id = +el.dataset.id, t = Q.one('SELECT * FROM trials WHERE id=?', [id]); openForm({ title: "O'quvchi qilish — " + t.fio, ok: "O'quvchi sifatida qo'shish", fields: [{ name: 'gid', label: 'Guruh', type: 'select', options: Q.listGroups().filter(g => g.subject === t.subject || !g.subject).map(g => ({ v: g.id, t: g.name })), blank: 'Guruhsiz', value: t.group_id }, { name: 'pd', label: "To'lov kuni", type: 'number', inputmode: 'numeric', value: 1, half: true }, { name: 'fee', label: "Individual to'lov", inputmode: 'numeric', half: true }, { name: 'joined', label: 'Qabul sanasi', type: 'date', value: Q.todayISO() }], onSubmit: v => { Q.trialToStudent(id, v.gid, v.pd, v.fee, v.joined); toast("O'quvchilar ro'yxatiga qo'shildi"); } }); },
    'exp-add': () => openForm({ title: 'Yangi xarajat', fields: [{ name: 'category', label: 'Turi', type: 'select', options: Q.EXPENSE_CATS, blank: 'Tanlang' }, { name: 'amount', label: "Summa (so'm)", inputmode: 'numeric', required: true }, { name: 'date', label: 'Sana', type: 'date', value: Q.todayISO(), half: true }, { name: 'gid', label: 'Guruh (ixtiyoriy)', type: 'select', options: Q.listGroups().map(g => ({ v: g.id, t: g.name })), blank: '—', half: true }, { name: 'note', label: 'Izoh', value: '' }], onSubmit: v => { Q.addExpense(v.date, v.category, v.amount, v.gid, v.note); toast('Saqlandi'); } }),
    'exp-del': el => askReason("Xarajatni o'chirish", '', r => Q.cancelExpense(+el.dataset.id, r)), 'exp-mon': el => { S.exp.month = Q.addMonths(S.exp.month, +el.dataset.v); render(); }, 'exp-canc': () => { S.exp.canc = !S.exp.canc; render(); },
    'bot-ex': el => ask(el.dataset.q),
    'logout': () => { Q.logout(); ls.set('qec_session', '0'); location.hash = '#/home'; render(); },
    'theme': el => { const p = JSON.parse(ls.get('qec_prefs', '{}')); applyTheme(el.dataset.v, p.accent); Q.setPrefs(el.dataset.v, p.accent || "To'q ko'k"); window._keepScroll = true; render(); },
    'accent': el => { const p = JSON.parse(ls.get('qec_prefs', '{}')); applyTheme(p.theme, el.dataset.v); Q.setPrefs(p.theme || 'light', el.dataset.v); window._keepScroll = true; render(); },
    'acc-edit': () => { const u = Q.user(); openForm({ title: 'Hisobni yangilash', fields: [{ name: 'name', label: 'Ism', value: u.name, required: true }, { name: 'login', label: 'Login', value: u.login, required: true, autocomplete: 'username' }, { name: 'npw', label: 'Yangi parol (o‘zgartirmasangiz bo‘sh qoldiring)', type: 'password', autocomplete: 'new-password' }, { name: 'cpw', label: 'Joriy parol (majburiy)', type: 'password', required: true, autocomplete: 'current-password' }], onSubmit: async v => { await Q.updateAccount(v.cpw, v.name, v.login, v.npw); toast('Hisob yangilandi'); } }); },
    'bk-export': guard(() => exportBackup()),
    'bk-auto': async () => { const ks = await Q.listAutoBackups(); openSheet('Avto-zaxiralar', ks.length ? `<div class="list">${ks.map(k => `<div class="item"><div class="mid"><b>${Q.fmtDate(k.slice(3))}</b><span class="muted">telefon ichida</span></div><button class="btn sm" data-act="bk-restore" data-k="${k}">Tiklash</button></div>`).join('')}</div>` : empty('Hali avto-zaxira yo‘q')); },
    'bk-restore': el => confirmBox('Zaxiradan tiklash', `${Q.fmtDate(el.dataset.k.slice(3))} sanasidagi nusxa tiklanadi. Hozirgi ma'lumot almashtiriladi (oldingi holat ham saqlab qo‘yiladi).`, 'Tiklash', async () => { await Q.restoreAuto(el.dataset.k); Q.resume(); toast('Tiklandi'); render(); }, true)
  };
  document.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { closeSheet(); return; }
    const t = e.target.closest('[data-act]'); if (t) { if (t.tagName === 'A' && !t.dataset.act) return; const fn = A[t.dataset.act]; if (fn) { e.preventDefault(); try { const r = fn(t); if (r && r.catch) r.catch(err => toast(err.message, true)); } catch (err) { toast(err.message, true); } } return; }
    const l = e.target.closest('a[data-tab]'); if (l) S.pay.tab = l.dataset.tab;
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'sq') { S.stu.q = e.target.value; $('#slist').innerHTML = studentList(); }
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'attd') { if (e.target.value && e.target.value <= Q.todayISO()) { S.att.date = e.target.value; render(); } }
    if (e.target.id === 'pgs') { S.pay.gid = +e.target.value; render(); }
    if (e.target.id === 'rfile2') { const f = e.target.files[0]; if (!f) return; confirmBox('Fayldan tiklash', `«${esc(f.name)}» faylidagi ma'lumot hozirgisini almashtiradi (oldingi holat telefonda saqlab qo‘yiladi). Davom etasizmi?`, 'Tiklash', async () => { await Q.importBytes(await f.arrayBuffer()); Q.resume(); toast('Tiklandi: ' + Q.counts().students + " ta o'quvchi"); render(); }, true); e.target.value = ''; }
  });
  document.addEventListener('submit', e => { if (e.target.id === 'cf') { e.preventDefault(); ask(new FormData(e.target).get('q') || ''); } });

  /* ---------- ishga tushirish ---------- */
  window.QEC = { render, S, go };
  (async function boot() {
    loadPrefs();
    try { await Q.init(); }
    catch (e) { $('#auth').hidden = false; $('#auth').innerHTML = `<div class="auth-card"><h1>Yuklanmadi</h1><p class="muted">${esc(e.message || e)}</p><button class="btn pri wide" onclick="location.reload()">Qayta urinish</button></div>`; return; }
    if (!Q.needsSetup() && ls.get('qec_session', '0') === '1' && ls.get('qec_keep', '1') === '1') { const u = Q.resume(); if (u) applyTheme(u.theme || JSON.parse(ls.get('qec_prefs', '{}')).theme, u.accent); }
    render(); document.body.classList.add('ready');
    Q.autoBackup().catch(() => { });
    const hide = () => { if (document.visibilityState === 'hidden') Q.flush().catch(() => { }); };
    document.addEventListener('visibilitychange', hide); window.addEventListener('pagehide', () => Q.flush().catch(() => { }));
  })();
})();
