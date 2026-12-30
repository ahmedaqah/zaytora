/* ZAYTORA invitation builder (admin). Edits one config object, previews it live in an iframe of the
   real renderer (postMessage), and exports <slug>/ as a ZIP to be placed under public/invites/. */
(function () {
  'use strict';
  var TPL = '/invites/_template/';
  var SITE = 'https://www.zaytorainvites.com';
  var DRAFT = 'zaytora-invite-draft-v1';
  var $ = function (id) { return document.getElementById(id); };
  var state = { slug: '', cfg: null, sample: null, editing: '' };
  var host = false, pending = {}, reqId = 0;
  var files = {}, urls = {}; // zip path -> Blob / blob: URL
  var drawStickers = null;

  var SCHED_ICON_OPTS = [['heart', 'قلب'], ['welcome', 'استقبال'], ['dinner', 'عشاء'], ['ceremony', 'خاتمان / عقد'], ['crown', 'تاج / زفة'], ['music', 'موسيقى'], ['cake', 'كيك'], ['camera', 'تصوير'], ['car', 'سيارة / وصول'], ['gift', 'هدية'], ['star', 'نجمة']];
  var ICONS = [['info', 'معلومة'], ['camera-off', 'ممنوع التصوير'], ['home', 'الأقسام / المكان'], ['car', 'مواقف / وصول'], ['gift', 'هدايا'], ['dress', 'الزي'], ['heart', 'قلب']];

  /* ---------- utils ---------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function get(o, path) { return path.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
  function set(o, path, v) { var ks = path.split('.'), l = ks.pop(); var t = ks.reduce(function (a, k) { if (!a[k] || typeof a[k] !== 'object') a[k] = {}; return a[k]; }, o); t[l] = v; }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'class') e.className = attrs[k]; else e.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function status(msg, bad) { var s = $('status'); s.textContent = msg || ''; s.className = bad ? 'err' : ''; }
  function ext(name) { var m = /\.([a-z0-9]+)$/i.exec(name || ''); return m ? m[1].toLowerCase() : ''; }

  /* ---------- preview ---------- */
  var ifr = $('preview'), ready = false, pt = 0;
  /* every string of the config goes through fn (uploaded-file names, paper slices, decoration pictures, card frame ...) */
  function eachString(o, fn) {
    if (Array.isArray(o)) o.forEach(function (v, i) { if (typeof v === 'string') o[i] = fn(v); else eachString(v, fn); });
    else if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { var v = o[k]; if (typeof v === 'string') o[k] = fn(v); else eachString(v, fn); });
  }
  /* Files saved earlier live on the storage domain, which sends no CORS headers: a browser then refuses to use them
     as fonts or to draw them on a canvas. The site relays them from its own origin (src/app/invite-media). */
  function viaSite(u) {
    if (typeof u !== 'string' || !/^https:\/\//i.test(u)) return u;
    try { if (new URL(u).origin === location.origin) return u; } catch (e) { return u; }
    return '/invite-media?u=' + encodeURIComponent(u);
  }
  function previewCfg() {
    var c = clone(state.cfg);
    eachString(c, function (v) { return urls[v] || v; });
    /* fonts only work through the relay */
    if (c.media && c.media.customFont) c.media.customFont = viaSite(c.media.customFont);
    if (c.royal && Array.isArray(c.royal.customFonts)) c.royal.customFonts.forEach(function (f) { if (f && f.src) f.src = viaSite(f.src); });
    return c;
  }
  function pushPreview(replay) {
    if (!ready) return;
    ifr.contentWindow.postMessage({ type: 'zaytora-invite-config', config: previewCfg(), skipCover: $('skip-cover').checked, replay: replay === true }, location.origin);
  }
  function schedule() { clearTimeout(pt); pt = setTimeout(pushPreview, 250); saveDraft(); }
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === 'zaytora-sticker-move') { /* a sticker was dragged inside the preview */
      var st = state.cfg && (state.cfg.stickers || [])[e.data.index];
      if (st) { st.x = e.data.x; st.y = e.data.y; if (e.data.sec !== undefined) st.sec = e.data.sec; st.rel = !!e.data.rel; saveDraft(); if (drawStickers) drawStickers(); }
      return;
    }
    if (e.data.type !== 'zaytora-invite-ready') return;
    ready = true; pushPreview();
  });
  $('skip-cover').addEventListener('change', function () { pushPreview(); });
  $('btn-reload').addEventListener('click', function () { $('skip-cover').checked = false; pushPreview(); });

  /* ---------- draft ---------- */
  function saveDraft() { try { localStorage.setItem(DRAFT, JSON.stringify({ slug: state.slug, cfg: state.cfg })); } catch (e) { /* ignore */ } }
  function sanitize(cfg) {
    // uploaded files do not survive a reload: drop media that pointed at them
    var m = cfg.media || {};
    ['cover', 'coverPoster', 'bg', 'bgWebm', 'bgPoster', 'music', 'customFont'].forEach(function (k) { if (typeof m[k] === 'string' && /^media\//.test(m[k]) && !files[m[k]]) m[k] = ''; });
    if (cfg.royal) cfg.royal.customFonts = (Array.isArray(cfg.royal.customFonts) ? cfg.royal.customFonts : []).filter(function (f) { return f && f.id && f.src && !(/^media\//.test(f.src) && !files[f.src]); });
    cfg.stickers = (Array.isArray(cfg.stickers) ? cfg.stickers : []).filter(function (s) { return s && s.src && !(/^media\//.test(s.src) && !files[s.src]); });
    if (cfg.ivory) cfg.ivory.stk = (Array.isArray(cfg.ivory.stk) ? cfg.ivory.stk : []).filter(function (s) { return s && s.src && !(/^media\//.test(s.src) && !files[s.src]); });
    eachString(cfg, function (v) { return /^media\//.test(v) && !files[v] ? '' : v; });
    return cfg;
  }
  function deepMerge(a, b) {
    if (Array.isArray(a) || typeof a !== 'object' || a === null) return b === undefined ? a : b;
    var o = {}; Object.keys(a).forEach(function (k) { o[k] = deepMerge(a[k], b ? b[k] : undefined); });
    if (b && typeof b === 'object') Object.keys(b).forEach(function (k) { if (!(k in o)) o[k] = b[k]; });
    return o;
  }

  /* ---------- form controls ---------- */
  function wrap(label, input, hint) {
    return el('label', { class: 'f' }, [el('span', { text: label }), input, hint ? el('span', { class: 'hint', text: hint }) : null]);
  }
  function bind(input, path, kind) {
    var v = get(state.cfg, path);
    if (kind === 'check') input.checked = !!v; else input.value = v == null ? '' : v;
    input.addEventListener('input', function () {
      var nv = kind === 'check' ? input.checked : kind === 'num' ? (parseFloat(input.value) || 0) : input.value;
      set(state.cfg, path, nv); schedule();
    });
    return input;
  }
  function text(label, path, hint, attrs) { return wrap(label, bind(el('input', Object.assign({ type: 'text' }, attrs || {})), path), hint); }
  function area(label, path, hint, rows) { return wrap(label, bind(el('textarea', { rows: rows || 3 }), path), hint); }
  function color(label, path) { return wrap(label, bind(el('input', { type: 'color' }), path)); }
  function check(label, path) { return el('label', { class: 'chk' }, [bind(el('input', { type: 'checkbox' }), path, 'check'), el('span', { text: label })]); }
  function num(label, path, min, max, step) { return wrap(label, bind(el('input', { type: 'number', min: min, max: max, step: step || 1 }), path, 'num')); }
  /* font-size control: "−" / slider / "+" and the current size in percent (100% = the designed size) */
  function scale(label, path, min, max, step) {
    var cur = parseFloat(get(state.cfg, path)); if (!isFinite(cur)) cur = 1;
    var out = el('output', { class: 'pct' }), rng = el('input', { type: 'range', min: min, max: max, step: step });
    var minus = el('button', { type: 'button', class: 'sm', text: '−', 'aria-label': 'تصغير' }), plus = el('button', { type: 'button', class: 'sm', text: '+', 'aria-label': 'تكبير' });
    function apply(v, push) {
      v = Math.round(Math.max(min, Math.min(max, v)) * 100) / 100;
      rng.value = v; out.textContent = Math.round(v * 100) + '%';
      if (push) { set(state.cfg, path, v); schedule(); }
    }
    apply(cur, false);
    rng.addEventListener('input', function () { apply(parseFloat(rng.value), true); });
    minus.addEventListener('click', function () { apply(parseFloat(rng.value) - step, true); });
    plus.addEventListener('click', function () { apply(parseFloat(rng.value) + step, true); });
    return el('div', { class: 'f' }, [el('span', { text: label }), el('div', { class: 'scalebox' }, [minus, rng, plus, out])]);
  }
  function section(title, kids, open) {
    var d = el('details', open ? { open: '' } : {}, [el('summary', { text: title }), el('div', { class: 'sec' }, kids)]);
    return d;
  }

  /* repeater of objects */
  function repeater(path, mk, blank, addLabel) {
    var box = el('div', { class: 'sec', style: 'padding:0' });
    function draw() {
      box.innerHTML = '';
      var arr = get(state.cfg, path);
      arr.forEach(function (it, i) {
        var h = el('div', { class: 'h' }, [el('b', { text: '#' + (i + 1) })]);
        var ctl = el('div', { class: 'row' });
        [['↑', -1], ['↓', 1]].forEach(function (d) {
          var b = el('button', { type: 'button', class: 'sm', text: d[0] });
          b.addEventListener('click', function () { var j = i + d[1]; if (j < 0 || j >= arr.length) return; arr.splice(j, 0, arr.splice(i, 1)[0]); draw(); schedule(); });
          ctl.appendChild(b);
        });
        var del = el('button', { type: 'button', class: 'sm del', text: 'حذف' });
        del.addEventListener('click', function () { arr.splice(i, 1); draw(); schedule(); });
        ctl.appendChild(del); h.appendChild(ctl);
        box.appendChild(el('div', { class: 'item' }, [h].concat(mk(it, function () { schedule(); }))));
      });
      var add = el('button', { type: 'button', text: addLabel });
      add.addEventListener('click', function () { arr.push(clone(blank)); draw(); schedule(); });
      box.appendChild(add);
    }
    draw();
    return box;
  }
  function itemText(it, key, label, cb, multi) {
    var i = multi ? el('textarea', { rows: 2 }) : el('input', { type: 'text' });
    i.value = it[key] || '';
    i.addEventListener('input', function () { it[key] = i.value; cb(); });
    return wrap(label, i);
  }

  /* media control */
  function media(label, key, accept, hint, onFile) {
    var nm = el('div', { class: 'nm' });
    function show() {
      var v = state.cfg.media[key];
      nm.textContent = !v ? 'لا يوجد' : /^\/invites\/_template\//.test(v) ? 'ملف النموذج التجريبي' : v;
    }
    var inp = el('input', { type: 'file', accept: accept });
    inp.addEventListener('change', function () {
      var f = inp.files[0]; if (!f) return;
      if (f.size > 25 * 1024 * 1024) status('الملف كبير (' + Math.round(f.size / 1048576) + ' MB). يفضّل أقل من 10 MB لسرعة التحميل على الجوال.', true);
      onFile(f, show); inp.value = '';
    });
    var rm = el('button', { type: 'button', class: 'sm del', text: 'إزالة' });
    rm.addEventListener('click', function () { clearMedia(key); show(); schedule(); });
    show();
    return el('div', { class: 'media' }, [el('b', { text: label }), hint ? el('p', { class: 'hint', text: hint }) : null, nm, inp, rm]);
  }
  function putFile(key, name, blob) {
    var old = state.cfg.media[key];
    if (old && files[old]) { URL.revokeObjectURL(urls[old]); delete files[old]; delete urls[old]; }
    files[name] = blob; urls[name] = URL.createObjectURL(blob); state.cfg.media[key] = name;
  }
  function clearMedia(key) {
    var old = state.cfg.media[key];
    if (old && files[old]) { URL.revokeObjectURL(urls[old]); delete files[old]; delete urls[old]; }
    state.cfg.media[key] = '';
  }
  function framePoster(blob, cb) {
    var v = document.createElement('video'), u = URL.createObjectURL(blob), done = false;
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u;
    function fin(b) { if (done) return; done = true; URL.revokeObjectURL(u); cb(b); }
    v.addEventListener('loadeddata', function () { try { v.currentTime = Math.min(0.3, (v.duration || 1) / 2); } catch (e) { fin(null); } });
    v.addEventListener('seeked', function () {
      var w = Math.min(720, v.videoWidth || 720), h = Math.round(w * (v.videoHeight || 1280) / (v.videoWidth || 720));
      var c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(v, 0, 0, w, h);
      c.toBlob(fin, 'image/jpeg', 0.82);
    });
    v.addEventListener('error', function () { fin(null); });
    setTimeout(function () { fin(null); }, 8000);
  }


  /* ---------- royal layout panels ---------- */
  var FONT_OPTS = [['katibeh', 'كتيبة (الأقرب لخط الثلث)'], ['aref', 'عارف رقعة'], ['amiri', 'أميري (نسخ)'], ['lateef', 'لطيف'], ['scheherazade', 'شهرزاد'], ['mirza', 'ميرزا'], ['reem', 'ريم كوفي'], ['cinzel', 'Cinzel (لاتيني)']];
  var fontSels = [];
  function fontOptions() {
    var mine = ((state.cfg.royal && state.cfg.royal.customFonts) || []).map(function (f) { return ['cf:' + f.id, (f.name || 'خط مرفوع') + ' (مرفوع)']; });
    return FONT_OPTS.concat(mine);
  }
  /* the closing card's Latin names: "" = the design's own script font; otherwise a Latin font or one you uploaded */
  var CARD_FONT = 'closing.card.font';
  function fillFontSel(s, path) {
    var card = path === CARD_FONT, free = /^closing\.card\.texts\.\d+\.font$/.test(path), cur = get(state.cfg, path) || (card || free ? '' : /\.witTitle$/.test(path) ? (get(state.cfg, 'royal.fonts.titles') || 'katibeh') : /\.witNames$/.test(path) ? (get(state.cfg, 'royal.fonts.names') || 'katibeh') : 'katibeh');
    var opts = free ? [['', 'الخط الافتراضي للبطاقة']].concat(fontOptions()) : card ? [['', 'الافتراضي (خط الكتابة اللاتيني الأصلي)'], ['cinzel', 'Cinzel (كلاسيكي)'], ['cormorant', 'Cormorant (أنيق)']].concat(fontOptions().filter(function (o) { return /^cf:/.test(o[0]); })) : fontOptions();
    s.innerHTML = ''; opts.forEach(function (o) { s.appendChild(el('option', { value: o[0], text: o[1] })); });
    if (!opts.some(function (o) { return o[0] === cur; }) && cur !== 'custom') { cur = card || free ? '' : 'katibeh'; set(state.cfg, path, cur); }
    if (cur === 'custom') s.appendChild(el('option', { value: 'custom', text: 'الخط المرفوع القديم' }));
    s.value = cur;
  }
  function fontSel(label, path) {
    var s = el('select', {}); fillFontSel(s, path); fontSels.push([s, path]);
    s.addEventListener('input', function () { set(state.cfg, path, s.value); schedule(); });
    return wrap(label, s);
  }
  function refreshFontSelects() { fontSels.forEach(function (p) { fillFontSel(p[0], p[1]); }); }
  /* fonts you upload are kept in this browser (IndexedDB), so they can be reused in any new invitation */
  function libDb() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) { rej(new Error('no idb')); return; }
      var r = indexedDB.open('zaytora-fonts', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('fonts', { keyPath: 'id' }); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
  }
  function libOp(mode, fn) {
    return libDb().then(function (db) { return new Promise(function (res, rej) { var tx = db.transaction('fonts', mode), q = fn(tx.objectStore('fonts')); tx.oncomplete = function () { res(q && q.result); }; tx.onerror = function () { rej(tx.error); }; }); });
  }
  function addFontToInvite(blob, name, e) {
    var id = 'f' + Date.now().toString(36) + Math.floor(Math.random() * 1000), src = 'media/font-' + id + '.' + e, b = new Blob([blob], { type: FONT_MIME[e] });
    files[src] = b; urls[src] = URL.createObjectURL(b);
    state.cfg.royal.customFonts.push({ id: id, name: name, src: src });
  }
  function fontPanel() {
    var box = el('div', { class: 'sec', style: 'padding:0' }), lib = [];
    function draw() {
      box.innerHTML = '';
      var list = state.cfg.royal.customFonts;
      box.appendChild(el('b', { text: 'الخطوط المضافة لهذه الدعوة' }));
      if (!list.length) box.appendChild(el('p', { class: 'hint', text: 'لا توجد خطوط مرفوعة بعد.' }));
      list.forEach(function (f, i) {
        var nm = el('input', { type: 'text' }); nm.value = f.name || '';
        nm.addEventListener('input', function () { f.name = nm.value; refreshFontSelects(); schedule(); });
        var del = el('button', { type: 'button', class: 'sm del', text: 'إزالة' });
        del.addEventListener('click', function () {
          if (files[f.src]) { URL.revokeObjectURL(urls[f.src]); delete files[f.src]; delete urls[f.src]; }
          list.splice(i, 1); refreshFontSelects(); draw(); schedule();
        });
        box.appendChild(el('div', { class: 'item' }, [el('div', { class: 'h' }, [wrap('اسم الخط', nm), el('div', { class: 'row' }, [del])])]));
      });
      var inp = el('input', { type: 'file', accept: '.ttf,.otf,.woff2,.woff' });
      inp.addEventListener('change', function () {
        var f = inp.files[0]; if (!f) return; inp.value = '';
        var e = ext(f.name); if (!FONT_MIME[e]) { status('نوع الخط غير مدعوم. استخدم TTF أو OTF أو WOFF2.', true); return; }
        if (f.size > 8 * 1024 * 1024) { status('ملف الخط كبير (أكثر من 8 MB).', true); return; }
        var name = f.name.replace(/\.[^.]+$/, '');
        addFontToInvite(f, name, e);
        libOp('readwrite', function (st) { return st.put({ id: 'l' + Date.now().toString(36) + Math.floor(Math.random() * 1000), name: name, ext: e, blob: new Blob([f], { type: FONT_MIME[e] }) }); })
          .then(loadLib).catch(function () { status('أُضيف الخط للدعوة، لكن تعذّر حفظه في مكتبة المتصفح.', true); });
        refreshFontSelects(); draw(); schedule();
      });
      box.appendChild(el('div', { class: 'media' }, [el('b', { text: 'إضافة خط جديد' }),
        el('p', { class: 'hint', text: 'ارفع TTF أو OTF أو WOFF2 (مثل خط الثلث) بترخيص يسمح باستخدامه. يمكنك رفع أكثر من خط، ويُحفظ كل خط في «مكتبتي» لتستخدمه في أي دعوة لاحقة من هذا المتصفح. ثم اخترْه من قوائم الخطوط أعلاه.' }), inp]));
      if (lib.length) {
        box.appendChild(el('b', { text: 'مكتبتي (محفوظة في هذا المتصفح)' }));
        lib.forEach(function (r) {
          var use = el('button', { type: 'button', class: 'sm', text: 'إضافة لهذه الدعوة' });
          use.addEventListener('click', function () {
            if (list.some(function (f) { return f.name === r.name; }) && !confirm('هذا الخط مضاف بالفعل. إضافته مرة أخرى؟')) return;
            addFontToInvite(r.blob, r.name, r.ext); refreshFontSelects(); draw(); schedule();
          });
          var rm = el('button', { type: 'button', class: 'sm del', text: 'حذف من المكتبة' });
          rm.addEventListener('click', function () { libOp('readwrite', function (st) { return st.delete(r.id); }).then(loadLib); });
          box.appendChild(el('div', { class: 'item' }, [el('div', { class: 'h' }, [el('b', { text: r.name }), el('div', { class: 'row' }, [use, rm])])]));
        });
      }
    }
    function loadLib() { return libOp('readonly', function (st) { return st.getAll(); }).then(function (all) { lib = all || []; draw(); }).catch(function () { draw(); }); }
    draw(); loadLib();
    return box;
  }
  var FONT_MIME = { ttf: 'font/ttf', otf: 'font/otf', woff2: 'font/woff2', woff: 'font/woff' };
  function sel(label, path, opts) {
    var s = el('select', {}, opts.map(function (o) { return el('option', { value: o[0], text: o[1] }); }));
    s.value = get(state.cfg, path) || opts[0][0];
    s.addEventListener('input', function () { set(state.cfg, path, s.value); schedule(); });
    return wrap(label, s);
  }
  function slider(label, obj, key, min, max, step, unit, cb) {
    var out = el('output', { class: 'pct' }), r = el('input', { type: 'range', min: min, max: max, step: step });
    function show() { out.textContent = r.value + unit; }
    r.value = obj[key]; show();
    r.addEventListener('input', function () { obj[key] = parseFloat(r.value); show(); cb(); });
    return el('div', { class: 'f' }, [el('span', { text: label }), el('div', { class: 'scalebox' }, [r, out])]);
  }
  function stickerPanel() {
    var box = el('div', { class: 'sec', style: 'padding:0' });
    function draw() {
      box.innerHTML = '';
      var list = state.cfg.stickers;
      list.forEach(function (s, i) {
        var thumb = s.kind === 'video' ? el('b', { text: 'فيديو' }) : el('img', { src: urls[s.src] || s.src, alt: '', style: 'height:42px;max-width:90px;object-fit:contain;background:#ddd' });
        var h = el('div', { class: 'h' }, [el('span', { class: 'row' }, [thumb, el('b', { text: ' ملصق ' + (i + 1) })])]);
        var ctl = el('div', { class: 'row' });
        var del = el('button', { type: 'button', class: 'sm del', text: 'حذف' });
        del.addEventListener('click', function () {
          if (files[s.src]) { URL.revokeObjectURL(urls[s.src]); delete files[s.src]; delete urls[s.src]; }
          list.splice(i, 1); draw(); schedule();
        });
        ctl.appendChild(del); h.appendChild(ctl);
        var anchor = el('select', {}, [el('option', { value: 'scene', text: 'على الواجهة الافتتاحية' }), el('option', { value: 'page', text: 'على الورقة (بقية الدعوة)' })]); anchor.value = s.anchor || 'scene';
        anchor.addEventListener('input', function () {
          s.anchor = anchor.value;
          if (s.u === 2) { s.y = anchor.value === 'scene' ? -80 : 20; s.sec = ''; draw(); } /* the vertical reference changes (scene centre / paper top) */
          schedule();
        });
        var isScene = (s.anchor || 'scene') === 'scene', fixedPos = s.u === 2;
        var layer = el('select', {}, [el('option', { value: 'front', text: 'أمام النصوص' }), el('option', { value: 'back', text: 'خلف النصوص' })]); layer.value = s.layer || 'front';
        layer.addEventListener('input', function () { s.layer = layer.value; schedule(); });
        var fl = el('input', { type: 'checkbox' }); fl.checked = !!s.float; fl.addEventListener('input', function () { s.float = fl.checked; schedule(); });
        var cb = function () { schedule(); };
        var secSel = null, IVY = state.cfg.layout.mode === 'ivory' && s.u === 2, cardSel = null;
        if (IVY) {
          /* ivory: one clear choice of the card the sticker sits on (dragging it over another card in the preview updates this list too) */
          var cards = [['hero', 'الغلاف الأول'], ['', 'أعلى الدعوة (بدون ربط)'], ['countdown', 'العدّ التنازلي'], ['details', 'تفاصيل يوم الفرح'], ['schedule', 'برنامج الحفل'], ['location', 'مكان الحفل'], ['notes', 'التنبيه'], ['rsvp', 'تأكيد الحضور'], ['closing', 'الختام']]
            .concat((state.cfg.ivory.pages || []).filter(function (p) { return p && p.id; }).map(function (p, k) { return [p.id, 'صفحة إضافية ' + (k + 1) + (p.title ? ' — ' + p.title : '')]; }));
          cardSel = el('select', {}, cards.map(function (o) { return el('option', { value: o[0], text: o[1] }); }));
          cardSel.value = isScene ? 'hero' : (s.sec || '');
          var curName = (cards.filter(function (o) { return o[0] === cardSel.value; })[0] || ['', 'أعلى الدعوة'])[1];
          h.firstChild.appendChild(el('span', { class: 'hint', text: ' — على: ' + curName }));
          cardSel.addEventListener('input', function () {
            var v = cardSel.value;
            if (v === 'hero') { s.anchor = 'scene'; s.sec = ''; s.rel = false; s.y = -80; }
            else { s.anchor = 'page'; s.sec = v; s.rel = !!v; s.y = v ? 10 : 20; }
            draw(); schedule();
          });
        }
        if (!IVY && s.u === 2 && !isScene && (state.cfg.layout.mode === 'swans' || state.cfg.layout.mode === 'ivory')) {
          secSel = el('select', {}, (state.cfg.layout.mode === 'ivory' ? [['', 'أعلى الدعوة'], ['countdown', 'العد التنازلي'], ['details', 'تفاصيل يوم الفرح'], ['schedule', 'برنامج الحفل'], ['location', 'الموقع'], ['notes', 'التنبيه'], ['closing', 'الختام'], ['rsvp', 'تأكيد الحضور']].concat((state.cfg.ivory.pages || []).filter(function (p) { return p && p.id; }).map(function (p, k) { return [p.id, 'صفحة إضافية ' + (k + 1) + (p.title ? ' — ' + p.title : '')]; })) : [['', 'أعلى الدعوة'], ['countdown', 'العد التنازلي'], ['schedule', 'برنامج الحفل'], ['location', 'الموقع'], ['notes', 'التعليمات'], ['closing', 'بطاقة الختام'], ['rsvp', 'تأكيد الحضور']]).map(function (o) { return el('option', { value: o[0], text: o[1] }); }));
          secSel.value = s.sec || '';
          secSel.addEventListener('input', function () { s.sec = secSel.value; if (state.cfg.layout.mode === 'ivory') { s.rel = !!s.sec; s.y = s.sec ? 10 : 20; draw(); } schedule(); });
        }
        box.appendChild(el('div', { class: 'item' }, [h, cardSel ? wrap('البطاقة التي عليها الملصق', cardSel) : wrap('مكان الملصق', anchor), secSel ? wrap('مرتبط بقسم (يتبعه على كل الشاشات)', secSel) : null, wrap('الطبقة', layer),
          slider('أفقياً (يمين ↔ يسار الصفحة)', s, 'x', 0, 100, 0.5, '%', cb), fixedPos && s.rel && !isScene ? slider('عمودياً (٪ من ارتفاع القسم المرتبط)', s, 'y', -20, 120, 0.5, '%', cb) : fixedPos ? slider(isScene ? 'عمودياً (أعلى ↔ أسفل عن منتصف الواجهة)' : 'عمودياً (البعد عن أعلى القسم المرتبط، أو الدعوة)', s, 'y', isScene ? -150 : 0, isScene ? 150 : 1200, 1, '', cb) : slider('عمودياً (أعلى ↔ أسفل)', s, 'y', 0, 100, 0.5, '%', cb),
          slider('الحجم', s, 'w', 5, 150, 1, '', cb), slider('التدوير', s, 'rot', -180, 180, 1, '°', cb), slider('الشفافية', s, 'op', 0.1, 1, 0.05, '', cb),
          el('label', { class: 'chk' }, [fl, el('span', { text: 'حركة طفو هادئة' })])]));
      });
      var inp = el('input', { type: 'file', accept: 'image/png,image/webp,image/gif,image/jpeg,video/mp4,video/webm' });
      inp.addEventListener('change', function () {
        var f = inp.files[0]; if (!f) return; inp.value = '';
        if (f.size > 20 * 1024 * 1024) { status('الملف كبير جداً (' + Math.round(f.size / 1048576) + ' MB). استخدم أقل من 20 MB.', true); return; }
        var name = 'media/sticker-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4) + '.' + (ext(f.name) || 'png');
        files[name] = f; urls[name] = URL.createObjectURL(f);
        var base = { src: name, kind: /^video\//.test(f.type) ? 'video' : 'image', anchor: 'scene', u: 2, x: 50, y: -80, w: 30, rot: 0, op: 1, layer: 'front', float: false };
        /* ivory: a new sticker starts on the first card but is free to be dragged over any card; the card it sits on is then shown in its title */
        if (state.cfg.layout.mode === 'ivory') Object.assign(base, { anchor: 'page', sec: 'hero', y: 60, rel: false });
        list.push(base);
        draw(); schedule();
      });
      box.appendChild(el('div', { class: 'media' }, [el('b', { text: 'إضافة ملصق / صورة مفرغة / GIF / فيديو' }),
        el('p', { class: 'hint', text: 'PNG أو WebP بخلفية شفافة، أو GIF، أو فيديو MP4/WebM قصير. بعد الإضافة اسحب الملصق بالماوس أو الإصبع داخل المعاينة لتحريكه، أو استخدم المنزلقات.' }), inp]));
    }
    drawStickers = draw; draw();
    return box;
  }
  /* a picture slot of the design (decoration, card frame ...): upload to replace, remove to return to the built-in picture */
  function dropAsset(name) { if (name && files[name]) { URL.revokeObjectURL(urls[name]); delete files[name]; delete urls[name]; } }
  function assetField(label, path, hint, accept) {
    var nm = el('div', { class: 'nm' });
    function show() { var v = get(state.cfg, path); nm.textContent = v ? (files[v] ? 'صورة مرفوعة' : v) : 'الصورة الأصلية للقالب'; }
    var inp = el('input', { type: 'file', accept: accept || 'image/png,image/webp,image/jpeg,image/gif' });
    inp.addEventListener('change', function () {
      var f = inp.files[0]; if (!f) return; inp.value = '';
      if (f.size > 12 * 1024 * 1024) { status('الصورة كبيرة (' + Math.round(f.size / 1048576) + ' MB). استخدم أقل من 12 MB.', true); return; }
      dropAsset(get(state.cfg, path));
      var name = 'media/' + path.replace(/\./g, '-').toLowerCase() + '-' + Date.now().toString(36) + '.' + (ext(f.name) || 'png');
      files[name] = f; urls[name] = URL.createObjectURL(f); set(state.cfg, path, name); show(); schedule();
    });
    var rm = el('button', { type: 'button', class: 'sm del', text: 'استعادة الأصلية' });
    rm.addEventListener('click', function () { dropAsset(get(state.cfg, path)); set(state.cfg, path, ''); show(); schedule(); });
    show();
    return el('div', { class: 'media' }, [el('b', { text: label }), hint ? el('p', { class: 'hint', text: hint }) : null, nm, inp, rm]);
  }
  /* uploaded paper: one picture is cut into top / middle / bottom pieces; the middle piece repeats when a section is long */
  function slicePaper(img, topPct, botPct, P, main) {
    var sc = Math.min(1, 1024 / img.naturalWidth), W = Math.round(img.naturalWidth * sc), H = Math.round(img.naturalHeight * sc);
    var th = Math.max(4, Math.round(H * topPct / 100)), bh = Math.max(4, Math.round(H * botPct / 100)), mh = H - th - bh;
    if (mh < 8) { status('القطعتان العلوية والسفلية كبيرتان جداً. صغّر إحداهما.', true); return Promise.resolve(); }
    var parts = [['top', 0, th], ['mid', th, mh], ['bot', th + mh, bh]], id = Date.now().toString(36) + Math.floor(Math.random() * 1000);
    return Promise.all(parts.map(function (pt) {
      var cv = document.createElement('canvas'); cv.width = W; cv.height = pt[2];
      cv.getContext('2d').drawImage(img, 0, pt[1] / sc, img.naturalWidth, pt[2] / sc, 0, 0, W, pt[2]);
      return new Promise(function (res) { cv.toBlob(function (b) { res(b); }, 'image/webp', 0.9); });
    })).then(function (bl) {
      ['top', 'mid', 'bot'].forEach(function (k) { dropAsset(P[k]); });
      parts.forEach(function (pt, i) {
        var nm = 'media/paper-' + pt[0] + '-' + id + '.webp'; files[nm] = bl[i]; urls[nm] = URL.createObjectURL(bl[i]); P[pt[0]] = nm;
      });
      P.t = Math.round(th / W * 10000) / 100; P.mt = Math.round(mh / W * 10000) / 100; P.b = Math.round(bh / W * 10000) / 100;
      if (main) {
        state.cfg.royal.paperStyle = 'custom';
        var po = document.querySelector('#royal-panels select option[value="custom"]'); if (po) po.parentElement.value = 'custom'; /* keep the paper list in step */
      }
      schedule();
    });
  }
  /* one uploaded paper (the main one, or an extra one from royal.paperSets): cut into top / middle / bottom pieces */
  function paperUploader(P, label, main, onChange) {
    var cut = { top: 33, bot: 31 }, timer = 0, paperImg = null;
    var info = el('p', { class: 'hint', text: P.top ? 'تم رفع ورقة خاصة. يمكنك تعديل مكان القص أدناه.' : 'لم تُرفع ورقة بعد.' });
    var inp = el('input', { type: 'file', accept: 'image/png,image/webp,image/jpeg' });
    function redo() { clearTimeout(timer); timer = setTimeout(function () { if (paperImg) slicePaper(paperImg, cut.top, cut.bot, P, main); }, 250); }
    inp.addEventListener('change', function () {
      var f = inp.files[0]; if (!f) return; inp.value = '';
      var u = URL.createObjectURL(f), im = new Image();
      im.onload = function () { paperImg = im; info.textContent = 'تم رفع الورقة (' + im.naturalWidth + '×' + im.naturalHeight + ').'; slicePaper(im, cut.top, cut.bot, P, main).then(function () { URL.revokeObjectURL(u); if (onChange) onChange(); }); };
      im.onerror = function () { status('تعذّر قراءة صورة الورقة.', true); URL.revokeObjectURL(u); };
      im.src = u;
    });
    var rm = el('button', { type: 'button', class: 'sm del', text: 'إزالة الورقة المرفوعة' });
    rm.addEventListener('click', function () {
      ['top', 'mid', 'bot'].forEach(function (k) { dropAsset(P[k]); P[k] = ''; }); paperImg = null;
      if (main && state.cfg.royal.paperStyle === 'custom') state.cfg.royal.paperStyle = 'blank';
      info.textContent = 'لم تُرفع ورقة بعد.'; buildForm(); schedule();
    });
    var cb = function () { redo(); };
    return el('div', { class: 'media' }, [el('b', { text: label || 'رفع ورق جديد' }),
      el('p', { class: 'hint', text: 'ارفع صورة ورقة طولية (يفضّل PNG أو WebP، بحواف شفافة إن كانت ممزقة). تُقصّ إلى ثلاث قطع: الأعلى والأوسط والأسفل، ويتكرر الأوسط تلقائياً عندما يطول القسم. النصوص تُكتب داخل الأوسط.' }),
      info, inp,
      slider('ارتفاع الجزء العلوي من الصورة (%)', cut, 'top', 5, 70, 1, '%', cb), slider('ارتفاع الجزء السفلي من الصورة (%)', cut, 'bot', 5, 70, 1, '%', cb),
      slider('هامش النص الجانبي داخل الورقة', P, 'padX', 4, 40, 0.5, '', function () { schedule(); }), slider('هامش النص العلوي والسفلي', P, 'padY', 4, 50, 0.5, '', function () { schedule(); }),
      rm]);
  }
  /* any number of extra papers; each section can then pick the paper it sits on */
  function paperSetsPanel() {
    var R = state.cfg.royal; if (!Array.isArray(R.paperSets)) R.paperSets = [];
    var box = el('div', { class: 'sec', style: 'padding:0' });
    R.paperSets.forEach(function (P, i) {
      var h = el('div', { class: 'h' }, [el('b', { text: 'ورقة إضافية ' + (i + 1) })]);
      var del = el('button', { type: 'button', class: 'sm del', text: 'حذف الورقة' });
      del.addEventListener('click', function () {
        ['top', 'mid', 'bot'].forEach(function (k) { dropAsset(P[k]); });
        R.paperSets.splice(i, 1);
        /* sections that used this paper (or a later one) fall back to the general choice / shift down */
        Object.keys(R.papers || {}).forEach(function (k) { var m = /^p(\d+)$/.exec(R.papers[k] || ''); if (m) { var n = +m[1]; if (n === i + 1) R.papers[k] = ''; else if (n > i + 1) R.papers[k] = 'p' + (n - 1); } });
        buildForm(); schedule();
      });
      h.appendChild(el('div', { class: 'row' }, [del]));
      box.appendChild(el('div', { class: 'item' }, [h, paperUploader(P, 'ورقة إضافية ' + (i + 1), false, function () { buildForm(); })]));
    });
    var add = el('button', { type: 'button', text: '+ إضافة ورقة أخرى' });
    add.addEventListener('click', function () { R.paperSets.push({ top: '', mid: '', bot: '', t: 48.8, b: 46.5, mt: 54.7, padX: 18, padY: 17 }); buildForm(); schedule(); });
    box.appendChild(add);
    box.appendChild(el('p', { class: 'hint', text: 'ارفع أكثر من ورقة ثم اختر من القوائم أعلاه ورقة مختلفة لكل قسم. الورقة تظهر في القوائم بعد رفع صورتها.' }));
    return box;
  }
  /* order of the sections that follow the first card (layout.order): move each one up or down */
  function sectionOrderPanel() {
    var L = state.cfg.layout, NAMES = { countdown: 'العدّ التنازلي', schedule: 'برنامج الحفل', location: 'الموقع', notes: 'التعليمات', book: 'حجز نسخة من الكتاب', rsvp: 'تأكيد الحضور', closing: 'بطاقة / ورقة الختام' };
    var KEYS = ['countdown', 'schedule', 'location', 'notes', 'book', 'rsvp', 'closing'];
    var cur = (Array.isArray(L.order) ? L.order : []).filter(function (k, i, a) { return KEYS.indexOf(k) >= 0 && a.indexOf(k) === i; });
    KEYS.forEach(function (k) { if (cur.indexOf(k) < 0) cur.push(k); });
    L.order = cur;
    var box = el('div', { class: 'sec', style: 'padding:0' });
    cur.forEach(function (k, i) {
      var up = el('button', { type: 'button', class: 'sm', text: '↑', 'aria-label': 'للأعلى' }), dn = el('button', { type: 'button', class: 'sm', text: '↓', 'aria-label': 'للأسفل' });
      function mv(d) { var j = i + d; if (j < 0 || j >= cur.length) return; cur.splice(j, 0, cur.splice(i, 1)[0]); buildForm(); schedule(); }
      up.addEventListener('click', function () { mv(-1); }); dn.addEventListener('click', function () { mv(1); });
      box.appendChild(el('div', { class: 'item' }, [el('div', { class: 'h' }, [el('b', { text: (i + 1) + ') ' + NAMES[k] }), el('div', { class: 'row' }, [up, dn])])]));
    });
    box.appendChild(el('p', { class: 'hint', text: 'تظهر الأقسام في الدعوة بهذا الترتيب بعد البطاقة الأولى، ويمكن نقل الختام أيضاً (الأصل أن يكون في النهاية). الورقة المختارة لكل قسم تنتقل معه.' }));
    return box;
  }
  /* colour of the sliding line in the programme (empty = the design's own red) */
  function lineColorField() {
    var S = state.cfg.schedule, inp = el('input', { type: 'color' }); inp.value = /^#[0-9a-f]{6}$/i.test(S.lineColor || '') ? S.lineColor : '#b8323f';
    inp.addEventListener('input', function () { S.lineColor = inp.value; schedule(); });
    var rm = el('button', { type: 'button', class: 'sm del', text: 'استعادة اللون الأصلي' });
    rm.addEventListener('click', function () { S.lineColor = ''; inp.value = '#b8323f'; schedule(); });
    return el('div', { class: 'f' }, [el('span', { text: 'لون الخط المنزلق' }), el('div', { class: 'row' }, [inp, rm])]);
  }
  /* free texts on the closing card: add as many as you like, each with its own colour, font, size and position */
  function cardTexts() {
    var K = state.cfg.closing.card; if (!Array.isArray(K.texts)) K.texts = [];
    return repeater('closing.card.texts', function (it, cb) {
      var i = K.texts.indexOf(it), base = 'closing.card.texts.' + i + '.';
      if (it.x == null) it.x = 50; if (it.y == null) it.y = 70; if (it.size == null) it.size = 1; if (!it.color) it.color = K.color || '#a8832f';
      return [itemText(it, 'text', 'النص', cb, true), fontSel('الخط', base + 'font'), color('اللون', base + 'color'),
        slider('الحجم', it, 'size', 0.3, 4, 0.05, '', cb), slider('أفقياً (%)', it, 'x', -20, 120, 1, '', cb), slider('عمودياً (%)', it, 'y', -20, 120, 1, '', cb)];
    }, { text: '', font: '', color: K.color || '#a8832f', size: 1, x: 50, y: 70 }, '+ إضافة نص');
  }
  function decoPanel() {
    var D = state.cfg.royal.deco;
    var kindSel = sel('شكل الحرف', 'royal.deco.mono.kind', [['letter', 'حرف نصي (بالخط المختار)'], ['image', 'صورة مرفوعة']]);
    var secs = [['countdown', 'العدّ التنازلي'], ['schedule', 'برنامج الحفل'], ['location', 'الموقع'], ['notes', 'التعليمات'], ['rsvp', 'تأكيد الحضور'], ['closing', 'الختام (إن لم تُستخدم بطاقة الختام)']];
    return el('div', { class: 'sec', style: 'padding:0' }, [
      check('إظهار الزخارف فوق وتحت كل ورقة', 'royal.deco.enabled'),
      state.cfg.layout.mode === 'swans' ? check('ورود زوايا الورق الممزق', 'royal.deco.rz') : null,
      el('b', { text: 'أعلى الورقة: الحرف الأول' }),
      check('إظهار الحرف', 'royal.deco.mono.on'), kindSel,
      text('الحرف', 'royal.deco.mono.letter', 'فارغ = أول حرف من الاسم الأول تلقائياً'),
      fontSel('خط الحرف', 'royal.deco.mono.font'), color('لون الحرف', 'royal.deco.mono.color'), scale('حجم الحرف', 'royal.deco.mono.size', 0.4, 2.5, 0.05),
      assetField('صورة الحرف (عند اختيار «صورة مرفوعة»)', 'royal.deco.mono.src', 'مثل حرف بخط الثلث مفرّغ بخلفية شفافة.'),
      el('b', { text: 'الفاصل الزخرفي' }),
      check('إظهار الفاصل أعلى وأسفل الورقة', 'royal.deco.orn.on'), check('فاصل صغير تحت عنوان كل قسم', 'royal.deco.orn.under'),
      assetField('صورة الفاصل', 'royal.deco.orn.src', 'صورة عرضية رفيعة. الأصلية فاصل ذهبي.'),
      el('b', { text: 'أسفل الورقة: البجعتان' }),
      check('إظهار الصورة السفلية', 'royal.deco.swan.on'), slider('حجم الصورة السفلية', D.swan, 'w', 8, 90, 1, '', function () { schedule(); }),
      assetField('صورة بديلة (بجع أو أي ملصق)', 'royal.deco.swan.src', 'PNG أو WebP بخلفية شفافة.'),
      el('b', { text: 'تظهر الزخارف في الأقسام' }),
      el('div', { class: 'g2' }, secs.map(function (x) { return check(x[1], 'royal.deco.secs.' + x[0]); })),
      el('p', { class: 'hint', text: 'للتحكم الكامل بأي صورة إضافية في أي مكان استخدم قسم «الملصقات» أدناه (يمكن تحريكها بالسحب).' })
    ]);
  }
  /* ivory template: extra pages (free sections) and stickers placed on any page */
  var IV_AFTER = [['hero', 'بعد الغلاف الأول'], ['countdown', 'بعد العدّ التنازلي'], ['details', 'بعد تفاصيل يوم الفرح'], ['schedule', 'بعد برنامج الحفل'], ['location', 'بعد مكان الحفل'], ['notes', 'بعد التنبيه'], ['rsvp', 'بعد تأكيد الحضور'], ['closing', 'بعد الختام']];
  function ivPagesPanel() {
    var I = state.cfg.ivory; if (!Array.isArray(I.pages)) I.pages = [];
    var box = el('div', { class: 'sec', style: 'padding:0' }, [el('p', { class: 'hint', text: 'أضف صفحات جديدة بعنوان ونص وصورة وزر ولون وخلفية، وحدّد مكانها بين أقسام الدعوة. لوضع ملصقات عليها استخدم قسم «الملصقات» واختر «مرتبط بقسم».' })]);
    box.appendChild(repeater('ivory.pages', function (it, cb) {
      var i = I.pages.indexOf(it), base = 'ivory.pages.' + i + '.';
      if (!it.id) { it.id = 'pg'; for (var q = 0; q < 6; q++) it.id += String.fromCharCode(97 + Math.floor(Math.random() * 26)); }
      var a = el('select', {}, IV_AFTER.map(function (o) { return el('option', { value: o[0], text: o[1] }); })); a.value = it.after || 'rsvp';
      a.addEventListener('input', function () { it.after = a.value; cb(); });
      return [wrap('مكان الصفحة في الدعوة', a), itemText(it, 'title', 'عنوان الصفحة', cb), itemText(it, 'sub', 'عبارة صغيرة تحت العنوان', cb), itemText(it, 'text', 'النص', cb, true),
        assetField('صورة داخل الصفحة (اختياري)', base + 'img'), assetField('صورة خلفية للصفحة (اختياري)', base + 'bg'),
        color('لون خلفية الصفحة (إن لم تضع صورة)', base + 'bgColor'), color('لون النص', base + 'color'),
        num('أقل ارتفاع للصفحة (٪ من ارتفاع الشاشة، 0 = تلقائي)', base + 'h', 0, 300, 10),
        itemText(it, 'btnLabel', 'نص الزر (اختياري)', cb), wrap('رابط الزر', bind(el('input', { type: 'text', dir: 'ltr', placeholder: 'https://' }), base + 'btnUrl'))];
    }, { id: '', title: 'صفحة جديدة', sub: '', text: '', after: 'rsvp', h: 0, btnLabel: '', btnUrl: '' }, '+ إضافة صفحة'));
    return box;
  }
  /* royal / swans / classic: extra free pages (cfg.pages) placed after any section */
  var X_AFTER = [['top', 'قبل كل الأقسام (بعد الغلاف)'], ['countdown', 'بعد العدّ التنازلي'], ['schedule', 'بعد برنامج الحفل'], ['location', 'بعد الموقع'], ['notes', 'بعد التعليمات'], ['book', 'بعد حجز الكتاب'], ['rsvp', 'بعد تأكيد الحضور'], ['closing', 'بعد الختام']];
  function xPagesPanel() {
    var cfg = state.cfg; if (!Array.isArray(cfg.pages)) cfg.pages = [];
    var box = el('div', { class: 'sec', style: 'padding:0' }, [el('p', { class: 'hint', text: 'أضف أقسام وصفحات جديدة بعنوان ونص وصورة وزر، وحدّد مكانها بين أقسام الدعوة. تأخذ ورق الدعوة نفسه.' })]);
    box.appendChild(repeater('pages', function (it, cb) {
      var i = cfg.pages.indexOf(it), base = 'pages.' + i + '.';
      if (!it.id) { it.id = 'pg'; for (var q = 0; q < 6; q++) it.id += String.fromCharCode(97 + Math.floor(Math.random() * 26)); }
      var a = el('select', {}, X_AFTER.map(function (o) { return el('option', { value: o[0], text: o[1] }); })); a.value = it.after || 'rsvp';
      a.addEventListener('input', function () { it.after = a.value; cb(); });
      return [wrap('مكان القسم في الدعوة', a), itemText(it, 'title', 'عنوان القسم', cb), itemText(it, 'sub', 'عبارة صغيرة تحت العنوان', cb), itemText(it, 'text', 'النص', cb, true),
        assetField('صورة داخل القسم (اختياري)', base + 'img'),
        itemText(it, 'btnLabel', 'نص الزر (اختياري)', cb), wrap('رابط الزر', bind(el('input', { type: 'text', dir: 'ltr', placeholder: 'https://' }), base + 'btnUrl'))];
    }, { id: '', title: 'قسم جديد', sub: '', text: '', after: 'rsvp', btnLabel: '', btnUrl: '' }, '+ إضافة قسم'));
    return box;
  }
  function royalPanels() {
    var R = state.cfg.royal, SWANS = state.cfg.layout.mode === 'swans'; fontSels = [];
    /* the best men start from the same look as the titles / names: fill the new settings once so the controls show what is drawn */
    R.fonts = R.fonts || {}; R.colors = R.colors || {}; R.scales = R.scales || {};
    if (!R.fonts.witTitle) R.fonts.witTitle = R.fonts.titles || 'katibeh';
    if (!R.fonts.witNames) R.fonts.witNames = R.fonts.names || 'katibeh';
    if (!R.colors.witTitle) R.colors.witTitle = R.colors.text || '#4a3b30';
    if (!R.colors.witNames) R.colors.witNames = R.colors.names || '#2a1d15';
    var fam = function (side, label) {
      return el('div', { class: 'item' }, [el('div', { class: 'h' }, [el('b', { text: label })]),
        el('div', { class: 'g2' }, [text('اللقب', 'royal.' + side + '.title'), text('اسم الأب / العائلة', 'royal.' + side + '.father')]),
        el('div', { class: 'g2' }, [text('الصلة (نجله / ابنته…)', 'royal.' + side + '.rel'), text('الاسم الكبير', 'royal.' + side + '.name', 'فارغ = الاسم الأول/الثاني من القسم 2')]),
        area('نص إضافي تحت الصلة وفوق الاسم (اختياري)', 'royal.' + side + '.extra', '', 2)]);
    };
    var RY = state.cfg.royal; if (RY.dayScale == null) RY.dayScale = 1; if (RY.dayX == null) RY.dayX = 0; if (RY.dayY == null) RY.dayY = 0;
    var replay = el('button', { type: 'button', text: '▶ إعادة تشغيل الحركة في المعاينة' });
    replay.addEventListener('click', function () { $('skip-cover').checked = true; pushPreview(true); });
    var wrapEl = el('div', { id: 'royal-panels' }, [
      section('الوضع الملكي — الواجهة الافتتاحية', [
        area('الجملة العليا (البسملة أو أي عبارة)', 'royal.bismillah', '', 2), area('نص الدعوة تحتها', 'royal.invite', '', 2),
        area('نص في الوسط قبل «الصلة» (اختياري، يدفع الصلة والأسماء للأسفل في العمودين معاً)', 'royal.middle', '', 2),
        fam('right', 'العمود الأيمن (العريس عادةً)'), fam('left', 'العمود الأيسر (العروس عادةً)'),
        check('إظهار التاريخ أسفل الأسماء', 'royal.showDate'),
        SWANS ? text('اليوم فوق التاريخ (مثال: الخميس)', 'royal.day') : null,
        SWANS ? slider('حجم اليوم', state.cfg.royal, 'dayScale', 0.4, 4, 0.05, '', function () { schedule(); }) : null,
        SWANS ? slider('مكان اليوم: يمين (+) / يسار (−)', state.cfg.royal, 'dayX', -60, 60, 1, '', function () { schedule(); }) : null,
        SWANS ? slider('مكان اليوم: أسفل (+) / أعلى (−)', state.cfg.royal, 'dayY', -40, 40, 1, '', function () { schedule(); }) : null,
        SWANS ? check('استخدام صور الخط الأصلية للعبارات الثابتة (بسم الله، السيد، نجله، ابنته) — عند تغيير النص تتحول لنص بالخط المختار', 'royal.useImages') : null
      ], true),
      section('الوضع الملكي — الخطوط والألوان', [
        fontSel('خط الجملة العليا', 'royal.fonts.bismillah'), fontSel('خط نص الدعوة', 'royal.fonts.invite'), fontSel('خط النص الأوسط', 'royal.fonts.middle'),
        fontSel('خط الألقاب (السيد / نجله)', 'royal.fonts.titles'), fontSel('خط أسماء الآباء', 'royal.fonts.father'), fontSel('خط أسماء العروسين', 'royal.fonts.names'),
        fontSel('خط عنوان الأشابين', 'royal.fonts.witTitle'), fontSel('خط أسماء الأشابين', 'royal.fonts.witNames'),
        fontPanel(),
        scale('حجم عنوان الأشابين', 'royal.scales.witTitle', 0.5, 2.5, 0.05), scale('حجم أسماء الأشابين', 'royal.scales.witNames', 0.5, 2.5, 0.05),
        slider('المسافة فوق الأشابين (تدفع ما بعدهم للأسفل)', R, 'witTop', -5, 30, 1, '', function () { schedule(); }),
        scale('حجم الجملة العليا', 'royal.scales.bismillah', 0.5, 1.8, 0.05), scale('حجم نص الدعوة', 'royal.scales.invite', 0.5, 1.8, 0.05), scale('حجم النص الأوسط', 'royal.scales.middle', 0.5, 1.8, 0.05),
        scale('حجم الألقاب وأسماء الآباء', 'royal.scales.family', 0.5, 1.8, 0.05), scale('حجم أسماء العروسين', 'royal.scales.names', 0.5, 1.8, 0.05),
        el('div', { class: 'g2' }, [color('لون النصوص', 'royal.colors.text'), color('لون أسماء العروسين (أغمق)', 'royal.colors.names')]),
        el('div', { class: 'g2' }, [color('لون عنوان الأشابين', 'royal.colors.witTitle'), color('لون أسماء الأشابين', 'royal.colors.witNames')])
      ]),
      section('الوضع الملكي — حركة الظهور', [
        sel('نوع الحركة', 'royal.anim.type', [['soft', 'ناعم (الأصلي)'], ['rise', 'صعود هادئ'], ['fade', 'ظهور تدريجي'], ['drop', 'نزول هادئ'], ['zoom', 'تقريب ناعم'], ['blur', 'من الضبابية إلى الوضوح'], ['slide', 'انزلاق الأعمدة من الجانبين']]),
        num('مدة ظهور كل عنصر (ثانية)', 'royal.anim.duration', 0.3, 6, 0.1), num('الفاصل بين العناصر (ثانية)', 'royal.anim.gap', 0, 3, 0.05), num('التأخير بعد فتح الغلاف (ثانية)', 'royal.anim.delay', 0, 6, 0.1),
        replay, el('p', { class: 'hint', text: 'تبدأ الحركة عند فتح الغلاف. زر الإعادة يعرضها في المعاينة دون الحاجة لفتح الغلاف.' })
      ]),
      section('الوضع الملكي — حدود وظلال نصوص البطاقة الأولى', [
        el('div', { class: 'g2' }, [color('لون الحد (outline)', 'royal.fx.strokeColor'), color('لون الظل', 'royal.fx.shadowColor')]),
        slider('سمك الحد (0 = بدون)', R.fx, 'strokeW', 0, 10, 0.5, 'px', function () { schedule(); }),
        sel('نوع الظل', 'royal.fx.shadowType', [['none', 'بدون ظل'], ['soft', 'ظل ناعم'], ['glow', 'توهّج'], ['hard', 'ظل صلب'], ['double', 'ظل مزدوج'], ['long', 'ظل طويل']]),
        slider('حجم الظل', R.fx, 'shadowSize', 0, 30, 1, 'px', function () { schedule(); }),
        slider('شدة لون الظل', R.fx, 'shadowOpacity', 0.05, 1, 0.05, '', function () { schedule(); }),
        el('p', { class: 'hint', text: 'يُطبَّق على كل نصوص البطاقة الأولى (البسملة والأسماء والتاريخ). مفيد لإبراز النص فوق الخلفيات المزدحمة.' })
      ]),
      section('الوضع الملكي — الورقة', [
        SWANS
          ? sel('تصميم الورق لكل الأقسام', 'royal.paperStyle', [['original', 'كما في التصميم الأصلي (إطار رخامي للعدّ، أعمدة فارغة للبرنامج، ورق ممزق بورود للباقي)'], ['blank', 'ورقة الأعمدة والورود الفارغة لكل الأقسام'], ['frame', 'الإطار الرخامي لكل الأقسام'], ['torn', 'الورق الممزق بالورود لكل الأقسام'], ['custom', 'ورقتي المرفوعة (من الخيار أدناه)']])
          : sel('تصميم الورق', 'royal.paperStyle', [['blank', 'ورقة الأعمدة والورود الفارغة — كل قسم في ورقة لوحده'], ['columns', 'أعمدة ووُرود — ورقة واحدة متصلة'], ['rose', 'إطار الورود الحمراء — كل قسم في ورقة لوحده'], ['gold', 'إطار الورود الذهبي — كل قسم في ورقة لوحده (أطول)'], ['custom', 'ورقتي المرفوعة (من الخيار أدناه)']]),
        SWANS ? el('div', { class: 'g2' }, [['countdown', 'ورق العدّ التنازلي'], ['schedule', 'ورق برنامج الحفل'], ['location', 'ورق الموقع'], ['notes', 'ورق التعليمات'], ['rsvp', 'ورق تأكيد الحضور']].map(function (x) {
          var extra = (R.paperSets || []).map(function (P, i) { return P && P.top && P.bot ? ['p' + (i + 1), 'ورقة إضافية ' + (i + 1)] : null; }).filter(Boolean);
          return sel(x[1] + ' (يغلب الاختيار أعلاه)', 'royal.papers.' + x[0], [['', 'حسب الاختيار أعلاه'], ['frame', 'إطار رخامي'], ['blank', 'أعمدة فارغة'], ['torn', 'ممزق بالورود'], ['custom', 'ورقتي المرفوعة']].concat(extra));
        })) : null,
        paperUploader(state.cfg.royal.customPaper, 'رفع ورق جديد (ورقتي المرفوعة)', true),
        SWANS ? paperSetsPanel() : null,
        SWANS ? check('الورقة بعرض الدعوة كاملاً (بدون ظهور الخلفية على الطرفين)', 'royal.paperFull') : null,
        scale('درجة وضوح الورقة (100% معتمة، أقل = أشفّ)', 'royal.paperOpacity', 0.1, 1, 0.05),
        el('p', { class: 'hint', text: 'الأعمدة والورود تبقى واضحة دائماً، والورقة وحدها تصبح شفافة فتظهر الخلفية من خلالها.' })
      ]),
      section('الوضع الملكي — الحرف والبجع والزخارف فوق وتحت كل ورقة', [decoPanel()]),
      section('الوضع الملكي — تعتيم الخلفية خلف النصوص الفاتحة', [
        check('تفعيل التعتيم', 'royal.veil.on'), color('لون التعتيم', 'royal.veil.color'),
        scale('درجة التعتيم في الأعلى', 'royal.veil.top', 0, 1, 0.02), scale('درجة التعتيم في الوسط', 'royal.veil.mid', 0, 1, 0.02), scale('درجة التعتيم في الأسفل', 'royal.veil.bot', 0, 1, 0.02),
        el('p', { class: 'hint', text: 'استخدمه عندما تكون نصوص البطاقة الأولى فاتحة فوق خلفية فاتحة.' })
      ]),
      section('الوضع الملكي — الملصقات والصور والفيديو', [stickerPanel()])
    ]);
    if (state.cfg.layout.mode === 'ivory') {
      [].slice.call(wrapEl.querySelectorAll('summary')).forEach(function (sm) { sm.textContent = sm.textContent.replace('الوضع الملكي — ', 'قالب الورد — '); });
      [].slice.call(wrapEl.children).forEach(function (d) { var sm = d.querySelector('summary'); if (sm && /الواجهة الافتتاحية|الورقة$/.test(sm.textContent)) wrapEl.removeChild(d); });
      wrapEl.insertBefore(section('الورق (خلفية الأقسام)', [assetField('صورة الورق (بدل الأصلية)', 'ivory.paperImg', 'تظهر خلف كل أقسام الدعوة ما عدا الغلاف.'),
        scale('درجة وضوح الورق (100% معتم، أقل = أشفّ)', 'royal.paperOpacity', 0.1, 1, 0.05)]), wrapEl.children[1] || null);
    }
    wrapEl.hidden = state.cfg.layout.mode !== 'royal' && state.cfg.layout.mode !== 'swans' && state.cfg.layout.mode !== 'ivory';
    return wrapEl;
  }

  /* ---------- build the form ---------- */

  /* sound of the cover film: off by default, always quieter than the music */
  function coverSoundBox() {
    if (state.cfg.media.coverVolume == null) state.cfg.media.coverVolume = 0.6;
    return el('div', { class: 'media' }, [
      el('b', { text: 'صوت فيديو الغلاف' }),
      check('تشغيل صوت فيديو الغلاف عند فتح الدعوة', 'media.coverSound'),
      num('قوة صوت الغلاف كنسبة من الموسيقى (0.2 – 1)', 'media.coverVolume', 0.2, 1, 0.05),
      el('p', { class: 'hint', text: 'الافتراضي 0.6 أي أضعف من الموسيقى. يعمل فقط إذا كان ملف الفيديو يحتوي مساراً صوتياً، ولا يتغير مستواه على أجهزة iPhone (يعمل بمستوى الجهاز).' })
    ]);
  }

  /* ---------- "ruby" look: its own form (every text, list, scene and media file is editable) ---------- */
  function buildRubyForm() {
    var F = $('form'); F.innerHTML = '';
    var cfg = state.cfg;
    cfg.ruby = cfg.ruby || {}; cfg.ruby.sections = cfg.ruby.sections || {};
    ['cover', 'glitter', 'letter', 'hall', 'date', 'venue', 'countdown', 'dress', 'rsvp'].forEach(function (k) { if (cfg.ruby.sections[k] == null) cfg.ruby.sections[k] = true; });
    if (!Array.isArray(cfg.ruby.colors)) cfg.ruby.colors = [];
    if (!Array.isArray(cfg.ruby.countdownLabels)) cfg.ruby.countdownLabels = ['Days', 'Hours', 'Minutes', 'Seconds'];
    cfg.schedule = cfg.schedule || { enabled: true, title: '', items: [] }; if (!Array.isArray(cfg.schedule.items)) cfg.schedule.items = [];
    cfg.location = cfg.location || {}; cfg.rsvp = cfg.rsvp || {}; cfg.theme = cfg.theme || {}; cfg.media = cfg.media || {}; cfg.event = cfg.event || {};

    F.appendChild(el('div', { class: 'modebox' }, [el('p', { class: 'hint', text: 'قالب الياقوت: كل النصوص والأقسام والقوائم والملفات قابلة للتعديل أدناه. لتغيير الشكل كله اختر قالباً آخر من قائمة «القوالب الجاهزة».' })]));

    var slug = el('input', { type: 'text', dir: 'ltr', placeholder: 'ahmed-and-sara', maxlength: 40 });
    slug.value = state.slug; if (state.editing) slug.readOnly = true;
    slug.addEventListener('input', function () { state.slug = slug.value.trim().toLowerCase(); saveDraft(); });
    F.appendChild(section('1) الرابط والعنوان', [
      wrap('اسم الرابط (إنجليزي صغير وأرقام وشرطة فقط)', slug, 'الرابط النهائي: ' + SITE + (host ? '/invites/p/' : '/invites/') + 'ثم الاسم'),
      text('عنوان الصفحة / معاينة الرابط', 'meta.title', 'يظهر في تبويب المتصفح وعند مشاركة الرابط'),
      text('وصف قصير لمعاينة الرابط', 'meta.description', 'اتركه فارغاً ليُبنى تلقائياً')
    ], true));

    var ev = cfg.event;
    var d = el('input', { type: 'date' }), st = el('input', { type: 'time' }), en = el('input', { type: 'time' }), off = el('input', { type: 'text', dir: 'ltr', list: 'offs' });
    d.value = (ev.start || '').slice(0, 10); st.value = (ev.start || '').slice(11, 16); en.value = (ev.end || '').slice(11, 16); off.value = ev.utcOffset || '+00:00';
    function updEv() {
      state.cfg.event.start = d.value ? d.value + 'T' + (st.value || '00:00') : '';
      state.cfg.event.end = d.value && en.value ? d.value + 'T' + en.value : '';
      state.cfg.event.utcOffset = /^[+-]\d{2}:\d{2}$/.test(off.value) ? off.value : state.cfg.event.utcOffset;
      schedule();
    }
    [d, st, en, off].forEach(function (i) { i.addEventListener('input', updEv); });
    var dl = el('datalist', { id: 'offs' }, ['+00:00', '+01:00', '+02:00', '+03:00', '+04:00', '+05:00', '+05:30', '+08:00', '-05:00', '-08:00'].map(function (o) { return el('option', { value: o }); }));
    F.appendChild(section('2) الأسماء والتاريخ واللغة', [
      el('div', { class: 'g3' }, [text('الاسم الأول', 'hero.name1'), text('الفاصل', 'hero.connector'), text('الاسم الثاني', 'hero.name2')]),
      wrap('تاريخ الحفل', d), el('div', { class: 'g2' }, [wrap('وقت البدء', st), wrap('وقت الانتهاء', en)]),
      wrap('فرق التوقيت عن UTC لمدينة الحفل', off, 'مثال: الأردن +02:00 شتاءً و+03:00 صيفاً.'), dl,
      el('div', { class: 'g2' }, [text('رمز لغة الدعوة (للتاريخ والتقويم)', 'ruby.lang', 'en أو ar أو tr أو fr...', { dir: 'ltr' }), sel('اتجاه الكتابة', 'ruby.dir', [['ltr', 'من اليسار إلى اليمين'], ['rtl', 'من اليمين إلى اليسار']])])
    ]));

    F.appendChild(section('3) الأقسام: إظهار أو حذف', [
      el('p', { class: 'hint', text: 'أزل العلامة لحذف القسم كاملاً من الدعوة.' }),
      check('الغلاف (فيديو الافتتاح)', 'ruby.sections.cover'), check('قسم اللمعان (المس لتشغيل الفيديو)', 'ruby.sections.glitter'),
      check('الظرف والرسالة', 'ruby.sections.letter'), check('فيديو القاعة', 'ruby.sections.hall'), check('التقويم (احفظ التاريخ)', 'ruby.sections.date'),
      check('المكان والبرنامج', 'ruby.sections.venue'), check('العدّ التنازلي', 'ruby.sections.countdown'), check('قسم اللباس', 'ruby.sections.dress'),
      check('تأكيد الحضور', 'ruby.sections.rsvp')
    ], true));

    F.appendChild(section('4) نصوص الأقسام', [
      text('عبارة الغلاف', 'ruby.coverHint'),
      el('b', { text: 'قسم اللمعان' }), text('السطر العلوي', 'ruby.glitterTop'), text('العنوان', 'ruby.glitterTitle'), text('العبارة تحته', 'ruby.glitterSub'),
      el('b', { text: 'الرسالة' }), text('العنوان', 'ruby.letterTitle'), area('نص الرسالة', 'ruby.letterBody', '', 6),
      el('b', { text: 'فيديو القاعة' }), text('العنوان', 'ruby.hallTitle'), text('العبارة تحته', 'ruby.hallSub'),
      el('b', { text: 'التقويم' }), text('العنوان', 'ruby.dateTitle'), text('العبارة تحته', 'ruby.dateSub'), text('عبارة قبل الوقت', 'ruby.dateTime', 'مثال: Ceremony at'),
      el('b', { text: 'العدّ التنازلي' }), text('العنوان', 'ruby.countdownTitle'),
      el('div', { class: 'g2' }, [text('يوم', 'ruby.countdownLabels.0'), text('ساعة', 'ruby.countdownLabels.1')]),
      el('div', { class: 'g2' }, [text('دقيقة', 'ruby.countdownLabels.2'), text('ثانية', 'ruby.countdownLabels.3')]),
      el('b', { text: 'اللباس' }), text('السطر الصغير', 'ruby.dressEyebrow'), text('العنوان', 'ruby.dressTitle'), text('سطر للنساء', 'ruby.her'), text('سطر للرجال', 'ruby.him'), area('ملاحظة تحت الألوان', 'ruby.dressNote', '', 3),
      el('b', { text: 'عام' }), text('نص الزر الثابت', 'ruby.cta'), text('عبارة الختام', 'ruby.closingText'), text('اسم زر الموسيقى', 'ruby.musicLabel')
    ]));

    F.appendChild(section('5) المكان', [
      check('إظهار المكان', 'location.enabled'), text('عنوان القسم', 'ruby.venueTitle'), text('اسم القاعة / المكان', 'location.venue'),
      area('العنوان التفصيلي', 'location.address', '', 2), text('رابط الخريطة (Google Maps)', 'location.mapUrl', 'اتركه فارغاً لإخفاء الزر', { dir: 'ltr' }), text('نص زر الخريطة', 'location.mapLabel')
    ]));

    F.appendChild(section('6) برنامج الحفل', [
      check('إظهار البرنامج', 'schedule.enabled'),
      repeater('schedule.items', function (it, cb) { return [el('div', { class: 'g2' }, [itemText(it, 'time', 'الوقت', cb), itemText(it, 'title', 'الفقرة', cb)])]; }, { time: '', title: '' }, '+ إضافة فقرة')
    ]));

    F.appendChild(section('7) ألوان اللباس', [
      el('p', { class: 'hint', text: 'أضف لوناً أو احذفه أو غيّر اسمه ولونه. تُرسم الأعمدة بالترتيب.' }),
      repeater('ruby.colors', function (it, cb) {
        var c = el('input', { type: 'color' }); c.value = /^#[0-9a-f]{6}$/i.test(it.color || '') ? it.color : '#8f1225';
        c.addEventListener('input', function () { it.color = c.value; cb(); });
        return [el('div', { class: 'g2' }, [itemText(it, 'name', 'اسم اللون', cb), wrap('اللون', c)])];
      }, { name: 'Color', color: '#8f1225' }, '+ إضافة لون')
    ]));

    F.appendChild(section('8) تأكيد الحضور', [
      check('إظهار النموذج', 'rsvp.enabled'),
      sel('طريقة الاستقبال', 'rsvp.mode', [['site', 'داخل الموقع (تُحفظ الردود في حسابك)'], ['whatsapp', 'عبر واتساب']]),
      text('رقم واتساب (عند اختيار واتساب)', 'rsvp.whatsapp', 'بالصيغة الدولية، مثال: +962791234567', { dir: 'ltr', inputmode: 'tel' }),
      check('إظهار خانة عدد الحضور', 'rsvp.showGuests'), num('أكبر عدد حضور', 'rsvp.maxGuests', 1, 30),
      text('العنوان', 'rsvp.title'), text('العبارة تحته', 'rsvp.intro'),
      text('تسمية الاسم', 'rsvp.nameLabel'), text('عبارة «هل ستحضر؟»', 'rsvp.attendLabel'),
      text('خيار الحضور', 'rsvp.yesLabel'), text('خيار الاعتذار', 'rsvp.noLabel'), text('خيار الرد لاحقاً', 'rsvp.laterLabel'),
      text('تسمية عدد الحضور', 'rsvp.guestsLabel'), text('تسمية الملاحظة', 'rsvp.noteLabel'), text('نص الزر', 'rsvp.button'),
      el('p', { class: 'hint', text: 'يمكنك كتابة {name} ليحلّ محلّه اسم الضيف.' }),
      text('شكر عند الحضور', 'rsvp.thanksYes'), text('شكر عند الاعتذار', 'rsvp.thanksNo'), text('شكر عند الرد لاحقاً', 'rsvp.thanksLater'),
      text('تنبيه نسيان الاسم', 'rsvp.nameError'), text('تنبيه تعذّر الإرسال', 'rsvp.sendError')
    ]));

    F.appendChild(section('9) الألوان', [
      el('div', { class: 'g2' }, [color('اللون الرئيسي (الأزرار والعناوين)', 'theme.wine'), color('لون النص الداكن', 'theme.ink'), color('الذهبي', 'theme.gold'), color('لون الورق', 'theme.paper')])
    ]));

    function vidField(label, key, hint) {
      return media(label, key, 'video/mp4,video/webm,image/*', hint, function (f, show) {
        clearMedia(key);
        putFile(key, 'media/ruby-' + key + '-' + Date.now().toString(36) + '.' + (ext(f.name) || (/^image\//.test(f.type) ? 'jpg' : 'mp4')), f);
        show(); schedule();
      });
    }
    F.appendChild(section('10) الفيديوهات والموسيقى', [
      el('p', { class: 'warn', text: 'فيديو عمودي MP4 (H.264) بدون صوت وأقل من 10 MB لسرعة التحميل على الجوال. يمكن أيضاً رفع صورة بدل الفيديو.' }),
      vidField('فيديو الغلاف (You are invited)', 'cover'), vidField('فيديو اللمعان (يُشغَّل باللمس)', 'glitter'),
      vidField('فيديو القاعة', 'hall'), vidField('فيديو العدّ التنازلي', 'heart'), vidField('فيديو المكان والبرنامج', 'veil'),
      media('الموسيقى (MP3)', 'music', 'audio/*', 'تبدأ مع أول لمسة على الغلاف. تأكد من أن لديك حق استخدامها.', function (f, show) {
        putFile('music', 'media/music.' + (ext(f.name) || 'mp3'), f); state.cfg.media.musicEnabled = true; show(); schedule();
      }),
      check('تشغيل الموسيقى', 'media.musicEnabled'), num('مستوى الصوت (0.1 – 1)', 'media.musicVolume', 0.1, 1, 0.05),
      coverSoundBox()
    ]));
    return F;
  }

  function buildForm() {
    var F = $('form'); F.innerHTML = '';
    var cfg = state.cfg;
    if (cfg.layout && cfg.layout.mode === 'ruby') return buildRubyForm();

    /* layout mode: keeps the current look or switches to the royal one */
    var panels = royalPanels();
    var modeSel = el('select', {}, [el('option', { value: 'classic', text: 'الوضع الحالي (الأوراق الممزقة)' }), el('option', { value: 'royal', text: 'الوضع الجديد (ملكي: أعمدة وورود)' }), el('option', { value: 'swans', text: 'قالب البجع — طبق الأصل من التصميم المعتمد' }), el('option', { value: 'ivory', text: 'قالب الورد العاجي (غلاف فيديو + بطاقات عاجية)' })]);
    modeSel.value = cfg.layout.mode === 'royal' || cfg.layout.mode === 'swans' || cfg.layout.mode === 'ivory' ? cfg.layout.mode : 'classic';
    modeSel.addEventListener('input', function () {
      var R = state.cfg.royal || (state.cfg.royal = {}), ps = R.paperStyle;
      state.cfg.layout.mode = modeSel.value;
      if (modeSel.value === 'swans') {
        /* the swans look ships with its own colours, fonts, motion and decoration: apply them when the look is chosen */
        if (['original', 'blank', 'frame', 'torn', 'custom'].indexOf(ps) < 0) R.paperStyle = 'original';
        state.cfg.theme = Object.assign(state.cfg.theme || {}, { paper: '#f0e3d3', gold: '#a8832f', goldBright: '#c8a24a', olive: '#7b1a22', brown: '#5b4636' });
        R.colors = { text: '#fbf3e6', names: '#fbf3e6' };
        R.fonts = { bismillah: 'amiri', invite: 'amiri', titles: 'katibeh', father: 'katibeh', names: 'katibeh', middle: 'amiri' };
        R.anim = { type: 'soft', duration: 1.2, gap: 0.5, delay: 0.4 };
        R.veil = { on: true, color: '#120608', top: 0.42, mid: 0.22, bot: 0.38 };
        R.fx = Object.assign(R.fx || {}, { shadowType: 'none' });
        R.paperOpacity = 0.96; R.useImages = true; R.papers = R.papers || {};
        R.deco = R.deco || {}; R.deco.enabled = true; R.deco.rz = true; R.deco.mono = Object.assign(R.deco.mono || {}, { color: '#111111', size: 1 });
      }
      if (modeSel.value === 'ivory') {
        state.cfg.theme = Object.assign(state.cfg.theme || {}, { paper: '#f6e8d9', gold: '#b88a57', goldBright: '#d9857f', olive: '#7b1e2c', brown: '#5b3a33' });
        R.colors = { text: '#ffffff', names: '#ffffff' };
        R.fonts = { bismillah: 'aref', invite: 'reem', titles: 'aref', father: 'aref', names: 'aref', middle: 'reem' };
        R.anim = { type: 'rise', duration: 1.2, gap: 0.5, delay: 0.4 };
        R.veil = { on: true, color: '#5a2828', top: 0.38, mid: 0.12, bot: 0.5 };
        R.fx = Object.assign(R.fx || {}, { shadowType: 'soft', shadowColor: '#501e1e', shadowSize: 14, shadowOpacity: 0.65, strokeW: 0 });
        R.paperOpacity = 1; state.cfg.ivory = state.cfg.ivory || {}; if (state.cfg.ivory.showBanner == null) state.cfg.ivory.showBanner = false;
      }
      if (modeSel.value === 'royal' && ['blank', 'columns', 'rose', 'gold', 'custom'].indexOf(ps) < 0) R.paperStyle = 'blank';
      buildForm(); schedule();
    });
    F.appendChild(el('div', { class: 'modebox' }, [wrap('شكل الدعوة', modeSel, 'الدعوات المحفوظة سابقاً تبقى كما هي ما لم تغيّر هذا الخيار وتعيد حفظها.')]));
    F.appendChild(panels);

    /* 1 basics */
    var slug = el('input', { type: 'text', dir: 'ltr', placeholder: 'ahmed-and-sara', maxlength: 40 });
    slug.value = state.slug; if (state.editing) slug.readOnly = true;
    slug.addEventListener('input', function () { state.slug = slug.value.trim().toLowerCase(); saveDraft(); });
    F.appendChild(section('1) الرابط والعنوان', [
      wrap('اسم الرابط (إنجليزي صغير وأرقام وشرطة فقط)', slug, 'الرابط النهائي: ' + SITE + (host ? '/invites/p/' : '/invites/') + 'ثم الاسم' + (state.editing ? ' (لا يمكن تغيير الرابط أثناء تعديل دعوة محفوظة)' : '')),
      text('عنوان الصفحة / معاينة الرابط', 'meta.title', 'يظهر في تبويب المتصفح وعند مشاركة الرابط'),
      text('وصف قصير لمعاينة الرابط', 'meta.description', 'اتركه فارغاً ليُبنى تلقائياً من التاريخ والقاعة')
    ], true));

    /* 2 hero */
    if (!get(state.cfg, 'hero.witnesses') || typeof state.cfg.hero.witnesses !== 'object') set(state.cfg, 'hero.witnesses', { enabled: false, title: 'الأشابين', name1: '', name2: '' });
    else if (state.cfg.hero.witnesses.title === undefined) state.cfg.hero.witnesses.title = 'الأشابين';
    F.appendChild(section('2) الأسماء والنصوص الرئيسية', [
      text('البسملة', 'hero.bismillah'), text('سطر لاتيني صغير', 'hero.eyebrow', 'مثال: WEDDING INVITATION'),
      el('div', { class: 'g3' }, [text('الاسم الأول', 'hero.name1'), text('الفاصل', 'hero.connector'), text('الاسم الثاني', 'hero.name2')]),
      check('إظهار الأشابين تحت اسمي العروسين', 'hero.witnesses.enabled'),
      el('div', { class: 'g3' }, [text('اسم أشبين العريس (يمين)', 'hero.witnesses.name1'), text('العنوان في الوسط', 'hero.witnesses.title', 'الافتراضي: الأشابين. اتركه فارغاً لإخفائه'), text('اسم أشبينة العروس (يسار)', 'hero.witnesses.name2')]),
      text('المناسبة', 'hero.occasion', 'مثال: حفل زفاف / حفل خطوبة / مولود جديد'),
      text('نص التاريخ', 'hero.dateText', 'فارغ = يُبنى تلقائياً من التاريخ (20 · 05 · 2027)'),
      sel('اتجاه كتابة التاريخ في البطاقة الأولى', 'hero.dateDir', [['', 'كما هو (الافتراضي)'], ['ltr', 'من اليسار إلى اليمين']]),
      area('العبارة الرئيسية', 'hero.quote'), text('آية / تعليق صغير تحت العبارة', 'hero.verse'),
      area('نص الدعوة', 'hero.intro')
    ]));

    if (cfg.layout.mode === 'ivory') {
      F.appendChild(section('2-ب) نصوص قالب الورد العاجي', [
        sel('شكل أسماء العروسين', 'ivory.namesLayout', [['', 'عمودي (اسم تحت اسم)'], ['row', 'أفقي (الاسمان بجانب بعض)']]),
        text('عبارة قبل اليوم (أسفل الغلاف)', 'ivory.dateLead', 'مثال: وذلك بمشيئة الله'),
        text('اليوم (الثلاثاء...)', 'ivory.weekday'),
        text('التاريخ الهجري', 'ivory.hijri', 'مثال: الموافق ١٤ جمادى الآخرة ١٤٤٨هـ'),
        text('عنوان قسم التفاصيل', 'ivory.detailsTitle'), text('عبارة تحت العنوان', 'ivory.detailsSub'),
        text('عنوان بطاقة المكان', 'ivory.venueLabel'),
        check('إظهار الصورة العريضة (البانر) فوق التفاصيل', 'ivory.showBanner'),
        assetField('صورة البانر العريضة (بدل الأصلية)', 'ivory.banner', 'صورة عريضة تظهر فوق قسم التفاصيل.')
      ], true));
      F.appendChild(section('2-ج) صفحات إضافية (أقسام جديدة)', [ivPagesPanel()]));
    }

    /* 3 event date */
    var ev = cfg.event;
    function evDom() {
      var d = el('input', { type: 'date' }), st = el('input', { type: 'time' }), en = el('input', { type: 'time' }), off = el('input', { type: 'text', dir: 'ltr', list: 'offs' });
      d.value = (ev.start || '').slice(0, 10); st.value = (ev.start || '').slice(11, 16); en.value = (ev.end || '').slice(11, 16); off.value = ev.utcOffset || '+00:00';
      function upd() {
        var date = d.value;
        state.cfg.event.start = date ? date + 'T' + (st.value || '00:00') : '';
        state.cfg.event.end = date && en.value ? date + 'T' + en.value : '';
        state.cfg.event.utcOffset = /^[+-]\d{2}:\d{2}$/.test(off.value) ? off.value : state.cfg.event.utcOffset;
        schedule();
      }
      [d, st, en, off].forEach(function (i) { i.addEventListener('input', upd); });
      var dl = el('datalist', { id: 'offs' }, ['+00:00', '+01:00', '+02:00', '+03:00', '+04:00', '+05:00', '+05:30', '+08:00', '-05:00', '-08:00'].map(function (o) { return el('option', { value: o }); }));
      return [wrap('تاريخ الحفل', d), el('div', { class: 'g2' }, [wrap('وقت البدء', st), wrap('وقت الانتهاء', en)]),
        wrap('فرق التوقيت عن UTC لمدينة الحفل', off, 'مثال: السعودية/الأردن +03:00 ، النرويج الشتاء +01:00 والصيف +02:00 ، تركيا +03:00. يُستخدم للعدّ التنازلي.'), dl];
    }
    F.appendChild(section('ترتيب الأقسام بعد البطاقة الأولى', [sectionOrderPanel()]));
    F.appendChild(section('3) التاريخ والعدّ التنازلي', evDom().concat([check('إظهار العدّ التنازلي', 'countdown.enabled'), text('عنوان العدّ التنازلي', 'countdown.title'), sel('شكل العدّ التنازلي', 'countdown.style', [['classic', 'الكلاسيكي (الحالي)'], ['boxes', 'مربعات بإطار'], ['circles', 'دوائر'], ['minimal', 'أرقام كبيرة بسيطة'], ['flip', 'بطاقات داكنة']]), sel('ترتيب العدّ التنازلي', 'countdown.order', [['rtl', 'الأيام على اليمين (الحالي)'], ['ltr', 'الأيام على اليسار']]), sel('أسماء الأيام والساعات والدقائق والثواني', 'countdown.labelsLang', [['ar', 'بالعربية (الحالي)'], ['en', 'بالإنجليزية (Days / Hours / Minutes / Seconds)']])])));

    /* 4 schedule */
    F.appendChild(section('4) برنامج الحفل', [
      check('إظهار البرنامج', 'schedule.enabled'), text('العنوان', 'schedule.title'), text('تلميح تحت البرنامج', 'schedule.tip'),
      sel('شكل عرض البرنامج', 'schedule.layout', [['timeline', 'الخط العمودي (الحالي)'], ['slider', 'صف أفقي ينزلق بالسحب (أيقونة + وقت + عنوان)']]),
      sel('شكل الوردات على الخط', 'schedule.roseMode', [['bullets', 'الافتراضي: وردات ثابتة بجانب الفقرات المعلَّمة'], ['glide', 'وردة واحدة تنزل وتنزلق إلى كل فقرة مع التمرير']]),
      lineColorField(),
      assetField('ملصق بدل الوردة (يظهر مكان الوردة على الخط)', 'schedule.roseImg', 'PNG أو WebP بخلفية شفافة، يفضّل مربعاً. في وضع «وردة واحدة تنزل» تسحب الوردة (أو الملصق) الخط الأحمر خلفها أثناء التمرير.'),
      repeater('schedule.items', function (it, cb) {
        var rose = el('input', { type: 'checkbox' }); rose.checked = !!it.rose; rose.addEventListener('input', function () { it.rose = rose.checked; cb(); });
        var ic = el('select', {}, SCHED_ICON_OPTS.map(function (o) { return el('option', { value: o[0], text: o[1] }); })); ic.value = it.icon || 'heart'; ic.addEventListener('input', function () { it.icon = ic.value; cb(); });
        return [el('div', { class: 'g2' }, [itemText(it, 'time', 'الوقت', cb), itemText(it, 'title', 'الفقرة', cb)]), itemText(it, 'detail', 'التفاصيل عند الضغط (اختياري)', cb, true),
          wrap('أيقونة الفقرة (للصف الأفقي)', ic),
          el('label', { class: 'chk' }, [rose, el('span', { text: 'علامة وردة' })])];
      }, { time: '', title: '', detail: '' }, '+ إضافة فقرة')
    ]));

    /* 5 location */
    F.appendChild(section('5) الموقع', [
      check('إظهار الموقع', 'location.enabled'), text('العنوان', 'location.title'), text('اسم القاعة / المكان', 'location.venue'),
      text('لغة اسم القاعة إن كان بغير العربية', 'location.venueLang', 'مثال: tr أو en، يُعرض من اليسار لليمين', { dir: 'ltr' }),
      text('اسم القاعة بالإنجليزية (سطر صغير تحته، اختياري)', 'location.venueEn', 'مثال: (Royal Hall)', { dir: 'ltr' }),
      area('العنوان التفصيلي', 'location.address'), text('رابط الخريطة (Google Maps)', 'location.mapUrl', 'اتركه فارغاً لإخفاء الزر', { dir: 'ltr' }), text('نص زر الخريطة', 'location.mapLabel')
    ]));

    /* 6 notes */
    F.appendChild(section('6) تعليمات خاصة', [
      check('إظهار التعليمات', 'notes.enabled'), text('العنوان', 'notes.title'),
      repeater('notes.items', function (it, cb) {
        var sel = el('select', {}, ICONS.map(function (i) { return el('option', { value: i[0], text: i[1] }); })); sel.value = it.icon || 'info';
        sel.addEventListener('input', function () { it.icon = sel.value; cb(); });
        return [wrap('الأيقونة', sel), itemText(it, 'text', 'النص', cb, true)];
      }, { icon: 'info', text: '' }, '+ إضافة تعليمة')
    ]));

    /* 6-ب book-copy reservation (off by default) */
    if (!get(state.cfg, 'bookReserve') || typeof state.cfg.bookReserve !== 'object') set(state.cfg, 'bookReserve', { enabled: false, title: 'احجز نسختك', bookTitle: '', intro: '', img: '', maxCopies: 5, nameLabel: 'الاسم', phoneLabel: 'رقم الهاتف', copiesLabel: 'عدد النسخ', noteLabel: 'ملاحظة (اختياري)', button: 'تأكيد الحجز', nameError: 'اكتب اسمك أولاً.', sendError: 'تعذّر إرسال الطلب، حاول مرة أخرى.', thanks: 'شكراً {name}، تم تسجيل حجزك.' });
    F.appendChild(section('6-ب) حجز نسخة من الكتاب (مطفأ افتراضياً)', [
      check('تفعيل قسم حجز نسخة من الكتاب', 'bookReserve.enabled'),
      el('p', { class: 'hint', text: 'تُحفظ طلبات الحجز داخل الموقع وتظهر لصاحب الدعوة في لوحته. لا يعمل إلا في الدعوة المحفوظة (لا في المعاينة).' }),
      text('عنوان القسم', 'bookReserve.title'), text('اسم الكتاب', 'bookReserve.bookTitle'), area('نص تمهيدي', 'bookReserve.intro', '', 2),
      assetField('صورة غلاف الكتاب (اختياري)', 'bookReserve.img'),
      num('أكبر عدد نسخ في القائمة', 'bookReserve.maxCopies', 1, 20),
      text('تسمية الاسم', 'bookReserve.nameLabel'), text('تسمية رقم الهاتف', 'bookReserve.phoneLabel'), text('تسمية عدد النسخ', 'bookReserve.copiesLabel'), text('تسمية الملاحظة', 'bookReserve.noteLabel'),
      text('نص الزر', 'bookReserve.button'), text('تنبيه نسيان الاسم', 'bookReserve.nameError'), text('تنبيه تعذّر الإرسال', 'bookReserve.sendError'), text('شكر بعد الحجز', 'bookReserve.thanks', 'استخدم {name} لاسم الضيف.')
    ]));

    /* extra sections for the royal / swans / classic looks (the ivory look has its own pages panel above) */
    if (state.cfg.layout.mode !== 'ivory') F.appendChild(section('6-ج) أقسام وصفحات إضافية', [xPagesPanel()]));

    /* 7 rsvp */
    F.appendChild(section('7) تأكيد الحضور', [
      check('إظهار نموذج تأكيد الحضور', 'rsvp.enabled'),
      sel('طريقة استقبال تأكيد الحضور', 'rsvp.mode', [['whatsapp', 'عبر واتساب (الافتراضي)'], ['site', 'داخل الموقع (الاسم والحضور والرسالة تُحفظ في الموقع)']]),
      text('نص الزر عند التأكيد داخل الموقع', 'rsvp.siteButton', 'يستبدل «تأكيد عبر واتساب». يعمل فقط مع خيار «داخل الموقع».'),
      check('إظهار التهاني والردود في نهاية الدعوة (مع خيار «داخل الموقع»)', 'rsvp.showWishes'), text('عنوان قسم التهاني', 'rsvp.wishesTitle'),
      el('p', { class: 'hint', text: 'مع «داخل الموقع» تُحفظ الردود في الموقع ويتابعها الزبون من حسابه بعد تسليم الدعوة له من «دعوات خاصة»، ولا يُفتح واتساب. أرقام واتساب أدناه تُستخدم فقط مع الطريقة الافتراضية.' }),
      el('b', { text: 'إخفاء عناصر من القسم (كل عنصر على حدة)' }),
      check('إخفاء عنوان القسم', 'rsvp.hideTitle'), check('إخفاء النص التمهيدي', 'rsvp.hideIntro'), check('إخفاء خانة الاسم', 'rsvp.hideName'),
      check('إخفاء عبارة «هل ستحضر؟» (مع إبقاء الخيارين)', 'rsvp.hideAttendLabel'), check('إخفاء خيارَي الحضور والاعتذار', 'rsvp.hideAttend'),
      check('إخفاء «كلمة لأصحاب الدعوة»', 'rsvp.hideNote'),
      text('رقم واتساب لاستقبال الردود', 'rsvp.whatsapp', 'بالصيغة الدولية مع الرمز، مثال: +962791234567. بدونه لن يصلك الرد!', { dir: 'ltr', inputmode: 'tel' }),
      text('رقم واتساب إضافي (اختياري)', 'rsvp.whatsapp2', 'عند إدخاله يظهر للضيف زران لإرسال الرد لأي من الرقمين.', { dir: 'ltr', inputmode: 'tel' }),
      check('إظهار خانة عدد الحضور (أزل العلامة لحذفها من النموذج)', 'rsvp.showGuests'),
      num('أكبر عدد حضور في القائمة', 'rsvp.maxGuests', 1, 30),
      text('العنوان', 'rsvp.title'), area('نص تمهيدي', 'rsvp.intro', '', 2),
      el('b', { text: 'نصوص النموذج (كلها قابلة للتعديل)' }),
      text('تسمية الاسم', 'rsvp.nameLabel'), text('عبارة «هل ستحضر؟»', 'rsvp.attendLabel'), text('خيار الحضور', 'rsvp.yesLabel'), text('خيار الاعتذار', 'rsvp.noLabel'),
      text('تسمية عدد الحضور', 'rsvp.guestsLabel'), text('تسمية كلمة لأصحاب الدعوة', 'rsvp.noteLabel'),
      text('نص الزر (واتساب)', 'rsvp.button'),
      el('b', { text: 'رسائل بعد الإرسال' }),
      text('تنبيه نسيان الاسم', 'rsvp.nameError'), text('تنبيه تعذّر الإرسال', 'rsvp.sendError'),
      el('p', { class: 'hint', text: 'يمكنك كتابة {name} ليحلّ محلّه اسم الضيف.' }),
      text('شكر عند الحضور', 'rsvp.thanksYes'), text('شكر عند الاعتذار', 'rsvp.thanksNo'),
      text('عبارة بعد تجهيز رسالة واتساب', 'rsvp.thanksHint'), text('نص زر «افتح واتساب»', 'rsvp.openWhatsapp'),
      el('b', { text: 'نص رسالة واتساب التي تصلك' }),
      el('p', { class: 'hint', text: 'العنوان يقبل {occasion} و{names}.' }),
      text('عنوان الرسالة', 'rsvp.messageHeader'), text('«الاسم»', 'rsvp.msgName'), text('«الحضور»', 'rsvp.msgAttend'),
      text('عند الحضور', 'rsvp.msgYes'), text('عند الاعتذار', 'rsvp.msgNo'), text('«عدد الحضور»', 'rsvp.msgGuests'), text('«كلمة»', 'rsvp.msgNote')
    ]));

    /* 8 closing */
    var CLs = state.cfg.closing; if (CLs.textScale == null) CLs.textScale = 1; if (CLs.textX == null) CLs.textX = 0; if (CLs.textY == null) CLs.textY = 0;
    F.appendChild(section('8) الختام', [
      text('سطر لاتيني', 'closing.latin'), text('عبارة الختام', 'closing.text'), text('التوقيع (الأسماء)', 'closing.sign'), el('b', { text: 'حجم نص الختام ومكانه' }),
      slider('حجم النص', CLs, 'textScale', 0.4, 2.5, 0.05, '', function () { schedule(); }), slider('يمين (+) / يسار (−)', CLs, 'textX', -100, 100, 1, '', function () { schedule(); }), slider('أسفل (+) / أعلى (−)', CLs, 'textY', -100, 100, 1, '', function () { schedule(); }),
      text('نص أسفل الصفحة', 'footer', 'اختياري. شعار «MADE BY ZAYTORA» يظهر دائماً تحته.'),
      el('b', { text: 'بطاقة الختام (الوضع الملكي)' }),
      check('عرض بطاقة الختام بدل ورقة الختام', 'closing.card.enabled'),
      el('div', { class: 'g2' }, [text('الاسم الأول (لاتيني)', 'closing.card.name1', '', { dir: 'ltr' }), text('الاسم الثاني (لاتيني)', 'closing.card.name2', '', { dir: 'ltr' })]),
      el('div', { class: 'g2' }, [text('الحرف أعلى البطاقة', 'closing.card.letter', 'فارغ = بدون حرف'), text('التاريخ على البطاقة', 'closing.card.date', 'مثال: 20 MAY 2027', { dir: 'ltr' })]),
      color('لون النصوص على البطاقة', 'closing.card.color'),
      fontSel('خط اسمَي العروسين (لاتيني)', CARD_FONT),
      el('p', { class: 'hint', text: 'لرفع خط جديد استخدم «إضافة خط جديد» في قسم الخطوط أعلاه، ثم اختره هنا.' }),
      slider('حجم الحرف', state.cfg.closing.card, 'letterSize', 0.3, 3, 0.05, '', function () { schedule(); }), slider('مكان الحرف أفقياً (%)', state.cfg.closing.card, 'letterX', 0, 100, 1, '', function () { schedule(); }), slider('مكان الحرف عمودياً (%)', state.cfg.closing.card, 'letterY', 0, 100, 1, '', function () { schedule(); }),
      assetField('حرف كصورة (بدل الحرف النصي أو معه)', 'closing.card.img', 'PNG أو WebP شفاف، مثل حرف بخط الثلث. يظهر أعلى البطاقة.'),
      slider('عرض صورة الحرف', state.cfg.closing.card, 'imgW', 3, 100, 1, '', function () { schedule(); }), slider('مكان صورة الحرف أفقياً (%)', state.cfg.closing.card, 'imgX', 0, 100, 1, '', function () { schedule(); }), slider('مكان صورة الحرف عمودياً (%)', state.cfg.closing.card, 'imgY', 0, 100, 1, '', function () { schedule(); }),
      el('b', { text: 'نصوص إضافية على البطاقة' }),
      cardTexts(),
      assetField('صورة إطار البطاقة', 'closing.card.frame', 'PNG أو WebP شفاف، بنسبة 941×1670 تقريباً وبدون نصوص (النصوص تُكتب أعلاه). الأصلية إطار ورود وبجع.'),
      el('p', { class: 'hint', text: 'تُعرض البطاقة بلا ورقة خلفها. اترك الخيار مغلقاً لاستخدام ورقة الختام العادية.' })
    ]));

    /* 9 theme */
    F.appendChild(section('9) الألوان وحجم الخط', [
      scale('حجم خط الأسماء', 'style.nameScale', 0.6, 1.6, 0.05),
      scale('حجم خط النصوص', 'style.textScale', 0.7, 1.5, 0.05),
      el('p', { class: 'hint', text: '100% هو الحجم الافتراضي. تغيير حجم الأسماء لا يؤثر على النصوص، والعكس صحيح.' }),
      el('div', { class: 'g2' }, [color('لون الورق', 'theme.paper'), color('لون الذهب (الخطوط)', 'theme.gold'), color('ذهبي فاتح', 'theme.goldBright'), color('لون الأزرار والأسماء', 'theme.olive'), color('لون النص', 'theme.brown')]),
      el('p', { class: 'hint', text: 'ستُطبّق الألوان على الأوراق والأزرار والنصوص. أوراق الزهور (الصور) تبقى بألوانها الأصلية.' })
    ]));

    /* 10 media */
    var coverType = el('select', {}, [el('option', { value: 'video', text: 'فيديو الغلاف (ظرف أو ختم)' }), el('option', { value: 'simple', text: 'بطاقة بسيطة (بدون فيديو)' })]);
    coverType.value = cfg.media.coverType; coverType.addEventListener('input', function () { state.cfg.media.coverType = coverType.value; schedule(); });
    F.appendChild(section('10) الصور والفيديو والموسيقى', [
      el('p', { class: 'warn', text: 'الملفات المرفوعة هنا تُدمج في ملف ZIP عند التنزيل. حافظ على الأحجام صغيرة (فيديو الغلاف أقل من 5 MB، الموسيقى أقل من 5 MB).' }),
      wrap('شكل الغلاف', coverType),
      media('فيديو الغلاف', 'cover', 'video/mp4,video/webm', 'يفضّل MP4 (H.264) عمودي بدون صوت، 4–8 ثوانٍ. تُؤخذ صورة الغلاف من أول لقطة تلقائياً.', function (f, show) {
        clearMedia('coverPoster'); /* a failed frame grab must never leave the previous cover's image behind */
        putFile('cover', 'media/cover.' + (ext(f.name) || 'mp4'), f);
        framePoster(f, function (b) { if (b) putFile('coverPoster', 'media/cover-poster.jpg', b); else status('تعذّر استخراج صورة من الفيديو، سيعمل الغلاف بدونها.', true); show(); schedule(); });
        state.cfg.media.coverType = 'video'; coverType.value = 'video'; show(); schedule();
      }),
      media('خلفية الصفحة (فيديو أو صورة)', 'bg', 'video/mp4,video/webm,image/*', 'فيديو خفيف يتكرر خلف الأوراق، أو صورة ثابتة.', function (f, show) {
        clearMedia('bg'); clearMedia('bgWebm'); clearMedia('bgPoster');
        if (/^image\//.test(f.type)) { putFile('bgPoster', 'media/bg-poster.' + (ext(f.name) || 'jpg'), f); show(); schedule(); return; }
        putFile('bg', 'media/bg.' + (ext(f.name) || 'mp4'), f);
        framePoster(f, function (b) { if (b) putFile('bgPoster', 'media/bg-poster.jpg', b); show(); schedule(); });
        show(); schedule();
      }),
      media('الموسيقى (MP3)', 'music', 'audio/*', 'تبدأ مع أول نقرة على الغلاف. تأكد من أن لديك حق استخدامها.', function (f, show) {
        putFile('music', 'media/music.' + (ext(f.name) || 'mp3'), f); state.cfg.media.musicEnabled = true; show(); schedule();
      }),
      check('تشغيل الموسيقى', 'media.musicEnabled'),
      num('مستوى الصوت (0.1 – 1)', 'media.musicVolume', 0.1, 1, 0.05),
      coverSoundBox()
    ]));
    return F;
  }

  /* ---------- ZIP (store only) ---------- */
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(entries) { // entries: [{name, data:Uint8Array}]
    var enc = new TextEncoder(), parts = [], cd = [], off = 0, d = new Date();
    var dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
    entries.forEach(function (e) {
      var nm = enc.encode(e.name), crc = crc32(e.data), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
      h.setUint32(14, crc, true); h.setUint32(18, e.data.length, true); h.setUint32(22, e.data.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, nm, e.data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true);
      c.setUint32(16, crc, true); c.setUint32(20, e.data.length, true); c.setUint32(24, e.data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      cd.push(c.buffer, nm);
      off += 30 + nm.length + e.data.length;
    });
    var cdLen = cd.reduce(function (a, b) { return a + b.byteLength; }, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, cdLen, true); end.setUint32(16, off, true);
    return new Blob(parts.concat(cd, [end.buffer]), { type: 'application/zip' });
  }
  function blobBytes(b) { return b.arrayBuffer().then(function (a) { return new Uint8Array(a); }); }
  function strBytes(s) { return new TextEncoder().encode(s); }
  function download(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  /* ---------- export ---------- */
  function names(c) { return c.hero.name1 + (c.hero.name2 ? ' ' + c.hero.connector + ' ' + c.hero.name2 : ''); }
  function dateLabel(c) {
    if (c.hero.dateText) return c.hero.dateText;
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(c.event.start || ''); return m ? m[3] + ' · ' + m[2] + ' · ' + m[1] : '';
  }
  function loadImg(src) { return new Promise(function (res) { var i = new Image(); i.crossOrigin = 'anonymous'; i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = viaSite(src); }); }
  /* Link-preview image: the middle band of the cover (full width, 1200x630) with the title at the bottom,
     the same look as the hand-built /invites/kamal preview. Falls back to the page background, then plain paper. */
  function makeOg(c, coverSrc) {
    return Promise.all([loadImg(coverSrc), (document.fonts && document.fonts.load ? Promise.all([document.fonts.load('700 80px Amiri')]).catch(function () { }) : Promise.resolve())]).then(function (r) {
      var W = 1200, H = 630, cv = document.createElement('canvas'); cv.width = W; cv.height = H; var x = cv.getContext('2d'), img = r[0];
      x.fillStyle = c.theme.paper; x.fillRect(0, 0, W, H);
      if (img) {
        /* cover-fit by width, then show the vertical middle of it (a landscape cover simply fills the frame) */
        var s = Math.max(W / img.width, H / img.height), w = img.width * s, h = img.height * s;
        x.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      }
      var title = c.meta.title || ((c.hero.occasion ? c.hero.occasion + ' ' : '') + names(c)).trim();
      if (title) {
        var g = x.createLinearGradient(0, H - 190, 0, H); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.45, c.theme.paper); g.addColorStop(1, c.theme.paper);
        x.fillStyle = g; x.fillRect(0, H - 190, W, 190);
        x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillStyle = c.theme.olive; var fs = 72; x.font = '700 ' + fs + 'px Amiri, serif';
        while (x.measureText(title).width > W - 160 && fs > 36) { fs -= 4; x.font = '700 ' + fs + 'px Amiri, serif'; }
        x.fillText(title, W / 2, H - 62);
      }
      return new Promise(function (res) { cv.toBlob(res, 'image/jpeg', 0.86); });
    });
  }
  function indexHtml(c, slug) {
    var title = c.meta.title || ((c.hero.occasion ? c.hero.occasion + ' ' : '') + names(c)).trim() || 'دعوة';
    var desc = c.meta.description || [dateLabel(c), c.location.venue].filter(Boolean).join(' · ') || title;
    var url = SITE + '/invites/' + slug, img = url + '/og-image.jpg';
    return '<!doctype html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' +
      '<title>' + esc(title) + '</title>\n<meta name="robots" content="noindex,nofollow">\n<meta name="description" content="' + esc(desc) + '">\n' +
      '<meta property="og:type" content="website">\n<meta property="og:title" content="' + esc(title) + '">\n<meta property="og:description" content="' + esc(desc) + '">\n' +
      '<meta property="og:image" content="' + img + '">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:url" content="' + url + '">\n' +
      '<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:image" content="' + img + '">\n' +
      '<style>html{color-scheme:light}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>\n' +
      '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Aref+Ruqaa:wght@400;700&family=Cinzel:wght@400;600&family=Katibeh&family=Lateef:wght@400;700&family=Reem+Kufi:wght@400;700&family=Mirza:wght@400;700&family=Scheherazade+New:wght@400;700&display=swap" rel="stylesheet">\n' +
      '<link rel="stylesheet" href="/invites/_template/invite.css">\n</head>\n<body>\n<noscript>يتطلب عرض الدعوة تفعيل JavaScript.</noscript>\n<script src="/invites/_template/invite.js"></script>\n</body>\n</html>\n';
  }
  function readme(slug) {
    return 'دعوة: ' + slug + '\n\nطريقة النشر:\n1) فكّ هذا الملف داخل المجلد public/invites/ في مستودع الموقع ليصبح المسار public/invites/' + slug + '/index.html\n' +
      '2) ارفع التغيير إلى GitHub (commit + push) وادمجه في الفرع الرئيسي.\n3) بعد نشر Vercel يعمل الرابط: ' + SITE + '/invites/' + slug + '\n\n' +
      'ملاحظات:\n- لا تحذف المجلد public/invites/_template فجميع الدعوات تعتمد عليه في التصميم.\n- لتعديل الدعوة لاحقاً عدّل ملف config.json أو افتحه في المنشئ (فتح إعدادات) ثم أعد التصدير.\n' +
      '- إن غيّرت الصورة بعد مشاركة الرابط، قد تحتاج واتساب وقتاً لتحديث المعاينة.\n';
  }
  function precheck() {
    var slug = state.slug;
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(slug)) { status('اسم الرابط غير صالح: استخدم حروفاً إنجليزية صغيرة وأرقاماً وشرطة (حرفان على الأقل).', true); $('form').querySelector('details').open = true; return null; }
    var c = clone(state.cfg), warns = [], m = c.media;
    if (/^\/invites\/_template\/media\/cover/.test(m.cover || '') && m.coverType === 'video') warns.push('غلاف الدعوة هو الفيديو التجريبي (يحمل أحرف R & Z). ارفع غلافاً خاصاً بالعميل أو اختر «بطاقة بسيطة».');
    if (!String(c.rsvp.whatsapp || '').replace(/\D/g, '') && c.rsvp.enabled) warns.push('لم تُدخل رقم واتساب: لن تصلك ردود الحضور.');
    if (!c.hero.name1) warns.push('الاسم الأول فارغ.');
    if (!c.event.start) warns.push('لم تحدد تاريخ الحفل.');
    if (c.hero.name1 === 'ريما' || c.hero.name1 === 'زياد') warns.push('ما زالت الأسماء التجريبية (ريما وزياد).');
    if (warns.length && !confirm('تنبيهات قبل المتابعة:\n\n• ' + warns.join('\n• ') + '\n\nهل تريد المتابعة؟')) return null;
    return c;
  }
  function exportZip() {
    var c = precheck(); if (!c) return;
    var slug = state.slug, m = c.media;
    status('جاري تجهيز الملفات…');
    var entries = [], jobs = [], bundled = {};
    c.stickers = (c.stickers || []).filter(function (s) {
      if (!s || !s.src) return false;
      if (files[s.src]) { var nm = s.src; jobs.push(blobBytes(files[nm]).then(function (b) { if (!bundled[nm]) { bundled[nm] = 1; entries.push({ name: slug + '/' + nm, data: b }); } })); return true; }
      return !/^media\//.test(s.src);
    });
    if (c.royal) c.royal.customFonts = (c.royal.customFonts || []).filter(function (f) {
      if (!f || !f.src) return false;
      if (files[f.src]) { var nm = f.src; jobs.push(blobBytes(files[nm]).then(function (b) { if (!bundled[nm]) { bundled[nm] = 1; entries.push({ name: slug + '/' + nm, data: b }); } })); return true; }
      return !/^media\//.test(f.src);
    });
    ['cover', 'coverPoster', 'bg', 'bgWebm', 'bgPoster', 'music', 'customFont'].forEach(function (k) {
      var v = m[k]; if (typeof v !== 'string' || !v) return;
      if (/^\/invites\/_template\/(media|templates)\//.test(v)) {
        var rel = 'media/' + v.split('/').pop();
        jobs.push(fetch(v).then(function (r) { if (!r.ok) throw new Error(v); return r.blob(); }).then(blobBytes).then(function (b) { if (!bundled[rel]) { bundled[rel] = 1; entries.push({ name: slug + '/' + rel, data: b }); } m[k] = rel; }));
      } else if (files[v]) {
        jobs.push(blobBytes(files[v]).then(function (b) { if (!bundled[v]) { bundled[v] = 1; entries.push({ name: slug + '/' + v, data: b }); } }));
      } else if (!/^https?:\/\//i.test(v)) m[k] = '';
    });
    /* every other picture the design uses (paper pieces, decoration, card frame ...) */
    eachString(c, function (v) {
      if (!/^media\//.test(v)) return v;
      if (!files[v]) return '';
      jobs.push(blobBytes(files[v]).then(function (b) { if (!bundled[v]) { bundled[v] = 1; entries.push({ name: slug + '/' + v, data: b }); } }));
      return v;
    });
    Promise.all(jobs).then(function () {
      var bgSrc = urls[state.cfg.media.coverPoster] || state.cfg.media.coverPoster || urls[state.cfg.media.bgPoster] || state.cfg.media.bgPoster;
      return makeOg(c, bgSrc);
    }).then(function (og) {
      return blobBytes(og).then(function (ob) {
        entries.push({ name: slug + '/og-image.jpg', data: ob });
        entries.push({ name: slug + '/index.html', data: strBytes(indexHtml(c, slug)) });
        entries.push({ name: slug + '/config.json', data: strBytes(JSON.stringify(c, null, 2) + '\n') });
        entries.push({ name: slug + '/README.txt', data: strBytes(readme(slug)) });
        entries.sort(function (a, b) { return a.name < b.name ? -1 : 1; });
        download(zip(entries), slug + '.zip');
        status('تم تنزيل ' + slug + '.zip — فكّه داخل public/invites/ (التفاصيل في README داخل الملف).');
      });
    }).catch(function (e) { status('فشل التصدير: ' + (e && e.message || e), true); });
  }

  /* ---------- save straight into the site (when hosted by the admin page) ---------- */
  function saveToSite() {
    var c = precheck(); if (!c) return;
    status('جاري الحفظ ورفع الملفات… قد يستغرق دقيقة');
    var up = {}, m = c.media;
    c.stickers = (c.stickers || []).filter(function (s) {
      if (!s || !s.src) return false;
      if (files[s.src]) { up[s.src] = files[s.src]; return true; }
      return !/^media\//.test(s.src);
    });
    if (c.royal) c.royal.customFonts = (c.royal.customFonts || []).filter(function (f) {
      if (!f || !f.src) return false;
      if (files[f.src]) { up[f.src] = files[f.src]; return true; }
      return !/^media\//.test(f.src);
    });
    ['cover', 'coverPoster', 'bg', 'bgWebm', 'bgPoster', 'music', 'customFont'].forEach(function (k) {
      var v = m[k]; if (!v) return;
      if (files[v]) up[v] = files[v]; else if (/^media\//.test(v)) m[k] = '';
    });
    eachString(c, function (v) {
      if (!/^media\//.test(v)) return v;
      if (files[v]) { up[v] = files[v]; return v; }
      return '';
    });
    var bgSrc = urls[state.cfg.media.coverPoster] || state.cfg.media.coverPoster || urls[state.cfg.media.bgPoster] || state.cfg.media.bgPoster;
    makeOg(c, bgSrc).then(function (og) {
      up['og-image.jpg'] = og; c.ogImage = 'og-image.jpg';
      var id = ++reqId; pending[id] = true;
      window.parent.postMessage({ type: 'zaytora-builder-save', requestId: id, slug: state.slug, title: c.meta.title || ((c.hero.occasion ? c.hero.occasion + ' ' : '') + names(c)).trim(), config: c, files: up }, location.origin);
    }).catch(function (e) { status('فشل التجهيز: ' + (e && e.message || e), true); });
  }
  $('btn-save-site').addEventListener('click', saveToSite);
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data) return;
    var d = e.data;
    if (d.type === 'zaytora-builder-host') {
      host = true; $('btn-save-site').hidden = false; $('btn-export').classList.remove('primary'); if (state.cfg) buildForm();
    } else if (d.type === 'zaytora-builder-load' && d.config) {
      Object.keys(files).forEach(function (k) { URL.revokeObjectURL(urls[k]); }); files = {}; urls = {};
      state.editing = d.slug || ''; applyCfg(d.slug || '', d.config); status('تم فتح الدعوة للتعديل.');
    } else if (d.type === 'zaytora-builder-saved' && pending[d.requestId]) {
      delete pending[d.requestId];
      if (d.ok) {
        Object.keys(files).forEach(function (k) { URL.revokeObjectURL(urls[k]); }); files = {}; urls = {};
        state.editing = d.slug; applyCfg(d.slug, d.config); status('تم حفظ الدعوة ✓ — الرابط: ' + SITE + '/invites/p/' + d.slug);
      } else status('تعذّر الحفظ: ' + (d.error || 'خطأ غير معروف'), true);
    }
  });

  /* ---------- config save / open / reset ---------- */
  function saveCfg() {
    var c = clone(state.cfg); Object.keys(c.media).forEach(function (k) { if (files[c.media[k]]) c.media[k] = c.media[k]; });
    download(new Blob([JSON.stringify({ slug: state.slug, config: c }, null, 2)], { type: 'application/json' }), (state.slug || 'invite') + '-settings.json');
    status('حُفظت الإعدادات. الصور والفيديو والموسيقى المرفوعة لا تُحفظ فيها، أعد رفعها عند الفتح.');
  }
  function applyCfg(slug, cfg) {
    state.slug = slug || ''; state.cfg = sanitize(deepMerge(clone(state.sample), cfg)); buildForm(); pushPreview(); saveDraft();
  }
  $('btn-export').addEventListener('click', exportZip);
  $('btn-save-cfg').addEventListener('click', saveCfg);
  $('btn-reset').addEventListener('click', function () {
    if (!confirm('بدء دعوة جديدة؟ ستُمسح التعديلات الحالية.')) return;
    Object.keys(files).forEach(function (k) { URL.revokeObjectURL(urls[k]); }); files = {}; urls = {};
    state.editing = ''; /* a new invitation has no locked link, even after editing or saving another one */
    if ($('tpl')) { $('tpl').value = 'base'; $('tpl').dataset.cur = 'base'; }
    applyCfg('', clone(state.sample)); status('');
  });
  $('file-cfg').addEventListener('change', function (e) {
    var f = e.target.files[0]; if (!f) return;
    f.text().then(function (t) { var j = JSON.parse(t); applyCfg(j.slug || '', j.config || j); status('تم فتح الإعدادات. أعد رفع الوسائط إن لزم.'); }).catch(function () { status('ملف الإعدادات غير صالح.', true); });
    e.target.value = '';
  });

  /* ---------- ready-made templates ---------- */
  var TEMPLATES = [
    ['base', 'القالب الأساسي (الأوراق الممزقة)', TPL + 'config.json'],
    ['ivory-rose', 'قالب الورد العاجي: ظرف فيديو + غلاف فيديو + بطاقات عاجية (عبدالرحمن وفاطمة)', TPL + 'templates/ivory-rose/config.json'],
    ['ruby', 'قالب الياقوت: غلاف فيديو + لمعان باللمس + ظرف دانتيل + تقويم + ألوان اللباس + تأكيد حضور (كل شيء قابل للتعديل)', TPL + 'templates/ruby/config.json'],
    ['royal-swans', 'القالب الملكي: الغلاف بالختم + الورق الفارغ بالأعمدة + البجع (نسخة من دعوة محمد ومنار)', TPL + 'templates/royal-swans/config.json']
  ];
  (function () {
    var s = $('tpl'); if (!s) return;
    TEMPLATES.forEach(function (t) { s.appendChild(el('option', { value: t[0], text: t[1] })); });
    s.dataset.cur = s.value;
    s.addEventListener('change', function () {
      var t = TEMPLATES.filter(function (x) { return x[0] === s.value; })[0];
      if (!t) return;
      if (!confirm('تحميل القالب «' + t[1] + '»؟ ستُمسح التعديلات الحالية على هذه الدعوة.')) { s.value = s.dataset.cur; return; }
      fetch(t[2], { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (cfg) {
        Object.keys(files).forEach(function (k) { URL.revokeObjectURL(urls[k]); }); files = {}; urls = {};
        state.editing = ''; applyCfg('', cfg); s.dataset.cur = s.value; status('تم تحميل القالب. عدّل الأسماء والتفاصيل ثم احفظ.');
      }).catch(function () { s.value = s.dataset.cur; status('تعذّر تحميل القالب.', true); });
    });
  })();

  /* ---------- init ---------- */
  fetch(TPL + 'config.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (sample) {
    state.sample = sample;
    var draft = null; try { draft = JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch (e) { /* ignore */ }
    if (draft && draft.cfg) { state.slug = draft.slug || ''; state.cfg = sanitize(deepMerge(clone(sample), draft.cfg)); } else { state.cfg = clone(sample); }
    buildForm(); pushPreview();
    /* Ask the hosting admin page to send the invitation being edited. The host page may not be listening yet when the
       builder finishes loading (a cached builder starts fast), so the greeting is repeated until the host answers. */
    if (window.parent !== window) {
      var hello = function () { window.parent.postMessage({ type: 'zaytora-builder-hello' }, location.origin); }, tries = 0;
      hello();
      var helloTimer = setInterval(function () { if (host || ++tries > 30) clearInterval(helloTimer); else hello(); }, 400);
    }
  }).catch(function () { status('تعذّر تحميل النموذج.', true); });
})();
