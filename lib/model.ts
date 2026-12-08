// Token Radar's value model, third version: a fitted size curve times token odds.
//
// The board ranks every protocol in the sealed snapshot that records no token and is not a
// wrapped, staked or bridged product of one that already trades (the house's own watchlist
// rule, without its $50M floor, so the radar covers the whole pre-token universe it can see).
// A protocol is pre-token when its record carries no market cap, no CoinGecko id and no symbol.
//
// The value is fitted from the snapshot's own live protocols, never from a hand-kept list:
//   fitted  = 10 ^ (b0 + b1 * log10(TVL) + b2 * growth), a Huber-robust fit of log10(market
//             cap) on log10(TVL) and the 7-day TVL change, over the live protocols with a
//             market cap above zero and TVL above zero. The fit runs when the program runs,
//             so the coefficients are the snapshot's, not constants written in the code.
//   odds    = logistic(logTVL, age, growth, category live share), fitted on the protocols
//             the exclusion rule leaves in, labelled by whether they record a token.
//   expected = fitted * odds, and the board ranks by expected, strongest first.
// Both fits are picked by two holdouts each (five random 70/30 splits, seeds 7/11/23/42/99,
// and two time cuts, 2025-01-01 and 2025-06-01): greedy backward elimination drops a term
// unless keeping it clearly helps the holdout score. Age and category intercepts fail the
// value holdouts and are out; the growth term's negative sign is the fit's own answer
// (protocols whose TVL jumped in the last week carry a lower market-cap-to-TVL ratio),
// reported as fitted, not flipped. The dashboard shows the full selection tables, so the
// choice is the holdouts' choice, not an assertion.
//
// What every protocol in the snapshot becomes is counted in the ledger: ranked, live-token
// or excluded, 758 in all. The farm verdict is breakeven farmers: how many farmers at the
// stated capital would have to share the 5% airdrop pool for one farmer to break even on
// the stated costs. The pro-rata net for one farmer is negative on every row, and the
// detail view says so rather than dressing it up.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The fitted size curve: log10(mcap) ~ log10(TVL) + growth, Huber-robust. */
export interface ValueFit {
  intercept: number;
  log_tvl: number;
  growth: number | null;
  age: number | null;
  n_live: number;
}

/** The fitted token odds: logistic on logTVL, age, growth and category live share. */
export interface OddsFit {
  intercept: number;
  log_tvl: number;
  age: number | null;
  growth: number | null;
  cat_share: number | null;
  chains: number | null;
  n_pop: number;
  positives: number;
  global_share: number;
  median_age_years: number;
}

/** One candidate's holdout line in the value selection table. */
export interface ValueHoldoutRow {
  terms: string;
  random_rmse: number;
  random_med: number;
  time_rmse: number;
  time_med: number;
  selected: boolean;
  baseline: boolean;
}

/** One candidate's holdout line in the odds selection table. */
export interface OddsHoldoutRow {
  terms: string;
  random_auc: number;
  random_brier: number;
  time_auc: number;
  time_brier: number;
  selected: boolean;
}

/** One step of greedy backward elimination: the term dropped and the scores either side. */
export interface EliminationStep {
  dropped: string;
  score_before: number;
  score_after: number;
}

/** The value model's selection: the table, the baseline, the elimination path, the winner. */
export interface ValueSelection {
  rows: ValueHoldoutRow[];
  elimination: EliminationStep[];
  selected: string;
}

/** The odds model's selection: the table, the elimination path, the winner. */
export interface OddsSelection {
  rows: OddsHoldoutRow[];
  elimination: EliminationStep[];
  selected: string;
}

/** One class of the excluded pre-token protocols, with its count. */
export interface LedgerClass {
  label: string;
  count: number;
}

/** Where every protocol in the snapshot goes: the three piles add up to the whole snapshot. */
export interface Ledger {
  total: number;
  ranked: number;
  live_token: number;
  live_token_with_mcap: number;
  live_token_without_mcap: number;
  excluded: number;
  excluded_by_class: LedgerClass[];
}

/** The farm verdict bands and how the board's rows fall into them. */
export interface FarmSummary {
  pool_share: number;
  farm_at: number;
  marginal_at: number;
  farm: number;
  marginal: number;
  skip: number;
}

/** A farm verdict: FARM, MARGINAL or SKIP, by breakeven farmers. */
export type FarmVerdict = 'FARM' | 'MARGINAL' | 'SKIP';

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  fitted_value_usd: number;
  token_odds: number;
  implied_value_usd: number;
  model: {
    fitted_value_usd: number;
    token_odds: number;
    expected_usd: number;
    growth_pct: number;
    age_years: number;
    age_days: number | null;
    cat_share: number;
    rank_lo: number;
    rank_hi: number;
    expected_lo: number;
    expected_hi: number;
    tvl_rank_up: number;
    tvl_rank_down: number;
    farm_verdict: FarmVerdict;
    breakeven_farmers: number;
    farm_net_usd: number;
    farm_cost_usd: number;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  fitted_value_usd: number;
  token_odds: number;
  implied_value_usd: number;
  age_years: number;
  odds_catshare: number;
  rank_lo: number;
  rank_hi: number;
  expected_lo: number;
  expected_hi: number;
  tvl_rank_up: number;
  tvl_rank_down: number;
  farm_verdict: FarmVerdict;
  breakeven_farmers: number;
  farm_net_usd: number;
  farm_cost_usd: number;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Everything the dashboard needs: the board, the live set, the fits and the ledger. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  watchlist_size: number;
  watchlist_slugs: string[];
  board_size: number;
  live_size: number;
  ledger: Ledger;
  value_fit: ValueFit;
  odds_fit: OddsFit;
  value_beta: number[];
  odds_beta: number[];
  value_terms: { growth: boolean; age: boolean; cat: boolean };
  odds_terms: { age: boolean; growth: boolean; catshare: boolean; chains: boolean };
  value_holdout: ValueSelection;
  odds_holdout: OddsSelection;
  farm: FarmSummary;
  rows: RadarRow[];
  live: LiveRow[];
}

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-3-fitted-odds';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
/** The random seeds of the five random holdout splits. */
const HOLDOUT_SEEDS = [7, 11, 23, 42, 99];
/** The two time cuts of the time holdouts. */
const HOLDOUT_CUTS = ['2025-01-01', '2025-06-01'];
/** Bootstrap resamples for the rank intervals, under one fixed seed. */
const BOOTSTRAPS = 200;
const BOOTSTRAP_SEED = 20261208;
/** A term is dropped when removing it costs no more than this on the holdout score. */
const ELIM_MARGIN = 0.002;
/** The airdrop pool is 5% of the expected launch value. */
const AIRDROP_POOL_SHARE = 0.05;
/** Breakeven farmers at or above these lines read FARM, then MARGINAL, else SKIP. */
const FARM_AT = 20_000;
const MARGINAL_AT = 2_000;

// ---------------------------------------------------------------- small numbers

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** The median of a non-empty list of numbers. */
function median(values: number[]): number {
  const a = [...values].sort((x, y) => x - y);
  const m = a.length >> 1;
  return a.length % 2 === 1 ? a[m]! : (a[m - 1]! + a[m]!) / 2;
}

