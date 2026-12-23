/**
 * TGeo บทเรียนออนไลน์ สอวน. ภูมิศาสตร์ — API สำหรับหน้าเว็บบน GitHub Pages
 * ครูสรเพชร อาจเดช • โรงเรียนนางรอง
 *
 * ติดตั้ง: เปิด Google Sheet "TGeo ภูมิศาสตร์กายภาพ ฐานข้อมูลบทเรียนออนไลน์" > ส่วนขยาย > Apps Script
 *   วางไฟล์นี้ > Run setup (อนุญาตสิทธิ์) > Deploy > New deployment > Web app
 *   Execute as: Me • Who has access: Anyone > คัดลอก URL ลงท้าย /exec ไปใส่ใน config.js ของหน้าเว็บ
 *
 * หมายเหตุ: แบบทดสอบก่อน/หลังเรียนสุ่มและตรวจที่เซิร์ฟเวอร์ (serverGrade) • แบบฝึกหัดตรวจที่เบราว์เซอร์
 * ติวสด (live quiz) เก็บสถานะห้องใน CacheService อายุ 6 ชั่วโมง
 */

var SH = {
  SET: 'ตั้งค่า', OUT: 'โครงหลักสูตร', STU: 'นักเรียน', PROG: 'ความก้าวหน้า', RES: 'ผลรายหน่วย',
  ATT: 'ประวัติการทำแบบทดสอบ', LOG: 'ประวัติการเข้าใช้', CERT: 'เกียรติบัตร', TASK: 'ใบงาน', STAT: 'สถิติข้อสอบ', MOCK: 'สอบเสมือนจริง'
};
var HEAD = {
  STU: ['เลขประจำตัว/อีเมล', 'คำนำหน้า', 'ชื่อ', 'นามสกุล', 'ห้อง', 'เลขที่', 'passwordHash', 'salt', 'วันที่ลงทะเบียน', 'เข้าใช้ล่าสุด', 'จำนวนครั้งที่เข้าใช้', 'ประเภท', 'โรงเรียน', 'จังหวัด', 'ระดับชั้น'],
  PROG: ['เลขประจำตัว', 'ชื่อ-สกุล', 'ห้อง', 'หน่วยที่ผ่าน', 'กำลังเรียน', 'แต้มสะสม', 'อัปเดตล่าสุด', 'progressJSON'],
  RES: ['เลขประจำตัว', 'ชื่อ-สกุล', 'ห้อง', 'รหัสหน่วย', 'ก่อนเรียน (ร้อยละ)', 'หลังเรียนสูงสุด (ร้อยละ)', 'หลังเรียนครั้งแรก (ร้อยละ)', 'จำนวนครั้งสอบหลังเรียน', 'แบบฝึกเฉลี่ย (ร้อยละ)', 'ผ่าน', 'เลขเกียรติบัตร', 'อัปเดตล่าสุด'],
  ATT: ['วันเวลา', 'เลขประจำตัว', 'ชื่อ-สกุล', 'ห้อง', 'รหัสหน่วย', 'ขั้นตอน', 'รายการ', 'คะแนน', 'เต็ม', 'ร้อยละ', 'ผล'],
  LOG: ['วันเวลา', 'เลขประจำตัว', 'ชื่อ-สกุล', 'ห้อง', 'กิจกรรม', 'รายละเอียด'],
  CERT: ['เลขที่เกียรติบัตร', 'วันที่ออก', 'เลขประจำตัว', 'ชื่อ-สกุล', 'ห้อง', 'ประเภท', 'รายการ', 'คะแนน (ร้อยละ)'],
  TASK: ['วันเวลาส่ง', 'เลขประจำตัว', 'ชื่อ-สกุล', 'ห้อง', 'รหัสหน่วย', 'คำตอบ', 'ไฟล์แนบ', 'fileId', 'คะแนน', 'คะแนนเต็ม', 'ความเห็นครู', 'ตรวจเมื่อ'],
  STAT: ['รหัสข้อ', 'รหัสหน่วย', 'แหล่งที่มา', 'คำถาม', 'ก่อนเรียน: ตอบ', 'ก่อนเรียน: ถูก', 'หลังเรียน: ตอบ', 'หลังเรียน: ถูก'],
  MOCK: ['วันเวลา', 'เลขประจำตัว', 'ชื่อ-สกุล', 'ห้อง', 'ชุดข้อสอบ', 'คะแนน', 'เต็ม', 'ร้อยละ', 'เวลาที่ใช้ (วินาที)', 'คะแนนรายหน่วย', 'ข้อที่ตอบผิด']
};
var DEFAULTS = [
  ['courseName', 'สอวน. ภูมิศาสตร์ เล่ม 1 ภูมิศาสตร์กายภาพ', 'ชื่อหลักสูตร'],
  ['schoolName', 'โรงเรียนนางรอง', 'ชื่อโรงเรียน'],
  ['teacherName', 'นายสรเพชร อาจเดช', 'ครูผู้สอน'],
  ['teacherPosition', 'ครูผู้สอน', 'ตำแหน่งครูผู้สอน'],
  ['directorName', '', 'ผู้ลงนามคนที่ 2'],
  ['directorPosition', 'ผู้อำนวยการโรงเรียนนางรอง', 'ตำแหน่งผู้ลงนามคนที่ 2'],
  ['grades', 'ม.1,ม.2,ม.3,ม.4,ม.5,ม.6', 'ระดับชั้นที่ลงทะเบียนได้ คั่นด้วยจุลภาค'],
  ['maxRoom', 20, 'จำนวนห้องสูงสุดต่อระดับชั้น (นักเรียนโรงเรียนนางรอง)'],
  ['openExternal', 'TRUE', 'TRUE = เปิดให้นักเรียนโรงเรียนอื่นลงทะเบียน (ใช้อีเมลเข้าสู่ระบบ)'],
  ['passPercent', 70, 'เกณฑ์ผ่าน (ร้อยละ)'],
  ['gamePass', 60, 'เกณฑ์ผ่านเกม (ร้อยละ)'],
  ['weightExercise', 30, ''], ['weightPost', 70, ''], ['weightTask', 0, ''],
  ['testCount', 20, 'จำนวนข้อสอบก่อน/หลังเรียน'],
  ['lockOrder', 'TRUE', 'TRUE = ต้องเรียนตามลำดับ'],
  ['openRegister', 'TRUE', 'TRUE = เปิดลงทะเบียน'],
  ['adminPassword', 'admin1234', 'รหัสหน้าครู'],
  ['siteUrl', '', 'ลิงก์ GitHub Pages'],
  ['certPrefix', 'TGEO', 'อักษรนำหน้าเลขเกียรติบัตร'],
  ['serverGrade', 'TRUE', 'TRUE = สุ่มและตรวจแบบทดสอบก่อน/หลังเรียนที่เซิร์ฟเวอร์ (กันแก้คะแนน)'],
  ['minSecPerItem', 4, 'วินาทีต่อข้อขั้นต่ำ ถ้าทำเร็วกว่านี้จะบันทึกคะแนนแต่ไม่ออกเกียรติบัตร']
];
var TTL = 21600;
var SITE = 'https://asorapech-art.github.io/tgeo-physical/';

