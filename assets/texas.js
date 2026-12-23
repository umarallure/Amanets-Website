/* The short form in the hero of /texas and /agents (which also asks for the state). It only collects the first answers: Continue opens the full application
   (referral.js) with them filled in, and that form does the checking and the sending. */
(function () {
  'use strict';
  var form = document.getElementById('tx-form');
  if (!form) return;
  // Boxes that must be filled before Continue; each has its message in #tx-<key>-err.
  var needed = [['name', 'name'], ['us_state', 'state']].filter(function (n) { return form.elements[n[0]]; }).map(function (n) {
    var box = form.elements[n[0]], err = document.getElementById('tx-' + n[1] + '-err');
    function show(on) {
      err.hidden = !on;
      if (on) box.setAttribute('aria-invalid', 'true'); else box.removeAttribute('aria-invalid');
    }
    box.addEventListener('input', function () { if (box.value.trim()) show(false); });
    return { box: box, check: function () { var missing = !box.value.trim(); show(missing); return missing; } };
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var missing = needed.filter(function (n) { return n.check(); });
    if (missing.length) { missing[0].box.focus(); return; }
    var data = new FormData(form);
    document.dispatchEvent(new CustomEvent('amanet:apply', { detail: {
      name: String(data.get('name') || '').trim(),
      phone_local: String(data.get('phone_local') || '').trim(),
      email: String(data.get('email') || '').trim(),
      us_state: data.get('us_state') || '',
      tx_license: data.get('license') === 'yes' ? 'Yes' : 'Not yet'
    } }));
  });
})();

/* "Are you a fit?" opens once per visit, some time after the page loads. It stays away from anyone who has already
   started the short form or opened another window. The checklist itself is salesagent.js. */
(function () {
  'use strict';
  var WAIT = 12000;
  var pop = document.getElementById('fit-pop');
  var form = document.getElementById('tx-form');
  if (!pop || !pop.showModal) return;
  function seen() { try { return sessionStorage.getItem('amanet-fit') === '1'; } catch (e) { return false; } }
  function remember() { try { sessionStorage.setItem('amanet-fit', '1'); } catch (e) { /* private mode: it may show again */ } }
  function busy() {
    return !!document.querySelector('dialog[open]') || (form && (form.contains(document.activeElement) ||
      ['name', 'phone_local', 'email', 'us_state'].some(function (n) { return form.elements[n] && form.elements[n].value.trim(); })));
  }
  if (!seen()) setTimeout(function () { if (busy()) return; remember(); pop.showModal(); }, WAIT);
  // Apply opens the application, so the pop-up steps aside first.
  pop.addEventListener('click', function (e) {
    if (e.target === pop || (e.target.closest && e.target.closest('[data-close], [data-open]'))) pop.close();
  });
})();
