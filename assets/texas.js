/* The short form in the Texas hero. It only collects the first answers: Continue opens the full application
   (referral.js) with them filled in, and that form does the checking and the sending. */
(function () {
  'use strict';
  var form = document.getElementById('tx-form');
  if (!form) return;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = new FormData(form);
    document.dispatchEvent(new CustomEvent('amanet:apply', { detail: {
      name: String(data.get('name') || '').trim(),
      phone_local: String(data.get('phone_local') || '').trim(),
      email: String(data.get('email') || '').trim(),
      tx_license: data.get('license') === 'yes' ? 'Yes' : 'Not yet'
    } }));
  });
})();
