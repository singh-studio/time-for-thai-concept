/* Time for Thai: customer site behaviour. */
(function () {
  'use strict';
  var T = window.TFT, S = T.store;
  document.documentElement.classList.add('js');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- small storage helpers (wrapped so a blocked store never breaks the page) ---------- */
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }

  var bag = lsGet('tft.bag2', []);
  var activeId = lsGet('tft.active', null);
  var customer = lsGet('tft.customer', { name: '', phone: '' });
  var pickup = { asap: true, label: 'As soon as possible, about 20 minutes' };
  var smsOn = false;

  function bagCount() { return bag.reduce(function (n, l) { return n + l.qty; }, 0); }
  function bagTotal() { return bag.reduce(function (n, l) { return n + l.qty * l.unit; }, 0); }
  function saveBag() { lsSet('tft.bag2', bag); }

  /* ---------- menu ---------- */
  var plus = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  function dishCard(d) {
    var li = document.createElement('li');
    li.className = 'rv';
    var add = d.quick
      ? '<button type="button" class="dish__add dish__add--btn" data-quick="' + d.id + '" aria-label="Add ' + T.esc(d.name) + ' to bag">' + plus + '</button>'
      : '<span class="dish__add">' + plus + '</span>';
    li.innerHTML =
      '<article class="dish" data-id="' + d.id + '"><div class="dish__text">' +
      (d.pop ? '<span class="badge">Popular</span>' : '') +
      '<h3 class="dish__name"><button type="button" data-open="' + d.id + '">' + T.esc(d.name) + '</button></h3>' +
      (d.thai ? '<p class="thai" lang="th">' + d.thai + '</p>' : '') +
      '<p class="dish__desc">' + T.esc(d.desc) + '</p>' +
      '<div class="dish__foot"><span class="price">' + T.money(d.price) + '</span>' + (d.hasSpice ? '<span class="heat">' + T.chilli + 'Choose your heat</span>' : '') + '</div></div>' +
      '<div class="dish__photo"><img src="' + d.img + '" alt="" loading="lazy" decoding="async">' + add + '</div></article>';
    return li;
  }
  function buildMenu() {
    var body = $('#menuBody'), track = $('#railTrack');
    T.CATS.forEach(function (c, i) {
      var id = 'cat-' + i;
      var sec = document.createElement('section');
      sec.className = 'cat'; sec.id = id; sec.setAttribute('aria-labelledby', id + '-t');
      sec.innerHTML = '<div class="cat__head rv"><h3 class="cat__title" id="' + id + '-t">' + T.esc(c) + '</h3>' + (T.CAT_NOTES[c] ? '<p class="meta">' + T.esc(T.CAT_NOTES[c]) + '</p>' : '') + '</div>';
      var ul = document.createElement('ul'); ul.className = 'cat__list'; ul.setAttribute('role', 'list');
      T.MENU.filter(function (d) { return d.cat === c; }).forEach(function (d) { ul.appendChild(dishCard(d)); });
      sec.appendChild(ul); body.appendChild(sec);
      var a = document.createElement('a'); a.href = '#' + id; a.textContent = c; a.dataset.cat = id; track.appendChild(a);
    });
    var fav = $('#favTrack');
    T.MENU.filter(function (d) { return d.pop; }).forEach(function (d) {
      var li = document.createElement('li'); li.className = 'fav rv';
      li.innerHTML = '<img src="' + d.img + '" alt="" loading="lazy" decoding="async"><span class="badge">Popular</span>' +
        '<div class="fav__text"><h3 class="fav__name"><button type="button" data-open="' + d.id + '">' + T.esc(d.name) + '</button></h3>' +
        (d.thai ? '<p class="thai" lang="th">' + d.thai + '</p>' : '') +
        '<div class="fav__row"><span class="price">' + T.money(d.price) + '</span>' + (d.spice ? chillies(d.spice) : '') + '</div></div>';
      fav.appendChild(li);
    });
    document.addEventListener('click', function (e) {
      var q = e.target.closest('[data-quick]');
      if (q) { quickAdd(q.dataset.quick, q); return; }
      var b = e.target.closest('[data-open]');
      if (b) openSheet(b.dataset.open);
    });
  }

  function applyAvailability(s) {
    $$('.dish').forEach(function (el) {
      var sold = !!s.soldOut[el.dataset.id];
      el.classList.toggle('is-sold', sold);
      var ph = $('.dish__photo', el), ex = $('.dish__sold', el);
      if (sold && !ex) { var sp = document.createElement('span'); sp.className = 'dish__sold'; sp.textContent = 'Sold out tonight'; ph.appendChild(sp); }
      if (!sold && ex) ex.remove();
    });
  }

  /* ---------- rail, header, parallax ---------- */
  function onScroll() {
    var y = window.scrollY;
    $('#top').classList.toggle('solid', y > 40);
    $('#dock').classList.toggle('away', y < $('#hero').offsetHeight * 0.55);
    var hero = $('#hero');
    if (y < hero.offsetHeight && !reduce) hero.style.setProperty('--py', (y * 0.22).toFixed(1) + 'px');
    // the section under the sticky header and rail: the last heading that has reached the line just below the rail
    var line = $('#rail').getBoundingClientRect().bottom + 24, cur = null;
    $$('.cat').forEach(function (c) { if ($('.cat__head', c).getBoundingClientRect().top <= line) cur = c.id; });
    var inMenu = $('#menu').getBoundingClientRect().top < 120 && $('#visit').getBoundingClientRect().top > line;
    $$('#railTrack a').forEach(function (a) {
      var on = inMenu && a.dataset.cat === cur;
      if (on && a.getAttribute('aria-current') !== 'true') {
        var tr = $('#railTrack');
        tr.scrollTo({ left: a.offsetLeft - (tr.clientWidth - a.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
      }
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  $('#railTrack').addEventListener('click', function (e) {
    var a = e.target.closest('a'); if (!a) return;
    e.preventDefault();
    var t = document.getElementById(a.dataset.cat);
    t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', '#' + a.dataset.cat);
  });
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; onScroll(); }); }
  }, { passive: true });

  function reveal() {
    if (!('IntersectionObserver' in window)) { $$('.rv').forEach(function (e) { e.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('.rv').forEach(function (e) { io.observe(e); });
    // safety: anything still hidden after a couple of seconds becomes visible
    setTimeout(function () { $$('.rv:not(.in)').forEach(function (e) { var r = e.getBoundingClientRect(); if (r.top < innerHeight) e.classList.add('in'); }); }, 2500);
  }

  /* ---------- status pill and pause banner ---------- */
  function renderStatus(s) {
    var h = T.hours(), pill = $('#statusPill'), paused = S.isPaused(s);
    pill.classList.toggle('is-open', h.open && !paused);
    pill.classList.toggle('is-paused', paused);
    $('#statusText').textContent = paused ? 'Online orders paused for now' : h.text;
    var b = $('#pausedBanner');
    if (paused) {
      var m = S.pauseMinutesLeft(s);
      b.textContent = m === -1 ? 'We’re flat out. Online orders are paused for now.' : 'We’re flat out. Online orders are back in ' + m + (m === 1 ? ' minute.' : ' minutes.');
      b.hidden = false;
    } else b.hidden = true;
    document.documentElement.style.setProperty('--banner-h', b.hidden ? '0px' : b.offsetHeight + 'px');
  }

  /* ---------- dialogs ---------- */
  function lockCheck() { document.body.classList.toggle('locked', !!$('dialog[open]')); }
  $$('dialog').forEach(function (dlg) {
    dlg.addEventListener('close', lockCheck);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  });
  function openDlg(d) { if (!d.open) d.showModal(); document.body.classList.add('locked'); }

  /* ---------- dish sheet ---------- */
  var sh = null;
  function blockedReason(d) {
    var s = S.get();
    return s.soldOut[d.id] ? 'Sold out tonight' : S.isPaused(s) ? 'Online orders paused' : '';
  }
  function mkLine(d, sel, note, qty) {
    var l = { id: d.id, name: d.name, thai: d.thai, sel: sel, opts: T.optWords(d, sel), note: (note || '').trim(), qty: qty, unit: T.unitPrice(d, sel) };
    l.key = lineKey(l);
    return l;
  }
  function pushLine(l) {
    var ex = bag.filter(function (x) { return x.key === l.key; })[0];
    if (ex) ex.qty += l.qty; else bag.push(l);
    saveBag(); renderBag();
  }
  function quickAdd(id, btn) {
    var d = T.BY_ID[id], why = blockedReason(d);
    if (why) { toast(why); return; }
    var from = btn.getBoundingClientRect();
    pushLine(mkLine(d, {}, '', 1));
    fly(from, function () { toast('Added ' + d.name); });
  }
  function groupHtml(d, gid) {
    var G = T.GROUPS[gid], sel = sh.sel[gid], h = '';
    if (G.type === 'seg') {
      h += '<fieldset class="opt" data-g="' + gid + '"><legend>' + G.label + '</legend><div class="seg" role="radiogroup">';
      G.choices.forEach(function (c) {
        h += '<label class="seg__o"><input type="radio" name="g-' + gid + '" value="' + c.id + '"' + (sel === c.id ? ' checked' : '') + '><span>' + c.label + '</span></label>';
      });
      return h + '</div></fieldset>';
    }
    h += '<fieldset class="opt" data-g="' + gid + '"><legend>' + G.label + (G.hint ? ' <span class="opt-hint">' + G.hint + '</span>' : '') + '</legend><div class="chips">';
    G.choices.forEach(function (c) {
      var on = G.type === 'check' ? sel.indexOf(c.id) > -1 : sel === c.id;
      h += '<label class="chip"><input type="' + (G.type === 'check' ? 'checkbox' : 'radio') + '" name="g-' + gid + '" value="' + c.id + '"' + (on ? ' checked' : '') + '><span>' + c.label + (c.extra ? '<small>+' + T.money(c.extra) + '</small>' : '') + '</span></label>';
    });
    return h + '</div></fieldset>';
  }
  function openSheet(id, editKey) {
    var d = T.BY_ID[id]; if (!d) return;
    var line = editKey ? bag.filter(function (l) { return l.key === editKey; })[0] : null;
    var sel = line ? JSON.parse(JSON.stringify(line.sel)) : T.defaults(d);
    sh = { d: d, sel: sel, note: line ? line.note : '', qty: line ? line.qty : 1, edit: editKey || null };
    $('#sheetImg').src = d.img; $('#sheetImg').alt = '';
    $('#sheetTitle').textContent = d.name;
    var th = $('#sheetThai'); th.textContent = d.thai; th.hidden = !d.thai; th.setAttribute('lang', 'th');
    $('#sheetDesc').textContent = d.desc;
    $('#opts').innerHTML = d.groups.map(function (g) { return groupHtml(d, g); }).join('');
    $('#noteInput').value = sh.note;
    paintSheet();
    $('#sheetScroll').scrollTop = 0;
    openDlg($('#sheet'));
  }
  function paintSheet() {
    var d = sh.d, btn = $('#addBtn'), total = T.unitPrice(d, sh.sel) * sh.qty;
    $('#qVal').textContent = sh.qty;
    var blocked = blockedReason(d);
    btn.disabled = !!blocked;
    btn.textContent = blocked || ((sh.edit ? 'Update bag' : 'Add to bag') + ' · ' + T.money(total));
  }
  $('#opts').addEventListener('change', function (e) {
    var i = e.target; if (!i.name || i.name.indexOf('g-') !== 0) return;
    var gid = i.name.slice(2), G = T.GROUPS[gid];
    if (G.type === 'check') {
      var v = $$('input[name="' + i.name + '"]:checked', $('#opts')).map(function (x) { return x.value; });
      if (v.length > G.max) { i.checked = false; v = v.filter(function (x) { return x !== i.value; }); }
      sh.sel[gid] = v;
    } else sh.sel[gid] = i.value;
    paintSheet();
  });
  $('#noteInput').addEventListener('input', function (e) { sh.note = e.target.value; });
  $('#qMinus').addEventListener('click', function () { sh.qty = Math.max(1, sh.qty - 1); paintSheet(); });
  $('#qPlus').addEventListener('click', function () { sh.qty = Math.min(20, sh.qty + 1); paintSheet(); });

  function lineKey(l) { return [l.id, JSON.stringify(l.sel || {}), (l.note || '').trim().toLowerCase()].join('|'); }
  $('#addBtn').addEventListener('click', function () {
    var d = sh.d, from = $('#addBtn').getBoundingClientRect();
    var l = mkLine(d, sh.sel, sh.note, sh.qty);
    if (sh.edit) bag = bag.filter(function (x) { return x.key !== sh.edit; });
    var wasEdit = sh.edit; sh = null;
    $('#sheet').close();
    pushLine(l);
    if (wasEdit) { openDlg($('#bag')); return; }
    fly(from, function () { toast('Added ' + l.name); });
  });

  function fly(from, done) {
    var target = $('#bagChip').hidden ? $('#dockBtn') : $('#bagChip');
    if (reduce || !target.getBoundingClientRect().width) { bump(); if (done) done(); return; }
    var t = target.getBoundingClientRect();
    var dot = document.createElement('div'); dot.className = 'flydot'; document.body.appendChild(dot);
    var x0 = from.left + from.width / 2 - 9, y0 = from.top + from.height / 2 - 9;
    var x1 = t.left + t.width / 2 - 9, y1 = t.top + t.height / 2 - 9;
    var a = dot.animate([
      { transform: 'translate(' + x0 + 'px,' + y0 + 'px) scale(1.2)', opacity: 1 },
      { transform: 'translate(' + ((x0 + x1) / 2) + 'px,' + (Math.min(y0, y1) - 70) + 'px) scale(1)', opacity: 1, offset: .5 },
      { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(.35)', opacity: .9 }
    ], { duration: 780, easing: 'cubic-bezier(.65,.05,.36,1)' });
    a.onfinish = function () { dot.remove(); bump(); if (done) done(); };
  }
  function bump() {
    [$('#bagChip'), $('#dockBtn')].forEach(function (el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); });
  }
  var toastT;
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 2200);
  }

  /* ---------- bag ---------- */
  function slots() {
    var f = new Intl.DateTimeFormat('en-NZ', { timeZone: 'Pacific/Auckland', hour: 'numeric', minute: 'numeric', hour12: false }), o = {};
    f.formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; });
    var now = (parseInt(o.hour, 10) % 24) * 60 + parseInt(o.minute, 10);
    var start = Math.max(16 * 60 + 45, Math.ceil((now + 30) / 15) * 15);
    if (start > 20 * 60 + 45) start = 17 * 60;
    var out = [];
    for (var m = start; m <= 20 * 60 + 45 && out.length < 12; m += 15) {
      var h = Math.floor(m / 60), mm = m % 60;
      out.push((h > 12 ? h - 12 : h) + ':' + String(mm).padStart(2, '0') + (h >= 12 ? 'pm' : 'am'));
    }
    return out;
  }
  function renderSlots() {
    var box = $('#slotChips'), sel = pickup.asap ? 'asap' : pickup.label;
    var list = [{ v: 'asap', t: 'ASAP', s: 'about 20 min' }].concat(slots().map(function (x) { return { v: x, t: x }; }));
    box.innerHTML = '';
    list.forEach(function (c) {
      var l = document.createElement('label'); l.className = 'chip';
      l.innerHTML = '<input type="radio" name="slot" value="' + c.v + '"' + (c.v === sel ? ' checked' : '') + '><span>' + c.t + (c.s ? '<small>' + c.s + '</small>' : '') + '</span>';
      box.appendChild(l);
    });
    if (!list.some(function (c) { return c.v === sel; })) { pickup = { asap: true, label: 'As soon as possible, about 20 minutes' }; box.firstChild.querySelector('input').checked = true; }
  }
  $('#slotChips').addEventListener('change', function (e) {
    pickup = e.target.value === 'asap' ? { asap: true, label: 'As soon as possible, about 20 minutes' } : { asap: false, label: 'Tonight at ' + e.target.value };
  });

  function renderBag() {
    var n = bagCount(), total = bagTotal();
    var chip = $('#bagChip');
    chip.hidden = !n; $('#bagChipCount').textContent = n;
    var ul = $('#lines'); ul.innerHTML = '';
    bag.forEach(function (l) {
      var li = document.createElement('li'); li.className = 'line';
      var opts = l.opts.concat(l.note ? ['Note: ' + l.note] : []).join(', ');
      li.innerHTML = '<div class="line__top"><div><div class="line__name">' + T.esc(l.name) + '</div>' + (opts ? '<div class="line__opts">' + T.esc(opts) + '</div>' : '') + '</div><span class="price">' + T.money(l.qty * l.unit) + '</span></div>' +
        '<div class="line__act"><div class="stepper" role="group" aria-label="Quantity of ' + T.esc(l.name) + '"><button type="button" class="step" data-act="minus" aria-label="One fewer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button><output>' + l.qty + '</output><button type="button" class="step" data-act="plus" aria-label="One more"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button></div><span class="grow"></span>' +
        '<button type="button" class="link-btn" data-act="edit">Edit</button><button type="button" class="link-btn" data-act="remove">Remove</button></div>';
      li.dataset.key = l.key; ul.appendChild(li);
    });
    $('#bagEmpty').hidden = !!n; $('#bagForm').hidden = !n;
    $('#checkoutBtn').disabled = !n;
    $('#bagTotal').textContent = T.money(total);
    $('#gstNote').textContent = n ? 'Includes GST of ' + T.money(total * 3 / 23) + '.' : '';
    var co = $('#checkoutBtn'), paused = S.isPaused();
    co.textContent = paused ? 'Online orders paused' : 'Checkout · ' + T.money(total);
    co.disabled = !n || paused;
    renderDock();
  }
  $('#lines').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var key = b.closest('.line').dataset.key, l = bag.filter(function (x) { return x.key === key; })[0]; if (!l) return;
    var a = b.dataset.act;
    if (a === 'plus') l.qty = Math.min(20, l.qty + 1);
    if (a === 'minus') l.qty = Math.max(1, l.qty - 1);
    if (a === 'remove') bag = bag.filter(function (x) { return x !== l; });
    if (a === 'edit') { $('#bag').close(); openSheet(l.id, key); return; }
    saveBag(); renderBag();
  });

  function openBag() { renderSlots(); $('#custName').value = customer.name || ''; $('#custPhone').value = customer.phone || ''; $('#formErr').hidden = true; renderBag(); openDlg($('#bag')); }
  $('#bagChip').addEventListener('click', openBag);

  /* ---------- dock ---------- */
  function activeOrder() {
    if (!activeId) return null;
    var o = S.get().orders.filter(function (x) { return x.id === activeId; })[0];
    return o && o.status !== 'collected' ? o : null;
  }
  var STAT = { new: 'Received', cooking: 'Cooking', ready: 'Ready for pickup' };
  function renderDock() {
    var dock = $('#dock'), btn = $('#dockBtn'), n = bagCount(), o = activeOrder();
    if (n) {
      btn.className = 'btn btn--block dock__btn'; btn.dataset.mode = 'bag';
      btn.innerHTML = '<span class="l"><span class="n">' + n + '</span>View bag</span><span class="r">' + T.money(bagTotal()) + '</span>';
      dock.hidden = false;
    } else if (o) {
      btn.className = 'btn btn--block dock__btn is-track'; btn.dataset.mode = 'track';
      btn.innerHTML = '<span class="l">Track ' + o.id + '</span><span class="r">' + STAT[o.status] + '</span>';
      dock.hidden = false;
    } else dock.hidden = true;
  }
  $('#dockBtn').addEventListener('click', function () { if (this.dataset.mode === 'track') openTracker(); else openBag(); });

  /* ---------- checkout ---------- */
  $('#checkoutBtn').addEventListener('click', function () {
    var name = $('#custName').value.trim(), phone = $('#custPhone').value.trim(), err = $('#formErr');
    if (!name) { err.textContent = 'Please add a name so we know who to hand your bag to.'; err.hidden = false; $('#custName').focus(); return; }
    if (phone.replace(/\D/g, '').length < 8) { err.textContent = 'Please add a mobile number we can reach you on.'; err.hidden = false; $('#custPhone').focus(); return; }
    err.hidden = true; customer = { name: name, phone: phone }; lsSet('tft.customer', customer);
    $('#coSum').textContent = bagCount() + (bagCount() === 1 ? ' item' : ' items') + ' for ' + name + '. Pickup: ' + pickup.label.charAt(0).toLowerCase() + pickup.label.slice(1) + '.';
    paintPay(false);
    $('#bag').close(); openDlg($('#checkout'));
  });
  function paintPay(busy) {
    var b = $('#payBtn');
    b.disabled = busy; $('#appleBtn').disabled = busy;
    b.innerHTML = busy ? '<span class="spin" aria-hidden="true"></span> Processing…' : 'Pay ' + T.money(bagTotal());
  }
  function pay(e) {
    if (e) e.preventDefault();
    if (S.isPaused()) { toast('Online orders are paused right now'); return; }
    paintPay(true);
    setTimeout(function () {
      var items = bag.map(function (l) { return { name: l.name, thai: l.thai, qty: l.qty, opts: l.opts, note: l.note, unit: l.unit }; });
      var id = S.placeOrder({ items: items, name: customer.name, phone: customer.phone, pickup: pickup.label, total: bagTotal() });
      activeId = id; lsSet('tft.active', id); smsOn = false; printId = id;
      bag = []; saveBag(); renderBag(); paintPay(false);
      $('#checkout').close(); openTracker(true);
    }, reduce ? 200 : 1700);
  }
  $('#cardForm').addEventListener('submit', pay);
  $('#appleBtn').addEventListener('click', pay);

  /* ---------- tracker ---------- */
  var lastStatus = null, printId = null;
  var tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function openTracker() { renderTracker(); openDlg($('#tracker')); }
  function renderTracker() {
    var o = S.get().orders.filter(function (x) { return x.id === activeId; })[0];
    if (!o) return;
    var wrap = $('#docketWrap');
    if (wrap.dataset.id !== o.id) {
      wrap.dataset.id = o.id; wrap.innerHTML = T.docket(o);
      if (printId === o.id) {
        printId = null; wrap.classList.add('printing');
        setTimeout(function () { wrap.classList.remove('printing'); }, 2400);
      }
    }
    var title, sub, st;
    if (o.status === 'new') { title = 'We’ve got your order'; sub = 'The kitchen is looking at it now. Most orders are accepted within a minute.'; st = [1, 0, -1, -1]; }
    else if (o.status === 'cooking') {
      var due = o.acceptedAt + o.prep * 60000;
      title = 'Accepted and cooking'; sub = 'Ready around ' + T.nzTime(due) + ', in about ' + o.prep + ' minutes. This page updates as the kitchen works.'; st = [1, 1, 0, -1];
    } else if (o.status === 'ready') { title = 'Ready for pickup, ' + o.name; sub = 'Your order is on the counter at 57 Bay Road.'; st = [1, 1, 1, 1]; }
    else { title = 'Collected'; sub = 'Thanks, ' + o.name + '. Enjoy your meal.'; st = [1, 1, 1, 1]; }
    var t = $('#trTitle'); if (t.textContent !== title) t.textContent = title;
    $('#trSub').textContent = sub;
    var labels = [['Received', 'Sent to the kitchen at ' + T.nzTime(o.created)], ['Accepted', o.acceptedAt ? 'At ' + T.nzTime(o.acceptedAt) : 'Waiting for the kitchen'], ['Cooking', o.prep ? 'About ' + o.prep + ' minutes' : ''], ['Ready for pickup', o.readyAt ? 'At ' + T.nzTime(o.readyAt) : '']];
    $('#steps').innerHTML = labels.map(function (l, i) {
      var c = st[i] === 1 ? 'done' : st[i] === 0 ? 'now' : '';
      return '<li class="' + c + '"' + (c === 'now' ? ' aria-current="step"' : '') + '><span class="ic">' + tick + '</span><span>' + l[0] + (l[1] && st[i] >= 0 ? '<small>' + T.esc(l[1]) + '</small>' : '') + '</span></li>';
    }).join('');
    var done = o.status === 'collected' || o.status === 'ready';
    $('#smsBtn').hidden = done; $('#smsNote').hidden = done || !smsOn;
    $('#newOrderBtn').hidden = o.status !== 'collected' && o.status !== 'ready';
  }
  $('#smsBtn').addEventListener('click', function () {
    smsOn = !smsOn; this.setAttribute('aria-pressed', smsOn);
    this.textContent = smsOn ? 'We’ll text you. Tap to turn off' : 'Text me when it’s ready';
    var n = $('#smsNote'); n.hidden = !smsOn;
    n.textContent = 'Simulated for this demo. A real build would send a text to ' + (customer.phone || 'your mobile') + '.';
  });
  var smsT;
  function showSms(o) {
    var s = $('#sms'); s.innerHTML = '<b>Time for Thai, now</b>Hi ' + T.esc(o.name) + ', order ' + o.id + ' is ready for pickup at 57 Bay Road.'; s.hidden = false;
    clearTimeout(smsT); smsT = setTimeout(function () { s.hidden = true; }, 7000);
  }
  $('#newOrderBtn').addEventListener('click', function () { $('#tracker').close(); activeId = null; lsSet('tft.active', null); lastStatus = null; renderDock(); document.getElementById('menu').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });

  /* ---------- live updates ---------- */
  function render(s) {
    renderStatus(s); applyAvailability(s); renderDock();
    var raw = s.orders.filter(function (x) { return x.id === activeId; })[0];
    if (raw) { if (lastStatus && lastStatus !== raw.status && raw.status === 'ready' && smsOn) showSms(raw); lastStatus = raw.status; }
    if ($('#tracker').open) renderTracker();
    if ($('#sheet').open && sh) paintSheet();
    if ($('#bag').open) renderBag();
    if (activeId && !activeOrder()) { /* collected or reset */ }
    var chip = $('#trackChip'), o = activeOrder();
    if (!chip) { chip = document.createElement('button'); chip.id = 'trackChip'; chip.type = 'button'; chip.className = 'bag-chip bag-chip--track'; chip.addEventListener('click', openTracker); $('#top').insertBefore(chip, $('#bagChip')); }
    chip.hidden = !(o && bagCount()); chip.textContent = o ? o.id : '';
  }
  S.subscribe(render);

  /* ---------- go ---------- */
  buildMenu(); $('#trMap').innerHTML = $('.mapcard .map').outerHTML + '<div class="mapcard__body"><p class="addr"><strong>57 Bay Road</strong><br>Kilbirnie, Wellington</p><a class="btn btn--ghost btn--small" href="https://www.google.com/maps/search/?api=1&query=57+Bay+Road+Kilbirnie+Wellington" target="_blank" rel="noopener">Get directions</a></div>';
  renderBag(); render(S.get()); reveal(); onScroll();
  setInterval(function () { render(S.get()); }, 20000);
  // an old order from an earlier session should not hang around forever
  if (activeId && !S.get().orders.some(function (o) { return o.id === activeId; })) { activeId = null; lsSet('tft.active', null); renderDock(); }
})();
