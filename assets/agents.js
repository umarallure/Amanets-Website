/* US agents page: the family photos arrive in pieces. Each photo is cut into tiles that lie scattered, and when it
   scrolls into view the tiles slide together. Then the tiles are removed and the real photo is back in place.
   Without this script, or when the visitor asked for less motion, the photos simply show. */
(function () {
  'use strict';
  var COLS = 4, ROWS = 3, HOLD = 450, MOVE = 950, SPREAD = 420;
  var photos = [].slice.call(document.querySelectorAll('.us-fam-grid picture'));
  if (!photos.length || !('IntersectionObserver' in window) || !Element.prototype.animate ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Pieces lie further out the further they are from the middle, each with its own small turn.
  function scatter(col, row, seed) {
    var dx = col - (COLS - 1) / 2, dy = row - (ROWS - 1) / 2;
    var wobble = Math.sin((seed + 1) * 12.9898) * 43758.5453; wobble -= Math.floor(wobble); // same mess every visit
    return 'translate(' + (dx * 15 + (wobble - .5) * 26).toFixed(1) + '%, ' + (dy * 9 - 3 + (.5 - wobble) * 22).toFixed(1) + '%) rotate(' + ((wobble - .5) * 26).toFixed(1) + 'deg) scale(.9)';
  }

  function build(picture, img, index) {
    var box = document.createElement('span');
    box.className = 'us-tiles';
    box.setAttribute('aria-hidden', 'true');
    for (var row = 0; row < ROWS; row++) for (var col = 0; col < COLS; col++) {
      var tile = document.createElement('i');
      tile.style.left = (col * 100 / COLS) + '%';
      tile.style.top = (row * 100 / ROWS) + '%';
      tile.style.backgroundImage = 'url("' + img.currentSrc + '")';
      tile.style.backgroundPosition = (col * 100 / (COLS - 1)) + '% ' + (row * 100 / (ROWS - 1)) + '%';
      tile.style.transform = scatter(col, row, index * COLS * ROWS + row * COLS + col);
      box.appendChild(tile);
    }
    picture.appendChild(box);
    picture.classList.add('is-broken');
    return box;
  }

  function merge(picture, box, index) {
    var tiles = [].slice.call(box.children);
    var runs = tiles.map(function (tile, n) {
      return tile.animate([{ transform: tile.style.transform }, { transform: 'none' }], {
        duration: MOVE, delay: HOLD + index * 160 + (n * 7 % tiles.length) / tiles.length * SPREAD,
        easing: 'cubic-bezier(.22, .9, .24, 1)', fill: 'both'
      }).finished;
    });
    var whole = function () { picture.classList.remove('is-broken'); box.remove(); };
    Promise.all(runs).then(whole, whole);
  }

  photos.forEach(function (picture, n) {
    var img = picture.querySelector('img');
    var start = function () {
      if (!img.naturalWidth) return;
      var box = build(picture, img, n);
      var watch = new IntersectionObserver(function (entries) {
        if (!entries.some(function (e) { return e.isIntersecting; })) return;
        watch.disconnect();
        // Side by side they follow one another; stacked on a phone each one starts by itself.
        merge(picture, box, matchMedia('(min-width: 800px)').matches ? n : 0);
      }, { threshold: .45 });
      watch.observe(picture);
    };
    if (img.complete) start(); else img.addEventListener('load', start, { once: true });
  });
})();
