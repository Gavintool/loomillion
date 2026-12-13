const ROUND_LENGTH = 5;
export const QUESTION_TIME = 30_000;
const nyDate = new Intl.DateTimeFormat('en', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function dayKey(nowMs) {
  const parts = Object.fromEntries(nyDate.formatToParts(nowMs).map(({ type, value }) => [type, value]));
  return [parts.year, parts.month, parts.day].join('-');
}

function dailyRandom(day) {
  let seed = 2166136261;
  for (const character of day) {
    seed = Math.imul(seed ^ character.charCodeAt(0), 16777619);
  }
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 2 ** 32;
  };
}

export const slots = ['campus','life','class','activity','trivia'];

function shuffled(items,random) {
  const result = [...items].sort((a,b) => a.id.localeCompare(b.id,'en'));
  for (let i=0; i<result.length-1; i++) {
    const pick = i + Math.floor(random() * (result.length-i));
    [result[i],result[pick]] = [result[pick],result[i]];
  }
  return result;
}

// Independently rotate each topic so the larger trivia bank gets one turn
// per game, and familiar questions aren't crowded out by old sports results.
export function roundIds(catalog, day, history = []) {
  const unique = [...new Map(catalog.map(q=>[q.id,q])).values()];
  if (unique.length < ROUND_LENGTH) throw new RangeError('A round needs at least five distinct questions.');
  const pools = slots.map(slot => unique.filter(q=>q.slot===slot));
  if (pools.some(pool=>!pool.length)) {
    return shuffled(unique,day ? dailyRandom(day) : Math.random).slice(0,ROUND_LENGTH).map(q=>q.id);
  }
  const dayIndex = day ? (Date.parse(day) - Date.UTC(2026,11,13))/86400000 : 0;
  const lastSeen = new Map(history.flat().map((id,i)=>[id,i]));
  const questions = pools.map((pool,i) => {
    if (day) {
      const cycle = Math.floor(dayIndex / pool.length);
      const deck = shuffled(pool,dailyRandom(slots[i]+cycle));
      const index = dayIndex - cycle * pool.length;
      if (index<2 && pool.length>2) {
        const previous = shuffled(pool,dailyRandom(slots[i]+(cycle-1)));
        if (deck[0].id===previous.at(-1).id) return deck[1-index];
      }
      return deck[index];
    }
    const unseen = pool.filter(q=>!lastSeen.has(q.id));
    if (unseen.length) return unseen[Math.floor(Math.random()*unseen.length)];
    return pool.reduce((a,b) => lastSeen.get(a.id) < lastSeen.get(b.id) ? a : b);
  });
  const begin = day ? dailyRandom(day) : Math.random;
  const last = questions.pop();
  const first = shuffled(questions,begin).sort((a,b)=>Number(a.difficulty!=='Easy')-Number(b.difficulty!=='Easy'));
  return [...first,last].map(q=>q.id);
}

export function newRound(catalog, mode, nowMs) {
  const day = dayKey(nowMs);
  return {
    mode,
    day,
    ids: roundIds(catalog, mode === 'daily' ? day : null),
    phase: 'playing',
    deadline: nowMs + QUESTION_TIME,
    results: [],
  };
}

export function answerKey(value) {
  return value.normalize('NFKD').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]/gu, '');
}

function distance(a, b) {
  const row = Array.from({length: b.length + 1}, (_, i) => i);
  let previous = row;
  let older;
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(previous[j] + 1, next[j - 1] + 1,
        previous[j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 2] === b[j - 1] && a[i - 1] === b[j - 2]) {
        next[j] = Math.min(next[j], older[j - 2] + 1);
      }
    }
    older = previous;
    previous = next;
  }
  return previous[b.length];
}

function typoCost(typed, key) {
  if (typed === key) return 0;
  if (key.replace(/\D/g, '') !== typed.replace(/\D/g, '')) return Infinity;
  if (key.length === 4 && typed.length === 4) {
    for (let i = 0; i < 3; i++) {
      if (typed === key.slice(0,i) + key[i+1] + key[i] + key.slice(i+2)) return 1;
    }
  }
  const limit = key.length >= 15 ? 3 : key.length >= 9 ? 2 : key.length >= 5 ? 1 : 0;
  if (!limit || Math.abs(key.length - typed.length) > limit) return Infinity;
  const edits = distance(typed, key);
  return edits <= limit ? edits : Infinity;
}

