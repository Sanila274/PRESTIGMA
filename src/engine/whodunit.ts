/**
 * Whodunit — procedurally generated logic mysteries.
 *
 * The world: a venue (rooms + doors), a timeline of half-hour slots, and
 * suspects who move at most one room per slot. One suspect commits the crime
 * in the crime room at one slot inside a known window.
 *
 * Evidence clues are always true. Suspects' statements may be lies. A solver
 * reasons only from evidence (+ the movement rule) and the generator keeps
 * adding / removing clues until exactly one suspect — at exactly one time —
 * could have done it. On Hard, the clue set is minimal: every clue matters.
 */
import { Rng } from './rng';

/* ---------- Static content ---------- */

export interface Room {
  name: string;
  x: number;
  y: number;
}

export interface Venue {
  name: string;
  intro: string;
  rooms: Room[];
  edges: [number, number][];
  staff: string; // reliable witness
  objects: { name: string; room: string }[];
}

const GRID9 = (names: string[]) => names.map((name, i) => ({ name, x: i % 3, y: Math.floor(i / 3) }));
const GRID9_EDGES: [number, number][] = [
  [0, 1],
  [1, 2],
  [0, 3],
  [1, 4],
  [2, 5],
  [3, 4],
  [4, 5],
  [4, 7],
  [5, 8],
  [6, 7],
  [7, 8],
];

export const VENUES: Venue[] = [
  {
    name: 'Blackwood Manor',
    intro: 'A rain-soaked country house during Lady Blackwood’s birthday dinner.',
    rooms: GRID9(['Library', 'Study', 'Gallery', 'Conservatory', 'Great Hall', 'Dining Room', 'Wine Cellar', 'Kitchen', 'Billiard Room']),
    edges: GRID9_EDGES,
    staff: 'the butler',
    objects: [
      { name: 'the Blackwood sapphire', room: 'Study' },
      { name: 'a first-edition manuscript', room: 'Library' },
      { name: 'the family’s Vermeer sketch', room: 'Gallery' },
      { name: 'the signed new will', room: 'Study' },
    ],
  },
  {
    name: 'The Grand Meridian Hotel',
    intro: 'A charity gala at a glamorous old hotel, the night of the auction.',
    rooms: GRID9(['Roof Terrace', 'Bar', 'Ballroom', 'Spa', 'Lobby', 'Restaurant', 'Laundry', 'Manager’s Office', 'Kitchen']),
    edges: GRID9_EDGES,
    staff: 'the concierge',
    objects: [
      { name: 'the auction’s diamond necklace', room: 'Ballroom' },
      { name: 'the night’s cash takings', room: 'Manager’s Office' },
      { name: 'a vintage Rolex lot', room: 'Ballroom' },
    ],
  },
  {
    name: 'Halden Museum',
    intro: 'A late-opening members’ evening at a city museum.',
    rooms: GRID9(['Archive', 'Egyptian Wing', 'Atrium', 'Workshop', 'Main Hall', 'Café', 'Loading Bay', 'Security Room', 'Gift Shop']),
    edges: GRID9_EDGES,
    staff: 'the night guard',
    objects: [
      { name: 'a gold scarab amulet', room: 'Egyptian Wing' },
      { name: 'the Halden map of 1612', room: 'Archive' },
      { name: 'the CCTV hard drive', room: 'Security Room' },
    ],
  },
  {
    name: 'Kestrel Research Lab',
    intro: 'The evening before a biotech start-up’s investor demo.',
    rooms: GRID9(['Server Room', 'Clean Room', 'Cold Store', 'Meeting Room', 'Open Office', 'Microscopy Lab', 'Reception', 'Kitchenette', 'CEO’s Office']),
    edges: GRID9_EDGES,
    staff: 'the lab technician',
    objects: [
      { name: 'the prototype samples', room: 'Cold Store' },
      { name: 'the demo laptop', room: 'CEO’s Office' },
      { name: 'the backup server drive', room: 'Server Room' },
    ],
  },
];

