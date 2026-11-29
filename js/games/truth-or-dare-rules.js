// truth-or-dare-rules.js: the pure logic of Truth or Dare (no Firebase, no screen),
// so it can be tested with `npm test`.

export const POINTS = { truth: 10, dare: 20 };

const shuffle = (list, rand = Math.random) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** A new random turn order for one lap, as { 0: uid, 1: uid, ... }. */
export function buildOrder(uids, rand = Math.random) {
  return Object.fromEntries(shuffle(uids, rand).map((uid, i) => [i, uid]));
}

/** 'truth' or 'dare' from a player's move. 'random' (or a missing move) picks one. */
export function resolveKind(move, rand = Math.random) {
  if (move === 'truth' || move === 'dare') return move;
  return rand() < 0.5 ? 'truth' : 'dare';
}

/**
 * A card position from a deck of `size` cards, avoiding the ones in `used`
 * until the whole deck has been played.
 */
export function pickCard(size, used = [], rand = Math.random) {
  const seen = new Set(used.filter((i) => Number.isInteger(i) && i >= 0 && i < size));
  const free = [];
  for (let i = 0; i < size; i += 1) if (!seen.has(i)) free.push(i);
  const pool = free.length ? free : Array.from({ length: size }, (_, i) => i);
  return pool[Math.floor(rand() * pool.length)];
}

/**
 * Who goes next. Players in `order` who have left (not in `present`) are skipped.
 * When a lap ends, a new lap starts with everyone present now (so friends who
 * joined late get a turn). Returns null when all laps are played.
 *   state:   { order: {0: uid, ...}, step, round, total }
 *   present: uids that are still in the room
 */
export function nextTurn({ order = {}, step = -1, round = 0, total = 1 }, present, rand = Math.random) {
  const lap = Object.keys(order).sort((a, b) => a - b).map((k) => order[k]);
  for (let i = step + 1; i < lap.length; i += 1) {
    if (present.includes(lap[i])) return { order, step: i, round, turn: lap[i] };
  }
  if (round + 1 >= total || !present.length) return null;
  const fresh = buildOrder(present, rand);
  return { order: fresh, step: 0, round: round + 1, turn: fresh[0] };
}

/** New scores and counts after a turn ends. result is 'done' or 'pass'. */
export function scoreTurn({ scores = {}, counts = {} }, uid, kind, result) {
  const nextScores = { ...scores };
  const mine = { truth: 0, dare: 0, pass: 0, ...(counts[uid] || {}) };
  if (result === 'done') {
    nextScores[uid] = (nextScores[uid] || 0) + (POINTS[kind] || 0);
    mine[kind] += 1;
  } else {
    nextScores[uid] = nextScores[uid] || 0;
    mine.pass += 1;
  }
  return { scores: nextScores, counts: { ...counts, [uid]: mine } };
}

/** End-of-game awards: top score, most dares done, most passes. */
export function awards(uids, { scores = {}, counts = {} }) {
  const best = (value) => {
    let top = null;
    uids.forEach((uid) => {
      const v = value(uid);
      if (v > 0 && (top === null || v > value(top))) top = uid;
    });
    return top;
  };
  return {
    winner: best((uid) => scores[uid] || 0),
    daredevil: best((uid) => counts[uid]?.dare || 0),
    chicken: best((uid) => counts[uid]?.pass || 0),
  };
}
