/* The short form in the Texas hero. It only collects the first answers: Continue opens the full application
   (referral.js) with them filled in, and that form does the checking and the sending. */
(function () {
  'use strict';
  var form = document.getElementById('tx-form');
  if (!form) return;
  var nameBox = form.elements.name;
  var nameErr = document.getElementById('tx-name-err');
  function showNameError(on) {
    nameErr.hidden = !on;
    if (on) nameBox.setAttribute('aria-invalid', 'true'); else nameBox.removeAttribute('aria-invalid');
  }
  nameBox.addEventListener('input', function () { if (nameBox.value.trim()) showNameError(false); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var missing = !nameBox.value.trim();
    showNameError(missing);
    if (missing) { nameBox.focus(); return; }
    var data = new FormData(form);
    document.dispatchEvent(new CustomEvent('amanet:apply', { detail: {
      name: String(data.get('name') || '').trim(),
      phone_local: String(data.get('phone_local') || '').trim(),
      email: String(data.get('email') || '').trim(),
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
      ['name', 'phone_local', 'email'].some(function (n) { return form.elements[n].value.trim(); })));
  }
  if (!seen()) setTimeout(function () { if (busy()) return; remember(); pop.showModal(); }, WAIT);
  // Apply opens the application, so the pop-up steps aside first.
  pop.addEventListener('click', function (e) {
    if (e.target === pop || (e.target.closest && e.target.closest('[data-close], [data-open]'))) pop.close();
  });
})();
