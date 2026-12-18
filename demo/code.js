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
