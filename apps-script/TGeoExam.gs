/**
 * TGeo — ห้องสอบออนไลน์ (แบบ NR E-Testing)  • ใช้กับเล่มกายภาพ (Sheet กายภาพ)
 *  • คลังข้อสอบ: นำเข้าจาก Google Sheet / CSV, ครูเพิ่ม แก้ ลบ อนุมัติข้อสอบได้
 *  • รอบสอบ: เลือกชุด/หมวด จำนวนข้อ เวลา ช่วงวันเวลาเปิด–ปิด จำนวนครั้ง ห้องที่สอบได้ รหัสห้องสอบ
 *  • ป้องกันทุจริต: สุ่มข้อ สุ่มตัวเลือก บังคับเต็มจอ นับการสลับแท็บ/ออกนอกหน้า ส่งอัตโนมัติเมื่อเกินกำหนด
 *    ตรวจคำตอบที่เซิร์ฟเวอร์ (หน้าเว็บไม่มีเฉลยระหว่างสอบ) หมดเวลาส่งให้อัตโนมัติ
 *  • คุมสอบสด: ใครออนไลน์ ทำถึงข้อไหน สลับแท็บกี่ครั้ง ต่อเวลา บังคับส่ง ให้สอบใหม่
 *  • ผลสอบ + วิเคราะห์ข้อสอบ (ค่า p, r และการเลือกตัวเลือก) บันทึกค่าสถิติกลับลงคลัง
 * วางเป็นไฟล์ใหม่ชื่อ TGeoExam ต่อจาก Code.gs (ลำดับหลัง Code.gs) แท็บใหม่สร้างให้เองเมื่อใช้ครั้งแรก
 */