/** A quantile by linear interpolation, p in [0, 1], of a non-empty list. */
function quantile(values: number[], p: number): number {
  const a = [...values].sort((x, y) => x - y);
  const pos = p * (a.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return a[lo]!;
  return a[lo]! * (hi - pos) + a[hi]! * (pos - lo);
}

const sigmoid = (z: number): number => 1 / (1 + Math.exp(-clamp(z, -30, 30)));

/**
 * CPython's random.Random, as the prototypes use it: MT19937 seeded by init_by_array,
 * getrandbits with rejection sampling, and Fisher-Yates through _randbelow. The holdout
 * splits are the prototypes' splits, seed for seed, so the runtime's holdout numbers are
 * the numbers the design brief verified, not a second draw from the same idea.
 */
const MT_N = 624;
const MT_M = 397;
const MT_MATRIX_A = 0x9908b0df;
const MT_UPPER_MASK = 0x80000000;
const MT_LOWER_MASK = 0x7fffffff;

/** One MT19937 stream: each call is the next unsigned 32-bit output. */
function mt19937(seed: number): () => number {
  const mt = new Array<number>(MT_N).fill(0);
  mt[0] = 19650218;
  for (let i = 1; i < MT_N; i++) {
    mt[i] = (Math.imul(1812433253, mt[i - 1]! ^ (mt[i - 1]! >>> 30)) + i) >>> 0;
  }
  const key = [seed >>> 0];
  let i = 1;
  let j = 0;
  for (let k = Math.max(MT_N, key.length); k > 0; k--) {
    const prev = mt[i - 1]!;
    mt[i] = ((mt[i]! ^ Math.imul(prev ^ (prev >>> 30), 1664525)) + key[j]! + j) >>> 0;
    i++;
    j++;
    if (i >= MT_N) {
      mt[0] = mt[MT_N - 1]!;
      i = 1;
    }
    if (j >= key.length) j = 0;
  }
  for (let k = MT_N - 1; k > 0; k--) {
    const prev = mt[i - 1]!;
    mt[i] = ((mt[i]! ^ Math.imul(prev ^ (prev >>> 30), 1566083941)) - i) >>> 0;
    i++;
    if (i >= MT_N) {
      mt[0] = mt[MT_N - 1]!;
      i = 1;
    }
  }
  mt[0] = 0x80000000;
  let mti = MT_N;
  return function nextUint32(): number {
    if (mti >= MT_N) {
      for (let k = 0; k < MT_N - MT_M; k++) {
        const y = (mt[k]! & MT_UPPER_MASK) | (mt[k + 1]! & MT_LOWER_MASK);
        mt[k] = mt[k + MT_M]! ^ (y >>> 1) ^ (y & 1 ? MT_MATRIX_A : 0);
      }
      for (let k = MT_N - MT_M; k < MT_N - 1; k++) {
        const y = (mt[k]! & MT_UPPER_MASK) | (mt[k + 1]! & MT_LOWER_MASK);
        mt[k] = mt[k + (MT_M - MT_N)]! ^ (y >>> 1) ^ (y & 1 ? MT_MATRIX_A : 0);
      }
      const y = (mt[MT_N - 1]! & MT_UPPER_MASK) | (mt[0]! & MT_LOWER_MASK);
      mt[MT_N - 1] = mt[MT_M - 1]! ^ (y >>> 1) ^ (y & 1 ? MT_MATRIX_A : 0);
      mti = 0;
    }
    let y = mt[mti++]!;
    y ^= y >>> 11;
    y ^= (y << 7) & 0x9d2c5680;
    y ^= (y << 15) & 0xefc60000;
    y ^= y >>> 18;
    return y >>> 0;
  };
}

/** getrandbits(k): the top k bits of the next 32-bit output (k is at most 32 here). */
function getrandbits(k: number, next: () => number): number {
  return next() >>> (32 - k);
}

/** _randbelow(n): a uniform integer in [0, n), by rejection sampling on k bits. */
function randbelow(n: number, next: () => number): number {
  const k = Math.floor(Math.log2(n)) + 1;
  let r = getrandbits(k, next);
  while (r >= n) r = getrandbits(k, next);
  return r;
}

/** The indices 0..n-1 shuffled the way CPython's random.shuffle does it, seed for seed. */
function shuffledIndices(n: number, seed: number): number[] {
  const next = mt19937(seed);
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = randbelow(i + 1, next);
    const t = idx[i]!;
    idx[i] = idx[j]!;
    idx[j] = t;
  }
  return idx;
}

/**
 * Solve A x = b by Gaussian elimination with partial pivoting. A is small (at most 6 by 6)
 * and well conditioned at the scales this model fits; a singular system throws.
 */
function solveLinear(aIn: number[][], bIn: number[]): number[] {
  const n = bIn.length;
  const a = aIn.map((row) => [...row]);
  const b = [...bIn];
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r]![col]!) > Math.abs(a[piv]![col]!)) piv = r;
    if (Math.abs(a[piv]![col]!) < 1e-12) throw new Error('solveLinear: singular system');
    if (piv !== col) {
      const t = a[col]!;
      a[col] = a[piv]!;
      a[piv] = t;
      const tb = b[col]!;
      b[col] = b[piv]!;
      b[piv] = tb;
    }
    for (let r = col + 1; r < n; r++) {
      const f = a[r]![col]! / a[col]![col]!;
      for (let c = col; c < n; c++) a[r]![c]! -= f * a[col]![c]!;
      b[r] = b[r]! - f * b[col]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r]!;
    for (let c = r + 1; c < n; c++) s -= a[r]![c]! * x[c]!;
    x[r] = s / a[r]![r]!;
  }
  return x;
}

/** Least squares by the normal equations: beta minimising sum w (y - X beta)^2. */
function leastSquares(rows: number[][], y: number[], weights?: number[]): number[] {
  const p = rows[0]!.length;
  const a: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const b = new Array<number>(p).fill(0);
  for (let k = 0; k < rows.length; k++) {
    const w = weights === undefined ? 1 : weights[k]!;
    const row = rows[k]!;
    for (let i = 0; i < p; i++) {
      b[i] = b[i]! + w * row[i]! * y[k]!;
      for (let j = 0; j < p; j++) a[i]![j]! += w * row[i]! * row[j]!;
    }
  }
  return solveLinear(a, b);
}

/** The rank-based AUC of scores against 0/1 labels, ties sharing the average rank. */
function auc(labels: number[], scores: number[]): number {
  const n = labels.length;
  const order = scores.map((_, i) => i).sort((a, b) => scores[a]! - scores[b]! || a - b);
  const ranks = new Array<number>(n).fill(0);
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && scores[order[j + 1]!] === scores[order[i]!]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[order[k]!] = avg;
    i = j + 1;
  }
  let pos = 0;
  let neg = 0;
  let rankSum = 0;
  for (let k = 0; k < n; k++) {
    if (labels[k] === 1) {
      pos++;
      rankSum += ranks[k]!;
    } else neg++;
  }
  if (pos === 0 || neg === 0) return 0.5;
  return (rankSum - (pos * (pos + 1)) / 2) / (pos * neg);
}

const brier = (labels: number[], scores: number[]): number => {
  let s = 0;
  for (let k = 0; k < labels.length; k++) s += (scores[k]! - labels[k]!) ** 2;
  return s / labels.length;
};

// ---------------------------------------------------------------- the snapshot's own facts

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** The categories the house's watchlist rule keeps out: wrapped, staked or bridged products. */
const EXCLUDED_CATEGORY = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
/** A whole word in a name that marks a wrapped or staked product. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
/** A name that begins with an exchange's name. */
const EXCHANGE_NAME = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Why a protocol is out of the ranking and the odds population, or null when it is in:
 * a category the watchlist rule keeps out first, then a wrapped word, an exchange name,
 * then a version marker. The order is the ledger's order, so the classes never overlap.
 */
