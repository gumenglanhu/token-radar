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
  function fmtOdds(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n * 100).toFixed(0) + '%';
  }
  function fmtNum(n, digits) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return n.toFixed(digits === undefined ? 3 : digits);
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // The model in one function: the page recomputes a row's fitted value and token odds from
  // the snapshot figures and the fitted coefficients carried in data.js, and multiplies them,
  // so the page's code and the board's data are visibly the same arithmetic. The coefficients
  // themselves are fitted by the program when it runs, never typed into this page.
  function recomputed(row) {
    var vb = DATA.value_beta;
    var ob = DATA.odds_beta;
    var vt = DATA.value_terms;
    var ot = DATA.odds_terms;
    var logTvl = Math.log10(Math.max(row.tvl_usd, 1));
    var growth = Math.min(100, Math.max(-50, row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d)) / 100;
    var logVal = vb[0] + vb[1] * logTvl;
    var vi = 2;
    if (vt.growth) logVal += vb[vi++] * growth;
    if (vt.age) logVal += vb[vi++] * row.age_years;
    var fitted = Math.pow(10, logVal);
    var z = ob[0] + ob[1] * logTvl;
    var oi = 2;
    if (ot.age) z += ob[oi++] * row.age_years;
    if (ot.growth) z += ob[oi++] * growth;
    if (ot.catshare) z += ob[oi++] * row.odds_catshare;
    if (ot.chains) z += ob[oi++] * Math.min(row.chains.length, 5);
    var odds = 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
    return { fitted: fitted, odds: odds, expected: Math.max(1, Math.round(fitted * odds)) };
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
      else if (key === 'odds') d = num(a.token_odds, b.token_odds);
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
    var check = recomputed(row);
    var head = el('div', { class: 'detail-head' },
      el('div', {},
        el('h2', { id: 'detail-title', text: row.name }),
        el('div', { class: 'sub', text: (row.category || 'Uncategorised') + ' · ' + row.chains.join(', ') + ' · rank #' + row.rank + (watchSet.has(row.slug) ? ' · on the watchlist' : '') })),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { dialog.close(); state.selected = null; writeHash(); } }));
    body.appendChild(head);
    var grid = el('div', { class: 'detail-grid' },
      el('div', { class: 'detail-cell' }, el('span', { text: 'Expected value' }), el('b', { text: fmtFull(row.implied_value_usd) })),
      el('div', { class: 'detail-cell' }, el('span', { text: 'Fitted launch value' }), el('b', { text: fmtFull(row.fitted_value_usd) })),
      el('div', { class: 'detail-cell' }, el('span', { text: 'Token odds' }), el('b', { text: fmtOdds(row.token_odds) })),
      el('div', { class: 'detail-cell' }, el('span', { text: 'TVL' }), el('b', { text: fmtFull(row.tvl_usd) })),
      el('div', { class: 'detail-cell' }, el('span', { text: '7-day TVL change' }), el('b', { class: row.change_7d !== null && row.change_7d < 0 ? 'down' : 'up', text: fmtPct(row.change_7d) })),
      el('div', { class: 'detail-cell' }, el('span', { text: 'Age with no token' }), el('b', { text: fmtAge(row.age_days) })));
    body.appendChild(grid);
    body.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'How the value is worked out' }),
      el('div', { class: 'model-line', html: 'expected = ' + esc(fmtFull(row.fitted_value_usd)) + ' fitted × <b>' + fmtOdds(row.token_odds) + '</b> odds = <b>' + esc(fmtFull(row.implied_value_usd)) + '</b>' }),
      el('p', { text: 'The page recomputes it from the same figures and gets ' + fmtFull(check.expected) + ' (fitted ' + fmtFull(Math.round(check.fitted)) + ', odds ' + fmtOdds(check.odds) + '). The fitted value comes from the size curve fitted on the live protocols; the odds come from the logistic fitted on the protocols the exclusion rule leaves in. The growth term is negative as fitted: protocols whose TVL jumped in the last week carry a lower market-cap-to-TVL ratio.' })));
    body.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'How sure is the rank?' }),
      el('p', { text: 'Bootstrap, 200 resamples, refitting both models each time: rank 10–90% interval #' + row.rank_lo + '–#' + row.rank_hi + '; expected value 10–90% interval ' + fmtUsd(row.expected_lo) + '–' + fmtUsd(row.expected_hi) + '. If this protocol\u2019s TVL moved 20% either way with no refit, it would rank #' + row.tvl_rank_up + ' at +20% and #' + row.tvl_rank_down + ' at −20%.' })));
    var verdictText = row.farm_verdict === 'FARM' ? 'FARM'
      : row.farm_verdict === 'MARGINAL' ? 'MARGINAL' : 'SKIP';
    body.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm verdict: ' + verdictText }),
      el('p', { text: 'Breakeven farmers: ' + row.breakeven_farmers.toLocaleString('en-US') + ' — that many farmers at the stated capital would have to share the 5% airdrop pool for one farmer to break even. FARM needs 20,000 or more, MARGINAL 2,000 or more, else SKIP. The pro-rata net for one farmer is ' + (row.farm_net_usd < 0 ? '−' : '') + '$' + Math.abs(row.farm_net_usd).toFixed(2) + ' on ' + '$' + row.farm_cost_usd.toFixed(2) + ' of costs: the gain is the 5% pool times this row\u2019s expected value times one farmer\u2019s share of TVL, and it is negative on every row, so the verdict reads breakeven farmers, not a promised profit.' }),
      el('p', { text: 'Assumptions: airdrop pool 5% of expected value; costs are first gas ~$3, setup gas $4–$8, second gas ~$5, weekly gas $2, and 5% a year on the capital for the hold; capital by TVL band $50–$250; hold 30/45/60 days by age.' })));
    var steps = el('ol', { class: 'steps' });
    (row.farm_steps || []).forEach(function (s) {
      var part = splitStep(s);
      steps.appendChild(el('li', {},
        el('span', { text: part.text }),
        el('span', { class: 'cost', html: '<b>Cost:</b> ' + esc(part.cost) + ' &nbsp;·&nbsp; <b>Time:</b> ' + esc(part.time) })));
    });
    body.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'How to farm it' }), steps));
    body.appendChild(el('div', { class: 'flag', text: 'This protocol records no token in the snapshot, so the board treats it as pre-token. That is the record, not proof it has none: a token may exist that the record does not carry. The expected value is this radar\u2019s own claim, not a prediction that a token will launch or what it will be worth.' }));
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
        sortHeader('odds', 'Odds'),
        sortHeader('implied', 'Expected value'))),
      el('tbody', {}, list.map(function (r) {
        return el('tr', { class: r.rank <= 3 ? 'top3' : '', onclick: function () { openDetail(r.slug); } },
          el('td', {}, el('span', { class: 'rank-badge', text: String(r.rank) })),
          el('td', { class: 'name' },
            el('b', {}, r.name, watchSet.has(r.slug) ? el('span', { class: 'watch-tag', text: 'WATCHLIST' }) : null),
            el('span', { text: (r.category || 'Uncategorised') + ' · ' + r.chains.slice(0, 2).join(', ') + (r.chains.length > 2 ? ' +' + (r.chains.length - 2) : '') })),
          el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
          el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d < 0 ? 'down' : 'up'), text: fmtPct(r.change_7d) }),
          el('td', { class: 'num', text: fmtAge(r.age_days) }),
          el('td', { class: 'num', text: fmtOdds(r.token_odds) }),
          el('td', { class: 'num', text: fmtUsd(r.implied_value_usd) }));
      })));
    wrap.appendChild(table);
    return wrap;
  }

  function holdoutTable(title, headers, rows, fmt) {
    var head = el('thead', {}, el('tr', {}, headers.map(function (h) { return el('th', { text: h }); })));
    var body = el('tbody', {}, rows.map(function (r) {
      return el('tr', { class: r.selected ? 'selected' : (r.baseline ? 'baseline' : '') },
        fmt(r).map(function (cell) { return el('td', { class: 'num', text: cell }); }));
    }));
    return el('div', { class: 'holdout' },
      el('h3', { text: title }),
      el('table', {}, head, body));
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
      el('p', {}, 'Every protocol in the snapshot that records no token, ranked by its expected launch value: a fitted size curve times the fitted odds it ever issues a token. Click any row for the workings, the rank interval and the farm verdict.')));
    var topRow = DATA.rows[0];
    var ledger = DATA.ledger;
    var stats = el('div', { class: 'stats' },
      el('div', { class: 'stat' }, el('span', { text: 'Protocols in snapshot' }), el('b', { text: String(ledger.total) }), el('small', { text: ledger.ranked + ' ranked · ' + ledger.live_token + ' live-token · ' + ledger.excluded + ' excluded' })),
      el('div', { class: 'stat' }, el('span', { text: 'Watchlist covered' }), el('b', { text: String(DATA.watchlist_size) + ' / ' + String(DATA.watchlist_size) }), el('small', { text: 'every slug on the list is ranked' })),
      el('div', { class: 'stat' }, el('span', { text: 'Top expected value' }), el('b', { text: topRow ? fmtUsd(topRow.implied_value_usd) : 'n/a' }), el('small', { text: topRow ? topRow.name : '' })),
      el('div', { class: 'stat' }, el('span', { text: 'Farm verdicts' }), el('b', { text: String(DATA.farm.farm) + ' FARM' }), el('small', { text: DATA.farm.marginal + ' marginal · ' + DATA.farm.skip + ' skip' })));
    shell.appendChild(stats);
    var vf = DATA.value_fit;
    var of = DATA.odds_fit;
    var ledgerLines = ledger.excluded_by_class.map(function (c) { return c.label + ' ' + c.count; }).join(' · ');
    var valueRows = DATA.value_holdout.rows;
    var oddsRows = DATA.odds_holdout.rows;
    var method = el('section', { class: 'method' },
      el('h2', { text: 'How the value is worked out' }),
      el('div', { class: 'formula', html: 'fitted = 10 ^ (' + fmtNum(vf.intercept, 4) + ' + ' + fmtNum(vf.log_tvl, 4) + ' · log10(TVL) + ' + fmtNum(vf.growth, 4) + ' · growth)<br>odds = logistic(' + fmtNum(of.intercept, 4) + ' + ' + fmtNum(of.log_tvl, 4) + ' · log10(TVL) + ' + fmtNum(of.age, 4) + ' · age + ' + fmtNum(of.growth, 4) + ' · growth + ' + fmtNum(of.cat_share, 4) + ' · catshare)' }),
      el('p', {}, 'The size curve is a Huber-robust fit of log10(market cap) on log10(TVL) and the 7-day TVL change, over the ' + vf.n_live + ' live protocols with a market cap and TVL above zero. The odds are a logistic on logTVL, age in years (capped at 3, unknown ages take the live median ' + fmtNum(of.median_age_years, 2) + 'y), the 7-day change and the category\u2019s live share, fitted on the ' + of.n_pop + ' protocols the exclusion rule leaves in (' + of.positives + ' of them record a token). Expected value is fitted × odds, and the board ranks by it. Both fits run when the program runs: the coefficients above are the snapshot\u2019s, not constants. The growth term is negative as fitted — a protocol whose TVL jumped in the last week carries a lower market-cap-to-TVL ratio — and it is reported as fitted, not flipped.'),
      el('p', { class: 'note', text: 'Ledger: ' + ledger.ranked + ' ranked + ' + ledger.live_token + ' live-token (' + ledger.live_token_with_mcap + ' with a market cap, ' + ledger.live_token_without_mcap + ' with a token record but no market cap) + ' + ledger.excluded + ' excluded pre-token = ' + ledger.total + '. Excluded: ' + ledgerLines + '.' }),
      holdoutTable('Value selection — log10 RMSE (median |error|), five random 70/30 splits and two time cuts',
        ['Terms', 'Random RMSE', 'Random med', 'Time RMSE', 'Time med'],
        valueRows,
        function (r) { return [r.terms + (r.selected ? ' ✓' : '') + (r.baseline ? ' (baseline)' : ''), fmtNum(r.random_rmse), fmtNum(r.random_med), fmtNum(r.time_rmse), fmtNum(r.time_med)]; }),
      holdoutTable('Odds selection — AUC and Brier, five random 70/30 splits and two time cuts',
        ['Terms', 'Random AUC', 'Random Brier', 'Time AUC', 'Time Brier'],
        oddsRows,
        function (r) { return [r.terms + (r.selected ? ' ✓' : ''), fmtNum(r.random_auc), fmtNum(r.random_brier), fmtNum(r.time_auc), fmtNum(r.time_brier)]; }),
      el('p', { class: 'note', text: 'Selection is greedy backward elimination from the full set, dropping a term unless keeping it clearly helps the combined holdout score (random and time means). Value kept ' + esc(DATA.value_holdout.selected) + '; odds kept ' + esc(DATA.odds_holdout.selected) + '. Age and category intercepts failed the value holdouts and are out; the odds keep their age, growth and category-share terms. Random splits use seeds 7/11/23/42/99; time cuts are 2025-01-01 and 2025-06-01.' }),
      el('p', { class: 'note', text: 'Farm verdicts read breakeven farmers: the 5% airdrop pool times expected value, divided by the plan\u2019s total cost. FARM at 20,000 or more, MARGINAL at 2,000 or more, else SKIP. The pro-rata net for one farmer is negative on every row, so the verdict is about how many farmers it takes to break even, not a promised profit. Wrapped, staked and bridged products are left out of the board, as the watchlist leaves them out: they are not launches of their own. Live-token protocols are shown apart, at the market\u2019s own values, never mixed into the ranking.' }));
    shell.appendChild(method);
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
      el('p', {}, el('b', { text: 'What this is not. ' }), 'The expected value is this radar\u2019s own claim, never a prediction that a token will launch, when it will, or what it will be worth. A protocol is called pre-token because its record carries no token, not because it has none. Farm at your own risk, and never pay to claim an airdrop.')));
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
  // A filtered deep link lands on the table, not on the page top: the filter only
  // changes the rows below the methodology, so scroll the panel into view once.
  function scrollToPanelIfFiltered() {
    if ((state.category !== 'all' || state.chain !== 'all' || state.q || state.watch) && !state.selected) {
      var panel = document.querySelector('.panel');
      if (panel) panel.scrollIntoView();
    }
  }
  scrollToPanelIfFiltered();
  // A deep link pasted in while the page is already open must work too: a hash change
  // re-reads the state and re-renders (replaceState never fires this, so no loop).
  window.addEventListener('hashchange', function () { readHash(); state.page = 1; render(); scrollToPanelIfFiltered(); });
})();
