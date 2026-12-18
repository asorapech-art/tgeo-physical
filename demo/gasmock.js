// Minimal Google Apps Script mock (in-memory) for testing Code.gs in a browser or node
(function (G) {
  function Range(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr || 1; this.nc = nc || 1; }
  Range.prototype.getValues = function () { var o = []; for (var i = 0; i < this.nr; i++) { var row = []; for (var j = 0; j < this.nc; j++) { var R = this.sh.d[this.r - 1 + i]; row.push(R && R[this.c - 1 + j] !== undefined ? R[this.c - 1 + j] : ''); } o.push(row); } return o; };
  Range.prototype.getValue = function () { return this.getValues()[0][0]; };
  Range.prototype.setValues = function (v) { for (var i = 0; i < v.length; i++) { var R = this.sh.d[this.r - 1 + i] = this.sh.d[this.r - 1 + i] || []; for (var j = 0; j < v[i].length; j++) R[this.c - 1 + j] = v[i][j]; } return this; };
  Range.prototype.setValue = function (x) { return this.setValues([[x]]); };
  Range.prototype.clearContent = function () { for (var i = 0; i < this.nr; i++) { var R = this.sh.d[this.r - 1 + i]; if (R) for (var j = 0; j < this.nc; j++) R[this.c - 1 + j] = ''; } return this; };
  ['setFontWeight', 'setBackground', 'setFontColor', 'setNumberFormat', 'setWrap'].forEach(function (k) { Range.prototype[k] = function () { return this; }; });
  function Sheet(n) { this.n = n; this.d = []; }
  Sheet.prototype.getName = function () { return this.n; };
  Sheet.prototype.getLastRow = function () { for (var i = this.d.length; i > 0; i--) if (this.d[i - 1] && this.d[i - 1].some(function (x) { return x !== '' && x !== undefined; })) return i; return 0; };
  Sheet.prototype.getLastColumn = function () { var m = 0; this.d.forEach(function (r) { if (r) m = Math.max(m, r.length); }); return m; };
  Sheet.prototype.getRange = function (r, c, nr, nc) { return new Range(this, r, c, nr, nc); };
  Sheet.prototype.getDataRange = function () { return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); };
  Sheet.prototype.deleteRow = function (r) { this.d.splice(r - 1, 1); return this; };
  Sheet.prototype.appendRow = function (v) { this.d[this.getLastRow()] = v.slice(); return this; };
  ['setFrozenRows', 'setColumnWidth', 'autoResizeColumns', 'setTabColor'].forEach(function (k) { Sheet.prototype[k] = function () { return this; }; });
  var SS = { sheets: [new Sheet('Sheet1')], getSheetByName: function (n) { return this.sheets.filter(function (s) { return s.n === n; })[0] || null; },
    insertSheet: function (n) { var s = new Sheet(n); this.sheets.push(s); return s; }, getSheets: function () { return this.sheets; },
    deleteSheet: function (s) { this.sheets = this.sheets.filter(function (x) { return x !== s; }); }, getUrl: function () { return 'https://docs.google.com/mock'; }, getId: function () { return 'SSID'; }, setSpreadsheetTimeZone: function () {} };
  G.SpreadsheetApp = { getActiveSpreadsheet: function () { return SS; }, openById: function () { return SS; }, create: function () { return SS; } };
  var cache = {}; G.__mock = { SS: SS, cache: cache, props: null, Sheet: Sheet }; G.CacheService = { getScriptCache: function () { return { get: function (k) { return cache[k] || null; }, put: function (k, v) { cache[k] = v; }, remove: function (k) { delete cache[k]; }, getAll: function (ks) { var o = {}; ks.forEach(function (k) { if (cache[k] !== undefined) o[k] = cache[k]; }); return o; }, putAll: function (o) { Object.keys(o).forEach(function (k) { cache[k] = o[k]; }); }, removeAll: function (ks) { ks.forEach(function (k) { delete cache[k]; }); } }; } };
  var props = {}; G.__mock.props = props; G.PropertiesService = { getScriptProperties: function () { return { getProperty: function (k) { return props[k] || null; }, setProperty: function (k, v) { props[k] = String(v); }, deleteProperty: function (k) { delete props[k]; } }; } };
  G.LockService = { getScriptLock: function () { return { waitLock: function () {}, tryLock: function () { return true; }, releaseLock: function () {} }; } };
  var uu = 0; G.Utilities = { getUuid: function () { return 'uuid-' + (++uu) + '-' + Math.random().toString(36).slice(2); },
    formatDate: function (d, tz, f) { d = new Date(d); var p = function (n) { return ('0' + n).slice(-2); }; return f.replace('yyyy', d.getFullYear()).replace('yy', String(d.getFullYear()).slice(-2)).replace('MM', p(d.getMonth() + 1)).replace('dd', p(d.getDate())).replace('HH', p(d.getHours())).replace('mm', p(d.getMinutes())).replace('ss', p(d.getSeconds())); },
    computeDigest: function (a, s) { var h = []; for (var i = 0; i < 32; i++) { var v = 7 + i; for (var j = 0; j < s.length; j++) v = (v * 31 + s.charCodeAt(j) + i) % 65521; h.push(v % 256 - 128); } return h; },
    base64Encode: function (b) { return b.map(function (x) { return (x + 256).toString(16); }).join(''); }, base64Decode: function () { return []; }, newBlob: function () { return {}; }, DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 } };
  G.DriveApp = { createFolder: function () { return { getId: function () { return 'F'; }, createFile: function () { return { getUrl: function () { return 'u'; }, getId: function () { return 'x'; }, setSharing: function () {} }; }, setSharing: function () {} }; }, getFolderById: function () { return G.DriveApp.createFolder(); }, Access: {}, Permission: {} };
  G.ScriptApp = { getService: function () { return { getUrl: function () { return 'https://script.google.com/mock/exec'; } }; } };
  G.UrlFetchApp = { fetch: function (url) { var m = String(url).match(/\/(content\/[^?]+)/), x = new XMLHttpRequest(); x.open('GET', '../' + (m ? m[1] : url) + '?t=' + Date.now(), false); x.send(); return { getResponseCode: function () { return x.status; }, getContentText: function () { return x.responseText; } }; } };
  G.HtmlService = { XFrameOptionsMode: { ALLOWALL: 1 } };
  G.Logger = { log: function () {} };
  G.Session = { getScriptTimeZone: function () { return 'Asia/Bangkok'; } };
})(typeof window !== 'undefined' ? window : global);
