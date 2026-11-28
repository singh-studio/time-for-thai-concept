/* Time for Thai concept demo: menu data and the shared order store.
   The customer site and the kitchen screen both read and write one state object
   in localStorage and tell each other about changes over a BroadcastChannel. */
(function () {
  'use strict';

  var CATS = ['Entrees', 'Soups', 'Salads', 'Curries', 'Stir Fried', 'Rice & Noodles'];
  var CAT_NOTES = {};

  /* Option groups, mirroring what Time for Thai already sells (read from their AppStation dialogs, 28 Nov 2026).
     radio = required, pick one. check = optional, pick any. */
  var GROUPS = {
    protein: { id: 'protein', label: 'Protein', type: 'radio', def: 'chicken', choices: [
      { id: 'chicken', label: 'Chicken', word: 'Chicken', extra: 0 },
      { id: 'beef', label: 'Beef', word: 'Beef', extra: 0 },
      { id: 'pork', label: 'Pork', word: 'Pork', extra: 0 },
      { id: 'prawn', label: 'Prawn', word: 'Prawn', extra: 4 },
      { id: 'tofu', label: 'Vegetarian (Tofu)', word: 'Vegetarian (tofu)', extra: 0 }] },
    spice: { id: 'spice', label: 'Spice level', type: 'seg', def: 'medium', choices: [
      { id: 'mild', label: 'Mild', word: 'Mild', extra: 0 },
      { id: 'medium', label: 'Medium', word: 'Medium', extra: 0 },
      { id: 'hot', label: 'Hot', word: 'Hot', extra: 0 }] },
    extras: { id: 'extras', label: 'Extras', hint: 'Optional, up to 4', type: 'check', max: 4, choices: [
      { id: 'rice', label: 'Rice', word: '+ Rice', extra: 3 },
      { id: 'meat', label: 'Meat', word: '+ Meat', extra: 4 },
      { id: 'prawns', label: 'Prawns', word: '+ Prawns', extra: 5 },
      { id: 'cashew', label: 'Cashew Nuts', word: '+ Cashew Nuts', extra: 3 }] },
    soupopt: { id: 'soupopt', label: 'Soup option', type: 'radio', def: 'chicken', choices: [
      { id: 'chicken', label: 'Soup with Chicken', word: 'Soup with Chicken', extra: 0 },
      { id: 'prawn', label: 'Soup with Prawn', word: 'Soup with Prawn', extra: 2 }] },
    soupsize: { id: 'soupsize', label: 'Soup size', type: 'radio', def: 'entree', choices: [
      { id: 'entree', label: 'Entree', word: 'Entree size', extra: 0 },
      { id: 'main', label: 'Main', word: 'Main size', extra: 7.5 }] },
    veg: { id: 'veg', label: 'Vegetarian option', type: 'check', max: 1, choices: [
      { id: 'veg', label: 'Make it vegetarian', word: 'Vegetarian', extra: 0 }] }
  };

  var MEAT = ['protein', 'extras'], HOT = ['protein', 'spice', 'extras'], SOUP = ['soupopt', 'soupsize', 'extras'];

  // [id, category, name, thai, price, image, option groups, description, our own wording?]
  var RAW = [
    ['chicken-satay', 'Entrees', 'Chicken Satay', 'สะเต๊ะไก่', 10, 'satay', [], 'Grilled chicken skewers served with peanut sauce.', 1],
    ['fish-cake', 'Entrees', 'Fish Cake', 'ทอดมันปลา', 8, 'fishcake', [], 'Fried Thai fish cakes served with sweet chilli sauce.', 1],
    ['rice-roll', 'Entrees', 'Rice Roll', '', 8, 'riceroll', [], 'Rice paper rolls served with a dipping sauce.', 1],
    ['bbq-pork-bun', 'Entrees', 'BBQ Pork Bun', '', 5, 'currypuff', [], 'A soft bun filled with barbecued pork.', 1],
    ['chicken-wings', 'Entrees', 'Chicken Wings', 'ปีกไก่ทอด', 10, 'wings', [], 'Fried chicken wings with a sweet chilli dipping sauce.', 1],
    ['money-bags', 'Entrees', 'Money Bags', 'ถุงทอง', 8, 'moneybags', ['veg'], '6 Pieces, Vegetarian option is available. Deep fried minced chicken mixed with crushed peanut, corn and pea wrapped in crispy pastry.'],
    ['mix-entree', 'Entrees', 'Mix Entree', '', 10, 'mixentree', [], 'A mixed plate of our entrees.', 1],
    ['curry-puff', 'Entrees', 'Curry Puff', 'กะหรี่ปั๊บ', 8, 'currypuff', ['veg'], '6 Pieces, Vegetarian option is available. Deep fried minced chicken, potatoes (Kumara), onions and yellow curry stuffed in puff pastry.'],
    ['corn-nuggets', 'Entrees', 'Corn Nuggets', '', 8, 'cornnuggets', [], 'Deep fried corn nuggets with a dipping sauce.', 1],
    ['spring-roll', 'Entrees', 'Spring Roll', 'ปอเปี๊ยะทอด', 8, 'springroll', [], 'Crispy fried spring rolls with sweet chilli sauce.', 1],
    ['roti-yellow-curry', 'Entrees', 'Roti with Yellow Curry Sauce', 'โรตี', 10, 'roti', [], 'Pan fried roti served with yellow curry sauce.', 1],
    ['roti-plain', 'Entrees', 'Roti Pan Fried (Roti Bread)', 'โรตี', 5.5, 'roti', [], 'Pan fried roti bread.', 1],

    ['tom-yum', 'Soups', 'Tom Yum Soup', 'ต้มยำ', 10, 'tomyum', SOUP, 'Hot and sour soup with onions, coriander, tomato and mushrooms.'],
    ['tom-kha', 'Soups', 'Tom Kha Soup', 'ต้มข่า', 10, 'tomkha', SOUP, 'Mild soup with onions, coriander, tomato and mushrooms in coconut milk.'],

    ['chicken-larb', 'Salads', 'Chicken Larb', 'ลาบไก่', 17.5, 'larb', ['extras'], 'Served with rice. Minced chicken toasted with fresh Thai herbs, red onion, chilli flakes, ground toasted rice & lime juice served with fresh lettuce.'],
    ['beef-salad', 'Salads', 'Thai Beef Salad', 'ยำเนื้อ', 17.5, 'beefsalad', ['extras'], 'Served with rice. Sliced marinated grilled beef toasted with chilli, tomatoes, cucumber, onion, carrot and lettuce drizzled with tangy chilli jam and lime juice.'],

    ['red-curry', 'Curries', 'Red Curry', 'แกงแดง', 17.5, 'redcurry', HOT, 'Red curry paste cooked with bamboo shoots, coconut milk and vegetables. Comes with rice.'],
    ['green-curry', 'Curries', 'Green Curry', 'แกงเขียวหวาน', 17.5, 'greencurry', HOT, 'Green curry paste cooked with bamboo shoots, coconut milk and vegetables. Comes with rice.'],
    ['yellow-curry', 'Curries', 'Yellow Curry', 'แกงเหลือง', 17.5, 'yellowcurry', MEAT, 'Yellow curry paste cooked with onions, potatoes and coconut milk topped with crunchy shallots.'],
    ['panang-curry', 'Curries', 'Panang Curry', 'พะแนง', 17.5, 'panang', HOT, 'Panang curry paste cooked with kaffir lime leaves, vegetables and coconut milk.'],
    ['beef-massaman', 'Curries', 'Beef Massaman', 'มัสมั่นเนื้อ', 17.5, 'massaman', HOT, 'Curry paste cooked with potatoes, onions and coconut milk topped with crunchy shallots.'],

    ['pad-kra-prow', 'Stir Fried', 'Pad Kra-Prow', 'ผัดกะเพรา', 17.5, 'krapow', HOT, 'Stir fried Thai basil leaves with garlic, chilli, bamboo shoots and vegetables. Comes with rice.'],
    ['pad-num-mun-hoy', 'Stir Fried', 'Pad Num Mun Hoy', 'ผัดน้ำมันหอย', 17.5, 'stirfry1', MEAT, 'Stir fried oyster sauce with vegetables. Comes with rice.'],
    ['pad-khing', 'Stir Fried', 'Pad Khing', 'ผัดขิง', 17.5, 'stirfry2', MEAT, 'Stir fried fresh shredded ginger with seasonal vegetables. Comes with rice.'],
    ['sweet-and-sour', 'Stir Fried', 'Sweet and Sour', 'เปรี้ยวหวาน', 17.5, 'stirfry3', MEAT, 'Stir fried sweet and sour sauce with onion, carrot, cucumber, pineapple, tomato and vegetables. Comes with rice.'],
    ['pad-kratiem-prik-thai', 'Stir Fried', 'Pad Kratiem Prik Thai', 'ผัดกระเทียมพริกไทย', 17.5, 'basil3', MEAT, 'Stir fried garlic and black pepper with vegetables, topped with garlic and coriander. Comes with rice.'],
    ['pad-ped-prik', 'Stir Fried', 'Pad Ped Prik', '', 17.5, 'basil2', MEAT, 'Stir fried red curry paste with bamboo shoots, corn pepper, shredded galangal and vegetables. Comes with rice.'],
    ['pad-satay-sauce', 'Stir Fried', 'Pad Satay Sauce', '', 17.5, 'stirfry2', MEAT, 'Stir fried homemade satay sauce with seasonal vegetables. Comes with rice.'],
    ['pad-cashew-nuts', 'Stir Fried', 'Pad Cashew Nuts', 'ผัดเม็ดมะม่วงหิมพานต์', 20, 'cashew', MEAT, 'Stir fried seasonal vegetables, chilli jam topped with cashew nuts.'],

    ['pad-thai', 'Rice & Noodles', 'Pad Thai', 'ผัดไทย', 17.5, 'padthai', MEAT, 'Flat rice noodle stir fried with homemade Pad Thai sauce, egg, bean sprouts and crushed peanuts.'],
    ['pad-see-ewe', 'Rice & Noodles', 'Pad See Ewe', 'ผัดซีอิ๊ว', 17.5, 'seeew', MEAT, 'Rice noodle stir fried with sweet soy sauce, egg and vegetables.'],
    ['pad-khi-maow', 'Rice & Noodles', 'Pad Khi Maow', 'ผัดขี้เมา', 17.5, 'khimaow', HOT, 'Rice noodle stir fried with garlic, bamboo shoots and Thai basil leaves.'],
    ['fried-rice', 'Rice & Noodles', 'Fried Rice', 'ข้าวผัด', 17.5, 'friedrice', MEAT, 'Thai style fried rice with egg and mixed vegetables.'],
    ['pineapple-fried-rice', 'Rice & Noodles', 'Fried Rice with Pineapple and Cashew Nuts', 'ข้าวผัดสับปะรด', 20, 'pineapplerice', MEAT, 'Thai style fried rice with egg, pineapple, roasted cashew nuts and mixed vegetables.'],
    ['spicy-fried-rice', 'Rice & Noodles', 'Spicy Fried Rice', '', 17.5, 'spicyrice', HOT, 'Spicy Thai fried rice with Thai herbs and hot chilli.']
  ];

  var POPULAR = ['panang-curry', 'chicken-larb', 'chicken-wings', 'beef-massaman', 'pad-cashew-nuts', 'yellow-curry'];

  var MENU = RAW.map(function (r) {
    return {
      id: r[0], cat: r[1], name: r[2], thai: r[3], price: r[4],
      img: 'assets/img/' + r[5] + '.jpg', groups: r[6], desc: r[7], ourWording: !!r[8],
      pop: POPULAR.indexOf(r[0]) > -1,
      quick: r[6].length === 0,             // no options: the + adds straight to the bag
      hasSpice: r[6].indexOf('spice') > -1
    };
  });
  var BY_ID = {};
  MENU.forEach(function (d) { BY_ID[d.id] = d; });

  // default selection for a dish: required groups preselected, optional ones empty
  function defaults(d) {
    var sel = {};
    d.groups.forEach(function (g) {
      var G = GROUPS[g];
      if (G.type === 'check') sel[g] = [];
      else sel[g] = (d.id === 'beef-massaman' && g === 'protein') ? 'beef' : G.def;
    });
    return sel;
  }
  function pickedChoices(d, sel) {
    var out = [];
    d.groups.forEach(function (g) {
      var G = GROUPS[g], v = sel[g];
      var ids = G.type === 'check' ? (v || []) : (v ? [v] : []);
      G.choices.forEach(function (c) { if (ids.indexOf(c.id) > -1) out.push(c); });
    });
    return out;
  }
  function unitPrice(d, sel) {
    return pickedChoices(d, sel).reduce(function (n, c) { return n + c.extra; }, d.price);
  }
  function optWords(d, sel) { return pickedChoices(d, sel).map(function (c) { return c.word; }); }

  function money(n) {
    var s = (Math.round(n * 100) / 100).toFixed(2);
    return '$' + s;
  }
  function nzTime(ts) {
    return new Date(ts).toLocaleTimeString('en-NZ', { hour: 'numeric', minute: '2-digit', timeZone: 'Pacific/Auckland' })
      .replace(/\s?am$/i, 'am').replace(/\s?pm$/i, 'pm').replace(/ /g, '');
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }


  /* The order docket: one receipt, printed on the customer's tracker and on the kitchen screen. */
  function docket(o, extra, head) {
    var gst = o.total * 3 / 23;
    var pick = o.pickup.replace(/^As soon as possible.*/, 'ASAP, about 20 min');
    var lines = o.items.map(function (i) {
      var opts = (i.opts || []).join(', ');
      return '<li><span class="q">' + i.qty + '</span><span class="n">' + esc(i.name) +
        (i.thai ? '<span class="th" lang="th">' + i.thai + '</span>' : '') +
        (opts ? '<span class="op">' + esc(opts) + '</span>' : '') +
        (i.note ? '<span class="op note">Note: ' + esc(i.note) + '</span>' : '') +
        '</span><span class="pr">' + money(i.qty * i.unit) + '</span></li>';
    }).join('');
    return '<div class="docket"><div class="dk-paper">' + (head || '') +
      '<p class="dk-brand">TIME FOR THAI</p><p class="dk-addr">57 Bay Road, Kilbirnie</p><hr>' +
      '<p class="dk-no">' + o.id + '</p><p class="dk-meta">' + esc(o.name) + '</p><p class="dk-meta">Pickup: ' + esc(pick) + '</p><hr>' +
      '<ul class="dk-lines" role="list">' + lines + '</ul><hr>' +
      '<p class="dk-total"><span>Total</span><span>' + money(o.total) + '</span></p>' +
      '<p class="dk-gst">Includes GST ' + money(gst) + '</p><p class="dk-paid">PAID</p><hr>' +
      '<div class="dk-stamp" aria-hidden="true"><span class="th" lang="th">ขอบคุณ</span><span>thank you</span></div>' +
      (extra || '') + '</div></div>';
  }

  /* ---------- hours (placeholder: Tue to Sun 4:30pm to 9:00pm, closed Monday) ---------- */
  function nzParts(ts) {
    var f = new Intl.DateTimeFormat('en-NZ', { timeZone: 'Pacific/Auckland', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false });
    var o = {};
    f.formatToParts(new Date(ts)).forEach(function (p) { o[p.type] = p.value; });
    var h = parseInt(o.hour, 10) % 24, m = parseInt(o.minute, 10);
    return { wd: o.weekday, mins: h * 60 + m };
  }
  var OPEN = 16 * 60 + 30, CLOSE = 21 * 60;
  function hours(ts) {
    var p = nzParts(ts || Date.now());
    if (p.wd === 'Mon') return { open: false, text: 'Closed today, opens Tuesday 4:30pm' };
    if (p.mins >= OPEN && p.mins < CLOSE) return { open: true, text: 'Open now, kitchen closes 9:00pm' };
    if (p.mins < OPEN) return { open: false, text: 'Opens today at 4:30pm' };
    return { open: false, text: p.wd === 'Sun' ? 'Closed for tonight, opens Tuesday 4:30pm' : 'Closed for tonight, opens tomorrow 4:30pm' };
  }

  /* ---------- shared state ---------- */
  var KEY = 'tft.state.v1';
  var listeners = [];
  var bc = null;
  try { bc = new BroadcastChannel('tft-orders'); } catch (e) { bc = null; }

  function blank() { return { orders: [], seq: 141, pausedUntil: 0, soldOut: {} }; }
  function read() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.orders) return s;
    } catch (e) { /* fall through */ }
    return blank();
  }
  var memory = null;
  function get() {
    var s = read();
    if (!s.orders.length && memory && memory.orders.length) return memory;
    return s;
  }
  function emit(s) { listeners.forEach(function (fn) { try { fn(s); } catch (e) { console.error(e); } }); }
  function commit(fn) {
    var s = get();
    var out = fn(s) || s;
    memory = out;
    try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) { /* storage blocked: BroadcastChannel and memory carry on */ }
    if (bc) bc.postMessage({ t: 'state', s: out });
    emit(out);
    return out;
  }
  if (bc) bc.onmessage = function (ev) {
    if (ev.data && ev.data.t === 'state') { memory = ev.data.s; emit(ev.data.s); }
  };
  window.addEventListener('storage', function (ev) {
    if (ev.key === KEY) { memory = null; emit(get()); }
  });

  function isPaused(s) {
    s = s || get();
    return s.pausedUntil === -1 || s.pausedUntil > Date.now();
  }
  function pauseMinutesLeft(s) {
    s = s || get();
    if (s.pausedUntil === -1) return -1;
    return Math.max(1, Math.ceil((s.pausedUntil - Date.now()) / 60000));
  }

  var store = {
    get: get,
    subscribe: function (fn) { listeners.push(fn); },
    isPaused: isPaused,
    pauseMinutesLeft: pauseMinutesLeft,
    placeOrder: function (o) {
      var id;
      commit(function (s) {
        s.seq += 1;
        id = 'TFT-' + String(s.seq).padStart(4, '0');
        o.id = id; o.status = 'new'; o.created = Date.now(); o.paid = true;
        s.orders.push(o);
      });
      return id;
    },
    update: function (id, patch) {
      commit(function (s) {
        s.orders.forEach(function (o) { if (o.id === id) Object.keys(patch).forEach(function (k) { o[k] = patch[k]; }); });
      });
    },
    accept: function (id, prep) { store.update(id, { status: 'cooking', prep: prep, acceptedAt: Date.now() }); },
    ready: function (id) { store.update(id, { status: 'ready', readyAt: Date.now() }); },
    collect: function (id) { store.update(id, { status: 'collected', collectedAt: Date.now() }); },
    pause: function (mins) {
      commit(function (s) { s.pausedUntil = mins === -1 ? -1 : mins === 0 ? 0 : Date.now() + mins * 60000; });
    },
    toggleSoldOut: function (id) {
      commit(function (s) { if (s.soldOut[id]) delete s.soldOut[id]; else s.soldOut[id] = true; });
    },
    reset: function () { commit(function () { return blank(); }); }
  };

  window.TFT = {
    CATS: CATS, CAT_NOTES: CAT_NOTES, MENU: MENU, BY_ID: BY_ID, GROUPS: GROUPS, defaults: defaults, unitPrice: unitPrice, optWords: optWords,
    money: money, docket: docket, nzTime: nzTime, esc: esc, hours: hours, store: store,
    // an SVG chilli, used wherever spice is shown
    chilli: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15.5 3.2c.9-.5 2-.3 2.6.5.4.5.5 1.1.2 1.6-.4-.5-1-.7-1.7-.5l-.9.3c.8 1.8.9 3.8.3 5.9-1.3 4.5-5.3 8.5-11 9.6-.5.1-.7-.5-.3-.8 3.5-2.7 4.7-5.2 5.6-8 .7-2.1 2.2-3.6 3.9-4.6l.3-.3c.2-.9.4-1.5 1-1.7z"/></svg>'
  };
})();
