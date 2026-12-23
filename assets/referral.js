(function () {
  'use strict';
  var site = window.site, el = site.el, t = site.t;
  var params = new URLSearchParams(location.search);
  var PAGE = document.body.getAttribute('data-page') || ''; // which landing page this is: '', 'salesagent', 'developers', 'texas' or 'agents'
  var US_AGENT = PAGE === 'texas' || PAGE === 'agents'; // the two English pages that hire US life insurance agents
  var ref = (params.get('ref') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  // "Keller" is the CEO's own QR code; printed codes without ?src= are his.
  var source = (params.get('src') || ({ salesagent: 'PR-SalesAgent', developers: 'KS-Developers', texas: 'TX-LicensedAgent', agents: 'US-LicensedAgent' }[PAGE] || 'Keller')).slice(0, 40);
  var OTHER_SCHOOL = 'Other university';
  var MAX_CV = 4 * 1024 * 1024;
  var config = null, openings = [], configFailed = false;
  var DEFAULT_VIDEO_URL = 'https://cap.so/s/n2rw42bn43s38qm';
  // Visitors reading the page in Spanish get the Spanish recording; everyone else gets the CRM's video or the default.
  var SPANISH_VIDEO_URL = 'https://cap.so/s/jwrjg5ms09wpnn3';
  var sheet = document.getElementById('sheet');

  site.apply();
  requestAnimationFrame(function () { document.documentElement.classList.add('ready'); });

  /* Scroll reveal: each marked block rises in once as it enters the screen; "stagger" blocks
     cascade their children. Content is only hidden once this runs (no script, nothing hidden),
     and whatever is already on screen is revealed in the observer's first callback. */
  if (window.IntersectionObserver && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var stagger = function (block) {
      Array.prototype.forEach.call(block.children, function (child, i) { child.style.setProperty('--i', Math.min(i, 8)); });
    };
    var waiting = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
    var reveal = function (el) {
      if (el.getAttribute('data-reveal') === 'stagger') stagger(el);
      el.classList.add('in');
      seen.unobserve(el);
    };
    // A fast fling can carry a block past the screen between two observer checks. Whenever
    // anything reveals, everything above it reveals too, so nothing already passed stays hidden.
    var seen = new IntersectionObserver(function (entries) {
      if (!entries.some(function (entry) { return entry.isIntersecting; })) return;
      waiting = waiting.filter(function (el) {
        if (el.getBoundingClientRect().top > window.innerHeight * 0.9) return true;
        reveal(el);
        return false;
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    waiting.forEach(function (el) { seen.observe(el); });
    document.documentElement.classList.add('reveal-ready');
  }
  // ?role=<slug> opens that job: the card is highlighted and the application form opens with the role chosen.
  // A job's short link is /j/<slug>; the older ?role=<slug> form still works.
  var pathRole = (location.pathname.match(/^\/j\/([a-z0-9-]+)\/?$/i) || [])[1] || '';
  var roleParam = (params.get('role') || pathRole).toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60);
  var roleHandled = false;
  function slugOf(opening) { return opening.slug || String(opening.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  // A role's own link: this page, the role, and the partner's code when the visitor came through one.
  function roleLink(opening) {
    // Mérida jobs get a /j/<slug> link (with a link preview); the Kosovo page links back to itself.
    var url = PAGE === 'developers' ? new URL('/developers?role=' + slugOf(opening), location.origin) : new URL('/j/' + slugOf(opening), location.origin);
    if (ref) url.searchParams.set('ref', ref);
    return url.toString();
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var box = el('textarea', { readonly: '', 'aria-hidden': 'true', style: 'position:fixed;opacity:0;pointer-events:none' });
      box.value = text; document.body.appendChild(box); box.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      box.remove(); ok ? resolve() : reject();
    });
  }
  var inviteNote = document.getElementById('invite');
  if (ref && inviteNote) inviteNote.hidden = false;
  // Illustrative referral card in the partner band. Its QR opens this page without any ?ref= code,
  // so scanning the example can never attribute an application to a made-up partner.
  (function () {
    var qr = document.getElementById('ref-qr');
    var host = document.getElementById('ref-host');
    if (host) host.textContent = location.host;
    var data = qr && site.qr(location.origin + location.pathname, 6);
    if (data) qr.src = data; else if (qr) qr.hidden = true;
  })();


  /* ── Which roles and schools each page offers ──────────────────
     The CRM holds every position and school; each landing page shows only its own. Titles are matched
     case-insensitively against the CRM's titles so the value sent back is always the CRM's own. If a
     page's list would come out empty (for example a position was renamed in the CRM) the CRM's full
     list is used rather than showing nothing. */
  var CITY_ROLES = ['Sales Agent', 'Sales Manager', 'Customer Support Representative', 'Customer Support Manager']; // Puerto Rico, and the core of Mérida
  var MERIDA_ROLES = ['Sales Agent', 'Sales Manager', 'Customer Support Manager', 'Executive Assistant', 'Office Receptionist', 'Videographer', 'Content Creators', 'Social Media Manager', 'Finance / Accounting', 'Software Engineer']; // Mérida (no Customer Support Representative)
  var DEV_ROLES = ['Full-Stack React / Next.js Developer', 'Full-Stack AI/ML Developer (Voice AI)', 'Technical Recruiter']; // Kosovo
  var KOSOVO_SCHOOLS = ['Not in university', 'Starting university next year',
    'Universiteti i Prishtinës “Hasan Prishtina”', 'Universiteti i Prizrenit “Ukshin Hoti”', 'Universiteti i Pejës “Haxhi Zeka”',
    'Universiteti i Mitrovicës “Isa Boletini”', 'Universiteti i Gjilanit “Kadri Zeka”', 'Universiteti i Gjakovës “Fehmi Agani”',
    'Universiteti i Shkencave të Aplikuara – Ferizaj', 'Kolegji AAB', 'Kolegji UBT', 'Kolegji Universum – UNI', 'RIT Kosovo – A.U.K',
    'Cacttus Education', 'PROED Academy', 'Shkolla Profesionale e UBT-së', OTHER_SCHOOL];
  var US_AGENT_ROLES = ['Licensed Agent'];
  function norm(text) { return String(text || '').trim().toLowerCase(); }
  function shapeRoles(all) {
    var wanted = PAGE === 'developers' ? DEV_ROLES : US_AGENT ? US_AGENT_ROLES : PAGE === 'salesagent' ? CITY_ROLES : MERIDA_ROLES;
    var out = wanted.map(function (title) {
      var hit = all.filter(function (o) { return norm(o.title) === norm(title); })[0];
      return hit || (PAGE === 'developers' ? { title: title, title_es: title, vacancies: 0, location: 'Kosovo' } : US_AGENT ? { title: title, title_es: title, vacancies: 0, location: PAGE === 'texas' ? 'Texas' : 'United States' } : null);
    }).filter(Boolean);
    return out.length ? out : all;
  }
  function shapeConfig(cfg) {
    cfg = cfg || {};
    if (PAGE === 'developers') {
      cfg.crmSchools = (cfg.schoolOptions || []).map(function (o) { return o.value; }); // what the CRM accepts, kept before the Kosovo list replaces it
      cfg.schoolOptions = KOSOVO_SCHOOLS.map(function (name) { return { value: name, es: name }; });
    }
    return cfg;
  }

  /* ── Roles and video from the CRM ─────────────────────────── */
  function loadConfig() {
    fetch(site.API + '/api/referrals?roles=1', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (data) { configFailed = false; config = shapeConfig(data.formConfig); openings = shapeRoles(data.roles || []); renderRoles(); })
      .catch(function () { configFailed = true; renderRoles(); });
  }
  loadConfig();

  // Role icons: picked from words in the title (English or Spanish), with a briefcase as the fallback.
  var ROLE_ICONS = [
    [/engineer|develop|software|desarroll|ingenier|program/i, 'i-code'],
    [/sales|ventas|vendedor/i, 'i-r-sales'],
    [/support|soporte|atenci|customer|servicio|cliente/i, 'i-r-support'],
    [/recruit|reclut|talent|talento/i, 'i-r-people'],
    [/market|content|social|contenido|video|film/i, 'i-r-mkt'],
    [/admin|assistant|asistente|operations|operaci|complian|cumplim|reception|recepci|financ|account|contab/i, 'i-r-admin']
  ];
  function roleIcon(text) {
    for (var i = 0; i < ROLE_ICONS.length; i++) if (ROLE_ICONS[i][0].test(text)) return ROLE_ICONS[i][1];
    return 'i-r-job';
  }
  function svgIcon(id) {
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), use = document.createElementNS(NS, 'use');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }

  // The share messages name Mérida; on the Kosovo page they name Kosovo.
  function place(text) { return PAGE === 'developers' ? text.replace('Mérida', 'Kosovo') : text; }
  function renderRoles() {
    var list = document.getElementById('roles');
    if (!list) return; // pages without a roles list (for example /salesagent)
    list.textContent = '';
    if (configFailed || !openings.length) {
      var key = configFailed ? 'careers.offline' : 'careers.none';
      var empty = el('li', { class: 'roles-empty' }, [el('span', { 'data-i18n': key, text: t(key) })]);
      if (configFailed) {
        var retry = el('button', { type: 'button', class: 'btn btn-line roles-retry', 'data-i18n': 'careers.retry', text: t('careers.retry') });
        retry.addEventListener('click', function () {
          retry.disabled = true;
          retry.textContent = t('careers.loading');
          loadConfig();
        });
        empty.appendChild(retry);
      }
      list.appendChild(empty);
      return;
    }
    openings.forEach(function (opening) {
      var title = site.pick(opening.title, opening.title_es);
      var description = site.pick(opening.description, opening.description_es);
      var vacancy = opening.vacancies > 1 ? t('careers.openings').replace('{n}', opening.vacancies) : opening.vacancies === 1 ? t('careers.opening') : '';
      // Tags come from the location text ("Mérida · Part time" becomes two tags). A pin marks a place, a clock marks a schedule.
      var tags = String(opening.location || '').split(/\s*[·•|]\s*/).filter(Boolean).map(function (part) {
        var schedule = /part|full|medio|complet|tiempo|hour|hora/i.test(part);
        return el('span', { class: 'role-tag' }, [svgIcon(schedule ? 'i-clock' : 'i-pin'), el('span', { text: part })]);
      });
      var top = el('span', { class: 'role-top' }, [
        el('span', { class: 'role-ico', 'aria-hidden': 'true' }, [svgIcon(roleIcon(opening.title + ' ' + (opening.title_es || '')))]),
        vacancy ? el('span', { class: 'role-chip', text: vacancy }) : null
      ]);
      var button = el('button', { type: 'button', class: 'role', 'aria-label': t('careers.applyRole') + ': ' + title }, [
        top,
        el('span', { class: 'role-title', text: title }),
        tags.length ? el('span', { class: 'role-meta' }, tags) : null,
        description ? el('span', { class: 'role-desc', text: description }) : null,
        el('span', { class: 'role-foot', 'aria-hidden': 'true' }, [el('span', { text: t('cta.apply') }), el('span', { class: 'role-go' })])
      ]);
      button.addEventListener('click', function () { openForm('apply', opening.title); });
      var link = roleLink(opening);
      var shareText = place(t('careers.shareMsg')).replace('{role}', title).replace('{url}', link);
      var share = el('a', { class: 'role-share', href: 'https://wa.me/?text=' + encodeURIComponent(shareText), target: '_blank', rel: 'noopener noreferrer', 'aria-label': t('careers.share') + ': ' + title }, [
        svgIcon('i-whatsapp'), el('span', { text: t('careers.share') })
      ]);
      // On a phone the share sheet carries the link to any app; elsewhere the WhatsApp link above is followed.
      share.addEventListener('click', function (e) {
        if (!navigator.share) return;
        e.preventDefault();
        navigator.share({ title: title, text: place(t('careers.shareText')).replace('{role}', title), url: link }).catch(function () {});
      });
      var copy = el('button', { type: 'button', class: 'role-copy', 'aria-label': t('careers.copyLink') + ': ' + title }, [svgIcon('i-link')]);
      copy.addEventListener('click', function () {
        copyText(link).then(function () {
          copy.setAttribute('data-msg', t('careers.copied')); copy.classList.add('is-copied');
          setTimeout(function () { copy.classList.remove('is-copied'); }, 1800);
        }).catch(function () { window.prompt(t('careers.copyLink'), link); });
      });
      var item = el('li', { 'data-slug': slugOf(opening) }, [button, share, copy]);
      item.style.setProperty('--i', Math.min(list.children.length, 8)); // cascade order if the list hasn't revealed yet
      list.appendChild(item);
    });
    applyRoleLink();
  }

  // Opened from a role link, the Mérida hero speaks about that job instead of the general invitation.
  function heroSet(node, text) {
    if (!node) return;
    if (node.hasAttribute('data-i18n')) { node.setAttribute('data-i18n-orig', node.getAttribute('data-i18n')); node.removeAttribute('data-i18n'); }
    node.textContent = text;
  }
  function heroReset(node) {
    var key = node && node.getAttribute('data-i18n-orig');
    if (!key) return;
    node.setAttribute('data-i18n', key); node.removeAttribute('data-i18n-orig');
    node.textContent = t(key);
  }
  function seeAllRoles(e) {
    if (e) e.preventDefault();
    roleParam = '';
    var url = new URL(location.href); url.searchParams.delete('role');
    var back = /^\/j\//.test(url.pathname) ? '/merida' : url.pathname; // a /j/<slug> link goes back to the Mérida page
    history.replaceState(null, '', back + url.search + url.hash);
    applyRoleLink();
    var careers = document.getElementById('careers');
    if (careers) careers.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function heroForRole(hit, title) {
    var h1a = document.getElementById('hero-h1a');
    if (!h1a) return; // only the Mérida page has this hero
    var facts = document.getElementById('hero-facts');
    var partner = document.getElementById('hero-partner');
    var description = site.pick(hit.description, hit.description_es);
    heroSet(document.getElementById('hero-place'), t('role.heroKicker'));
    heroSet(h1a, title);
    heroSet(document.getElementById('hero-h1b'), t('role.heroTail'));
    heroSet(document.getElementById('hero-lede'), description || t('role.heroLede'));
    if (facts) {
      facts.textContent = '';
      var items = String(hit.location || '').split(/\s*[·•|]\s*/).filter(Boolean).map(function (part) { return ['i-pin', part]; });
      if (hit.vacancies > 1) items.push(['i-user', t('careers.openings').replace('{n}', hit.vacancies)]);
      items.push(['i-globe', t('role.factUS')], ['i-clock', t('role.factHours')], ['i-cap', t('role.factTraining')]);
      items.forEach(function (it) { facts.appendChild(el('li', {}, [svgIcon(it[0]), el('span', { text: it[1] })])); });
      facts.hidden = false;
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-open="apply"]'), function (b) {
      if (b.closest('#roles')) return;
      b.setAttribute('data-role', hit.title); b.setAttribute('data-role-label', title);
    });
    var heroApply = document.querySelector('.hero-actions [data-open="apply"]');
    heroSet(heroApply, t('role.heroApply'));
    if (partner) {
      if (partner.hasAttribute('data-open')) { partner.setAttribute('data-open-orig', partner.getAttribute('data-open')); partner.removeAttribute('data-open'); partner.addEventListener('click', seeAllRoles); }
      heroSet(partner, t('role.all'));
    }
  }
  function heroForDefault() {
    var h1a = document.getElementById('hero-h1a');
    if (!h1a) return;
    ['hero-place', 'hero-h1a', 'hero-h1b', 'hero-lede'].forEach(function (id) { heroReset(document.getElementById(id)); });
    var facts = document.getElementById('hero-facts'); if (facts) facts.hidden = true;
    Array.prototype.forEach.call(document.querySelectorAll('[data-open="apply"]'), function (b) { b.removeAttribute('data-role'); b.removeAttribute('data-role-label'); });
    heroReset(document.querySelector('.hero-actions [data-open="apply"]'));
    var partner = document.getElementById('hero-partner');
    if (partner && partner.hasAttribute('data-open-orig')) {
      partner.setAttribute('data-open', partner.getAttribute('data-open-orig')); partner.removeAttribute('data-open-orig');
      partner.removeEventListener('click', seeAllRoles);
      heroReset(partner);
    }
  }

  function applyRoleLink() {
    var banner = document.getElementById('role-banner');
    var hit = roleParam ? openings.filter(function (o) { return slugOf(o) === roleParam; })[0] : null;
    var list = document.getElementById('roles');
    if (list) Array.prototype.forEach.call(list.children, function (li) { li.classList.toggle('is-targeted', !!hit && li.getAttribute('data-slug') === roleParam); });
    if (!hit) { if (banner) banner.hidden = true; heroForDefault(); return; } // an unknown or closed role just shows the normal page
    var title = site.pick(hit.title, hit.title_es);
    heroForRole(hit, title);
    if (banner) {
      banner.querySelector('.role-banner-text').textContent = t('role.banner').replace('{role}', title);
      banner.hidden = false;
    }
    if (roleHandled) return;
    roleHandled = true;
    if (window.gtag) try { gtag('event', 'role_link_open', { role: roleParam }); } catch (e) {}
    var card = list && list.querySelector('.is-targeted');
    if (card) card.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    openForm('apply', hit.title, { linkedRole: title });
  }
  var bannerAll = document.getElementById('role-banner-all');
  if (bannerAll) bannerAll.addEventListener('click', seeAllRoles);

  // The player speaks the page's language (Spanish by default): its controls, and captions in
  // that language when the video has them. Read at play time, so a language switch carries over.
  function embedUrl(url) {
    var m, lang = site.lang;
    if ((m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/))) return 'https://www.youtube-nocookie.com/embed/' + m[1] + '?autoplay=1&rel=0&hl=' + lang + '&cc_lang_pref=' + lang + (lang === 'es' ? '&cc_load_policy=1' : '');
    if ((m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/))) return 'https://player.vimeo.com/video/' + m[1] + '?autoplay=1&texttrack=' + lang;
    if ((m = url.match(/loom\.com\/(?:share|embed)\/([\w]+)/))) return 'https://www.loom.com/embed/' + m[1] + '?autoplay=1';
    return '';
  }
  // The thumbnail and play button are plain HTML, so they show before any script or API answer.
  // Nothing from the player loads until the visitor taps it. If the CRM has not answered yet, the
  // default video starts; the CRM's choice only differs when recruiting has swapped the video.
  function startVideo() {
    var url = (site.lang === 'es' && SPANISH_VIDEO_URL) || config && config.videoUrl || DEFAULT_VIDEO_URL;
    var frame = document.getElementById('video-frame');
    var cap = url.match(/^https?:\/\/(?:www\.)?cap\.so\/(?:s|embed)\/([\w-]+)/i);
    frame.textContent = '';
    if (cap) return mountVideo(frame, 'https://cap.so/api/playlist?videoId=' + encodeURIComponent(cap[1]) + '&videoType=mp4');
    if (/\.(mp4|webm|ogg)(\?|$)/i.test(url)) return mountVideo(frame, url);
    if (embedUrl(url)) {
      frame.appendChild(el('iframe', { src: embedUrl(url), title: t('video.watch'), allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true }));
      return;
    }
    frame.appendChild(el('div', { class: 'video-loading', role: 'status' }, [el('p', { 'data-i18n': 'video.soon', text: t('video.soon') })]));
  }
  var videoStart = document.getElementById('video-start');
  if (videoStart) videoStart.addEventListener('click', startVideo);
  function mountVideo(frame, url) {
    frame.dataset.state = 'loading';
    var video = el('video', { src: url, controls: true, playsinline: true, preload: 'metadata', title: t('video.watch') });
    var message = el('p', { 'data-i18n': 'video.loading', text: t('video.loading') });
    var loading = el('div', { class: 'video-loading', role: 'status', 'aria-live': 'polite' }, [
      el('span', { class: 'video-spinner', 'aria-hidden': 'true' }),
      message
    ]);
    video.addEventListener('canplay', function () { frame.dataset.state = 'ready'; });
    video.addEventListener('waiting', function () { frame.dataset.state = 'loading'; });
    video.addEventListener('playing', function () { frame.dataset.state = 'ready'; });
    video.addEventListener('error', function () {
      frame.dataset.state = 'error';
      message.setAttribute('data-i18n', 'video.error');
      site.apply(loading);
    });
    frame.append(video, loading);
    var started = video.play(); // inside the tap, so sound is allowed
    if (started && started.catch) started.catch(function () { /* controls are on; they can press play */ });
  }

  site.onLang(function () {
    if (config || configFailed) renderRoles();
    relabel(sheet);
    var frame = document.getElementById('video-frame');
    site.apply(frame);
    // A video that is already loaded switches to the new language's recording. An untouched thumbnail needs nothing.
    if (frame && frame.dataset.state && frame.dataset.state !== 'idle') startVideo();
  });

  /* ── Forms ─────────────────────────────────────────────────── */
  document.addEventListener('click', function (event) {
    var opener = event.target.closest && event.target.closest('[data-open]');
    if (!opener) return;
    if (opener.getAttribute('data-open') === 'privacy') { event.preventDefault(); openPrivacy(); return; }
    var track = opener.getAttribute('data-track');
    var roleAttr = opener.getAttribute('data-role');
    if (roleAttr && opener.getAttribute('data-open') === 'apply') { openForm('apply', roleAttr, { linkedRole: opener.getAttribute('data-role-label') || roleAttr }); return; }
    openForm(opener.getAttribute('data-open'), null, track ? { note: 'Track: ' + track } : null);
  });

  // The short form in the Texas hero hands its answers to the full form.
  document.addEventListener('amanet:apply', function (event) { openForm('apply', null, { prefill: event.detail }); });

  /* ── Privacy notice popup ──────────────────────────────────────
     Opens from the footer link and from the consent line in the form. It is its own dialog stacked on top, so
     opening it from the form keeps whatever the visitor has typed. A #privacy link (for example from the partner
     dashboard footer) opens it on load. */
  var privacySheet = el('dialog', { class: 'sheet', id: 'privacy-sheet', 'aria-labelledby': 'privacy-title' });
  document.body.appendChild(privacySheet);
  function openPrivacy() {
    var langs = document.querySelector('.bar .lang-switch').cloneNode(true);
    var close = el('button', { type: 'button', class: 'sheet-close', 'data-close': '', 'data-i18n-attr': 'aria-label:form.close', 'aria-label': t('form.close') });
    privacySheet.textContent = '';
    privacySheet.appendChild(el('div', { class: 'sheet-body' }, [
      el('div', { class: 'sheet-tools' }, [langs, close]),
      el('div', { class: 'sheet-top' }, [
        el('h2', { id: 'privacy-title', 'data-i18n': 'privacy.title', text: t('privacy.title') }),
        el('p', { class: 'sheet-intro', 'data-i18n': 'privacy.body', text: t('privacy.body') })
      ])
    ]));
    site.apply(privacySheet);
    if (!privacySheet.open) privacySheet.showModal();
    privacySheet.scrollTop = 0;
    close.focus();
  }
  privacySheet.addEventListener('click', function (event) {
    if (event.target === privacySheet || (event.target.closest && event.target.closest('[data-close]'))) privacySheet.close();
  });
  if (location.hash === '#privacy') openPrivacy();

  var uid = 0;
  function field(labelKey, control, opts) {
    opts = opts || {};
    var id = control.id || (control.id = 'f' + (++uid));
    var label = el('label', { for: id }, [el('span', { 'data-i18n': labelKey, text: t(labelKey) })]);
    if (opts.required) label.appendChild(el('span', { class: 'req', 'aria-hidden': 'true', text: ' *' }));
    if (opts.required) control.required = true;
    var error = el('p', { class: 'field-error', id: id + '-err', hidden: true });
    control.setAttribute('aria-describedby', (opts.hint ? id + '-hint ' : '') + id + '-err');
    return el('div', { class: 'field' + (opts.wide ? ' wide' : '') }, [
      label, control,
      opts.hint ? el('p', { class: 'field-hint', id: id + '-hint', 'data-i18n': opts.hint, text: t(opts.hint) }) : null,
      error
    ]);
  }
  /* Options carry both languages so a language switch relabels them without losing the answer. */
  function choice(name, choices, required) {
    var select = el('select', { name: name }, [el('option', { value: '', 'data-i18n': 'form.select', text: t('form.select') })]);
    (choices || []).forEach(function (c) {
      select.appendChild(el('option', { value: c.value, 'data-en': c.value, 'data-es': c.es || c.value, text: site.pick(c.value, c.es) }));
    });
    if (required) select.required = true;
    return select;
  }
  function relabel(root) {
    if (!root) return;
    site.apply(root);
    root.querySelectorAll('option[data-en]').forEach(function (o) { o.textContent = site.pick(o.getAttribute('data-en'), o.getAttribute('data-es')); });
    root.querySelectorAll('label[data-en]').forEach(function (l) { l.firstChild.textContent = site.pick(l.getAttribute('data-en'), l.getAttribute('data-es')); });
    var code = root.querySelector('select[name="phone_code"]');
    if (code) { fillCountries(code, code.value); showCode(code); }
  }
  function showCode(select) {
    var face = select.parentNode.querySelector('.phone-code-face');
    if (!face) return;
    var option = select.options[select.selectedIndex];
    face.textContent = '+' + option.getAttribute('data-dial') + ' ';
    face.appendChild(el('small', { text: select.value }));
  }
  function fillCountries(select, selected) {
    var lists = site.countries();
    select.textContent = '';
    // Code first: the closed select is narrow on a phone and the dial code is what matters there.
    var add = function (parent, c) { parent.appendChild(el('option', { value: c.code, text: '+' + c.dial + ' ' + c.name, 'data-dial': c.dial })); };
    lists.top.forEach(function (c) { add(select, c); });
    var rest = el('optgroup', { label: '──────' });
    lists.rest.forEach(function (c) { add(rest, c); });
    select.appendChild(rest);
    select.value = selected || 'VE';
  }
  function section(key, children) {
    return el('fieldset', { class: 'group' }, [el('legend', { 'data-i18n': key, text: t(key) })].concat(children));
  }

  function buildForm(kind, role, extras) {
    var cfg = config || {};
    var apply = kind === 'apply';
    var form = el('form', { class: 'form', novalidate: true });

    var code = el('select', { name: 'phone_code', class: 'phone-code', 'data-i18n-attr': 'aria-label:form.phoneCode', 'aria-label': t('form.phoneCode') });
    fillCountries(code, { salesagent: 'PR', developers: 'XK', texas: 'US', agents: 'US' }[PAGE] || 'VE');
    var local = el('input', { name: 'phone_local', type: 'tel', inputmode: 'tel', autocomplete: 'tel-national', maxlength: '20', 'data-i18n-attr': 'placeholder:form.phonePlaceholder', placeholder: t('form.phonePlaceholder') });
    var phone = field('form.phone', local, { required: true, wide: true });
    var codeWrap = el('div', { class: 'phone-code-wrap' }, [el('span', { class: 'phone-code-face', 'aria-hidden': 'true' }), code]);
    phone.insertBefore(el('div', { class: 'phone' }, [codeWrap, local]), phone.querySelector('.field-error'));
    showCode(code);
    code.addEventListener('change', function () { showCode(code); });

    var school = choice('school', cfg.schoolOptions, true);
    var other = field('form.schoolOther', el('input', { name: 'school_other', maxlength: '140', autocomplete: 'organization' }));
    other.hidden = true;
    school.addEventListener('change', function () {
      other.hidden = school.value !== OTHER_SCHOOL;
      other.querySelector('input').required = !other.hidden;
    });

    var about = [
      field('form.name', el('input', { name: 'name', maxlength: '140', autocomplete: 'name' }), { required: true, wide: true }),
      field('form.email', el('input', { name: 'email', type: 'email', inputmode: 'email', maxlength: '254', autocomplete: 'email', spellcheck: 'false' }), { required: true }), // required for applicants too (owner, 2026-11-18)
      phone,
      field('form.city', el('input', { name: 'city', maxlength: '100', autocomplete: 'address-level2', value: PAGE ? '' : 'Mérida' }), { required: true })
    ];
    // /agents hires in every state. The list lives once, in the page's short form.
    var states = PAGE === 'agents' && document.getElementById('tx-state');
    if (states && apply) {
      var stateSelect = el('select', { name: 'us_state', autocomplete: 'address-level1' });
      Array.from(states.options).forEach(function (o) { stateSelect.appendChild(o.cloneNode(true)); });
      about.push(field('us.state', stateSelect, { required: true }));
    }
    if (!apply) about.push(field('form.age', el('input', { name: 'age', type: 'number', inputmode: 'numeric', min: '18', max: '100' }), { required: true }));

    form.appendChild(section('form.aboutYou', about));
    var working = field('form.working', choice('working_status', cfg.workStatusOptions, true), { required: true });
    // Puerto Rico and US agent forms don't ask for a university, but the CRM still requires a school, so send its neutral answer.
    var noSchool = PAGE === 'salesagent' || US_AGENT;
    var studies = noSchool ? [working] : [field('form.school', school, { required: true }), other, working];
    if (apply) studies.push(field('form.schedule', choice('work_schedule', cfg.scheduleOptions, true), { required: true }));
    form.appendChild(section('form.studies', studies));

    if (apply) {
      var roleSelect = choice('role', openings.map(function (o) { return { value: o.title, es: o.title_es }; }), true);
      if (role) roleSelect.value = role;
      else if (PAGE === 'salesagent') {
        // On the sales agent page the role starts on the sales opening, if one is published.
        var sales = openings.filter(function (o) { return /sales|ventas/i.test(o.title + ' ' + (o.title_es || '')); })[0];
        if (sales) roleSelect.value = sales.title;
      } else if (PAGE === 'developers') {
        var dev = openings.filter(function (o) { return /develop|software|engineer|desarroll/i.test(o.title + ' ' + (o.title_es || '')); })[0];
        if (dev) roleSelect.value = dev.title;
      } else if (US_AGENT) roleSelect.value = US_AGENT_ROLES[0];
      // The US agent pages ask for the license; send() puts the answer at the top of the note, where recruiters read it.
      var license = US_AGENT ? el('select', { name: 'tx_license' }, [
        el('option', { value: '', 'data-i18n': 'form.select', text: t('form.select') }),
        el('option', { value: 'Yes', 'data-i18n': 'tx.licYes', text: t('tx.licYes') }),
        el('option', { value: 'Not yet', 'data-i18n': 'tx.licNo', text: t('tx.licNo') })
      ]) : null;
      form.appendChild(section('form.position', [
        field('form.role', roleSelect, { required: true, wide: true }),
        license ? field(PAGE === 'texas' ? 'tx.license' : 'us.license', license, { required: true, wide: true }) : null,
        field('form.english', choice('english', cfg.englishOptions, true), { required: true }),
        field('form.availability', choice('availability', cfg.availabilityOptions, true), { required: true })
      ]));
    }

    var extra = (apply ? cfg.applicantFields : cfg.partnerFields) || [];
    var more = extra.map(function (q) {
      var name = 'custom_' + q.key;
      var control = q.type === 'select' ? choice(name, q.options, q.required)
        : q.type === 'textarea' ? el('textarea', { name: name, rows: '3', maxlength: '1000' })
        : el('input', { name: name, maxlength: '1000' });
      var wrap = field('', control, { required: q.required, wide: q.type === 'textarea' });
      var label = wrap.querySelector('label');
      label.setAttribute('data-en', q.label); label.setAttribute('data-es', q.label_es || q.label);
      label.firstChild.removeAttribute('data-i18n');
      label.firstChild.textContent = site.pick(q.label, q.label_es);
      return wrap;
    });
    if (apply) {
      var noteBox = el('textarea', { name: 'note', rows: '3', maxlength: '1200' });
      if (extras && extras.note) noteBox.value = extras.note + '\n'; // for example the track chosen on the developers page
      more.push(field('form.note', noteBox, { wide: true, hint: 'form.optional' }));
      more.push(cvField());
    }
    if (more.length) form.appendChild(section('form.more', more));

    if (noSchool) {
      var none = (cfg.schoolOptions || []).filter(function (o) { return /^not in university$/i.test(o.value); })[0];
      form.appendChild(el('input', { type: 'hidden', name: 'school', value: none ? none.value : 'Not in university' }));
    }
    // Answers already given in the short form on the page.
    var given = (extras && extras.prefill) || {};
    Object.keys(given).forEach(function (name) { var c = form.querySelector('[name="' + name + '"]'); if (c && given[name]) c.value = given[name]; });
    form.appendChild(el('label', { class: 'honey', 'aria-hidden': 'true' }, ['Website', el('input', { name: 'website', tabindex: '-1', autocomplete: 'off' })]));
    var consent = el('input', { type: 'checkbox', name: 'consent', required: true, id: 'f' + (++uid) });
    form.appendChild(el('div', { class: 'consent' }, [
      el('label', { for: consent.id }, [consent, el('span', { 'data-i18n': apply ? 'form.consentApply' : 'form.consentPartner', text: t(apply ? 'form.consentApply' : 'form.consentPartner') })]),
      el('a', { href: '#privacy', class: 'consent-link', 'data-open': 'privacy', 'data-i18n': 'privacy.title', text: t('privacy.title') })
    ]));
    var status = el('p', { class: 'form-status', role: 'alert' });
    var submit = el('button', { type: 'submit', class: 'btn btn-red btn-lg btn-block', 'data-i18n': apply ? 'form.submitApply' : 'form.submitPartner', text: t(apply ? 'form.submitApply' : 'form.submitPartner') });
    form.appendChild(el('div', { class: 'form-foot' }, [status, submit]));

    // The CV field checks its own file on change; clearing here would wipe that message as it appears.
    var edited = function (e) { if (e.target.type !== 'file' && e.target.getAttribute('aria-invalid')) clearError(e.target); };
    form.addEventListener('input', edited);
    form.addEventListener('change', edited);
    form.addEventListener('submit', function (e) { e.preventDefault(); send(form, kind, status, submit); });
    return form;
  }

  function cvField() {
    var input = el('input', { type: 'file', name: 'cv', class: 'cv-input', accept: '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    var wrap = field('form.cv', input, { hint: 'form.cvHint', wide: true });
    var name = el('span', { class: 'cv-name' });
    var remove = el('button', { type: 'button', class: 'linkish', hidden: true, 'data-i18n': 'form.cvRemove', text: t('form.cvRemove') });
    var pick = el('span', { class: 'btn btn-line btn-sm', 'aria-hidden': 'true', 'data-i18n': 'form.cvPick', text: t('form.cvPick') });
    wrap.querySelector('label').appendChild(pick);
    wrap.insertBefore(el('div', { class: 'cv-row' }, [name, remove]), wrap.querySelector('.field-hint'));
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      name.textContent = file ? file.name : '';
      remove.hidden = !file;
      clearError(input);
      if (file && !/\.(pdf|docx?)$/i.test(file.name)) showError(input, 'form.cvType');
      else if (file && file.size > MAX_CV) showError(input, 'form.cvTooBig');
    });
    remove.addEventListener('click', function () { input.value = ''; name.textContent = ''; remove.hidden = true; clearError(input); });
    return wrap;
  }

  function showError(control, key) {
    control.setAttribute('aria-invalid', 'true');
    var err = document.getElementById(control.id + '-err');
    if (err) { err.hidden = false; err.setAttribute('data-i18n', key); err.textContent = t(key); }
  }
  function clearError(control) {
    control.removeAttribute('aria-invalid');
    var err = document.getElementById(control.id + '-err');
    if (err) { err.hidden = true; err.removeAttribute('data-i18n'); err.textContent = ''; }
  }

  function validate(form) {
    var first = null;
    form.querySelectorAll('input, select, textarea').forEach(function (c) {
      if (c.type === 'checkbox' || c.name === 'website' || c.name === 'phone_code' || c.closest('[hidden]')) return;
      var value = (c.value || '').trim(), key = '';
      if (c.type === 'file') {
        var file = c.files && c.files[0];
        if (file && !/\.(pdf|docx?)$/i.test(file.name)) key = 'form.cvType';
        else if (file && file.size > MAX_CV) key = 'form.cvTooBig';
      } else if (c.required && !value) key = 'form.required';
      else if (c.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) key = 'form.invalidEmail';
      else if (c.name === 'phone_local' && !/^[\d\s().-]{6,18}$/.test(value)) key = 'form.invalidPhone';
      else if (c.name === 'age' && !(Number(value) >= 18 && Number(value) <= 100 && Number.isInteger(Number(value)))) key = 'form.invalidAge';
      if (key) { showError(c, key); first = first || c; } else clearError(c);
    });
    var consent = form.querySelector('[name="consent"]');
    consent.closest('.consent').classList.toggle('is-invalid', !consent.checked);
    if (!consent.checked) first = first || consent;
    return first;
  }

  function send(form, kind, status, submit) {
    status.textContent = ''; status.removeAttribute('data-i18n');
    var invalid = validate(form);
    if (invalid) {
      status.setAttribute('data-i18n', 'form.fix'); status.textContent = t('form.fix');
      invalid.focus();
      return;
    }
    var data = new FormData(form);
    var code = form.querySelector('[name="phone_code"]');
    var dial = code.options[code.selectedIndex].getAttribute('data-dial');
    var number = String(data.get('phone_local')).trim().replace(/^0+/, '');
    data.set('phone', '+' + dial + number); // the CRM's own form stores "+58412…" with no space; keep rows identical
    data.delete('phone_local'); data.delete('phone_code');
    var custom = {};
    Array.from(data.keys()).filter(function (k) { return k.indexOf('custom_') === 0; }).forEach(function (k) { custom[k.slice(7)] = data.get(k); data.delete(k); });
    data.set('custom_fields', JSON.stringify(custom));
    if (data.get('cv') instanceof File && !data.get('cv').size) data.delete('cv');
    // The CRM only knows its own school list. A Kosovo university it has never heard of goes in as "Other university" plus the name.
    var chosenSchool = data.get('school'), known = (config && config.crmSchools) || [];
    if (PAGE === 'developers' && chosenSchool && known.length && known.indexOf(chosenSchool) < 0) { data.set('school', OTHER_SCHOOL); data.set('school_other', chosenSchool); }
    if (data.has('tx_license')) {
      data.set('note', ((PAGE === 'texas' ? 'Texas' : 'Life') + ' insurance license: ' + data.get('tx_license') + '\n' + (data.get('note') || '')).trim());
      data.delete('tx_license');
    }
    // The CRM has no state field: recruiters see it after the city ("Columbus, OH") and at the top of the note.
    if (data.has('us_state')) {
      var picked = form.querySelector('[name="us_state"]').selectedOptions[0].getAttribute('data-code');
      var town = String(data.get('city') || '').trim().replace(new RegExp('[,\\s]+' + picked + '$', 'i'), '');
      data.set('city', town.slice(0, 96) + ', ' + picked);
      data.set('note', ('State: ' + data.get('us_state') + '\n' + (data.get('note') || '')).trim());
      data.delete('us_state');
    }
    data.set('action', kind); data.set('ref', ref); data.set('source', source);
    // The CRM files an applicant under the country of the page they applied from ('' = Mérida, also /j/<slug> links). Partners are not touched.
    if (kind === 'apply') data.set('country', { salesagent: 'Puerto Rico', developers: 'Kosovo', texas: 'United States', agents: 'United States' }[PAGE] || 'Venezuela');
    submit.disabled = true; submit.setAttribute('aria-busy', 'true'); submit.setAttribute('data-i18n', 'form.sending'); submit.textContent = t('form.sending');
    fetch(site.API + '/api/referrals', { method: 'POST', body: data })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (body) { return { ok: r.ok, body: body }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(site.apiError(res.body.error));
        if (kind === 'partner') { var landing = { salesagent: 'puerto-rico', developers: 'developers', texas: 'texas', agents: 'agents' }[PAGE]; location.assign('/referral/partner' + (landing ? '?p=' + landing : '') + (US_AGENT ? '&lang=en' : '') + '#' + res.body.token); return; }
        showDone();
      })
      .catch(function (error) {
        status.removeAttribute('data-i18n');
        status.textContent = error instanceof TypeError ? t('form.network') : error.message;
      })
      .then(function () {
        submit.disabled = false; submit.removeAttribute('aria-busy');
        var key = kind === 'apply' ? 'form.submitApply' : 'form.submitPartner';
        submit.setAttribute('data-i18n', key); submit.textContent = t(key);
      });
  }

  /* ── The sheet ──────────────────────────────────────────────── */
  function header(titleKey, introKey) {
    var langs = document.querySelector('.bar .lang-switch').cloneNode(true);
    var close = el('button', { type: 'button', class: 'sheet-close', 'data-close': '', 'data-i18n-attr': 'aria-label:form.close', 'aria-label': t('form.close') });
    // Only the language and close controls stay pinned; the title scrolls away to free the phone screen.
    return [
      el('div', { class: 'sheet-tools' }, [langs, close]),
      el('div', { class: 'sheet-top' }, [
        el('h2', { id: 'sheet-title', 'data-i18n': titleKey, text: t(titleKey) }),
        el('p', { class: 'sheet-intro', 'data-i18n': introKey, text: t(introKey) })
      ])
    ];
  }
  function openForm(kind, role, extras) {
    closing++; sheet.classList.remove('is-closing');
    sheet.textContent = '';
    var apply = kind === 'apply';
    var body = el('div', { class: 'sheet-body' }, header(apply ? 'form.applyTitle' : 'form.partnerTitle', apply ? 'form.applyIntro' : 'form.partnerIntro'));
    if (apply && extras && extras.linkedRole) body.appendChild(el('p', { class: 'invite', text: t('role.applying').replace('{role}', extras.linkedRole) }));
    body.appendChild(buildForm(kind, role, extras));
    sheet.appendChild(body);
    site.apply(sheet);
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
    var firstInput = sheet.querySelector('input[name="name"]');
    if (firstInput && matchMedia('(pointer: fine)').matches) firstInput.focus();
    else sheet.querySelector('.sheet-close').focus();
  }
  function showDone() {
    sheet.textContent = '';
    var back = el('button', { type: 'button', class: 'btn btn-ink btn-lg', 'data-close': '', 'data-i18n': 'form.doneBack', text: t('form.doneBack') });
    var refer = el('button', { type: 'button', class: 'btn btn-line btn-lg', 'data-i18n': 'form.doneRefer', text: t('form.doneRefer') });
    refer.addEventListener('click', function () { openForm('partner'); });
    var check = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    check.setAttribute('class', 'done-check'); check.setAttribute('viewBox', '0 0 84 84'); check.setAttribute('aria-hidden', 'true');
    check.innerHTML = '<circle cx="42" cy="42" r="42"/><path d="M26 43l11 11 21-23"/>';
    sheet.appendChild(el('div', { class: 'sheet-body done', role: 'status' }, [
      check,
      el('h2', { id: 'sheet-title', 'data-i18n': 'form.doneTitle', text: t('form.doneTitle') }),
      el('p', { 'data-i18n': 'form.doneBody', text: t('form.doneBody') }),
      el('div', { class: 'done-actions' }, [back, refer])
    ]));
    sheet.scrollTop = 0; // the form may have been scrolled; the confirmation starts at the top
    back.focus({ preventScroll: true });
  }
  // Closing plays a short exit first; Escape goes through the same path.
  // `closing` is bumped by openForm, so a close still animating cannot shut a form opened after it.
  var closing = 0;
  function closeSheet() {
    if (!sheet.open || sheet.classList.contains('is-closing')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { sheet.close(); return; }
    var id = ++closing;
    sheet.classList.add('is-closing');
    var done = function () { if (id !== closing) return; sheet.classList.remove('is-closing'); sheet.close(); };
    sheet.addEventListener('animationend', done, { once: true });
    setTimeout(done, 260);
  }
  sheet.addEventListener('cancel', function (event) { event.preventDefault(); closeSheet(); });
  sheet.addEventListener('click', function (event) {
    var closer = event.target.closest && event.target.closest('[data-close]');
    if (event.target === sheet || closer) {
      if (closer && closer.getAttribute('href')) { sheet.close(); return; } // a link (privacy) jumps straight there
      closeSheet();
    }
  });
  if (location.hash === '#partner') openForm('partner', null, null); // links from the company pages
})();
