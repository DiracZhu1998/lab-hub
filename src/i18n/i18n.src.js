/*I18N-BEGIN*/
var I18N = (function () {
  var D = __DICT__;
  var MON = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var RULES = [
__RULES__
  ];
  var CJK = /[㐀-鿿　-〿＀-￯]/;
  var RUN = /[㐀-鿿　-〿＀-￯]+/g;
  var cache = {}, lang = 'zh';
  function mon(m) { return MON[+m] || m; }
  function spaceAround(s, i, len, en) {
    var a = i > 0 ? s.charAt(i - 1) : '', b = s.charAt(i + len);
    if (/[A-Za-z0-9]/.test(a) && /^[A-Za-z(]/.test(en)) en = ' ' + en;
    if (/[A-Za-z0-9]/.test(b) && /[A-Za-z.]$/.test(en) && !/^[a-z]{0,3}$/.test(b)) en += ' ';
    return en;
  }
  var MAXK = 0, PUNCT = { '，': ', ', '。': '. ', '、': ', ', '；': '; ', '：': ': ', '！': '! ', '？': '? ', '（': ' (', '）': ')', '「': '\u201c', '」': '\u201d', '《': '\u201c', '》': '\u201d' };
  Object.keys(D).forEach(function (k) { if (k.length > MAXK) MAXK = k.length; });
  function seg(run) {
    var n = run.length, best = [0], prev = [], i, j;
    for (i = 1; i <= n; i++) {
      best[i] = 1e9;
      for (j = Math.max(0, i - MAXK); j < i; j++) {
        if (best[j] >= 1e9) continue;
        var sub = run.slice(j, i), ok = (D[sub] !== undefined && D[sub] !== '-') || (sub.length === 1 && PUNCT[sub] !== undefined);
        if (ok && best[j] + 1 < best[i]) { best[i] = best[j] + 1; prev[i] = j; }
      }
    }
    if (best[n] >= 1e9) return null;
    var toks = []; for (i = n; i > 0; i = prev[i]) toks.unshift(run.slice(prev[i], i));
    var out = '';
    toks.forEach(function (k) {
      var en = (D[k] !== undefined && D[k] !== '-') ? D[k] : PUNCT[k];
      if (out && /[A-Za-z0-9\u201d)]$/.test(out) && /^[A-Za-z0-9\u201c(]/.test(en)) out += ' ';
      out += en;
    });
    return out;
  }
  function tr(s) {
    s = String(s);
    if (!CJK.test(s)) return s;
    if (cache.hasOwnProperty(s)) return cache[s];
    var t = s, i;
    for (i = 0; i < RULES.length; i++) t = t.replace(RULES[i][0], RULES[i][1]);
    var ok = true;
    t = t.replace(RUN, function (run, off) {
      var en = D[run];
      if (en === undefined || en === '-') {
        var sg = seg(run);
        if (sg === null) { ok = false; return run; }
        return spaceAround(t, off, run.length, sg);
      }
      return spaceAround(t, off, run.length, en);
    });
    if (ok) {
      t = t.replace(/ {2,}/g, ' ').replace(/\s+([,.;:!?)])/g, '$1').replace(/([A-Za-z0-9])\(/g, '$1 (').replace(/([A-Za-z)])([,;:])(?=[A-Za-z0-9])/g, '$1$2 ').replace(/\.(?=[A-Z][a-z])/g, '. ').replace(/\( /g, '(');
      if (/^（/.test(s) && /^\(/.test(t)) t = ' ' + t;
      if (/：$/.test(s) && /:$/.test(t)) t += ' ';
    } else t = s;
    cache[s] = t;
    return t;
  }
  var SKIP = /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/;
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  function fixAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute(ATTRS[i]);
      if (v && CJK.test(v)) { var t = tr(v); if (t !== v) el.setAttribute(ATTRS[i], t); }
    }
    if (el.nodeName === 'INPUT' && /^(button|submit)$/.test(el.type) && CJK.test(el.value)) el.value = tr(el.value);
  }
  function walk(n) {
    if (n.nodeType === 3) {
      var p = n.parentNode;
      if (p && SKIP.test(p.nodeName)) return;
      if (CJK.test(n.nodeValue)) { var t = tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; }
      return;
    }
    if (n.nodeType !== 1) return;
    fixAttrs(n);
    if (SKIP.test(n.nodeName)) return;
    for (var c = n.firstChild; c; c = c.nextSibling) walk(c);
  }
  var mo = null;
  function observe() {
    if (mo || typeof MutationObserver === 'undefined') return;
    mo = new MutationObserver(function (recs) {
      if (lang !== 'en') return;
      recs.forEach(function (r) {
        if (r.type === 'childList') r.addedNodes.forEach(walk);
        else if (r.type === 'characterData') walk(r.target);
        else if (r.type === 'attributes') fixAttrs(r.target);
      });
    });
    mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  function detect() {
    var s = null;
    try { s = localStorage.getItem('labhub.lang'); } catch (e) { }
    if (s === 'en' || s === 'zh') return s;
    var nav = (typeof navigator !== 'undefined' && (navigator.language || '')) || '';
    return /^zh/i.test(nav) ? 'zh' : 'en';
  }
  function set(l, persist) {
    lang = l === 'en' ? 'en' : 'zh';
    if (persist) { try { localStorage.setItem('labhub.lang', lang); } catch (e) { } }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
      if (lang === 'en') { observe(); walk(document.documentElement); document.title = tr(document.title); }
    }
  }
  return { tr: tr, T: function (s) { return lang === 'en' ? tr(s) : s; }, get: function () { return lang; }, set: set, detect: detect, walk: walk, mon: mon, dict: D };
})();
/*I18N-END*/