export function exclusionReason(p: SnapshotProtocol): string | null {
  if (p.category !== null && EXCLUDED_CATEGORY.has(p.category)) return p.category;
  if (WRAPPED_WORD.test(p.name)) return 'wrapped word';
  if (EXCHANGE_NAME.test(p.name)) return 'exchange name';
  if (VERSIONED.test(p.name)) return 'versioned name';
  return null;
}

/** Whether a protocol is out of the ranking and the odds population for any of those reasons. */
export function isExcluded(p: SnapshotProtocol): boolean {
  return exclusionReason(p) !== null;
}

/**
 * Whether a protocol is one the board may rank: pre-token, and not a wrapped, staked or
 * bridged product of a token that already trades. This is the house watchlist's own
 * exclusion rule, without its $50M floor, so the board covers the whole pre-token universe
 * the snapshot can see instead of stopping at the floor.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && !isExcluded(p);
}

/** The 7-day TVL change as a fraction, clamped to [-0.5, 1]; missing counts as no change. */
export function growth01(p: SnapshotProtocol): number {
  return clamp(finite(p.change_7d, 0), -50, 100) / 100;
}

/** Age in years, capped at 3; unknown ages, and ages of zero days, take the live protocols' median age. */
export function ageYears(p: SnapshotProtocol, asOf: string, medianAgeYears: number): number {
  const days = ageDays(asOf, p.listed_at);
  if (days === null || days === 0) return medianAgeYears;
  return Math.min(days / 365, 3);
}