(function () {
  if (typeof API === 'undefined') return;
  var BK = 'คลังข้อสอบ', BH = ['ID', 'Type', 'Questions', 'A', 'B', 'C', 'D', 'E', 'Answer', 'Url รูปภาพ', 'Url รูปภาพ เสียง', 'Explanation', 'Set', 'Category', 'Indicator', 'Owner', 'Status', 'Review Note', 'Last P', 'Last D', 'Last N', 'Stats Date'];
  /* คอลัมน์เดียวกับ NR E-Testing: 0 ID 1 Type 2 Questions 3–7 A–E 8 Answer 9 รูป 10 เสียง 11 Explanation 12 Set 13 Category 14 Indicator 15 Owner 16 Status 17 Review 18–21 สถิติ */
  var cE = 11, cSet = 12, cCat = 13, cInd = 14, cOwn = 15, cSt = 16;
  var RD = 'รอบสอบ', RH = ['รหัสรอบ', 'ชื่อรอบสอบ', 'ชุดข้อสอบ (Set)', 'หมวด (Category) เว้นว่าง = ทุกหมวด', 'จำนวนข้อ (0 = ทั้งชุด)', 'เวลา (นาที)', 'เปิดสอบ', 'ปิดสอบ', 'สอบได้ (ครั้ง)', 'สุ่มลำดับข้อ', 'สุ่มตัวเลือก', 'บังคับเต็มจอ', 'ออกนอกหน้าได้ (ครั้ง) 0 = ไม่จำกัด', 'แสดงผลหลังส่ง (none/score/answer)', 'ผู้มีสิทธิ์สอบ (all / ห้อง / ระดับชั้น / ภายนอก / เลขประจำตัว คั่นด้วย ,)', 'รหัสห้องสอบ (เว้นว่างได้)', 'เกณฑ์ผ่าน (%)', 'สถานะ (เปิด/ปิด)', 'คำชี้แจง', 'สร้างเมื่อ'];
  var RS = 'ผลสอบ', SH2 = ['รหัสการสอบ', 'รหัสรอบ', 'เลขประจำตัว', 'ชื่อ', 'ห้อง/โรงเรียน', 'เริ่ม', 'กำหนดส่ง', 'ส่งเมื่อ', 'สถานะ', 'คะแนน', 'เต็ม', 'ร้อยละ', 'ข้อสอบ (JSON)', 'คำตอบ (JSON)', 'ออกนอกหน้า (ครั้ง)', 'บันทึกเหตุการณ์ (JSON)', 'สัญญาณล่าสุด', 'ทำแล้ว (ข้อ)', 'ต่อเวลา (นาที)', 'อุปกรณ์'];
  var GRACE = 90, ONLINE = 75, IDEMO = typeof __mock !== 'undefined' || typeof DriveApp === 'undefined';
  var tab = function (n, h) { var s = ss().getSheetByName(n); if (!s) { s = ss().insertSheet(n); s.getRange(1, 1, 1, h.length).setValues([h]); s.setFrozenRows(1); } return s; };
  var rows = function (n, h) { var s = tab(n, h), k = s.getLastRow(); return k < 2 ? [] : s.getRange(2, 1, k - 1, h.length).getValues(); };
  var T = function (d) { return d instanceof Date ? d.getTime() : (d ? (new Date(d)).getTime() || 0 : 0); };
  var bool = function (v, def) { if (v === '' || v === null || v === undefined) return !!def; return v === true || /^(true|1|ใช่|y|yes|เปิด)$/i.test(String(v)); };
  var LET = 'ABCDE';
  var bankCache = null;
  var bankAll = function () {
    if (bankCache) return bankCache;
    bankCache = rows(BK, BH).filter(function (r) { return r[0] !== ''; }).map(function (r, i) { return { row: i + 2, r: r }; });
    return bankCache;
  };
  var setsOf = function (r) { return String(r[cSet] || '').split(',').map(function (x) { return x.trim(); }).filter(String); };
  var approved = function (r) { var s = String(r[cSt] || '').toLowerCase(); return s === '' || s === 'approved' || s === 'อนุมัติ'; };
  var opts = function (r) { var o = []; for (var i = 0; i < 5; i++) if (String(r[3 + i]).trim() !== '') o.push(i); return o; };
  var ansIdx = function (r) { return LET.indexOf(String(r[8]).trim().toUpperCase().charAt(0)); };
  var stuRow = function (id) { var f = findRow(sheet('STU'), id); return f ? f.values : null; };
  var stuInfo = function (v, stu) {
    if (!v) return { id: stu.id, name: stu.name || stu.first || stu.id, room: stu.room || '', type: stu.type || 'ใน', grade: '' };
    return { id: sid(v[0]), name: v[1] + v[2] + ' ' + v[3], room: String(v[4]), type: v[11] === 'ภายนอก' ? 'ภายนอก' : 'ใน', school: String(v[12] || ''), grade: String(v[14] || String(v[4]).split('/')[0]) };
  };
  var eligible = function (rd, s) {
    var t = String(rd[14] || 'all').split(',').map(function (x) { return x.trim(); }).filter(String);
    if (!t.length || t.indexOf('all') >= 0) return true;
    return t.indexOf(s.id) >= 0 || (s.type === 'ภายนอก' ? t.indexOf('ภายนอก') >= 0 : t.indexOf(s.room) >= 0 || t.indexOf(s.grade) >= 0);
  };
  var roundView = function (r) {
    return { id: String(r[0]), title: String(r[1]), set: String(r[2]), cat: String(r[3] || ''), count: num(r[4]), minutes: num(r[5]) || 60, open: T(r[6]), close: T(r[7]), attempts: num(r[8]) || 1,
      shuffleQ: bool(r[9], true), shuffleO: bool(r[10], true), fullscreen: bool(r[11], true), maxLeave: r[12] === '' ? 3 : num(r[12]), show: String(r[13] || 'score'), target: String(r[14] || 'all'), key: String(r[15] || ''), pass: num(r[16]) || 60, status: String(r[17] || 'ปิด'), note: String(r[18] || '') };
  };
  /* ชุดฝึกอัตโนมัติ: ทุกชุดในคลังเปิดให้นักเรียนสอบได้ทันที (ครูปรับค่าได้ในหน้าครู) */
  var AUTO_DEF = { on: true, show: 'answer', fullscreen: true, maxLeave: 3, perQ: 1.2, cap: 150, attempts: 0 };
  var autoCfg = function () { var c = {}; try { c = JSON.parse(PropertiesService.getScriptProperties().getProperty('exam_auto') || '{}'); } catch (e) {} var o = {}; Object.keys(AUTO_DEF).forEach(function (k) { o[k] = c[k] === undefined ? AUTO_DEF[k] : c[k]; }); return o; };
  var setCounts = function () { var m = {}; bankAll().forEach(function (b) { if (!approved(b.r)) return; setsOf(b.r).forEach(function (x) { m[x] = (m[x] || 0) + 1; }); }); return m; };
  var autoRow = function (name, size, a) {
    var m = /สุ่ม\s*(\d+)/.exec(name), cnt = m ? Number(m[1]) : (size > a.cap ? a.cap : 0), n = cnt || size;
    return ['S:' + name, name, name, '', n, Math.max(5, Math.round(n * a.perQ)), '', '', a.attempts > 0 ? a.attempts : 999, true, true, !!a.fullscreen, num(a.maxLeave), a.show, 'all', '', 60, 'เปิด', 'ชุดฝึกเปิดอัตโนมัติ • ' + (cnt ? 'สุ่ม ' + n + ' ข้อจาก ' + size + ' ข้อ' : n + ' ข้อ') + ' • สอบซ้ำได้', ''];
  };
  var autoRounds = function () { var a = autoCfg(); if (!a.on) return []; var m = setCounts(); return Object.keys(m).sort().map(function (k) { return autoRow(k, m[k], a); }); };
  var findRound = function (id) { if (String(id).indexOf('S:') === 0) { var a = autoCfg(), nm = String(id).slice(2), m = setCounts(); if (!a.on || !m[nm]) return null; var ar = autoRow(nm, m[nm], a); return { row: 0, r: ar, v: roundView(ar), auto: true }; } var L = rows(RD, RH); for (var i = 0; i < L.length; i++) if (String(L[i][0]) === String(id)) return { row: i + 2, r: L[i], v: roundView(L[i]) }; return null; };
  var sessAll = function () { return rows(RS, SH2).map(function (r, i) { return { row: i + 2, r: r }; }).filter(function (x) { return x.r[0] !== ''; }); };
  var findSess = function (id) { var L = sessAll(); for (var i = 0; i < L.length; i++) if (String(L[i].r[0]) === String(id)) return L[i]; return null; };
  var putSess = function (x) { tab(RS, SH2).getRange(x.row, 1, 1, SH2.length).setValues([x.r]); };
  var deadline = function (r) { return T(r[6]) + num(r[18]) * 60000; };
  var stateOf = function (rd, now) { if (rd.status !== 'เปิด') return 'closed'; if (rd.open && now < rd.open) return 'soon'; if (rd.close && now > rd.close) return 'ended'; return 'open'; };

  /* ตรวจคำตอบ (ใช้ทั้งตอนส่งเอง หมดเวลา และครูบังคับส่ง) */
  var grade = function (x, status) {
    var qs = safe(x.r[12]).q || [], ans = safe(x.r[13]), byId = {}, score = 0;
    bankAll().forEach(function (b) { byId[String(b.r[0])] = b.r; });
    qs.forEach(function (q) { var b = byId[q.id], a = ans[q.id]; if (b && a !== undefined && a !== null && q.o[a] === ansIdx(b)) score++; });
    x.r[7] = new Date(); x.r[8] = status; x.r[9] = score; x.r[10] = qs.length; x.r[11] = qs.length ? Math.round(score * 1000 / qs.length) / 10 : 0;
    putSess(x);
  };
  var sweep = function () { /* ส่งให้อัตโนมัติเมื่อหมดเวลา + เวลาผ่อนผัน */
    var now = Date.now();
    sessAll().forEach(function (x) { if (String(x.r[8]) === 'กำลังสอบ' && now > deadline(x.r) + GRACE * 1000) grade(x, 'หมดเวลา (ส่งอัตโนมัติ)'); });
  };
  var review = function (x, rd) {
    var qs = safe(x.r[12]).q || [], ans = safe(x.r[13]), byId = {};
    bankAll().forEach(function (b) { byId[String(b.r[0])] = b.r; });
    return qs.map(function (q, i) { var b = byId[q.id]; if (!b) return null; var mine = ans[q.id], key = q.o.indexOf(ansIdx(b));
      return { n: i + 1, q: String(b[2]), img: String(b[9] || ''), c: q.o.map(function (k) { return String(b[3 + k]); }), mine: mine === undefined ? null : mine, key: key, ok: mine === key, e: String(b[cE] || '') }; }).filter(Boolean);
  };
  var result = function (x, rd) {
    var o = { sid: String(x.r[0]), status: String(x.r[8]), score: num(x.r[9]), full: num(x.r[10]), pct: num(x.r[11]), pass: num(x.r[11]) >= rd.pass, passPct: rd.pass, show: rd.show, title: rd.title, leave: num(x.r[14]) };
    if (rd.show === 'none') { o.score = null; o.pct = null; o.pass = null; }
    if (rd.show === 'answer') o.review = review(x, rd);
    return o;
  };
  var paper = function (x, rd) { /* ข้อสอบสำหรับหน้าเว็บ ไม่มีเฉลย */
    var qs = safe(x.r[12]).q || [], byId = {};
    bankAll().forEach(function (b) { byId[String(b.r[0])] = b.r; });
    return qs.map(function (q) { var b = byId[q.id] || []; return { id: q.id, q: String(b[2] || '(ข้อนี้ถูกลบจากคลัง)'), img: String(b[9] || ''), c: q.o.map(function (k) { return String(b[3 + k] || ''); }) }; });
  };

  /* ---------------- นักเรียน ---------------- */
  API.examList = function (p) {
    var stu = auth(p.token), me = stuInfo(stuRow(stu.id), stu), now = Date.now();
    sweep();
    var mine = sessAll().filter(function (x) { return sid(x.r[2]) === me.id; });
    return rows(RD, RH).filter(function (r) { return r[0] !== '' && String(r[17]) !== 'ซ่อน'; }).concat(autoRounds()).map(roundView).filter(function (rd) { return rd.status === 'เปิด' && eligible(rd, me); }).map(function (rd) {
      var my = mine.filter(function (x) { return String(x.r[1]) === rd.id; }), active = my.filter(function (x) { return String(x.r[8]) === 'กำลังสอบ'; })[0];
      var done = my.filter(function (x) { return String(x.r[8]) !== 'กำลังสอบ'; }), best = null;
      done.forEach(function (x) { if (best === null || num(x.r[11]) > best) best = num(x.r[11]); });
      return { id: rd.id, title: rd.title, minutes: rd.minutes, count: rd.count, open: rd.open, close: rd.close, state: stateOf(rd, now), attempts: rd.attempts, used: my.length, active: !!active, needKey: !!rd.key, fullscreen: rd.fullscreen, maxLeave: rd.maxLeave, note: rd.note,
        auto: rd.id.indexOf('S:') === 0, best: rd.show === 'none' ? null : best, last: done.length ? String(done[done.length - 1].r[0]) : '' };
    }).sort(function (a, b) { return (a.auto ? 1 : 0) - (b.auto ? 1 : 0) || (a.state === 'open' ? 0 : 1) - (b.state === 'open' ? 0 : 1) || b.open - a.open; });
  };
  API.examStart = function (p) {
    var stu = auth(p.token), me = stuInfo(stuRow(stu.id), stu), now = Date.now();
    var f = findRound(p.roundId); if (!f) throw new Error('ไม่พบรอบสอบ');
    var rd = f.v, st = stateOf(rd, now);
    if (!eligible(rd, me)) throw new Error('คุณไม่มีสิทธิ์สอบรอบนี้');
    return locked(function () {
      bankCache = null; sweep();
      var my = sessAll().filter(function (x) { return sid(x.r[2]) === me.id && String(x.r[1]) === rd.id; });
      var act = my.filter(function (x) { return String(x.r[8]) === 'กำลังสอบ'; })[0];
      if (!act) {
        if (st === 'soon') throw new Error('ยังไม่ถึงเวลาเปิดสอบ');
        if (st !== 'open') throw new Error('รอบสอบนี้ปิดแล้ว');
        if (my.length >= rd.attempts) throw new Error('ใช้สิทธิ์สอบครบ ' + rd.attempts + ' ครั้งแล้ว');
        if (rd.key && String(p.key || '').trim().toUpperCase() !== rd.key.trim().toUpperCase()) throw new Error('รหัสห้องสอบไม่ถูกต้อง');
        var sets = rd.set.split(',').map(function (s) { return s.trim(); }).filter(String), cats = rd.cat.split(',').map(function (s) { return s.trim(); }).filter(String);
        var pool = bankAll().filter(function (b) { var bs = setsOf(b.r); return approved(b.r) && opts(b.r).length >= 2 && ansIdx(b.r) >= 0 && sets.some(function (s) { return bs.indexOf(s) >= 0; }) && (!cats.length || cats.some(function (c) { return String(b.r[cCat]).indexOf(c) === 0; })); });
        if (!pool.length) throw new Error('ชุดข้อสอบนี้ยังไม่มีข้อสอบในคลัง แจ้งครู');
        if (rd.shuffleQ || (rd.count && rd.count < pool.length)) pool = shuffleArr(pool);
        if (rd.count && rd.count < pool.length) pool = pool.slice(0, rd.count);
        if (!rd.shuffleQ) pool.sort(function (a, b) { return a.row - b.row; });
        var qs = pool.map(function (b) { var o = opts(b.r); return { id: String(b.r[0]), o: rd.shuffleO ? shuffleArr(o) : o }; });
        var s = tab(RS, SH2), id = 'X' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyMMddHHmmss') + Math.floor(Math.random() * 900 + 100);
        var start = new Date(), dl = rd.close ? Math.min(now + rd.minutes * 60000, rd.close + 0) : now + rd.minutes * 60000;
        var row = [id, rd.id, "'" + me.id, me.name, me.type === 'ภายนอก' ? me.school : me.room, start, new Date(dl), '', 'กำลังสอบ', '', qs.length, '', JSON.stringify({ q: qs }), '{}', 0, '[]', start, 0, 0, clean(p.device).slice(0, 120)];
        s.appendRow(row);
        act = { row: s.getLastRow(), r: row };
      }
      return { sid: String(act.r[0]), title: rd.title, note: rd.note, deadline: deadline(act.r), now: Date.now(), fullscreen: rd.fullscreen, maxLeave: rd.maxLeave, leave: num(act.r[14]), answers: safe(act.r[13]), questions: paper(act, rd), name: me.name, sidShow: me.id };
    });
  };
  var mySess = function (p) {
    var stu = auth(p.token), x = findSess(p.sid);
    if (!x || sid(x.r[2]) !== String(stu.id)) throw new Error('ไม่พบการสอบนี้');
    return x;
  };
  API.examSave = function (p) {
    var x = mySess(p), f = findRound(x.r[1]);
    if (String(x.r[8]) !== 'กำลังสอบ') return { done: true, result: result(x, f.v) };
    var a = p.answers && typeof p.answers === 'object' ? p.answers : {}, clip = {};
    Object.keys(a).slice(0, 500).forEach(function (k) { var n = Number(a[k]); if (n >= 0 && n < 5) clip[String(k).slice(0, 30)] = n; });
    x.r[13] = JSON.stringify(clip); x.r[16] = new Date(); x.r[17] = Object.keys(clip).length;
    if (Date.now() > deadline(x.r) + GRACE * 1000) { grade(x, 'หมดเวลา (ส่งอัตโนมัติ)'); return { done: true, result: result(x, f.v) }; }
    putSess(x);
    return { done: false, deadline: deadline(x.r), now: Date.now(), leave: num(x.r[14]) };
  };
  API.examEvent = function (p) {
    var x = mySess(p), f = findRound(x.r[1]), rd = f.v;
    if (String(x.r[8]) !== 'กำลังสอบ') return { done: true, result: result(x, rd) };
    var log = safe(x.r[15]); if (!(log instanceof Array)) log = [];
    var type = clean(p.type).slice(0, 30), count = /leave|blur|hidden|fullscreen/.test(type);
    log.push({ t: Utilities.formatDate(new Date(), 'Asia/Bangkok', 'HH:mm:ss'), e: type, d: clean(p.detail).slice(0, 80) });
    if (log.length > 200) log = log.slice(-200);
    if (count) x.r[14] = num(x.r[14]) + 1;
    x.r[15] = JSON.stringify(log); x.r[16] = new Date();
    if (p.answers) { var a = {}; Object.keys(p.answers).forEach(function (k) { var n = Number(p.answers[k]); if (n >= 0 && n < 5) a[k] = n; }); x.r[13] = JSON.stringify(a); x.r[17] = Object.keys(a).length; }
    if (count && rd.maxLeave > 0 && num(x.r[14]) > rd.maxLeave) { grade(x, 'ถูกส่งอัตโนมัติ (ออกนอกหน้าเกินกำหนด)'); return { done: true, forced: true, result: result(x, rd) }; }
    putSess(x);
    return { done: false, leave: num(x.r[14]), max: rd.maxLeave };
  };
  API.examSubmit = function (p) {
    var x = mySess(p), f = findRound(x.r[1]);
    return locked(function () {
      x = findSess(p.sid);
      if (String(x.r[8]) === 'กำลังสอบ') {
        if (p.answers) { var a = {}; Object.keys(p.answers).forEach(function (k) { var n = Number(p.answers[k]); if (n >= 0 && n < 5) a[k] = n; }); x.r[13] = JSON.stringify(a); x.r[17] = Object.keys(a).length; }
        grade(x, Date.now() > deadline(x.r) + GRACE * 1000 ? 'ส่งช้า' : 'ส่งแล้ว');
      }
      return result(x, f.v);
    });
  };
  API.examResult = function (p) { var x = mySess(p), f = findRound(x.r[1]); return result(x, f.v); };

  /* ---------------- ครู: คลังข้อสอบ ---------------- */
  var bankItem = function (b, full) {
    var r = b.r, o = { id: String(r[0]), q: String(r[2]), c: [3, 4, 5, 6, 7].map(function (i) { return String(r[i]); }), a: String(r[8]), img: String(r[9] || ''), set: String(r[cSet] || ''), cat: String(r[cCat] || ''), ind: String(r[cInd] || ''), owner: String(r[cOwn] || ''), status: String(r[cSt] || ''), p: r[18] === '' ? '' : num(r[18]), d: r[19] === '' ? '' : num(r[19]), n: num(r[20]) };
    if (full) o.e = String(r[cE] || ''); else o.e = String(r[cE] || '').slice(0, 140);
    return o;
  };
  API.adminExamSets = function (p) {
    admin(p.token); bankCache = null;
    var sets = {}, cats = {}, total = 0, pend = 0;
    bankAll().forEach(function (b) { total++; if (!approved(b.r)) pend++; setsOf(b.r).forEach(function (s) { sets[s] = (sets[s] || 0) + 1; }); var c = String(b.r[cCat] || ''); if (c) cats[c] = (cats[c] || 0) + 1; });
    return { total: total, pending: pend, sets: Object.keys(sets).sort().map(function (k) { return { name: k, n: sets[k] }; }), cats: Object.keys(cats).sort().map(function (k) { return { name: k, n: cats[k] }; }) };
  };
  API.adminExamBank = function (p) {
    admin(p.token); bankCache = null;
    var q = String(p.q || '').toLowerCase().trim(), set = String(p.set || ''), st = String(p.status || ''), page = Math.max(0, num(p.page)), per = 30;
    var L = bankAll().filter(function (b) {
      if (set && setsOf(b.r).indexOf(set) < 0) return false;
      if (st === 'pending' && approved(b.r)) return false; if (st === 'approved' && !approved(b.r)) return false;
      if (q && (String(b.r[0]) + ' ' + b.r[2] + ' ' + b.r[3] + ' ' + b.r[4] + ' ' + b.r[5] + ' ' + b.r[6]).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    return { total: L.length, page: page, per: per, items: L.slice(page * per, page * per + per).map(function (b) { return bankItem(b, true); }) };
  };
  API.adminExamBankSave = function (p) {
    admin(p.token); var it = p.item || {};
    var q = String(it.q || '').trim(), c = (it.c || []).map(function (x) { return String(x || '').trim(); }), a = String(it.a || '').toUpperCase().charAt(0);
    if (!q) throw new Error('ใส่โจทย์'); if (c.filter(String).length < 2) throw new Error('ใส่ตัวเลือกอย่างน้อย 2 ข้อ');
    if (LET.indexOf(a) < 0 || !c[LET.indexOf(a)]) throw new Error('เลือกคำตอบที่ถูกต้อง');
    return locked(function () {
      bankCache = null; var s = tab(BK, BH), L = bankAll(), id = String(it.id || '').trim(), hit = null;
      if (id) L.forEach(function (b) { if (String(b.r[0]) === id) hit = b; });
      var row = hit ? hit.r.slice() : BH.map(function () { return ''; });
      if (!hit) { var mx = 0; L.forEach(function (b) { var n = Number(b.r[0]); if (n > mx) mx = n; }); row[0] = id || String(mx ? mx + 1 : 90001); row[1] = 'single'; row[cOwn] = 'ครู'; }
      row[2] = q; for (var i = 0; i < 5; i++) row[3 + i] = c[i] || ''; row[8] = a; row[9] = String(it.img || '').trim(); row[cE] = String(it.e || ''); row[cSet] = String(it.set || '').trim(); row[cCat] = String(it.cat || '').trim(); row[cInd] = String(it.ind || '').trim();
      row[cSt] = it.status === 'pending' ? 'pending' : 'approved';
      if (hit) s.getRange(hit.row, 1, 1, BH.length).setValues([row]); else s.appendRow(row);
      bankCache = null; return 'บันทึกข้อ ' + row[0] + ' แล้ว';
    });
  };
  API.adminExamBankDelete = function (p) {
    admin(p.token);
    return locked(function () { bankCache = null; var L = bankAll(), hit = L.filter(function (b) { return String(b.r[0]) === String(p.id); })[0]; if (!hit) throw new Error('ไม่พบข้อนี้'); tab(BK, BH).deleteRow(hit.row); bankCache = null; return 'ลบข้อ ' + p.id + ' แล้ว'; });
  };
  API.adminExamBankStatus = function (p) {
    admin(p.token);
    return locked(function () { bankCache = null; var ids = [].concat(p.ids || p.id || []).map(String), s = tab(BK, BH), n = 0; bankAll().forEach(function (b) { if (ids.indexOf(String(b.r[0])) >= 0) { s.getRange(b.row, cSt + 1).setValue(p.status === 'pending' ? 'pending' : 'approved'); n++; } }); bankCache = null; return 'ปรับสถานะ ' + n + ' ข้อ'; });
  };
  var parseCsv = function (t) {
    var out = [], row = [], cur = '', q = false, i = 0, ch;
    t = String(t || '').replace(/^\uFEFF/, '');
    for (; i < t.length; i++) { ch = t.charAt(i);
      if (q) { if (ch === '"') { if (t.charAt(i + 1) === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t.charAt(i + 1) === '\n') i++; row.push(cur); out.push(row); row = []; cur = ''; } else cur += ch; }
    if (cur !== '' || row.length) { row.push(cur); out.push(row); }
    return out.filter(function (r) { return r.join('').trim() !== ''; });
  };
  API.adminExamImport = function (p) {
    admin(p.token);
    var grid;
    if (p.csv) grid = parseCsv(p.csv);
    else if (p.url) {
      if (IDEMO) throw new Error('โหมดทดลองนำเข้าจากลิงก์ไม่ได้ ใช้ไฟล์ CSV แทน');
      var book = SpreadsheetApp.openByUrl(String(p.url).trim()), sh = p.sheetName ? book.getSheetByName(p.sheetName) : null;
      if (!sh) sh = book.getSheets().filter(function (x) { var h = x.getRange(1, 1, 1, Math.max(1, x.getLastColumn())).getValues()[0].join('|'); return /Questions/.test(h) && /Answer/.test(h); })[0];
      if (!sh) throw new Error('ไม่พบแท็บที่มีหัวคอลัมน์ Questions และ Answer');
      grid = sh.getDataRange().getValues();
    } else throw new Error('เลือกไฟล์ CSV หรือวางลิงก์ Google Sheet');
    if (grid.length < 2) throw new Error('ไม่มีข้อมูล');
    var head = grid[0].map(function (h) { return String(h).trim(); }), col = {};
    BH.forEach(function (h) { col[h] = head.indexOf(h); });
    if (col.Questions < 0 || col.Answer < 0) throw new Error('หัวคอลัมน์ต้องมี Questions และ Answer (รูปแบบเดียวกับ NR E-Testing)');
    return locked(function () {
      bankCache = null; var s = tab(BK, BH), have = {}, mx = 0, add = [], upd = 0, skip = 0;
      if (p.mode === 'replace' && s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, BH.length).clearContent();
      bankCache = null; var L = p.mode === 'replace' ? [] : bankAll();
      L.forEach(function (b) { have[String(b.r[0])] = b; var n = Number(b.r[0]); if (n > mx) mx = n; });
      grid.slice(1).forEach(function (g) {
        var row = BH.map(function (h) { return col[h] >= 0 ? g[col[h]] : ''; });
        if (String(row[2]).trim() === '' || String(row[8]).trim() === '') { skip++; return; }
        if (String(row[0]).trim() === '') row[0] = String(++mx);
        row[1] = row[1] || 'single'; row[0] = String(row[0]);
        var h = have[row[0]];
        if (h) { if (p.mode === 'skip') { skip++; return; } s.getRange(h.row, 1, 1, BH.length).setValues([row]); upd++; }
        else { add.push(row); have[row[0]] = { row: -1, r: row }; }
      });
      if (add.length) { var start = s.getLastRow() + 1; for (var i = 0; i < add.length; i += 500) { var part = add.slice(i, i + 500); s.getRange(start + i, 1, part.length, BH.length).setValues(part); } }
      bankCache = null;
      return 'นำเข้าใหม่ ' + add.length + ' ข้อ • อัปเดต ' + upd + ' ข้อ • ข้าม ' + skip + ' แถว';
    });
  };

  /* ---------------- ครู: รอบสอบ ---------------- */
  API.adminExamRounds = function (p) {
    admin(p.token); sweep();
    var cnt = {}; sessAll().forEach(function (x) { var k = String(x.r[1]); cnt[k] = cnt[k] || { n: 0, live: 0 }; cnt[k].n++; if (String(x.r[8]) === 'กำลังสอบ') cnt[k].live++; });
    var now = Date.now();
    return rows(RD, RH).filter(function (r) { return r[0] !== ''; }).map(function (r) { var v = roundView(r); v.state = stateOf(v, now); v.taken = (cnt[v.id] || {}).n || 0; v.live = (cnt[v.id] || {}).live || 0; return v; }).reverse();
  };
  API.adminExamRoundSave = function (p) {
    admin(p.token); var v = p.round || {};
    var title = clean(v.title).slice(0, 120); if (!title) throw new Error('ตั้งชื่อรอบสอบ');
    if (!clean(v.set)) throw new Error('เลือกชุดข้อสอบ');
    var toD = function (x) { var t = Number(x) || T(x); return t ? new Date(t) : ''; };
    return locked(function () {
      var s = tab(RD, RH), f = v.id ? findRound(v.id) : null, id = f ? f.v.id : 'R' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyMMddHHmmss');
      var row = [id, title, clean(v.set), clean(v.cat), Math.max(0, num(v.count)), Math.max(1, num(v.minutes) || 60), toD(v.open), toD(v.close), Math.max(1, num(v.attempts) || 1), !!v.shuffleQ, !!v.shuffleO, !!v.fullscreen, Math.max(0, num(v.maxLeave)), /^(none|score|answer)$/.test(v.show) ? v.show : 'score', clean(v.target) || 'all', clean(v.key).toUpperCase().slice(0, 20), num(v.pass) || 60, v.status === 'เปิด' ? 'เปิด' : 'ปิด', clean(v.note).slice(0, 500), f ? f.r[19] : new Date()];
      if (f) s.getRange(f.row, 1, 1, RH.length).setValues([row]); else s.appendRow(row);
      return { id: id, msg: 'บันทึกรอบสอบแล้ว' };
    });
  };
  API.adminExamRoundDelete = function (p) {
    admin(p.token);
    return locked(function () { var f = findRound(p.id); if (!f) throw new Error('ไม่พบรอบสอบ'); tab(RD, RH).deleteRow(f.row); return 'ลบรอบสอบแล้ว (ผลสอบเดิมยังอยู่ในแท็บ ผลสอบ)'; });
  };
  var sessView = function (x, now) {
    var r = x.r, dl = deadline(r), live = String(r[8]) === 'กำลังสอบ', hb = T(r[16]), log = safe(r[15]);
    return { sid: String(r[0]), id: sid(r[2]), name: String(r[3]), room: String(r[4]), start: fmt(r[5]), end: fmt(r[7]), status: String(r[8]), score: r[9] === '' ? '' : num(r[9]), full: num(r[10]), pct: r[11] === '' ? '' : num(r[11]),
      leave: num(r[14]), done: num(r[17]), extra: num(r[18]), left: live ? Math.max(0, Math.round((dl - now) / 1000)) : 0, online: live && now - hb < ONLINE * 1000, log: log instanceof Array ? log.slice(-8) : [], device: String(r[19] || '') };
  };
  API.adminExamMonitor = function (p) {
    admin(p.token); sweep(); var now = Date.now();
    return sessAll().filter(function (x) { return String(x.r[1]) === String(p.roundId); }).map(function (x) { return sessView(x, now); }).sort(function (a, b) { return (b.status === 'กำลังสอบ') - (a.status === 'กำลังสอบ') || String(a.room).localeCompare(String(b.room)) || String(a.name).localeCompare(String(b.name)); });
  };
  API.adminExamExtend = function (p) {
    admin(p.token);
    return locked(function () { var x = findSess(p.sid); if (!x) throw new Error('ไม่พบการสอบ'); x.r[18] = num(x.r[18]) + num(p.minutes); if (String(x.r[8]) !== 'กำลังสอบ') { x.r[8] = 'กำลังสอบ'; x.r[7] = ''; x.r[9] = ''; x.r[11] = ''; } putSess(x); return 'ต่อเวลา ' + p.minutes + ' นาทีแล้ว'; });
  };
  API.adminExamForce = function (p) {
    admin(p.token);
    return locked(function () { var ids = [].concat(p.sids || p.sid || []).map(String), n = 0; sessAll().forEach(function (x) { if (ids.indexOf(String(x.r[0])) >= 0 && String(x.r[8]) === 'กำลังสอบ') { grade(x, 'ครูสั่งส่ง'); n++; } }); return 'สั่งส่ง ' + n + ' คนแล้ว'; });
  };
  API.adminExamReset = function (p) {
    admin(p.token);
    return locked(function () { var x = findSess(p.sid); if (!x) throw new Error('ไม่พบการสอบ'); tab(RS, SH2).deleteRow(x.row); return 'ลบผลครั้งนี้แล้ว นักเรียนสอบใหม่ได้'; });
  };
  API.adminExamDetail = function (p) {
    admin(p.token); var x = findSess(p.sid); if (!x) throw new Error('ไม่พบการสอบ'); var f = findRound(x.r[1]);
    var v = sessView(x, Date.now()); v.log = safe(x.r[15]); v.review = review(x, f ? f.v : { pass: 60 }); return v;
  };
  API.adminExamAnalysis = function (p) {
    admin(p.token); sweep(); bankCache = null;
    var S = sessAll().filter(function (x) { return String(x.r[1]) === String(p.roundId) && String(x.r[8]) !== 'กำลังสอบ'; });
    var byId = {}; bankAll().forEach(function (b) { byId[String(b.r[0])] = b.r; });
    var recs = S.map(function (x) { return { score: num(x.r[9]), full: num(x.r[10]), q: safe(x.r[12]).q || [], a: safe(x.r[13]) }; }).sort(function (a, b) { return b.score - a.score; });
    var n = recs.length, k = Math.max(1, Math.round(n * 0.27)), hi = recs.slice(0, k), lo = recs.slice(Math.max(0, n - k));
    var items = {};
    recs.forEach(function (rc, idx) {
      rc.q.forEach(function (q) { var b = byId[q.id]; if (!b) return; var it = items[q.id] = items[q.id] || { id: q.id, q: String(b[2]).slice(0, 120), key: LET.charAt(ansIdx(b)), n: 0, right: 0, hi: 0, lo: 0, hiN: 0, loN: 0, pick: { A: 0, B: 0, C: 0, D: 0, E: 0, '-': 0 } };
        var a = rc.a[q.id], orig = a === undefined || a === null ? -1 : q.o[a], ok = orig === ansIdx(b);
        it.n++; if (ok) it.right++; it.pick[orig < 0 ? '-' : LET.charAt(orig)]++;
        if (idx < k) { it.hiN++; if (ok) it.hi++; } if (idx >= n - k) { it.loN++; if (ok) it.lo++; } });
    });
    var L = Object.keys(items).map(function (id) { var it = items[id]; it.p = it.n ? Math.round(it.right * 100 / it.n) / 100 : 0; it.r = (it.hiN && it.loN) ? Math.round((it.hi / it.hiN - it.lo / it.loN) * 100) / 100 : 0;
      it.note = it.p < 0.2 ? 'ยากมาก' : it.p > 0.8 ? 'ง่ายมาก' : 'พอเหมาะ'; if (it.r < 0.2) it.note += ' • จำแนกต่ำ ควรปรับ'; return it; });
    var scores = recs.map(function (r) { return r.full ? r.score * 100 / r.full : 0; }), mean = scores.length ? scores.reduce(function (s, x) { return s + x; }, 0) / scores.length : 0;
    var sd = scores.length ? Math.sqrt(scores.reduce(function (s, x) { return s + (x - mean) * (x - mean); }, 0) / scores.length) : 0;
    return { n: n, mean: Math.round(mean * 10) / 10, sd: Math.round(sd * 10) / 10, max: scores.length ? Math.round(Math.max.apply(null, scores)) : 0, min: scores.length ? Math.round(Math.min.apply(null, scores)) : 0, items: L };
  };
  API.adminExamSaveStats = function (p) {
    admin(p.token); var a = API.adminExamAnalysis(p);
    return locked(function () { bankCache = null; var s = tab(BK, BH), m = {}, c = 0; a.items.forEach(function (it) { m[it.id] = it; });
      bankAll().forEach(function (b) { var it = m[String(b.r[0])]; if (it) { s.getRange(b.row, 19, 1, 4).setValues([[it.p, it.r, it.n, new Date()]]); c++; } }); bankCache = null; return 'บันทึกค่า p, r ลงคลัง ' + c + ' ข้อ'; });
  };
  /* ---------------- ครู: ชุดฝึกอัตโนมัติ ---------------- */
  API.adminExamAuto = function (p) {
    admin(p.token); bankCache = null; sweep();
    if (p.cfg) { var c = p.cfg, o = { on: !!c.on, show: /^(none|score|answer)$/.test(c.show) ? c.show : 'answer', fullscreen: !!c.fullscreen, maxLeave: Math.max(0, num(c.maxLeave)), perQ: Math.max(0.3, Math.min(5, num(c.perQ) || 1.2)), cap: Math.max(10, num(c.cap) || 150), attempts: Math.max(0, num(c.attempts)) };
      PropertiesService.getScriptProperties().setProperty('exam_auto', JSON.stringify(o)); }
    var cnt = {}; sessAll().forEach(function (x) { var k = String(x.r[1]); if (k.indexOf('S:') !== 0) return; cnt[k] = cnt[k] || { n: 0, live: 0 }; cnt[k].n++; if (String(x.r[8]) === 'กำลังสอบ') cnt[k].live++; });
    var a = autoCfg(), m = setCounts();
    return { cfg: a, sets: Object.keys(m).sort().map(function (k) { var v = roundView(autoRow(k, m[k], a)); v.size = m[k]; v.taken = (cnt[v.id] || {}).n || 0; v.live = (cnt[v.id] || {}).live || 0; v.state = a.on ? 'open' : 'closed'; return v; }) };
  };
  /* ---------------- 📅 100 วัน กับฝัน (checklist นักเรียน) ---------------- */
  var PL = '100วัน', PH = ['เลขประจำตัว', 'ชื่อ', 'ห้อง/โรงเรียน', 'วันเริ่ม (วันที่ 1)', 'ติ๊กแล้ว (JSON)', 'อัปเดตล่าสุด'];
  var ymd = function (d) { return d ? Utilities.formatDate(d instanceof Date ? d : new Date(d), 'Asia/Bangkok', 'yyyy-MM-dd') : ''; };
  var planRow = function (id) { var L = rows(PL, PH); for (var i = 0; i < L.length; i++) if (sid(L[i][0]) === String(id)) return { row: i + 2, r: L[i] }; return null; };
  var subsOf = function (id) { /* ชุดที่นักเรียนส่งแล้ว → วันที่ส่ง */
    var rd = {}; rows(RD, RH).forEach(function (r) { rd[String(r[0])] = String(r[2] || ''); });
    var m = {}; sessAll().forEach(function (x) { if (sid(x.r[2]) !== String(id) || String(x.r[8]) === 'กำลังสอบ') return; var k = String(x.r[1]), sets = k.indexOf('S:') === 0 ? [k.slice(2)] : String(rd[k] || '').split(','); sets.forEach(function (st) { st = st.trim(); if (!st) return; (m[st] = m[st] || []).push(ymd(x.r[7] || x.r[5])); }); });
    return m;
  };
  /* รวมผลผ่านหน่วยจาก 3 เล่ม (แท็บ ผลรายหน่วย) → { รหัสนักเรียน: { '1': {หน่วย:1}, '2': {...}, '3': {...} } } */
  var bookIds = function () { var c = {}; try { c = JSON.parse(PropertiesService.getScriptProperties().getProperty('plan_books') || '{}'); } catch (e) {} return c; };
  var resOf = function (sp) { var sh = sp && sp.getSheetByName('ผลรายหน่วย'); if (!sh || sh.getLastRow() < 2) return []; return sh.getRange(2, 1, sh.getLastRow() - 1, 10).getValues(); };
  var unitsAll = function () {
    var ca = CacheService.getScriptCache(), hit = ca.get('plan_units'); if (hit) return JSON.parse(hit);
    var out = {}, b = bookIds(), add = function (bk, rowsR) { rowsR.forEach(function (r) { if (r[9] !== 'ผ่าน') return; var id = sid(r[0]); out[id] = out[id] || {}; (out[id][bk] = out[id][bk] || {})[sid(r[3])] = 1; }); };
    add('1', resOf(ss()));
    ['2', '3'].forEach(function (bk) { if (b[bk]) try { add(bk, resOf(SpreadsheetApp.openById(b[bk]))); } catch (e) {} });
    try { ca.put('plan_units', JSON.stringify(out), 90); } catch (e) {}
    return out;
  };
  var planOut = function (id, f) { return { start: f ? ymd(f.r[3]) : '', done: f ? (safe(f.r[4]) || {}) : {}, subs: subsOf(id), units: unitsAll()[id] || {}, today: ymd(new Date()) }; };
  API.adminPlanBooks = function (p) {
    admin(p.token);
    var b = bookIds(), pick = function (v) { var m = String(v || '').match(/[-\w]{25,}/); return m ? m[0] : ''; };
    if (p.save) {
      ['2', '3'].forEach(function (bk) { var v = p['b' + bk]; if (v === undefined) return; var id = pick(v); if (!id) { delete b[bk]; return; }
        var sp; try { sp = SpreadsheetApp.openById(id); } catch (e) { throw new Error('เปิด Sheet เล่ม ' + bk + ' ไม่ได้ ตรวจลิงก์และสิทธิ์ของบัญชีนี้'); }
        if (!sp.getSheetByName('ผลรายหน่วย')) throw new Error('Sheet เล่ม ' + bk + ' ไม่มีแท็บ ผลรายหน่วย'); b[bk] = id; });
      PropertiesService.getScriptProperties().setProperty('plan_books', JSON.stringify(b)); CacheService.getScriptCache().remove('plan_units');
    }
    var o = {}; ['2', '3'].forEach(function (bk) { o[bk] = { id: b[bk] || '', name: '' }; if (b[bk]) try { o[bk].name = SpreadsheetApp.openById(b[bk]).getName(); } catch (e) { o[bk].name = '⚠️ เปิดไม่ได้'; } });
    return o;
  };
  API.planGet = function (p) { var stu = auth(p.token); return planOut(stu.id, planRow(stu.id)); };
  API.planStart = function (p) {
    var stu = auth(p.token), me = stuInfo(stuRow(stu.id), stu), d = String(p.start || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error('เลือกวันเริ่ม');
    return locked(function () { var f = planRow(me.id), s = tab(PL, PH), row = ["'" + me.id, me.name, me.type === 'ภายนอก' ? me.school : me.room, d, f ? f.r[4] : '{}', new Date()];
      if (f) s.getRange(f.row, 1, 1, PH.length).setValues([row]); else s.appendRow(row); return planOut(me.id, planRow(me.id)); });
  };
  API.planMark = function (p) {
    var stu = auth(p.token), day = Math.floor(num(p.day));
    if (day < 1 || day > 100) throw new Error('วันไม่ถูกต้อง');
    return locked(function () { var f = planRow(stu.id); if (!f) throw new Error('ยังไม่ได้สมัคร 100 วัน'); var done = safe(f.r[4]) || {};
      if (p.done) done[day] = ymd(new Date()); else delete done[day];
      f.r[4] = JSON.stringify(done); f.r[5] = new Date(); tab(PL, PH).getRange(f.row, 1, 1, PH.length).setValues([f.r]); return { done: done }; });
  };
  API.adminPlanList = function (p) {
    admin(p.token); var U = unitsAll();
    return rows(PL, PH).filter(function (r) { return r[0] !== ''; }).map(function (r) { var id = sid(r[0]); return { id: id, name: String(r[1]), room: String(r[2]), start: ymd(r[3]), done: safe(r[4]) || {}, subs: subsOf(id), units: U[id] || {}, updated: fmt(r[5]) }; });
  };
  API.adminPlanReset = function (p) {
    admin(p.token);
    return locked(function () { var f = planRow(p.id); if (!f) throw new Error('ไม่พบ'); tab(PL, PH).deleteRow(f.row); return 'ลบการสมัคร 100 วันของ ' + p.id + ' แล้ว'; });
  };
})();