export type Trait = 'left' | 'smoker' | 'tall';
export const TRAIT_LABEL: Record<Trait, string> = { left: 'Left-handed', smoker: 'Smoker', tall: 'Over 1.85 m' };
const TRAIT_CLUE: Record<Trait, string> = {
  left: 'Tool marks on the lock show it was forced by a left-handed person.',
  smoker: 'Fresh cigarette ash was found right beside where the item had been.',
  tall: 'A camera mounted high on the wall was twisted away — only someone over 1.85 m could reach it without a ladder.',
};

const PEOPLE = [
  ['Agatha Venn', 'retired curator', 'Calm, precise, and very sure of herself.'],
  ['Rupert Hale', 'art dealer', 'Charming, in debt, and always on his phone.'],
  ['Mei Zhou', 'restorer', 'Quiet; knows every object here intimately.'],
  ['Tomasz Wójcik', 'security consultant', 'Knows where every camera points.'],
  ['Priya Natarajan', 'board member', 'Wants the evening to go perfectly.'],
  ['Felix Okoro', 'photographer', 'Wanders everywhere looking for the light.'],
  ['Elena Marsh', 'heiress', 'Recently cut out of the family will.'],
  ['Jonah Pike', 'chef', 'Short-tempered, rarely leaves his station — or so he says.'],
  ['Sofia Reyes', 'accountant', 'Has noticed the books do not add up.'],
  ['Callum Byrne', 'groundskeeper', 'Has keys to almost every door.'],
  ['Hana Sato', 'pianist', 'Booked for the evening; bored between sets.'],
  ['Marcus Bell', 'investor', 'Stands to lose a fortune if tonight goes badly.'],
  ['Amara Diallo', 'journalist', 'Chasing a story nobody wants told.'],
  ['Viktor Lund', 'collector', 'Has bid on the item twice and lost.'],
];

const SECRETS = [
  'was secretly meeting a rival buyer',
  'had slipped away to smoke where it is forbidden',
  'was helping themselves to a very old bottle of wine',
  'was making a private phone call they did not want overheard',
  'was searching for a love letter they had written',
  'had fallen asleep and was too embarrassed to admit it',
];

export type Difficulty = 'easy' | 'medium' | 'hard';
interface Params {
  suspects: number;
  slots: number;
  window: number;
  traitShare: number;
  minimise: boolean;
  extraClues: number;
  redHerring: boolean;
  movementElims: number;
}
const PARAMS: Record<Difficulty, Params> = {
  easy: { suspects: 4, slots: 5, window: 1, traitShare: 2, minimise: false, extraClues: 3, redHerring: false, movementElims: 0 },
  medium: { suspects: 5, slots: 6, window: 2, traitShare: 2, minimise: true, extraClues: 1, redHerring: true, movementElims: 1 },
  hard: { suspects: 6, slots: 7, window: 3, traitShare: 3, minimise: true, extraClues: 0, redHerring: true, movementElims: 2 },
};

/* ---------- Clues ---------- */

export type Clue =
  | { kind: 'seen'; who: number[]; room: number; slots: number[]; source: 'cctv' | 'staff' | 'keycard' | 'photo' | 'wifi' | 'together' }
  | { kind: 'empty'; room: number; slot: number };

export interface Suspect {
  name: string;
  role: string;
  blurb: string;
  traits: Trait[];
  claims: (number | null)[]; // room index per slot, null = "can't recall"
}

export interface WhodunitCase {
  id: string;
  difficulty: Difficulty;
  venue: Venue;
  times: string[];
  window: number[];
  crimeRoom: number;
  object: string;
  suspects: Suspect[];
  clues: Clue[];
  trait: Trait;
  culprit: number;
  crimeSlot: number;
  liars: number[];
  redHerring: { who: number; slot: number; secret: string } | null;
  truth: number[][]; // [suspect][slot] = room
}

/* ---------- Geometry ---------- */

