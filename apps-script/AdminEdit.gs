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
