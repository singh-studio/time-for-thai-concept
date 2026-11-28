/* Time for Thai: kitchen screen behaviour. */
(function () {
  'use strict';
  var T = window.TFT, S = T.store;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var choosing = {};   // order ids whose prep-time buttons are open
  var seen = {};       // order ids already shown, so only new arrivals drop in
  var audio = null, chimeTimer = null, started = false, lastNew = 0;

  /* ---------- chime (WebAudio, unlocked by the Start service tap) ---------- */
  function chime() {
    if (!audio) return;
    var now = audio.currentTime;
    [[880, 0], [1174.66, .16], [1568, .32]].forEach(function (n) {
      var o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sine'; o.frequency.value = n[0];
      g.gain.setValueAtTime(0.0001, now + n[1]);
      g.gain.exponentialRampToValueAtTime(0.28, now + n[1] + .02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + n[1] + .7);
      o.connect(g); g.connect(audio.destination); o.start(now + n[1]); o.stop(now + n[1] + .75);
    });
  }
  $('#startBtn').addEventListener('click', function () {
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) { audio = null; }
    started = true; $('#start').hidden = true; chime();
    syncChime(S.get());
  });
  function syncChime(s) {
    var n = s.orders.filter(function (o) { return o.status === 'new'; }).length;
    if (started && n > lastNew) chime();
    lastNew = n;
    if (n && started && !chimeTimer) chimeTimer = setInterval(chime, 7000);
    if (!n && chimeTimer) { clearInterval(chimeTimer); chimeTimer = null; }
  }

  /* ---------- rendering ---------- */
  function ticket(o) {
    var li = document.createElement('li');
    var isNew = o.status === 'new';
    var cls = 'ticket-wrap' + (isNew ? ' is-new' + (seen[o.id] ? '' : ' fresh') : '');
    var label = isNew ? 'New order' : o.status === 'cooking' ? 'Cooking' : 'Ready';
    var head = '<div class="newband"><span>' + label + '</span><span>Placed ' + T.nzTime(o.created) + '</span></div>';
    var time = '';
    if (o.status === 'cooking') {
      var due = o.acceptedAt + o.prep * 60000, left = Math.max(0, Math.ceil((due - Date.now()) / 60000));
      time = '<p class="tk-time">Due <strong>' + T.nzTime(due) + '</strong>, ' + (left ? left + ' min left' : 'due now') + '</p>';
    }
    if (o.status === 'ready') time = '<p class="tk-time">Ready since <strong>' + T.nzTime(o.readyAt) + '</strong>. Waiting for ' + T.esc(o.name) + '.</p>';
    var act = '';
    if (isNew) {
      act = choosing[o.id]
        ? '<p class="prep-label">How long will it take?</p><div class="prep">' + [10, 15, 20, 30].map(function (m) { return '<button class="btn" type="button" data-prep="' + m + '" data-id="' + o.id + '"><b>' + m + '</b><span>minutes</span></button>'; }).join('') + '</div>'
        : '<button class="btn" type="button" data-accept="' + o.id + '">Accept</button>';
    } else if (o.status === 'cooking') act = '<button class="btn btn--ready" type="button" data-ready="' + o.id + '">Mark ready</button>';
    else act = '<button class="btn btn--ghost" type="button" data-collect="' + o.id + '">Collected</button>';
    li.innerHTML = '<div class="' + cls + '" role="group" aria-label="Order ' + o.id + ' for ' + T.esc(o.name) + '">' + T.docket(o, time + '<div class="tk-act">' + act + '</div>', head) + '</div>';
    return li;
  }
  function fill(id, list) {
    var ul = $(id); ul.innerHTML = '';
    list.forEach(function (o) { ul.appendChild(ticket(o)); });
  }
  function render(s) {
    var by = function (st) { return s.orders.filter(function (o) { return o.status === st; }); };
    var nw = by('new'), ck = by('cooking'), rd = by('ready'), done = by('collected');
    // keep the focused button's place if the user is mid-tap
    fill('#colNew', nw); fill('#colCook', ck); fill('#colReady', rd);
    nw.forEach(function (o) { seen[o.id] = true; });
    $('#ctNew').textContent = nw.length; $('#ctNew').classList.toggle('has', nw.length > 0);
    $('#ctCook').textContent = ck.length; $('#ctReady').textContent = rd.length;
    var take = s.orders.reduce(function (n, o) { return n + o.total; }, 0);
    $('#stOrders').textContent = s.orders.length;
    $('#stTake').textContent = T.money(take);
    $('#stKeep').textContent = T.money(take * 0.3);
    $('#collectedTxt').textContent = done.length + (done.length === 1 ? ' order' : ' orders') + ' collected tonight';
    var paused = S.isPaused(s), live = $('.chip-live');
    live.classList.toggle('paused', paused); $('#liveTxt').textContent = paused ? 'Online orders paused' : 'Taking orders';
    var pb = $('#pauseBar'); pb.hidden = !paused;
    if (paused) { var m = S.pauseMinutesLeft(s); $('#pauseTxt').textContent = m === -1 ? 'Online orders are paused until you resume them.' : 'Online orders are paused for another ' + m + (m === 1 ? ' minute.' : ' minutes.'); }
    $('#pauseBtn').hidden = paused;
    var sold = Object.keys(s.soldOut).length;
    $('#soldBtn').textContent = sold ? 'Sold out (' + sold + ')' : 'Sold out';
    if ($('#soldDlg').open) paintSold(s);
    syncChime(s);
  }

  /* ---------- actions ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.accept) { choosing[b.dataset.accept] = true; render(S.get()); var p = $('[data-prep]'); if (p) p.focus(); }
    else if (b.dataset.prep) { delete choosing[b.dataset.id]; S.accept(b.dataset.id, +b.dataset.prep); }
    else if (b.dataset.ready) S.ready(b.dataset.ready);
    else if (b.dataset.collect) S.collect(b.dataset.collect);
    else if (b.dataset.pause) { S.pause(+b.dataset.pause); $('#pauseDlg').close(); }
    else if (b.hasAttribute('data-close')) b.closest('dialog').close();
  });
  $('#pauseBtn').addEventListener('click', function () { $('#pauseDlg').showModal(); });
  $('#resumeBtn').addEventListener('click', function () { S.pause(0); });
  $('#soldBtn').addEventListener('click', function () { paintSold(S.get()); $('#soldDlg').showModal(); });
  $$('dialog').forEach(function (d) { d.addEventListener('click', function (e) { if (e.target === d) d.close(); }); });
  $('#resetBtn').addEventListener('click', function () { choosing = {}; seen = {}; lastNew = 0; S.reset(); });

  function paintSold(s) {
    var box = $('#soldList'); var y = $('#soldDlg').scrollTop;
    box.innerHTML = T.CATS.map(function (c) {
      return '<div><h3>' + T.esc(c) + '</h3><div class="sold__grid">' + T.MENU.filter(function (d) { return d.cat === c; }).map(function (d) {
        return '<button type="button" class="sw" role="switch" data-sw="' + d.id + '" aria-checked="' + (!!s.soldOut[d.id]) + '"><span>' + T.esc(d.name) + '</span><span class="tg" aria-hidden="true"></span></button>';
      }).join('') + '</div></div>';
    }).join('');
    $('#soldDlg').scrollTop = y;
  }
  $('#soldList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-sw]'); if (!b) return;
    var id = b.dataset.sw; S.toggleSoldOut(id);
    var again = $('[data-sw="' + id + '"]'); if (again) again.focus();
  });

  /* ---------- test order ---------- */
  var NAMES = ['Aroha', 'Sam', 'Mele', 'Josh', 'Priya', 'Tom', 'Hannah', 'Wiremu', 'Lucy', 'Daniel', 'Sione', 'Emma'];
  var NOTES = ['', '', '', 'No coriander please', 'Extra rice if possible', 'Allergic to shellfish', 'Cut the roti up'];
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function testOrder() {
    var mains = T.MENU.filter(function (d) { return d.cat !== 'Entrees'; }), ents = T.MENU.filter(function (d) { return d.cat === 'Entrees'; });
    var items = [], n = 1 + Math.floor(Math.random() * 3);
    function line(d) {
      var sel = T.defaults(d);
      d.groups.forEach(function (g) {
        var G = T.GROUPS[g], ids = G.choices.map(function (c) { return c.id; });
        if (G.type === 'check') { sel[g] = Math.random() < (g === 'extras' ? .3 : .4) ? [pick(ids)] : []; }
        else sel[g] = pick(ids);
      });
      return { name: d.name, thai: d.thai, qty: Math.random() < .2 ? 2 : 1, opts: T.optWords(d, sel), note: d.groups.length ? pick(NOTES) : '', unit: T.unitPrice(d, sel) };
    }
    for (var i = 0; i < n; i++) items.push(line(pick(mains)));
    if (Math.random() < .5) items.push(line(pick(ents)));
    var total = items.reduce(function (s, i) { return s + i.qty * i.unit; }, 0);
    var slotMin = 17 * 60 + 15 * Math.floor(Math.random() * 12), h = Math.floor(slotMin / 60), mm = slotMin % 60;
    var pickup = Math.random() < .6 ? 'As soon as possible, about 20 minutes' : 'Tonight at ' + (h > 12 ? h - 12 : h) + ':' + String(mm).padStart(2, '0') + (h >= 12 ? 'pm' : 'am');
    S.placeOrder({ items: items, name: pick(NAMES), phone: '021 555 0' + Math.floor(100 + Math.random() * 900), pickup: pickup, total: total, test: true });
  }
  $('#testBtn').addEventListener('click', testOrder);

  S.subscribe(render);
  render(S.get());
  setInterval(function () { render(S.get()); }, 15000);
})();