/** The live protocols the size curve is fitted on: a token, a market cap and TVL, all above zero. */
export function liveFitSet(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter(
    (p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0,
  );
}

/** The median age in years of the live fit set's protocols that carry a listing date. */
export function medianLiveAgeYears(snapshot: Snapshot): number {
  const ages = liveFitSet(snapshot)
    .map((p) => ageDays(snapshot.as_of, p.listed_at))
    .filter((d): d is number => d !== null)
    .map((d) => d / 365);
  return ages.length > 0 ? median(ages) : 2.74;
}

/** The odds population: every protocol the exclusion rule leaves in, token or not. */
export function oddsPopulation(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter((p) => !isExcluded(p));
}

/**
 * A category's live share inside `train`: the fraction of its protocols that record a token,
 * shrunk five counts toward the train's own global share, so a thin category never reads 0 or 1.
 * A category the train never saw takes the global share.
 */
export function catShareOf(train: SnapshotProtocol[]): { byCategory: Map<string, number>; global: number } {
  const counts = new Map<string, { live: number; total: number }>();
  let liveTotal = 0;
  for (const p of train) {
    const key = p.category ?? 'Uncategorised';
    const c = counts.get(key) ?? { live: 0, total: 0 };
    c.total++;
    if (!isPreToken(p)) {
      c.live++;
      liveTotal++;
    }
    counts.set(key, c);
  }
  const global = train.length > 0 ? liveTotal / train.length : 0.5;
  const byCategory = new Map<string, number>();
  for (const [key, c] of counts) byCategory.set(key, (c.live + 5 * global) / (c.total + 5));
  return { byCategory, global };
}

// ---------------------------------------------------------------- the two fits

/** The value fit's features for one protocol, by term set: logTVL always, then growth, age, cat. */
function valueFeatures(
  p: SnapshotProtocol,
  asOf: string,
  medianAgeYears: number,
  terms: { growth: boolean; age: boolean },
): number[] {
  const x = [Math.log10(Math.max(p.tvl_usd, 1))];
  if (terms.growth) x.push(growth01(p));
  if (terms.age) x.push(ageYears(p, asOf, medianAgeYears));
  return x;
}

/**
 * A category intercept from the train's residuals: the median log10 miss per category, kept
 * only for categories with at least five live protocols, shrunk three counts toward zero.
 */
function categoryIntercepts(
  train: SnapshotProtocol[],
  beta: number[],
  asOf: string,
  medianAgeYears: number,
  terms: { growth: boolean; age: boolean },
): Map<string, number> {
  const residuals = new Map<string, number[]>();
  for (const p of train) {
    const x = valueFeatures(p, asOf, medianAgeYears, terms);
    const pred = beta[0]! + x.reduce((s, v, i) => s + v * beta[i + 1]!, 0);
    const key = p.category ?? 'Uncategorised';
    const list = residuals.get(key) ?? [];
    list.push(Math.log10(p.mcap_usd!) - pred);
    residuals.set(key, list);
  }
  const out = new Map<string, number>();
  for (const [key, rs] of residuals) {
    if (rs.length >= 5) out.set(key, median(rs) * (rs.length / (rs.length + 3)));
  }
  return out;
}

/** Predict log10(market cap) for one protocol under a fitted value model. */
function predictValueLog(
  p: SnapshotProtocol,
  beta: number[],
  asOf: string,
  medianAgeYears: number,
  terms: { growth: boolean; age: boolean; cat: boolean },
  intercepts: Map<string, number>,
): number {
  const x = valueFeatures(p, asOf, medianAgeYears, terms);
  let v = beta[0]! + x.reduce((s, v, i) => s + v * beta[i + 1]!, 0);
  if (terms.cat) v += intercepts.get(p.category ?? 'Uncategorised') ?? 0;
  return v;
}

/**
 * The Huber-robust value fit: least squares, then reweighted least squares with the
 * 1.345-times-MAD cutoff, up to fifty rounds, until the coefficients stop moving.
 */
export function huberFitValue(
  train: SnapshotProtocol[],
  asOf: string,
  medianAgeYears: number,
  terms: { growth: boolean; age: boolean },
): number[] {
  const design = train.map((p) => [1, ...valueFeatures(p, asOf, medianAgeYears, terms)]);
  const y = train.map((p) => Math.log10(p.mcap_usd!));
  let beta = leastSquares(design, y);
  for (let round = 0; round < 50; round++) {
    const resid = design.map((row, i) => y[i]! - row.reduce((s, v, j) => s + v * beta[j]!, 0));
    const centre = median(resid);
    const scale = 1.4826 * median(resid.map((r) => Math.abs(r - centre))) + 1e-9;
    const k = 1.345 * scale;
    const weights = resid.map((r) => (Math.abs(r) <= k ? 1 : k / Math.max(Math.abs(r), 1e-12)));
    const next = leastSquares(design, y, weights);
    const move = Math.max(...next.map((v, i) => Math.abs(v - beta[i]!)));
    beta = next;
    if (move < 1e-10) break;
  }
  return beta;
}

/** The odds fit's features for one protocol, by term set, with its category live share. */
function oddsFeatures(
  p: SnapshotProtocol,
  asOf: string,
  medianAgeYears: number,
  shares: { byCategory: Map<string, number>; global: number },
  terms: { age: boolean; growth: boolean; catshare: boolean; chains: boolean },
): number[] {
  const x = [Math.log10(Math.max(p.tvl_usd, 1))];
  if (terms.age) x.push(ageYears(p, asOf, medianAgeYears));
  if (terms.growth) x.push(growth01(p));
  if (terms.catshare) x.push(shares.byCategory.get(p.category ?? 'Uncategorised') ?? 0.5);
  if (terms.chains) x.push(Math.min(p.chains.length, 5));
  return x;
}

/**
 * The logistic odds fit: Newton steps on the log-likelihood with a 1e-4 ridge on every
 * coefficient, up to a hundred rounds, until the step stops moving.
 */
export function logisticFitOdds(
  train: SnapshotProtocol[],
  asOf: string,
  medianAgeYears: number,
  terms: { age: boolean; growth: boolean; catshare: boolean; chains: boolean },
): number[] {
  const shares = catShareOf(train);
  const design = train.map((p) => [1, ...oddsFeatures(p, asOf, medianAgeYears, shares, terms)]);
  const y = train.map((p) => (isPreToken(p) ? 0 : 1));
  const ridge = 1e-4;
  let beta = new Array<number>(design[0]!.length).fill(0);
  for (let round = 0; round < 100; round++) {
    const probs = design.map((row) => sigmoid(row.reduce((s, v, i) => s + v * beta[i]!, 0)));
    const grad = new Array<number>(beta.length).fill(0);
    for (let i = 0; i < beta.length; i++) {
      let s = 0;
      for (let k = 0; k < design.length; k++) s += design[k]![i]! * (y[k]! - probs[k]!);
      grad[i] = s - ridge * beta[i]!;
    }
    const hess: number[][] = Array.from({ length: beta.length }, () => new Array<number>(beta.length).fill(0));
    for (let i = 0; i < beta.length; i++) {
      for (let j = 0; j < beta.length; j++) {
        let s = 0;
        for (let k = 0; k < design.length; k++) {
          const w = probs[k]! * (1 - probs[k]!) + 1e-9;
          s += w * design[k]![i]! * design[k]![j]!;
        }
        hess[i]![j] = s + (i === j ? ridge : 0);
      }
    }
    const step = solveLinear(hess, grad);
    beta = beta.map((v, i) => v + step[i]!);
    if (Math.max(...step.map(Math.abs)) < 1e-8) break;
  }
  return beta;
}

/** One protocol's token odds under a fitted logistic model. */
function predictOdds(
  p: SnapshotProtocol,
  beta: number[],
  asOf: string,
  medianAgeYears: number,
  shares: { byCategory: Map<string, number>; global: number },
  terms: { age: boolean; growth: boolean; catshare: boolean; chains: boolean },
): number {
  const x = [1, ...oddsFeatures(p, asOf, medianAgeYears, shares, terms)];
  return sigmoid(x.reduce((s, v, i) => s + v * beta[i]!, 0));
}

// ---------------------------------------------------------------- holdouts and selection

/** Split indices into train and test: a seeded shuffle, the first 30% held out. */
function randomSplit(n: number, seed: number): { train: number[]; test: number[] } {
  const order = shuffledIndices(n, seed);
  const cut = Math.floor(0.3 * n);
  return { train: order.slice(cut), test: order.slice(0, cut) };
}

/** Split by listing date: listed at or after the cut is the test, the rest (and the undated) train. */
function timeSplit(items: SnapshotProtocol[], cut: string): { train: number[]; test: number[] } {
  const train: number[] = [];
  const test: number[] = [];
  items.forEach((p, i) => {
    if (p.listed_at !== null && p.listed_at >= cut) test.push(i);
    else train.push(i);
  });
  return { train, test };
}

/** The log10 RMSE and median absolute log10 error of predictions against market caps. */
function valueErrors(preds: number[], actuals: number[]): { rmse: number; med: number } {
  const errs = preds.map((p, i) => Math.log10(actuals[i]!) - Math.log10(p));
  const rmse = Math.sqrt(errs.reduce((s, e) => s + e * e, 0) / errs.length);
  return { rmse, med: median(errs.map(Math.abs)) };
}

/**
 * The v2 baseline for the selection table: the old category-median comparables model,
 * scored the same way, so the fitted model has something to beat. It is a reference only;
 * the board never uses it.
 */
function v2BaselineValue(p: SnapshotProtocol, snapshot: Snapshot): number {
  const live = liveFitSet(snapshot);
  const winsorised = (ratio: number): number => Math.min(5, Math.max(0.005, ratio));
  const global = median(live.map((q) => winsorised(q.mcap_usd! / q.tvl_usd)));
  const peers = live.filter((q) => (q.category ?? 'Uncategorised') === (p.category ?? 'Uncategorised'));
  const base = peers.length >= 3 ? median(peers.map((q) => winsorised(q.mcap_usd! / q.tvl_usd))) : global;
  const multiple = Math.min(2, Math.max(0.02, base));
  const growthMult = 1 + (clamp(finite(p.change_7d, 0), -50, 100) / 100) * 0.35;
  const age = ageDays(snapshot.as_of, p.listed_at) ?? 365;
  const maturity = 0.7 + (Math.min(Math.max(age, 0), 1095) / 1095) * 0.5;
  return Math.max(1, Math.round(p.tvl_usd * multiple * growthMult * maturity));
}

/** One value candidate's holdout means: five random seeds and two time cuts. */
function evalValueCandidate(
  live: SnapshotProtocol[],
  snapshot: Snapshot,
  medianAgeYears: number,
  terms: { growth: boolean; age: boolean; cat: boolean },
): { randomRmse: number; randomMed: number; timeRmse: number; timeMed: number } {
  const random: { rmse: number; med: number }[] = [];
  for (const seed of HOLDOUT_SEEDS) {
    const { train, test } = randomSplit(live.length, seed);
    const tr = train.map((i) => live[i]!);
    const te = test.map((i) => live[i]!);
    const beta = huberFitValue(tr, snapshot.as_of, medianAgeYears, terms);
    const intercepts = terms.cat ? categoryIntercepts(tr, beta, snapshot.as_of, medianAgeYears, terms) : new Map<string, number>();
    const preds = te.map((p) => 10 ** predictValueLog(p, beta, snapshot.as_of, medianAgeYears, terms, intercepts));
    random.push(valueErrors(preds, te.map((p) => p.mcap_usd!)));
  }
  const time: { rmse: number; med: number }[] = [];
  for (const cut of HOLDOUT_CUTS) {
    const { train, test } = timeSplit(live, cut);
    const tr = train.map((i) => live[i]!);
    const te = test.map((i) => live[i]!);
    const beta = huberFitValue(tr, snapshot.as_of, medianAgeYears, terms);
    const intercepts = terms.cat ? categoryIntercepts(tr, beta, snapshot.as_of, medianAgeYears, terms) : new Map<string, number>();
    const preds = te.map((p) => 10 ** predictValueLog(p, beta, snapshot.as_of, medianAgeYears, terms, intercepts));
    time.push(valueErrors(preds, te.map((p) => p.mcap_usd!)));
  }
  const mean = (xs: number[]): number => xs.reduce((s, v) => s + v, 0) / xs.length;
  return {
    randomRmse: mean(random.map((r) => r.rmse)),
    randomMed: mean(random.map((r) => r.med)),
    timeRmse: mean(time.map((r) => r.rmse)),
    timeMed: mean(time.map((r) => r.med)),
  };
}

/** The v2 baseline's holdout means, on the same splits as the candidates. */
function evalV2Baseline(
  live: SnapshotProtocol[],
  snapshot: Snapshot,
): { randomRmse: number; randomMed: number; timeRmse: number; timeMed: number } {
  const random: { rmse: number; med: number }[] = [];
  for (const seed of HOLDOUT_SEEDS) {
    const { test } = randomSplit(live.length, seed);
    const te = test.map((i) => live[i]!);
    random.push(valueErrors(te.map((p) => v2BaselineValue(p, snapshot)), te.map((p) => p.mcap_usd!)));
  }
  const time: { rmse: number; med: number }[] = [];
  for (const cut of HOLDOUT_CUTS) {
    const { test } = timeSplit(live, cut);
    const te = test.map((i) => live[i]!);
    time.push(valueErrors(te.map((p) => v2BaselineValue(p, snapshot)), te.map((p) => p.mcap_usd!)));
  }
  const mean = (xs: number[]): number => xs.reduce((s, v) => s + v, 0) / xs.length;
  return {
    randomRmse: mean(random.map((r) => r.rmse)),
    randomMed: mean(random.map((r) => r.med)),
    timeRmse: mean(time.map((r) => r.rmse)),
    timeMed: mean(time.map((r) => r.med)),
  };
}

/** One odds candidate's holdout means: five random seeds and two time cuts. */
function evalOddsCandidate(
  pop: SnapshotProtocol[],
  snapshot: Snapshot,
  medianAgeYears: number,
  terms: { age: boolean; growth: boolean; catshare: boolean; chains: boolean },
): { randomAuc: number; randomBrier: number; timeAuc: number; timeBrier: number } {
  const random: { auc: number; brier: number }[] = [];
  for (const seed of HOLDOUT_SEEDS) {
    const { train, test } = randomSplit(pop.length, seed);
    const tr = train.map((i) => pop[i]!);
    const te = test.map((i) => pop[i]!);
    const shares = catShareOf(tr);
    const beta = logisticFitOdds(tr, snapshot.as_of, medianAgeYears, terms);
    const scores = te.map((p) => predictOdds(p, beta, snapshot.as_of, medianAgeYears, shares, terms));
    const labels = te.map((p) => (isPreToken(p) ? 0 : 1));
    random.push({ auc: auc(labels, scores), brier: brier(labels, scores) });
  }
  const time: { auc: number; brier: number }[] = [];
  for (const cut of HOLDOUT_CUTS) {
    const { train, test } = timeSplit(pop, cut);
    const tr = train.map((i) => pop[i]!);
    const te = test.map((i) => pop[i]!);
    const shares = catShareOf(tr);
    const beta = logisticFitOdds(tr, snapshot.as_of, medianAgeYears, terms);
    const scores = te.map((p) => predictOdds(p, beta, snapshot.as_of, medianAgeYears, shares, terms));
    const labels = te.map((p) => (isPreToken(p) ? 0 : 1));
    time.push({ auc: auc(labels, scores), brier: brier(labels, scores) });
  }
  const mean = (xs: number[]): number => xs.reduce((s, v) => s + v, 0) / xs.length;
  return {
    randomAuc: mean(random.map((r) => r.auc)),
    randomBrier: mean(random.map((r) => r.brier)),
    timeAuc: mean(time.map((r) => r.auc)),
    timeBrier: mean(time.map((r) => r.brier)),
  };
}

const valueTermLabel = (t: { growth: boolean; age: boolean; cat: boolean }): string => {
  const parts = ['logTVL'];
  if (t.growth) parts.push('growth');
  if (t.age) parts.push('age');
  if (t.cat) parts.push('cat');
  return parts.join(' + ');
};

const oddsTermLabel = (t: { age: boolean; growth: boolean; catshare: boolean; chains: boolean }): string => {
  const parts = ['logTVL'];
  if (t.age) parts.push('age');
  if (t.growth) parts.push('growth');
  if (t.catshare) parts.push('catshare');
  if (t.chains) parts.push('chains');
  return parts.join(' + ');
};

/**
 * Greedy backward elimination over the evaluated candidates: from the full set, drop the
 * term whose removal scores best, whenever that removal costs no more than the margin on
 * the combined holdout score; stop when no term can go. The combined score is the mean of
 * the random and time means (RMSE for value, AUC for odds).
 */
function eliminateValue(
  evaluated: { terms: { growth: boolean; age: boolean; cat: boolean }; score: number }[],
): { selected: { growth: boolean; age: boolean; cat: boolean }; steps: EliminationStep[] } {
  const byKey = new Map(evaluated.map((e) => [JSON.stringify(e.terms), e.score]));
  const key = (t: { growth: boolean; age: boolean; cat: boolean }): string => JSON.stringify(t);
  let current: { growth: boolean; age: boolean; cat: boolean } = { growth: true, age: true, cat: true };
  const steps: EliminationStep[] = [];
  for (;;) {
    const currentScore = byKey.get(key(current))!;
    const names = (['growth', 'age', 'cat'] as const).filter((n) => current[n]);
    let best: { name: string; terms: { growth: boolean; age: boolean; cat: boolean }; score: number } | null = null;
    for (const name of names) {
      const next = { ...current, [name]: false };
      const s = byKey.get(key(next))!;
      if (best === null || s < best.score) best = { name, terms: next, score: s };
    }
    if (best === null || best.score > currentScore + ELIM_MARGIN) break;
    steps.push({ dropped: best.name, score_before: currentScore, score_after: best.score });
    current = best.terms;
  }
  return { selected: current, steps };
}

function eliminateOdds(
  evaluated: { terms: { age: boolean; growth: boolean; catshare: boolean; chains: boolean }; score: number }[],
): { selected: { age: boolean; growth: boolean; catshare: boolean; chains: boolean }; steps: EliminationStep[] } {
  const byKey = new Map(evaluated.map((e) => [JSON.stringify(e.terms), e.score]));
  const key = (t: { age: boolean; growth: boolean; catshare: boolean; chains: boolean }): string => JSON.stringify(t);
  let current: { age: boolean; growth: boolean; catshare: boolean; chains: boolean } = {
    age: true,
    growth: true,
    catshare: true,
    chains: true,
  };
  const steps: EliminationStep[] = [];
  for (;;) {
    const currentScore = byKey.get(key(current))!;
    const names = (['age', 'growth', 'catshare', 'chains'] as const).filter((n) => current[n]);
    let best: { name: string; terms: { age: boolean; growth: boolean; catshare: boolean; chains: boolean }; score: number } | null = null;
    for (const name of names) {
      const next = { ...current, [name]: false };
      const s = byKey.get(key(next))!;
      if (best === null || s > best.score) best = { name, terms: next, score: s };
    }
    if (best === null || best.score < currentScore - ELIM_MARGIN) break;
    steps.push({ dropped: best.name, score_before: currentScore, score_after: best.score });
    current = best.terms;
  }
  return { selected: current, steps };
}

/** Run both selections and return the tables, the paths and the winners. */
function runSelection(
  snapshot: Snapshot,
  live: SnapshotProtocol[],
  pop: SnapshotProtocol[],
  medianAgeYears: number,
): { value: ValueSelection; odds: OddsSelection } {
  const valueSets: { growth: boolean; age: boolean; cat: boolean }[] = [];
  for (const growth of [true, false]) {
    for (const age of [true, false]) {
      for (const cat of [true, false]) valueSets.push({ growth, age, cat });
    }
  }
  // The table reads best-first: most terms, then the full set's own order.
  valueSets.sort(
    (a, b) =>
      Number(b.growth) + Number(b.age) + Number(b.cat) - (Number(a.growth) + Number(a.age) + Number(a.cat)) ||
      Number(b.growth) - Number(a.growth) ||
      Number(b.age) - Number(a.age) ||
      Number(b.cat) - Number(a.cat),
  );
  const valueEvaluated = valueSets.map((terms) => {
    const r = evalValueCandidate(live, snapshot, medianAgeYears, terms);
    return { terms, ...r, score: (r.randomRmse + r.timeRmse) / 2 };
  });
  const v2 = evalV2Baseline(live, snapshot);
  const { selected: valueSelected, steps: valueSteps } = eliminateValue(valueEvaluated);
  const valueRows: ValueHoldoutRow[] = valueEvaluated.map((e) => ({
    terms: valueTermLabel(e.terms),
    random_rmse: e.randomRmse,
    random_med: e.randomMed,
    time_rmse: e.timeRmse,
    time_med: e.timeMed,
    selected: JSON.stringify(e.terms) === JSON.stringify(valueSelected),
    baseline: false,
  }));
  valueRows.push({
    terms: 'v2 baseline (category median comps)',
    random_rmse: v2.randomRmse,
    random_med: v2.randomMed,
    time_rmse: v2.timeRmse,
    time_med: v2.timeMed,
    selected: false,
    baseline: true,
  });
  const oddsSets: { age: boolean; growth: boolean; catshare: boolean; chains: boolean }[] = [];
  for (const age of [true, false]) {
    for (const growth of [true, false]) {
      for (const catshare of [true, false]) {
        for (const chains of [true, false]) oddsSets.push({ age, growth, catshare, chains });
      }
    }
  }
  oddsSets.sort(
    (a, b) =>
      Number(b.age) + Number(b.growth) + Number(b.catshare) + Number(b.chains) -
        (Number(a.age) + Number(a.growth) + Number(a.catshare) + Number(a.chains)) ||
      Number(b.age) - Number(a.age) ||
      Number(b.growth) - Number(a.growth) ||
      Number(b.catshare) - Number(a.catshare) ||
      Number(b.chains) - Number(a.chains),
  );
  const oddsEvaluated = oddsSets.map((terms) => {
    const r = evalOddsCandidate(pop, snapshot, medianAgeYears, terms);
    return { terms, ...r, score: (r.randomAuc + r.timeAuc) / 2 };
  });
  const { selected: oddsSelected, steps: oddsSteps } = eliminateOdds(oddsEvaluated);
  const oddsRows: OddsHoldoutRow[] = oddsEvaluated.map((e) => ({
    terms: oddsTermLabel(e.terms),
    random_auc: e.randomAuc,
    random_brier: e.randomBrier,
    time_auc: e.timeAuc,
    time_brier: e.timeBrier,
    selected: JSON.stringify(e.terms) === JSON.stringify(oddsSelected),
  }));
  return {
    value: { rows: valueRows, elimination: valueSteps, selected: valueTermLabel(valueSelected) },
    odds: { rows: oddsRows, elimination: oddsSteps, selected: oddsTermLabel(oddsSelected) },
  };
}

// ---------------------------------------------------------------- the ledger

/** Where every protocol in the snapshot goes, counted at run time. */
export function buildLedger(snapshot: Snapshot): Ledger {
  const ranked = snapshot.protocols.filter(isRankable);
  const live = snapshot.protocols.filter((p) => !isPreToken(p));
  const excluded = snapshot.protocols.filter((p) => isPreToken(p) && isExcluded(p));
  const byClass = new Map<string, number>();
  for (const p of excluded) {
    const reason = exclusionReason(p)!;
    byClass.set(reason, (byClass.get(reason) ?? 0) + 1);
  }
  const order = ['Bridge', 'CEX', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'versioned name', 'wrapped word', 'exchange name'];
  const excluded_by_class: LedgerClass[] = order
    .filter((label) => byClass.has(label))
    .map((label) => ({ label, count: byClass.get(label)! }));
  return {
    total: snapshot.protocols.length,
    ranked: ranked.length,
    live_token: live.length,
    live_token_with_mcap: live.filter((p) => p.mcap_usd !== null).length,
    live_token_without_mcap: live.filter((p) => p.mcap_usd === null).length,
    excluded: excluded.length,
    excluded_by_class,
  };
}

// ---------------------------------------------------------------- farm economics

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 1_000_000_000) return 250;
  if (p.tvl_usd >= 100_000_000) return 150;
  if (p.tvl_usd >= 10_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** A category's two actions, in the words a farmer can follow. */
function actionsFor(p: SnapshotProtocol, capital: number, chain: string): [string, string] {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral'))
    return [
      `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`,
      `Borrow $25 of USDC against the deposit so the position shows both sides of the market.`,
    ];
  if (c.includes('dex') || c.includes('leveraged farm') || c.includes('farm'))
    return [
      `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`,
      `Swap $10 through the pool once a week so the wallet shows trading as well as liquidity.`,
    ];
  if (c.includes('yield') || c.includes('allocator') || c.includes('curator') || c.includes('vault'))
    return [
      `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`,
      `Deposit a further $25 into a second vault on the same protocol to show breadth.`,
    ];
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis'))
    return [
      `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`,
      `Close and reopen the hedge once a week so the position stays active.`,
    ];
  if (c.includes('prediction'))
    return [
      `Fund $${capital} and place one market position on ${name}.`,
      `Settle one market and open another each week to keep the wallet active.`,
    ];
  if (c.includes('stable'))
    return [
      `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`,
      `Hold the stable asset for a full week, then move half of it back through the protocol.`,
    ];
  if (c.includes('rwa'))
    return [
      `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`,
      `Reinvest the first yield payout back into the same asset.`,
    ];
  if (c.includes('insurance'))
    return [
      `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`,
      `Renew the cover once before it lapses so the wallet shows a repeat purchase.`,
    ];
  if (c.includes('staking') || c.includes('restak'))
    return [
      `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`,
      `Restake the first reward payout instead of withdrawing it.`,
    ];
  if (c.includes('bridge'))
    return [
      `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`,
      `Bridge a further $25 back the other way to show two-way use.`,
    ];
  if (c.includes('payment') || c.includes('card'))
    return [
      `Top up $${capital} through ${name} and spend $10 with its card or checkout.`,
      `Make one more small spend each week from the same balance.`,
    ];
  if (c.includes('govern'))
    return [
      `Deposit $${capital} into ${name} on ${chain} and vote on one proposal.`,
      `Vote on a second proposal the following week.`,
    ];
  if (c.includes('index'))
    return [
      `Buy $${capital} of the ${name} index on ${chain} and hold it.`,
      `Rebalance the holding once after a month.`,
    ];
  if (c.includes('chain'))
    return [
      `Bridge $${capital} of USDC to the ${name} chain and use one of its main apps.`,
      `Make one transaction on the chain each week.`,
    ];
  return [
    `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`,
    `Use one more of the protocol's features, such as a swap or a vote, in the same week.`,
  ];
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time. The plan is
 * derived from the protocol's own record (category, chains, TVL, age), never from a
 * hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const [first, second] = actionsFor(p, capital, chain);
  const gas = capital >= 150 ? 8 : 4;
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    { text: first, cost: `$${capital} of capital and about $${gas} of gas`, time: '15 minutes to set up' },
    { text: second, cost: 'about $5 of gas', time: '10 minutes' },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes, and write the wallet, the dates and every transaction in a farm log.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
  ];
}

