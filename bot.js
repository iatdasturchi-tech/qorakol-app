/* Yordamchi (chatbot): internetsiz, bepul. Kalit so'zlar bo'yicha tushunadi, tizim ma'lumotidan javob yig'adi va eslatmalarni eslab qoladi. */
(function () {
  'use strict';
  const B = window.Bot = {};
  B.EXAMPLES = ['Bugun kim darsga kelmadi?', 'Qarzdorlar kimlar?', "Shu oy qancha tushum bo'ldi?", 'Ertaga qaysi darslar bor?', 'Yaqin sinov darslari', "O'qituvchilar ro'yxati", 'Umumiy holat', 'Eslatmalar'];
  const STOP = new Set(`haqida nima bilasan bilasanmi menga ayt ayting ber bering kim kimlar kimning qancha qaysi qachon bugun kecha ertaga shu bu oy oyda hafta yil uchun bilan bor yoq yo'q bo'ldi boldi bo'lgan nechta soni jami ro'yxati royxati korsat ko'rsat qanday qayerda qayerga necha manga dars darslar guruh guruhi o'quvchi oquvchi o'quvchilar eslab qol eslatma eslatmalar telefon raqami raqam sinf sinfi fani holati holat umumiy`.split(/\s+/));
  const BAD = new Set(["o'g'li", 'ogli', 'qizi', 'ibn', "o'gli"]);
  const PAY = { paid: "to'langan", debt: 'QARZDOR', partial: "qisman to'langan", wait: "to'lov kuni kelmagan", free: 'bepul' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const som = x => Q.fmtMoney(x) + " so'm";
  const norm = t => String(t || '').toLowerCase().replace(/[ʻʼ’‘`´′]/g, "'").replace(/\s+/g, ' ').trim();
  const has = (t, ...stems) => stems.some(s => new RegExp("(?<![a-z'])" + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(t));
  const words = (t, n = 3) => (t.match(/[a-z']+/g) || []).filter(w => w.length >= n);
  const SUF = /^(ning|ni|ga|da|dan|niki|dagi|i|si|lar|larni|larning|ing|im|imning|imni|ka|qa|ham|bilan)?$/;
  const tokScore = (w, n) => { if (n.length < 3 || BAD.has(n)) return 0; if (w === n) return 3; if (w.startsWith(n) && SUF.test(w.slice(n.length))) return 2; if (w.length >= 5 && n.startsWith(w)) return 1; return 0; };

  function findPeople(rows, t, key = 'fio') {
    const qw = words(t).filter(w => !STOP.has(w)); let best = 0, out = [];
    for (const r of rows) {
      const toks = norm(r[key]).match(/[a-z']+/g) || []; let sc = 0, hit = 0;
      for (const w of qw) { const m = Math.max(0, ...toks.map(n => tokScore(w, n))); if (m) { sc += m; hit++; } }
      if (!hit) continue; sc += hit * 10; if (sc > best) { best = sc; out = [r]; } else if (sc === best) out.push(r);
    }
    return out;
  }
  function period(t) {
    const today = Q.todayISO();
    if (has(t, 'kecha')) { const d = Q.addDays(today, -1); return [d, d, Q.fmtDate(d) + ' (kecha)']; }
    if (has(t, 'ertaga')) { const d = Q.addDays(today, 1); return [d, d, Q.fmtDate(d) + ' (ertaga)']; }
    if (/(o'tgan|oldingi|avvalgi) hafta/.test(t)) { const [a, b] = Q.weekRange(Q.addDays(today, -7)); return [a, b, `o'tgan hafta (${Q.fmtDate(a)} – ${Q.fmtDate(b)})`]; }
    if (/(shu|bu|joriy) hafta/.test(t) || has(t, 'haftalik')) { const [a, b] = Q.weekRange(today); return [a, b, `shu hafta (${Q.fmtDate(a)} – ${Q.fmtDate(b)})`]; }
    if (/(o'tgan|oldingi|avvalgi) oy/.test(t)) { const m = Q.addMonths(today.slice(0, 7), -1), [a, b] = Q.monthRange(m); return [a, b, Q.fmtMonth(m)]; }
    const cm = +today.slice(5, 7), cy = +today.slice(0, 4);
    for (let i = 0; i < 12; i++) if (has(t, Q.MONTHS[i])) { const m = (i + 1 <= cm ? cy : cy - 1) + '-' + String(i + 1).padStart(2, '0'), [a, b] = Q.monthRange(m); return [a, b, Q.fmtMonth(m)]; }
    if (/(shu|bu|joriy) yil/.test(t)) return [cy + '-01-01', today, cy + '-yil'];
    if (/(shu|bu|joriy) oy|oylik/.test(t)) { const [a, b] = Q.monthRange(today.slice(0, 7)); return [a, b, Q.fmtMonth(today.slice(0, 7))]; }
    if (has(t, 'bugun')) return [today, today, Q.fmtDate(today) + ' (bugun)'];
    return null;
  }
  const monthPer = () => { const m = Q.todayISO().slice(0, 7), [a, b] = Q.monthRange(m); return [a, b, Q.fmtMonth(m)]; };
  const dayPer = () => { const d = Q.todayISO(); return [d, d, Q.fmtDate(d) + ' (bugun)']; };

  /* javob bloklari -> HTML */
  const P = x => `<p>${x}</p>`, H = x => `<h4>${esc(x)}</h4>`;
  const UL = a => a.length ? `<ul>${a.map(i => `<li>${i}</li>`).join('')}</ul>` : '';
  const TBL = (h, r) => `<div class="tw"><table><thead><tr>${h.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${r.map(row => `<tr>${row.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

  function debtAns() {
    const d = Q.debtors(); if (!d.length) return P("Hozir qarzdor o'quvchi yo'q.");
    return P(`Qarzdorlar: <b>${d.length} ta</b>, jami <b>${som(d.reduce((a, x) => a + x.total, 0))}</b>.`) +
      TBL(["O'quvchi", 'Guruh', 'Qarz', 'Kechikish'], d.slice(0, 15).map(x => [esc(x.s.fio), esc(x.gname), som(x.total), x.days + ' kun'])) + (d.length > 15 ? P(`…yana ${d.length - 15} ta. Batafsil: To'lovlar → Qarzdorlar.`) : '');
  }
  function incomeAns(per) {
    const [a, b, lab] = per; const rows = Q.listPayments(a, b, { limit: 200 }), tot = rows.reduce((s, r) => s + r.amount, 0);
    let h = P(`${esc(lab)}: tushum <b>${som(tot)}</b> (${rows.length} ta to'lov).`);
    if (rows.length) h += TBL(['Sana', "O'quvchi", 'Summa'], rows.slice(0, 12).map(r => [Q.fmtDate(r.paid_date), esc(r.fio), som(r.amount)]));
    return h;
  }
  function expenseAns(per) {
    const [a, b, lab] = per; const rows = Q.listExpenses(a, b), tot = rows.reduce((s, r) => s + r.amount, 0); const cat = {};
    rows.forEach(r => cat[r.category] = (cat[r.category] || 0) + r.amount);
    let h = P(`${esc(lab)}: xarajat <b>${som(tot)}</b> (${rows.length} ta).`);
    const e = Object.entries(cat).sort((x, y) => y[1] - x[1]); if (e.length) h += TBL(['Turi', 'Summa'], e.map(([k, v]) => [esc(k), som(v)])); return h;
  }
  function profitAns(per) {
    const [a, b, lab] = per, i = Q.sumRange('payments', 'paid_date', a, b), e = Q.sumRange('expenses', 'date', a, b);
    return P(`${esc(lab)}: tushum ${som(i)}, xarajat ${som(e)}, <b>foyda ${som(i - e)}</b>.`);
  }
  function absentAns(per) {
    const [a, b, lab] = per; const rows = Q.all(`SELECT a.date, a.status, s.fio, g.name AS gname FROM attendance a JOIN students s ON s.id=a.student_id JOIN groups g ON g.id=a.group_id WHERE a.date>=? AND a.date<=? AND a.status<>'p' ORDER BY a.date DESC, g.name, s.fio`, [a, b]);
    if (!rows.length) return P(`${esc(lab)}: darsga kelmagan o'quvchi qayd etilmagan.`);
    return P(`${esc(lab)}: kelmaganlar <b>${rows.length} ta</b>.`) + TBL(['Sana', "O'quvchi", 'Guruh', 'Holat'], rows.slice(0, 25).map(r => [Q.fmtDate(r.date), esc(r.fio), esc(r.gname), Q.ATT[r.status]]));
  }
  function planAns(per) {
    const [a, b, lab] = per; let h = H('Darslar — ' + lab), any = false;
    for (let d = a; d <= b; d = Q.addDays(d, 1)) {
      const pl = Q.dayPlan(d); if (!pl.length) continue; any = true;
      h += P(`<b>${Q.DAYS[Q.wd(d) - 1]}, ${Q.fmtDate(d)}</b>`) + UL(pl.map(x => `${esc(x.time || '')} — ${esc(x.g.name)}${x.g.teacher ? ' (' + esc(x.g.teacher) + ')' : ''}${x.lesson ? ' — ' + Q.LESSON[x.lesson.status] : ''}`));
    }
    return any ? h : P(`${esc(lab)}: jadvalda dars yo'q.`);
  }
  function trialAns() {
    const rows = Q.listTrials('upcoming'); if (!rows.length) return P('Yaqin sinov darslari yo‘q.'.replace('‘', "'"));
    return H('Yaqin sinov darslari') + TBL(['Sana', 'Soat', 'Ism', 'Fan', 'Sinf'], rows.slice(0, 15).map(r => [Q.fmtDate(r.date), r.time, esc(r.fio), esc(r.subject), r.grade]));
  }
  function teachersAns() {
    const t = Q.listTeachers(); if (!t.length) return P("O'qituvchilar kiritilmagan.");
    return H("O'qituvchilar") + TBL(["F.I.Sh.", 'Guruhlar', "O'quvchi"], t.map(x => [esc(x.t.fio), esc(x.groups.join(', ') || '—'), x.studs]));
  }
  function groupsAns() {
    const g = Q.listGroups(); if (!g.length) return P('Guruhlar yo‘q.'.replace('‘', "'"));
    return H('Guruhlar') + TBL(['Guruh', 'Fan', 'Kunlar', 'Soat', "O'quvchi"], g.map(x => [esc(x.name), esc(x.subject), Q.daysLabel(x.days), esc(x.time_start), x.cnt]));
  }
  function summaryAns() {
    const s = Q.homeStats(), tc = Q.listTrials('upcoming').length;
    return H('Umumiy holat — ' + Q.fmtMonth(s.month)) + UL([`O'quvchilar: <b>${s.students}</b>, guruhlar: <b>${s.groups}</b>`, `Tushum: <b>${som(s.income)}</b>`, `Xarajat: <b>${som(s.expense)}</b>`, `Foyda: <b>${som(s.profit)}</b>`,
      `Qarzdorlar: <b>${s.debtors} ta</b> (${som(s.debtTotal)})`, `Davomat: <b>${s.attPct == null ? '—' : s.attPct + '%'}</b>`, `Yaqin sinov darslari: <b>${tc}</b>`]);
  }
  function studentAns(s) {
    const today = Q.todayISO(), m = today.slice(0, 7), r = Q.monthRows(m).find(x => x.s.id === s.id), deb = Q.debtors().find(x => x.s.id === s.id);
    const [d1, d2] = Q.monthRange(m), at = {}; Q.all('SELECT status, COUNT(*) n FROM attendance WHERE student_id=? AND date>=? AND date<=? GROUP BY status', [s.id, d1, d2]).forEach(x => at[x.status] = x.n);
    const items = [`Telefon: ${esc(Q.fmtPhone(s.phone))}`, `Sinf: ${s.grade}, guruh: ${esc(s.gname || '—')}`, `Qabul qilingan: ${Q.fmtDate(s.joined)}, to'lov kuni: har oyning ${s.pay_day}-kuni`];
    if (r) items.push(`${Q.fmtMonth(m)}: oylik ${som(r.fee)}, to'langan ${som(r.paid)} — <b>${PAY[r.status]}</b>`);
    items.push(deb ? `Jami qarz: <b>${som(deb.total)}</b> (${deb.months.map(o => Q.fmtMonth(o.month)).join(', ')})` : "Qarzi yo'q");
    items.push(`Shu oy davomat: keldi ${at.p || 0}, kelmadi ${at.a || 0}, sababli ${at.e || 0}`);
    if (s.note) items.push('Izoh: ' + esc(s.note));
    return H(s.fio) + UL(items);
  }
  function teacherAns(t) {
    const x = Q.listTeachers().find(y => y.t.id === t.id); return H(t.fio) + UL([`Telefon: ${esc(Q.fmtPhone(t.phone) || '—')}`, `Fanlar: ${esc(t.subjects || '—')}`, `Guruhlar: ${esc(x.groups.join(', ') || '—')}`, `O'quvchilar: ${x.studs}, shu oy o'tgan darslar: ${x.lessons}`]);
  }
  function notesAns() {
    const n = Q.listNotes(); if (!n.length) return P("Hali eslatma yo'q. Yozing: <i>Eslab qol: ...</i>");
    return H('Eslatmalar') + UL(n.map(x => `<b>#${x.id}</b> ${esc(x.text)} <span class="muted">(${Q.fmtDate(x.created_at.slice(0, 10))})</span>`)) + P("<span class=\"muted\">O'chirish: <i>eslatma 3 ni o'chir, sabab: ...</i></span>");
  }
  function helpAns() {
    return H('Men nima qila olaman') + UL(["Qarzdorlar, tushum, xarajat, foyda (bugun / shu hafta / shu oy / oy nomi bilan)", "Kim darsga kelmadi, qaysi darslar bor", "O'quvchi yoki o'qituvchi haqida (ismini yozing)", 'Sinov darslari, guruhlar, umumiy holat', 'Eslatma saqlash: <i>Eslab qol: Karimov onasi 5-dekabrda to‘laydi</i>']);
  }

  B.answer = function (raw) {
    const t = norm(raw); if (!t) return P('Savolingizni yozing.');
    let m;
    if ((m = t.match(/^(eslab qol|eslatib qo'y|yodda tut|saqla)\s*[:,-]?\s*(.+)$/)) && m[2].length >= 2) { const lead = t.length - m[2].length, text = raw.trim().replace(/\s+/g, ' ').slice(lead); const id = Q.addNote(text); return P(`Eslab qoldim (<b>#${id}</b>): ${esc(text)}`); }
    if ((m = t.match(/eslatma\s*(?:№|#)?\s*(\d+)\s*(?:ni|ni\s)?\s*(?:o'chir|ochir|o'chirib|ochirib)/))) {
      const rs = t.match(/sabab\s*[:\-]?\s*(.+)$/);
      try { Q.deleteNote(+m[1], rs ? rs[1] : ''); return P(`Eslatma #${m[1]} o'chirildi.`); } catch (e) { return P(esc(e.message) + ' Namuna: <i>eslatma ' + m[1] + " ni o'chir, sabab: kerak emas</i>"); }
    }
    if (has(t, 'eslatma', 'eslatmalar') && !has(t, 'qo\'sh')) return notesAns();
    if (has(t, 'yordam', 'nimalar qila', 'help')) return helpAns();
    if (has(t, 'qarz')) return debtAns();
    if (has(t, 'foyda', 'daromad')) return profitAns(period(t) || monthPer());
    if (has(t, 'xarajat', 'chiqim', 'harajat')) return expenseAns(period(t) || monthPer());
    if (has(t, 'tushum', 'kirim', "to'lov", 'tolov', "to'langan", 'pul')) { const w = findPeople(Q.listStudents(), t); if (!w.length) return incomeAns(period(t) || monthPer()); }
    if (has(t, 'kelmadi', 'kelmagan', 'kelmay', 'qatnashmadi', "yo'q edi", 'sababli', 'qoldirgan', 'absent')) return absentAns(period(t) || dayPer());
    if (has(t, 'sinov')) return trialAns();
    if (has(t, "o'qituvchi", 'oqituvchi', 'ustoz', 'teacher') && !findPeople(Q.all('SELECT * FROM teachers WHERE active=1'), t, 'fio').length) return teachersAns();
    if (has(t, 'jadval', 'dars') && !has(t, 'guruh')) return planAns(period(t) || dayPer());
    if (has(t, 'guruh')) { const g = findPeople(Q.listGroups().map(x => ({ ...x, fio: x.name })), t); if (!g.length) return groupsAns(); }
    if (has(t, 'umumiy', 'holat', 'hisobot', 'statistika', 'xulosa')) return summaryAns();
    const ps = findPeople(Q.listStudents(), t);
    if (ps.length === 1) return studentAns(ps[0]);
    if (ps.length > 1) return P("Bir nechta o'quvchi topildi:") + UL(ps.slice(0, 8).map(x => `${esc(x.fio)} (${x.grade}-sinf, ${esc(x.gname || '—')})`)) + P("Aniqroq yozing (ism va familiya).");
    const ts = findPeople(Q.all('SELECT * FROM teachers WHERE active=1'), t);
    if (ts.length === 1) return teacherAns(ts[0]);
    const nt = Q.listNotes().filter(n => { const nn = norm(n.text); return words(t).filter(w => !STOP.has(w)).some(w => nn.includes(w)); });
    if (nt.length) return H('Eslatmalardan topildi') + UL(nt.slice(0, 6).map(x => `<b>#${x.id}</b> ${esc(x.text)} <span class="muted">(${Q.fmtDate(x.created_at.slice(0, 10))})</span>`));
    return P("Savolni tushunmadim.") + helpAns();
  };
})();