/* ============ Web app ============ */
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action) return out(handle(p.action, p.payload ? JSON.parse(p.payload) : {}), p.callback);
  return out({ ok: true, data: 'TGeo API พร้อมใช้งาน' });
}
function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: 'คำขอไม่ถูกต้อง' }); }
  return out(handle(body.action, body.payload || {}));
}
function out(obj, cb) {
  var s = JSON.stringify(obj);
  if (cb && /^[A-Za-z_$][\w$]*$/.test(cb)) return ContentService.createTextOutput(cb + '(' + s + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.JSON);
}
/** เรียกตรงได้ทั้งจาก doPost และตัวจำลอง */
function handle(action, payload) {
  try {
    var fn = API[action];
    if (!fn) throw new Error('ไม่รู้จักคำสั่ง: ' + action);
    return { ok: true, data: fn(payload || {}) };
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
}

/* ============ API ============ */
var API = {
  config: function () {
    var s = settings();
    return {
      courseName: s.courseName, schoolName: s.schoolName, teacherName: s.teacherName,
      grades: grades(s), maxRoom: num(s.maxRoom) || 20, openExternal: bool(s.openExternal), classes: rooms(s),
      passPercent: num(s.passPercent), gamePass: num(s.gamePass), testCount: num(s.testCount) || 20,
      lockOrder: bool(s.lockOrder), openRegister: bool(s.openRegister),
      outline: outline()
    };
  },

  register: function (p) {
    var s = settings(), ext = p.type === 'external';
    if (!bool(s.openRegister)) throw new Error('ขณะนี้ปิดการลงทะเบียน กรุณาติดต่อครู');
    if (ext && !bool(s.openExternal)) throw new Error('ขณะนี้ยังไม่เปิดรับนักเรียนโรงเรียนอื่น');
    if (!p.prefix || !clean(p.firstName) || !clean(p.lastName)) throw new Error('กรอกคำนำหน้า ชื่อ และนามสกุลให้ครบ');
    var pw = String(p.password || ''), gs = grades(s), grade = String(p.grade || ''), id, room, no = '', school, province = '';
    if (pw.length < 4) throw new Error('รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร');
    if (ext) {
      id = clean(p.email).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id) || id.length > 100) throw new Error('อีเมลไม่ถูกต้อง');
      school = clean(p.school); province = clean(p.province);
      if (school.length < 3 || school.length > 120) throw new Error('กรอกชื่อโรงเรียนให้ครบ');
      if (!province) throw new Error('กรุณาเลือกจังหวัด');
      if (gs.indexOf(grade) < 0 && grade !== 'อื่น ๆ') throw new Error('กรุณาเลือกระดับชั้น');
      room = 'ภายนอก';
    } else {
      id = clean(p.studentId);
      if (!/^\d{4,10}$/.test(id)) throw new Error('เลขประจำตัวต้องเป็นตัวเลข 4–10 หลัก');
      var rn = parseInt(p.roomNo, 10);
      if (gs.indexOf(grade) < 0) throw new Error('กรุณาเลือกระดับชั้น');
      if (!(rn >= 1 && rn <= (num(s.maxRoom) || 20))) throw new Error('กรุณาเลือกห้อง');
      no = parseInt(p.number, 10);
      if (!(no >= 1 && no <= 70)) throw new Error('เลขที่ไม่ถูกต้อง');
      room = grade + '/' + rn; school = s.schoolName;
    }
    return locked(function () {
      var sh = sheet('STU');
      if (findRow(sh, id)) throw new Error(ext ? 'อีเมลนี้ลงทะเบียนแล้ว ถ้าลืมรหัสผ่านให้ติดต่อครู' : 'เลขประจำตัวนี้ลงทะเบียนแล้ว ถ้าลืมรหัสผ่านให้ติดต่อครู');
      var salt = Utilities.getUuid().slice(0, 8), now = new Date();
      sh.appendRow([ext ? id : "'" + id, p.prefix, clean(p.firstName), clean(p.lastName), room, no, hash(pw, salt), salt, now, now, 1, ext ? 'ภายนอก' : 'นางรอง', school, province, grade]);
      var stu = { id: id, prefix: p.prefix, first: clean(p.firstName), last: clean(p.lastName), room: room, no: no, type: ext ? 'ภายนอก' : 'นางรอง', school: school, province: province, grade: grade };
      log(stu, 'ลงทะเบียน', ext ? school + ' จ.' + province : '');
      return session(stu);
    });
  },

  login: function (p) {
    var id = clean(p.studentId), sh = sheet('STU');
    if (id.indexOf('@') >= 0) id = id.toLowerCase();
    var r = findRow(sh, id);
    if (!r) throw new Error('ไม่พบเลขประจำตัวหรืออีเมลนี้ กรุณาลงทะเบียนก่อน');
    var v = r.values;
    if (hash(String(p.password || ''), v[7]) !== v[6]) throw new Error('รหัสผ่านไม่ถูกต้อง');
    sh.getRange(r.row, 10, 1, 2).setValues([[new Date(), (num(v[10]) || 0) + 1]]);
    var stu = toStudent(v);
    log(stu, 'เข้าสู่ระบบ', '');
    return session(stu);
  },

  resume: function (p) { var stu = auth(p.token); return { token: p.token, student: stu, progress: loadProg(stu.id) }; },
  logout: function (p) { CacheService.getScriptCache().remove('t_' + p.token); return true; },

  changePassword: function (p) {
    var stu = auth(p.token), sh = sheet('STU'), r = findRow(sh, stu.id);
    if (hash(String(p.oldPassword || ''), r.values[7]) !== r.values[6]) throw new Error('รหัสผ่านเดิมไม่ถูกต้อง');
    if (String(p.newPassword || '').length < 4) throw new Error('รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร');
    var salt = Utilities.getUuid().slice(0, 8);
    sh.getRange(r.row, 7, 1, 2).setValues([[hash(p.newPassword, salt), salt]]);
    return true;
  },

  /** อ่านเนื้อหา / เล่นเกม */
  step: function (p) {
    var stu = auth(p.token), u = unitOpen(p.unit), st = String(p.step);
    if (!/^L\d+[CG]$/.test(st)) throw new Error('ขั้นตอนไม่ถูกต้อง');
    var prog = loadProg(stu.id), up = unitProg(prog, u.code);
    markDay(prog);
    if (st.slice(-1) === 'C') {
      up.steps[st] = { done: 1, at: Date.now() };
      if (p.exam) up.examDone = true;
      log(stu, 'อ่านเนื้อหา', u.code + ' ' + st + ' ' + (p.title || ''));
    } else {
      var pct = clamp(p.percent), rec = up.steps[st] || { best: 0, n: 0 };
      rec.n++; rec.best = Math.max(rec.best || 0, pct); rec.at = Date.now(); if (p.rock) rec.rock = 1; up.steps[st] = rec;
      attempt(stu, u.code, 'เกม', 'เกม: ' + (p.title || st), pct, 100, pct >= num(settings().gamePass));
    }
    applyGame(prog, p.game);
    saveProg(stu, prog);
    return { progress: prog };
  },

  /** ส่งผลแบบฝึกหัด (ตรวจที่เบราว์เซอร์) — แบบทดสอบก่อน/หลังเรียนใช้ quizStart/quizSubmit */
  quiz: function (p) {
    var stu = auth(p.token), u = unitOpen(p.unit), st = String(p.step);
    if (!(st === 'pre' || st === 'post' || /^L\d+E$/.test(st))) throw new Error('ขั้นตอนไม่ถูกต้อง');
    if ((st === 'pre' || st === 'post') && bool(settings().serverGrade)) throw new Error('ระบบสอบปรับปรุงใหม่ กรุณารีเฟรชหน้าเว็บแล้วเริ่มแบบทดสอบอีกครั้ง');
    var full = Math.max(1, parseInt(p.full, 10) || 0), score = Math.max(0, Math.min(full, parseInt(p.score, 10) || 0));
    return record(stu, u, st, score, full, p.items, p.exerciseAvg, p.game, p.title, false);
  },

  /** สุ่มแบบทดสอบก่อน/หลังเรียนที่เซิร์ฟเวอร์ ส่งเฉพาะโจทย์และตัวเลือก (ไม่ส่งเฉลย) */
  quizStart: function (p) {
    var stu = auth(p.token), u = unitOpen(p.unit), st = String(p.step);
    if (st !== 'pre' && st !== 'post') throw new Error('ขั้นตอนไม่ถูกต้อง');
    var up = unitProg(loadProg(stu.id), u.code);
    if (st === 'pre' && up.pre) throw new Error('ทำแบบทดสอบก่อนเรียนหน่วยนี้แล้ว (ทำได้ครั้งเดียว)');
    var bank = unitTest(u.code), n = Math.min(num(settings().testCount) || 20, bank.length);
    var items = [], key = [];
    shuffleArr(range(bank.length)).slice(0, n).forEach(function (i) {
      var q = bank[i], real = /^TGeo/.test(String(q[3] || '')), ord = range(q[1].length);
      if (!real) ord = shuffleArr(ord);
      items.push({ q: q[0], c: ord.map(function (j) { return q[1][j]; }), src: q[3] || '', abcd: real });
      key.push({ a: ord.indexOf(q[2]), e: String(q[4] || '').slice(0, 1500), id: u.code + '-T' + i, q: String(q[0]).slice(0, 300), src: String(q[3] || '') });
    });
    var id = Utilities.getUuid();
    CacheService.getScriptCache().put('qa_' + id, JSON.stringify({ stu: stu.id, unit: u.code, st: st, t0: Date.now(), key: key }), 7200);
    return { attempt: id, items: items };
  },
  /** ตรวจคำตอบที่เซิร์ฟเวอร์ (ใช้ได้ครั้งเดียวต่อชุด) */
  quizSubmit: function (p) {
    var stu = auth(p.token), c = CacheService.getScriptCache(), raw = c.get('qa_' + p.attempt);
    if (!raw) throw new Error('ชุดข้อสอบนี้หมดอายุหรือส่งไปแล้ว กรุณาเริ่มทำใหม่');
    var A = JSON.parse(raw);
    if (A.stu !== stu.id) throw new Error('ชุดข้อสอบไม่ตรงกับผู้ใช้');
    c.remove('qa_' + p.attempt);
    var ans = p.answers || [], score = 0, items = [], review = [];
    A.key.forEach(function (k, i) { var ok = Number(ans[i]) === k.a && ans[i] !== null && ans[i] !== undefined; if (ok) score++; items.push({ id: k.id, q: k.q, src: k.src, ok: ok }); review.push({ a: k.a, e: k.e }); });
    var secs = Math.round((Date.now() - A.t0) / 1000), fast = secs < A.key.length * num(settings().minSecPerItem);
    var res = record(stu, unitOpen(A.unit), A.st, score, A.key.length, items, p.exerciseAvg, p.game, '', fast);
    res.review = review; res.seconds = secs; res.fast = fast;
    return res;
  },

  /** บันทึกแต้ม/ป้ายรางวัลที่คำนวณจากหน้าเว็บ */
  game: function (p) { var stu = auth(p.token), prog = loadProg(stu.id); applyGame(prog, p.game); saveProg(stu, prog); return true; },

  certificate: function (p) {
    var stu = auth(p.token), r = findRow(sheet('CERT'), clean(p.no));
    if (!r || String(r.values[2]).replace(/^'/, '') !== stu.id) throw new Error('ไม่พบเกียรติบัตร');
    return certInfo(r.values);
  },
  verify: function (p) {
    var r = findRow(sheet('CERT'), clean(p.no));
    if (!r) return { valid: false };
    var c = certInfo(r.values); c.valid = true; c.name = mask(c.name); return c;
  },

  leaderboard: function (p) {
    var stu = auth(p.token), rows = data('PROG'), sRows = data('STU'), names = {};
    var grp = {};
    sRows.forEach(function (r) { var k = sid(r[0]); names[k] = r[1] + r[2] + ' ' + String(r[3]).charAt(0) + '.'; grp[k] = r[11] === 'ภายนอก' ? String(r[12]) : String(r[4]); });
    var mine = stu.type === 'ภายนอก' ? stu.school : stu.room;
    var list = rows.map(function (r) { var k = sid(r[0]); return { id: k, name: names[k] || r[1], room: grp[k] || r[2], done: num(r[3]), pts: num(r[5]) }; })
      .filter(function (x) { return !p.room || p.room === 'all' || x.room === (p.room === 'mine' ? mine : p.room); })
      .sort(function (a, b) { return b.pts - a.pts || b.done - a.done; });
    list.forEach(function (x, i) { x.rank = i + 1; x.me = x.id === stu.id; });
    var me = list.filter(function (x) { return x.me; })[0] || null;
    return { top: list.slice(0, 20).map(strip), me: me ? strip(me) : null, total: list.length };
  },

  myTasks: function (p) {
    var stu = auth(p.token);
    return data('TASK').filter(function (r) { return sid(r[1]) === stu.id; })
      .map(function (r) { return { unit: sid(r[4]), at: fmt(r[0]), text: r[5], file: r[6], score: r[8] === '' ? null : num(r[8]), max: num(r[9]), fb: r[10] }; });
  },
  submitTask: function (p) {
    var stu = auth(p.token), u = unitOpen(p.unit);
    var text = String(p.text || '').slice(0, 5000), url = '', fid = '';
    if (!text.trim() && !p.file) throw new Error('กรุณาพิมพ์คำตอบหรือแนบไฟล์');
    if (p.file && p.file.data) {
      if (String(p.file.data).length > 7000000) throw new Error('ไฟล์ใหญ่เกิน 5 MB');
      var blob = Utilities.newBlob(Utilities.base64Decode(p.file.data), p.file.mime || 'image/jpeg', stu.id + '_' + u.code + '_' + (p.file.name || 'file'));
      var f = taskFolder().createFile(blob);
      url = f.getUrl(); fid = f.getId();
    }
    return locked(function () {
      var sh = sheet('TASK'), all = data('TASK'), row = -1;
      for (var i = 0; i < all.length; i++) if (sid(all[i][1]) === stu.id && sid(all[i][4]) === u.code) row = i + 2;
      var vals = [new Date(), "'" + stu.id, full(stu), stu.room, "'" + u.code, text, url, fid, '', num(p.max) || 10, '', ''];
      if (row > 0) { if (!url) { var old = sh.getRange(row, 7, 1, 2).getValues()[0]; vals[6] = old[0]; vals[7] = old[1]; } sh.getRange(row, 1, 1, vals.length).setValues([vals]); }
      else sh.appendRow(vals);
      log(stu, 'ส่งใบงาน', u.code);
      return true;
    });
  },

  /** ผลสอบเสมือนจริง (ตรวจที่เบราว์เซอร์) */
  mockSave: function (p) {
    var stu = auth(p.token), f = Math.max(1, parseInt(p.full, 10) || 0), sc = Math.max(0, Math.min(f, parseInt(p.score, 10) || 0));
    var per = {}; Object.keys(p.per || {}).slice(0, 40).forEach(function (u) { var v = p.per[u]; if (v && v.length === 2) per[String(u).slice(0, 6)] = [num(v[0]), num(v[1])]; });
    var wrong = (p.wrong || []).slice(0, 200).map(function (x) { return String(x).slice(0, 24); });
    ensure('MOCK').appendRow([new Date(), "'" + stu.id, full(stu), stu.room, String(p.title || '').slice(0, 60), sc, f, Math.round(sc * 100 / f), Math.max(0, parseInt(p.seconds, 10) || 0), JSON.stringify(per), wrong.join(',')]);
    log(stu, 'สอบเสมือนจริง', String(p.title || '') + ' ' + sc + '/' + f);
    return true;
  },
  /** สรุปคลังข้อที่ทำผิดของนักเรียน (เก็บใน progressJSON) */
  bankSave: function (p) {
    var stu = auth(p.token), prog = loadProg(stu.id), by = {}, miss = {};
    Object.keys(p.byUnit || {}).slice(0, 40).forEach(function (u) { by[String(u).slice(0, 6)] = num(p.byUnit[u]); });
    Object.keys(p.miss || {}).slice(0, 300).forEach(function (k) { miss[String(k).slice(0, 24)] = num(p.miss[k]); });
    prog.bank = { total: num(p.total), due: num(p.due), mastered: num(p.mastered), byUnit: by, miss: miss, at: Date.now() };
    saveProg(stu, prog);
    return true;
  },

  /* ---------- ติวสด (live quiz) ---------- */
  /** ครูสร้างห้อง: source = รหัสหน่วย หรือ real / y2567 / y2568 / y2569 */
  liveCreate: function (p) {
    admin(p.token);
    var src = String(p.source || 'real'), n = Math.max(3, Math.min(30, parseInt(p.n, 10) || 10)), sec = Math.max(10, Math.min(90, parseInt(p.sec, 10) || 20)), pool;
    if (/^\d+\.\d+$/.test(src)) pool = unitTest(src).map(function (q) { return { q: q[0], c: q[1], a: q[2], src: String(q[3] || ''), u: src }; });
    else { var m = fetchJSON('content/mock.json'); pool = m.real.filter(function (q) { return src === 'real' || 'y' + q.y === src; }).map(function (q) { return { q: q.q, c: q.c, a: q.a, src: q.s, u: q.u }; }); }
    if (!pool.length) throw new Error('ไม่พบข้อสอบในชุดที่เลือก');
    var qs = shuffleArr(pool).slice(0, n).map(function (q) { var real = /^TGeo/.test(q.src), ord = range(q.c.length); if (!real) ord = shuffleArr(ord); return { q: q.q, c: ord.map(function (j) { return q.c[j]; }), a: ord.indexOf(q.a), src: q.src, u: q.u, abcd: real }; });
    var c = CacheService.getScriptCache(), pin;
    do { pin = String(Math.floor(1000 + Math.random() * 9000)); } while (c.get('lv_' + pin));
    c.put('lv_' + pin, JSON.stringify({ pin: pin, title: String(p.title || src), qs: qs, cur: -1, phase: 'lobby', sec: sec, t: 0, scores: {}, last: {}, dist: [] }), TTL);
    c.put('lvp_' + pin, '{}', TTL);
    return { pin: pin };
  },
  /** สถานะห้องสำหรับจอครู */
  liveHost: function (p) {
    admin(p.token);
    var c = CacheService.getScriptCache(), S = liveGet(p.pin), P = safe(c.get('lvp_' + S.pin)), ids = Object.keys(P), answered = 0;
    if (S.phase === 'q') { var got = c.getAll(ids.map(function (id) { return 'la_' + S.pin + '_' + S.cur + '_' + id; })); answered = Object.keys(got).length; }
    var q = S.cur >= 0 && S.cur < S.qs.length ? S.qs[S.cur] : null;
    return { pin: S.pin, title: S.title, phase: S.phase, cur: S.cur, n: S.qs.length, sec: S.sec, left: S.phase === 'q' ? Math.max(0, S.sec - Math.floor((Date.now() - S.t) / 1000)) : 0,
      players: ids.length, names: ids.map(function (id) { return P[id]; }).slice(0, 120), answered: answered,
      q: q ? { q: q.q, c: q.c, src: q.src, u: q.u, abcd: q.abcd, a: S.phase === 'reveal' || S.phase === 'end' ? q.a : null } : null,
      dist: S.phase === 'reveal' ? S.dist : null, board: liveBoard(S, P, 10) };
  },
  /** ครูกดถัดไป: lobby/reveal → คำถามถัดไป หรือจบ */
  liveNext: function (p) {
    admin(p.token);
    return locked(function () {
      var S = liveGet(p.pin);
      if (S.phase === 'q') throw new Error('กดเฉลยก่อน');
      S.cur++; if (S.cur >= S.qs.length) { S.phase = 'end'; } else { S.phase = 'q'; S.t = Date.now(); }
      livePut(S); return true;
    });
  },
  /** ครูกดเฉลย (หรือหมดเวลา): คิดคะแนนข้อปัจจุบัน */
  liveReveal: function (p) {
    admin(p.token);
    return locked(function () {
      var S = liveGet(p.pin); if (S.phase !== 'q') return true;
      var c = CacheService.getScriptCache(), P = safe(c.get('lvp_' + S.pin)), ids = Object.keys(P), q = S.qs[S.cur], lim = S.sec * 1000;
      var got = c.getAll(ids.map(function (id) { return 'la_' + S.pin + '_' + S.cur + '_' + id; })), dist = q.c.map(function () { return 0; });
      S.last = {};
      ids.forEach(function (id) {
        var v = got['la_' + S.pin + '_' + S.cur + '_' + id]; if (!v) { S.last[id] = null; return; }
        var a = v.split('|'), ch = Number(a[0]), ms = Number(a[1]), ok = ch === q.a, pts = ok ? 500 + Math.round(500 * Math.max(0, 1 - ms / lim)) : 0;
        if (dist[ch] !== undefined) dist[ch]++;
        S.scores[id] = (S.scores[id] || 0) + pts; S.last[id] = { c: ch, ok: ok, pts: pts };
      });
      S.dist = dist; S.phase = 'reveal'; livePut(S); return true;
    });
  },
  liveEnd: function (p) { admin(p.token); return locked(function () { var S = liveGet(p.pin); S.phase = 'end'; livePut(S); return true; }); },
  /** นักเรียนเข้าห้อง */
  liveJoin: function (p) {
    var stu = auth(p.token), S = liveGet(p.pin);
    if (S.phase === 'end') throw new Error('ห้องนี้จบแล้ว');
    return locked(function () {
      var c = CacheService.getScriptCache(), P = safe(c.get('lvp_' + S.pin));
      P[stu.id] = stu.first + ' (' + (stu.type === 'ภายนอก' ? stu.school : stu.room) + ')';
      c.put('lvp_' + S.pin, JSON.stringify(P), TTL);
      return { pin: S.pin, title: S.title };
    });
  },
  /** นักเรียนดึงสถานะ */
  livePoll: function (p) {
    var stu = auth(p.token), S = liveGet(p.pin), c = CacheService.getScriptCache(), q = S.cur >= 0 && S.cur < S.qs.length ? S.qs[S.cur] : null, mine = null;
    if (q) { var v = c.get('la_' + S.pin + '_' + S.cur + '_' + stu.id); if (v) mine = Number(v.split('|')[0]); }
    var out = { phase: S.phase, title: S.title, cur: S.cur, n: S.qs.length, sec: S.sec, left: S.phase === 'q' ? Math.max(0, S.sec - Math.floor((Date.now() - S.t) / 1000)) : 0,
      q: q && S.phase !== 'lobby' ? { q: q.q, c: q.c, src: q.src, abcd: q.abcd } : null, mine: mine, score: S.scores[stu.id] || 0 };
    if (S.phase === 'reveal' || S.phase === 'end') {
      var P = safe(c.get('lvp_' + S.pin)), board = liveBoard(S, P, 1000), me = board.filter(function (b) { return b.id === stu.id; })[0];
      out.a = q ? q.a : null; out.last = S.last[stu.id] || null; out.rank = me ? me.rank : null; out.players = board.length; out.top = board.slice(0, 5).map(function (b) { return { name: b.name, score: b.score, rank: b.rank }; });
    }
    return out;
  },
  liveAnswer: function (p) {
    var stu = auth(p.token), S = liveGet(p.pin), qi = parseInt(p.qi, 10), ch = parseInt(p.c, 10);
    if (S.phase !== 'q' || qi !== S.cur) throw new Error('หมดเวลาตอบข้อนี้แล้ว');
    var ms = Date.now() - S.t; if (ms > S.sec * 1000 + 1500) throw new Error('หมดเวลาตอบข้อนี้แล้ว');
    var c = CacheService.getScriptCache(), k = 'la_' + S.pin + '_' + qi + '_' + stu.id;
    if (!c.get(k)) c.put(k, ch + '|' + ms, TTL);
    return true;
  },

  /* ---------- ครู ---------- */
  adminLogin: function (p) {
    if (String(p.password) !== String(settings().adminPassword)) throw new Error('รหัสผ่านครูไม่ถูกต้อง');
    var t = 'A' + Utilities.getUuid(); CacheService.getScriptCache().put('a_' + t, '1', TTL);
    return { token: t, sheetUrl: ss().getUrl() };
  },
  adminStudents: function (p) {
    admin(p.token);
    var res = {}; data('RES').forEach(function (r) { var k = sid(r[0]); (res[k] = res[k] || {})[sid(r[3])] = { pre: r[4], post: r[5], first: r[6], n: r[7], ex: r[8], pass: r[9] === 'ผ่าน', cert: r[10] }; });
    var prog = {}; data('PROG').forEach(function (r) { prog[sid(r[0])] = { done: num(r[3]), cur: r[4], pts: num(r[5]), at: fmt(r[6]) }; });
    return data('STU').filter(function (r) { return roomMatch(r, p.room); }).map(function (r) {
      var id = sid(r[0]), ext = r[11] === 'ภายนอก';
      return { id: id, name: r[1] + r[2] + ' ' + r[3], room: r[4], no: num(r[5]), last: fmt(r[9]), logins: num(r[10]), type: ext ? 'ภายนอก' : 'นางรอง', school: String(r[12] || ''), province: String(r[13] || ''), grade: String(r[14] || ''), units: res[id] || {}, prog: prog[id] || null };
    }).sort(function (a, b) { return a.room < b.room ? -1 : a.room > b.room ? 1 : a.no - b.no; });
  },
  /** งานรายหน่วย: ความก้าวหน้าทุกขั้นตอน + ใบงาน ของนักเรียนทุกคนในหน่วยที่เลือก */
  adminUnit: function (p) {
    admin(p.token);
    var code = String(p.unit || ''), prog = {}, task = {};
    data('PROG').forEach(function (r) { prog[sid(r[0])] = safe(r[7]); });
    data('TASK').forEach(function (r, i) { if (sid(r[4]) === code) task[sid(r[1])] = { row: i + 2, at: fmt(r[0]), text: r[5], file: r[6], score: r[8] === '' ? null : num(r[8]), max: num(r[9]) || 10, fb: r[10] }; });
    return data('STU').filter(function (r) { return roomMatch(r, p.room); }).map(function (r) {
      var id = sid(r[0]), pr = prog[id] || {}, ext = r[11] === 'ภายนอก';
      return { id: id, name: r[1] + r[2] + ' ' + r[3], room: r[4], no: num(r[5]), type: ext ? 'ภายนอก' : 'นางรอง', school: String(r[12] || ''), u: (pr.units || {})[code] || null, task: task[id] || null };
    }).sort(function (a, b) { return a.room < b.room ? -1 : a.room > b.room ? 1 : a.no - b.no; });
  },
  /** แดชบอร์ดวิเคราะห์ผล */
  adminDash: function (p) {
    admin(p.token);
    var room = p.room || '', ids = {}, names = {};
    data('STU').forEach(function (r) { if (roomMatch(r, room)) { var k = sid(r[0]); ids[k] = 1; names[k] = { name: r[1] + r[2] + ' ' + r[3], room: String(r[4]), no: num(r[5]) }; } });
    var units = {};
    data('RES').forEach(function (r) {
      var k = sid(r[0]); if (!ids[k]) return;
      var c = sid(r[3]), u = units[c] = units[c] || { n: 0, preN: 0, pre: 0, postN: 0, post: 0, pass: 0, pairN: 0, gain: 0 };
      u.n++;
      if (r[4] !== '') { u.preN++; u.pre += num(r[4]); }
      if (r[5] !== '') { u.postN++; u.post += num(r[5]); if (r[9] === 'ผ่าน') u.pass++; }
      if (r[4] !== '' && r[5] !== '') { u.pairN++; u.gain += num(r[5]) - num(r[4]); }
    });
    var items = data('STAT').map(function (r) { var pa = num(r[4]), pc = num(r[5]), qa = num(r[6]), qc = num(r[7]); return { id: String(r[0]), unit: sid(r[1]), src: String(r[2]), q: String(r[3]), n: pa + qa, pre: pa ? Math.round(pc * 100 / pa) : null, post: qa ? Math.round(qc * 100 / qa) : null, rate: pa + qa ? Math.round((pc + qc) * 100 / (pa + qa)) : null }; })
      .filter(function (x) { return x.n >= 3; }).sort(function (a, b) { return a.rate - b.rate; }).slice(0, 25);
    var mk = { n: 0, people: {}, sum: 0, per: {}, wrong: {}, rows: [] };
    data('MOCK').forEach(function (r) {
      var k = sid(r[1]); if (!ids[k]) return;
      mk.n++; mk.sum += num(r[7]); var pp = mk.people[k] = mk.people[k] || { n: 0, best: 0, last: 0, at: '' }; pp.n++; pp.best = Math.max(pp.best, num(r[7])); pp.last = num(r[7]); pp.at = fmt(r[0]);
      var per = safe(r[9]); Object.keys(per).forEach(function (u) { var a = mk.per[u] = mk.per[u] || [0, 0]; a[0] += num(per[u][0]); a[1] += num(per[u][1]); });
      String(r[10] || '').split(',').filter(String).forEach(function (w) { mk.wrong[w] = (mk.wrong[w] || 0) + 1; });
    });
    var bank = { people: [], miss: {} };
    data('PROG').forEach(function (r) {
      var k = sid(r[0]); if (!ids[k]) return;
      var b = safe(r[7]).bank; if (!b) return;
      bank.people.push({ id: k, name: names[k].name, room: names[k].room, no: names[k].no, total: b.total, due: b.due, mastered: b.mastered, byUnit: b.byUnit || {}, at: b.at ? fmt(new Date(b.at)) : '' });
      Object.keys(b.miss || {}).forEach(function (m) { bank.miss[m] = (bank.miss[m] || 0) + 1; });
    });
    var top = function (o, n) { return Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, n); };
    var people = Object.keys(mk.people).map(function (k) { var x = mk.people[k]; return { id: k, name: names[k].name, room: names[k].room, no: names[k].no, n: x.n, best: x.best, last: x.last, at: x.at }; });
    return { students: Object.keys(ids).length, units: units, items: items,
      mock: { n: mk.n, avg: mk.n ? Math.round(mk.sum / mk.n) : null, per: mk.per, wrong: top(mk.wrong, 20), people: people },
      bank: { people: bank.people, miss: top(bank.miss, 20) } };
  },
  adminTasks: function (p) {
    admin(p.token);
    return data('TASK').map(function (r, i) { return { row: i + 2, at: fmt(r[0]), id: sid(r[1]), name: r[2], room: r[3], unit: sid(r[4]), text: r[5], file: r[6], score: r[8] === '' ? null : num(r[8]), max: num(r[9]) || 10, fb: r[10] }; })
      .filter(function (t) { return (!p.unit || t.unit === p.unit) && (!p.room || t.room === p.room) && (p.status === 'all' || (p.status === 'done' ? t.score !== null : t.score === null)); });
  },
  adminGrade: function (p) {
    admin(p.token);
    var sh = sheet('TASK'), row = parseInt(p.row, 10);
    if (!(row >= 2)) throw new Error('แถวไม่ถูกต้อง');
    var max = num(sh.getRange(row, 10).getValue()) || 10, sc = Math.max(0, Math.min(max, Number(p.score)));
    sh.getRange(row, 9, 1, 4).setValues([[sc, max, String(p.feedback || ''), new Date()]]);
    return true;
  },
  adminReset: function (p) {
    admin(p.token);
    var sh = sheet('STU'), r = findRow(sh, clean(p.studentId));
    if (!r) throw new Error('ไม่พบนักเรียน');
    var salt = Utilities.getUuid().slice(0, 8);
    sh.getRange(r.row, 7, 1, 2).setValues([[hash(sid(r.values[0]), salt), salt]]);
    return 'รีเซ็ตแล้ว รหัสผ่านใหม่ = เลขประจำตัว';
  }
};

