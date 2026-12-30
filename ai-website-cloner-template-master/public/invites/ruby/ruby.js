/* ZAYTORA "Ruby" invitation renderer. Same conventions as /invites/_template/invite.js:
   config.json beside the page (or window.__ZAYTORA_INVITE__.config), ?preview=1 / ?edit=1 postMessage protocol,
   RSVP posted to /invites/p/<slug>/rsvp. Every text comes from the config. */
(function () {
  'use strict';
  var PREVIEW = new URLSearchParams(location.search).get('preview') === '1';
  var BASE = location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');
  var EDIT = false, LIVE = {}, ALLOWED = null, EDIT_REDRAW = null, EDIT_WIRED = false, EDIT_TIMER = 0;
  var GUEST = null, HOSTED = !!window.__ZAYTORA_RUBY_HOSTED__, OFF = [];
  function listen(t, ev, fn, o) { t.addEventListener(ev, fn, o); OFF.push([t, ev, fn]); }

  var DEF = {
    meta: { title: '', description: '' },
    theme: { wine: '#8f1225', ink: '#3a0f16', gold: '#c8a24a', paper: '#faf5ef' },
    media: { cover: '', coverPoster: '', glitter: '', glitterPoster: '', hall: '', hallPoster: '', heart: '', heartPoster: '', veil: '', veilPoster: '', music: '', musicEnabled: false, musicVolume: 0.5, coverSound: false, coverVolume: 0.6 },
    hero: { name1: '', name2: '', connector: '&', occasion: '' },
    event: { start: '', end: '', utcOffset: '+00:00' },
    ruby: { lang: 'en', dir: 'ltr', coverHint: '', glitterTop: '', glitterTitle: '', glitterSub: '', letterTitle: '', letterBody: '', dateTitle: '', dateSub: '', dateTime: '', hallTitle: '', hallSub: '', venueTitle: '', countdownTitle: '', countdownLabels: ['Days', 'Hours', 'Minutes', 'Seconds'], sections: {}, dressEyebrow: '', dressTitle: '', colors: [], her: '', him: '', dressNote: '', cta: '', closingText: '', musicLabel: 'Music' },
    location: { enabled: true, venue: '', address: '', mapUrl: '', mapLabel: '' },
    schedule: { enabled: true, title: '', items: [] },
    rsvp: { enabled: true, mode: 'site', whatsapp: '', showGuests: false, maxGuests: 4, title: '', intro: '', nameLabel: '', attendLabel: '', yesLabel: '', noLabel: '', laterLabel: '', guestsLabel: '', noteLabel: '', button: '', sendError: '', nameError: '', thanksYes: '', thanksNo: '', thanksLater: '' },
    footer: ''
  };

  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function merge(def, src) {
    var out = {};
    Object.keys(def).forEach(function (k) {
      var d = def[k], s = src ? src[k] : undefined;
      if (isObj(d)) out[k] = merge(d, isObj(s) ? s : {});
      else if (Array.isArray(d)) out[k] = Array.isArray(s) ? s : d.slice();
      else out[k] = (s === undefined || s === null) ? d : s;
    });
    if (src) Object.keys(src).forEach(function (k) { if (!(k in out)) out[k] = src[k]; });
    return out;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nl(s) { return esc(s).replace(/\r?\n/g, '<br>'); }
  function fmt(t, v) { return String(t).replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : m; }); }
  function resolve(v) {
    v = String(v || '').trim();
    if (!v) return '';
    if (/^(https?:|blob:|data:|\/)/i.test(v)) return v;
    return BASE + v.replace(/^\.?\//, '');
  }
  function parseStart(ev) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String((ev && ev.start) || ''));
    if (!m) return null;
    var off = /^[+-]\d{2}:\d{2}$/.test(ev.utcOffset || '') ? ev.utcOffset : '+00:00';
    var ms = Date.parse(m[1] + '-' + m[2] + '-' + m[3] + 'T' + (m[4] || '00') + ':' + (m[5] || '00') + ':00' + off);
    return { y: +m[1], mo: +m[2], d: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0), hasTime: !!m[4], ms: isNaN(ms) ? null : ms };
  }
  /* editor markers (same attributes the studio understands) */
  function Z(p, multi, ask) {
    var a = ' data-zs="' + String(p).replace(/\./g, '_') + '"';
    if (!EDIT) return a;
    return a + ' data-ze="' + p + '"' + (multi ? ' data-zm="1"' : '') + (ask ? ' data-za="1"' : '');
  }
  function ZI(p) { return EDIT ? ' data-zi="' + p + '"' : ''; }
  function HREF(u) { return EDIT ? ' data-href="' + esc(u) + '"' : ' href="' + esc(u) + '"'; }
  function applyZs(c) {
    var Zs = c && c.zs; if (!Zs || typeof Zs !== 'object') return;
    [].forEach.call(document.querySelectorAll('[data-zs]'), function (e) {
      var z = Zs[e.getAttribute('data-zs')]; if (!z || typeof z !== 'object') return;
      if (typeof z.c === 'string' && /^#[0-9a-fA-F]{6}$/.test(z.c)) e.style.setProperty('color', z.c, 'important');
      var sz = parseInt(z.s, 10); if (sz >= 50 && sz <= 250 && sz !== 100) e.style.zoom = String(sz / 100);
    });
  }

  function vid(src, poster, cls) {
    var s = resolve(src);
    /* a replaced video does not keep the original's still */
    if (s && !/^\/invites\/ruby\/media\//.test(s) && !/^media\//.test(String(src || '')) ) poster = '';
    if (!s) return poster ? '<img class="vbg" src="' + esc(resolve(poster)) + '" alt="">' : '';
    return '<video class="vbg ' + (cls || '') + '" muted playsinline loop preload="metadata" ' + (poster ? 'poster="' + esc(resolve(poster)) + '" ' : '') + 'src="' + esc(s) + '" data-lazy="1"></video>';
  }
  function initials(c) { return (String(c.hero.name1).trim().charAt(0) + ' ' + c.hero.connector + ' ' + String(c.hero.name2).trim().charAt(0)).toUpperCase(); }
  function loc(c) { return c.ruby.lang || 'en'; }
  function pearlsSvg() {
    var s = '<svg id="pearls" viewBox="0 0 92 190" aria-hidden="true"><defs><radialGradient id="pg" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#f1e9e3"/><stop offset=".8" stop-color="#bdb1aa"/><stop offset="1" stop-color="#8f847e"/></radialGradient></defs>';
    var pts = [], i, t;
    for (i = 0; i <= 26; i++) { t = i / 26; pts.push([30 + Math.sin(t * 3.1) * 22, 6 + t * 120]); }
    for (i = 1; i <= 14; i++) { t = i / 14 * Math.PI * 2; pts.push([48 + Math.sin(t) * 16, 150 + (1 - Math.cos(t)) * 16]); }
    pts.forEach(function (p) { s += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="4.6" fill="url(#pg)" stroke="rgba(0,0,0,.25)" stroke-width=".4"/>'; });
    return s + '</svg>';
  }
  function calendar(c, st) {
    if (!st) return '<div class="page"></div>';
    var L = loc(c), first = new Date(Date.UTC(st.y, st.mo - 1, 1)), days = new Date(Date.UTC(st.y, st.mo, 0)).getUTCDate();
    var offset = (first.getUTCDay() + 6) % 7, h = '';
    var wd = []; for (var i = 0; i < 7; i++) { try { wd.push(new Intl.DateTimeFormat(L, { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + i)))); } catch (e) { wd.push('MTWTFSS'.charAt(i)); } }
    wd.forEach(function (w) { h += '<b>' + esc(w) + '</b>'; });
    for (i = 0; i < offset; i++) h += '<span></span>';
    for (var d = 1; d <= days; d++) {
      var dow = (offset + d - 1) % 7, cls = (dow >= 5 ? 'we' : '') + (d === st.d ? ' ev' : '');
      h += '<span class="' + cls.trim() + '"><em>' + d + '</em></span>';
    }
    var mon = '', yr = String(st.y), when = '';
    try { mon = new Intl.DateTimeFormat(L, { month: 'long', timeZone: 'UTC' }).format(first); } catch (e) { mon = String(st.mo); }
    if (st.hasTime) { try { when = c.ruby.dateTime + ' ' + new Intl.DateTimeFormat(L, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, 0, 1, st.h, st.mi))); } catch (e) { when = ''; } }
    return '<div class="page"><div class="mo">' + esc(mon) + '</div><div class="yr">' + esc(yr) + '</div><div class="grid">' + h + '</div>' + (when ? '<div class="when">' + esc(when) + '</div>' : '') + '</div>';
  }

  function build(c, opts) {
    var R = c.ruby, H = c.hero, st = parseStart(c.event), names = H.name1 + ' ' + H.connector + ' ' + H.name2, h = '', S = R.sections || {}; function on(k) { return S[k] !== false; }
    var coverOn = !opts.skipCover && S.cover !== false;
    if (coverOn) h += '<div id="cover" role="button" tabindex="0" aria-label="' + esc(R.coverHint) + '">' + vid(c.media.cover, c.media.coverPoster, 'cv').replace('class="vbg ', 'class="') + '<div class="hint"' + Z('ruby.coverHint', 0, 1) + '>' + esc(R.coverHint) + '</div></div>';
    if (c.media.musicEnabled && c.media.music) h += '<audio id="aud" loop preload="none" src="' + esc(resolve(c.media.music)) + '"></audio><button id="music" type="button" aria-pressed="false" aria-label="' + esc(R.musicLabel) + '"><svg class="on" width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M3 9v6h4l5 4V5L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z"/></svg><svg class="off" width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M3 9v6h4l5 4V5L7 9H3zm13.6 3 2.4-2.4-1.4-1.4-2.4 2.4-2.4-2.4-1.4 1.4 2.4 2.4-2.4 2.4 1.4 1.4 2.4-2.4 2.4 2.4 1.4-1.4z"/></svg></button>';
    h += '<main id="pg">';
    /* glitter */
    if (on('glitter')) h += '<section class="sc glit" id="s-glit">' + vid(c.media.glitter, c.media.glitterPoster, 'gv') + '<canvas id="sparks"></canvas>' +
      '<div class="top"><p' + Z('ruby.glitterTop') + '>' + esc(R.glitterTop) + '</p><div class="mono">' + esc(initials(c)) + '</div></div>' +
      '<div class="bot"><h2 class="script"' + Z('ruby.glitterTitle') + '>' + esc(R.glitterTitle) + '</h2><p' + Z('ruby.glitterSub') + '>' + esc(R.glitterSub) + '</p></div></section>';
    /* letter */
    if (on('letter')) h += '<section class="sc silk" id="s-letter"><div class="in"><div class="letter-wrap"><div class="pearl"></div><div class="card">' +
      '<h2 class="script"' + Z('ruby.letterTitle') + '>' + esc(R.letterTitle) + '</h2><p' + Z('ruby.letterBody', 1) + '>' + nl(R.letterBody) + '</p>' +
      '<div class="sig script"><span' + Z('hero.name1') + '>' + esc(H.name1) + '</span> ' + esc(H.connector) + ' <span' + Z('hero.name2') + '>' + esc(H.name2) + '</span></div></div>' +
      '<div class="envelope"><i class="l"></i><i class="r"></i><i class="b"></i></div></div></div></section>';
    /* film break */
    if (on('hall')) h += '<section class="sc film" id="s-hall">' + vid(c.media.hall, c.media.hallPoster) + '<div class="shade"></div><div class="in"><h2 class="script rv"' + Z('ruby.hallTitle') + '>' + esc(R.hallTitle) + '</h2><p class="rv d1"' + Z('ruby.hallSub') + '>' + esc(R.hallSub) + '</p></div></section>';
    /* save the date */
    if (on('date')) h += '<section class="sc date" id="s-date"><div class="in"><h2 class="script rv"' + Z('ruby.dateTitle') + '>' + esc(R.dateTitle) + '</h2><p class="sub rv d1"' + Z('ruby.dateSub') + '>' + esc(R.dateSub) + '</p>' +
      '<div class="book rv d2"><div class="tab">' + esc(initials(c)) + '</div>' + calendar(c, st) + pearlsSvg() + '</div></div></section>';
    /* venue + schedule + countdown */
    if (on('venue') && (c.location.enabled || (c.schedule.enabled && c.schedule.items.length))) {
      h += '<section class="sc venue" id="s-venue">' + vid(c.media.veil, c.media.veilPoster) + '<div class="shade"></div><div class="in">';
      if (c.location.enabled) {
        h += '<h2 class="script rv"' + Z('ruby.venueTitle') + '>' + esc(R.venueTitle) + '</h2><div class="vn rv d1"' + Z('location.venue') + '>' + esc(c.location.venue) + '</div><div class="ad rv d1"' + Z('location.address') + '>' + esc(c.location.address) + '</div>';
        if (c.location.mapUrl || EDIT) h += '<a class="btn ghost rv d2"' + HREF(c.location.mapUrl || '#') + ' target="_blank" rel="noopener"' + Z('location.mapLabel', 0, 1) + '>' + esc(c.location.mapLabel) + '</a>';
      }
      if (c.schedule.enabled && c.schedule.items.length) {
        h += '<ul class="sch rv d2">' + c.schedule.items.map(function (it, i) { return '<li><b' + Z('schedule.items.' + i + '.time') + '>' + esc(it.time) + '</b><span' + Z('schedule.items.' + i + '.title') + '>' + esc(it.title) + '</span></li>'; }).join('') + '</ul>';
      }
      h += '</div></section>';
    }
    /* countdown (heart film) */
    if (on('countdown') && st && st.ms) h += '<section class="sc film cdwrap" id="s-count">' + vid(c.media.heart, c.media.heartPoster) + '<div class="shade"></div><div class="in"><h2 class="script rv"' + Z('ruby.countdownTitle') + '>' + esc(R.countdownTitle) + '</h2><div class="cd rv d1" id="cd">' + R.countdownLabels.slice(0, 4).map(function (l, i) { return '<div><b data-u="' + i + '">0</b><small' + Z('ruby.countdownLabels.' + i) + '>' + esc(l) + '</small></div>'; }).join('') + '</div></div></section>';
    /* dress code */
    if (on('dress')) h += '<section class="sc dress" id="s-dress"><div class="in"><p class="eb rv"' + Z('ruby.dressEyebrow') + '>' + esc(R.dressEyebrow) + '</p><h2 class="rv d1"' + Z('ruby.dressTitle') + '>' + esc(R.dressTitle) + '</h2>' +
      '<div class="bars">' + R.colors.map(function (k, i) { var ht = 100 - i * 8; return '<div><i style="height:' + ht + '%;background:' + esc(k.color) + ';transition-delay:' + (i * 0.1) + 's"></i><small' + Z('ruby.colors.' + i + '.name') + '>' + esc(k.name) + '</small></div>'; }).join('') + '</div>' +
      '<div class="who rv d2"><span' + Z('ruby.her') + '>' + esc(R.her) + '</span><span' + Z('ruby.him') + '>' + esc(R.him) + '</span></div>' +
      (R.dressNote ? '<p class="dnote rv d3"' + Z('ruby.dressNote', 1) + '>' + nl(R.dressNote) + '</p>' : '') + '</div></section>';
    /* rsvp */
    if (c.rsvp.enabled && on('rsvp')) {
      var Q = c.rsvp;
      h += '<section class="sc rsvp" id="s-rsvp"><div class="lace"></div><div class="paperbox"><h2 class="script"' + Z('rsvp.title') + '>' + esc(Q.title) + '</h2><p class="sub"' + Z('rsvp.intro') + '>' + esc(Q.intro) + '</p>' +
        '<form id="rf" novalidate><label for="rn"' + Z('rsvp.nameLabel', 0, 1) + '>' + esc(Q.nameLabel) + '</label><input type="text" id="rn" name="guestName" autocomplete="name" maxlength="80">' +
        '<fieldset><legend' + Z('rsvp.attendLabel', 0, 1) + '>' + esc(Q.attendLabel) + '</legend>' +
        ['yes', 'no', 'later'].map(function (k, i) { return '<label class="opt"><input type="radio" name="att" value="' + k + '"><span class="r"></span><span' + Z('rsvp.' + k + 'Label', 0, 1) + '>' + esc(Q[k + 'Label']) + '</span></label>'; }).join('') + '</fieldset>' +
        (Q.showGuests ? '<div id="gw" hidden><label for="rg"' + Z('rsvp.guestsLabel', 0, 1) + '>' + esc(Q.guestsLabel) + '</label><select id="rg">' + Array.apply(null, Array(Math.max(1, Math.min(30, +Q.maxGuests || 1)))).map(function (_, i) { return '<option>' + (i + 1) + '</option>'; }).join('') + '</select></div>' : '') +
        '<label for="rm"' + Z('rsvp.noteLabel', 0, 1) + '>' + esc(Q.noteLabel) + '</label><textarea id="rm" maxlength="500"></textarea>' +
        '<p class="err" id="re" hidden></p><button class="btn" type="submit"' + Z('rsvp.button', 0, 1) + '>' + esc(Q.button) + '</button></form><div class="thanks" id="rt" hidden></div></div>' +
        '<div class="fin"><div class="script"' + Z('hero.name1') + '>' + esc(H.name1) + ' ' + esc(H.connector) + ' ' + esc(H.name2) + '</div><p' + Z('ruby.closingText') + '>' + esc(R.closingText) + '</p></div></section>';
    }
    h += '</main>';
    if (c.rsvp.enabled && on('rsvp')) h += '<a class="btn" id="cta" href="#s-rsvp"' + Z('ruby.cta', 0, 1) + '>' + esc(R.cta) + '</a>';
    return h;
  }

  function wire(c, ctx) {
    var $ = function (id) { return document.getElementById(id); }, root = $('inv-root');
    var cover = $('cover'), aud = $('aud'), mbtn = $('music');
    function playMusic() { if (!aud) return; aud.volume = Math.max(0, Math.min(1, +c.media.musicVolume || 0.5)); var p = aud.play(); if (p && p.catch) p.catch(function () {}); if (mbtn) mbtn.setAttribute('aria-pressed', 'true'); }
    if (mbtn) mbtn.addEventListener('click', function () { if (aud.paused) playMusic(); else { userPaused = true; aud.pause(); mbtn.setAttribute('aria-pressed', 'false'); } });
    var userPaused = false, opening = false, resumes = 0;
    /* a phone may pause the music by itself (e.g. when the cover film ends): carry on from the same point, a few times at most */
    function resumeMusic() { if (aud && aud.paused && !userPaused && !document.hidden) { var r = aud.play(); if (r && r.catch) r.catch(function () {}); } }
    if (aud) aud.addEventListener('pause', function () { if (aud.currentTime > 0 && !userPaused && !aud.ended && !document.hidden && resumes < 8) { resumes++; setTimeout(resumeMusic, 120); } });
    function leave() {
      if (!cover || cover.classList.contains('gone')) return;
      cover.classList.add('gone'); document.body.classList.remove('locked');
      var cv = cover.querySelector('video'); if (cv) setTimeout(function () { cv.pause(); }, 1000);
    }
    function open() {
      if (!cover || opening) return; opening = true;
      var cv = cover.querySelector('video'), snd = !!cv && (c.media.coverSound === true || c.media.coverSound === 'true');
      if (!snd) { playMusic(); leave(); return; }
      /* the cover film plays with its sound (quieter than the music) and the music starts from the same touch; the cover leaves when the film ends */
      var mv = Math.max(0.05, Math.min(1, +c.media.musicVolume || 0.5));
      var hint = cover.querySelector('.hint'); if (hint) hint.style.opacity = '0';
      var done = false, fin = function () { if (done) return; done = true; leave(); [0, 250, 700, 1500, 2500].forEach(function (ms) { setTimeout(resumeMusic, ms); }); };
      try { cv.loop = false; cv.currentTime = 0; cv.muted = false; cv.volume = mv * Math.max(0.1, Math.min(1, +c.media.coverVolume || 0.6)); } catch (e) {}
      var q = cv.play(); if (q && q.catch) q.catch(fin);
      playMusic();
      /* some phones pause the music when the film turns audible: bring it back */
      if (aud) [150, 600, 1500, 3000].forEach(function (ms) { setTimeout(resumeMusic, ms); });
      cv.addEventListener('ended', fin);
      setTimeout(fin, Math.min(12, (isFinite(cv.duration) && cv.duration > 0 ? cv.duration : 6) + 0.6) * 1000);
    }
    if (cover) {
      document.body.classList.add('locked');
      var cvv = cover.querySelector('video'); if (cvv) { cvv.muted = true; var pp = cvv.play(); if (pp && pp.catch) pp.catch(function () {}); }
      cover.addEventListener('click', open);
      cover.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    }
    /* videos play only while visible; the glitter one waits for a touch */
    var vids = [].slice.call(document.querySelectorAll('video[data-lazy]'));
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var s = e.target.closest('section'); if (s) s.classList.toggle('in-view', e.isIntersecting && e.intersectionRatio > 0.2);
        var v = e.target.querySelector && e.target.querySelector('video[data-lazy]'); if (!v) return;
        if (v.classList.contains('gv')) { if (!e.isIntersecting && !v.dataset.done) { v.pause(); } return; }
        if (e.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause();
      });
    }, { threshold: [0, 0.2, 0.5] }) : null;
    [].forEach.call(document.querySelectorAll('main > section'), function (s) { if (io) io.observe(s); else s.classList.add('in-view'); });
    /* glitter */
    var gs = $('s-glit'), gv = gs && gs.querySelector('video.gv'), cvs = $('sparks'), ctx2 = cvs && cvs.getContext && cvs.getContext('2d'), sparks = [], raf = 0;
    function resizeC() { if (!cvs) return; cvs.width = cvs.clientWidth; cvs.height = cvs.clientHeight; }
    function burst(x, y, n) { for (var i = 0; i < n; i++) sparks.push({ x: x, y: y, vx: (Math.random() - .5) * 2.2, vy: Math.random() * 1.6 + .4, life: 1, r: Math.random() * 2 + .8 }); if (!raf) raf = requestAnimationFrame(tick); }
    function tick() {
      raf = 0; if (!ctx2) return; ctx2.clearRect(0, 0, cvs.width, cvs.height);
      sparks = sparks.filter(function (p) { p.x += p.vx; p.y += p.vy; p.vy += .05; p.life -= .018; if (p.life <= 0) return false; ctx2.globalAlpha = p.life; ctx2.fillStyle = '#ffe9c2'; ctx2.beginPath(); ctx2.arc(p.x, p.y, p.r, 0, 6.3); ctx2.fill(); return true; });
      if (sparks.length) raf = requestAnimationFrame(tick);
    }
    if (gs && gv) {
      resizeC(); listen(window, 'resize', resizeC);
      var played = false;
      var start = function (e) {
        if (EDIT) return;
        var r = gs.getBoundingClientRect(), pt = (e.touches && e.touches[0]) || e;
        if (ctx2) burst(pt.clientX - r.left, pt.clientY - r.top, 10);
        if (played) return; played = true; gv.dataset.done = '1'; gs.classList.add('played'); gv.loop = false;
        var p = gv.play(); if (p && p.catch) p.catch(function () {});
        gv.addEventListener('ended', function () { var n = $('s-letter'); if (n && gs.getBoundingClientRect().bottom > innerHeight * .5) n.scrollIntoView({ behavior: 'smooth' }); }, { once: true });
      };
      gs.addEventListener('pointerdown', start); gs.addEventListener('pointermove', function (e) { if (e.pressure > 0 && !played) start(e); else if (e.pressure > 0 && ctx2 && Math.random() < .4) { var r = gs.getBoundingClientRect(); burst(e.clientX - r.left, e.clientY - r.top, 3); } });
      if (ctx.opts.skipCover || EDIT) { gv.loop = true; gv.dataset.done = ''; }
    }
    /* countdown */
    var cd = $('cd'), st = parseStart(c.event);
    if (cd && st && st.ms) {
      var us = cd.querySelectorAll('[data-u]');
      var tickCd = function () { var d = Math.max(0, st.ms - Date.now()), v = [Math.floor(d / 864e5), Math.floor(d / 36e5) % 24, Math.floor(d / 6e4) % 60, Math.floor(d / 1e3) % 60]; for (var i = 0; i < 4; i++) if (us[i]) us[i].textContent = v[i]; };
      tickCd(); ctx.timer = setInterval(tickCd, 1000);
    }
    /* call-to-action: shown from the dress-code scene until the RSVP scene is on screen */
    var cta = $('cta'), rs = $('s-rsvp'), dr = $('s-dress');
    if (cta && rs) {
      var place = function () {
        var a = dr ? dr.getBoundingClientRect().top < innerHeight * 0.6 : true, b = rs.getBoundingClientRect().top < innerHeight * 0.65;
        cta.classList.toggle('off', !a || b);
      };
      cta.classList.add('off'); place();
      listen(window, 'scroll', place, { passive: true }); listen(window, 'resize', place);
      cta.addEventListener('click', function (e) { if (EDIT) return; e.preventDefault(); rs.scrollIntoView({ behavior: 'smooth' }); });
    }
    /* rsvp */
    var form = $('rf');
    if (form) {
      var Q = c.rsvp, gw = $('gw');
      form.addEventListener('change', function () { if (gw && form.att) gw.hidden = form.att.value !== 'yes'; });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var n = $('rn').value.trim(), err = $('re'), val = form.att.value || 'yes';
        if (!n) { err.textContent = Q.nameError; err.hidden = false; $('rn').focus(); return; }
        err.hidden = true;
        var yes = val === 'yes', body = { guestName: n, attending: yes, guestCount: yes ? ($('rg') ? parseInt($('rg').value, 10) || 1 : 1) : null, message: $('rm').value.trim() };
        if (GUEST) body.code = GUEST.code;
        var btn = form.querySelector('button[type=submit]');
        var done = function () { var th = $('rt'); th.textContent = fmt(val === 'yes' ? Q.thanksYes : val === 'no' ? Q.thanksNo : Q.thanksLater, { name: n }); form.hidden = true; th.hidden = false; };
        var failed = function () { if (btn) btn.disabled = false; err.textContent = Q.sendError; err.hidden = false; };
        if (val === 'later') { done(); return; } /* nothing to record yet */
        if (Q.mode !== 'site') {
          var urls = String(Q.whatsapp || '').replace(/\D/g, '');
          var msg = encodeURIComponent((c.hero.name1 + ' ' + c.hero.connector + ' ' + c.hero.name2 + '\n' + Q.nameLabel + ': ' + n + '\n' + (yes ? Q.yesLabel : Q.noLabel) + (body.message ? '\n' + body.message : '')));
          done(); if (urls) window.open('https://wa.me/' + urls + '?text=' + msg, '_blank'); return;
        }
        var m = /\/invites\/p\/([a-z0-9-]+)/.exec(location.pathname);
        if (PREVIEW || EDIT || !m) { setTimeout(done, 300); return; }
        if (btn) btn.disabled = true;
        fetch('/invites/p/' + m[1] + '/rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
          .then(function (r) { if (r.ok) done(); else failed(); }).catch(failed);
      });
    }
    applyZs(c);
    if (EDIT && !HOSTED) armEdit();
  }

  /* ===== click-to-edit (customer studio only): same messages as the main renderer ===== */
  function toParent(m) { try { window.parent.postMessage(m, location.origin); } catch (e) {} }
  var COARSE = (function () { try { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) { return false; } })();
  function zeValue(path) {
    var els = [].slice.call(document.querySelectorAll('[data-ze]')).filter(function (e) { return e.getAttribute('data-ze') === path; });
    if (!els.length) return '';
    var multi = els[0].getAttribute('data-zm'), t = String(els[0].innerText == null ? els[0].textContent : els[0].innerText).replace(/\u00a0/g, ' ').replace(/\r/g, '');
    return multi ? t.replace(/\n+$/, '') : t.replace(/\s*\n\s*/g, ' ').trim();
  }
  function armEdit() {
    var can = (function () { try { var d = document.createElement('div'); d.contentEditable = 'plaintext-only'; return d.contentEditable === 'plaintext-only'; } catch (e) { return false; } })();
    function ok(p) { if (!ALLOWED) return true; return ALLOWED.indexOf(p) >= 0 || ALLOWED.some(function (a) { return p.indexOf(a + '.') === 0; }); }
    [].forEach.call(document.querySelectorAll('[data-ze]'), function (e) {
      if (!ok(e.getAttribute('data-ze'))) { e.removeAttribute('contenteditable'); e.classList.remove('ze'); return; }
      if (!COARSE && !e.hasAttribute('data-za')) { e.setAttribute('contenteditable', can ? 'plaintext-only' : 'true'); e.setAttribute('spellcheck', 'false'); }
      e.classList.add('ze');
    });
    [].forEach.call(document.querySelectorAll('[data-zi]'), function (e) { if (ok(e.getAttribute('data-zi'))) e.classList.add('zi'); });
    if (EDIT_WIRED) return; EDIT_WIRED = true;
    var cur = null, orig = '';
    function ze(t) { return t && t.closest ? t.closest('[data-ze]') : null; }
    document.addEventListener('focusin', function (e) { var el = ze(e.target); if (!el || !el.classList.contains('ze')) return; clearTimeout(EDIT_TIMER); cur = el.getAttribute('data-ze'); orig = zeValue(cur); toParent({ type: 'zaytora-edit-focus', path: cur, rel: '', multi: !!el.getAttribute('data-zm') }); });
    document.addEventListener('input', function (e) { var el = ze(e.target); if (!el) return; toParent({ type: 'zaytora-edit-input', path: el.getAttribute('data-ze'), value: zeValue(el.getAttribute('data-ze')) }); });
    document.addEventListener('focusout', function (e) {
      var el = ze(e.target); if (!el) return; var path = el.getAttribute('data-ze'), v = zeValue(path);
      if (path === cur && v !== orig) { LIVE[path] = v; toParent({ type: 'zaytora-edit-commit', path: path, value: v }); }
      cur = null; clearTimeout(EDIT_TIMER); EDIT_TIMER = setTimeout(function () { if (!ze(document.activeElement) && EDIT_REDRAW) EDIT_REDRAW(); }, 350);
    });
    document.addEventListener('keydown', function (e) { var el = ze(e.target); if (!el) return; if (e.key === 'Enter' && !el.getAttribute('data-zm')) { e.preventDefault(); el.blur(); } if (e.key === 'Escape') el.blur(); });
    document.addEventListener('paste', function (e) { var el = ze(e.target); if (!el) return; e.preventDefault(); var t = (e.clipboardData || window.clipboardData).getData('text') || ''; if (!el.getAttribute('data-zm')) t = t.replace(/\s*\n\s*/g, ' '); document.execCommand('insertText', false, t); });
    document.addEventListener('click', function (e) {
      var im = e.target && e.target.closest ? e.target.closest('[data-zi]') : null, tz = ze(e.target);
      if (tz && tz.classList.contains('ze') && (COARSE || tz.hasAttribute('data-za'))) { e.preventDefault(); e.stopPropagation(); var tp = tz.getAttribute('data-ze'); toParent({ type: 'zaytora-edit-focus', path: tp, rel: '', multi: !!tz.getAttribute('data-zm'), ask: true, value: zeValue(tp) }); return; }
      var lk = e.target && e.target.closest ? e.target.closest('a[href], button[type=submit]') : null; if (lk && !im) e.preventDefault();
      if (im) { e.preventDefault(); e.stopPropagation(); toParent({ type: 'zaytora-edit-focus', path: im.getAttribute('data-zi'), image: true, rel: '', ask: true }); return; }
      if (!ze(e.target)) toParent({ type: 'zaytora-edit-focus', path: null });
    }, true);
  }

  var TIMER = null;
  function render(raw, opts) {
    opts = opts || {};
    var c = merge(DEF, raw || {});
    var keep = window.pageYOffset || 0;
    var root = document.getElementById('inv-root');
    if (TIMER) { clearInterval(TIMER); TIMER = null; }
    OFF.forEach(function (o) { o[0].removeEventListener(o[1], o[2]); }); OFF = [];
    document.body.classList.remove('locked');
    var ctx = { opts: opts, timer: null };
    document.documentElement.lang = c.ruby.lang || 'en';
    document.documentElement.dir = c.ruby.dir === 'rtl' ? 'rtl' : 'ltr';
    var th = c.theme, rs = document.documentElement.style;
    ['wine', 'ink', 'gold', 'paper'].forEach(function (k) { if (/^#[0-9a-fA-F]{6}$/.test(th[k] || '')) rs.setProperty('--' + k, th[k]); });
    root.innerHTML = build(c, opts);
    document.title = c.meta.title || (c.hero.name1 + ' ' + c.hero.connector + ' ' + c.hero.name2);
    wire(c, ctx); TIMER = ctx.timer;
    if (opts.keepScroll) window.scrollTo(0, keep);
  }
  function fail(msg) { var r = document.getElementById('inv-root'); r.innerHTML = '<p style="padding:40px;text-align:center;color:#fff">' + esc(msg) + '</p>'; }

  function boot() {
    var root = document.createElement('div'); root.id = 'inv-root'; document.body.appendChild(root);
    var Z0 = window.__ZAYTORA_INVITE__;
    if (PREVIEW) {
      document.documentElement.classList.add('pv');
      window.addEventListener('message', function (e) { if (e.origin !== location.origin || !e.data || e.data.type !== 'zaytora-invite-config') return; render(e.data.config, { skipCover: true, keepScroll: !!e.data.skipCover && !e.data.replay }); });
      if (window.parent !== window) window.parent.postMessage({ type: 'zaytora-invite-ready' }, location.origin);
      return;
    }
    if (Z0 && Z0.config) {
      var base0 = Z0.config, skip0 = Z0.skipCover === true;
      EDIT = Z0.edit === true && window.parent !== window;
      render(base0, skip0 || EDIT ? { skipCover: true } : {});
      if ((Z0.watermark === true || EDIT) && window.parent !== window) {
        EDIT_REDRAW = function () {
          var cfg = JSON.parse(JSON.stringify(base0 || {}));
          Object.keys(LIVE).forEach(function (path) {
            var v = LIVE[path];
            if (typeof v !== 'string' || !/^[A-Za-z0-9_.]+$/.test(path) || /(^|\.)(__proto__|constructor|prototype)(\.|$)/.test(path)) return;
            var ks = path.split('.'), o = cfg;
            for (var i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
            var last = ks[ks.length - 1];
            if (path === 'rsvp.siteMode') o.mode = v === 'true' ? 'site' : 'whatsapp';
            else if (/^(enabled|musicEnabled|showGuests)$/.test(last) && (v === 'true' || v === 'false')) o[last] = v === 'true';
            else o[last] = v;
          });
          render(cfg, { skipCover: true, keepScroll: true });
        };
        window.addEventListener('message', function (e) {
          if (e.origin !== location.origin || !e.data) return;
          if (e.data.type === 'zaytora-edit-setup' && Array.isArray(e.data.allowed)) { ALLOWED = e.data.allowed.map(String); if (EDIT) armEdit(); return; }
          if (e.data.type !== 'zaytora-live-values' || !e.data.values) return;
          LIVE = {}; Object.keys(e.data.values).forEach(function (k) { LIVE[k] = e.data.values[k]; });
          EDIT_REDRAW();
        });
        window.parent.postMessage({ type: 'zaytora-live-ready' }, location.origin);
      }
      return;
    }
    fetch(BASE + 'config.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (cfg) { render(cfg, {}); }).catch(function () { fail('Could not load the invitation.'); });
  }
  if (HOSTED) {
    /* loaded by invite.js (builder preview, saved invitations): it keeps the editor / live-values plumbing and calls this to draw */
    window.ZayRuby = { render: function (raw, opts, host) { host = host || {}; EDIT = !!host.edit; GUEST = host.guest || null; PREVIEW = !!host.preview; if (!document.getElementById('inv-root')) { var r = document.createElement('div'); r.id = 'inv-root'; document.body.appendChild(r); } render(raw, opts || {}); } };
    if (window.__ZAYTORA_RUBY_READY__) window.__ZAYTORA_RUBY_READY__();
    return;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
