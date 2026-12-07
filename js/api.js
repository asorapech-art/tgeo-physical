/* ช่องทางคุยกับ Apps Script • โหมดทดลองใช้ Code.gs ตัวเดียวกันรันในเบราว์เซอร์ */
(function () {
  var C = window.TGEO_CONFIG || {}, demo = !C.api || /[?&]demo\b/.test(location.search);
  window.TGEO_DEMO = demo; window.TGEO_VERSION = C.version || '1';
  if (!demo) {
    window.TGEO_API = function (action, payload) {
      return fetch(C.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, payload: payload }) })
        .then(function (r) { return r.json(); });
    };
    return;
  }
  var fr = document.createElement('iframe'); fr.src = 'demo/backend.html'; fr.style.display = 'none'; fr.title = 'demo backend';
  document.documentElement.appendChild(fr);
  window.TGEO_API = function (action, payload) {
    return new Promise(function (res, rej) {
      var go = function () { var w = fr.contentWindow; if (!w || !w.__ready) return setTimeout(go, 50);
        try { w.__load && w.__load(); res(w.handle(action, JSON.parse(JSON.stringify(payload)))); w.__save && w.__save(); } catch (e) { rej(e); } };
      setTimeout(go, 20);
    });
  };
})();