/* ============ ส่วนช่วย ============ */
function setup() {
  var book = ss();
  Object.keys(HEAD).forEach(function (k) {
    var sh = book.getSheetByName(SH[k]) || book.insertSheet(SH[k]);
    var cur = sh.getRange(1, 1, 1, HEAD[k].length).getValues()[0];
    if (cur.join('|') !== HEAD[k].join('|')) sh.getRange(1, 1, 1, HEAD[k].length).setValues([HEAD[k]]);
    sh.setFrozenRows(1);
  });
  var set = book.getSheetByName(SH.SET) || book.insertSheet(SH.SET);
  if (set.getLastRow() < 1) set.getRange(1, 1, 1, 3).setValues([['คีย์', 'ค่า', 'คำอธิบาย']]);
  var have = set.getLastRow() > 1 ? set.getRange(2, 1, set.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  DEFAULTS.forEach(function (d) { if (have.indexOf(d[0]) < 0) set.appendRow(d); });
  if (!book.getSheetByName(SH.OUT)) {
    var o = book.insertSheet(SH.OUT);
    o.getRange(1, 1, 2, 9).setValues([['รหัสหน่วย', 'บทที่', 'ชื่อบท', 'ชื่อหน่วย', 'หน้าตำรา', 'ไฟล์เนื้อหา', 'สถานะ', 'ข้อสอบจริงที่ตรงหัวข้อ', 'หมายเหตุ'],
      ["'1.1", 1, 'โลกและภูมิลักษณ์', 'โลก โครงสร้าง และส่วนประกอบ', "'1–19", 'content/1-1.json', 'เปิด', '', '']]);
  }
  try { book.setSpreadsheetTimeZone('Asia/Bangkok'); } catch (e) {}
  return 'พร้อมใช้งาน';
}

function ss() { return SpreadsheetApp.getActiveSpreadsheet(); }
function ensure(k) { var sh = ss().getSheetByName(SH[k]); if (!sh) { sh = ss().insertSheet(SH[k]); sh.getRange(1, 1, 1, HEAD[k].length).setValues([HEAD[k]]); sh.setFrozenRows(1); } return sh; }
function sheet(k) { var sh = ss().getSheetByName(SH[k]); if (!sh) throw new Error('ไม่พบแท็บ ' + SH[k] + ' (Run setup)'); return sh; }
function data(k) { if (k === 'MOCK') ensure('MOCK'); var sh = sheet(k), n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, sh.getLastColumn()).getValues(); }
function findRow(sh, id) {
  var n = sh.getLastRow(); if (n < 2) return null;
  var ids = sh.getRange(2, 1, n - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (sid(ids[i][0]) === String(id)) return { row: i + 2, values: sh.getRange(i + 2, 1, 1, sh.getLastColumn()).getValues()[0] };
  return null;
}
function upsert(k, id, vals) { var sh = sheet(k), r = findRow(sh, id); if (r) sh.getRange(r.row, 1, 1, vals.length).setValues([vals]); else sh.appendRow(vals); }
function settings() {
  var c = CacheService.getScriptCache(), raw = c.get('settings');
  if (raw) return JSON.parse(raw);
  var s = {}; DEFAULTS.forEach(function (d) { s[d[0]] = d[1]; });
  data('SET').forEach(function (r) { if (r[0] !== '') s[String(r[0])] = r[1]; });
  c.put('settings', JSON.stringify(s), 120);
  return s;
}
function outline() {
  return data('OUT').filter(function (r) { return String(r[0]) !== ''; }).map(function (r) {
    return { code: String(r[0]).replace(/^'/, ''), chapter: num(r[1]), chapterTitle: String(r[2]), title: String(r[3]), pages: String(r[4]).replace(/^'/, ''), file: String(r[5]), status: String(r[6]) || 'กำลังจัดทำ', exams: String(r[7] || '') };
  });
}
function unitOpen(code) {
  var u = outline().filter(function (x) { return x.code === String(code); })[0];
  if (!u) throw new Error('ไม่พบหน่วย ' + code);
  if (u.status !== 'เปิด') throw new Error('หน่วยนี้ยังไม่เปิด');
  return u;
}
function session(stu) {
  var t = Utilities.getUuid();
  CacheService.getScriptCache().put('t_' + t, JSON.stringify(stu), TTL);
  return { token: t, student: stu, progress: loadProg(stu.id) };
}
function auth(t) {
  var raw = t && CacheService.getScriptCache().get('t_' + t);
  if (!raw) throw new Error('SESSION_EXPIRED');
  CacheService.getScriptCache().put('t_' + t, raw, TTL);
  return JSON.parse(raw);
}
function roomMatch(r, room) { return !room || r[4] === room || (room === 'นางรอง' && r[11] !== 'ภายนอก') || (room === 'ภายนอก' && r[11] === 'ภายนอก') || (room.indexOf('ม.') === 0 && room.indexOf('/') < 0 && String(r[4]).indexOf(room + '/') === 0); }
function admin(t) { if (!t || !CacheService.getScriptCache().get('a_' + t)) throw new Error('SESSION_EXPIRED'); }
function toStudent(v) { return { id: sid(v[0]), prefix: v[1], first: v[2], last: v[3], room: v[4], no: num(v[5]), type: v[11] === 'ภายนอก' ? 'ภายนอก' : 'นางรอง', school: String(v[12] || ''), province: String(v[13] || ''), grade: String(v[14] || '') }; }
function grades(s) { return String(s.grades || 'ม.1,ม.2,ม.3,ม.4,ม.5,ม.6').split(',').map(trim).filter(String); }
function rooms(s) { var n = num(s.maxRoom) || 20, out = []; grades(s).forEach(function (g) { for (var i = 1; i <= n; i++) out.push(g + '/' + i); }); return out; }
function full(s) { return s.prefix + s.first + ' ' + s.last; }
function loadProg(id) { var r = findRow(sheet('PROG'), id); return r ? safe(r.values[7]) : {}; }
function unitProg(prog, code) { prog.units = prog.units || {}; var u = prog.units[code] = prog.units[code] || {}; u.steps = u.steps || {}; return u; }
function saveProg(stu, prog) {
  var pass = num(settings().passPercent), units = prog.units || {}, done = 0, cur = '';
  Object.keys(units).forEach(function (k) { if (units[k].post && units[k].post.best >= pass) done++; else cur = cur || k; });
  upsert('PROG', stu.id, ["'" + stu.id, full(stu), stu.room, done, cur, num(prog.points), new Date(), JSON.stringify(prog)]);
}
function record(stu, u, st, score, full, itemsIn, exerciseAvg, gameIn, title, fast) {
  var s = settings(), pct = Math.round(score * 100 / full), pass = num(s.passPercent);
  var prog = loadProg(stu.id), up = unitProg(prog, u.code), res = { percent: pct, score: score, full: full };
  markDay(prog);
  if (st === 'pre') {
    if (up.pre) throw new Error('ทำแบบทดสอบก่อนเรียนหน่วยนี้แล้ว (ทำได้ครั้งเดียว)');
    up.pre = { s: score, f: full, p: pct, at: Date.now() };
    attempt(stu, u.code, 'สอบก่อนเรียน', 'ก่อนเรียน ' + u.code + (fast ? ' ⚠️ เร็วผิดปกติ' : ''), score, full, true);
    res.passed = true;
  } else {
    var key = st === 'post' ? 'post' : st;
    var rec = (st === 'post' ? up.post : up.steps[st]) || { best: 0, n: 0 };
    rec.n = (rec.n || 0) + 1;
    if (rec.first === undefined) rec.first = pct;
    if (!fast && pct >= (rec.best || 0)) { rec.best = pct; rec.s = score; rec.f = full; }
    rec.at = Date.now();
    if (st === 'post') up.post = rec; else up.steps[st] = rec;
    res.passed = !fast && pct >= pass; res.best = rec.best; res.attempts = rec.n;
    attempt(stu, u.code, st === 'post' ? 'สอบหลังเรียน' : 'แบบฝึก', (title || key) + ' ' + u.code + (fast ? ' ⚠️ เร็วผิดปกติ ไม่นับ' : ''), score, full, res.passed);
    if (st === 'post' && rec.best >= pass && !up.cert) {
      up.cert = issueCert(stu, 'หน่วยการเรียนรู้', 'หน่วย ' + u.code + ' ' + u.title, rec.best);
      res.newCert = up.cert;
      log(stu, 'รับเกียรติบัตร', u.code + ' ' + up.cert);
    }
    if (fast) log(stu, 'ทำแบบทดสอบเร็วผิดปกติ', u.code + ' ' + st + ' ' + score + '/' + full);
  }
  if ((st === 'pre' || st === 'post') && itemsIn && itemsIn.length) stats(u.code, st, itemsIn);
  applyGame(prog, gameIn);
  saveProg(stu, prog);
  writeResult(stu, u.code, up, exerciseAvg);
  res.progress = prog;
  return res;
}
function siteBase() { var u = String(settings().siteUrl || '') || SITE; return /\/$/.test(u) ? u : u + '/'; }
function fetchJSON(path) {
  var r = UrlFetchApp.fetch(siteBase() + path + (path.indexOf('?') < 0 ? '?v=' : '&v=') + Date.now(), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('โหลดข้อมูลข้อสอบไม่สำเร็จ (' + r.getResponseCode() + ')');
  return JSON.parse(r.getContentText());
}
function unitTest(code) {
  var c = CacheService.getScriptCache(), k = 'ut_' + code, raw = c.get(k);
  if (raw) return JSON.parse(raw);
  var t = fetchJSON('content/' + String(code).replace('.', '-') + '.json').test, js = JSON.stringify(t);
  if (js.length < 95000) c.put(k, js, 21600);
  return t;
}
function liveGet(pin) { var raw = CacheService.getScriptCache().get('lv_' + String(pin || '').replace(/\D/g, '')); if (!raw) throw new Error('ไม่พบห้องติว ตรวจรหัส PIN อีกครั้ง'); return JSON.parse(raw); }
function livePut(S) { CacheService.getScriptCache().put('lv_' + S.pin, JSON.stringify(S), TTL); }
function liveBoard(S, P, n) {
  var L = Object.keys(P).map(function (id) { return { id: id, name: P[id], score: S.scores[id] || 0 }; }).sort(function (a, b) { return b.score - a.score; });
  L.forEach(function (x, i) { x.rank = i > 0 && L[i - 1].score === x.score ? L[i - 1].rank : i + 1; });
  return L.slice(0, n);
}
function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
function shuffleArr(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function writeResult(stu, code, up, exAvg) {
  var pass = num(settings().passPercent), sh = sheet('RES'), all = data('RES'), row = -1;
  for (var i = 0; i < all.length; i++) if (sid(all[i][0]) === stu.id && sid(all[i][3]) === code) row = i + 2;
  var ex = exAvg !== undefined && exAvg !== null ? num(exAvg) : '';
  var vals = ["'" + stu.id, full(stu), stu.room, "'" + code, up.pre ? up.pre.p : '', up.post ? up.post.best : '', up.post ? up.post.first : '', up.post ? up.post.n : 0, ex,
    up.post && up.post.best >= pass ? 'ผ่าน' : 'ยังไม่ผ่าน', up.cert || '', new Date()];
  if (row > 0) sh.getRange(row, 1, 1, vals.length).setValues([vals]); else sh.appendRow(vals);
}
function applyGame(prog, g) {
  if (!g) return;
  prog.points = Math.max(0, Math.min(100000, parseInt(g.points, 10) || 0));
  prog.badges = (g.badges || []).slice(0, 30).map(String);
}
function markDay(prog) {
  var d = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
  prog.days = prog.days || []; if (prog.days.indexOf(d) < 0) prog.days.push(d); if (prog.days.length > 400) prog.days = prog.days.slice(-400);
}
function attempt(stu, code, kind, title, score, fullScore, passed) {
  sheet('ATT').appendRow([new Date(), "'" + stu.id, full(stu), stu.room, "'" + code, kind, title, score, fullScore, Math.round(score * 100 / fullScore), kind === 'สอบก่อนเรียน' ? 'บันทึก' : (passed ? 'ผ่าน' : 'ไม่ผ่าน')]);
}
function log(stu, act, detail) { sheet('LOG').appendRow([new Date(), "'" + stu.id, full(stu), stu.room, act, detail || '']); }
function stats(code, step, items) {
  locked(function () {
    var sh = sheet('STAT'), all = data('STAT'), idx = {};
    all.forEach(function (r, i) { idx[String(r[0])] = i; });
    var col = step === 'pre' ? 4 : 6;
    items.slice(0, 60).forEach(function (it) {
      var key = String(it.id).slice(0, 40), i = idx[key];
      if (i === undefined) { all.push([key, "'" + code, String(it.src || '').slice(0, 60), String(it.q || '').slice(0, 300), 0, 0, 0, 0]); i = idx[key] = all.length - 1; }
      all[i][col] = num(all[i][col]) + 1; if (it.ok) all[i][col + 1] = num(all[i][col + 1]) + 1;
    });
    if (all.length) sh.getRange(2, 1, all.length, 8).setValues(all.map(function (r) { return r.slice(0, 8); }));
  });
}
function issueCert(stu, type, title, score) {
  return locked(function () {
    var s = settings(), sh = sheet('CERT'), n = sh.getLastRow();
    var no = (s.certPrefix || 'TGEO') + '-' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yy') + '-' + ('0000' + n).slice(-4);
    sh.appendRow([no, new Date(), stu.type === 'ภายนอก' ? stu.id : "'" + stu.id, full(stu), stu.type === 'ภายนอก' ? stu.school + (stu.province ? ' จ.' + stu.province : '') : stu.room, type, title, score]);
    return no;
  });
}
function certInfo(v) {
  var s = settings();
  return { no: v[0], date: thaiDate(new Date(v[1])), name: v[3], room: v[4], type: v[5], title: v[6], score: v[7],
    course: s.courseName, school: s.schoolName, teacher: s.teacherName, teacherPosition: s.teacherPosition,
    director: s.directorName, directorPosition: s.directorPosition, site: s.siteUrl };
}
function taskFolder() {
  var pr = PropertiesService.getScriptProperties(), id = pr.getProperty('taskFolder');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var f = DriveApp.createFolder('ใบงาน TGeo ภูมิศาสตร์กายภาพ (ไฟล์แนบของนักเรียน)');
  pr.setProperty('taskFolder', f.getId()); return f;
}
function locked(fn) { var l = LockService.getScriptLock(); l.waitLock(20000); try { return fn(); } finally { l.releaseLock(); } }
function hash(pw, salt) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + pw, Utilities.Charset.UTF_8)); }
function thaiDate(d) { var m = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม']; return d.getDate() + ' ' + m[d.getMonth()] + ' ' + (d.getFullYear() + 543); }
function fmt(d) { return d instanceof Date ? Utilities.formatDate(d, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm') : String(d || ''); }
function mask(n) { var p = String(n).split(' '); return p[0] + (p[1] ? ' ' + p[1].charAt(0) + '.' : ''); }
function strip(x) { return { rank: x.rank, name: x.name, room: x.room, done: x.done, pts: x.pts, me: x.me }; }
function sid(v) { return String(v).replace(/^'/, ''); }
function clean(s) { return String(s || '').replace(/[<>]/g, '').trim(); }
function trim(s) { return String(s).trim(); }
function num(v) { var n = Number(v); return isNaN(n) ? 0 : n; }
function bool(v) { return String(v).toUpperCase() !== 'FALSE'; }
function clamp(v) { return Math.max(0, Math.min(100, Math.round(Number(v) || 0))); }
function safe(s) { try { return JSON.parse(s) || {}; } catch (e) { return {}; } }

/**
 * TGeo — ส่วนเสริม: ครูแก้ไขข้อมูลนักเรียน (ใช้ไฟล์เดียวกันได้ทั้ง 3 เล่ม)
 * วางเป็นไฟล์ใหม่ชื่อ AdminEdit.gs ต่อจาก Code.gs (ไฟล์นี้ต้องอยู่ลำดับหลัง Code.gs)
 */
(function () {
  if (typeof API === 'undefined') return;

  /** ดึงข้อมูลนักเรียน 1 คนแบบแยกช่อง สำหรับฟอร์มแก้ไข */
  API.adminGetStudent = function (p) {
    admin(p.token);
    var r = findRow(sheet('STU'), clean(p.studentId));
    if (!r) throw new Error('ไม่พบนักเรียน');
    var v = r.values, s = settings();
    return {
      id: sid(v[0]), prefix: String(v[1]), first: String(v[2]), last: String(v[3]), room: String(v[4]), no: v[5] === '' ? '' : num(v[5]),
      type: v[11] === 'ภายนอก' ? 'ภายนอก' : 'นางรอง', school: String(v[12] || ''), province: String(v[13] || ''), grade: String(v[14] || ''),
      grades: grades(s), maxRoom: num(s.maxRoom) || 20
    };
  };

  /** บันทึกการแก้ไข: คำนำหน้า ชื่อ นามสกุล ระดับชั้น ห้อง เลขที่ (นักเรียนในโรงเรียน) หรือ โรงเรียน จังหวัด ระดับชั้น (นักเรียนภายนอก) */
  API.adminUpdateStudent = function (p) {
    admin(p.token);
    var id = clean(p.studentId), s = settings(), gs = grades(s);
    var prefix = clean(p.prefix), first = clean(p.firstName), last = clean(p.lastName), grade = String(p.grade || '');
    if (!prefix || !first || !last) throw new Error('กรอกคำนำหน้า ชื่อ และนามสกุลให้ครบ');
    if (first.length > 60 || last.length > 60) throw new Error('ชื่อหรือนามสกุลยาวเกินไป');
    return locked(function () {
      var sh = sheet('STU'), r = findRow(sh, id);
      if (!r) throw new Error('ไม่พบนักเรียน');
      var v = r.values, ext = v[11] === 'ภายนอก', room = String(v[4]), no = v[5], school = String(v[12] || ''), province = String(v[13] || '');
      if (ext) {
        school = clean(p.school); province = clean(p.province);
        if (school.length < 3 || school.length > 120) throw new Error('กรอกชื่อโรงเรียนให้ครบ');
        if (!province) throw new Error('กรอกจังหวัด');
        if (gs.indexOf(grade) < 0 && grade !== 'อื่น ๆ') throw new Error('กรุณาเลือกระดับชั้น');
      } else {
        var rn = parseInt(p.roomNo, 10);
        if (gs.indexOf(grade) < 0) throw new Error('กรุณาเลือกระดับชั้น');
        if (!(rn >= 1 && rn <= (num(s.maxRoom) || 20))) throw new Error('กรุณาเลือกห้อง');
        no = parseInt(p.number, 10);
        if (!(no >= 1 && no <= 70)) throw new Error('เลขที่ต้องอยู่ระหว่าง 1–70');
        room = grade + '/' + rn;
      }
      sh.getRange(r.row, 2, 1, 4).setValues([[prefix, first, last, room]]);
      sh.getRange(r.row, 6).setValue(no);
      sh.getRange(r.row, 13, 1, 3).setValues([[school, province, grade]]);
      var name = prefix + first + ' ' + last, n = 0;
      // ปรับชื่อ/ห้องในชีตสรุป เพื่อให้รายงานและเกียรติบัตรที่พิมพ์ซ้ำเป็นชื่อที่ถูกต้อง (ประวัติการทำแบบทดสอบเดิมคงไว้)
      [['PROG', 0, 1], ['RES', 0, 1], ['CERT', 2, 3]].forEach(function (c) { // [ชีต, คอลัมน์เลขประจำตัว, คอลัมน์ชื่อ (ถัดไปคือห้อง)] นับจาก 0
        var t = sheet(c[0]), lr = t.getLastRow(); if (lr < 2) return;
        var vals = t.getRange(2, 1, lr - 1, c[2] + 2).getValues();
        vals.forEach(function (row, i) { if (sid(row[c[1]]) === id) { t.getRange(i + 2, c[2] + 1, 1, 2).setValues([[name, room]]); n++; } });
      });
      return { message: 'บันทึกแล้ว: ' + name + (ext ? ' • ' + school : ' • ห้อง ' + room + ' เลขที่ ' + no) + (n ? ' (ปรับในชีตสรุป ' + n + ' แถว)' : ''), name: name, room: room };
    });
  };
})();
/**
 * TGeo — ส่วนเสริมชุดที่ 2 (ใช้ไฟล์เดียวกันได้ทั้ง 3 เล่ม)
 *  • แข่งระหว่างห้อง (room league)
 *  • ครูมอบหมายงาน + นักเรียนดูงานที่ได้รับ
 *  • รายงานผู้เรียนรายบุคคล (ข้อมูลสำหรับหน้า PDF)
 *  • สร้างเกียรติบัตรใหม่ (ดึงชื่อ-ห้อง/โรงเรียน และคะแนนล่าสุด เลขที่และวันที่ออกเดิม QR ยังใช้ได้)
 *  • ติวสดแบบ Kahoot: นับถอยหลัง 3-2-1, โบนัสตอบถูกติดกัน, อันดับขึ้น/ลงรายข้อ, ชุดข้อสอบคู่ขนาน
 *    ชุด Hardcore / Echo70 / Beyond และเข้าเล่นแบบไม่ต้องล็อกอิน (ตั้งชื่อเล่น)
 *  • ครูเปลี่ยนรูปในบทเรียนได้ทุกหน้า (เก็บไฟล์ใน Google Drive + แท็บ "รูปแทนที่")
 * วางเป็นไฟล์ใหม่ชื่อ TGeoPlus ต่อจาก Code.gs (ต้องอยู่ลำดับหลัง Code.gs)
 * สร้างแท็บใหม่ "งานที่มอบหมาย" ให้เองเมื่อใช้ครั้งแรก ไม่แก้ไขแท็บเดิม
 */
(function () {
  if (typeof API === 'undefined') return;
  var ASH = 'งานที่มอบหมาย', AH = ['รหัสงาน', 'วันที่สร้าง', 'มอบให้ (all / ห้อง / ระดับชั้น / ภายนอก / เลขประจำตัว คั่นด้วย ,)', 'ประเภท (unit/mock)', 'รหัสหน่วย หรือ ร้อยละขั้นต่ำ', 'ชื่องาน', 'กำหนดส่ง', 'หมายเหตุ', 'เปิดใช้'];
  var ash = function () { var s = ss().getSheetByName(ASH); if (!s) { s = ss().insertSheet(ASH); s.getRange(1, 1, 1, AH.length).setValues([AH]); s.setFrozenRows(1); } return s; };
  var arows = function () { var s = ash(), n = s.getLastRow(); return n < 2 ? [] : s.getRange(2, 1, n - 1, AH.length).getValues(); };
  var ymd = function (d) { return d instanceof Date ? Utilities.formatDate(d, 'Asia/Bangkok', 'yyyy-MM-dd') : String(d || ''); };
  var targets = function (r) { return String(r[2]).split(',').map(function (x) { return x.trim(); }).filter(String); };
  var stuOf = function (v) { return { id: sid(v[0]), room: String(v[4]), type: v[11] === 'ภายนอก' ? 'ภายนอก' : 'ใน', school: String(v[12] || ''), grade: String(v[14] || String(v[4]).split('/')[0]) }; };
  var isFor = function (r, s) { var t = targets(r); return t.indexOf('all') >= 0 || t.indexOf(s.id) >= 0 || (s.type === 'ภายนอก' ? t.indexOf('ภายนอก') >= 0 : t.indexOf(s.room) >= 0 || t.indexOf(s.grade) >= 0); };
  var mockBy = function () { var m = {}; data('MOCK').forEach(function (r) { var k = sid(r[1]); (m[k] = m[k] || []).push({ at: r[0] instanceof Date ? r[0].getTime() : 0, pct: num(r[7]), title: String(r[4]), score: num(r[5]), full: num(r[6]), sec: num(r[8]), per: safe(r[9]) }); }); return m; };
  var status = function (r, prog, mocks) {
    var pass = num(settings().passPercent) || 60;
    if (String(r[3]) === 'unit') { var u = (prog.units || {})[sid(r[4])]; return !!(u && u.post && u.post.best >= pass); }
    var min = num(r[4]) || 0, t0 = r[1] instanceof Date ? r[1].getTime() : 0;
    return (mocks || []).some(function (m) { return m.at >= t0 && m.pct >= min; });
  };
  var view = function (r) { return { id: String(r[0]), at: ymd(r[1]), target: String(r[2]), kind: String(r[3]), ref: sid(r[4]), title: String(r[5]), due: ymd(r[6]), note: String(r[7] || '') }; };

  /** นักเรียน: งานที่ได้รับมอบหมาย */
  API.myAssignments = function (p) {
    var stu = auth(p.token), r = findRow(sheet('STU'), stu.id), me = r ? stuOf(r.values) : { id: stu.id, room: stu.room, type: stu.type, grade: '' };
    var prog = loadProg(stu.id), mocks = mockBy()[stu.id] || [], today = ymd(new Date());
    return arows().filter(function (r) { return r[0] !== '' && r[8] !== false && String(r[8]) !== 'FALSE' && isFor(r, me); }).map(function (r) {
      var v = view(r); v.done = status(r, prog, mocks); v.late = !v.done && v.due && v.due < today; return v;
    }).sort(function (a, b) { return (a.done - b.done) || String(a.due || '9').localeCompare(String(b.due || '9')); });
  };

  /** ครู: รายการงาน + ความคืบหน้า */
  API.adminAssignList = function (p) {
    admin(p.token);
    var stus = data('STU').filter(function (v) { return v[0] !== ''; }).map(function (v) { var s = stuOf(v); s.name = v[1] + v[2] + ' ' + v[3]; s.no = v[5]; return s; });
    var progs = {}; data('PROG').forEach(function (r) { progs[sid(r[0])] = safe(r[7]); });
    var mocks = mockBy();
    return arows().filter(function (r) { return r[0] !== '' && r[8] !== false && String(r[8]) !== 'FALSE'; }).map(function (r) {
      var v = view(r), who = stus.filter(function (s) { return isFor(r, s); });
      var notDone = who.filter(function (s) { return !status(r, progs[s.id] || {}, mocks[s.id]); });
      v.total = who.length; v.done = who.length - notDone.length;
      v.pending = notDone.slice(0, 300).map(function (s) { return { id: s.id, name: s.name, room: s.type === 'ภายนอก' ? s.school : s.room, no: s.no }; });
      return v;
    }).reverse();
  };
  API.adminAssignSave = function (p) {
    admin(p.token);
    var kind = p.kind === 'mock' ? 'mock' : 'unit', ref = clean(p.ref), title = clean(p.title).slice(0, 120), target = clean(p.target).slice(0, 2000) || 'all';
    if (!ref) throw new Error(kind === 'unit' ? 'เลือกหน่วยการเรียนรู้' : 'กำหนดร้อยละขั้นต่ำ');
    if (!title) throw new Error('ตั้งชื่องาน');
    return locked(function () {
      var s = ash(), id = 'A' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyMMddHHmmss');
      s.appendRow([id, new Date(), target, kind, "'" + ref, title, p.due ? new Date(p.due + 'T23:59:00+07:00') : '', clean(p.note).slice(0, 500), true]);
      return { id: id, message: 'มอบหมายงาน “' + title + '” แล้ว' };
    });
  };
  API.adminAssignDelete = function (p) {
    admin(p.token);
    return locked(function () { var s = ash(), r = findRow(s, String(p.id)); if (!r) throw new Error('ไม่พบงาน'); s.getRange(r.row, 9).setValue(false); return true; });
  };

  /** แข่งระหว่างห้อง: เฉลี่ยแต้มต่อคน หน่วยที่ผ่านต่อคน และสัดส่วนคนที่เข้าเรียนใน 7 วัน */
  API.roomLeague = function (p) {
    var stu = auth(p.token), grp = {}, now = Date.now();
    data('STU').forEach(function (v) { if (v[0] !== '') grp[sid(v[0])] = v[11] === 'ภายนอก' ? String(v[12] || 'ภายนอก') : String(v[4]); });
    var G = {};
    Object.keys(grp).forEach(function (id) { var g = grp[id]; (G[g] = G[g] || { name: g, n: 0, pts: 0, done: 0, act: 0 }).n++; });
    data('PROG').forEach(function (r) { var g = G[grp[sid(r[0])]]; if (!g) return; g.pts += num(r[5]); g.done += num(r[3]); if (r[6] instanceof Date && now - r[6].getTime() < 7 * 864e5) g.act++; });
    var mine = stu.type === 'ภายนอก' ? stu.school : stu.room;
    var L = Object.keys(G).map(function (k) { var g = G[k]; return { name: g.name, n: g.n, avg: Math.round(g.pts / g.n), done: Math.round(g.done * 10 / g.n) / 10, act: Math.round(g.act * 100 / g.n), me: g.name === mine }; })
      .filter(function (g) { return g.n >= 3 || g.me; }).sort(function (a, b) { return b.avg - a.avg || b.done - a.done; });
    L.forEach(function (g, i) { g.rank = i + 1; });
    return L;
  };

  /** ครู: ข้อมูลรายงานผู้เรียนรายบุคคล */
  API.adminReport = function (p) {
    admin(p.token);
    var r = findRow(sheet('STU'), clean(p.studentId)); if (!r) throw new Error('ไม่พบนักเรียน');
    var v = r.values, id = sid(v[0]), prog = loadProg(id), pr = findRow(sheet('PROG'), id), res = {};
    data('RES').forEach(function (x) { if (sid(x[0]) === id) res[sid(x[3])] = { pre: x[4], post: x[5], first: x[6], n: x[7], ex: x[8], pass: x[9] === 'ผ่าน', cert: x[10] }; });
    var mocks = (mockBy()[id] || []).slice(-10);
    return { id: id, name: v[1] + v[2] + ' ' + v[3], room: v[11] === 'ภายนอก' ? String(v[12]) : String(v[4]), no: v[5], type: v[11] === 'ภายนอก' ? 'ภายนอก' : 'ใน',
      lastLogin: fmt(v[9]), pts: pr ? num(pr.values[5]) : 0, updated: pr ? fmt(pr.values[6]) : '', res: res, bank: prog.bank || null, mocks: mocks, pass: num(settings().passPercent) || 60 };
  };
  /** สร้างเกียรติบัตรใหม่: ปรับชื่อ ห้อง/โรงเรียน และคะแนนให้ตรงข้อมูลปัจจุบัน (เลขที่+วันที่ออกคงเดิม) */
  var certSync = function (id) {
    var st = findRow(sheet('STU'), id); if (!st) throw new Error('ไม่พบข้อมูลนักเรียน');
    var v = st.values, ext = v[11] === 'ภายนอก', name = v[1] + v[2] + ' ' + v[3], room = ext ? String(v[12]) + (v[13] ? ' จ.' + v[13] : '') : String(v[4]);
    var best = {}; data('RES').forEach(function (x) { if (sid(x[0]) === id && x[5] !== '') best[sid(x[3])] = num(x[5]); });
    var sh = sheet('CERT'), lr = sh.getLastRow(), out = []; if (lr < 2) return out;
    var vals = sh.getRange(2, 1, lr - 1, 8).getValues();
    vals.forEach(function (row, i) {
      if (sid(row[2]) !== id) return;
      var m = /^หน่วย\s+([\d.]+)/.exec(String(row[6])), sc = m && best[m[1]] !== undefined ? best[m[1]] : row[7];
      sh.getRange(i + 2, 4, 1, 2).setValues([[name, room]]); sh.getRange(i + 2, 8).setValue(sc);
      row[3] = name; row[4] = room; row[7] = sc; out.push(row);
    });
    return out;
  };
  API.certRefresh = function (p) {
    var stu = auth(p.token);
    return locked(function () { var rows = certSync(stu.id), r = rows.filter(function (x) { return String(x[0]) === String(p.no); })[0]; if (!r) throw new Error('ไม่พบเกียรติบัตร'); var c = certInfo(r); c.message = 'สร้างเกียรติบัตรใหม่แล้ว'; return c; });
  };
  API.adminCertRefresh = function (p) {
    admin(p.token);
    return locked(function () { var rows = certSync(sid(p.studentId)); return { n: rows.length, message: rows.length ? 'สร้างเกียรติบัตรใหม่ ' + rows.length + ' ใบ' : 'นักเรียนคนนี้ยังไม่มีเกียรติบัตร' }; });
  };
  /* ---------- 🎮 ติวสดแบบ Kahoot (แทนที่ของเดิมใน Code.gs โดยไม่ต้องแก้ Code.gs) ---------- */
  var LEAD = 4000; // นับถอยหลังก่อนเริ่มแต่ละข้อ (มิลลิวินาที)
  var lvLeft = function (S) { var now = Date.now(); return { ready: S.phase === 'q' ? Math.max(0, Math.ceil((S.t - now) / 1000)) : 0, left: S.phase === 'q' ? Math.max(0, Math.min(S.sec, S.sec - Math.floor((now - S.t) / 1000))) : 0 }; };
  var lvBoard = function (S, P, n) {
    return liveBoard(S, P, n).map(function (b) { var pr = (S.prev || {})[b.id]; return { id: b.id, name: b.name, score: b.score, rank: b.rank, move: pr ? pr - b.rank : 0, streak: (S.streak || {})[b.id] || 0, gain: S.last && S.last[b.id] ? S.last[b.id].pts : 0 }; });
  };
  API.liveCreate = function (p) {
    admin(p.token);
    var src = String(p.source || 'real'), n = Math.max(3, Math.min(30, parseInt(p.n, 10) || 10)), sec = Math.max(5, Math.min(120, parseInt(p.sec, 10) || 20)), pool = [];
    var mk = function () { return fetchJSON('content/mock.json'); };
    if (/^\d+\.\d+$/.test(src)) pool = unitTest(src).map(function (q) { return { q: q[0], c: q[1], a: q[2], src: String(q[3] || ''), u: src }; });
    else if (/^p\d+\.\d+$/.test(src)) { var u = src.slice(1); pool = mk().para.filter(function (q) { return q.u === u; }).map(function (q) { return { q: q.q, c: q.c, a: q.a, src: '', u: q.u }; }); }
    else if (/^set:/.test(src)) { var sp = src.split(':'), LB = fetchJSON('content/livebank.json'), scope = sp[2] || 'all'; pool = LB.items.filter(function (q) { return (sp[1] === 'ALL' || q.s === sp[1]) && (scope === 'all' || q.k === scope || q.k.charAt(0) === scope); }).map(function (q) { return { q: q.q, c: q.c, a: q.a, src: '', u: q.k, img: q.i || '' }; }); }
    else if (src === 'para') pool = mk().para.map(function (q) { return { q: q.q, c: q.c, a: q.a, src: '', u: q.u }; });
    else if (src === 'mix') { var m = mk(); pool = m.real.map(function (q) { return { q: q.q, c: q.c, a: q.a, src: q.s, u: q.u }; }).concat(m.para.map(function (q) { return { q: q.q, c: q.c, a: q.a, src: '', u: q.u }; })); }
    else pool = mk().real.filter(function (q) { return src === 'real' || 'y' + q.y === src; }).map(function (q) { return { q: q.q, c: q.c, a: q.a, src: q.s, u: q.u }; });
    if (!pool.length) throw new Error('ไม่พบข้อสอบในชุดที่เลือก');
    var qs = shuffleArr(pool).slice(0, n).map(function (q) { var real = /^TGeo/.test(q.src), ord = range(q.c.length); if (!real) ord = shuffleArr(ord); return { q: q.q, c: ord.map(function (j) { return q.c[j]; }), a: ord.indexOf(q.a), src: q.src, u: q.u, abcd: real, img: q.img || '' }; });
    var c = CacheService.getScriptCache(), pin;
    do { pin = String(Math.floor(1000 + Math.random() * 9000)); } while (c.get('lv_' + pin));
    c.put('lv_' + pin, JSON.stringify({ pin: pin, title: String(p.title || src), qs: qs, cur: -1, phase: 'lobby', sec: sec, t: 0, scores: {}, last: {}, dist: [], streak: {}, prev: {}, v: 2 }), TTL);
    c.put('lvp_' + pin, '{}', TTL);
    return { pin: pin, v: 2 };
  };
  API.liveNext = function (p) {
    admin(p.token);
    return locked(function () {
      var S = liveGet(p.pin); if (S.phase === 'q') throw new Error('กดเฉลยก่อน');
      S.cur++; if (S.cur >= S.qs.length) S.phase = 'end'; else { S.phase = 'q'; S.t = Date.now() + LEAD; S.last = {}; }
      livePut(S); return true;
    });
  };
  API.liveReveal = function (p) {
    admin(p.token);
    return locked(function () {
      var S = liveGet(p.pin); if (S.phase !== 'q') return true;
      var c = CacheService.getScriptCache(), P = safe(c.get('lvp_' + S.pin)), ids = Object.keys(P), q = S.qs[S.cur], lim = S.sec * 1000;
      var got = c.getAll(ids.map(function (id) { return 'la_' + S.pin + '_' + S.cur + '_' + id; })), dist = q.c.map(function () { return 0; });
      S.prev = {}; liveBoard(S, P, 1000).forEach(function (b) { if (b.score > 0) S.prev[b.id] = b.rank; });
      S.streak = S.streak || {}; S.last = {};
      ids.forEach(function (id) {
        var v = got['la_' + S.pin + '_' + S.cur + '_' + id]; if (!v) { S.last[id] = null; S.streak[id] = 0; return; }
        var a = v.split('|'), ch = Number(a[0]), ms = Number(a[1]), ok = ch === q.a;
        var base = ok ? Math.round(1000 * (1 - Math.min(1, ms / lim) / 2)) : 0;
        S.streak[id] = ok ? (S.streak[id] || 0) + 1 : 0;
        var bonus = ok ? Math.min(500, 100 * (S.streak[id] - 1)) : 0;
        if (dist[ch] !== undefined) dist[ch]++;
        S.scores[id] = (S.scores[id] || 0) + base + bonus; S.last[id] = { c: ch, ok: ok, pts: base + bonus, base: base, bonus: bonus, ms: ms };
      });
      S.dist = dist; S.phase = 'reveal'; livePut(S); return true;
    });
  };
  API.liveHost = function (p) {
    admin(p.token);
    var c = CacheService.getScriptCache(), S = liveGet(p.pin), P = safe(c.get('lvp_' + S.pin)), ids = Object.keys(P), answered = 0;
    if (S.phase === 'q') { var got = c.getAll(ids.map(function (id) { return 'la_' + S.pin + '_' + S.cur + '_' + id; })); answered = Object.keys(got).length; }
    var q = S.cur >= 0 && S.cur < S.qs.length ? S.qs[S.cur] : null, tm = lvLeft(S), show = S.phase === 'reveal' || S.phase === 'end';
    var nOk = 0; if (S.phase === 'reveal') Object.keys(S.last || {}).forEach(function (id) { if (S.last[id] && S.last[id].ok) nOk++; });
    return { v: 2, pin: S.pin, title: S.title, phase: S.phase, cur: S.cur, n: S.qs.length, sec: S.sec, left: tm.left, ready: tm.ready,
      players: ids.length, names: ids.map(function (id) { return P[id]; }).slice(0, 200), answered: answered, correct: nOk,
      q: q ? { q: q.q, c: q.c, src: q.src, u: q.u, abcd: q.abcd, img: q.img || '', a: show ? q.a : null } : null,
      dist: S.phase === 'reveal' ? S.dist : null, board: lvBoard(S, P, S.phase === 'end' ? 100 : 10) };
  };
  var lvWho = function (p) { if (p.gid) { var pin = CacheService.getScriptCache().get('lvg_' + String(p.gid)); if (pin) return { id: String(p.gid) }; throw new Error('หมดเวลาห้องนี้แล้ว เข้าเกมใหม่อีกครั้ง'); } return auth(p.token); };
  API.livePoll = function (p) {
    var stu = lvWho(p), S = liveGet(p.pin), c = CacheService.getScriptCache(), q = S.cur >= 0 && S.cur < S.qs.length ? S.qs[S.cur] : null, mine = null, tm = lvLeft(S);
    if (q) { var v = c.get('la_' + S.pin + '_' + S.cur + '_' + stu.id); if (v) mine = Number(v.split('|')[0]); }
    var out = { v: 2, phase: S.phase, title: S.title, cur: S.cur, n: S.qs.length, sec: S.sec, left: tm.left, ready: tm.ready,
      q: q && S.phase !== 'lobby' ? { q: q.q, c: q.c, src: q.src, abcd: q.abcd, img: q.img || '' } : null, mine: mine, score: S.scores[stu.id] || 0, streak: (S.streak || {})[stu.id] || 0 };
    if (S.phase === 'reveal' || S.phase === 'end') {
      var P = safe(c.get('lvp_' + S.pin)), board = lvBoard(S, P, 1000), i = -1;
      board.forEach(function (b, k) { if (b.id === stu.id) i = k; });
      var me = i >= 0 ? board[i] : null, above = i > 0 ? board[i - 1] : null;
      out.a = q ? q.a : null; out.last = (S.last || {})[stu.id] || null; out.rank = me ? me.rank : null; out.move = me ? me.move : 0; out.players = board.length;
      out.behind = above ? { name: above.name, gap: above.score - me.score } : null;
      out.top = board.slice(0, 5).map(function (b) { return { name: b.name, score: b.score, rank: b.rank }; });
    }
    return out;
  };
  API.liveAnswer = function (p) {
    var stu = lvWho(p), S = liveGet(p.pin), qi = parseInt(p.qi, 10), ch = parseInt(p.c, 10);
    if (S.phase !== 'q' || qi !== S.cur) throw new Error('หมดเวลาตอบข้อนี้แล้ว');
    var ms = Date.now() - S.t; if (ms < -300) throw new Error('ยังไม่เริ่มข้อนี้'); if (ms > S.sec * 1000 + 1500) throw new Error('หมดเวลาตอบข้อนี้แล้ว');
    var c = CacheService.getScriptCache(), k = 'la_' + S.pin + '_' + qi + '_' + stu.id;
    if (!c.get(k)) c.put(k, ch + '|' + Math.max(0, ms), TTL);
    return true;
  };
  /** เข้าเกมแบบไม่ต้องล็อกอิน (ผู้เล่นรับเชิญ) */
  API.liveJoinGuest = function (p) {
    var S = liveGet(p.pin); if (S.phase === 'end') throw new Error('เกมนี้จบแล้ว');
    var nm = String(p.name || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
    if (nm.length < 2) throw new Error('ตั้งชื่อเล่นอย่างน้อย 2 ตัวอักษร');
    return locked(function () {
      var c = CacheService.getScriptCache(), P = safe(c.get('lvp_' + S.pin)), names = {}, k = 2, base = nm;
      Object.keys(P).forEach(function (id) { names[P[id]] = 1; });
      while (names[nm + ' 👤']) nm = base + ' ' + (k++);
      var gid = 'g' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
      P[gid] = nm + ' 👤'; c.put('lvp_' + S.pin, JSON.stringify(P), TTL); c.put('lvg_' + gid, S.pin, TTL);
      return { pin: S.pin, title: S.title, gid: gid, name: P[gid] };
    });
  };
  /* ---------- 🖼️ ครูเปลี่ยนรูปในบทเรียน ---------- */
  var IDEMO = typeof __mock !== 'undefined' || typeof DriveApp === 'undefined'; // โหมดทดลองบนเว็บ
  var ISH = 'รูปแทนที่', IH = ['ตำแหน่งรูปเดิม (path)', 'File ID', 'ลิงก์รูปใหม่', 'ขนาด (กว้าง×สูง)', 'วันที่เปลี่ยน', 'หมายเหตุ'];
  var ish = function () { var s = ss().getSheetByName(ISH); if (!s) { s = ss().insertSheet(ISH); s.getRange(1, 1, 1, IH.length).setValues([IH]); s.setFrozenRows(1); } return s; };
  var irows = function () { var s = ish(), n = s.getLastRow(); return n < 2 ? [] : s.getRange(2, 1, n - 1, IH.length).getValues(); };
  var ipath = function (x) { var v = String(x || '').split('?')[0].replace(/^\.?\//, ''); if (!/^img\/[\w\-\/.]+\.(webp|png|jpe?g|gif|svg)$/i.test(v)) throw new Error('ตำแหน่งรูปไม่ถูกต้อง'); return v; };
  var ifolder = function () {
    var pr = PropertiesService.getScriptProperties(), id = pr.getProperty('IMG_FOLDER');
    if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
    var f = DriveApp.createFolder('TGeo รูปแทนที่ — ' + ss().getName()); pr.setProperty('IMG_FOLDER', f.getId()); return f;
  };
  /** สาธารณะ: รายการรูปที่ครูเปลี่ยนแล้ว { path: url } */
  API.imgMap = function () {
    var c = CacheService.getScriptCache(), v = c.get('imgmap'); if (v) return JSON.parse(v);
    var m = {}; irows().forEach(function (r) { if (r[0] && r[2]) m[String(r[0])] = String(r[2]); });
    var js = JSON.stringify(m); if (js.length < 90000) c.put('imgmap', js, 21600); return m;
  };
  API.adminImgList = function (p) { admin(p.token); return irows().filter(function (r) { return r[0]; }).map(function (r) { return { path: String(r[0]), url: String(r[2]), size: String(r[3]), at: fmt(r[4]), note: String(r[5] || '') }; }); };
  API.adminImgSet = function (p) {
    admin(p.token);
    var path = ipath(p.path), mime = /^image\/(jpeg|png|webp)$/.test(p.mime) ? p.mime : 'image/jpeg', b64 = String(p.data || '').replace(/^data:[^,]+,/, '');
    if (b64.length < 100) throw new Error('ไม่พบไฟล์รูป'); if (b64.length > 14e6) throw new Error('รูปใหญ่เกินไป (เกิน ~10 MB)');
    var fid = '', url;
    if (IDEMO) url = 'data:' + mime + ';base64,' + b64; // โหมดทดลอง
    else {
      var ext = mime === 'image/png' ? '.png' : mime === 'image/webp' ? '.webp' : '.jpg';
      var file = ifolder().createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, path.replace(/[\/]/g, '_').replace(/\.\w+$/, '') + ext));
      try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { file.setTrashed(true); throw new Error('แชร์ไฟล์ใน Drive แบบ "ทุกคนที่มีลิงก์" ไม่ได้ (บัญชีโรงเรียนอาจปิดไว้) — ใช้บัญชี Gmail ส่วนตัวเป็นเจ้าของชีตแทน'); }
      fid = file.getId(); url = 'https://lh3.googleusercontent.com/d/' + fid;
    }
    return locked(function () {
      var s = ish(), r = findRow(s, path), row = [path, fid, url, clean(p.size || ''), new Date(), clean(p.note || '').slice(0, 200)];
      if (r) { var old = String(r.values[1]); if (old && !IDEMO) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) {} } s.getRange(r.row, 1, 1, IH.length).setValues([row]); }
      else s.appendRow(row);
      CacheService.getScriptCache().remove('imgmap');
      return { path: path, url: url, message: 'เปลี่ยนรูปแล้ว นักเรียนจะเห็นรูปใหม่เมื่อเปิดหน้าใหม่' };
    });
  };
  API.adminImgReset = function (p) {
    admin(p.token);
    var path = ipath(p.path);
    return locked(function () {
      var s = ish(), r = findRow(s, path); if (!r) return { path: path, message: 'รูปนี้เป็นรูปเดิมอยู่แล้ว' };
      var old = String(r.values[1]); if (old && !IDEMO) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) {} }
      s.deleteRow(r.row); CacheService.getScriptCache().remove('imgmap');
      return { path: path, message: 'คืนรูปเดิมแล้ว' };
    });
  };
  API.liveKick = function (p) {
    admin(p.token);
    return locked(function () { var c = CacheService.getScriptCache(), P = safe(c.get('lvp_' + String(p.pin))); Object.keys(P).forEach(function (id) { if (P[id] === p.name) delete P[id]; }); c.put('lvp_' + String(p.pin), JSON.stringify(P), TTL); return true; });
  };
})();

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

/**
 * TGeo — บัญชีเดียว 3 เล่ม (เข้าสู่ระบบด้วย Google + ครูอนุมัติ)
 * วางไฟล์นี้ในโปรเจกต์ Apps Script ของทุกเล่ม (ไฟล์เดียวกันทั้ง 3 เล่ม ต่างกันแค่บรรทัด SSO_HUB)
 * • เล่มกายภาพ = ศูนย์บัญชี (SSO_HUB เว้นว่าง) เก็บรายชื่อในแท็บ "บัญชี Google" และให้ครูอนุมัติ
 * • เล่มมนุษย์/เทคนิค = ใส่ลิงก์ Web app (/exec) ของเล่มกายภาพที่ SSO_HUB
 */
var SSO_HUB = '';

(function () {
  if (typeof API === 'undefined') return;
  var MOCK = typeof __mock !== 'undefined', HUB = !SSO_HUB || SSO_HUB.indexOf('http') !== 0 || MOCK;
  var RG = 'บัญชี Google', RH = ['อีเมล', 'เลขประจำตัว', 'คำนำหน้า', 'ชื่อ', 'นามสกุล', 'ระดับชั้น', 'ห้อง', 'โรงเรียน', 'จังหวัด', 'สถานะ', 'หมายเหตุครู', 'สมัครเมื่อ', 'อนุมัติเมื่อ', 'เข้าล่าสุด'];
  var OK = 'อนุมัติ', WAIT = 'รออนุมัติ', DAY = 864e5;
  var P = function () { return PropertiesService.getScriptProperties(); };
  var tab = function () { var s = ss().getSheetByName(RG); if (!s) { s = ss().insertSheet(RG); s.getRange(1, 1, 1, RH.length).setValues([RH]); s.setFrozenRows(1); } return s; };
  var all = function () { var s = tab(), k = s.getLastRow(); return k < 2 ? [] : s.getRange(2, 1, k - 1, RH.length).getValues(); };
  var find = function (email) { email = String(email || '').toLowerCase(); var a = all(); for (var i = 0; i < a.length; i++) if (String(a[i][0]).toLowerCase() === email) return { row: i + 2, r: a[i] }; return null; };
  var put = function (f, r) { tab().getRange(f.row, 1, 1, RH.length).setValues([r]); };
  var isNR = function (school) { return /นางรอง/.test(String(school || '')); };
  var prof = function (r) { var nr = isNR(r[7]); return { id: sid(r[1]), prefix: String(r[2]), first: String(r[3]), last: String(r[4]), grade: String(r[5]), room: nr ? String(r[6] || r[5]) : 'ภายนอก', no: 0, type: nr ? 'นางรอง' : 'ภายนอก', school: String(r[7]), province: String(r[8]), email: String(r[0]) }; };
  var view = function (r) { return { email: String(r[0]), id: sid(r[1]), prefix: String(r[2]), first: String(r[3]), last: String(r[4]), grade: String(r[5]), room: String(r[6]), school: String(r[7]), province: String(r[8]), status: String(r[9]), note: String(r[10]), applied: fmt(r[11]), approved: fmt(r[12]), last: fmt(r[13]) }; };

  /* ---------- ตั๋วเข้าระบบ (ลงลายมือชื่อด้วยกุญแจลับของเล่มกายภาพ อายุ 30 วัน) ---------- */
  var b64 = function (x) { return Utilities.base64EncodeWebSafe(x).replace(/=+$/, ''); };
  var unb64 = function (s) { s = String(s); while (s.length % 4) s += '='; return Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString(); };
  var secret = function () { var s = P().getProperty('sso_secret'); if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); P().setProperty('sso_secret', s); } return s; };
  var sign = function (pl) { return MOCK ? 'demo' : b64(Utilities.computeHmacSha256Signature(pl, secret())); };
  var mkTicket = function (email) { var o = JSON.stringify({ e: email, x: Date.now() + 30 * DAY }), pl = MOCK ? encodeURIComponent(o).replace(/\./g, '%2E') : b64(o); return pl + '.' + sign(pl); };
  var readTicket = function (t) {
    var a = String(t || '').split('.'); if (a.length !== 2 || sign(a[0]) !== a[1]) throw new Error('SSO_BAD');
    var o = JSON.parse(MOCK ? decodeURIComponent(a[0]) : unb64(a[0])); if (!(o.x > Date.now())) throw new Error('SSO_BAD'); return o;
  };
  var hubVerify = function (t) {
    var o = readTicket(t), f = find(o.e); if (!f || f.r[9] !== OK) throw new Error('SSO_BAD');
    return prof(f.r);
  };

  /* ---------- ตรวจบัญชี Google ---------- */
  var gVerify = function (cred) {
    if (MOCK) { var m = /^DEMO:(.+@.+)$/.exec(String(cred || '')); if (!m) throw new Error('บัญชีทดลองไม่ถูกต้อง'); return { email: m[1].toLowerCase(), given: '', family: '' }; }
    var cid = P().getProperty('sso_client'); if (!cid) throw new Error('ครูยังไม่ได้ตั้งค่า Google Client ID');
    var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(String(cred || '')), { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('ยืนยันบัญชี Google ไม่สำเร็จ ลองกดเข้าสู่ระบบอีกครั้ง');
    var j = JSON.parse(res.getContentText());
    if (j.aud !== cid) throw new Error('บัญชี Google นี้ไม่ได้มาจากหน้าเว็บของระบบ');
    if (String(j.email_verified) !== 'true') throw new Error('อีเมลนี้ยังไม่ได้ยืนยันกับ Google');
    if (Number(j.exp) * 1000 < Date.now()) throw new Error('หมดเวลา กรุณากดเข้าสู่ระบบด้วย Google อีกครั้ง');
    return { email: String(j.email).toLowerCase(), given: String(j.given_name || ''), family: String(j.family_name || '') };
  };

  /* ---------- สร้าง/อัปเดตแถวนักเรียนในเล่มนี้ แล้วเปิด session ---------- */
  var openSession = function (pf) {
    return locked(function () {
      var sh = sheet('STU'), f = findRow(sh, pf.id), now = new Date();
      if (f) {
        var v = f.values; v[1] = pf.prefix; v[2] = pf.first; v[3] = pf.last; v[4] = pf.room; v[9] = now; v[10] = (num(v[10]) || 0) + 1; v[11] = pf.type; v[12] = pf.school; v[13] = pf.province; v[14] = pf.grade;
        sh.getRange(f.row, 1, 1, v.length).setValues([v]);
      } else {
        var salt = Utilities.getUuid().slice(0, 8);
        sh.appendRow(["'" + pf.id, pf.prefix, pf.first, pf.last, pf.room, '', hash(Utilities.getUuid(), salt), salt, now, now, 1, pf.type, pf.school, pf.province, pf.grade]);
      }
      var stu = { id: pf.id, prefix: pf.prefix, first: pf.first, last: pf.last, room: pf.room, no: 0, type: pf.type, school: pf.school, province: pf.province, grade: pf.grade };
      log(stu, 'เข้าสู่ระบบ', 'Google ' + pf.email);
      return session(stu);
    });
  };

  API.ssoConfig = function () { return { hub: HUB, clientId: HUB ? (P().getProperty('sso_client') || '') : '' }; };
  API.ssoLogin = function (p) {
    var pf;
    if (HUB) { try { pf = hubVerify(p.ticket); } catch (e) { throw new Error('SSO_BAD'); } }
    else {
      var res = UrlFetchApp.fetch(SSO_HUB, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify({ action: 'ssoVerify', payload: { ticket: p.ticket } }), muteHttpExceptions: true });
      var j = {}; try { j = JSON.parse(res.getContentText()); } catch (e) { throw new Error('ติดต่อศูนย์บัญชี (เล่มกายภาพ) ไม่ได้'); }
      if (!j.ok) throw new Error('SSO_BAD'); pf = j.data;
    }
    return openSession(pf);
  };

  if (!HUB) return;

  /* =================== ศูนย์บัญชี (เล่มกายภาพเท่านั้น) =================== */
  API.ssoVerify = function (p) { return hubVerify(p.ticket); };
  API.ssoGoogle = function (p) {
    var g = gVerify(p.credential), f = find(g.email);
    if (!f) return { status: 'new', email: g.email, given: g.given, family: g.family };
    if (f.r[9] !== OK) return { status: String(f.r[9] || WAIT), email: g.email, info: view(f.r) };
    f.r[13] = new Date(); put(f, f.r);
    return { status: 'ok', email: g.email, ticket: mkTicket(g.email) };
  };
  API.ssoRegister = function (p) {
    var g = gVerify(p.credential), pre = clean(p.prefix), fn = clean(p.first), ln = clean(p.last), gr = clean(p.grade), sc = clean(p.school), pv = clean(p.province), nr = isNR(sc);
    if (!pre || !fn || !ln) throw new Error('กรอกคำนำหน้า ชื่อ และนามสกุลให้ครบ');
    if (!gr) throw new Error('เลือกระดับชั้น');
    if (sc.length < 3 || sc.length > 120) throw new Error('กรอกชื่อโรงเรียน');
    if (!pv) throw new Error('เลือกจังหวัด');
    var rn = parseInt(p.roomNo, 10), room = nr ? (rn >= 1 && rn <= 30 ? gr + '/' + rn : '') : 'ภายนอก';
    if (nr && !room) throw new Error('เลือกห้อง');
    return locked(function () {
      if (find(g.email)) throw new Error('อีเมลนี้สมัครไว้แล้ว รอครูอนุมัติ');
      var n = (num(P().getProperty('sso_seq')) || 0), id;
      do { n++; id = 'TG' + ('0000' + n).slice(-5); } while (findRow(sheet('STU'), id) || all().some(function (r) { return sid(r[1]) === id; }));
      P().setProperty('sso_seq', String(n));
      tab().appendRow([g.email, id, pre, fn, ln, gr, room, sc, pv, WAIT, '', new Date(), '', '']);
      return { status: WAIT, email: g.email, info: view(find(g.email).r) };
    });
  };

  /* ---------- หน้าครู ---------- */
  API.adminSso = function (p) {
    admin(p.token);
    var L = all().filter(function (r) { return r[0] !== ''; }).map(view);
    var rank = function (s) { return s === WAIT ? 0 : s === OK ? 2 : 1; };
    L.sort(function (a, b) { return rank(a.status) - rank(b.status) || (b.applied > a.applied ? 1 : -1); });
    return { clientId: P().getProperty('sso_client') || '', list: L };
  };
  API.adminSsoClient = function (p) {
    admin(p.token); var c = String(p.clientId || '').trim();
    if (c && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(c)) throw new Error('Client ID ต้องลงท้ายด้วย .apps.googleusercontent.com');
    if (c) P().setProperty('sso_client', c); else P().deleteProperty('sso_client');
    return 'บันทึก Client ID แล้ว';
  };
  API.adminSsoSet = function (p) {
    admin(p.token);
    return locked(function () {
      var f = find(p.email); if (!f) throw new Error('ไม่พบอีเมลนี้');
      if (p.status) { f.r[9] = String(p.status); if (p.status === OK && !f.r[12]) f.r[12] = new Date(); }
      if (p.note !== undefined) f.r[10] = clean(p.note);
      ['prefix', 'first', 'last', 'grade', 'room', 'school', 'province'].forEach(function (k, i) { if (p[k] !== undefined) f.r[2 + i] = clean(p[k]); });
      put(f, f.r); return view(f.r);
    });
  };
  API.adminSsoLink = function (p) {
    admin(p.token);
    var email = clean(p.email).toLowerCase(), id = clean(p.studentId);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('อีเมลไม่ถูกต้อง');
    var s = findRow(sheet('STU'), id.indexOf('@') >= 0 ? id.toLowerCase() : id); if (!s) throw new Error('ไม่พบเลขประจำตัว ' + id + ' ในเล่มกายภาพ');
    var st = toStudent(s.values);
    return locked(function () {
      var dup = all().filter(function (r) { return sid(r[1]) === st.id && String(r[0]).toLowerCase() !== email; })[0];
      if (dup) throw new Error('เลขประจำตัวนี้ผูกกับ ' + dup[0] + ' อยู่แล้ว');
      var row = [email, st.id, st.prefix, st.first, st.last, st.grade || String(st.room).split('/')[0], st.type === 'ภายนอก' ? '' : st.room, st.school || (settings().schoolName || 'โรงเรียนนางรอง'), st.province || (st.type === 'ภายนอก' ? '' : 'บุรีรัมย์'), OK, 'ผูกกับบัญชีเดิม', new Date(), new Date(), ''];
      var f = find(email); if (f) put(f, row); else tab().appendRow(row);
      return 'ผูก ' + email + ' กับ ' + st.id + ' ' + full(st) + ' แล้ว';
    });
  };
  API.adminSsoDelete = function (p) {
    admin(p.token);
    return locked(function () { var f = find(p.email); if (!f) throw new Error('ไม่พบ'); tab().deleteRow(f.row); return 'ลบ ' + p.email + ' แล้ว (ผลการเรียนเดิมยังอยู่)'; });
  };
})();
