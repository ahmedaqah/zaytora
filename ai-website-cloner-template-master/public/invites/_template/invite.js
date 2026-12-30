/* ZAYTORA private invitation renderer.
   One shared script for every hand-built invitation: the page only carries its <head> (title and
   link-preview tags) and loads this file; every text, date, colour, image, video and song comes from
   the invitation's own config.json (see /admin/invite-builder). In the builder's preview the config
   arrives by postMessage instead (?preview=1). */
(function () {
  'use strict';

  var SELF_V = (function () { var sc = document.currentScript, m = sc && /[?&]v=([^&]+)/.exec(sc.src || ''); return m ? m[1] : '1'; })();
  var TPL = '/invites/_template/';
  var PREVIEW = new URLSearchParams(location.search).get('preview') === '1';
  var BASE = location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');

  /* ---------- defaults (labels only; a config may override any of them) ---------- */
  var DEF = {
    meta: { title: '', description: '' },
    theme: { paper: '#f0e3d3', gold: '#a8832f', goldBright: '#c8a24a', olive: '#3b5233', brown: '#5b4636' },
    style: { nameScale: 1, textScale: 1 },
    media: {
      coverType: 'video', cover: '', coverPoster: '', bg: '', bgWebm: '', bgPoster: '',
      music: '', musicEnabled: true, musicVolume: 0.5, coverSound: false, coverVolume: 0.6, customFont: ''
    },
    ui: { coverHint: 'اضغط لفتح الدعوة', scrollHint: 'اسحب للأسفل', musicLabel: 'تشغيل أو إيقاف الموسيقى', ctaText: 'أعجبتك الدعوة؟ اصنع دعوتك الرقمية' },
    hero: {
      bismillah: '', eyebrow: '', name1: '', name2: '', connector: '&', occasion: '',
      dateText: '', dateDir: '', quote: '', verse: '', intro: '',
      witnesses: { enabled: false, title: 'الأشابين', name1: '', name2: '' }
    },
    event: { start: '', end: '', utcOffset: '+00:00' },
    countdown: { enabled: true, title: 'يبدأ الاحتفال بعد', labels: ['يوم', 'ساعة', 'دقيقة', 'ثانية'], style: 'classic', order: 'rtl', labelsLang: 'ar' },
    schedule: { enabled: true, title: 'موعد الحفل', tip: 'اضغط على أي فقرة لمعرفة التفاصيل', layout: 'timeline', roseMode: 'bullets', lineColor: '', roseImg: '', items: [] },
    location: { enabled: true, title: 'الموقع', venue: '', venueLang: '', venueEn: '', address: '', mapUrl: '', mapLabel: 'افتح الخريطة' },
    notes: { enabled: true, title: 'تعليمات خاصة', items: [] },
    rsvp: {
      enabled: true, title: 'تأكيد الحضور', intro: '', whatsapp: '', whatsapp2: '', maxGuests: 6, showGuests: true,
      nameLabel: 'الاسم', attendLabel: 'هل ستحضر؟', yesLabel: 'يشرفني الحضور', noLabel: 'أعتذر عن الحضور',
      guestsLabel: 'عدد الحضور', noteLabel: 'كلمة لأصحاب الدعوة (اختياري)', button: 'تأكيد عبر واتساب',
      mode: 'whatsapp', siteButton: 'تأكيد الحضور', showWishes: false, wishesTitle: 'التهاني والتبريكات', sendError: 'تعذّر إرسال ردك، حاول مرة أخرى.',
      nameError: 'اكتب اسمك أولاً.', thanksYes: 'شكراً {name}، سعدنا بتأكيدك.',
      thanksNo: 'شكراً {name}، سنفتقدك ونقدّر ردّك.', thanksHint: 'رسالتك جاهزة في واتساب، اضغط «إرسال» هناك لتصلنا.',
      openWhatsapp: 'افتح واتساب', messageHeader: 'تأكيد حضور — {occasion} {names}',
      msgName: 'الاسم', msgAttend: 'الحضور', msgYes: 'سأحضر', msgNo: 'أعتذر عن الحضور',
      msgGuests: 'عدد الحضور', msgNote: 'كلمة',
      hideTitle: false, hideIntro: false, hideName: false, hideAttendLabel: false, hideAttend: false, hideNote: false
    },
    bookReserve: {
      enabled: false, title: 'احجز نسختك', bookTitle: '', intro: '', img: '', maxCopies: 5,
      nameLabel: 'الاسم', phoneLabel: 'رقم الهاتف', copiesLabel: 'عدد النسخ', noteLabel: 'ملاحظة (اختياري)',
      button: 'تأكيد الحجز', nameError: 'اكتب اسمك أولاً.', sendError: 'تعذّر إرسال الطلب، حاول مرة أخرى.',
      thanks: 'شكراً {name}، تم تسجيل حجزك.'
    },
    pages: [],
    closing: { latin: '', text: '', sign: '', textScale: 1, textX: 0, textY: 0, card: { enabled: false, font: '', frame: '', letter: '', letterX: 50, letterY: 21.6, letterSize: 1, img: '', imgX: 50, imgY: 21.6, imgW: 22, name1: '', name2: '', amp: '&', date: '', color: '#a8832f', texts: [] } },
    footer: '',
    layout: { mode: 'classic', order: [] },
    royal: {
      bismillah: 'بسم الله الرحمن الرحيم', invite: '', middle: '',
      right: { title: 'السيد', father: '', rel: 'نجله', extra: '', name: '' },
      left: { title: 'السيد', father: '', rel: 'ابنته', extra: '', name: '' },
      showDate: true,
      fonts: { bismillah: 'katibeh', invite: 'amiri', middle: 'katibeh', titles: 'katibeh', father: 'katibeh', names: 'katibeh' },
      scales: { bismillah: 1, invite: 1, middle: 1, family: 1, names: 1 },
      colors: { text: '#4a3b30', names: '#2a1d15' },
      anim: { type: 'rise', duration: 1.8, gap: 0.55, delay: 0.5 },
      paperOpacity: 1, paperStyle: 'columns', customFonts: [], useImages: true, day: '', dayScale: 1, dayX: 0, dayY: 0, papers: {}, paperSets: [],
      customPaper: { top: '', mid: '', bot: '', t: 48.8, b: 46.5, mt: 54.7, padX: 18, padY: 17 },
      veil: { on: false, color: '#120608', top: 0.42, mid: 0.22, bot: 0.38 },
      deco: {
        enabled: false,
        mono: { on: true, kind: 'letter', letter: '', font: 'katibeh', color: '#a8832f', size: 1, src: '' },
        orn: { on: true, under: true, src: '' },
        swan: { on: true, w: 38, src: '' },
        secs: { countdown: true, schedule: true, location: true, notes: true, rsvp: true, closing: true }
      },
      fx: { strokeW: 0, strokeColor: '#ffffff', shadowType: 'none', shadowColor: '#000000', shadowSize: 6, shadowOpacity: 0.35 }
    },
    ivory: { namesLayout: '', dateLead: 'وذلك بمشيئة الله', weekday: '', hijri: '', detailsTitle: 'تفاصيل يوم الفرح', detailsSub: 'لا يتم الحفل بدونكم', venueLabel: 'مكان الحفل', banner: '', paperImg: '', showBanner: false, pages: [], stk: [] },
    stickers: []
  };

  /* font choices for the royal opening scene (keys are what the builder stores) */
  var FONTS = {
    katibeh: "'Katibeh','Aref Ruqaa','Amiri',serif",
    aref: "'Aref Ruqaa','Amiri',serif",
    amiri: "'Amiri','Georgia',serif",
    lateef: "'Lateef','Amiri',serif",
    scheherazade: "'Scheherazade New','Amiri',serif",
    mirza: "'Mirza','Amiri',serif",
    reem: "'Reem Kufi','Amiri',sans-serif",
    cinzel: "'Cinzel','Georgia',serif",
    cormorant: "'Cormorant Garamond','Georgia',serif",
    custom: "'ZInvCustom','Katibeh','Amiri',serif"
  };
  var ROYAL = false;
  /* personal link (?g=<code>): { code, maxGuests, response } from /invites/p/<slug>/guest/<code>, else null */
  var GUEST = null;
  function loadGuest(cb) {
    var code = new URLSearchParams(location.search).get('g');
    var m = /\/invites\/p\/([a-z0-9-]+)/.exec(location.pathname);
    if (PREVIEW || !code || !m || !/^[A-Za-z0-9]{6,32}$/.test(code)) { cb(); return; }
    var done = false, t = setTimeout(finish, 6000);
    function finish() { if (done) return; done = true; clearTimeout(t); cb(); }
    fetch('/invites/p/' + m[1] + '/guest/' + code, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.maxGuests > 0) GUEST = { code: code, maxGuests: Math.min(30, d.maxGuests), response: d.response || null }; finish(); })
      .catch(finish);
  }
  function fontOf(v) { if (/^cf:[\w-]+$/.test(v || '')) return "'ZF_" + v.slice(3) + "','Katibeh','Amiri',serif"; return FONTS[v] || FONTS.katibeh; }
  var CARD = {};

  var NOTE_ICONS = {
    'camera-off': '<path d="M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9z"/><circle cx="12" cy="12.5" r="3.6"/><path class="slash" d="M3 3 21 21"/>',
    home: '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    gift: '<path d="M20 12v9H4v-9"/><path d="M2 7h20v5H2z"/><path d="M12 21V7"/><path d="M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>',
    dress: '<path d="M8 3 3 7l3 3 2-1v12h8V9l2 1 3-3-5-4a4 4 0 0 1-8 0z"/>',
    info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6"/><path d="M12 7.5v.01"/>',
    car: '<path d="M5 16l1.5-6h11L19 16"/><path d="M3 16h18v3H3z"/><path d="M7 19v2"/><path d="M17 19v2"/><path d="M7.5 13.2h.01"/><path d="M16.5 13.2h.01"/>',
    heart: '<path d="M12 20.5C5 15 3 11.5 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5c0 3-2 6.5-9 12z"/>'
  };

  /* ---------- small helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function nl(s) { return esc(s).replace(/\r?\n/g, '<br>'); }
  /* click-to-edit (customer studio preview only, ?edit=1): editable texts carry data-ze=<config path>, plus the paths of their font / colour */
  var EDIT = false, LIVE = {};
  /* data-zs = style key (font / size / colour overrides, cfg.zs[key]) and is always written; the rest only while editing.
     ex.ask = a button / label: tapping asks the studio for its text instead of typing in place; ex.rel = comma list of other paths its controls show */
  function ZA(p, f, col, multi, ex) {
    var a = ' data-zs="' + String(p).replace(/\./g, '_') + '"';
    if (!EDIT) return a;
    return a + ' data-ze="' + p + '"' + (multi ? ' data-zm="' + multi + '"' : '') + (ex && ex.ask ? ' data-za="1"' : '') + (ex && ex.rel ? ' data-zr="' + ex.rel + '"' : '');
  }
  /* a picture the customer can replace: tapping it opens its controls in the studio (rel = other fields shown with it) */
  function ZI(p, rel) { return EDIT ? ' data-zi="' + p + '"' + (rel ? ' data-zr="' + rel + '"' : '') : ''; }
  /* links never navigate inside the editor: the address moves to data-href */
  function HREF(u) { return EDIT ? ' data-href="' + esc(u) + '"' : ' href="' + esc(u) + '"'; }
  /* per-text font / size / colour chosen by the customer (cfg.zs): applied on top of the look, in the final page too */
  function applyZs(c) {
    var Z = c && c.zs;
    if (!Z || typeof Z !== 'object') return;
    [].forEach.call(document.querySelectorAll('[data-zs]'), function (e) {
      var z = Z[e.getAttribute('data-zs')];
      if (!z || typeof z !== 'object') return;
      if (z.f && /^(cf:[\w-]+|[a-z]+)$/.test(z.f)) e.style.setProperty('font-family', fontOf(z.f), 'important');
      if (typeof z.c === 'string' && /^#[0-9a-fA-F]{6}$/.test(z.c)) e.style.setProperty('color', z.c, 'important');
      var sz = parseInt(z.s, 10);
      if (sz >= 50 && sz <= 250 && sz !== 100) e.style.zoom = String(sz / 100);
    });
  }
  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function merge(def, src) {
    var out = {};
    Object.keys(def).forEach(function (k) {
      var d = def[k], s = src ? src[k] : undefined;
      if (isObj(d)) out[k] = merge(d, isObj(s) ? s : {});
      else if (Array.isArray(d)) out[k] = Array.isArray(s) ? s : d.slice();
      else out[k] = (s === undefined || s === null) ? d : s;
    });
    // keep unknown keys the config carries (forward compatibility)
    if (src) Object.keys(src).forEach(function (k) { if (!(k in out)) out[k] = src[k]; });
    return out;
  }
  function hex2rgb(h) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(h || '').trim());
    if (!m) return null;
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) { return a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }); }
  function css(a) { return 'rgb(' + a.join(',') + ')'; }
  function resolve(v, def) {
    v = String(v || '').trim();
    if (!v) return def ? TPL + 'media/' + def : '';
    if (/^(https?:|blob:|data:|\/)/i.test(v)) return v;
    return BASE + v.replace(/^\.?\//, '');
  }
  function fmt(tpl, vars) {
    return String(tpl).replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
  }
  function parseStart(ev) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String((ev && ev.start) || ''));
    if (!m) return null;
    var off = /^[+-]\d{2}:\d{2}$/.test(ev.utcOffset || '') ? ev.utcOffset : '+00:00';
    var ms = Date.parse(m[1] + '-' + m[2] + '-' + m[3] + 'T' + (m[4] || '00') + ':' + (m[5] || '00') + ':00' + off);
    return { y: m[1], mo: m[2], d: m[3], ms: isNaN(ms) ? null : ms };
  }

  /* ---------- rendering ---------- */
  var live = { timers: [], unbind: [], aud: null };
  function teardown() {
    live.timers.forEach(function (t) { clearInterval(t); clearTimeout(t); });
    live.unbind.forEach(function (f) { try { f(); } catch (e) { /* ignore */ } });
    live.timers = []; live.unbind = [];
    if (live.aud) { try { live.aud.pause(); } catch (e) { /* ignore */ } live.aud = null; }
  }
  function on(el, ev, fn, opts) {
    el.addEventListener(ev, fn, opts);
    live.unbind.push(function () { el.removeEventListener(ev, fn, opts); });
  }
  function title(t, za) {
    return '<h2 class="title"><svg aria-hidden="true"><use href="#swirl"/></svg>' + (za ? '<span' + za + '>' + esc(t) + '</span>' : esc(t)) + '<svg aria-hidden="true"><use href="#swirl"/></svg></h2>' + decoUnder();
  }
  /* section decoration (royal mode, opt-in): monogram letter + ornament above, swan + ornament below, every piece switchable */
  var DECO = null;
  function decoImg(src, def) { return src ? resolve(src) : TPL + 'img/' + def; }
  function decoOn(key) { return !!(DECO && DECO.enabled && DECO.secs && DECO.secs[key] !== false); }
  function decoUnder() {
    if (!ROYAL || !DECO || !DECO.enabled || !DECO.orn || DECO.orn.on === false || DECO.orn.under === false) return '';
    return '<img class="dc-o2" src="' + esc(decoImg(DECO.orn.src, 'deco-orn.webp')) + '" alt="" draggable="false">';
  }
  function decoTop(key, firstLetter) {
    if (!ROYAL || !decoOn(key)) return '';
    var D = DECO, h = '';
    if (D.mono && D.mono.on !== false) {
      if (D.mono.kind === 'image' && D.mono.src) h += '<img class="dc-mi"' + ZI('royal.deco.mono.src', 'royal.deco.mono.letter') + ' src="' + esc(resolve(D.mono.src)) + '" alt="" draggable="false">';
      else {
        var L = String(D.mono.letter || firstLetter || '').trim().slice(0, 3);
        if (L) h += '<span class="dc-m"' + ZA('royal.deco.mono.letter', null, null, 0, { rel: 'royal.deco.mono.src' }) + ' style="font-family:' + fontOf(D.mono.font) + ';color:' + (hex2rgb(D.mono.color) ? D.mono.color : '#a8832f') + ';font-size:calc(' + (18 * num(D.mono.size, 1, 0.4, 2.5)).toFixed(2) + 'cqw)">' + esc(L) + '</span>';
      }
    }
    if (D.orn && D.orn.on !== false) h += '<img class="dc-o" src="' + esc(decoImg(D.orn.src, 'deco-orn.webp')) + '" alt="" draggable="false">';
    return h ? '<div class="dc dc-top" aria-hidden="true">' + h + '</div>' : '';
  }
  function decoBottom(key) {
    if (!ROYAL || !decoOn(key)) return '';
    var D = DECO, h = '';
    if (D.swan && D.swan.on !== false) h += '<img class="dc-s" src="' + esc(decoImg(D.swan.src, 'deco-swan.webp')) + '" alt="" draggable="false" style="width:' + num(D.swan.w, 38, 8, 90) + 'cqw">';
    if (D.orn && D.orn.on !== false) h += '<img class="dc-o" src="' + esc(decoImg(D.orn.src, 'deco-orn.webp')) + '" alt="" draggable="false">';
    return h ? '<div class="dc dc-bot" aria-hidden="true">' + h + '</div>' : '';
  }
  function fl(cls, img, w, h) {
    if (ROYAL) return '';
    return '<img class="fl ' + cls + '" src="' + TPL + 'img/' + img + '" alt="" width="' + w + '" height="' + h + '">';
  }

  function applyTheme(t) {
    var r = document.documentElement.style;
    var paper = hex2rgb(t.paper), gold = hex2rgb(t.gold), gb = hex2rgb(t.goldBright), ol = hex2rgb(t.olive), br = hex2rgb(t.brown);
    if (paper) { r.setProperty('--paper', t.paper); r.setProperty('--pp', paper.join(',')); }
    if (gold) { r.setProperty('--gold', t.gold); r.setProperty('--gd', gold.join(',')); }
    if (gb) { r.setProperty('--gold-bright', t.goldBright); r.setProperty('--gb', gb.join(',')); r.setProperty('--goldlt', css(mix(gb, [255, 255, 255], 0.28))); }
    if (ol) { r.setProperty('--olive', t.olive); r.setProperty('--ol', ol.join(',')); r.setProperty('--btn1', css(mix(ol, [160, 190, 90], 0.45))); }
    if (br) r.setProperty('--brown', t.brown);
  }

  /* font size: 1 = the designed size; names and texts scale separately (CSS reads --ns / --ts) */
  function applyScale(st) {
    var r = document.documentElement.style;
    function k(v, lo, hi) { v = parseFloat(v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 1; }
    st = st || {};
    r.setProperty('--ns', String(k(st.nameScale, 0.6, 1.6)));
    r.setProperty('--ts', String(k(st.textScale, 0.7, 1.5)));
  }

  function num(v, d, lo, hi) { v = parseFloat(v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; }
  function wings(t, za) { return '<span class="r-w"><svg aria-hidden="true"><use href="#rwing"/></svg><span' + (za || '') + '>' + esc(t) + '</span><svg aria-hidden="true"><use href="#rwing"/></svg></span>'; }
  /* stickers: free images / GIFs / transparent PNGs / short videos placed by percentage inside the scene or the paper sheet */
  function stickersHtml(list, anchor, only) { /* only: 'old' = just the older %-positioned stickers, 'front'/'back' = just the new width-based ones of that layer */
    return list.map(function (s, i) {
      if (!s || !s.src || (s.anchor === 'page' ? 'page' : 'scene') !== anchor) return '';
      if (only === 'old' ? s.u === 2 : only ? (s.u !== 2 || (s.layer === 'back' ? 'back' : 'front') !== only) : false) return '';
      var url = resolve(s.src); if (!url) return '';
      /* u:2 (stickers added from now on): position measured in the same width-based unit as the size (cqw), so it stays put on every screen.
         x = 0..100 across the content width; y = offset from the centre of the opening scene, or from the top of the paper. Older stickers keep the old % maths. */
      var fx2 = s.u === 2, pos = fx2
        ? 'left:calc(50% + ' + (num(s.x, 50, -30, 130) - 50) + 'cqw);top:' + (anchor === 'scene' ? 'calc(' + (document.body.classList.contains('ivory') ? '38cqw' : '50%') + ' + ' + num(s.y, -80, -400, 400) + 'cqw)' : num(s.y, 20, -60, 4000) + 'cqw')
        : 'left:' + num(s.x, 50, -30, 130) + '%;top:' + num(s.y, 20, -30, 130) + '%';
      var st = pos + ';width:' + num(s.w, 30, 3, 200) + 'cqw;opacity:' + num(s.op, 1, 0.05, 1) +
        ';--rot:' + num(s.rot, 0, -180, 180) + 'deg;z-index:' + (s.layer === 'back' ? 1 : 3);
      var inner = s.kind === 'video'
        ? '<video src="' + esc(url) + '" autoplay muted loop playsinline preload="auto"></video>'
        : '<img src="' + esc(url) + '" alt="" draggable="false">';
      return '<div class="stk' + (s.float ? ' flo' : '') + '" data-i="' + i + '" data-a="' + anchor + '"' + (fx2 ? ' data-u="2"' : '') + (fx2 && anchor === 'page' && /^[a-z]{3,12}$/.test(s.sec || '') ? ' data-sec="' + s.sec + '" data-y="' + num(s.y, 20, -400, 4000) + '"' + (s.rel ? ' data-rel="1"' : '') : '') + ' style="' + st + '">' + inner + '</div>';
    }).join('');
  }
  function fontCss(M, list) {
    function face(fam, src) {
      var u = resolve(src); if (!u) return '';
      return '@font-face{font-family:"' + fam + '";src:url("' + u.replace(/["\\\n]/g, '') + '");font-display:swap}';
    }
    var css = face('ZInvCustom', M.customFont);
    (Array.isArray(list) ? list : []).forEach(function (f) { if (f && /^[\w-]+$/.test(f.id || '')) css += face('ZF_' + f.id, f.src); });
    return css ? '<style>' + css + '</style>' : '';
  }
  /* outline + shadow for the opening scene's texts */
  function fxVars(fx) {
    fx = fx || {};
    var w = num(fx.strokeW, 0, 0, 10), S = num(fx.shadowSize, 6, 0, 30), ty = fx.shadowType || 'none';
    var rgb = hex2rgb(fx.shadowColor) || [0, 0, 0], col = 'rgba(' + rgb.join(',') + ',' + num(fx.shadowOpacity, 0.35, 0, 1) + ')';
    var sh = 'none';
    if (S > 0) {
      if (ty === 'soft') sh = '0 ' + (S * 0.3) + 'px ' + S + 'px ' + col;
      else if (ty === 'glow') sh = '0 0 ' + S + 'px ' + col + ',0 0 ' + (S * 2) + 'px ' + col;
      else if (ty === 'hard') sh = (S * 0.3) + 'px ' + (S * 0.3) + 'px 0 ' + col;
      else if (ty === 'double') sh = (S * 0.25) + 'px ' + (S * 0.25) + 'px 0 ' + col + ',' + (S * 0.6) + 'px ' + (S * 0.6) + 'px ' + (S * 0.4) + 'px ' + col;
      else if (ty === 'long') { var a = []; for (var i = 1; i <= Math.round(S); i++) a.push(i * 0.5 + 'px ' + i * 0.5 + 'px 0 ' + col); sh = a.join(','); }
    }
    return ';--fx-sh:' + sh + ';--fx-w:' + w + 'px;--fx-c:' + (hex2rgb(fx.strokeColor) ? fx.strokeColor : '#ffffff');
  }
  function sceneHtml(c, dateText, names) {
    var R = c.royal, H = c.hero, F = R.fonts || {}, SC = R.scales || {}, CO = R.colors || {}, A = R.anim || {};
    var types = ['rise', 'fade', 'drop', 'zoom', 'blur', 'slide'];
    var ty = types.indexOf(A.type) >= 0 ? A.type : 'rise';
    function ff(k) { var v = F[k]; if (/^cf:[\w-]+$/.test(v || '')) return "'ZF_" + v.slice(3) + "','Katibeh','Amiri',serif"; return FONTS[v] || FONTS.katibeh; }
    var vars = '--f-b:' + ff('bismillah') + ';--f-i:' + ff('invite') + ';--f-m:' + ff('middle') + ';--f-t:' + ff('titles') + ';--f-f:' + ff('father') + ';--f-n:' + ff('names') +
      ';--sb:' + num(SC.bismillah, 1, 0.5, 1.8) + ';--si:' + num(SC.invite, 1, 0.5, 1.8) + ';--sm:' + num(SC.middle, 1, 0.5, 1.8) + ';--sf:' + num(SC.family, 1, 0.5, 1.8) + ';--sn:' + num(SC.names, 1, 0.5, 1.8) +
      ';--r-text:' + (hex2rgb(CO.text) ? CO.text : '#4a3b30') + ';--r-names:' + (hex2rgb(CO.names) ? CO.names : '#2a1d15') +
      fxVars(R.fx) + ';--ad:' + num(A.duration, 1.8, 0.3, 6) + 's;--rg:' + num(A.gap, 0.55, 0, 3) + 's;--rd:' + num(A.delay, 0.5, 0, 6) + 's';
    var i = 0;
    function el(cls, inner, tag, za) { var n = i++; return '<' + (tag || 'p') + ' class="r-el ' + cls + '"' + (za || '') + ' style="--i:' + n + '">' + inner + '</' + (tag || 'p') + '>'; }
    /* the two family columns share one grid: every row (title, father, ornament, [middle text], relation, extra, name)
       lines up across both columns, and the middle text pushes everything under it down together */
    function fam() {
      var D = [R.right || {}, R.left || {}], cls = ['rc-r', 'rc-l'], fb = [H.name1, H.name2], idx = [i++, i++], P = ['royal.right.', 'royal.left.'];
      function row(fn, extra) {
        return D.map(function (d, k) { return '<div class="r-el r-c ' + cls[k] + (extra || '') + '" style="--i:' + idx[k] + '">' + fn(d, k) + '</div>'; }).join('');
      }
      var g = row(function (d, k) { return d.title ? '<p class="r-t">' + wings(d.title, ZA(P[k] + 'title', 'royal.fonts.titles', 'royal.colors.text')) + '</p>' : ''; });
      g += row(function (d, k) { return d.father ? '<p class="r-f"' + ZA(P[k] + 'father', 'royal.fonts.father', 'royal.colors.text', 1) + '>' + nl(d.father) + '</p>' : ''; });
      g += row(function () { return '<svg class="r-orn" aria-hidden="true"><use href="#rorn"/></svg>'; });
      if (R.middle) g += '<div class="r-el r-mid" style="--i:' + (i++) + '"><p class="r-m"' + ZA('royal.middle', 'royal.fonts.middle', 'royal.colors.text', 1) + '>' + nl(R.middle) + '</p></div>';
      g += row(function (d, k) { return d.rel ? '<p class="r-t r-rel">' + wings(d.rel, ZA(P[k] + 'rel', 'royal.fonts.titles', 'royal.colors.text')) + '</p>' : ''; });
      if (D[0].extra || D[1].extra) g += row(function (d, k) { return d.extra ? '<p class="r-x"' + ZA(P[k] + 'extra', null, 'royal.colors.text', 1) + '>' + nl(d.extra) + '</p>' : ''; });
      g += row(function (d, k) { return '<p class="r-n"' + ZA(P[k] + 'name', 'royal.fonts.names', 'royal.colors.names') + '>' + esc(d.name || fb[k]) + '</p>'; });
      return '<div class="r-fam">' + g + '</div>';
    }
    var h = '<section class="r-scene an-' + ty + '" id="rscene" style="' + vars + '">' + stickersHtml(c.stickers, 'scene') + '<div class="r-sc">';
    if (R.bismillah) h += el('r-bis', nl(R.bismillah), undefined, ZA('royal.bismillah', 'royal.fonts.bismillah', 'royal.colors.text', 1));
    if (R.invite) h += el('r-inv', nl(R.invite), undefined, ZA('royal.invite', 'royal.fonts.invite', 'royal.colors.text', 1));
    h += fam();
    h += witHtml(H.witnesses, i++, '', undefined, witX(R, function (k) { return ff(k); }, hex2rgb(CO.text) ? CO.text : '#4a3b30', hex2rgb(CO.names) ? CO.names : '#2a1d15'));
    if (R.showDate !== false && dateText) h += el('r-date', esc(dateText), undefined, ZA('hero.dateText')).replace('<p class=', '<p' + (c.hero && c.hero.dateDir === 'ltr' ? ' dir="ltr"' : '') + ' class=').replace('style="', 'style="' + (c.hero && c.hero.dateDir === 'ltr' ? 'unicode-bidi:isolate;direction:ltr;' : ''));
    return h + '</div></section>';
  }
  function layers() {
    if (CARD.custom) {
      var P = CARD.custom, bg = function (u) { return u ? ' style="background-image:url(\'' + esc(resolve(u)).replace(/'/g, '%27') + '\')"' : ''; };
      return '<div class="rl rl-p" aria-hidden="true"><i class="t"' + bg(P.top) + '></i><i class="m"' + bg(P.mid) + '></i><i class="b"' + bg(P.bot) + '></i></div>';
    }
    return ['rl-p', 'rl-f'].map(function (cls) { return '<div class="rl ' + cls + '" aria-hidden="true"><i class="t"></i><i class="m"></i><i class="b"></i></div>'; }).join('');
  }
  /* programme as a horizontal swipe row (schedule.layout = 'slider'): icon, time and title in columns */
  var SCHED_ICONS = {
    heart: NOTE_ICONS.heart,
    welcome: '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    dinner: '<path d="M7 3v8a2 2 0 0 0 2 2v8"/><path d="M5 3v6"/><path d="M9 3v6"/><path d="M17 21V3c-2.5 1.5-3.5 4.5-3.5 8H17"/>',
    ceremony: '<circle cx="9" cy="14" r="5.5"/><circle cx="15" cy="14" r="5.5"/><path d="M7.5 6.5 9 4l1.5 2.5"/>',
    crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    cake: '<path d="M4 21h16v-8H4z"/><path d="M4 16c2 1.5 4 1.5 8 0s6-1.5 8 0"/><path d="M12 13V9"/><path d="M12 6.5c1-1.2 1-2 0-3-1 1-1 1.8 0 3z"/>',
    camera: '<path d="M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9z"/><circle cx="12" cy="12.5" r="3.6"/>',
    car: NOTE_ICONS.car,
    gift: NOTE_ICONS.gift,
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'
  };
  /* programme / notes items: the position in the saved list is the editing path (schedule.items.N.title ...) */
  function SA(c, it, k) { var i = c.schedule.items.indexOf(it); return i < 0 ? '' : ZA('schedule.items.' + i + '.' + k, null, null, k === 'detail' ? 1 : 0, { ask: 1 }); }
  function NA(c, n) { var i = c.notes.items.indexOf(n); return i < 0 ? '' : ZA('notes.items.' + i + '.text', null, null, 1, { ask: 1 }); }
  function schedSlider(c, items) {
    var S = c.schedule;
    return '<div class="hs" dir="rtl"' + tlStyle(S) + '><div class="hs-track" tabindex="0" role="list">' + items.map(function (it) {
      return '<div class="hs-i" role="listitem"><svg viewBox="0 0 24 24" aria-hidden="true">' + (SCHED_ICONS[it.icon] || SCHED_ICONS.heart) + '</svg>' +
        (it.time ? '<span class="hs-t">' + esc(it.time) + '</span>' : '') + '<span class="hs-n">' + esc(it.title) + '</span>' +
        (it.detail ? '<span class="hs-d">' + nl(it.detail) + '</span>' : '') + '</div>';
    }).join('') + '</div></div>';
  }
  var SCHED_SLIDER = function (c) { return c.schedule && c.schedule.layout === 'slider'; };
  /* programme timeline: colour of the sliding line and a picture replacing the rose (schedule.lineColor / roseImg) */
  function tlStyle(S) {
    var v = '';
    if (hex2rgb(S.lineColor)) v += '--tl-line:' + S.lineColor + ';';
    var u = S.roseImg ? resolve(S.roseImg) : '';
    if (u) v += "--tl-rose:url('" + esc(u).replace(/'/g, '%27') + "');";
    return v ? ' style="' + v + '"' : '';
  }
  /* first card date: 'ltr' = read from left to right (day on the left), otherwise untouched */
  function dateDir(c) { return c.hero && c.hero.dateDir === 'ltr' ? ' dir="ltr" style="unicode-bidi:isolate;direction:ltr"' : ''; }
  /* order of the sections after the first card (layout.order); anything missing keeps its usual place after the listed ones */
  var SEC_KEYS = ['countdown', 'details', 'schedule', 'location', 'notes', 'book', 'rsvp', 'closing'];
  function secOrder(c) {
    var o = (c.layout && Array.isArray(c.layout.order) ? c.layout.order : []).filter(function (k, i, a) { return SEC_KEYS.indexOf(k) >= 0 && a.indexOf(k) === i; });
    SEC_KEYS.forEach(function (k) { if (o.indexOf(k) < 0) o.push(k); });
    return o;
  }
  /* countdown look (countdown.style): 'classic' = untouched markup, the others only add a class */
  function cdClass(c) {
    var s = c.countdown && c.countdown.style;
    return (['boxes', 'circles', 'minimal', 'flip'].indexOf(s) >= 0 ? ' cs-' + s : '') + (c.countdown && c.countdown.order === 'ltr' ? ' cd-ltr' : '');
  }
  /* countdown.labelsLang = 'en' shows Days / Hours / Minutes / Seconds; otherwise the saved (Arabic) labels */
  function cdLabels(c) { return c.countdown && c.countdown.labelsLang === 'en' ? ['Days', 'Hours', 'Minutes', 'Seconds'] : c.countdown.labels; }
  /* extra uploaded papers (royal.paperSets): chosen per section with the value 'p1', 'p2' ... */
  var PAPER_SETS = [], PAPER_OP = 1;
  function paperSet(v) { var m = /^p(\d+)$/.exec(v || ''), P = m && PAPER_SETS[+m[1] - 1]; return P && P.top && P.bot ? P : null; }
  function paperStyle(R) {
    var st = ['columns', 'rose', 'gold', 'blank', 'custom'].indexOf(R.paperStyle) >= 0 ? R.paperStyle : 'columns';
    var P = R.customPaper || {};
    if (st === 'custom' && !(P.top && P.bot)) st = 'blank'; /* no paper uploaded yet: fall back to the blank one */
    return st;
  }
  function sheetOpen(c) {
    var R = c.royal, st = paperStyle(R), v = '--rpo:' + num(R.paperOpacity, 1, 0.1, 1);
    /* "columns" = one long continuous sheet; "rose" / "gold" = every section on its own card */
    if (st === 'columns') return '<div class="r-sheet rs-columns" style="' + v + '">' + layers() + stickersHtml(c.stickers, 'page') + '<div class="r-in">';
    if (st === 'custom') {
      var P = R.customPaper;
      v += ';--t:' + num(P.t, 48.8, 5, 150) + 'cqw;--b:' + num(P.b, 46.5, 5, 150) + 'cqw;--mt:' + num(P.mt, 54.7, 3, 300) + 'cqw;--px:' + num(P.padX, 18, 4, 40) + 'cqw;--py:' + num(P.padY, 17, 4, 50) + 'cqw';
    }
    return '<div class="r-cards rs-' + st + '" style="' + v + '">' + stickersHtml(c.stickers, 'page');
  }
  function sheetClose(c) { return paperStyle(c.royal) === 'columns' ? '</div></div>' : '</div>'; }
  function cardify(html) {
    return html.replace(/<section class="rsec"[\s\S]*?<\/section>/g, function (m) { return '<div class="r-card">' + layers() + '<div class="r-cin">' + m + '</div></div>'; });
  }


  /* RSVP form fields: every element can be hidden on its own (rsvp.hide*). With nothing hidden the markup is the original. */
  /* book-copy reservation section (bookReserve.enabled, off by default): a small form whose requests are kept on the site */
  function bookInner(c) {
    var B = c.bookReserve, max = Math.max(1, Math.min(20, parseInt(B.maxCopies, 10) || 5)), opt = '';
    for (var i = 1; i <= max; i++) opt += '<option>' + i + '</option>';
    return (B.img ? '<img class="bk-img" src="' + esc(resolve(B.img)) + '" alt="" draggable="false" style="display:block;max-width:60%;max-height:240px;margin:0 auto 14px;border-radius:6px;box-shadow:0 6px 18px rgba(0,0,0,.25)">' : '') +
      (B.bookTitle ? '<p class="venue" style="text-align:center">' + esc(B.bookTitle) + '</p>' : '') +
      (B.intro ? '<p class="note">' + nl(B.intro) + '</p>' : '') +
      '<form id="bookres" novalidate>' +
      '<div><label for="bk-name">' + esc(B.nameLabel) + '</label><input type="text" id="bk-name" autocomplete="name" required></div>' +
      '<div><label for="bk-phone">' + esc(B.phoneLabel) + '</label><input type="tel" id="bk-phone" autocomplete="tel" inputmode="tel" dir="ltr"></div>' +
      '<div><label for="bk-copies">' + esc(B.copiesLabel) + '</label><select id="bk-copies">' + opt + '</select></div>' +
      '<div><label for="bk-note">' + esc(B.noteLabel) + '</label><textarea id="bk-note" rows="2"></textarea></div>' +
      '<button class="btn gold" type="submit" style="align-self:center">' + esc(B.button) + '</button>' +
      '<p id="bk-err" role="alert" style="color:#8a2b1a;text-align:center;font-size:17px" hidden>' + esc(B.nameError) + '</p></form>' +
      '<p class="thanks" id="bk-thanks" hidden></p>';
  }
  /* extra free pages for the royal / swans / classic looks (c.pages): title, text, picture, button, placed after a section */
  function xPageInner(p) {
    var img = p.img ? resolve(p.img) : '';
    return (img ? '<img class="ivpimg" alt="" src="' + esc(img) + '" style="display:block;max-width:100%;margin:0 auto 12px">' : '') +
      (p.sub ? '<p class="sub">' + esc(p.sub) + '</p>' : '') +
      (p.text ? '<p class="note">' + nl(p.text) + '</p>' : '') +
      (p.btnLabel && /^https?:\/\//i.test(p.btnUrl || '') ? '<a class="btn" href="' + esc(p.btnUrl) + '" target="_blank" rel="noopener">' + esc(p.btnLabel) + '</a>' : '');
  }
  function xPagesAfter(c, key, make) {
    return (Array.isArray(c.pages) ? c.pages : []).filter(function (p) { return p && (p.title || p.text || p.img) && (p.after || 'rsvp') === key; }).map(make).join('');
  }
  function rsvpFormHtml(R, opt) {
    var h = '';
    var site = R.mode === 'site';
    if (!R.hideName || site) h += '<div><label for="name"' + ZA('rsvp.nameLabel', null, null, 0, { ask: 1 }) + '>' + esc(R.nameLabel) + '</label><input type="text" id="name" name="name" autocomplete="name" required></div>';
    if (!R.hideAttend) {
      h += '<div>' + (R.hideAttendLabel ? '' : '<span class="lbl" id="att-l"' + ZA('rsvp.attendLabel', null, null, 0, { ask: 1 }) + '>' + esc(R.attendLabel) + '</span>') +
        '<div class="choice" role="radiogroup"' + (R.hideAttendLabel ? ' aria-label="' + esc(R.attendLabel) + '"' : ' aria-labelledby="att-l"') + '>' +
        '<input type="radio" name="att" id="yes" value="yes" checked><label for="yes"' + ZA('rsvp.yesLabel', null, null, 0, { ask: 1 }) + '>' + esc(R.yesLabel) + '</label>' +
        '<input type="radio" name="att" id="no" value="no"><label for="no"' + ZA('rsvp.noLabel', null, null, 0, { ask: 1 }) + '>' + esc(R.noLabel) + '</label></div></div>';
    }
    if (R.showGuests !== false) h += '<div id="guestsWrap"><label for="guests"' + ZA('rsvp.guestsLabel', null, null, 0, { ask: 1 }) + '>' + esc(R.guestsLabel) + '</label><select id="guests" name="guests">' + opt + '</select></div>';
    if (!R.hideNote) h += '<div><label for="msg"' + ZA('rsvp.noteLabel', null, null, 0, { ask: 1 }) + '>' + esc(R.noteLabel) + '</label><textarea id="msg" rows="3"></textarea></div>';
    return h + '<button class="btn gold" type="submit"' + (site ? '' : ZA('rsvp.button', null, null, 0, { ask: 1, rel: 'rsvp.whatsapp,rsvp.whatsapp2' })) + ' style="align-self:center">' + esc(site ? R.siteButton : R.button) + '</button>' +
      '<p id="err" role="alert" style="color:#8a2b1a;text-align:center;font-size:17px" hidden>' + esc(R.nameError) + '</p>';
  }
  /* closing text size / position (closing.textScale / textX / textY); undefined or default = untouched */
  function closingTx(CL) {
    var sc = num(CL.textScale, 1, 0.3, 3), x = num(CL.textX, 0, -100, 100), y = num(CL.textY, 0, -100, 100);
    return { on: sc !== 1 || x !== 0 || y !== 0, sc: sc, x: x, y: y };
  }

  /* the weekday above the date: size and exact position (dayScale / dayX / dayY); untouched when all are default */
  function dayStyle(R) {
    var sc = num(R.dayScale, 1, 0.4, 4), x = num(R.dayX, 0, -60, 60), y = num(R.dayY, 0, -40, 40);
    if (sc === 1 && x === 0 && y === 0) return '';
    return ' style="font-size:' + swPx(5 * sc) + (x || y ? ';transform:translate(' + swPx(x) + ',' + swPx(y) + ')' : '') + '"';
  }

  /* closing card: frame image + monogram letter, two Latin names, date. Names shrink as they get longer. */
  function cardHtml(K, FL, start, dateText, CLX) {
    var rgb = hex2rgb(K.color) || [168, 131, 47];
    var g = 'linear-gradient(180deg,' + css(mix(rgb, [255, 255, 255], 0.3)) + ',' + css(rgb) + ' 55%,' + css(mix(rgb, [0, 0, 0], 0.28)) + ')';
    var frame = K.frame ? resolve(K.frame) : TPL + 'img/card-frame.webp';
    var nameFont = K.font ? ';font-family:' + fontOf(K.font) : '';
    var ed = K.enabled === true;
    function nm(t, path) { var n = String(t || '').trim(); if (!n) return ''; var k = n.length <= 8 ? 1 : Math.max(0.5, 8 / n.length); return '<span class="cc-n"' + (ed ? ZA(path) : '') + ' style="--k:' + k.toFixed(3) + nameFont + '">' + esc(n) + '</span>'; }
    /* the top letter is optional (empty = none); it can also be a picture. Both can be moved and resized. */
    var L = String(K.letter || '').trim().slice(0, 3);
    var pos = function (x, y, dx, dy) { return 'left:' + num(x, dx, 0, 100) + '%;top:' + num(y, dy, 0, 100) + '%'; };
    var mono = L ? '<span class="cc-m" style="' + pos(K.letterX, K.letterY, 50, 21.6) + ';font-size:' + (34 * num(K.letterSize, 1, 0.3, 3)).toFixed(2) + 'cqw;font-family:' + fontOf((DECO && DECO.mono && DECO.mono.font) || 'katibeh') + '">' + esc(L) + '</span>' : '';
    if (K.img) mono += '<img class="cc-mi"' + (ed ? ' data-zi="closing.card.img"' : '') + ' src="' + esc(resolve(K.img)) + '" alt="" draggable="false" style="' + pos(K.imgX, K.imgY, 50, 21.6) + ';width:' + num(K.imgW, 22, 3, 100) + 'cqw">';
    var amp = (K.name1 && K.name2) ? '<span class="cc-amp">' + esc(K.amp || '&') + '</span>' : '';
    var d = String(K.date || '').trim();
    var T = closingTx(CLX || {});
    /* extra free texts on the card (closing.card.texts): own colour, font, size and position */
    var extra = (Array.isArray(K.texts) ? K.texts : []).map(function (t) {
      if (!t || !String(t.text || '').trim()) return '';
      var col = hex2rgb(t.color) ? t.color : (K.color || '#a8832f');
      return '<span class="cc-t" style="left:' + num(t.x, 50, -20, 120) + '%;top:' + num(t.y, 70, -20, 120) + '%;font-size:' + (6 * num(t.size, 1, 0.3, 4)).toFixed(2) + 'cqw;color:' + col + (t.font ? ';font-family:' + fontOf(t.font) : '') + '">' + nl(t.text) + '</span>';
    }).join('');
    return '<div class="ccard" style="--cg:' + g + (T.on ? ';--ctx:' + T.x + 'cqw;--cty:' + T.y + 'cqw;--csc:' + T.sc : '') + '"><img class="cc-fr" src="' + esc(frame) + '" alt="" draggable="false">' + mono +
      '<div class="cc-names">' + nm(K.name1, 'closing.card.name1') + amp + nm(K.name2, 'closing.card.name2') + '</div>' + (d ? '<span class="cc-d"' + (ed ? ZA('closing.card.date') : '') + '>' + esc(d) + '</span>' : '') + extra + '</div>';
  }

  /* ===== "swans" look (layout.mode = 'swans'): a faithful rebuild of the original swan-lake invitation.
     The markup mirrors the reference design and swans.css carries its exact styling; every text, picture,
     colour and paper below is still read from the config so the builder can edit all of it. ===== */
  var SW = TPL + 'img/';
  function swansLook() { return document.body.classList.contains('swans'); }
  /* inner padding of a custom paper. It is applied on the paper itself, so "cqw" would resolve against the page instead of the paper (= the whole screen width)
     and squeeze the content on wide screens. Same value as before up to 520px wide screens (phones unchanged), capped at the real paper width above that. */
  function swPad(n) { return 'calc(' + (Math.round(n * 100) / 100) + ' * min(1svw, 5.2px))'; }
  /* the best men under the couple's names: a small title in the middle, then one name under the groom (right) and one under the
     bride (left). Off unless hero.witnesses.enabled is true; with both names empty nothing is drawn. */
  /* royal / swans: the best men have their own font, size and colour for the title and for the two names, plus a gap above.
     X = { t: title style, n: names style, vars: '--wst:..;--wsn:..', top: extra gap in cqw }; the block sits in the flow, so a
     larger size pushes what follows down (the paper grows) and nothing that is placed from the top of the page moves. */
  function witX(R, ffFn, tc0, nc0) {
    var F = R.fonts || {}, SC = R.scales || {}, CO = R.colors || {};
    return {
      t: 'font-family:' + ffFn(F.witTitle ? 'witTitle' : 'titles', 'katibeh') + ';color:' + (hex2rgb(CO.witTitle) ? CO.witTitle : tc0),
      n: 'font-family:' + ffFn(F.witNames ? 'witNames' : 'names', 'katibeh') + ';color:' + (hex2rgb(CO.witNames) ? CO.witNames : nc0),
      vars: '--wst:' + num(SC.witTitle, 1, 0.5, 2.5) + ';--wsn:' + num(SC.witNames, 1, 0.5, 2.5),
      top: num(R.witTop, 0, -5, 30)
    };
  }
  function witHtml(W, idx, style, cls, X) {
    if (!W || W.enabled !== true) return '';
    var a = String(W.name1 || '').trim(), b = String(W.name2 || '').trim();
    if (!a && !b) return '';
    var t = String(W.title === undefined || W.title === null ? '' : W.title).trim();
    return '<div class="wit ' + (cls === undefined ? 'r-el' : cls) + '" style="--i:' + idx + (style ? ';' + style : '') + (X ? ';' + X.vars + ';margin-top:calc(5cqw + ' + X.top + 'cqw)' : '') + '">' +
      (t ? '<p class="wit-t"' + ZA('hero.witnesses.title', X && 'royal.fonts.witTitle', X && 'royal.colors.witTitle') + (X ? ' style="' + X.t + '"' : '') + '>' + esc(t) + '</p>' : '') +
      '<div class="wit-r"><span class="wit-n"' + ZA('hero.witnesses.name1', X && 'royal.fonts.witNames', X && 'royal.colors.witNames') + (X ? ' style="' + X.n + '"' : '') + '>' + esc(a) + '</span><span class="wit-n"' + ZA('hero.witnesses.name2', X && 'royal.fonts.witNames', X && 'royal.colors.witNames') + (X ? ' style="' + X.n + '"' : '') + '>' + esc(b) + '</span></div></div>';
  }
  function swPx(n, d) { return (Math.round(n * 100) / 100) + (d || 'cqw'); }
  function swPiece(useImg, t, def, file, imgSt, txtSt, font, za) {
    t = String(t == null ? '' : t).trim(); if (!t) return '';
    if (useImg && t === def) return '<img class="cimg" src="' + SW + file + '" alt="' + esc(t) + '" style="' + imgSt + '" decoding="async">';
    return '<div' + (za || '') + ' style="font-family:' + font + ';' + txtSt + '">' + esc(t) + '</div>';
  }
  function swScene(c, dateText) {
    var R = c.royal, H = c.hero, F = R.fonts || {}, SC = R.scales || {}, CO = R.colors || {}, A = R.anim || {};
    var useImg = R.useImages !== false;
    var txt = hex2rgb(CO.text) ? CO.text : '#fbf3e6', nmc = hex2rgb(CO.names) ? CO.names : '#fbf3e6';
    var sb = num(SC.bismillah, 1, 0.5, 1.8), si = num(SC.invite, 1, 0.5, 1.8), sm = num(SC.middle, 1, 0.5, 1.8), sf = num(SC.family, 1, 0.5, 1.8), sn = num(SC.names, 1, 0.5, 1.8);
    function ff(k, d) { return fontOf(F[k] || d); }
    var h = '', bis = String(R.bismillah || '').trim();
    if (bis) {
      h += (useImg && bis === 'بسم الله الرحمن الرحيم')
        ? '<img class="cimg r-open a" style="--i:0;width:60cqw;margin-bottom:5cqw" src="' + SW + 'sw-bismillah.webp" alt="' + esc(bis) + '" decoding="async">'
        : '<div class="r-open a"' + ZA('royal.bismillah', 'royal.fonts.bismillah', 'royal.colors.text', 1) + ' style="--i:0;margin-bottom:5cqw;font-family:' + ff('bismillah', 'amiri') + ';font-size:' + swPx(8 * sb) + ';color:' + txt + '">' + nl(bis) + '</div>';
    }
    var lines = String(R.invite || '').split(/\r?\n/).filter(function (x) { return x.trim(); });
    if (lines.length) {
      h += '<div class="r-lines a" style="--i:1;margin-bottom:5cqw">' + lines.map(function (t, k) {
        var last = lines.length > 1 && k === lines.length - 1;
        return '<span' + ZA('royal.invite', 'royal.fonts.invite', 'royal.colors.text', 'j') + ' style="font-family:' + ff('invite', 'amiri') + ';font-weight:700;font-size:' + swPx((last ? 7.6 : 5.6) * si) + ';color:' + (last ? '#f1dcc0' : txt) + (last ? ';margin-top:3.5cqw' : '') + '">' + esc(t) + '</span>';
      }).join('') + '</div>';
    }
    var D = [R.right || {}, R.left || {}], side = ['r', 'l'], PS = ['royal.right.', 'royal.left.'], defRel = ['نجله', 'ابنته'], fb = [H.name1, H.name2], tf = ff('titles', 'katibeh');
    var cols = D.map(function (d, k) {
      return '<div class="r-col" style="flex:0 0 41cqw">' +
        swPiece(useImg, d.title, 'السيد', 'sw-sayyid-' + side[k] + '.webp', 'width:29.52cqw', 'font-size:' + swPx(5.4 * sf) + ';color:' + txt, tf, ZA(PS[k] + 'title', 'royal.fonts.titles', 'royal.colors.text')) +
        (d.father ? '<div' + ZA(PS[k] + 'father', 'royal.fonts.father', 'royal.colors.text', 1) + ' style="margin-top:1.2cqw;font-family:' + ff('father', 'katibeh') + ';font-size:' + swPx(7 * sf) + ';color:' + txt + ';line-height:1.35;overflow-wrap:anywhere">' + nl(d.father) + '</div>' : '') +
        '<img class="cimg" src="' + SW + 'sw-div-' + side[k] + '.webp" alt="" style="width:33.62cqw;margin-top:2cqw" decoding="async"></div>';
    }).join('');
    h += '<div class="r-cols a" style="--i:2;gap:2cqw">' + cols + '</div>';
    if (R.middle) h += '<div class="r-mid a"' + ZA('royal.middle', 'royal.fonts.middle', 'royal.colors.text', 1) + ' style="--i:3;font-family:' + ff('middle', 'amiri') + ';font-size:' + swPx(6 * sm) + ';font-weight:700;color:' + txt + ';margin:5cqw 0">' + nl(R.middle) + '</div>';
    var cols2 = D.map(function (d, k) {
      return '<div class="r-col" style="flex:0 0 41cqw">' +
        swPiece(useImg, d.rel, defRel[k], 'sw-rel-' + side[k] + '.webp', 'height:4.4cqw;width:auto', 'font-size:' + swPx(4.4 * sf) + ';color:' + txt, tf, ZA(PS[k] + 'rel', 'royal.fonts.titles', 'royal.colors.text')) +
        '<div' + ZA(PS[k] + 'name', 'royal.fonts.names', 'royal.colors.names') + ' style="margin-top:2.5cqw;font-family:' + ff('names', 'katibeh') + ';font-size:' + swPx(11 * sn) + ';color:' + nmc + ';line-height:1.25;overflow-wrap:anywhere">' + esc(d.name || fb[k] || '') + '</div>' +
        (d.extra ? '<div class="r-x"' + ZA(PS[k] + 'extra', null, 'royal.colors.text', 1) + ' style="margin-top:1cqw">' + nl(d.extra) + '</div>' : '') + '</div>';
    }).join('');
    h += '<div class="r-cols2 a" style="--i:4;gap:2cqw">' + cols2 + '</div>';
    h += witHtml(H.witnesses, 4, '', 'a', witX(R, ff, txt, nmc));
    if (R.showDate !== false && (dateText || R.day)) {
      h += '<div class="r-date2 a" style="--i:5;margin-top:6cqw">' + (R.day ? '<div class="r-day"' + dayStyle(R) + '>' + esc(R.day) + '</div>' : '') + '<div class="r-dt"' + ZA('hero.dateText') + (c.hero.dateDir === 'ltr' ? ' dir="ltr"' : '') + ' style="font-size:' + swPx(9) + (c.hero.dateDir === 'ltr' ? ';unicode-bidi:isolate;direction:ltr' : '') + '">' + esc(dateText) + '</div></div>';
    }
    var map = { rise: ['rise', 'up'], drop: ['rise', 'down'], slide: ['rise', 'left'], fade: ['fade'], zoom: ['soft'], blur: ['soft'], soft: ['soft'] };
    var m = map[A.type] || map.soft, dist = 18, tx = '0', ty = '0', sc = 1, bl = '0px';
    if (m[0] === 'soft') { sc = 0.96; bl = '6px'; ty = '8px'; }
    if (m[0] === 'rise') { if (m[1] === 'up') ty = dist + 'px'; else if (m[1] === 'down') ty = -dist + 'px'; else tx = dist + 'px'; }
    var vars = '--tx:' + tx + ';--ty:' + ty + ';--sc:' + sc + ';--bl:' + bl + ';--dur:' + num(A.duration, 1.2, 0.3, 6) + 's;--step:' + num(A.gap, 0.5, 0, 3) + 's;--start:' + num(A.delay, 0.4, 0, 6) + 's' + (R.fx && R.fx.shadowType && R.fx.shadowType !== 'none' ? fxVars(R.fx) : '');
    var hint = '<div class="r-scroll a" style="--i:6" aria-hidden="true"><span class="mouse"><i></i></span><span class="st">' + esc(c.ui.scrollHint) + '</span><span class="chev"></span></div>';
    return '<section class="royal" id="royal" aria-label="الدعوة" style="' + vars + '"><div class="stage" id="stage"><div class="mlayer ml-behind"></div>' +
      '<div class="mlayer ml-between">' + stickersHtml(c.stickers, 'scene') + '</div><div class="rcontent" id="rcontent" style="left:5%;right:5%;top:7%;bottom:12%">' + h + '</div><div class="mlayer ml-front"></div>' + hint + '</div></section>';
  }
  /* which paper each card sits on: the reference mix, or one kind for all (frame / blank / torn / your own upload) */
  function swKinds(R) {
    var ps = R.paperStyle, P = R.customPaper || {}, k = { countdown: 'frame', schedule: 'blank', location: 'torn', notes: 'torn', rsvp: 'torn' };
    if (['blank', 'frame', 'torn'].indexOf(ps) >= 0) Object.keys(k).forEach(function (x) { k[x] = ps; });
    else if (ps === 'custom' && P.top && P.bot) Object.keys(k).forEach(function (x) { k[x] = 'custom'; });
    var o = R.papers || {};
    Object.keys(k).forEach(function (x) { if (['frame', 'blank', 'torn', 'custom'].indexOf(o[x]) >= 0 && (o[x] !== 'custom' || (P.top && P.bot))) k[x] = o[x]; else if (paperSet(o[x])) k[x] = o[x]; });
    return k;
  }
  function swMono(key, FL) {
    if (!decoOn(key)) return '';
    var D = DECO, h = '';
    if (D.mono && D.mono.on !== false) {
      if (D.mono.kind === 'image' && D.mono.src) h += '<img class="m"' + ZI('royal.deco.mono.src', 'royal.deco.mono.letter') + ' src="' + esc(resolve(D.mono.src)) + '" alt="" draggable="false">';
      else {
        var L = String(D.mono.letter || FL || '').trim().slice(0, 3);
        if (L) h += '<span class="m m-t"' + ZA('royal.deco.mono.letter', null, null, 0, { rel: 'royal.deco.mono.src' }) + ' style="font-family:' + fontOf(D.mono.font) + ';color:' + (hex2rgb(D.mono.color) ? D.mono.color : '#111') + ';font-size:' + swPx(25 * num(D.mono.size, 1, 0.4, 2.5)) + '">' + esc(L) + '</span>';
      }
    }
    if (D.orn && D.orn.on !== false) h += '<img class="o" src="' + esc(decoImg(D.orn.src, 'deco-orn.webp')) + '" alt="" width="455" height="58" draggable="false">';
    return h ? '<div class="pmono" aria-hidden="true">' + h + '</div>' : '';
  }
  function swSwan(key) {
    if (!decoOn(key)) return '';
    var D = DECO, h = '';
    if (D.swan && D.swan.on !== false) h += '<img class="s" src="' + esc(decoImg(D.swan.src, 'deco-swan.webp')) + '" alt="" width="900" height="487" draggable="false" style=""width:' + swPx(num(D.swan.w, 38, 8, 90)) + '">';
    if (D.orn && D.orn.on !== false) h += '<img class="o" src="' + esc(decoImg(D.orn.src, 'deco-orn.webp')) + '" alt="" width="455" height="58" draggable="false">';
    return h ? '<div class="pswan" aria-hidden="true">' + h + '</div>' : '';
  }
  function swTitle(key, t, za) {
    var u = (decoOn(key) && DECO.orn && DECO.orn.on !== false && DECO.orn.under !== false) ? '<img class="o2" src="' + esc(decoImg(DECO.orn.src, 'deco-orn.webp')) + '" alt="" width="455" height="58" draggable="false">' : '';
    return '<h2 class="title"><svg aria-hidden="true"><use href="#swirl"/></svg>' + (za ? '<span' + za + '>' + esc(t) + '</span>' : esc(t)) + '<svg aria-hidden="true"><use href="#swirl"/></svg></h2>' + u;
  }
  var SW_RZ = {
    'rz-tr': ['sw-rz-tr.webp', 277, 404], 'rz-bl': ['sw-rz-bl.webp', 317, 379], 'rz-tl': ['sw-rz-tl.webp', 317, 379]
  };
  function swSec(key, kind, label, rz, inner, FL, CP) {
    var ps = paperSet(kind); if (ps) { CP = ps; kind = 'custom'; }
    var cls = 'paper' + (kind === 'torn' ? '' : ' fc') + (kind === 'blank' ? ' pk-blank' : '') + (kind === 'custom' ? ' pk-custom' : '') + ' sec-' + key;
    var st = '', rpo = PAPER_OP < 1 ? '--rpo:' + PAPER_OP : '';
    if (rpo) st = ' style="' + rpo + '"';
    if (kind === 'custom') st = ' style="' + (rpo ? rpo + ';' : '') + '--t:' + swPx(num(CP.t, 48.8, 5, 150)) + ';--b:' + swPx(num(CP.b, 46.5, 5, 150)) + ';--mt:' + swPx(num(CP.mt, 54.7, 3, 300)) + ';--px:' + swPad(num(CP.padX, 18, 4, 40)) + ';--py:' + swPad(num(CP.padY, 17, 4, 50)) + '"';
    function pc(u) { return u ? ' style="background-image:url(\'' + esc(resolve(u)).replace(/'/g, '%27') + '\')"' : ''; }
    var bg = kind === 'torn' ? '<div class="pbg" aria-hidden="true"></div>'
      : '<div class="fbg" aria-hidden="true"><div class="ft"' + (kind === 'custom' ? pc(CP.top) : '') + '></div><div class="fm"' + (kind === 'custom' ? pc(CP.mid || CP.top) : '') + '></div><div class="fb"' + (kind === 'custom' ? pc(CP.bot) : '') + '></div></div>';
    var fls = '';
    if (kind === 'torn' && !(DECO && DECO.rz === false)) fls = rz.map(function (r) { var f = SW_RZ[r]; return '<img class="fl rz ' + r + '" src="' + SW + f[0] + '" alt="" width="' + f[1] + '" height="' + f[2] + '">'; }).join('');
    return '<section class="' + cls + '" aria-label="' + esc(label) + '"' + st + '>' + bg + swMono(key, FL) + fls + inner.replace('<!--SWAN-->', swSwan(key)) + '</section>';
  }
  /* the map button is always shown: your link if there is one, otherwise a Google Maps search for the venue and address */
  function swMapBtn(L2) {
    var u = /^https?:\/\//i.test(L2.mapUrl) ? L2.mapUrl : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([L2.venueEn || L2.venue, L2.address].filter(Boolean).join(' '));
    return '<a class="btn"' + HREF(u) + ZA('location.mapLabel', null, null, 0, { ask: 1, rel: 'location.mapUrl' }) + ' target="_blank" rel="noopener">' + esc(L2.mapLabel || 'افتح الخريطة') + '</a>';
  }
  function swansBody(c, start, dateText, FL) {
    var R = c.royal, kinds = swKinds(R), CP = R.customPaper || {}, h = stickersHtml(c.stickers, 'page', 'old'), SEC = '', PT = {};
    /* new stickers: two layers (behind / in front) laid over the whole invitation, each a width container so cqw matches the real page width */
    ['back', 'front'].forEach(function (ly) { var sh = stickersHtml(c.stickers, 'page', ly); if (sh) h += '<div class="stk-layer" style="z-index:' + (ly === 'back' ? 1 : 3) + '">' + sh + '</div>'; });
    h += swScene(c, dateText);
    if (c.countdown.enabled && start && start.ms) {
      var L = cdLabels(c);
      PT.countdown = swSec('countdown', kinds.countdown, c.countdown.title, [], swTitle('countdown', c.countdown.title, ZA('countdown.title')) +
        '<div class="count' + cdClass(c) + '"' + ZA('event.start', null, null, 0, { ask: 1 }) + ' id="count" role="timer" aria-live="off">' + ['d', 'h', 'm', 's'].map(function (id, i) { return '<div class="cell"><b id="' + id + '">00</b><span>' + esc(L[i] || '') + '</span></div>'; }).join('') + '</div><!--SWAN-->', FL, CP);
    }
    var items = c.schedule.items.filter(function (it) { return it && (it.title || it.time); });
    if (c.schedule.enabled && items.length) {
      PT.schedule = swSec('schedule', kinds.schedule, c.schedule.title, ['rz-tr', 'rz-bl'], swTitle('schedule', c.schedule.title, ZA('schedule.title')) + (SCHED_SLIDER(c) ? schedSlider(c, items) : '<ul class="tl' + (c.schedule.roseMode === 'glide' ? ' glide-on' : '') + '"' + tlStyle(c.schedule) + '>' + items.map(function (it) {
        var d = !!it.detail;
        return '<li' + (it.rose && c.schedule.roseMode !== 'glide' ? ' class="rose"' : '') + '><span class="t"' + SA(c, it, 'time') + '>' + esc(it.time) + '</span><button class="e' + (d ? '' : ' nd') + '" type="button"' + (d ? ' aria-expanded="false"' : ' tabindex="-1"') + '><span class="nm"' + SA(c, it, 'title') + '>' + esc(it.title) + '</span>' +
          (d ? '<span class="dt"><span' + SA(c, it, 'detail') + '>' + nl(it.detail) + '</span></span>' : '') + '</button></li>';
      }).join('') + '</ul>' + (items.some(function (it) { return it.detail; }) && c.schedule.tip ? '<p class="tip"' + ZA('schedule.tip', null, null, 0, { ask: 1 }) + '>' + esc(c.schedule.tip) + '</p>' : '')) + '<!--SWAN-->', FL, CP);
    }
    var L2 = c.location;
    if (L2.enabled && (L2.venue || L2.address || L2.mapUrl)) {
      PT.location = swSec('location', kinds.location, L2.title, ['rz-tr', 'rz-bl'], swTitle('location', L2.title, ZA('location.title')) + '<div class="card"><svg class="pin" aria-hidden="true"><use href="#pinicon"/></svg>' +
        (L2.venue ? '<p class="venue"' + ZA('location.venue') + (L2.venueLang ? ' dir="ltr" lang="' + esc(L2.venueLang) + '"' : '') + '>' + esc(L2.venue) + '</p>' : '') +
        (L2.venueEn ? '<p class="venue-en" dir="ltr" lang="en">' + esc(L2.venueEn) + '</p>' : '') +
        (L2.address ? '<p class="addr"' + ZA('location.address', null, null, 1) + '>' + nl(L2.address) + '</p>' : '') +
        swMapBtn(L2) + '</div><!--SWAN-->', FL, CP);
    }
    var notes = c.notes.items.filter(function (n) { return n && n.text; });
    if (c.notes.enabled && notes.length) {
      PT.notes = swSec('notes', kinds.notes, c.notes.title, ['rz-tr'], swTitle('notes', c.notes.title, ZA('notes.title')) + notes.map(function (n) { return '<p class="note"' + NA(c, n) + '>' + nl(n.text) + '</p>'; }).join('') + '<!--SWAN-->', FL, CP);
    }
    var R2 = c.rsvp;
    if (R2.enabled) {
      var max = Math.max(1, Math.min(30, parseInt(R2.maxGuests, 10) || 6)), opt = '';
      for (var i = 1; i <= max; i++) opt += '<option>' + i + '</option>';
      PT.rsvp = swSec('rsvp', kinds.rsvp, R2.title, ['rz-tl'], (R2.hideTitle ? '' : swTitle('rsvp', R2.title, ZA('rsvp.title'))) + (R2.intro && !R2.hideIntro ? '<p class="note"' + ZA('rsvp.intro', null, null, 1) + '>' + nl(R2.intro) + '</p>' : '') +
        '<form id="rsvp" novalidate>' + rsvpFormHtml(R2, opt) + '</form>' +
        '<p class="thanks" id="thanks" hidden></p>' +
        '<div class="cta" id="cta" hidden><p>' + esc(c.ui.ctaText) + '</p><a class="credit" href="https://www.zaytorainvites.com/" target="_blank" rel="noopener">MADE BY ZAYTORA</a></div><!--SWAN-->', FL, CP);
    }
    if (c.bookReserve && c.bookReserve.enabled) {
      PT.book = swSec('book', kinds.rsvp, c.bookReserve.title, ['rz-tl'], swTitle('book', c.bookReserve.title) + bookInner(c) + '<!--SWAN-->', FL, CP);
    }
    var swPage = function (p) { return swSec('xp-' + String(p.id || '').replace(/[^a-z0-9-]/gi, ''), kinds.rsvp, p.title || '', ['rz-tl'], (p.title ? swTitle('xp', p.title) : '') + xPageInner(p) + '<!--SWAN-->', FL, CP); };
    var CL = c.closing, names = c.hero.name1 + (c.hero.name2 ? ' ' + c.hero.name2 : '');
    PT.closing = '<section class="paper sec-closing" aria-label="' + esc(CL.sign || names) + '">' + cardHtml(CL.card && CL.card.enabled ? CL.card : { name1: c.hero.name1, name2: c.hero.name2, amp: '&', date: '' }, FL, start, dateText, CL) + '</section>';
    h += xPagesAfter(c, 'top', swPage);
    secOrder(c).forEach(function (k) { h += (PT[k] || '') + xPagesAfter(c, k, swPage); });
    return h;
  }
  function swansShare(c, names) {
    return '<button id="share" type="button" aria-label="مشاركة الدعوة" hidden><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.3M8.3 13.2l7.4 4.3"/></svg></button><div id="toast" role="status" aria-live="polite"></div>';
  }

  /* ivory look: stickers placed on a section (target = 'hero' | section key | 'page:<id>') and free extra pages */
  /* ivory look: fonts, sizes, colours, outline/shadow and motion come from the same royal.* settings as the other templates */
  function ivVars(c) {
    var R = c.royal, F = R.fonts || {}, SC = R.scales || {}, CO = R.colors || {}, A = R.anim || {};
    function ff(k) { return fontOf(F[k] || 'katibeh'); }
    return '--f-b:' + ff('bismillah') + ';--f-i:' + ff('invite') + ';--f-m:' + ff('middle') + ';--f-t:' + ff('titles') + ';--f-n:' + ff('names') +
      ';--sb:' + num(SC.bismillah, 1, 0.5, 1.8) + ';--si:' + num(SC.invite, 1, 0.5, 1.8) + ';--sm:' + num(SC.middle, 1, 0.5, 1.8) + ';--sn:' + num(SC.names, 1, 0.5, 1.8) +
      ';--r-text:' + (hex2rgb(CO.text) ? CO.text : '#ffffff') + ';--r-names:' + (hex2rgb(CO.names) ? CO.names : '#ffffff') + fxVars(R.fx) +
      ';--ad:' + num(A.duration, 1.2, 0.3, 6) + 's;--rg:' + num(A.gap, 0.5, 0, 3) + 's;--rd:' + num(A.delay, 0.4, 0, 6) + 's;--ivop:' + num(R.paperOpacity, 1, 0.1, 1);
  }
  function ivSec(html, key) { return html ? html.replace(/^<section class="paper/, '<section class="paper sec-' + key) : html; }
  function ivInject(html, extra) { return extra && html ? html.replace(/<\/section>$/, function () { return extra + '</section>'; }) : html; }
  function ivPage(c, p) {
    var bg = p.bg ? resolve(p.bg) : '', st = [];
    if (bg) st.push("background:url('" + bg.replace(/'/g, '%27') + "') center/cover no-repeat");
    else if (/^#[0-9a-f]{6}$/i.test(p.bgColor || '')) st.push('background:' + p.bgColor);
    if (/^#[0-9a-f]{6}$/i.test(p.color || '')) st.push('color:' + p.color + ';--brown:' + p.color);
    var mh = num(p.h, 0, 0, 300); if (mh) st.push('min-height:' + mh + 'svh;justify-content:center');
    var img = p.img ? resolve(p.img) : '';
    return ivInject('<section class="paper ivpage sec-' + esc(p.id || '') + '"' + (st.length ? ' style="' + st.join(';') + '"' : '') + '>' +
      (img ? '<img class="ivpimg" alt="" src="' + esc(img) + '">' : '') + (p.title ? title(p.title) : '') + (p.sub ? '<p class="sub">' + esc(p.sub) + '</p>' : '') +
      (p.text ? '<p class="ivptext">' + nl(p.text) + '</p>' : '') +
      (p.btnLabel && /^https?:\/\//i.test(p.btnUrl || '') ? '<a class="btn" href="' + esc(p.btnUrl) + '" target="_blank" rel="noopener">' + esc(p.btnLabel) + '</a>' : '') + '</section>', '');
  }
  function ivPagesAfter(c, key) {
    return ((c.ivory && c.ivory.pages) || []).filter(function (p) { return p && (p.after || 'rsvp') === key; }).map(function (p) { return ivPage(c, p); }).join('');
  }

  /* ---- "ruby" look (layout.mode = 'ruby'): drawn by /invites/ruby/ruby.js, loaded only when an invitation uses it.
     This script keeps the shared plumbing (config delivery, live values, click-to-edit, guest links). ---- */
  var RUBY_PENDING = null, RUBY_LOADING = false;
  function rubyOff() {
    var l = document.getElementById('ruby-css'); if (l) l.parentNode.removeChild(l);
    var f = document.getElementById('ruby-fonts'); if (f) f.parentNode.removeChild(f);
    document.body.classList.remove('locked');
    if (document.documentElement.dir === 'ltr' && !document.getElementById('ruby-css')) { /* the ruby look may have flipped the page to left-to-right */ document.documentElement.lang = 'ar'; document.documentElement.dir = 'rtl'; }
  }
  function renderRuby(raw, opts) {
    teardown();
    document.documentElement.style.overflow = '';
    RUBY_PENDING = [raw, opts];
    var go = function () {
      var a = RUBY_PENDING; if (!a) return; RUBY_PENDING = null;
      window.ZayRuby.render(a[0], a[1], { edit: EDIT, guest: GUEST, preview: PREVIEW });
      if (EDIT) armEdit();
    };
    if (!document.getElementById('ruby-css')) {
      var l = document.createElement('link'); l.id = 'ruby-css'; l.rel = 'stylesheet'; l.href = '/invites/ruby/ruby.css?v=' + SELF_V; document.head.appendChild(l);
      var f = document.createElement('link'); f.id = 'ruby-fonts'; f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Pinyon+Script&family=Bodoni+Moda:opsz,wght@6..96,600;6..96,800&family=Jost:wght@400;500&family=Amiri:wght@400;700&display=swap'; document.head.appendChild(f);
    }
    if (window.ZayRuby) { go(); return; }
    window.__ZAYTORA_RUBY_READY__ = go;
    if (RUBY_LOADING) return;
    RUBY_LOADING = true;
    window.__ZAYTORA_RUBY_HOSTED__ = true;
    var sc = document.createElement('script'); sc.src = '/invites/ruby/ruby.js?v=' + SELF_V;
    sc.onerror = function () { RUBY_LOADING = false; fail('تعذّر تحميل الدعوة. يرجى إعادة المحاولة لاحقاً.'); };
    document.body.appendChild(sc);
  }

  function render(raw, opts) {
    opts = opts || {};
    if (raw && raw.layout && raw.layout.mode === 'ruby') { renderRuby(raw, opts); return; }
    rubyOff();
    teardown();
    var c = merge(DEF, raw || {});
    if (GUEST) { /* personal link: answers stay on the site, the number of guests stops at the link's limit, the section is always on */
      var gr = c.rsvp;
      gr.enabled = true; gr.mode = 'site'; gr.showGuests = true; gr.hideName = false; gr.hideIntro = false; gr.maxGuests = GUEST.maxGuests;
      var gnote = GUEST.maxGuests > 1 ? 'هذه الدعوة تتسع لـ ' + GUEST.maxGuests + ' أشخاص كحدٍّ أقصى.' : 'هذه الدعوة لشخص واحد.';
      if (GUEST.response) gnote += ' سجّلنا ردّك سابقاً، ويمكنك تعديله هنا.';
      gr.intro = gnote + (gr.intro ? '\n' + gr.intro : '');
    }
    var H = c.hero, R = c.rsvp, M = c.media;
    var swans = c.layout.mode === 'swans';
    var royal = c.layout.mode === 'royal'; ROYAL = royal;
    var ivory = c.layout.mode === 'ivory';
    document.body.classList.toggle('ivory', ivory);
    document.documentElement.style.setProperty('--ivpaper', ivory ? "url('" + (c.ivory.paperImg ? resolve(c.ivory.paperImg) : TPL + 'templates/ivory-rose/paper.jpg').replace(/'/g, '%27') + "')" : 'none');
    DECO = (royal || swans || ivory) ? c.royal.deco : null;
    PAPER_SETS = Array.isArray(c.royal.paperSets) ? c.royal.paperSets : [];
    PAPER_OP = num(c.royal.paperOpacity, 1, 0.1, 1);
    CARD.custom = royal && paperStyle(c.royal) === 'custom' ? c.royal.customPaper : null;
    document.body.classList.toggle('swans', swans);
    document.body.classList.toggle('pfull', !!(swans || royal) && !!c.royal.paperFull);
    var FL = (H.name1 || '').trim().charAt(0);
    var SEC = 'paper';
    document.body.classList.toggle('royal', royal);
    if (!Array.isArray(c.stickers)) c.stickers = [];
    applyTheme(c.theme);
    applyScale(c.style);
    var start = parseStart(c.event);
    var dateText = H.dateText || (start ? start.d + ' · ' + start.mo + ' · ' + start.y : '');
    var names = H.name1 + (H.name2 ? ' ' + H.connector + ' ' + H.name2 : '');

    var coverUrl = resolve(M.cover), poster = resolve(M.coverPoster);
    var useVideo = M.coverType === 'video' && !!coverUrl;
    var bgMp4 = resolve(M.bg), bgWebm = resolve(M.bgWebm), bgPoster = resolve(M.bgPoster);
    var musicUrl = M.musicEnabled ? resolve(M.music) : '';

    var h = '';
    h += '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
      '<symbol id="swirl" viewBox="0 0 54 22"><g fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M2 12 C10 4 18 4 24 11 S38 19 44 10 C47 6 52 7 51 11 C50 14 46 13 47 10"/><path d="M24 11 C28 8 31 9 32 12" opacity=".7"/></g><circle cx="3" cy="12" r="1.4" fill="currentColor"/></symbol>' +
      '<symbol id="rwing" viewBox="0 0 60 14"><g fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round"><path d="M1 8 C8 8 12 3 20 5 S30 10 38 7 C44 5 48 2 58 4"/><path d="M14 7 C17 11 22 11 24 8"/></g><circle cx="58" cy="4" r="1.2" fill="currentColor"/></symbol>' +
      '<symbol id="rorn" viewBox="0 0 120 14"><g fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round"><path d="M2 7H48"/><path d="M72 7H118"/><path d="M60 1.5 66 7 60 12.5 54 7z" fill="currentColor"/><path d="M50 7c2-3 5-3 7 0M70 7c-2-3-5-3-7 0"/></g><circle cx="2" cy="7" r="1.4" fill="currentColor"/><circle cx="118" cy="7" r="1.4" fill="currentColor"/></symbol>' +
      '<symbol id="pinicon" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></symbol>' +
      '</defs></svg>';

    if (bgMp4 || bgWebm || bgPoster) {
      h += '<video id="bg" autoplay muted loop playsinline preload="auto" aria-hidden="true"' + (bgPoster ? ' poster="' + esc(bgPoster) + '"' : '') + '>' +
        (bgMp4 ? '<source src="' + esc(bgMp4) + '" type="video/mp4">' : '') +
        (bgWebm ? '<source src="' + esc(bgWebm) + '" type="video/webm">' : '') + '</video>';
    } else {
      h += '<div id="bg" aria-hidden="true"></div>';
    }
    var VL = (royal || swans || ivory) && c.royal.veil && c.royal.veil.on ? c.royal.veil : null, veilCss = swans ? ' style="background:none"' : ''; /* swans: its own stylesheet paints a veil, so "off" must clear it */
    if (VL) {
      var vr = (hex2rgb(VL.color) || [18, 6, 8]).join(',');
      veilCss = ' style="background:linear-gradient(180deg,rgba(' + vr + ',' + num(VL.top, 0.42, 0, 1) + '),rgba(' + vr + ',' + num(VL.mid, 0.22, 0, 1) + ') 45%,rgba(' + vr + ',' + num(VL.bot, 0.38, 0, 1) + '))"';
    }
    h += '<div id="veil"' + veilCss + '></div>';
    if (royal || swans || ivory) h += fontCss(M, c.royal.customFonts);

    if (!opts.skipCover) {
      /* the poster also paints the button itself, so phones that hold back the video (low-power mode, slow network) still show the cover picture */
      h += '<button id="cover" type="button" class="' + (useVideo ? '' : 'simple') + '" aria-label="' + esc(c.ui.coverHint) + '"' +
        (useVideo && poster ? ' style="background:#e9dfcb url(\'' + esc(poster).replace(/'/g, '%27') + '\') center/cover no-repeat"' : '') + '>';
      if (useVideo) {
        h += '<video id="cv" src="' + esc(coverUrl) + '" muted playsinline preload="auto"' + (poster ? ' poster="' + esc(poster) + '"' : '') + '></video>';
      } else {
        h += '<span class="sc">' + (H.eyebrow ? '<span class="latin">' + esc(H.eyebrow) + '</span>' : '') +
          '<span class="sn"><span>' + esc(H.name1) + '</span>' +
          (H.name2 ? '<span class="amp">' + esc(H.connector) + '</span><span>' + esc(H.name2) + '</span>' : '') + '</span>' +
          (dateText ? '<span class="sd">' + esc(dateText) + '</span>' : '') + '</span>';
      }
      h += '<span class="hint"><svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true"><path d="M1 9 L9 1 L17 9" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>' + esc(c.ui.coverHint) + '</span></button>';
    }

    if (musicUrl) {
      h += '<audio id="aud" src="' + esc(musicUrl) + '" loop preload="' + (opts.noAutoMusic ? 'none' : 'auto') + '"></audio>' +
        '<button id="music" type="button" aria-pressed="true" aria-label="' + esc(c.ui.musicLabel) + '" hidden>' +
        '<svg class="on" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 4V5L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>' +
        '<svg class="off" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 4V5L7 9H3zm13.6 3 2.4-2.4-1.4-1.4-2.4 2.4-2.4-2.4-1.4 1.4 2.4 2.4-2.4 2.4 1.4 1.4 2.4-2.4 2.4 2.4 1.4-1.4z"/></svg></button>';
    }

    if (!swans) h += '<div id="scrollhint" aria-hidden="true"><span class="mouse"></span><span class="chev"><i></i><i></i></span><span class="tx">' + esc(c.ui.scrollHint) + '</span></div>';

    if (swans) h += swansShare(c, names);
    h += '<main' + (royal ? ' class="royal"' : '') + (ivory ? ' style="' + ivVars(c) + '"' : '') + '>';
    var secAt = 0;
    if (swans) h += swansBody(c, start, dateText, FL);
    else {
    if (royal) { h += sceneHtml(c, dateText, names) + sheetOpen(c); secAt = h.length; }
    SEC = royal ? 'rsec' : 'paper';
    /* hero (classic mode) */
    if (ivory) {
    var IV = c.ivory;
    var types = ['rise', 'fade', 'drop', 'zoom', 'blur', 'slide'], hty = types.indexOf((c.royal.anim || {}).type) >= 0 ? c.royal.anim.type : 'rise', hi = 0;
    function hel(cls, inner, tag, za) { var n = hi++; return '<' + (tag || 'p') + ' class="r-el ' + cls + '"' + (za || '') + ' style="--i:' + n + '">' + inner + '</' + (tag || 'p') + '>'; }
    var heroH = '<section class="paper ivhero sec-hero an-' + hty + (IV.namesLayout === 'row' ? ' names-row' : '') + '" id="rscene" aria-label="' + esc(names) + '">' +
      (H.bismillah ? hel('bismillah', esc(H.bismillah), undefined, ZA('hero.bismillah', 'royal.fonts.bismillah', 'royal.colors.text')) : '') +
      (H.intro ? hel('ivtop', nl(H.intro), undefined, ZA('hero.intro', 'royal.fonts.invite', 'royal.colors.text', 1)) : '') +
      hel('names', '<span' + ZA('hero.name1', 'royal.fonts.names', 'royal.colors.names') + '>' + esc(H.name1) + '</span>' + (H.name2 ? '<span class="amp">' + esc(H.connector) + '</span><span' + ZA('hero.name2', 'royal.fonts.names', 'royal.colors.names') + '>' + esc(H.name2) + '</span>' : ''), 'h1') +
      witHtml(H.witnesses, hi++) +
      (H.occasion ? hel('kind', esc(H.occasion), undefined, ZA('hero.occasion', 'royal.fonts.titles', 'royal.colors.text')) : '') +
      '<div class="ivdate r-el" style="--i:' + (hi++) + '">' + (IV.dateLead ? '<p class="t1"' + ZA('ivory.dateLead') + '>' + esc(IV.dateLead) + '</p>' : '') + (IV.weekday ? '<p class="t2"' + ZA('ivory.weekday') + '>' + esc(IV.weekday) + '</p>' : '') +
      (dateText ? '<p class="t3"' + dateDir(c) + ZA('hero.dateText') + '>' + esc(dateText) + '</p>' : '') + '</div></section>';
    h += stickersHtml(c.stickers, 'page', 'old');
    ['back', 'front'].forEach(function (ly) { var sh = stickersHtml(c.stickers, 'page', ly); if (sh) h += '<div class="stk-layer" style="z-index:' + (ly === 'back' ? 1 : 3) + '">' + sh + '</div>'; });
    h += ivInject(heroH, stickersHtml(c.stickers, 'scene')) + ivPagesAfter(c, 'hero');
    } else if (!royal) {
    h += '<section class="' + SEC + '" aria-label="' + esc(names) + '">' + fl('fl-tl', 'f-tl-rose.webp', 282, 283) + fl('fl-tr', 'f-tr-vine.webp', 420, 618) +
      '<div class="hero-top"></div>';
    if (H.bismillah) h += '<p class="bismillah"' + ZA('hero.bismillah') + '>' + esc(H.bismillah) + '</p>';
    if (H.eyebrow) h += '<p class="latin"' + ZA('hero.eyebrow') + '>' + esc(H.eyebrow) + '</p>';
    h += '<h1 class="names"><span' + ZA('hero.name1') + '>' + esc(H.name1) + '</span>' +
      (H.name2 ? '<span class="amp">' + esc(H.connector) + '</span><span' + ZA('hero.name2') + '>' + esc(H.name2) + '</span>' : '') + '</h1>';
    h += witHtml(H.witnesses, 0, '', '');
    if (H.occasion) h += '<p class="kind"' + ZA('hero.occasion') + '>' + esc(H.occasion) + '</p>';
    if (dateText) h += '<p class="date"' + dateDir(c) + ZA('hero.dateText') + '>' + esc(dateText) + '</p>';
    if (H.quote || H.verse) h += '<p class="quote poem">' + (EDIT ? '<span' + ZA('hero.quote', null, null, 1) + '>' + nl(H.quote) + '</span>' : nl(H.quote)) + (H.verse ? '<small' + ZA('hero.verse') + '>' + esc(H.verse) + '</small>' : '') + '</p>';
    if (H.intro) h += '<p class="inv"' + ZA('hero.intro', null, null, 1) + '>' + nl(H.intro) + '</p>';
    h += '</section>';
    }

    var PT = {};
    /* countdown */
    if (c.countdown.enabled && start && start.ms) {
      var L = cdLabels(c);
      PT.countdown = '<section class="' + SEC + '" aria-label="' + esc(c.countdown.title) + '">' + decoTop('countdown', FL) + title(c.countdown.title, ZA('countdown.title')) +
        '<div class="count' + cdClass(c) + '"' + ZA('event.start', null, null, 0, { ask: 1 }) + ' id="count" role="timer" aria-live="off">' +
        ['d', 'h', 'm', 's'].map(function (id, i) { return '<div class="cell"><b id="' + id + '">00</b><span>' + esc(L[i] || '') + '</span></div>'; }).join('') +
        '</div>' + decoBottom('countdown') + '</section>';
    }

    /* ivory: date card */
    if (ivory && (start || c.ivory.weekday || c.ivory.hijri)) {
      var IVD = c.ivory, MON = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
      PT.details = '<section class="' + SEC + ' ivdet" aria-label="' + esc(IVD.detailsTitle) + '">' +
        (IVD.showBanner !== false && IVD.banner ? '<img class="ivban" alt="" src="' + esc(resolve(IVD.banner)) + '">' : '') +
        title(IVD.detailsTitle, ZA('ivory.detailsTitle')) + (IVD.detailsSub ? '<p class="sub"' + ZA('ivory.detailsSub') + '>' + esc(IVD.detailsSub) + '</p>' : '') +
        '<div class="card ivdate-card">' + (start ? '<div class="date-box"><span class="dd">' + esc(String(parseInt(start.d, 10))) + '</span><span class="sep"></span><span class="mm">' + esc(MON[parseInt(start.mo, 10) - 1] + ' ' + start.y) + (IVD.weekday ? '<br>' + esc(IVD.weekday) : '') + '</span></div>' : '') +
        (IVD.hijri ? '<p class="hijri">' + esc(IVD.hijri) + '</p>' : '') + '</div></section>';
    }

    /* schedule */
    var items = c.schedule.items.filter(function (it) { return it && (it.title || it.time); });
    if (c.schedule.enabled && items.length) {
      PT.schedule = '<section class="' + SEC + '" aria-label="' + esc(c.schedule.title) + '">' + decoTop('schedule', FL) + title(c.schedule.title, ZA('schedule.title')) + (SCHED_SLIDER(c) ? schedSlider(c, items) : '<ul class="tl' + (c.schedule.roseMode === 'glide' ? ' glide-on' : '') + '"' + tlStyle(c.schedule) + '>' +
        items.map(function (it) {
          return '<li' + (it.rose && c.schedule.roseMode !== 'glide' ? ' class="rose"' : '') + '><span class="t"' + SA(c, it, 'time') + '>' + esc(it.time) + '</span><button class="e" type="button" aria-expanded="false"><span class="nm"' + SA(c, it, 'title') + '>' + esc(it.title) + '</span>' +
            (it.detail ? '<span class="dt"><span' + SA(c, it, 'detail') + '>' + nl(it.detail) + '</span></span>' : '') + '</button></li>';
        }).join('') + '</ul>' +
        (items.some(function (it) { return it.detail; }) && c.schedule.tip ? '<p class="tip"' + ZA('schedule.tip', null, null, 0, { ask: 1 }) + '>' + esc(c.schedule.tip) + '</p>' : '')) + decoBottom('schedule') + '</section>';
    }

    /* location */
    var L2 = c.location;
    if (L2.enabled && (L2.venue || L2.address || L2.mapUrl)) {
      PT.location = '<section class="' + SEC + '" aria-label="' + esc(L2.title) + '">' + decoTop('location', FL) + title(L2.title, ZA('location.title')) + '<div class="card">' + (ivory && c.ivory.venueLabel ? '<p class="vlabel"' + ZA('ivory.venueLabel') + '>' + esc(c.ivory.venueLabel) + '</p>' : '') + '<svg class="pin" aria-hidden="true"><use href="#pinicon"/></svg>' +
        (L2.venue ? '<p class="venue"' + ZA('location.venue') + (L2.venueLang ? ' dir="ltr" lang="' + esc(L2.venueLang) + '"' : '') + '>' + esc(L2.venue) + '</p>' : '') +
        (L2.venueEn ? '<p class="venue-en" dir="ltr" lang="en">' + esc(L2.venueEn) + '</p>' : '') +
        (L2.address ? '<p class="addr"' + ZA('location.address', null, null, 1) + '>' + nl(L2.address) + '</p>' : '') +
        (/^https?:\/\//i.test(L2.mapUrl) ? '<a class="btn"' + HREF(L2.mapUrl) + ZA('location.mapLabel', null, null, 0, { ask: 1, rel: 'location.mapUrl' }) + ' target="_blank" rel="noopener">' + esc(L2.mapLabel) + '</a>' : '') +
        '</div>' + decoBottom('location') + '</section>';
    }

    /* notes */
    var notes = c.notes.items.filter(function (n) { return n && n.text; });
    if (c.notes.enabled && notes.length) {
      PT.notes = '<section class="' + SEC + '" aria-label="' + esc(c.notes.title) + '">' + decoTop('notes', FL) + fl('fl-side', 'f-side.webp', 194, 682) + title(c.notes.title, ZA('notes.title')) + '<div class="rules">' +
        notes.map(function (n) {
          return '<div class="rule-item"><svg viewBox="0 0 24 24" aria-hidden="true">' + (NOTE_ICONS[n.icon] || NOTE_ICONS.info) + '</svg><p' + NA(c, n) + '>' + nl(n.text) + '</p></div>';
        }).join('') + '</div>' + decoBottom('notes') + '</section>';
    }

    /* book-copy reservation */
    if (c.bookReserve && c.bookReserve.enabled) {
      PT.book = '<section class="' + SEC + '" aria-label="' + esc(c.bookReserve.title) + '">' + decoTop('book', FL) + title(c.bookReserve.title) + bookInner(c) + decoBottom('book') + '</section>';
    }

    /* rsvp */
    if (R.enabled) {
      var max = Math.max(1, Math.min(30, parseInt(R.maxGuests, 10) || 6)), opt = '';
      for (var i = 1; i <= max; i++) opt += '<option>' + i + '</option>';
      PT.rsvp = '<section class="' + SEC + '" aria-label="' + esc(R.title) + '">' + decoTop('rsvp', FL) + (R.hideTitle ? '' : title(R.title, ZA('rsvp.title'))) + (R.intro && !R.hideIntro ? '<p class="note"' + ZA('rsvp.intro', null, null, 1) + '>' + nl(R.intro) + '</p>' : '') +
        '<form id="rsvp" novalidate>' + rsvpFormHtml(R, opt) + '</form>' +
        '<p class="thanks" id="thanks" hidden></p>' +
        '<div class="cta" id="cta" hidden><p>' + esc(c.ui.ctaText) + '</p><a class="credit" href="https://www.zaytorainvites.com/" target="_blank" rel="noopener">MADE BY ZAYTORA</a></div>' + decoBottom('rsvp') + '</section>';
    }

    /* closing */
    var CL = c.closing;
    if (royal && CL.card && CL.card.enabled) {
      /* the closing card stands on its own (no paper behind it): a frame picture with live text on top */
      PT.closing = '<section class="rsec rsec-card" aria-label="' + esc(CL.sign || names) + '">' + cardHtml(CL.card, FL, start, dateText, CL) + '</section>';
    } else
    PT.closing = '<section class="' + SEC + '" aria-label="' + esc(CL.sign || names) + '">' + decoTop('closing', FL) + fl('fl-bl', 'f-bl-big.webp', 560, 657) + fl('fl-br', 'f-br.webp', 437, 659) +
      (function () {
        var T = closingTx(CL), inner = (CL.latin ? '<p class="latin" style="margin-top:6px">' + esc(CL.latin) + '</p>' : '') +
          (CL.text ? '<p class="quote"' + ZA('closing.text') + ' style="font-size:30px">' + esc(CL.text) + '</p>' : '') +
          (CL.sign ? '<p class="sign"' + ZA('closing.sign') + '>' + esc(CL.sign) + '</p>' : '');
        return T.on && inner ? '<div class="cl-txt" style="--ctx:' + T.x + ';--cty:' + T.y + ';--csc:' + T.sc + '">' + inner + '</div>' : inner;
      })() + decoBottom('closing') + '<div class="closing-space"></div></section>';
    var xPage = function (p) { return '<section class="' + SEC + ' sec-xp" aria-label="' + esc(p.title || '') + '">' + decoTop('xp', FL) + (p.title ? title(p.title) : '') + xPageInner(p) + decoBottom('xp') + '</section>'; };
    if (!ivory) h += xPagesAfter(c, 'top', xPage);
    secOrder(c).forEach(function (k) { h += ivory ? ivSec(PT[k] || '', k) + ivPagesAfter(c, k) : (PT[k] || '') + xPagesAfter(c, k, xPage); });
    if (royal) { if (paperStyle(c.royal) !== 'columns') h = h.slice(0, secAt) + cardify(h.slice(secAt)); h += sheetClose(c); }
    }
    /* "MADE BY ZAYTORA" always closes the page and links to the site's home page. It does not depend on the stored
       footer text, so every invitation (saved earlier or later) gets it. A custom footer line, if any, sits above it;
       the old default text "ZAYTORA INVITES" is not repeated. */
    if (c.rsvp.mode === 'site' && c.rsvp.showWishes) h += '<section class="wishes" id="wishes" aria-label="' + esc(c.rsvp.wishesTitle) + '" hidden><h2 class="wishes-t">' + esc(c.rsvp.wishesTitle) + '</h2><div class="wishes-l" id="wishes-l"></div></section>';
    var note = c.footer && !/zaytora/i.test(c.footer) ? '<p class="foot-note">' + esc(c.footer) + '</p>' : '';
    h += '<footer>' + note + '<a class="credit" href="https://www.zaytorainvites.com/" target="_blank" rel="noopener">MADE BY ZAYTORA</a></footer>';
    h += '</main>';

    var root = document.getElementById('inv-root');
    var keep = opts.keepScroll ? window.scrollY : 0;
    if (opts.keepScroll) root.style.minHeight = root.offsetHeight + 'px';
    root.innerHTML = h;
    document.title = c.meta.title || names || document.title;
    document.documentElement.style.overflow = opts.skipCover ? '' : 'hidden';
    window.scrollTo(0, keep);
    if (opts.keepScroll) setTimeout(function () { root.style.minHeight = ''; }, 60);

    wire(c, { start: start, names: names, dateText: dateText, opts: opts });
    applyZs(c);
    if (EDIT) armEdit();
  }

  /* ===== click-to-edit (customer studio only) =====
     Elements tagged data-ze are made editable in place. The studio (parent frame) hears about focus / typing / commit through
     postMessage and keeps the values; nothing is saved from here. */
  var EDIT_WIRED = false, EDIT_TIMER = 0, ALLOWED = null; /* ALLOWED: the paths this copy may edit (sent by the studio); null = not told yet */
  var COARSE = (function () { try { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) { return false; } })();
  function toParent(m) { try { window.parent.postMessage(m, location.origin); } catch (e) {} }
  function zeValue(path) {
    var els = [].slice.call(document.querySelectorAll('[data-ze]')).filter(function (e) { return e.getAttribute('data-ze') === path; });
    if (!els.length) return '';
    var mode = els[0].getAttribute('data-zm'), txt;
    function one(e) { return String(e.innerText == null ? e.textContent : e.innerText).replace(/\u00a0/g, ' ').replace(/\r/g, ''); }
    if (mode === 'j') txt = els.map(one).map(function (x) { return x.replace(/\n+/g, ' ').trim(); }).filter(Boolean).join('\n');
    else if (mode) txt = one(els[0]).replace(/\n+$/, '');
    else txt = one(els[0]).replace(/\s*\n\s*/g, ' ').trim();
    return txt;
  }
  function armEdit() {
    var can = (function () { try { var d = document.createElement('div'); d.contentEditable = 'plaintext-only'; return d.contentEditable === 'plaintext-only'; } catch (e) { return false; } })();
    function ok(path) {
      if (!ALLOWED) return true;
      if (ALLOWED.indexOf(path) >= 0) return true;
      return ALLOWED.some(function (a) { return path.indexOf(a + '.') === 0; }); /* schedule.items.2.title is open when schedule.items is */
    }
    [].forEach.call(document.querySelectorAll('[data-ze]'), function (e) {
      if (!ok(e.getAttribute('data-ze'))) { e.removeAttribute('contenteditable'); e.classList.remove('ze'); return; }
      /* touch screens: tapping a text asks the studio to open its own input (typing inside a moving page is unreliable there) */
      if (!COARSE && !e.hasAttribute('data-za')) { e.setAttribute('contenteditable', can ? 'plaintext-only' : 'true'); e.setAttribute('spellcheck', 'false'); }
      e.classList.add('ze');
    });
    [].forEach.call(document.querySelectorAll('[data-zi]'), function (e) { if (ok(e.getAttribute('data-zi'))) e.classList.add('zi'); else e.classList.remove('zi'); });
    if (EDIT_WIRED) return;
    EDIT_WIRED = true;
    var cur = null, orig = '';
    function ze(t) { return t && t.closest ? t.closest('[data-ze]') : null; }
    document.addEventListener('focusin', function (e) {
      var el = ze(e.target); if (!el || !el.classList.contains('ze')) return;
      clearTimeout(EDIT_TIMER);
      cur = el.getAttribute('data-ze'); orig = zeValue(cur);
      toParent({ type: 'zaytora-edit-focus', path: cur, rel: el.getAttribute('data-zr') || '', multi: !!el.getAttribute('data-zm') });
    });
    document.addEventListener('input', function (e) {
      var el = ze(e.target); if (!el) return;
      toParent({ type: 'zaytora-edit-input', path: el.getAttribute('data-ze'), value: zeValue(el.getAttribute('data-ze')) });
      window.dispatchEvent(new Event('resize'));
    });
    document.addEventListener('focusout', function (e) {
      var el = ze(e.target); if (!el) return;
      var path = el.getAttribute('data-ze'), v = zeValue(path);
      if (path === cur && v !== orig) { LIVE[path] = v; toParent({ type: 'zaytora-edit-commit', path: path, value: v }); }
      cur = null;
      /* redraw once nothing else is being edited, so every place that shows the same text catches up */
      clearTimeout(EDIT_TIMER);
      EDIT_TIMER = setTimeout(function () { if (!ze(document.activeElement) && EDIT_REDRAW) EDIT_REDRAW(); }, 350);
    });
    document.addEventListener('keydown', function (e) {
      var el = ze(e.target); if (!el) return;
      if (e.key === 'Enter' && !el.getAttribute('data-zm')) { e.preventDefault(); el.blur(); }
      if (e.key === 'Escape') el.blur();
    });
    document.addEventListener('paste', function (e) {
      var el = ze(e.target); if (!el) return;
      e.preventDefault();
      var t = (e.clipboardData || window.clipboardData).getData('text') || '';
      if (!el.getAttribute('data-zm')) t = t.replace(/\s*\n\s*/g, ' ');
      document.execCommand('insertText', false, t);
    });
    document.addEventListener('click', function (e) {
      var im = e.target && e.target.closest ? e.target.closest('[data-zi]') : null;
      if (im && !im.classList.contains('zi')) im = null;
      var tz = ze(e.target);
      if (tz && tz.classList.contains('ze') && (COARSE || tz.hasAttribute('data-za'))) {
        e.preventDefault(); e.stopPropagation();
        var tp = tz.getAttribute('data-ze');
        toParent({ type: 'zaytora-edit-focus', path: tp, rel: tz.getAttribute('data-zr') || '', multi: !!tz.getAttribute('data-zm'), ask: true, value: zeValue(tp) });
        return;
      }
      /* links and buttons never fire inside the editor */
      var lk = e.target && e.target.closest ? e.target.closest('a[href], button[type=submit]') : null;
      if (lk && !im) { e.preventDefault(); }
      if (im) { e.preventDefault(); e.stopPropagation(); toParent({ type: 'zaytora-edit-focus', path: im.getAttribute('data-zi'), image: true, rel: im.getAttribute('data-zr') || '', ask: true }); return; }
      if (!ze(e.target)) toParent({ type: 'zaytora-edit-focus', path: null });
    }, true);
  }
  var EDIT_REDRAW = null;

  /* ---------- behaviour ---------- */
  function wire(c, ctx) {
    var $ = function (id) { return document.getElementById(id); };
    if ($('cv')) { var cv0 = $('cv'); on(cv0, 'loadedmetadata', function () { try { if (!cv0.currentTime) cv0.currentTime = 0.01; } catch (e) { /* ignore */ } }); } /* paints the first frame instead of the phone's play glyph */
    var cover = $('cover'), cv = $('cv'), aud = $('aud'), mbtn = $('music'), sh = $('scrollhint'), bg = $('bg');
    var fade = null, opened = false, userPaused = false, musicStarted = false, resumes = 0;
    live.aud = aud;

    /* scroll-down hint */
    function showHint() { if (!sh) return; live.timers.push(setTimeout(function () { if (window.scrollY < 60) sh.classList.add('show'); }, 900)); }
    if (sh) on(window, 'scroll', function () { if (window.scrollY > 60) { sh.classList.remove('show'); sh.classList.add('hide'); } }, { passive: true });

    /* music: never relies on audio.volume (iPhones ignore it); the button pauses/plays directly */
    var vol = Math.max(0.05, Math.min(1, Number(c.media.musicVolume) || 0.5));
    function setUI(v) { if (mbtn) mbtn.setAttribute('aria-pressed', v ? 'true' : 'false'); }
    function setVol(v) { try { aud.volume = Math.max(0, Math.min(1, v)); } catch (e) { /* ignore */ } }
    function fadeIn(v, ms) {
      clearInterval(fade); var t0 = Date.now();
      fade = setInterval(function () { var k = Math.min(1, (Date.now() - t0) / ms); setVol(v * k); if (k >= 1) clearInterval(fade); }, 50);
      live.timers.push(fade);
    }
    function playMusic() {
      if (!aud) return;
      aud.muted = false; try { aud.currentTime = 0; } catch (e) { /* ignore */ } setVol(0);
      var p = aud.play();
      if (p && p.then) p.then(function () { musicStarted = true; fadeIn(vol, 3500); }).catch(function () { setUI(false); });
    }
    /* a phone may pause the music by itself (e.g. when the cover film ends): carry on from the same point, a few times at most; never after the guest paused it */
    function resumeMusic() { if (aud && aud.paused && !userPaused && !document.hidden) { aud.muted = false; var q = aud.play(); if (q && q.catch) q.catch(function () { /* ignore */ }); } }
    if (aud && mbtn) {
      on(aud, 'play', function () { setUI(true); });
      on(aud, 'pause', function () { setUI(false); if (musicStarted && !userPaused && !aud.ended && !document.hidden && resumes < 8) { resumes++; live.timers.push(setTimeout(resumeMusic, 120)); } });
      on(mbtn, 'click', function () {
        clearInterval(fade);
        if (aud.paused) {
          aud.muted = false; setVol(0);
          var p = aud.play();
          if (p && p.then) p.then(function () { fadeIn(vol, 800); }).catch(function () { setUI(false); });
        } else { userPaused = true; aud.pause(); }
      });
    }

    /* gentle auto-scroll: starts once the cover is open and stops for good as soon as the guest
       scrolls by hand (wheel, touch, drag, keys) or the page moves by anything other than us */
    var autoOn = false;
    function startAutoScroll() {
      if (autoOn || PREVIEW || ctx.opts.skipCover) return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      autoOn = true;
      var SPEED = 38; /* px per second */
      var pos = window.scrollY, last = 0, raf = 0, startT = 0;
      var stopEvents = [['wheel', window], ['touchstart', window], ['touchmove', window], ['mousedown', window], ['keydown', window]];
      function stop() {
        if (!autoOn) return;
        autoOn = false;
        if (raf) cancelAnimationFrame(raf);
        stopEvents.forEach(function (p) { p[1].removeEventListener(p[0], onInput, true); });
        window.removeEventListener('scroll', onScroll);
      }
      function onInput(e) {
        if (e.type === 'keydown' && [32, 33, 34, 35, 36, 38, 40].indexOf(e.keyCode) < 0) return;
        stop();
      }
      function onScroll() {
        /* a jump we did not make (scrollbar drag, anchor, momentum fling) means the guest took over */
        if (Math.abs(window.scrollY - pos) > 3) stop();
      }
      function frame(t) {
        if (!autoOn) return;
        if (!last) last = t;
        var dt = Math.min(64, t - last); last = t;
        var max = document.documentElement.scrollHeight - window.innerHeight;
        if (pos >= max - 1) { stop(); return; }
        pos = Math.min(max, pos + SPEED * dt / 1000);
        window.scrollTo(0, pos);
        raf = requestAnimationFrame(frame);
      }
      stopEvents.forEach(function (p) { p[1].addEventListener(p[0], onInput, { capture: true, passive: true }); });
      window.addEventListener('scroll', onScroll, { passive: true });
      live.unbind.push(stop);
      live.timers.push(setTimeout(function () { pos = window.scrollY; if (autoOn) raf = requestAnimationFrame(frame); }, 1800));
    }

    var shb = $('share'), toast = $('toast');
    if (shb) {
      var say = function (m) { toast.textContent = m; toast.classList.add('show'); setTimeout(function () { toast.classList.remove('show'); }, 2200); };
      on(shb, 'click', function () {
        var url = location.href.split('#')[0], data = { title: ctx.names, text: c.meta.description || ctx.names, url: url };
        if (navigator.share) { navigator.share(data).catch(function () { /* ignore */ }); return; }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { say('تم نسخ رابط الدعوة'); }, function () { say(url); });
        else say(url);
      });
    }
    if (swansLook()) {
      document.documentElement.classList.add('anim2');
      on(window, 'scroll', function () { document.documentElement.classList.toggle('scrolled', window.scrollY > 60); }, { passive: true });
      live.unbind.push(function () { document.documentElement.classList.remove('anim2', 'scrolled'); });
    }

    function reveal() {
      if (shb) shb.hidden = false;
      if (cover) {
        if (cover.classList.contains('gone')) return;
        cover.classList.add('gone');
        live.timers.push(setTimeout(function () { cover.hidden = true; }, 1200));
      }
      var sr = swansLook() ? $('royal') : null;
      if (sr) {
        if (!cover && !ctx.opts.replay) { sr.classList.add('still'); sr.classList.add('play'); }
        else live.timers.push(setTimeout(function () { sr.classList.add('play'); }, 250));
        live.timers.push(setTimeout(function () { var hh = document.querySelector('.r-scroll'); if (hh) hh.classList.add('off'); }, 7000));
      }
      var rs = $('rscene');
      if (rs) { if (!cover && !ctx.opts.replay) rs.classList.add('still'); rs.classList.add('go'); }
      document.documentElement.style.overflow = ''; if (cover) window.scrollTo(0, 0);
      if (bg && bg.play) { var bp = bg.play(); if (bp && bp.catch) bp.catch(function () { /* ignore */ }); }
      if (mbtn) mbtn.hidden = false;
      showHint();
      startAutoScroll();
    }
    if (cover) {
      on(cover, 'click', function () {
        if (opened) return; opened = true;
        cover.classList.add('playing');
        var cvWantsSound = !!cv && (c.media.coverSound === true || c.media.coverSound === 'true');
        if (!ctx.opts.noAutoMusic && !cvWantsSound) playMusic();
        if (cv) {
          /* optional sound of the cover film: always quieter than the music (a share of its level), and only if the file has an audio track */
          var cvSound = c.media.coverSound === true || c.media.coverSound === 'true';
          cv.muted = !cvSound;
          if (cvSound) { try { cv.volume = Math.max(0, Math.min(1, vol * Math.max(0.1, Math.min(1, Number(c.media.coverVolume) || 0.6)))); } catch (e) { /* ignore */ } }
          var p = cv.play();
          if (cvSound && !ctx.opts.noAutoMusic) {
            /* the film's sound and the music start from the same touch; some phones pause the music when the film turns audible, so bring it back */
            playMusic();
            var keepMusic = function () { if (aud && aud.paused && !userPaused) { aud.muted = false; var q = aud.play(); if (q && q.catch) q.catch(function () { /* ignore */ }); } };
            on(cv, 'playing', keepMusic);
            on(cv, 'ended', function () { [0, 250, 700, 1500, 2500].forEach(function (ms) { live.timers.push(setTimeout(keepMusic, ms)); }); });
            [200, 700, 1600, 3200].forEach(function (ms) { live.timers.push(setTimeout(keepMusic, ms)); });
          }
          if (p && p.catch) p.catch(function () { reveal(); });
          var d = (cv.duration && isFinite(cv.duration)) ? cv.duration : 8;
          live.timers.push(setTimeout(reveal, (d + 0.4) * 1000));
          on(cv, 'ended', reveal);
        } else {
          live.timers.push(setTimeout(reveal, 700));
        }
      });
    } else {
      reveal();
    }

    /* scroll reveal */
    var papers = [].slice.call(document.querySelectorAll('.paper, .rsec'));
    papers.forEach(function (p) {
      var kids = [].slice.call(p.children).filter(function (k) { return !k.classList.contains('fl') && !k.classList.contains('hero-top') && !k.classList.contains('pbg') && !k.classList.contains('closing-space'); }), i = 0;
      kids.forEach(function (k) {
        if (k.classList.contains('tl')) { [].forEach.call(k.children, function (li) { li.classList.add('rv'); li.style.setProperty('--d', (0.25 + i * 0.14) + 's'); i++; }); }
        else { k.classList.add('rv'); k.style.setProperty('--d', (0.15 + i * 0.12) + 's'); i++; }
      });
    });
    if ('IntersectionObserver' in window) {
      document.documentElement.classList.add('anim');
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: 0.18 });
      papers.forEach(function (p) { io.observe(p); });
      live.unbind.push(function () { io.disconnect(); document.documentElement.classList.remove('anim'); });
      live.timers.push(setTimeout(function () { papers.forEach(function (p) { p.classList.add('in'); }); }, 12000));
    } else papers.forEach(function (p) { p.classList.add('in'); });

    /* swans first card: the text sits in a box of fixed height over the picture and is centred, so text taller than the box used to
       overflow equally at the top and bottom (the first lines were cut off, out of reach). Now the card grows by exactly the missing
       height. The background is fixed to the screen, so it is not cropped or stretched. Stickers on this card are measured from
       its centre (like the text, which is centred too), so they keep their place relative to the text on every screen height;
       everything below simply moves down. */
    var stg = document.getElementById('stage'), rcn = document.getElementById('rcontent');
    if (stg && rcn && rcn.children.length) {
      var fitStage = function () {
        stg.style.height = ''; stg.style.removeProperty('--sg');
        var a = rcn.firstElementChild, z = rcn.lastElementChild;
        var need = z.offsetTop + z.offsetHeight - a.offsetTop + 28, H = stg.offsetHeight, g = Math.ceil(need / 0.81 - H);
        if (g > 0 && H > 0) { stg.style.height = (H + g) + 'px'; stg.style.setProperty('--sg', g + 'px'); }
      };
      fitStage();
      on(window, 'resize', fitStage); on(window, 'load', fitStage);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitStage);
    }

    /* stickers tied to a section: top = that section's top + offset in width units, recomputed whenever the page reflows */
    var tied = [].slice.call(document.querySelectorAll('.stk-layer .stk[data-sec]'));
    if (tied.length) {
      var mainEl = document.querySelector('main');
      var placeTied = function () {
        tied.forEach(function (st) {
          var sec = mainEl && mainEl.querySelector(':scope > .sec-' + st.dataset.sec), L = st.parentNode;
          if (!sec || !L.clientWidth) return; /* section not on this page: keep the plain offset from the top */
          st.style.top = (sec.offsetTop + parseFloat(st.dataset.y) / 100 * (st.dataset.rel ? sec.offsetHeight : L.clientWidth)) + 'px'; /* rel: % of the section's own height, so it stays at the same spot of the section whatever the phone width */
        });
      };
      placeTied();
      if (window.ResizeObserver && mainEl) { var ro = new ResizeObserver(placeTied); ro.observe(mainEl); live.unbind.push(function () { ro.disconnect(); }); }
      on(window, 'resize', placeTied); on(window, 'load', placeTied);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeTied);
    }

    /* preview only: drag a sticker with the mouse/finger and report its new position to the builder */
    if (PREVIEW) {
      [].forEach.call(document.querySelectorAll('.stk[data-i]'), function (st) {
        on(st, 'pointerdown', function (e) {
          e.preventDefault();
          var box = st.parentNode.getBoundingClientRect(), pos = null, fixed = st.dataset.u === '2', cw = 0, cl = 0;
          if (fixed) { /* width-based units: measure against the nearest container's content box, exactly like cqw does */
            var ce = st.parentNode;
            while (ce && ce !== document.body && !/size/.test(getComputedStyle(ce).containerType || '')) ce = ce.parentNode;
            var cs = getComputedStyle(ce), bb = ce.getBoundingClientRect();
            cw = ce.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); cl = bb.left + ce.clientLeft + parseFloat(cs.paddingLeft);
            if (!(cw > 0)) fixed = false;
          }
          try { st.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
          function mv(ev) {
            if (fixed) {
              var fx = (ev.clientX - cl) / cw * 100, sc = st.dataset.a === 'scene', py = ev.clientY - (sc ? box.top + (document.body.classList.contains('ivory') ? 0.38 * cw : box.height / 2) : box.top), fy = py / cw * 100;
              pos = { x: Math.round(Math.max(-30, Math.min(130, fx)) * 10) / 10, y: Math.round(Math.max(sc ? -400 : -60, Math.min(sc ? 400 : 4000, fy)) * 10) / 10 };
              st.style.left = 'calc(50% + ' + (pos.x - 50) + 'cqw)';
              if (!sc && (swansLook() || document.body.classList.contains('ivory'))) { /* tie it to the section it is over, so it follows that section on every screen */
                st.style.top = py + 'px';
                var secs = [].slice.call(document.querySelectorAll('main > section[class*="sec-"]')), hit = null, key = '';
                secs.forEach(function (e) { if (e.offsetTop <= py && (!hit || e.offsetTop > hit.offsetTop)) hit = e; });
                if (hit) { key = (/(?:^|\s)sec-([a-z]+)/.exec(hit.className) || [])[1] || ''; }
                pos.sec = key; pos.rel = !!(hit && key && key !== 'hero' && document.body.classList.contains('ivory'));
                pos.y = hit && key ? Math.round((py - hit.offsetTop) / (pos.rel ? hit.offsetHeight : cw) * 1000) / 10 : Math.round(py / cw * 1000) / 10;
                return;
              }
              st.style.top = sc ? 'calc(' + (document.body.classList.contains('ivory') ? '38cqw' : '50%') + ' + ' + pos.y + 'cqw)' : pos.y + 'cqw';
              return;
            }
            var x = (ev.clientX - box.left) / box.width * 100, y = (ev.clientY - box.top) / box.height * 100;
            pos = { x: Math.round(Math.max(-30, Math.min(130, x)) * 10) / 10, y: Math.round(Math.max(-30, Math.min(130, y)) * 10) / 10 };
            st.style.left = pos.x + '%'; st.style.top = pos.y + '%';
          }
          function up() {
            st.removeEventListener('pointermove', mv); st.removeEventListener('pointerup', up); st.removeEventListener('pointercancel', up);
            if (pos && window.parent !== window) window.parent.postMessage({ type: 'zaytora-sticker-move', index: +st.dataset.i, x: pos.x, y: pos.y, sec: pos.sec, rel: pos.rel }, location.origin);
          }
          st.addEventListener('pointermove', mv); st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
        });
      });
    }

    /* horizontal programme row: mouse drag (touch already swipes natively) */
    [].forEach.call(document.querySelectorAll('.hs-track'), function (tr) {
      var down = false, sx = 0, sl = 0;
      tr.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') return; down = true; sx = e.clientX; sl = tr.scrollLeft; tr.classList.add('drag'); });
      window.addEventListener('pointermove', function (e) { if (down) tr.scrollLeft = sl - (e.clientX - sx); });
      window.addEventListener('pointerup', function () { down = false; tr.classList.remove('drag'); });
    });

    /* interactive schedule */
    var tl = document.querySelector('.tl');
    if (tl) {
      var lis = [].slice.call(tl.querySelectorAll('li'));
      var fill = document.createElement('div'); fill.className = 'fill'; tl.appendChild(fill);
      var glider = null, gIdx = -2, gTimer = 0;
      if (tl.classList.contains('glide-on')) { glider = document.createElement('i'); glider.className = 'glider'; glider.setAttribute('aria-hidden', 'true'); tl.appendChild(glider); }
      lis.forEach(function (li) {
        var b = li.querySelector('.e');
        if (b.classList.contains('nd')) return;
        function toggle() {
          var open = b.getAttribute('aria-expanded') === 'true';
          lis.forEach(function (o) { o.classList.remove('open'); o.querySelector('.e').setAttribute('aria-expanded', 'false'); });
          if (!open && li.querySelector('.dt')) { li.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
          if (glider) { setTimeout(function () { sched(); }, 480); }
        }
        on(b, 'click', toggle); on(li.querySelector('.t'), 'click', toggle);
      });
      var raf = 0;
      var upd = function () {
        raf = 0;
        var r = tl.getBoundingClientRect(), y = window.innerHeight * 0.62;
        if (!glider) fill.style.height = Math.max(0, Math.min(r.height - 20, y - r.top - 10)) + 'px';
        var last = -1;
        lis.forEach(function (li, n) { var lr = li.getBoundingClientRect(), lit = lr.top + lr.height / 2 < y; li.classList.toggle('lit', lit); if (lit) last = n; });
        /* single rose: glides down to the item the reader has reached, with a little sway while it travels */
        if (glider && lis.length) {
          var k = Math.max(0, last), li = lis[k];
          glider.style.top = (li.offsetTop + li.offsetHeight / 2 - glider.offsetHeight / 2) + 'px';
          fill.style.height = Math.max(0, li.offsetTop + li.offsetHeight / 2 - 10) + 'px'; /* the rose pulls the line down with it */
          if (k !== gIdx) {
            if (gIdx !== -2) { glider.classList.add('moving'); clearTimeout(gTimer); gTimer = setTimeout(function () { glider.classList.remove('moving'); }, 650); }
            gIdx = k;
          }
        }
      };
      var sched = function () { if (!raf) raf = requestAnimationFrame(upd); };
      on(window, 'scroll', sched, { passive: true }); on(window, 'resize', sched); upd();
    }

    /* countdown */
    if ($('count') && ctx.start && ctx.start.ms) {
      var pad = function (n) { return String(n).padStart(2, '0'); };
      var setC = function (id, v) { var el = $(id); if (el && el.textContent !== v) { el.textContent = v; el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick'); } };
      var tick = function () {
        var s = Math.floor(Math.max(0, ctx.start.ms - Date.now()) / 1000);
        setC('d', pad(Math.floor(s / 86400))); setC('h', pad(Math.floor(s % 86400 / 3600))); setC('m', pad(Math.floor(s % 3600 / 60))); setC('s', pad(s % 60));
      };
      tick(); live.timers.push(setInterval(tick, 1000));
    }

    /* congratulation messages at the end of the page (rsvp.mode === 'site' and rsvp.showWishes) */
    var loadWishes = function () {
      var box = $('wishes'), list = $('wishes-l');
      if (!box || !list) return;
      var paint = function (arr) {
        list.textContent = '';
        arr.forEach(function (w) {
          if (!w || !w.message) return;
          var d = document.createElement('div'); d.className = 'wish';
          var p = document.createElement('p'); p.textContent = w.message;
          var s = document.createElement('span'); s.textContent = w.guestName || '';
          d.appendChild(p); d.appendChild(s); list.appendChild(d);
        });
        box.hidden = !list.firstChild;
      };
      var m = /\/invites\/p\/([a-z0-9-]+)/.exec(location.pathname);
      if (PREVIEW || !m) { paint([{ guestName: 'أحمد', message: 'ألف مبروك، بارك الله لكما وبارك عليكما.' }, { guestName: 'سارة', message: 'الله يتمم لكم على خير.' }]); return; }
      fetch('/invites/p/' + m[1] + '/wishes').then(function (r) { return r.ok ? r.json() : []; }).then(paint).catch(function () { /* the page stays without the section */ });
    };
    loadWishes();

    /* book-copy reservation: the request is kept on the site (same-origin proxy of the API) */
    var bform = $('bookres');
    if (bform) {
      var B = c.bookReserve;
      on(bform, 'submit', function (e) {
        e.preventDefault();
        var bn = $('bk-name').value.trim(), berr = $('bk-err'), bbtn = bform.querySelector('button[type=submit]');
        if (!bn) { berr.textContent = B.nameError; berr.hidden = false; $('bk-name').focus(); return; }
        berr.hidden = true;
        var body = { guestName: bn, phone: $('bk-phone').value.trim(), copies: parseInt($('bk-copies').value, 10) || 1, note: $('bk-note').value.trim() };
        if (bbtn) bbtn.disabled = true;
        var bdone = function () {
          var bt = $('bk-thanks'); bt.textContent = fmt(B.thanks, { name: bn }).replace(/\s+([،,.])/g, '$1').trim();
          bform.hidden = true; bt.hidden = false;
        };
        var bfail = function () { if (bbtn) bbtn.disabled = false; berr.textContent = B.sendError; berr.hidden = false; };
        var bm = /\/invites\/p\/([a-z0-9-]+)/.exec(location.pathname);
        if (PREVIEW || !bm) { setTimeout(bdone, 300); return; } /* the builder preview never writes anything */
        fetch('/invites/p/' + bm[1] + '/book-reservations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
          .then(function (r) { if (r.ok) bdone(); else bfail(); }).catch(bfail);
      });
    }

    /* rsvp -> WhatsApp */
    var form = $('rsvp');
    if (form) {
      var R = c.rsvp, gw = $('guestsWrap');
      if (GUEST && GUEST.response) { /* the guest comes back to the same link: show the earlier answer, ready to change */
        var gp = GUEST.response;
        if ($('name')) $('name').value = gp.guestName || '';
        if (form.att) form.att.value = gp.attending === false ? 'no' : 'yes';
        if (gp.attending === false && gw) gw.hidden = true;
        if ($('guests') && gp.guestCount) $('guests').value = String(Math.min(gp.guestCount, GUEST.maxGuests));
        if ($('msg')) $('msg').value = gp.message || '';
      }
      /* rsvp.mode === 'site': send the answer to the site (same-origin proxy of the API) and thank the guest here */
      var submitSite = function (n, yes) {
        var btn = form.querySelector('button[type=submit]'), err = $('err'), noteEl = $('msg'), g = $('guests');
        var body = { guestName: n, attending: form.att ? yes : true, guestCount: yes ? (g ? parseInt(g.value, 10) || 1 : 1) : null, message: noteEl ? noteEl.value.trim() : '' };
        if (GUEST) body.code = GUEST.code;
        if (btn) btn.disabled = true;
        var done = function () {
          var th = $('thanks'); th.textContent = '';
          var t1 = document.createElement('span'); t1.style.display = 'block';
          t1.textContent = fmt(yes ? R.thanksYes : R.thanksNo, { name: n }).replace(/\s+([،,.])/g, '$1').trim();
          /* the thank-you takes the form's place at the same height, so the paper does not shrink and pull everything below it up */
          var keep = form.offsetHeight;
          th.appendChild(t1); form.hidden = true; th.hidden = false;
          if (keep > 0) th.style.cssText += ';min-height:' + keep + 'px;display:flex;flex-direction:column;align-items:center;justify-content:center';
          if ($('cta')) $('cta').hidden = false;
          loadWishes();
        };
        var failed = function () { if (btn) btn.disabled = false; err.textContent = R.sendError; err.hidden = false; };
        var m = /\/invites\/p\/([a-z0-9-]+)/.exec(location.pathname);
        if (PREVIEW || !m) { setTimeout(done, 300); return; } /* the builder preview never writes anything */
        fetch('/invites/p/' + m[1] + '/rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
          .then(function (r) { if (r.ok) done(); else failed(); }).catch(failed);
      };
      on(form, 'change', function () { if (gw && form.att) gw.hidden = form.att.value === 'no'; });
      on(form, 'submit', function (e) {
        e.preventDefault();
        var nameEl = $('name'), n = nameEl ? nameEl.value.trim() : '', err = $('err');
        if (nameEl && !n) { err.hidden = false; nameEl.focus(); return; }
        err.hidden = true;
        var yes = !form.att || form.att.value === 'yes';
        if (R.mode === 'site') { submitSite(n, yes); return; } /* answers are kept on the site instead of opening WhatsApp */
        var lines = [fmt(R.messageHeader, { occasion: c.hero.occasion, names: ctx.names }).trim()];
        if (nameEl) lines.push(R.msgName + ': ' + n);
        if (form.att) lines.push(R.msgAttend + ': ' + (yes ? R.msgYes : R.msgNo));
        if (yes && $('guests')) lines.push(R.msgGuests + ': ' + $('guests').value);
        var noteEl = $('msg'), note = noteEl ? noteEl.value.trim() : '';
        if (note) lines.push(R.msgNote + ': ' + note);
        var msg = encodeURIComponent(lines.join('\n'));
        var urls = [R.whatsapp, R.whatsapp2].map(function (v) { return String(v || '').replace(/\D/g, ''); }).filter(Boolean).map(function (d) { return 'https://wa.me/' + d + '?text=' + msg; });
        var url = urls[0] || '';
        var th = $('thanks'); th.textContent = '';
        var t1 = document.createElement('span'); t1.style.display = 'block';
        t1.textContent = fmt(yes ? R.thanksYes : R.thanksNo, { name: n }).replace(/\s+([،,.])/g, '$1').trim();
        th.appendChild(t1);
        if (urls.length) {
          var t2 = document.createElement('span'); t2.style.cssText = 'display:block;font-family:var(--body);font-size:19px;margin-top:6px';
          t2.textContent = R.thanksHint; th.appendChild(t2);
          urls.forEach(function (u, i) {
            var a = document.createElement('a'); a.className = 'btn gold'; a.href = u; a.target = '_blank'; a.rel = 'noopener';
            a.textContent = urls.length > 1 ? R.openWhatsapp + ' (' + (i + 1) + ')' : R.openWhatsapp;
            if (i) a.style.marginInlineStart = '8px';
            th.appendChild(a);
          });
        }
        form.hidden = true; th.hidden = false;
        if ($('cta')) $('cta').hidden = false; /* the call-to-action appears under the thank-you, for yes and no alike */
        if (urls.length === 1 && !ctx.opts.noAutoMusic) window.open(url, '_blank', 'noopener'); /* with two numbers the guest picks which one */
      });
    }
  }

  /* ---------- boot ---------- */
  function fail(msg) {
    var root = document.getElementById('inv-root');
    root.innerHTML = '<p id="inv-error">' + esc(msg) + '</p>';
  }
  // Preview watermark for an invitation that is not paid yet (the page sends watermark:true). A tiled, low-opacity diagonal
  // stamp over the whole screen, like the studio's preview. It is re-added if it is removed or restyled from the
  // browser tools, and saving pictures from the page (right-click / long-press / drag) is switched off. None of that stops
  // a determined person; the point is that anything copied from the page carries the stamp. It disappears
  // once the invitation is paid (the page is then served without the flag).
  function addWatermark() {
    var tile = "<svg xmlns='http://www.w3.org/2000/svg' width='260' height='190'><g transform='rotate(-35 130 95)' font-family='Arial,sans-serif' font-weight='700' font-size='15' text-anchor='middle' fill='rgba(0,0,0,0.32)' stroke='rgba(255,255,255,0.45)' stroke-width='3' paint-order='stroke'><text x='130' y='82'>\u063a\u064a\u0631 \u0645\u062f\u0641\u0648\u0639\u0629</text><text x='130' y='126'>zaytorainvites.com</text></g></svg>";
    var css = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483000;pointer-events:none;user-select:none;-webkit-user-select:none;opacity:1;visibility:visible;display:block;background-image:url("data:image/svg+xml,' + encodeURIComponent(tile) + '");background-repeat:repeat';
    var el = null;
    function ensure() {
      if (!el || !el.isConnected) { el = document.createElement('div'); el.id = 'inv-wm'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
      if (el.getAttribute('style') !== css) el.setAttribute('style', css);
    }
    ensure();
    new MutationObserver(ensure).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
    setInterval(ensure, 1500);
    ['contextmenu', 'dragstart'].forEach(function (type) {
      document.addEventListener(type, function (e) { e.preventDefault(); }, true);
    });
    var st = document.createElement('style');
    st.textContent = 'img,video{-webkit-user-drag:none;-webkit-touch-callout:none}';
    document.head.appendChild(st);
  }

  function boot() {
    var root = document.createElement('div'); root.id = 'inv-root'; document.body.appendChild(root);
    if (window.__ZAYTORA_INVITE__ && window.__ZAYTORA_INVITE__.watermark === true) addWatermark();
    if (PREVIEW) {
      document.documentElement.classList.add('pv');
      window.addEventListener('message', function (e) {
        if (e.origin !== location.origin || !e.data || e.data.type !== 'zaytora-invite-config') return;
        render(e.data.config, { skipCover: !!e.data.skipCover, keepScroll: !!e.data.skipCover && !e.data.replay, noAutoMusic: true, replay: !!e.data.replay });
      });
      if (window.parent !== window) window.parent.postMessage({ type: 'zaytora-invite-ready' }, location.origin);
      return;
    }
    if (window.__ZAYTORA_INVITE__ && window.__ZAYTORA_INVITE__.config) {
      /* skipCover: editor preview with the cover switched off (the server only sends it on a watermarked preview) */
      var base0 = window.__ZAYTORA_INVITE__.config, skip0 = window.__ZAYTORA_INVITE__.skipCover === true;
      EDIT = window.__ZAYTORA_INVITE__.edit === true && window.parent !== window;
      loadGuest(function () { render(base0, skip0 ? { skipCover: true, noAutoMusic: true } : {}); });
      /* live editing: the customer editor sends the form values (same origin) and the page redraws at once, nothing is saved.
         Only on a watermarked page, i.e. an unpaid copy / template preview, never on a real invitation. */
      if ((window.__ZAYTORA_INVITE__.watermark === true || EDIT) && window.parent !== window) {
        var redraw = function () {
          var cfg = JSON.parse(JSON.stringify(base0 || {}));
          Object.keys(LIVE).forEach(function (path) {
            var v = LIVE[path];
            if (typeof v !== 'string' || !/^[A-Za-z0-9_.]+$/.test(path) || /(^|\.)(__proto__|constructor|prototype)(\.|$)/.test(path)) return;
            var ks = path.split('.'), o = cfg;
            for (var i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
            var last = ks[ks.length - 1];
            if (path === 'rsvp.siteMode') o.mode = v === 'true' ? 'site' : 'whatsapp';
            else if (/^(enabled|musicEnabled|showWishes)$/.test(last) && (v === 'true' || v === 'false')) o[last] = v === 'true';
            else if ((path === 'schedule.items' || path === 'notes.items') && v) { try { var arr = JSON.parse(v), old = Array.isArray(o[last]) ? o[last] : []; if (Array.isArray(arr)) o[last] = arr.map(function (x, i) { var m = {}, k; for (k in (old[i] || {})) m[k] = old[i][k]; for (k in x) m[k] = x[k]; return m; }); } catch (er) { /* keep the template's list */ } }
            else o[last] = v;
            if (path === 'royal.deco.mono.src') o.kind = v ? 'image' : 'letter';
            if (path === 'media.music' && v) o.musicEnabled = true;
          });
          render(cfg, { skipCover: skip0, keepScroll: true, noAutoMusic: true });
        };
        EDIT_REDRAW = redraw;
        window.addEventListener('message', function (e) {
          if (e.origin !== location.origin || !e.data) return;
          if (e.data.type === 'zaytora-edit-setup' && Array.isArray(e.data.allowed)) { ALLOWED = e.data.allowed.map(String); if (EDIT) armEdit(); return; }
          if (e.data.type !== 'zaytora-live-values' || !e.data.values) return;
          LIVE = {}; Object.keys(e.data.values).forEach(function (k) { LIVE[k] = e.data.values[k]; });
          redraw();
        });
        window.parent.postMessage({ type: 'zaytora-live-ready' }, location.origin);
      }
      return;
    }
    fetch(BASE + 'config.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('config ' + r.status); return r.json(); })
      .then(function (cfg) { render(cfg, {}); })
      .catch(function () { fail('تعذّر تحميل الدعوة. يرجى إعادة المحاولة لاحقاً.'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