export function adjacency(v: Venue): number[][] {
  const adj = v.rooms.map(() => [] as number[]);
  for (const [a, b] of v.edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  return adj;
}

export function distances(v: Venue): number[][] {
  const adj = adjacency(v);
  return v.rooms.map((_, s) => {
    const d = v.rooms.map(() => Infinity);
    d[s] = 0;
    const q = [s];
    while (q.length) {
      const u = q.shift()!;
      for (const w of adj[u]) {
        if (d[w] === Infinity) {
          d[w] = d[u] + 1;
          q.push(w);
        }
      }
    }
    return d;
  });
}

/* ---------- Solver (evidence + movement rule only) ---------- */

export interface Solution {
  possible: Set<number>[][]; // [suspect][slot]
  candidates: number[]; // suspects who could be the culprit
  slotsFor: number[][]; // per suspect, window slots where they could be in the crime room
}

export function solve(c: Pick<WhodunitCase, 'venue' | 'times' | 'window' | 'crimeRoom' | 'suspects' | 'clues' | 'trait'>, useTrait = true): Solution {
  const R = c.venue.rooms.length;
  const T = c.times.length;
  const adj = adjacency(c.venue);
  const possible = c.suspects.map(() => Array.from({ length: T }, () => new Set(Array.from({ length: R }, (_, i) => i))));
  for (const cl of c.clues) {
    if (cl.kind === 'seen') for (const w of cl.who) for (const t of cl.slots) possible[w][t] = new Set([cl.room]);
    else for (const p of possible) p[cl.slot].delete(cl.room);
  }
  // Propagate the one-room-per-slot movement rule forwards and backwards.
  let changed = true;
  const reach = (from: Set<number>) => {
    const out = new Set<number>();
    for (const r of from) {
      out.add(r);
      for (const n of adj[r]) out.add(n);
    }
    return out;
  };
  while (changed) {
    changed = false;
    for (const p of possible) {
      for (let t = 0; t < T; t++) {
        const before = p[t].size;
        if (t > 0) p[t] = new Set([...p[t]].filter((r) => reach(p[t - 1]).has(r)));
        if (t < T - 1) p[t] = new Set([...p[t]].filter((r) => reach(p[t + 1]).has(r)));
        if (p[t].size !== before) changed = true;
      }
    }
  }
  const slotsFor = c.suspects.map((s, i) => (useTrait && !s.traits.includes(c.trait) ? [] : c.window.filter((t) => possible[i][t].has(c.crimeRoom))));
  const candidates = slotsFor.map((s, i) => (s.length ? i : -1)).filter((i) => i >= 0);
  return { possible, candidates, slotsFor };
}

export function isUnique(c: Parameters<typeof solve>[0]): boolean {
  const s = solve(c);
  return s.candidates.length === 1 && s.slotsFor[s.candidates[0]].length === 1;
}

/* ---------- Generator ---------- */

function walk(rng: Rng, adj: number[][], T: number, fixed: { slot: number; room: number } | null, avoid?: { slot: number; room: number }[]): number[] {
  for (let attempt = 0; attempt < 200; attempt++) {
    const path = new Array<number>(T);
    const startSlot = fixed ? fixed.slot : 0;
    path[startSlot] = fixed ? fixed.room : rng.int(0, adj.length - 1);
    const step = (r: number) => (rng.next() < 0.35 ? r : rng.pick(adj[r]));
    for (let t = startSlot + 1; t < T; t++) path[t] = step(path[t - 1]);
    for (let t = startSlot - 1; t >= 0; t--) path[t] = step(path[t + 1]);
    if (!avoid || avoid.every((a) => path[a.slot] !== a.room)) return path;
  }
  throw new Error('walk failed');
}

const fmtTime = (i: number) => {
  const m = 19 * 60 + 30 * i;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

function tryGenerate(rng: Rng, d: Difficulty, id: string): WhodunitCase | null {
  const P = PARAMS[d];
  const venue = rng.pick(VENUES);
  const adj = adjacency(venue);
  const T = P.slots;
  const times = Array.from({ length: T }, (_, i) => fmtTime(i));
  const obj = rng.pick(venue.objects);
  const crimeRoom = venue.rooms.findIndex((r) => r.name === obj.room);
  const wStart = rng.int(1, T - P.window - 1);
  const window = Array.from({ length: P.window }, (_, i) => wStart + i);
  const crimeSlot = rng.pick(window);
  const people = rng.shuffle(PEOPLE).slice(0, P.suspects);
  const culprit = rng.int(0, P.suspects - 1);
  const trait = rng.pick(['left', 'smoker', 'tall'] as Trait[]);

  // Traits: culprit has the key trait; exactly traitShare suspects share it.
  const sharers = new Set([culprit, ...rng.shuffle(people.map((_, i) => i).filter((i) => i !== culprit)).slice(0, P.traitShare - 1)]);
  const suspectsTraits = people.map((_, i) => {
    const ts = (['left', 'smoker', 'tall'] as Trait[]).filter((t) => t !== trait && rng.next() < 0.35);
    if (sharers.has(i)) ts.push(trait);
    return ts.sort();
  });

  // True schedules. Innocents are never in the crime room during the window.
  const truth = people.map((_, i) =>
    i === culprit
      ? walk(rng, adj, T, { slot: crimeSlot, room: crimeRoom }, window.filter((t) => t !== crimeSlot).map((slot) => ({ slot, room: crimeRoom })))
      : walk(rng, adj, T, null, window.map((slot) => ({ slot, room: crimeRoom }))),
  );

  // Candidate clue pool (all true). No sightings in the crime room inside the window.
  const pool: Clue[] = [];
  const sources = ['cctv', 'staff', 'keycard', 'photo'] as const;
  for (let s = 0; s < people.length; s++) {
    for (let t = 0; t < T; t++) {
      const r = truth[s][t];
      if (r === crimeRoom && window.includes(t)) continue;
      pool.push({ kind: 'seen', who: [s], room: r, slots: [t], source: rng.pick(sources) });
      if (t + 1 < T && truth[s][t + 1] === r && !(r === crimeRoom && (window.includes(t) || window.includes(t + 1)))) pool.push({ kind: 'seen', who: [s], room: r, slots: [t, t + 1], source: 'wifi' });
    }
  }
  for (let a = 0; a < people.length; a++)
    for (let b = a + 1; b < people.length; b++)
      for (let t = 0; t < T; t++) if (truth[a][t] === truth[b][t] && !(truth[a][t] === crimeRoom && window.includes(t))) pool.push({ kind: 'seen', who: [a, b], room: truth[a][t], slots: [t], source: 'together' });
  for (let r = 0; r < venue.rooms.length; r++)
    for (let t = 0; t < T; t++) if (!truth.some((p) => p[t] === r) && r !== crimeRoom) pool.push({ kind: 'empty', room: r, slot: t });

  const suspects: Suspect[] = people.map(([name, role, blurb], i) => ({ name, role, blurb, traits: suspectsTraits[i], claims: [] }));
  const base = { venue, times, window, crimeRoom, suspects, trait };

  // Greedy add until unique, then minimise.
  const order = rng.shuffle(pool);
  const chosen: Clue[] = [];
  for (const cl of order) {
    chosen.push(cl);
    if (isUnique({ ...base, clues: chosen })) break;
  }
  if (!isUnique({ ...base, clues: chosen })) return null;
  let clues = chosen;
  if (P.minimise) {
    for (const cl of rng.shuffle(chosen)) {
      const without = clues.filter((c) => c !== cl);
      if (isUnique({ ...base, clues: without })) clues = without;
    }
  }
  const sol = solve({ ...base, clues });
  if (sol.candidates[0] !== culprit || sol.slotsFor[culprit][0] !== crimeSlot) return null;

  // Difficulty: trait clue must matter, and some eliminations must need movement reasoning.
  if (d !== 'easy' && isUnique({ ...base, clues: [] })) return null;
  const noTrait = solve({ ...base, clues }, false);
  if (d === 'hard' && noTrait.candidates.length < 2) return null;
  const movementElims = people.filter((_, i) => {
    if (i === culprit || !suspectsTraits[i].includes(trait)) return false;
    return window.some((t) => !clues.some((c) => (c.kind === 'seen' && c.who.includes(i) && c.slots.includes(t)) || (c.kind === 'empty' && c.room === crimeRoom && c.slot === t)));
  }).length;
  if (movementElims < P.movementElims) return null;

  // Easy: add a few redundant clues to make it gentler.
  for (const cl of order) {
    if (clues.length >= chosen.length + P.extraClues || P.extraClues === 0) break;
    if (!clues.includes(cl)) clues = [...clues, cl];
  }

  // Statements. Innocents tell the truth; the culprit invents a plausible route through the window.
  for (let i = 0; i < people.length; i++) suspects[i].claims = truth[i].slice();
  const lieRoute = (() => {
    const before = window[0] - 1;
    const after = window[window.length - 1] + 1;
    for (let k = 0; k < 300; k++) {
      const route: number[] = [];
      let cur = truth[culprit][before];
      let ok = true;
      for (let k2 = 0; k2 < window.length; k2++) {
        const opts = [cur, ...adj[cur]].filter((r) => r !== crimeRoom);
        if (!opts.length) {
          ok = false;
          break;
        }
        cur = rng.pick(opts);
        route.push(cur);
      }
      if (ok && (after >= T || [cur, ...adj[cur]].includes(truth[culprit][after]))) return route;
    }
    return null;
  })();
  window.forEach((t, k) => (suspects[culprit].claims[t] = lieRoute ? lieRoute[k] : null));
  const liars = [culprit];

  let redHerring: WhodunitCase['redHerring'] = null;
  if (P.redHerring) {
    const innocents = rng.shuffle(people.map((_, i) => i).filter((i) => i !== culprit));
    outer: for (const who of innocents) {
      for (const t of rng.shuffle(Array.from({ length: T }, (_, i) => i))) {
        const prev = t > 0 ? truth[who][t - 1] : null;
        const next = t < T - 1 ? truth[who][t + 1] : null;
        const opts = venue.rooms
          .map((_, r) => r)
          .filter((r) => r !== truth[who][t] && r !== crimeRoom && (prev === null || [prev, ...adj[prev]].includes(r)) && (next === null || [next, ...adj[next]].includes(r)));
        if (!opts.length || truth[who][t] === crimeRoom) continue;
        suspects[who].claims[t] = rng.pick(opts);
        const seen: Clue = { kind: 'seen', who: [who], room: truth[who][t], slots: [t], source: rng.pick(sources) };
        if (!clues.some((c) => c.kind === 'seen' && c.who.includes(who) && c.slots.includes(t))) clues = [...clues, seen];
        redHerring = { who, slot: t, secret: rng.pick(SECRETS) };
        liars.push(who);
        break outer;
      }
    }
    if (!redHerring) return null;
  }
  if (d === 'hard') {
    // Hard: innocent people's memories have gaps too.
    for (let i = 0; i < people.length; i++) {
      if (i === culprit || i === redHerring?.who) continue;
      const t = rng.int(0, T - 1);
      suspects[i].claims[t] = null;
    }
  }
  if (!isUnique({ ...base, clues })) return null;

  return { id, difficulty: d, venue, times, window, crimeRoom, object: obj.name, suspects, clues: rng.shuffle(clues), trait, culprit, crimeSlot, liars: liars.sort(), redHerring, truth };
}

export function generateWhodunit(difficulty: Difficulty, seed: string): WhodunitCase {
  const rng = new Rng(`whodunit:${difficulty}:${seed}`);
  for (let attempt = 0; attempt < 400; attempt++) {
    const c = tryGenerate(rng, difficulty, `${difficulty}-${seed}`);
    if (c) return c;
  }
  throw new Error('Could not generate a whodunit');
}

/* ---------- Text ---------- */

export function clueText(c: WhodunitCase, cl: Clue): string {
  const room = (r: number) => `the ${c.venue.rooms[r].name}`;
  const name = (i: number) => c.suspects[i].name;
  if (cl.kind === 'empty') return `Security log: ${room(cl.room)} was locked and empty at ${c.times[cl.slot]}.`;
  const t = cl.slots.map((s) => c.times[s]);
  switch (cl.source) {
    case 'cctv':
      return `CCTV in ${room(cl.room)} shows ${name(cl.who[0])} there at ${t[0]}.`;
    case 'staff':
      return `${capital(c.venue.staff)} served ${name(cl.who[0])} a drink in ${room(cl.room)} at ${t[0]}.`;
    case 'keycard':
      return `${name(cl.who[0])}’s keycard was used inside ${room(cl.room)} at ${t[0]}.`;
    case 'photo':
      return `A guest’s photo, time-stamped ${t[0]}, shows ${name(cl.who[0])} in ${room(cl.room)}.`;
    case 'wifi':
      return `${name(cl.who[0])}’s phone was on ${room(cl.room)} Wi-Fi from ${t[0]} to ${t[t.length - 1]}.`;
    case 'together':
      return `${name(cl.who[0])} and ${name(cl.who[1])} were seen talking together in ${room(cl.room)} at ${t[0]}.`;
  }
}

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

export function traitClueText(c: WhodunitCase) {
  return TRAIT_CLUE[c.trait];
}

/** Human-readable reason each innocent could not have done it. */
export function explain(c: WhodunitCase): string[] {
  const sol = solve(c);
  const dist = distances(c.venue);
  const crime = c.venue.rooms[c.crimeRoom].name;
  return c.suspects.map((s, i) => {
    if (i === c.culprit) return `${s.name} matches the forensic clue and is the only person who could have been in the ${crime} at ${c.times[c.crimeSlot]}.`;
    if (!s.traits.includes(c.trait)) return `${s.name} is not ${TRAIT_LABEL[c.trait].toLowerCase()}, so doesn’t match the forensic clue.`;
    const reasons = c.window.map((t) => {
      const direct = c.clues.find((cl) => cl.kind === 'seen' && cl.who.includes(i) && cl.slots.includes(t));
      if (direct && direct.kind === 'seen') return `${c.times[t]}: seen in the ${c.venue.rooms[direct.room].name}`;
      if (c.clues.some((cl) => cl.kind === 'empty' && cl.room === c.crimeRoom && cl.slot === t)) return `${c.times[t]}: the ${crime} was empty`;
      for (const cl of c.clues) {
        if (cl.kind !== 'seen' || !cl.who.includes(i)) continue;
        for (const t2 of cl.slots) {
          const gap = Math.abs(t2 - t);
          if (dist[cl.room][c.crimeRoom] > gap)
            return `${c.times[t]}: at ${c.times[t2]} they were in the ${c.venue.rooms[cl.room].name}, ${dist[cl.room][c.crimeRoom]} rooms from the ${crime} — too far to get there in ${gap * 30} minutes`;
        }
      }
      return sol.possible[i][t].has(c.crimeRoom) ? `${c.times[t]}: (no constraint)` : `${c.times[t]}: ruled out by combining the clues (rooms they could reach were all elsewhere)`;
    });
    return `${s.name} could not have been in the ${crime}: ${reasons.join('; ')}.`;
  });
}

export function scoreWhodunit(c: WhodunitCase, accused: number, slot: number, liars: number[]): { total: number; who: number; when: number; lies: number } {
  const who = accused === c.culprit ? 60 : 0;
  const when = slot === c.crimeSlot ? 25 : 0;
  const right = liars.filter((l) => c.liars.includes(l)).length;
  const wrong = liars.length - right;
  const lies = Math.max(0, Math.round((15 * (right - wrong)) / c.liars.length));
  return { total: who + when + lies, who, when, lies };
}