export function match(prompt, raw) {
  if (typeof raw !== 'string' || raw.length > 100) return null;
  if (prompt.category === 'Faculty') {
    raw = raw.trim().replace(/^(?:mr|mrs|ms|miss|mx|dr|professor|prof|coach)\.?\s+/i, '');
  }
  const typed = answerKey(raw);
  if (!typed) return null;
  const stripped = answerKey(raw.trim().replace(/^(?:the|a|an)\s+/i, ''));
  let best = Infinity;
  let winner = null;
  for (const answer of prompt.answers) {
    let cost = Infinity;
    for (const form of [answer.label, ...answer.aliases]) {
      const key = answerKey(form);
      if (typed === key) return answer;
      cost = Math.min(cost, typoCost(typed, key));
      if (stripped !== typed && key.length >= 3) cost = Math.min(cost, typoCost(stripped,key) + 0.25);
    }
    if (cost < best) {
      winner = answer;
      best = cost;
    } else if (cost === best) {
      winner = null;
    }
  }
  return winner;
}

function reveal(round, id, outcome, answer) {
  return {
    ...round,
    phase: 'reveal',
    deadline: 0,
    results: [...round.results, {
      id,
      outcome,
      label: answer?.label ?? '',
      points: answer?.points ?? 0,
    }],
  };
}

export function step(catalog, round, action, nowMs) {
  const index = round.results.length;
  if (round.phase === 'reveal') {
    if (action.type !== 'next' || action.id !== round.ids[index - 1]) return round;
    if (index === ROUND_LENGTH) return { ...round, phase: 'complete' };
    return { ...round, phase: 'playing', deadline: nowMs + QUESTION_TIME };
  }

  if (round.phase !== 'playing' || action.id !== round.ids[index]) return round;
  if (action.type === 'next') return round;
  if (nowMs >= round.deadline) return reveal(round, action.id, 'timeout');
  if (action.type === 'skip') return reveal(round, action.id, 'skip');
  if (action.type !== 'guess') return round;

  const prompt = catalog.find(({ id }) => id === action.id);
  const answer = match(prompt, action.text);
  return answer ? reveal(round, action.id, 'correct', answer) : round;
}

export function restore(catalog, saved, nowMs) {
  const day = dayKey(nowMs);
  if (!saved || saved.mode !== 'daily' || saved.day !== day) return null;
  const { phase, deadline, results } = saved;
  if (!Array.isArray(saved.ids) || saved.ids.length !== ROUND_LENGTH) return null;
  const ids = roundIds(catalog, day);
  if (ids.some((id, index) => id !== saved.ids[index])) return null;

  if (!Array.isArray(results) || results.length > ROUND_LENGTH) return null;
  if (phase === 'playing') {
    if (results.length === ROUND_LENGTH || !Number.isFinite(deadline)
      || deadline <= 0 || deadline > nowMs + QUESTION_TIME) return null;
  } else if (phase === 'reveal') {
    if (!results.length || deadline !== 0) return null;
  } else if (phase === 'complete') {
    if (results.length !== ROUND_LENGTH || deadline !== 0) return null;
  } else {
    return null;
  }

  const canonicalResults = [];
  for (const [index, result] of results.entries()) {
    if (!result || result.id !== ids[index]) return null;
    const { id, outcome, label, points } = result;
    if (outcome === 'correct') {
      const prompt = catalog.find(question => question.id === id);
      if (!prompt.answers.some(answer => answer.label === label && answer.points === points)) return null;
    } else if ((outcome !== 'skip' && outcome !== 'timeout') || label !== '' || points !== 0) {
      return null;
    }
    canonicalResults.push({ id, outcome, label, points });
  }
  return { mode: 'daily', day, ids, phase, deadline, results: canonicalResults };
}

export function total(round) {
  return round.results.reduce((sum, result) => sum + result.points, 0);
}