/**
 * One row's farm economics, from its expected value and its own record: the total cost of
 * the plan above (first gas, setup gas, second gas, weekly gas, and 5% a year on the
 * capital for the hold), the pro-rata gain from a 5% airdrop pool, the net for one
 * farmer, and the breakeven farmer count the verdict reads.
 */
export function farmEconomics(
  p: SnapshotProtocol,
  age: number | null,
  expected: number,
): { totalCost: number; hours: number; gain: number; net: number; breakeven: number; verdict: FarmVerdict; capital: number; hold: number } {
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = capital >= 150 ? 8 : 4;
  const weeks = Math.ceil(hold / 7);
  const totalCost = 3 + gas + 5 + 2 * weeks + (capital * 0.05 * hold) / 365;
  const hours = 5 / 60 + 25 / 60 + 10 / 60 + (10 / 60) * weeks + 10 / 60;
  const gain = AIRDROP_POOL_SHARE * expected * (capital / Math.max(p.tvl_usd, 1));
  const net = gain - totalCost;
  const breakeven = (AIRDROP_POOL_SHARE * expected) / totalCost;
  const verdict: FarmVerdict = breakeven >= FARM_AT ? 'FARM' : breakeven >= MARGINAL_AT ? 'MARGINAL' : 'SKIP';
  return { totalCost, hours, gain, net, breakeven, verdict, capital, hold };
}

