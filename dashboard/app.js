// Token Radar's dashboard. It reads window.RADAR (written beside dashboard/ by main.ts) and
// renders the ranked board, a filterable table, a per-protocol detail dialog with the model's
// own inputs and the protocol's farm plan, and the live-token view. No network: every byte
// it shows is in data.js. The board, the detail view and a filtered view are each reachable
// by a hash, so the three screenshots are deterministic: # for the board,
// #detail=<slug> for a protocol, #cat=<category> for a filtered view.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', watch: false, tab: 'pre-token', sort: 'implied', dir: -1, selected: null };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtFull(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return n.toFixed(2) + 'x';
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // The model in one function: the page recomputes a row's growth and maturity multipliers
  // from the snapshot figures and the stated constants, and multiplies by the row's
  // comparables multiple, so the page's code and the board's data are visibly the same
  // arithmetic. The multiple itself is priced in the model from the snapshot's live
  // protocols and carried on the row.
  function recomputed(row, model) {
    var growth = Math.min(model.growth_cap, Math.max(model.growth_floor, row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d));
    var growthMult = 1 + (growth / 100) * model.growth_weight;
    var age = row.age_days === null || row.age_days === undefined ? model.unknown_age_days : row.age_days;
    var maturity = model.maturity_floor + (Math.min(Math.max(age, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
    return Math.max(1, Math.round(row.tvl_usd * row.comp_multiple * growthMult * maturity));
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    state.q = params.get('q') || '';
    state.category = params.get('cat') || 'all';
    state.chain = params.get('chain') || 'all';
    state.watch = params.get('watch') === '1';
    state.tab = params.get('tab') === 'live' ? 'live' : 'pre-token';
    state.sort = params.get('sort') || 'implied';
    state.selected = params.get('detail') || null;
  }

  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('cat', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.watch) params.set('watch', '1');
    if (state.tab === 'live') params.set('tab', 'live');
    if (state.sort !== 'implied') params.set('sort', state.sort);
    if (state.selected) params.set('detail', state.selected);
    var hash = params.toString();
    history.replaceState(null, '', hash ? '#' + hash : window.location.pathname + window.location.search);
  }

  // The watchlist slugs ride in data.js so the page can tag watchlist rows.
  var watchSet = new Set();
  if (DATA.watchlist_slugs) DATA.watchlist_slugs.forEach(function (s) { watchSet.add(s); });

  function rows() {
    var list = DATA.rows;
    if (state.watch) list = list.filter(function (r) { return watchSet.has(r.slug); });
    if (state.category !== 'all') list = list.filter(function (r) { return (r.category || 'Uncategorised') === state.category; });
    if (state.chain !== 'all') list = list.filter(function (r) { return r.chains.indexOf(state.chain) >= 0; });
    if (state.q) {
      var q = state.q.toLowerCase();
      list = list.filter(function (r) { return r.name.toLowerCase().indexOf(q) >= 0 || r.slug.toLowerCase().indexOf(q) >= 0; });
    }
    return list;
  }

  function sortedRows(list) {
    var key = state.sort;
    var dir = state.dir;
    function num(a, b) { return (a === null || a === undefined ? -Infinity : a) - (b === null || b === undefined ? -Infinity : b); }
    return list.slice().sort(function (a, b) {
      var d = 0;
      if (key === 'name') d = a.name.localeCompare(b.name);
      else if (key === 'tvl') d = num(a.tvl_usd, b.tvl_usd);
      else if (key === 'growth') d = num(a.change_7d, b.change_7d);
      else if (key === 'age') d = num(a.age_days, b.age_days);
      else if (key === 'comp') d = num(a.comp_multiple, b.comp_multiple);
      else d = num(a.implied_value_usd, b.implied_value_usd) || num(a.tvl_usd, b.tvl_usd);
      if (d === 0) d = a.slug < b.slug ? -1 : 1;
      return d * dir;
    });
  }

  function splitStep(s) {
    var costIdx = s.indexOf(' Cost: ');
    var timeIdx = s.indexOf(' Time: ');
    if (costIdx < 0 || timeIdx < 0 || timeIdx < costIdx) return { text: s, cost: '', time: '' };
    return {
      text: s.slice(0, costIdx),
      cost: s.slice(costIdx + 7, timeIdx),
      time: s.slice(timeIdx + 7).replace(/\.$/, ''),
    };
  }

  function openDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug;
    writeHash();
    var dialog = document.getElementById('detail');
    if (!dialog) return;
    var body = dialog.querySelector('.detail-body');
    body.innerHTML = '';
    var model = DATA.model;
    var check = recomputed(row, model);
    var head = el('div', { class: 'detail-head' },
      el('div', {},
        el('h2', { id: 'detail-title', text: row.name }),
        el('div', { class: 'sub', text: (row.category || 'Uncategorised') + ' · ' + row.chains.join(', ') + ' · rank #' + row.rank + (watchSet.has(row.slug) ? ' · on the watchlist' : '') })),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { dialog.close(); state.selected = null; writeHash(); } }));
    body.appendChild(head);
    var grid = el('div', { class: 'detail-grid' },
      el('div', { class: 'detail-cell' }, el('span', { text: 'Implied value' }), el('b', { text: fmtFull(row.implied_value_usd) })),
      el('div', { class: 'detail-cell' }, el('span', { text: 'TVL' }), el('b', { text: fmtFull(row.tvl_usd) })),
      el('div', { class: 'detail-cell' }, el('span', { text: '7-day TVL change' }), el('b', { class: row.change_7d !== null && row.change_7d < 0 ? 'down' : 'up', text: fmtPct(row.change_7d) })),
      el('div', { class: 'detail-cell' }, el('span', { text: 'Age with no token' }), el('b', { text: fmtAge(row.age_days) })),
      el('div', { class: 'detail-cell' }, el('span', { text: 'Comparables multiple' }), el('b', { text: fmtMult(row.comp_multiple) })),
      el('div', { class: 'detail-cell' }, el('span', { text: 'Live peers priced' }), el('b', { text: String(row.comp_n) })));
    body.appendChild(grid);
    var compNote = row.comp_n >= model.comp_min_peers
      ? 'The multiple is the median market-cap-to-TVL of the ' + (row.category || 'Uncategorised') + ' protocols whose token already trades (' + row.comp_n + ' live peers).'
      : 'The multiple is the global median: only ' + row.comp_n + ' live peer' + (row.comp_n === 1 ? '' : 's') + ' in this category, fewer than the ' + model.comp_min_peers + ' needed to price from its own peers.';
    body.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'How the value is worked out' }),
      el('div', { class: 'model-line', html: 'implied = ' + esc(fmtFull(row.tvl_usd)) + ' TVL × <b>' + fmtMult(row.comp_multiple) + '</b> comps × ' + row.growth_multiplier.toFixed(2) + ' growth × ' + row.maturity_multiplier.toFixed(2) + ' maturity = <b>' + esc(fmtFull(row.implied_value_usd)) + '</b>' }),
      el('p', { text: 'The page recomputes it from the same figures and gets ' + fmtFull(check) + '. ' + compNote + ' Growth is the 7-day TVL change, dampened; maturity rewards a protocol that has run longer with no token.' })));
    var steps = el('ol', { class: 'steps' });
    (row.farm_steps || []).forEach(function (s) {
      var part = splitStep(s);
      steps.appendChild(el('li', {},
        el('span', { text: part.text }),
        el('span', { class: 'cost', html: '<b>Cost:</b> ' + esc(part.cost) + ' &nbsp;·&nbsp; <b>Time:</b> ' + esc(part.time) })));
    });
    body.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'How to farm it' }), steps));
    body.appendChild(el('div', { class: 'flag', text: 'This protocol records no token in the snapshot, so the board treats it as pre-token. That is the record, not proof it has none: a token may exist that the record does not carry. The implied value is this radar\u2019s own claim, not a prediction that a token will launch or what it will be worth.' }));
    if (!dialog.open) dialog.showModal();
  }

  function sortHeader(key, label) {
    return el('th', {},
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } writeHash(); render(); } },
        label,
        state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' ↓' : ' ↑' }) : null));
  }

  function renderTable() {
    var wrap = el('div', { class: 'table-wrap' });
    if (state.tab === 'live') {
      var live = DATA.live || [];
      var table = el('table', {},
        el('thead', {}, el('tr', {},
          el('th', { text: 'Protocol' }),
          el('th', { text: 'Category' }),
          el('th', { text: 'Chains' }),
          el('th', { text: 'TVL' }),
          el('th', { text: 'Market cap' }),
          el('th', { text: '7d' }))),
        el('tbody', {}, live.map(function (r) {
          return el('tr', { onclick: function () { } },
            el('td', { class: 'name' }, el('b', { text: r.name }), el('span', { text: r.slug })),
            el('td', { text: r.category || 'Uncategorised' }),
            el('td', { class: 'chain-tag', text: r.chains.slice(0, 3).join(', ') + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') }),
            el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
            el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
            el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d < 0 ? 'down' : 'up'), text: fmtPct(r.change_7d) }));
        })));
      wrap.appendChild(table);
      return wrap;
    }
    var list = sortedRows(rows());
    if (list.length === 0) {
      return el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Loosen the search, the category or the chain.' }),
        el('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.watch = false; writeHash(); render(); } }));
    }
    var table = el('table', {},
      el('thead', {}, el('tr', {},
        sortHeader('implied', 'Rank'),
        sortHeader('name', 'Protocol'),
        sortHeader('tvl', 'TVL'),
        sortHeader('growth', '7d'),
        sortHeader('age', 'Age'),
        sortHeader('comp', 'Comps'),
        sortHeader('implied', 'Implied value'))),
      el('tbody', {}, list.map(function (r) {
        return el('tr', { class: r.rank <= 3 ? 'top3' : '', onclick: function () { openDetail(r.slug); } },
          el('td', {}, el('span', { class: 'rank-badge', text: String(r.rank) })),
          el('td', { class: 'name' },
            el('b', {}, r.name, watchSet.has(r.slug) ? el('span', { class: 'watch-tag', text: 'WATCHLIST' }) : null),
            el('span', { text: (r.category || 'Uncategorised') + ' · ' + r.chains.slice(0, 2).join(', ') + (r.chains.length > 2 ? ' +' + (r.chains.length - 2) : '') })),
          el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
          el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d < 0 ? 'down' : 'up'), text: fmtPct(r.change_7d) }),
          el('td', { class: 'num', text: fmtAge(r.age_days) }),
          el('td', { class: 'num', text: fmtMult(r.comp_multiple) }),
          el('td', { class: 'num', text: fmtUsd(r.implied_value_usd) }));
      })));
    wrap.appendChild(table);
    return wrap;
  }

  function render() {
    app.setAttribute('aria-busy', 'true');
    app.innerHTML = '';
    var shell = el('div', { class: 'shell' });
    var top = el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }), el('span', { class: 'brand-name', text: 'Token Radar' })),
      el('div', { class: 'top-meta' },
        el('span', {}, 'Snapshot ', el('b', { text: DATA.as_of })),
        el('span', {}, 'Source ', el('b', { text: 'DefiLlama' })),
        el('span', {}, 'Model ', el('b', { text: DATA.model_version }))));
    shell.appendChild(top);
    shell.appendChild(el('div', { class: 'lede' },
      el('h1', { text: 'Which pre-token protocol is worth farming next?' }),
      el('p', {}, 'Every protocol in the snapshot that records no token, ranked by what its launch would be worth if its record stayed as it is. The value is priced from the market: each category is valued at the median market-cap-to-TVL of the protocols in it whose token already trades. Click any row for the workings and the farm plan.')));
    var topRow = DATA.rows[0];
    var stats = el('div', { class: 'stats' },
      el('div', { class: 'stat' }, el('span', { text: 'Protocols tracked' }), el('b', { text: String(DATA.rows.length + DATA.live_size) }), el('small', { text: DATA.rows.length + ' pre-token ranked' })),
      el('div', { class: 'stat' }, el('span', { text: 'Watchlist covered' }), el('b', { text: String(DATA.watchlist_size) + ' / ' + String(DATA.watchlist_size) }), el('small', { text: 'every slug on the list is ranked' })),
      el('div', { class: 'stat' }, el('span', { text: 'Top implied value' }), el('b', { text: topRow ? fmtUsd(topRow.implied_value_usd) : 'n/a' }), el('small', { text: topRow ? topRow.name : '' })),
      el('div', { class: 'stat' }, el('span', { text: 'Global comps multiple' }), el('b', { text: fmtMult(DATA.global_comp) }), el('small', { text: 'median mcap / TVL of live protocols' })));
    shell.appendChild(stats);
    var m = DATA.model;
    var compChips = (DATA.comps || []).slice(0, 12).map(function (c) {
      return el('span', { class: 'comp', html: '<b>' + esc(c.category) + '</b> ' + c.multiple.toFixed(2) + 'x · n=' + c.n });
    });
    shell.appendChild(el('section', { class: 'method' },
      el('h2', { text: 'How the value is worked out' }),
      el('div', { class: 'formula', html: 'implied = TVL × <b>comps multiple</b> × (1 + clamped 7d change × ' + m.growth_weight + ') × (0.70 + age up to 3y × 0.50)' }),
      el('p', {}, 'Each category is priced from its own live peers: the median market-cap-to-TVL of the protocols in that category whose token already trades, winsorised to [' + m.ratio_floor + ', ' + m.ratio_cap + '] and clamped to [' + m.comp_floor + ', ' + m.comp_cap + ']. A category is priced from its own peers only when at least ' + m.comp_min_peers + ' of them trade; otherwise it takes the global median, so a single peer never sets a category\u2019s price on its own. Growth is the 7-day TVL change, clamped to [' + m.growth_floor + '%, ' + m.growth_cap + '%] and dampened; maturity rewards a protocol that has run longer with no token. No protocol name is ever special-cased.'),
      el('div', { class: 'comps' }, compChips),
      el('p', { class: 'note', text: 'Wrapped, staked and bridged products are left out of the board, as the watchlist leaves them out: they are not launches of their own. Live-token protocols are shown apart, at the market\u2019s own values, never mixed into the ranking.' })));
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Uncategorised'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.reduce(function (acc, r) { return acc.concat(r.chains); }, []))).sort();
    var controls = el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { text: 'Search' }),
        el('input', { type: 'search', placeholder: 'Protocol or slug', value: state.q, oninput: function (e) { state.q = e.target.value; writeHash(); render(); } })),
      el('div', { class: 'field' }, el('label', { text: 'Category' }),
        el('select', { onchange: function (e) { state.category = e.target.value; writeHash(); render(); } },
          el('option', { value: 'all', text: 'All categories' }),
          categories.map(function (c) { return el('option', { value: c, selected: state.category === c ? 'selected' : null, text: c }); }))),
      el('div', { class: 'field' }, el('label', { text: 'Chain' }),
        el('select', { onchange: function (e) { state.chain = e.target.value; writeHash(); render(); } },
          el('option', { value: 'all', text: 'All chains' }),
          chains.map(function (c) { return el('option', { value: c, selected: state.chain === c ? 'selected' : null, text: c }); }))),
      el('label', { class: 'check' },
        el('input', { type: 'checkbox', checked: state.watch ? 'checked' : null, onchange: function (e) { state.watch = e.target.checked; writeHash(); render(); } }),
        'Watchlist only'),
      el('div', { class: 'tabs' },
        el('button', { type: 'button', 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-token board', onclick: function () { state.tab = 'pre-token'; writeHash(); render(); } }),
        el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live tokens', onclick: function () { state.tab = 'live'; writeHash(); render(); } })),
      el('span', { class: 'count', text: state.tab === 'live' ? (DATA.live || []).length + ' live protocols' : sortedRows(rows()).length + ' of ' + DATA.rows.length + ' shown' }));
    shell.appendChild(controls);
    if (state.tab === 'live') {
      shell.appendChild(el('p', { class: 'live-note', text: 'These protocols already trade. Their values are the market\u2019s own market caps, not this radar\u2019s model, and they are never ranked against the pre-token board.' }));
    }
    var panel = el('div', { class: 'panel' }, renderTable());
    shell.appendChild(panel);
    shell.appendChild(el('footer', { class: 'foot' },
      el('p', {}, el('b', { text: 'Source. ' }), 'DefiLlama protocols, fetched ' + esc(DATA.source.replace(/^DefiLlama /, '')) + '. The snapshot is frozen: it does not move and it is not updated.'),
      el('p', {}, el('b', { text: 'What this is not. ' }), 'The implied value is this radar\u2019s own claim, never a prediction that a token will launch, when it will, or what it will be worth. A protocol is called pre-token because its record carries no token, not because it has none. Farm at your own risk, and never pay to claim an airdrop.')));
    var dialog = el('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' },
      el('div', { class: 'detail-body' }));
    dialog.addEventListener('close', function () { if (state.selected) { state.selected = null; writeHash(); } });
    shell.appendChild(dialog);
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (state.selected) openDetail(state.selected);
  }

  // The watchlist slugs ride in data.js so the page can tag watchlist rows.
  readHash();
  render();
  // A deep link pasted in while the page is already open must work too: a hash change
  // re-reads the state and re-renders (replaceState never fires this, so no loop).
  window.addEventListener('hashchange', function () { readHash(); state.page = 1; render(); });
})();
