/* Qorako’l Edu Center — telefon versiyasi: ma'lumotlar qatlami (SQLite brauzerda, sql.js).
   Baza sxemasi kompyuter versiyasi bilan bir xil, shuning uchun .db zaxira fayllari ikki tomonga ham o'tadi. */
(function () {
  'use strict';
  const Q = window.Q = {};
  Q.APP_NAME = 'Qorako’l Edu Center';
  Q.MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  Q.DAYS = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'];
  Q.DAYS_SHORT = ['Du', 'Se', 'Chor', 'Pay', 'Ju', 'Sha', 'Yak'];
  Q.EXPENSE_CATS = ['Ustoz oyligi', 'Ijara', 'Kommunal xizmatlar', "Kitob va o'quv materiallari", "Jihoz va ta'mirlash", 'Reklama', 'Boshqa'];
  Q.METHODS = ['Naqd', 'Karta', "O'tkazma"];
  Q.SUBJECTS = ['Ingliz tili', 'Matematika'];
  Q.ATT = { p: 'Keldi', a: 'Kelmadi', e: 'Sababli' };
  Q.LESSON = { held: "O'tkazildi", moved: "Ko'chirildi", cancelled: 'Bekor qilindi' };
  Q.TRIAL = { wait: 'Kutilmoqda', came: 'Qatnashdi', absent: 'Kelmadi', joined: "O'quvchi bo'ldi", declined: 'Rad etdi' };
  Q.MIN_REASON = 5;
  Q.RECOVER_AFTER = 10;
  Q.ACCENTS = {
    "To'q ko'k": ['#1f3a73', '#7ea6ff'], 'Oltin': ['#a67c00', '#e3b341'], "Ko'k": ['#2f6fed', '#6ea0ff'],
    'Yashil': ['#0f9d6b', '#34d399'], 'Firuza': ['#0a9bb5', '#38d0ea'], "To'q sariq": ['#e8791a', '#fb9a4b'],
    'Binafsha': ['#7c4dff', '#a78bfa'], 'Qizil': ['#d6453d', '#f87171']
  };

  /* ---------- sana / format ---------- */
  const nowMs = () => Date.now() + 5 * 3600e3;                       // O'zbekiston, UTC+5
  Q.todayISO = () => new Date(nowMs()).toISOString().slice(0, 10);
  Q.nowStr = () => new Date(nowMs()).toISOString().slice(0, 19).replace('T', ' ');
  const dOf = iso => new Date(iso + 'T00:00:00Z');
  Q.dOf = dOf;
  Q.addDays = (iso, n) => new Date(dOf(iso).getTime() + n * 864e5).toISOString().slice(0, 10);
  Q.wd = iso => dOf(iso).getUTCDay() || 7;
  Q.diffDays = (a, b) => Math.round((dOf(a) - dOf(b)) / 864e5);
  Q.fmtDate = iso => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : '';
  Q.fmtMoney = x => String(Math.round(x || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  Q.fmtMonth = m => { const [y, mm] = m.split('-'); const n = Q.MONTHS[+mm - 1]; return n[0].toUpperCase() + n.slice(1) + ' ' + y; };
  Q.addMonths = (m, n) => { const y = +m.slice(0, 4), mm = +m.slice(5, 7); const t = y * 12 + (mm - 1) + n; return String(Math.floor(t / 12)).padStart(4, '0') + '-' + String(t % 12 + 1).padStart(2, '0'); };
  Q.monthList = (a, b) => { const o = []; let m = a; while (m <= b) { o.push(m); m = Q.addMonths(m, 1); } return o; };
  Q.monthRange = m => { const y = +m.slice(0, 4), mm = +m.slice(5, 7); return [m + '-01', m + '-' + String(new Date(Date.UTC(y, mm, 0)).getUTCDate()).padStart(2, '0')]; };
  Q.weekRange = iso => { const a = Q.addDays(iso, -(Q.wd(iso) - 1)); return [a, Q.addDays(a, 6)]; };
  const dueDate = (month, pd) => { const last = +Q.monthRange(month)[1].slice(8); return month + '-' + String(Math.min(Math.max(pd || 1, 1), last)).padStart(2, '0'); };
  const dueFor = (s, month) => { const d = dueDate(month, s.pay_day); return month === s.joined.slice(0, 7) ? (d > s.joined ? d : s.joined) : d; };
  Q.daysLabel = s => (s || '').split(',').filter(x => /^\d$/.test(x.trim())).map(x => Q.DAYS_SHORT[+x - 1]).join(', ');
  Q.fmtPhone = p => { const d = String(p || '').replace(/\D/g, ''); return d.length === 12 && d.startsWith('998') ? `+998 ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}` : (p || ''); };
  Q.normPhone = t => {
    let d = String(t || '').replace(/\D/g, ''); if (d.length === 9) d = '998' + d;
    if (d.length !== 12 || !d.startsWith('998')) throw new Error("Telefon raqami noto'g'ri. Namuna: 90 123 45 67");
    return '+' + d;
  };
  Q.parseAmount = (t, allowZero) => {
    const s = String(t == null ? '' : t).replace(/[\s ]/g, '').replace(',', '.'); const v = parseFloat(s);
    if (!/^\d+(\.\d+)?$/.test(s) || isNaN(v)) throw new Error("Summa noto'g'ri kiritilgan: '" + t + "'");
    if (v < 0 || (v === 0 && !allowZero)) throw new Error("Summa noldan katta bo'lishi kerak");
    return Math.round(v);
  };
  Q.parseDate = t => {
    const s = String(t || '').trim(); let m;
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) { /* ok */ }
    else if ((m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/))) m = [0, m[3], m[2], m[1]];
    else throw new Error("Sana noto'g'ri. Namuna: 25.12.2026");
    const iso = m[1] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[3]).padStart(2, '0');
    const d = dOf(iso); if (isNaN(d) || d.toISOString().slice(0, 10) !== iso) throw new Error("Sana noto'g'ri. Namuna: 25.12.2026");
    return iso;
  };
  Q.parseTime = t => {
    const m = String(t || '').trim().match(/^(\d{1,2})[:.](\d{2})$/);
    if (!m || +m[1] > 23 || +m[2] > 59) throw new Error("Vaqt noto'g'ri. Namuna: 15:30");
    return String(+m[1]).padStart(2, '0') + ':' + m[2];
  };
  Q.needReason = t => {
    const s = String(t || '').replace(/\s+/g, ' ').trim();
    if (s.length < Q.MIN_REASON) throw new Error("O'chirish uchun izoh (sabab) yozing — kamida " + Q.MIN_REASON + " ta belgi. Izohsiz o'chirilmaydi.");
    return s.slice(0, 300);
  };
  const b64 = s => btoa(unescape(encodeURIComponent(s)));
  const unb64 = s => decodeURIComponent(escape(atob(s)));

  /* ---------- IndexedDB (bazaning o'zi va avto-zaxiralar telefonda saqlanadi) ---------- */
  let idbp;
  const idb = () => idbp || (idbp = new Promise((res, rej) => {
    const r = indexedDB.open('qec', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const idbTx = async (mode, fn) => { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('kv', mode); const out = fn(t.objectStore('kv')); t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined); t.onerror = () => rej(t.error); }); };
  const idbGet = k => idbTx('readonly', s => s.get(k));
  const idbSet = (k, v) => idbTx('readwrite', s => { s.put(v, k); });
  const idbDel = k => idbTx('readwrite', s => { s.delete(k); });
  const idbKeys = () => idbTx('readonly', s => s.getAllKeys());
  Q.idb = { get: idbGet, set: idbSet, del: idbDel, keys: idbKeys };

  /* ---------- baza ---------- */
  let SQL, db, saveT, user = null;
  const SCHEMA = `
    CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, role TEXT NOT NULL, name TEXT, login TEXT UNIQUE COLLATE NOCASE,
      salt TEXT, pw_hash TEXT, active INTEGER NOT NULL DEFAULT 1, theme TEXT DEFAULT 'light', accent TEXT DEFAULT 'Ko''k', scale TEXT DEFAULT 'O''rta');
    CREATE TABLE IF NOT EXISTS groups(id INTEGER PRIMARY KEY, name TEXT NOT NULL, grade INTEGER NOT NULL, subject TEXT DEFAULT '',
      teacher TEXT DEFAULT '', days TEXT DEFAULT '', time_start TEXT DEFAULT '', time_end TEXT DEFAULT '', room TEXT DEFAULT '',
      fee REAL NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS students(id INTEGER PRIMARY KEY, fio TEXT NOT NULL, phone TEXT NOT NULL, grade INTEGER NOT NULL,
      group_id INTEGER REFERENCES groups(id), pay_day INTEGER NOT NULL DEFAULT 1, fee REAL, joined TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1, note TEXT DEFAULT '', created_at TEXT);
    CREATE TABLE IF NOT EXISTS lessons(id INTEGER PRIMARY KEY, group_id INTEGER NOT NULL REFERENCES groups(id), date TEXT NOT NULL,
      status TEXT NOT NULL, new_date TEXT, new_time TEXT, reason TEXT DEFAULT '', by_name TEXT, updated_at TEXT, UNIQUE(group_id, date));
    CREATE TABLE IF NOT EXISTS attendance(id INTEGER PRIMARY KEY, student_id INTEGER NOT NULL REFERENCES students(id),
      group_id INTEGER NOT NULL REFERENCES groups(id), date TEXT NOT NULL, status TEXT NOT NULL, by_name TEXT, updated_at TEXT, UNIQUE(student_id, date));
    CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY, student_id INTEGER NOT NULL REFERENCES students(id),
      month TEXT NOT NULL, amount REAL NOT NULL, paid_date TEXT NOT NULL, method TEXT DEFAULT 'Naqd', note TEXT DEFAULT '',
      by_name TEXT, created_at TEXT, cancelled INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS expenses(id INTEGER PRIMARY KEY, date TEXT NOT NULL, category TEXT NOT NULL, amount REAL NOT NULL,
      group_id INTEGER REFERENCES groups(id), note TEXT DEFAULT '', by_name TEXT, created_at TEXT, cancelled INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, ts TEXT, user_id INTEGER, by_name TEXT, action TEXT, detail TEXT);
    CREATE TABLE IF NOT EXISTS teachers(id INTEGER PRIMARY KEY, fio TEXT NOT NULL, phone TEXT DEFAULT '', subjects TEXT DEFAULT '',
      note TEXT DEFAULT '', active INTEGER NOT NULL DEFAULT 1, del_reason TEXT DEFAULT '', del_at TEXT, created_at TEXT);
    CREATE TABLE IF NOT EXISTS trials(id INTEGER PRIMARY KEY, fio TEXT NOT NULL, phone TEXT NOT NULL, grade INTEGER NOT NULL,
      subject TEXT NOT NULL, date TEXT NOT NULL, time TEXT NOT NULL, group_id INTEGER REFERENCES groups(id), note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'wait', result_student_id INTEGER, created_at TEXT, by_name TEXT,
      active INTEGER NOT NULL DEFAULT 1, del_reason TEXT DEFAULT '', del_at TEXT);
    CREATE INDEX IF NOT EXISTS ix_trial ON trials(date, time);
    CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY, text TEXT NOT NULL, created_at TEXT, by_name TEXT,
      active INTEGER NOT NULL DEFAULT 1, del_reason TEXT DEFAULT '', del_at TEXT);
    CREATE TABLE IF NOT EXISTS chat_log(id INTEGER PRIMARY KEY, ts TEXT, q TEXT, a TEXT);
    CREATE INDEX IF NOT EXISTS ix_att ON attendance(group_id, date);
    CREATE INDEX IF NOT EXISTS ix_pay ON payments(student_id, month);
    CREATE INDEX IF NOT EXISTS ix_paydate ON payments(paid_date);
    CREATE INDEX IF NOT EXISTS ix_exp ON expenses(date);
    CREATE INDEX IF NOT EXISTS ix_audit ON audit(ts);`;
  const MIGR = [['students', 'del_reason', "TEXT DEFAULT ''"], ['students', 'del_at', 'TEXT'], ['groups', 'del_reason', "TEXT DEFAULT ''"],
    ['groups', 'del_at', 'TEXT'], ['groups', 'teacher_id', 'INTEGER'], ['payments', 'cancel_reason', "TEXT DEFAULT ''"],
    ['payments', 'cancel_at', 'TEXT'], ['expenses', 'cancel_reason', "TEXT DEFAULT ''"], ['expenses', 'cancel_at', 'TEXT']];

  const all = (sql, a = []) => { const st = db.prepare(sql); st.bind(a); const o = []; while (st.step()) o.push(st.getAsObject()); st.free(); return o; };
  const one = (sql, a) => all(sql, a)[0] || null;
  const val = (sql, a = []) => { const r = db.exec(sql, a)[0]; return r ? r.values[0][0] : null; };
  const run = (sql, a = []) => { db.run(sql, a); dirty(); };
  const dirty = () => { clearTimeout(saveT); saveT = setTimeout(Q.flush, 300); };
  Q.all = all; Q.one = one; Q.val = val;

  function ensureSchema() {
    db.exec(SCHEMA);
    for (const [t, c, ddl] of MIGR) {
      if (!all(`PRAGMA table_info(${t})`).some(r => r.name === c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${ddl}`);
    }
    // eski matnli o'qituvchilarni o'qituvchilar jadvaliga ko'chirish
    for (const g of all("SELECT id, teacher FROM groups WHERE (teacher_id IS NULL) AND teacher<>''")) {
      let t = one('SELECT id FROM teachers WHERE lower(fio)=lower(?)', [g.teacher]);
      if (!t) { db.run("INSERT INTO teachers(fio,subjects,created_at) VALUES(?,?,?)", [g.teacher, '', Q.nowStr()]); t = { id: val('SELECT last_insert_rowid()') }; }
      db.run('UPDATE groups SET teacher_id=? WHERE id=?', [t.id, g.id]);
    }
    // bitta foydalanuvchi: ortiqchalari o'chiriladi
    const us = all('SELECT id FROM users WHERE active=1 ORDER BY id');
    for (const u of us.slice(1)) db.run('UPDATE users SET active=0 WHERE id=?', [u.id]);
  }

  Q.init = async function () {
    SQL = await initSqlJs({ locateFile: f => 'vendor/' + f });
    const blob = await idbGet('db');
    db = blob ? new SQL.Database(blob) : new SQL.Database();
    ensureSchema();
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ok */ }
    if (blob) await Q.flush();
  };
  Q.flush = async () => { clearTimeout(saveT); await idbSet('db', db.export()); };
  Q.exportBytes = () => db.export();
  Q.dbSize = () => db.export().length;

  /* ---------- avto-zaxira (telefon ichida, har kuni; oxirgi 14 kun) ---------- */
  Q.autoBackup = async function () {
    if (!val('SELECT COUNT(*) FROM users') ) return;
    const key = 'bk_' + Q.todayISO();
    const keys = (await idbKeys()) || [];
    if (!keys.includes(key)) await idbSet(key, db.export());
    const bks = keys.filter(k => String(k).startsWith('bk_')).sort();
    if (!bks.includes(key)) bks.push(key);
    for (const k of bks.slice(0, Math.max(0, bks.length - 14))) await idbDel(k);
  };
  Q.listAutoBackups = async () => ((await idbKeys()) || []).filter(k => String(k).startsWith('bk_')).sort().reverse();
  Q.restoreAuto = async key => { const b = await idbGet(key); if (!b) throw new Error('Zaxira topilmadi'); await Q.importBytes(b); };

  const REQUIRED = ['users', 'students', 'groups', 'payments', 'attendance'];
  Q.importBytes = async function (buf) {
    let t, bad = null;
    try { t = new SQL.Database(new Uint8Array(buf)); } catch (e) { throw new Error('Bu fayl zaxira (.db) fayli emas'); }
    try {
      const names = t.exec("SELECT name FROM sqlite_master WHERE type='table'")[0];
      const have = names ? names.values.map(r => r[0]) : [];
      if (!REQUIRED.every(n => have.includes(n))) bad = 'Bu fayl Qorako’l Edu Center zaxirasi emas';
      else if (!t.exec('SELECT COUNT(*) FROM users')[0].values[0][0]) bad = "Zaxirada foydalanuvchi yo'q (bo'sh baza)";
    } catch (e) { bad = 'Bu fayl zaxira (.db) fayli emas'; }
    if (bad) { t.close(); throw new Error(bad); }
    if (db) { try { await idbSet('db_before_import', db.export()); } catch (e) { /* ok */ } }
    db = t; ensureSchema(); user = null; await Q.flush();
  };
  Q.counts = () => ({
    students: val('SELECT COUNT(*) FROM students WHERE active=1'), groups: val('SELECT COUNT(*) FROM groups WHERE active=1'),
    payments: val('SELECT COUNT(*) FROM payments WHERE cancelled=0')
  });

  /* ---------- meta / jurnal ---------- */
  const getMeta = (k, d) => { const r = one('SELECT v FROM meta WHERE k=?', [k]); return r ? r.v : d; };
  const setMeta = (k, v) => run('INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', [k, String(v)]);
  Q.getMeta = getMeta; Q.setMeta = setMeta;
  const by = () => user ? user.name : '';
  const log = (action, detail = '') => run('INSERT INTO audit(ts,user_id,by_name,action,detail) VALUES(?,?,?,?,?)', [Q.nowStr(), user ? user.id : null, by(), action, detail]);
  const need = () => { if (!user) throw new Error('Avval tizimga kiring'); };
  Q.journal = (d1, d2, limit = 300) => all("SELECT * FROM audit WHERE substr(ts,1,10)>=? AND substr(ts,1,10)<=? ORDER BY id DESC LIMIT ?", [d1, d2, limit]);

  /* ---------- kirish ---------- */
  const hex = u8 => Array.from(u8).map(b => b.toString(16).padStart(2, '0')).join('');
  const unhex = h => new Uint8Array((h.match(/../g) || []).map(x => parseInt(x, 16)));
  async function hashPw(pw, saltHex) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(saltHex), iterations: 150000 }, key, 256);
    return hex(new Uint8Array(bits));
  }
  const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)));
  const checkLogin = (login, pw, needPw = true) => {
    login = login.trim();
    if (login.length < 3) throw new Error('Login kamida 3 ta belgidan iborat bo‘lsin'.replace('‘', "'"));
    if ((needPw || pw) && pw.length < 6) throw new Error('Parol kamida 6 ta belgidan iborat bo‘lsin'.replace('‘', "'"));
    return login;
  };
  const saveRecovery = (l, p) => setMeta('recovery', b64(JSON.stringify({ l, p })));
  Q.needsSetup = () => !one('SELECT 1 FROM users WHERE active=1');
  Q.createAdmin = async (name, login, pw) => {
    if (!Q.needsSetup()) throw new Error('Foydalanuvchi allaqachon yaratilgan');
    login = checkLogin(login, pw); const salt = newSalt();
    run("INSERT INTO users(role,name,login,salt,pw_hash,accent) VALUES('admin',?,?,?,?,?)", [name.trim() || 'Administrator', login, salt, await hashPw(pw, salt), "To'q ko'k"]);
    saveRecovery(login, pw); setMeta('fail_count', 0);
  };
  Q.failCount = () => parseInt(getMeta('fail_count', '0'), 10) || 0;
  Q.attemptsLeft = () => Math.max(Q.RECOVER_AFTER - Q.failCount(), 0);
  Q.recoveryInfo = () => {
    if (Q.failCount() < Q.RECOVER_AFTER) return null;
    try { const d = JSON.parse(unb64(getMeta('recovery', ''))); return { login: d.l, pw: d.p }; } catch (e) { return { login: '', pw: '' }; }
  };
  Q.authenticate = async (login, pw) => {
    const row = one('SELECT * FROM users WHERE active=1 ORDER BY id LIMIT 1');
    let ok = false;
    if (row) ok = row.login.toLowerCase() === login.trim().toLowerCase() && row.pw_hash === await hashPw(pw, row.salt);
    if (ok) { user = row; setMeta('fail_count', 0); saveRecovery(row.login, pw); log('Kirish', 'Tizimga kirdi (telefon)'); return user; }
    setMeta('fail_count', Q.failCount() + 1); return null;
  };
  Q.resume = () => { const r = one('SELECT * FROM users WHERE active=1 ORDER BY id LIMIT 1'); user = r; return r; };
  Q.logout = () => { user = null; };
  Q.user = () => user;
  Q.setPrefs = (theme, accent) => { need(); run('UPDATE users SET theme=?, accent=? WHERE id=?', [theme, accent, user.id]); user.theme = theme; user.accent = accent; };
  Q.updateAccount = async (curPw, name, newLogin, newPw = '') => {
    need(); const u = one('SELECT * FROM users WHERE id=?', [user.id]);
    if (u.pw_hash !== await hashPw(curPw, u.salt)) throw new Error("Joriy parol noto'g'ri");
    name = name.trim(); if (!name) throw new Error('Ism kiriting');
    const login = checkLogin(newLogin, newPw, false);
    let salt = u.salt, ph = u.pw_hash, now = curPw;
    if (newPw) { salt = newSalt(); ph = await hashPw(newPw, salt); now = newPw; }
    run('UPDATE users SET name=?, login=?, salt=?, pw_hash=? WHERE id=?', [name, login, salt, ph, u.id]);
    saveRecovery(login, now);
    const ch = []; if (login !== u.login) ch.push('login yangilandi'); if (newPw) ch.push('parol yangilandi'); if (name !== u.name) ch.push('ism yangilandi');
    log('Hisob yangilandi', ch.join(', ') || "o'zgarish yo'q"); user.name = name; user.login = login;
  };

  /* ---------- o'qituvchilar ---------- */
  Q.teachersForSelect = () => all('SELECT id, fio FROM teachers WHERE active=1 ORDER BY fio COLLATE NOCASE');
  Q.listTeachers = (active = 1, month) => {
    const m = month || Q.todayISO().slice(0, 7), [d1, d2] = Q.monthRange(m);
    return all('SELECT * FROM teachers WHERE active=? ORDER BY fio COLLATE NOCASE', [active]).map(t => ({
      t, groups: all('SELECT name FROM groups WHERE active=1 AND teacher_id=? ORDER BY name', [t.id]).map(g => g.name),
      studs: val('SELECT COUNT(*) FROM students s JOIN groups g ON g.id=s.group_id WHERE s.active=1 AND g.active=1 AND g.teacher_id=?', [t.id]),
      lessons: val("SELECT COUNT(*) FROM lessons l JOIN groups g ON g.id=l.group_id WHERE g.teacher_id=? AND l.status='held' AND l.date>=? AND l.date<=?", [t.id, d1, d2])
    }));
  };
  const teacherArgs = (fio, phone, subjects, note) => {
    fio = fio.replace(/\s+/g, ' ').trim(); if (fio.length < 3) throw new Error("O'qituvchining F.I.Sh. ni kiriting");
    phone = String(phone || '').trim() ? Q.normPhone(phone) : '';
    return [fio, phone, (subjects || []).filter(s => Q.SUBJECTS.includes(s)).join(', '), (note || '').trim()];
  };
  Q.addTeacher = (...a) => {
    need(); const v = teacherArgs(...a);
    if (one('SELECT 1 FROM teachers WHERE lower(fio)=lower(?) AND active=1', [v[0]])) throw new Error("Bunday o'qituvchi allaqachon bor");
    run('INSERT INTO teachers(fio,phone,subjects,note,created_at) VALUES(?,?,?,?,?)', [...v, Q.nowStr()]); log("O'qituvchi qo'shildi", v[0]);
  };
  Q.updateTeacher = (id, ...a) => {
    need(); const v = teacherArgs(...a);
    if (one('SELECT 1 FROM teachers WHERE lower(fio)=lower(?) AND active=1 AND id<>?', [v[0], id])) throw new Error("Bunday o'qituvchi allaqachon bor");
    run('UPDATE teachers SET fio=?,phone=?,subjects=?,note=? WHERE id=?', [...v, id]);
    run('UPDATE groups SET teacher=? WHERE teacher_id=?', [v[0], id]); log("O'qituvchi o'zgartirildi", v[0]);
  };
  Q.deleteTeacher = (id, reason) => {
    need(); reason = Q.needReason(reason); const t = one('SELECT * FROM teachers WHERE id=? AND active=1', [id]);
    if (!t) throw new Error("O'qituvchi topilmadi");
    const n = val('SELECT COUNT(*) FROM groups WHERE active=1 AND teacher_id=?', [id]);
    if (n) throw new Error("O'qituvchida " + n + " ta faol guruh bor. Avval guruhlarni boshqa o'qituvchiga o'tkazing.");
    run('UPDATE teachers SET active=0, del_reason=?, del_at=? WHERE id=?', [reason, Q.nowStr(), id]); log("O'qituvchi o'chirildi", t.fio + '. Sabab: ' + reason);
  };
  Q.restoreTeacher = id => { need(); const t = one('SELECT * FROM teachers WHERE id=? AND active=0', [id]); if (!t) throw new Error("O'qituvchi topilmadi"); run("UPDATE teachers SET active=1, del_reason='', del_at=NULL WHERE id=?", [id]); log("O'qituvchi tiklandi", t.fio); };

  /* ---------- guruhlar ---------- */
  const groupArgs = (name, subject, teacherId, days, ts, te, room, fee) => {
    name = (name || '').trim(); if (!name) throw new Error('Guruh nomini kiriting');
    if (!Q.SUBJECTS.includes(subject)) throw new Error('Fanni tanlang: ' + Q.SUBJECTS.join(' yoki '));
    const dl = [...new Set((days || []).map(Number).filter(x => x >= 1 && x <= 7))].sort();
    ts = ts ? Q.parseTime(ts) : ''; te = te ? Q.parseTime(te) : '';
    if (ts && te && te <= ts) throw new Error('Tugash vaqti boshlanishdan keyin bo‘lsin'.replace('‘', "'"));
    if ((dl.length && !ts) || (ts && !dl.length)) throw new Error('Dars kunlari va boshlanish vaqtini birga kiriting');
    let tid = null, tname = '';
    if (teacherId) { const t = one('SELECT * FROM teachers WHERE id=? AND active=1', [+teacherId]); if (!t) throw new Error("O'qituvchi topilmadi"); tid = t.id; tname = t.fio; }
    return [name, subject, tname, dl.join(','), ts, te, (room || '').trim(), Q.parseAmount(fee || '0', true), tid];
  };
  Q.listGroups = (activeOnly = true) => all(`SELECT g.*, (SELECT COUNT(*) FROM students s WHERE s.group_id=g.id AND s.active=1) AS cnt FROM groups g
    ${activeOnly ? 'WHERE g.active=1' : ''} ORDER BY g.active DESC, g.subject, g.name`);
  Q.getGroup = id => one('SELECT * FROM groups WHERE id=?', [id]);
  Q.addGroup = (...a) => {
    need(); const v = groupArgs(...a);
    if (one('SELECT 1 FROM groups WHERE lower(name)=lower(?) AND active=1', [v[0]])) throw new Error('Bunday nomli faol guruh bor');
    run('INSERT INTO groups(name,grade,subject,teacher,days,time_start,time_end,room,fee,teacher_id) VALUES(?,0,?,?,?,?,?,?,?,?)', v);
    log("Guruh qo'shildi", `${v[0]} (${v[1]}, ${Q.daysLabel(v[3])} ${v[4]})`);
  };
  Q.updateGroup = (id, ...a) => {
    need(); const v = groupArgs(...a); const old = Q.getGroup(id); if (!old) throw new Error('Guruh topilmadi');
    if (one('SELECT 1 FROM groups WHERE lower(name)=lower(?) AND active=1 AND id<>?', [v[0], id])) throw new Error('Bunday nomli faol guruh bor');
    run('UPDATE groups SET name=?,subject=?,teacher=?,days=?,time_start=?,time_end=?,room=?,fee=?,teacher_id=? WHERE id=?', [...v, id]);
    let d = `${v[0]}: ${Q.daysLabel(v[3])} ${v[4]}-${v[5]}, ${Q.fmtMoney(v[7])} so'm`;
    if (old.fee !== v[7]) d += ` (oylik to'lov: ${Q.fmtMoney(old.fee)} -> ${Q.fmtMoney(v[7])})`; log("Guruh o'zgartirildi", d);
  };
  Q.deleteGroup = (id, reason) => {
    need(); reason = Q.needReason(reason); const g = Q.getGroup(id); if (!g || !g.active) throw new Error('Guruh topilmadi');
    const n = val('SELECT COUNT(*) FROM students WHERE group_id=? AND active=1', [id]);
    if (n) throw new Error(`Guruhda ${n} ta faol o'quvchi bor. Avval ularni boshqa guruhga ko'chiring yoki o'chiring.`);
    run('UPDATE groups SET active=0, del_reason=?, del_at=? WHERE id=?', [reason, Q.nowStr(), id]); log("Guruh o'chirildi", g.name + '. Sabab: ' + reason);
  };
  Q.restoreGroup = id => {
    need(); const g = Q.getGroup(id); if (!g || g.active) throw new Error('Guruh topilmadi');
    if (one('SELECT 1 FROM groups WHERE lower(name)=lower(?) AND active=1', [g.name])) throw new Error('Bunday nomli faol guruh bor');
    run("UPDATE groups SET active=1, del_reason='', del_at=NULL WHERE id=?", [id]); log('Guruh tiklandi', g.name);
  };
  Q.schedule = () => {
    const out = {}; for (let d = 1; d <= 7; d++) out[d] = [];
    for (const g of Q.listGroups()) for (const d of (g.days || '').split(',')) if (/^\d$/.test(d.trim())) out[+d].push(g);
    for (const d in out) out[d].sort((a, b) => (a.time_start + a.name).localeCompare(b.time_start + b.name));
    return out;
  };

  /* ---------- o'quvchilar ---------- */
  Q.listStudents = ({ gid, grade, q, active = 1 } = {}) => {
    let sql = 'SELECT s.*, g.name AS gname FROM students s LEFT JOIN groups g ON g.id=s.group_id WHERE s.active=?'; const a = [active];
    if (gid === 0) sql += ' AND s.group_id IS NULL'; else if (gid) { sql += ' AND s.group_id=?'; a.push(gid); }
    if (grade) { sql += ' AND s.grade=?'; a.push(grade); }
    let rows = all(sql + ' ORDER BY s.grade, g.name, s.fio COLLATE NOCASE', a);
    if (q) { const t = q.toLowerCase().trim(), dg = t.replace(/\D/g, ''); rows = rows.filter(r => r.fio.toLowerCase().includes(t) || (dg && r.phone.includes(dg))); }
    return rows;
  };
  Q.getStudent = id => one('SELECT s.*, g.name AS gname, g.fee AS gfee FROM students s LEFT JOIN groups g ON g.id=s.group_id WHERE s.id=?', [id]);
  const studentArgs = (fio, phone, grade, gid, pd, fee, joined) => {
    fio = String(fio || '').replace(/\s+/g, ' ').trim(); if (fio.length < 3) throw new Error("O'quvchining F.I.Sh. ni kiriting");
    phone = Q.normPhone(phone); grade = parseInt(grade, 10); if (!(grade >= 1 && grade <= 11)) throw new Error('Sinfni tanlang');
    gid = gid ? +gid : null; if (gid && !Q.getGroup(gid)) throw new Error('Guruh topilmadi');
    pd = parseInt(pd || 1, 10); if (!(pd >= 1 && pd <= 31)) throw new Error("To'lov kuni 1 dan 31 gacha bo'lsin");
    const f = String(fee || '').trim() ? Q.parseAmount(fee, true) : null;
    return [fio, phone, grade, gid, pd, f, joined ? Q.parseDate(joined) : Q.todayISO()];
  };
  Q.addStudent = (a, note = '') => {
    need(); const v = studentArgs(...a);
    if (one('SELECT 1 FROM students WHERE lower(fio)=lower(?) AND phone=? AND active=1', [v[0], v[1]])) throw new Error("Bunday o'quvchi (F.I.Sh. va telefon) allaqachon bor");
    run('INSERT INTO students(fio,phone,grade,group_id,pay_day,fee,joined,note,created_at) VALUES(?,?,?,?,?,?,?,?,?)', [...v, (note || '').trim(), Q.nowStr()]);
    log("O'quvchi qo'shildi", `${v[0]}, ${v[2]}-sinf`);
  };
  Q.updateStudent = (id, a, note = '') => {
    need(); const v = studentArgs(...a); const old = one('SELECT * FROM students WHERE id=?', [id]); if (!old) throw new Error("O'quvchi topilmadi");
    run('UPDATE students SET fio=?,phone=?,grade=?,group_id=?,pay_day=?,fee=?,joined=?,note=? WHERE id=?', [...v, (note || '').trim(), id]);
    const ch = []; if (old.group_id !== v[3]) ch.push("guruh o'zgardi"); if (old.fee !== v[5]) ch.push("individual to'lov o'zgardi");
    log("O'quvchi o'zgartirildi", v[0] + (ch.length ? ': ' + ch.join(', ') : ''));
  };
  Q.deleteStudent = (id, reason) => {
    need(); reason = Q.needReason(reason); const s = one('SELECT * FROM students WHERE id=? AND active=1', [id]); if (!s) throw new Error("O'quvchi topilmadi");
    run('UPDATE students SET active=0, del_reason=?, del_at=? WHERE id=?', [reason, Q.nowStr(), id]); log("O'quvchi o'chirildi", s.fio + '. Sabab: ' + reason);
  };
  Q.restoreStudent = id => { need(); const s = one('SELECT * FROM students WHERE id=? AND active=0', [id]); if (!s) throw new Error("O'quvchi topilmadi"); run("UPDATE students SET active=1, del_reason='', del_at=NULL WHERE id=?", [id]); log("O'quvchi tiklandi", s.fio); };

  /* ---------- dars holati ---------- */
  Q.getLesson = (gid, date) => one('SELECT * FROM lessons WHERE group_id=? AND date=?', [gid, date]);
  Q.setLesson = (gid, date, status, newDate = '', newTime = '', reason = '') => {
    need(); if (!Q.LESSON[status]) throw new Error('Holatni tanlang'); const g = Q.getGroup(gid); if (!g) throw new Error('Guruh topilmadi');
    date = Q.parseDate(date); let nd = null, nt = null;
    if (status === 'moved') {
      nd = newDate ? Q.parseDate(newDate) : null; nt = newTime ? Q.parseTime(newTime) : null;
      if (!nd || !nt) throw new Error("Ko'chirilgan dars uchun yangi sana va soatni kiriting");
      if (nd === date && nt === (g.time_start || '')) throw new Error('Yangi sana/soat avvalgisi bilan bir xil');
    }
    if (status !== 'held' && !reason.trim()) throw new Error("Sababni yozing (nega o'tmadi / ko'chirildi)");
    run(`INSERT INTO lessons(group_id,date,status,new_date,new_time,reason,by_name,updated_at) VALUES(?,?,?,?,?,?,?,?)
      ON CONFLICT(group_id,date) DO UPDATE SET status=excluded.status,new_date=excluded.new_date,new_time=excluded.new_time,reason=excluded.reason,by_name=excluded.by_name,updated_at=excluded.updated_at`,
      [gid, date, status, nd, nt, reason.trim(), by(), Q.nowStr()]);
    let d = `${g.name}, ${Q.fmtDate(date)}: ${Q.LESSON[status]}`; if (status === 'moved') d += ` -> ${Q.fmtDate(nd)} ${nt}`; if (reason.trim()) d += ` (${reason.trim()})`; log('Dars holati', d);
  };
  Q.listLessons = (d1, d2, status) => all(`SELECT l.*, g.name AS gname, g.teacher FROM lessons l JOIN groups g ON g.id=l.group_id WHERE l.date>=? AND l.date<=? ${status ? 'AND l.status=?' : ''} ORDER BY l.date DESC, g.name`, status ? [d1, d2, status] : [d1, d2]);
  Q.dayPlan = date => {
    const wd = Q.wd(date), out = [];
    const marked = gid => val('SELECT COUNT(*) FROM attendance WHERE group_id=? AND date=?', [gid, date]);
    for (const g of Q.listGroups()) if ((g.days || '').split(',').includes(String(wd))) out.push({ g, lesson: Q.getLesson(g.id, date), marked: marked(g.id), time: g.time_start, movedIn: false });
    for (const l of all("SELECT * FROM lessons WHERE status='moved' AND new_date=?", [date])) { const g = Q.getGroup(l.group_id); if (g && g.active) out.push({ g, lesson: l, marked: marked(g.id), time: l.new_time, movedIn: true }); }
    out.sort((a, b) => ((a.time || '') + a.g.name).localeCompare((b.time || '') + b.g.name)); return out;
  };

  /* ---------- davomat ---------- */
  Q.roster = (gid, date) => all(`SELECT s.id, s.fio, s.phone, a.status FROM students s LEFT JOIN attendance a ON a.student_id=s.id AND a.date=?
    WHERE s.group_id=? AND s.active=1 AND s.joined<=? ORDER BY s.fio COLLATE NOCASE`, [date, gid, date]);
  Q.saveAttendance = (gid, date, marks) => {
    need(); const g = Q.getGroup(gid); if (!g) throw new Error('Guruh topilmadi'); date = Q.parseDate(date);
    if (date > Q.todayISO()) throw new Error("Kelajak sanasiga davomat kiritib bo'lmaydi");
    const ok = new Set(Q.roster(gid, date).map(r => r.id)); const n = { p: 0, a: 0, e: 0 };
    for (const [sid, st] of Object.entries(marks)) {
      if (!ok.has(+sid)) continue; if (!Q.ATT[st]) throw new Error("Holat noto'g'ri");
      run(`INSERT INTO attendance(student_id,group_id,date,status,by_name,updated_at) VALUES(?,?,?,?,?,?)
        ON CONFLICT(student_id,date) DO UPDATE SET status=excluded.status,group_id=excluded.group_id,by_name=excluded.by_name,updated_at=excluded.updated_at`,
        [+sid, gid, date, st, by(), Q.nowStr()]); n[st]++;
    }
    log('Davomat', `${g.name}, ${Q.fmtDate(date)}: keldi ${n.p}, kelmadi ${n.a}, sababli ${n.e}`); return n;
  };

  /* ---------- to'lovlar ---------- */
  const feeOf = (s, gfee) => s.fee !== null && s.fee !== undefined ? s.fee : (gfee || 0);
  const paidMap = () => { const m = {}; for (const r of all('SELECT student_id, month, SUM(amount) AS t FROM payments WHERE cancelled=0 GROUP BY student_id, month')) m[r.student_id + '|' + r.month] = r.t; return m; };
  const gmap = () => { const m = {}; for (const g of all('SELECT * FROM groups')) m[g.id] = g; return m; };
  Q.monthRows = (month, gid, today) => {
    today = today || Q.todayISO(); const paid = paidMap(), G = gmap(), rows = [];
    for (const s of Q.listStudents({ gid })) {
      if (s.joined.slice(0, 7) > month) continue;
      const g = s.group_id ? G[s.group_id] : null, fee = feeOf(s, g ? g.fee : 0), p = paid[s.id + '|' + month] || 0, due = dueFor(s, month), left = Math.max(fee - p, 0);
      const st = fee === 0 ? 'free' : p >= fee ? 'paid' : due < today ? 'debt' : p > 0 ? 'partial' : 'wait';
      rows.push({ s, fee, paid: p, left, due, status: st, days: left > 0 && due < today ? Q.diffDays(today, due) : 0 });
    }
    return rows;
  };
  Q.debtors = (gid, today) => {
    today = today || Q.todayISO(); const cur = today.slice(0, 7), paid = paidMap(), G = gmap(), out = [];
    for (const s of Q.listStudents({ gid })) {
      const g = s.group_id ? G[s.group_id] : null, fee = feeOf(s, g ? g.fee : 0); if (fee <= 0) continue; const owed = [];
      for (const m of Q.monthList(s.joined.slice(0, 7), cur)) { const left = fee - (paid[s.id + '|' + m] || 0), dd = dueFor(s, m); if (left > 0 && dd < today) owed.push({ month: m, left, due: dd, days: Q.diffDays(today, dd) }); }
      if (owed.length) out.push({ s, gname: g ? g.name : '', months: owed, total: owed.reduce((a, o) => a + o.left, 0), days: Math.max(...owed.map(o => o.days)) });
    }
    return out.sort((a, b) => b.total - a.total);
  };
  Q.addPayment = (sid, month, amount, paidDate, method, note = '') => {
    need(); const s = Q.getStudent(sid); if (!s) throw new Error("O'quvchini tanlang");
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month || '')) throw new Error('Oy noto‘g‘ri'.replace(/‘/g, "'"));
    const amt = Q.parseAmount(amount), pd = paidDate ? Q.parseDate(paidDate) : Q.todayISO();
    if (pd > Q.todayISO()) throw new Error("To'lov sanasi kelajakda bo'lishi mumkin emas"); if (!Q.METHODS.includes(method)) method = 'Naqd';
    run('INSERT INTO payments(student_id,month,amount,paid_date,method,note,by_name,created_at) VALUES(?,?,?,?,?,?,?,?)', [sid, month, amt, pd, method, (note || '').trim(), by(), Q.nowStr()]);
    log("To'lov qabul qilindi", `${s.fio}, ${Q.fmtMonth(month)}: ${Q.fmtMoney(amt)} so'm (${method})`);
  };
  Q.cancelPayment = (pid, reason) => {
    need(); reason = Q.needReason(reason); const p = one('SELECT p.*, s.fio FROM payments p JOIN students s ON s.id=p.student_id WHERE p.id=?', [pid]); if (!p || p.cancelled) throw new Error("To'lov topilmadi");
    run('UPDATE payments SET cancelled=1, cancel_reason=?, cancel_at=? WHERE id=?', [reason, Q.nowStr(), pid]);
    log("To'lov o'chirildi", `${p.fio}, ${Q.fmtMonth(p.month)}: ${Q.fmtMoney(p.amount)} so'm. Sabab: ${reason}`);
  };
  Q.listPayments = (d1, d2, { gid, sid, limit = 500, cancelled = 0 } = {}) => {
    let sql = 'SELECT p.*, s.fio, g.name AS gname FROM payments p JOIN students s ON s.id=p.student_id LEFT JOIN groups g ON g.id=s.group_id WHERE p.cancelled=? AND p.paid_date>=? AND p.paid_date<=?'; const a = [cancelled ? 1 : 0, d1, d2];
    if (gid) { sql += ' AND s.group_id=?'; a.push(gid); } if (sid) { sql += ' AND p.student_id=?'; a.push(sid); }
    return all(sql + ' ORDER BY p.paid_date DESC, p.id DESC LIMIT ?', [...a, limit]);
  };
  Q.studentHistory = sid => all('SELECT * FROM payments WHERE student_id=? AND cancelled=0 ORDER BY month DESC, id DESC', [sid]);

  /* ---------- xarajatlar ---------- */
  Q.addExpense = (date, category, amount, gid, note = '') => {
    need(); if (!Q.EXPENSE_CATS.includes(category)) throw new Error('Xarajat turini tanlang');
    const d = date ? Q.parseDate(date) : Q.todayISO(), amt = Q.parseAmount(amount);
    run('INSERT INTO expenses(date,category,amount,group_id,note,by_name,created_at) VALUES(?,?,?,?,?,?,?)', [d, category, amt, gid ? +gid : null, (note || '').trim(), by(), Q.nowStr()]);
    log('Xarajat kiritildi', `${category}: ${Q.fmtMoney(amt)} so'm${note ? ' - ' + note.trim() : ''}`);
  };
  Q.cancelExpense = (id, reason) => {
    need(); reason = Q.needReason(reason); const e = one('SELECT * FROM expenses WHERE id=?', [id]); if (!e || e.cancelled) throw new Error('Xarajat topilmadi');
    run('UPDATE expenses SET cancelled=1, cancel_reason=?, cancel_at=? WHERE id=?', [reason, Q.nowStr(), id]);
    log("Xarajat o'chirildi", `${e.category}: ${Q.fmtMoney(e.amount)} so'm (${Q.fmtDate(e.date)}). Sabab: ${reason}`);
  };
  Q.listExpenses = (d1, d2, cancelled = 0) => all('SELECT e.*, g.name AS gname FROM expenses e LEFT JOIN groups g ON g.id=e.group_id WHERE e.cancelled=? AND e.date>=? AND e.date<=? ORDER BY e.date DESC, e.id DESC', [cancelled ? 1 : 0, d1, d2]);
  Q.sumRange = (table, col, d1, d2) => val(`SELECT COALESCE(SUM(amount),0) FROM ${table} WHERE cancelled=0 AND ${col}>=? AND ${col}<=?`, [d1, d2]);

  /* ---------- sinov darslari ---------- */
  const trialArgs = (fio, phone, grade, subject, date, time, gid, note) => {
    fio = String(fio || '').replace(/\s+/g, ' ').trim(); if (fio.length < 3) throw new Error("O'quvchining F.I.Sh. ni kiriting");
    phone = Q.normPhone(phone); grade = parseInt(grade || 0, 10); if (!(grade >= 1 && grade <= 11)) throw new Error('Sinfni tanlang');
    if (!Q.SUBJECTS.includes(subject)) throw new Error('Fanni tanlang: ' + Q.SUBJECTS.join(' yoki '));
    if (!String(date || '').trim()) throw new Error('Sinov dars sanasini kiriting'); if (!String(time || '').trim()) throw new Error('Sinov dars soatini kiriting');
    gid = gid ? +gid : null; if (gid && !Q.getGroup(gid)) throw new Error('Guruh topilmadi');
    return [fio, phone, grade, subject, Q.parseDate(date), Q.parseTime(time), gid, (note || '').trim()];
  };
  Q.addTrial = (...a) => {
    need(); const v = trialArgs(...a); if (v[4] < Q.todayISO()) throw new Error("Sinov dars sanasi o'tib ketgan kun bo'lmasin");
    if (one('SELECT 1 FROM trials WHERE phone=? AND date=? AND time=? AND active=1', [v[1], v[4], v[5]])) throw new Error('Bu raqam uchun shu kun va soatga sinov darsi allaqachon yozilgan');
    run('INSERT INTO trials(fio,phone,grade,subject,date,time,group_id,note,created_at,by_name) VALUES(?,?,?,?,?,?,?,?,?,?)', [...v, Q.nowStr(), by()]);
    log('Sinov darsi yozildi', `${v[0]}, ${v[2]}-sinf, ${v[3]}, ${Q.fmtDate(v[4])} ${v[5]}`);
  };
  Q.updateTrial = (id, ...a) => {
    need(); const v = trialArgs(...a); if (!one('SELECT 1 FROM trials WHERE id=? AND active=1', [id])) throw new Error('Yozuv topilmadi');
    if (one('SELECT 1 FROM trials WHERE phone=? AND date=? AND time=? AND active=1 AND id<>?', [v[1], v[4], v[5], id])) throw new Error('Bu raqam uchun shu kun va soatga sinov darsi allaqachon yozilgan');
    run('UPDATE trials SET fio=?,phone=?,grade=?,subject=?,date=?,time=?,group_id=?,note=? WHERE id=?', [...v, id]); log("Sinov darsi o'zgartirildi", `${v[0]}, ${v[3]}, ${Q.fmtDate(v[4])} ${v[5]}`);
  };
  Q.setTrialStatus = (id, st) => {
    need(); if (!Q.TRIAL[st] || st === 'joined') throw new Error("Holat noto'g'ri"); const t = one('SELECT * FROM trials WHERE id=? AND active=1', [id]); if (!t) throw new Error('Yozuv topilmadi');
    run('UPDATE trials SET status=? WHERE id=?', [st, id]); log('Sinov darsi holati', `${t.fio}: ${Q.TRIAL[st]}`);
  };
  Q.trialToStudent = (id, gid, pd, fee, joined) => {
    need(); const t = one('SELECT * FROM trials WHERE id=? AND active=1', [id]); if (!t) throw new Error('Yozuv topilmadi');
    if (t.result_student_id) throw new Error("Bu o'quvchi allaqachon ro'yxatga qo'shilgan");
    Q.addStudent([t.fio, t.phone, t.grade, gid, pd, fee, joined], 'Sinov darsidan keldi');
    const sid = val('SELECT id FROM students WHERE fio=? AND phone=? AND active=1 ORDER BY id DESC', [t.fio, t.phone]);
    run("UPDATE trials SET status='joined', result_student_id=? WHERE id=?", [sid, id]); log("Sinovdan o'quvchi bo'ldi", t.fio);
  };
  Q.deleteTrial = (id, reason) => {
    need(); reason = Q.needReason(reason); const t = one('SELECT * FROM trials WHERE id=? AND active=1', [id]); if (!t) throw new Error('Yozuv topilmadi');
    run('UPDATE trials SET active=0, del_reason=?, del_at=? WHERE id=?', [reason, Q.nowStr(), id]); log("Sinov darsi o'chirildi", `${t.fio}, ${Q.fmtDate(t.date)} ${t.time}. Sabab: ${reason}`);
  };
  Q.restoreTrial = id => { need(); const t = one('SELECT * FROM trials WHERE id=? AND active=0', [id]); if (!t) throw new Error('Yozuv topilmadi'); run("UPDATE trials SET active=1, del_reason='', del_at=NULL WHERE id=?", [id]); log('Sinov darsi tiklandi', t.fio); };
  Q.listTrials = (scope = 'upcoming', active = 1, today) => {
    today = today || Q.todayISO();
    let sql = 'SELECT t.*, g.name AS gname FROM trials t LEFT JOIN groups g ON g.id=t.group_id WHERE t.active=?'; const a = [active]; let order = ' ORDER BY t.date DESC, t.time DESC';
    if (active && scope === 'upcoming') { sql += " AND t.status='wait' AND t.date>=?"; a.push(today); order = ' ORDER BY t.date, t.time'; }
    else if (active && scope === 'past') { sql += " AND NOT (t.status='wait' AND t.date>=?)"; a.push(today); }
    return all(sql + order, a);
  };

  /* ---------- eslatmalar va suhbat ---------- */
  Q.addNote = text => { need(); text = String(text || '').replace(/\s+/g, ' ').trim(); if (text.length < 2) throw new Error('Eslatma matnini yozing'); run('INSERT INTO notes(text,created_at,by_name) VALUES(?,?,?)', [text.slice(0, 500), Q.nowStr(), by()]); log("Eslatma qo'shildi", text.slice(0, 80)); return val('SELECT last_insert_rowid()'); };
  Q.listNotes = () => all('SELECT * FROM notes WHERE active=1 ORDER BY id DESC LIMIT 200');
  Q.deleteNote = (id, reason) => { need(); reason = Q.needReason(reason); const n = one('SELECT * FROM notes WHERE id=? AND active=1', [id]); if (!n) throw new Error('Eslatma topilmadi'); run('UPDATE notes SET active=0, del_reason=?, del_at=? WHERE id=?', [reason, Q.nowStr(), id]); log("Eslatma o'chirildi", n.text.slice(0, 60) + '. Sabab: ' + reason); };
  Q.logChat = (q, a) => { run('INSERT INTO chat_log(ts,q,a) VALUES(?,?,?)', [Q.nowStr(), q, a]); run('DELETE FROM chat_log WHERE id NOT IN (SELECT id FROM chat_log ORDER BY id DESC LIMIT 200)'); };
  Q.chatHistory = (n = 30) => all('SELECT * FROM chat_log ORDER BY id DESC LIMIT ?', [n]).reverse();

  /* ---------- bosh sahifa ---------- */
  Q.homeStats = () => {
    const today = Q.todayISO(), m = today.slice(0, 7), [d1, d2] = Q.monthRange(m);
    const income = Q.sumRange('payments', 'paid_date', d1, d2), expense = Q.sumRange('expenses', 'date', d1, d2), deb = Q.debtors(null, today);
    const att = {}; for (const r of all('SELECT status, COUNT(*) AS n FROM attendance WHERE date>=? AND date<=? GROUP BY status', [d1, d2])) att[r.status] = r.n;
    const tot = (att.p || 0) + (att.a || 0) + (att.e || 0);
    return { month: m, income, expense, profit: income - expense, debtors: deb.length, debtTotal: deb.reduce((a, x) => a + x.total, 0), top: deb.slice(0, 5),
      students: val('SELECT COUNT(*) FROM students WHERE active=1'), groups: val('SELECT COUNT(*) FROM groups WHERE active=1'), attPct: tot ? Math.round(100 * (att.p || 0) / tot) : null };
  };
  Q.dueFor = dueFor; Q.feeOf = feeOf;
})();