// ---------------------------------------------------------------- the board

/** One scored row before ranking: the protocol with its fitted value, odds and expected. */
interface ScoredRow {
  p: SnapshotProtocol;
  age: number | null;
  ageYearsUsed: number;
  catShare: number;
  fitted: number;
  odds: number;
  expected: number;
}

/** Score every rankable protocol under the fitted models. */
function scoreRanked(snapshot: Snapshot, ctx: FitContext): ScoredRow[] {
  const intercepts = ctx.valueTerms.cat
    ? categoryIntercepts(ctx.live, ctx.valueBeta, snapshot.as_of, ctx.medianAgeYears, ctx.valueTerms)
    : new Map<string, number>();
  return snapshot.protocols
    .filter(isRankable)
    .map((p) => {
      const age = ageDays(snapshot.as_of, p.listed_at);
      const ageYearsUsed = ageYears(p, snapshot.as_of, ctx.medianAgeYears);
      const catShare = ctx.shares.byCategory.get(p.category ?? 'Uncategorised') ?? 0.5;
      const fitted = 10 ** predictValueLog(p, ctx.valueBeta, snapshot.as_of, ctx.medianAgeYears, ctx.valueTerms, intercepts);
      const odds = predictOdds(p, ctx.oddsBeta, snapshot.as_of, ctx.medianAgeYears, ctx.shares, ctx.oddsTerms);
      return { p, age, ageYearsUsed, catShare, fitted, odds, expected: fitted * odds };
    });
}

