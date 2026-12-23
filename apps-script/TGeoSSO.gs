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
