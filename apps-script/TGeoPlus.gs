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