const byExpected = (a: ScoredRow, b: ScoredRow): number =>
  b.expected - a.expected || b.p.tvl_usd - a.p.tvl_usd || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0);

/**
 * The rank intervals: 200 bootstrap resamples of the live fit set and the odds population,
 * refitting both models each time and re-ranking the board, under one fixed seed. Each row
 * gets its rank's 10-90% interval and its expected value's 10-90% interval.
 */
function bootstrapIntervals(
  snapshot: Snapshot,
  ctx: FitContext,
  ranked: ScoredRow[],
): Map<string, { rankLo: number; rankHi: number; expectedLo: number; expectedHi: number }> {
  const next = mt19937(BOOTSTRAP_SEED);
  const rand = (): number => next() / 4294967296;
  const rankSamples = new Map<string, number[]>();
  const expectedSamples = new Map<string, number[]>();
  for (const r of ranked) {
    rankSamples.set(r.p.slug, []);
    expectedSamples.set(r.p.slug, []);
  }
  const tvlBySlug = new Map(ranked.map((r) => [r.p.slug, r.p.tvl_usd]));
  for (let b = 0; b < BOOTSTRAPS; b++) {
    const liveSample = Array.from({ length: ctx.live.length }, () => ctx.live[Math.floor(rand() * ctx.live.length)]!);
    const popSample = Array.from({ length: ctx.pop.length }, () => ctx.pop[Math.floor(rand() * ctx.pop.length)]!);
    const medAge = medianLiveAgeYears({ ...snapshot, protocols: liveSample });
    const beta = huberFitValue(liveSample, snapshot.as_of, medAge, ctx.valueTerms);
    const intercepts = ctx.valueTerms.cat
      ? categoryIntercepts(liveSample, beta, snapshot.as_of, medAge, ctx.valueTerms)
      : new Map<string, number>();
    const obeta = logisticFitOdds(popSample, snapshot.as_of, medAge, ctx.oddsTerms);
    const shares = catShareOf(popSample);
    const scored = ranked.map((r) => {
      const fitted = 10 ** predictValueLog(r.p, beta, snapshot.as_of, medAge, ctx.valueTerms, intercepts);
      const odds = predictOdds(r.p, obeta, snapshot.as_of, medAge, shares, ctx.oddsTerms);
      return { slug: r.p.slug, expected: fitted * odds };
    });
    scored.sort(
      (a, c) =>
        c.expected - a.expected ||
        tvlBySlug.get(c.slug)! - tvlBySlug.get(a.slug)! ||
        (a.slug < c.slug ? -1 : 1),
    );
    scored.forEach((s, i) => {
      rankSamples.get(s.slug)!.push(i + 1);
      expectedSamples.get(s.slug)!.push(s.expected);
    });
  }
  const out = new Map<string, { rankLo: number; rankHi: number; expectedLo: number; expectedHi: number }>();
  for (const r of ranked) {
    const ranks = rankSamples.get(r.p.slug)!;
    const exps = expectedSamples.get(r.p.slug)!;
    out.set(r.p.slug, {
      rankLo: Math.round(quantile(ranks, 0.1)),
      rankHi: Math.round(quantile(ranks, 0.9)),
      expectedLo: Math.max(1, Math.round(quantile(exps, 0.1))),
      expectedHi: Math.max(1, Math.round(quantile(exps, 0.9))),
    });
  }
  return out;
}

/**
 * The TVL drift: the rank a row's expected value would take if its own TVL moved 20% either
 * way, recomputed under the fitted models with no refitting, against the base board.
 */
function tvlDriftRanks(
  snapshot: Snapshot,
  ctx: FitContext,
  ranked: ScoredRow[],
): Map<string, { up: number; down: number }> {
  const base = ranked.map((r) => r.expected).sort((a, b) => b - a);
  const out = new Map<string, { up: number; down: number }>();
  const intercepts = ctx.valueTerms.cat
    ? categoryIntercepts(ctx.live, ctx.valueBeta, snapshot.as_of, ctx.medianAgeYears, ctx.valueTerms)
    : new Map<string, number>();
  for (const r of ranked) {
    const shifted = (factor: number): number => {
      const q: SnapshotProtocol = { ...r.p, tvl_usd: r.p.tvl_usd * factor };
      const fitted = 10 ** predictValueLog(q, ctx.valueBeta, snapshot.as_of, ctx.medianAgeYears, ctx.valueTerms, intercepts);
      const odds = predictOdds(q, ctx.oddsBeta, snapshot.as_of, ctx.medianAgeYears, ctx.shares, ctx.oddsTerms);
      return fitted * odds;
    };
    const rankOf = (v: number): number => 1 + base.filter((e) => e > v).length;
    out.set(r.p.slug, { up: rankOf(shifted(1.2)), down: rankOf(shifted(0.8)) });
  }
  return out;
}

/** Everything the board needs, fitted once: the selection, both fits and the shares. */
export interface FitContext {
  live: SnapshotProtocol[];
  pop: SnapshotProtocol[];
  medianAgeYears: number;
  valueSelection: ValueSelection;
  oddsSelection: OddsSelection;
  valueTerms: { growth: boolean; age: boolean; cat: boolean };
  oddsTerms: { age: boolean; growth: boolean; catshare: boolean; chains: boolean };
  valueBeta: number[];
  oddsBeta: number[];
  shares: { byCategory: Map<string, number>; global: number };
}

/** The value beta's coefficients by name: [intercept, logTVL, growth?, age?]. */
function valueCoefficients(
  beta: number[],
  terms: { growth: boolean; age: boolean },
): { intercept: number; log_tvl: number; growth: number | null; age: number | null } {
  let i = 2;
  const growth = terms.growth ? beta[i++]! : null;
  const age = terms.age ? beta[i++]! : null;
  return { intercept: beta[0]!, log_tvl: beta[1]!, growth, age };
}

/** The odds beta's coefficients by name: [intercept, logTVL, age?, growth?, catshare?, chains?]. */
function oddsCoefficients(
  beta: number[],
  terms: { age: boolean; growth: boolean; catshare: boolean; chains: boolean },
): {
  intercept: number;
  log_tvl: number;
  age: number | null;
  growth: number | null;
  cat_share: number | null;
  chains: number | null;
} {
  let i = 2;
  const age = terms.age ? beta[i++]! : null;
  const growth = terms.growth ? beta[i++]! : null;
  const catShare = terms.catshare ? beta[i++]! : null;
  const chains = terms.chains ? beta[i++]! : null;
  return { intercept: beta[0]!, log_tvl: beta[1]!, age, growth, cat_share: catShare, chains };
}

/** Parse a value selection label back into its term flags. */
function parseValueTerms(label: string): { growth: boolean; age: boolean; cat: boolean } {
  return { growth: label.includes('growth'), age: label.includes('age'), cat: label.includes('cat') };
}

/** Parse an odds selection label back into its term flags. */
function parseOddsTerms(label: string): { age: boolean; growth: boolean; catshare: boolean; chains: boolean } {
  return {
    age: label.includes('age'),
    growth: label.includes('growth'),
    catshare: label.includes('catshare'),
    chains: label.includes('chains'),
  };
}

/** Fit once: run both selections on the snapshot, then fit both models on all the data. */
export function fitContext(snapshot: Snapshot): FitContext {
  const live = liveFitSet(snapshot);
  const pop = oddsPopulation(snapshot);
  const medianAgeYears = medianLiveAgeYears(snapshot);
  const { value, odds } = runSelection(snapshot, live, pop, medianAgeYears);
  const valueTerms = parseValueTerms(value.selected);
  const oddsTerms = parseOddsTerms(odds.selected);
  const valueBeta = huberFitValue(live, snapshot.as_of, medianAgeYears, valueTerms);
  const oddsBeta = logisticFitOdds(pop, snapshot.as_of, medianAgeYears, oddsTerms);
  const shares = catShareOf(pop);
  return { live, pop, medianAgeYears, valueSelection: value, oddsSelection: odds, valueTerms, oddsTerms, valueBeta, oddsBeta, shares };
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, ctx?: FitContext): BoardRow[] {
  const c = ctx ?? fitContext(snapshot);
  const scored = scoreRanked(snapshot, c);
  scored.sort(byExpected);
  const intervals = bootstrapIntervals(snapshot, c, scored);
  const drift = tvlDriftRanks(snapshot, c, scored);
  return scored.map((s, i) => {
    const interval = intervals.get(s.p.slug)!;
    const driftRanks = drift.get(s.p.slug)!;
    const econ = farmEconomics(s.p, s.age, s.expected);
    const implied = Math.max(1, Math.round(s.expected));
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token',
      age_days: s.age,
      fitted_value_usd: Math.max(1, Math.round(s.fitted)),
      token_odds: round4(s.odds),
      implied_value_usd: implied,
      model: {
        fitted_value_usd: Math.max(1, Math.round(s.fitted)),
        token_odds: round4(s.odds),
        expected_usd: implied,
        growth_pct: clamp(finite(s.p.change_7d, 0), -50, 100),
        age_years: s.ageYearsUsed,
        age_days: s.age,
        cat_share: s.catShare,
        rank_lo: interval.rankLo,
        rank_hi: interval.rankHi,
        expected_lo: interval.expectedLo,
        expected_hi: interval.expectedHi,
        tvl_rank_up: driftRanks.up,
        tvl_rank_down: driftRanks.down,
        farm_verdict: econ.verdict,
        breakeven_farmers: Math.round(econ.breakeven),
        farm_net_usd: Math.round(econ.net * 100) / 100,
        farm_cost_usd: Math.round(econ.totalCost * 100) / 100,
      },
      farm_steps: farmSteps(s.p, s.age).map(stepText),
    };
  });
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    fitted_value_usd: row.fitted_value_usd,
    token_odds: row.token_odds,
    implied_value_usd: row.implied_value_usd,
    age_years: row.model.age_years,
    odds_catshare: row.model.cat_share,
    rank_lo: row.model.rank_lo,
    rank_hi: row.model.rank_hi,
    expected_lo: row.model.expected_lo,
    expected_hi: row.model.expected_hi,
    tvl_rank_up: row.model.tvl_rank_up,
    tvl_rank_down: row.model.tvl_rank_down,
    farm_verdict: row.model.farm_verdict,
    breakeven_farmers: row.model.breakeven_farmers,
    farm_net_usd: row.model.farm_net_usd,
    farm_cost_usd: row.model.farm_cost_usd,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const ctx = fitContext(snapshot);
  const ledger = buildLedger(snapshot);
  const board = buildBoard(snapshot, ctx);
  const liveRowsOut = liveRows(snapshot);
  const farmCounts = { farm: 0, marginal: 0, skip: 0 };
  for (const row of board) {
    if (row.model.farm_verdict === 'FARM') farmCounts.farm++;
    else if (row.model.farm_verdict === 'MARGINAL') farmCounts.marginal++;
    else farmCounts.skip++;
  }
  const vc = valueCoefficients(ctx.valueBeta, ctx.valueTerms);
  const oc = oddsCoefficients(ctx.oddsBeta, ctx.oddsTerms);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    watchlist_slugs: snapshot.watchlist,
    board_size: board.length,
    live_size: liveRowsOut.length,
    ledger,
    value_fit: {
      intercept: round4(vc.intercept),
      log_tvl: round4(vc.log_tvl),
      growth: vc.growth === null ? null : round4(vc.growth),
      age: vc.age === null ? null : round4(vc.age),
      n_live: ctx.live.length,
    },
    odds_fit: {
      intercept: round4(oc.intercept),
      log_tvl: round4(oc.log_tvl),
      age: oc.age === null ? null : round4(oc.age),
      growth: oc.growth === null ? null : round4(oc.growth),
      cat_share: oc.cat_share === null ? null : round4(oc.cat_share),
      chains: oc.chains === null ? null : round4(oc.chains),
      n_pop: ctx.pop.length,
      positives: ctx.pop.filter((p) => !isPreToken(p)).length,
      global_share: round4(ctx.shares.global),
      median_age_years: round4(ctx.medianAgeYears),
    },
    value_beta: ctx.valueBeta,
    odds_beta: ctx.oddsBeta,
    value_terms: ctx.valueTerms,
    odds_terms: ctx.oddsTerms,
    value_holdout: ctx.valueSelection,
    odds_holdout: ctx.oddsSelection,
    farm: {
      pool_share: AIRDROP_POOL_SHARE,
      farm_at: FARM_AT,
      marginal_at: MARGINAL_AT,
      farm: farmCounts.farm,
      marginal: farmCounts.marginal,
      skip: farmCounts.skip,
    },
    rows: board.map(radarRow),
    live: liveRowsOut,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
