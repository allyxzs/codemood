import { MOODS, type Mood, type Commit, type AnalyzedCommit } from "./types";
export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[‘’]/g, "'")
    .toLowerCase();
// Explicit emotional phrases win over technical terms. "fix" and "bug" alone stay neutral.
const rules: { mood: Mood; pattern: RegExp; weight: number }[] = [
  {
    mood: "happy",
    pattern:
      /\b(finally|yay|hooray|awesome|amazing|happy|excited|love it|it works|funcionou|finalmente|consegui|feliz|animado|animada|oba|agora vai)\b|🎉|🥳|😃/g,
    weight: 2,
  },
  {
    mood: "proud",
    pattern:
      /\b(proud|nailed it|shipped|milestone|beautiful|elegant|perfect|orgulho|orgulhoso|orgulhosa|perfeito|lancamos|missao cumprida|release ready)\b|🚀|🏆/g,
    weight: 3,
  },
  {
    mood: "frustrated",
    pattern:
      /\b(wtf|damn|hate|angry|broken again|why on earth|nothing works|frustrated|frustrado|frustrada|ugh|inferno|droga|odeio|raiva|nao funciona|quebrou de novo|que raiva)\b|🤬|😡/g,
    weight: 3,
  },
  {
    mood: "chaotic",
    pattern:
      /\b(wip|yolo|hack|temp|caotico|caotica|fix it later|works on my machine|it works on my machine|dont ask|don't ask|sorry|gambiarra|depois eu arrumo|na minha maquina|socorro|a{4,})\b|🙃|🤡/g,
    weight: 3,
  },
  {
    mood: "tired",
    pattern:
      /\b(tired|sleep|sleepy|exhausted|need coffee|too late|cansado|cansada|sono|dormir|exausto|exausta|preciso de cafe|sem energia)\b|😴|🥱/g,
    weight: 3,
  },
];
// Words that may sit between a negation and the expression it negates
// ("not at all tired", "não estou nada cansado", "nem um pouco cansado").
// Anything else breaks the negation, so "not happy but proud" keeps "proud".
const NEGATION =
  /\b(not|never|no|nao|nunca|nem)\s+(?:(?:at|all|very|so|really|longer|more|estou|estava|fico|sinto|me|nada|mais|tao|muito|bem|meio|um|pouco)\s+){0,3}$/;
export function analyze(commit: Commit): AnalyzedCommit {
  const text = normalize(commit.message.slice(0, 5000));
  const weights: Record<Mood, number> = {
    happy: 0,
    proud: 0,
    neutral: 0,
    frustrated: 0,
    chaotic: 0,
    tired: 0,
  };
  const evidence: Record<Mood, string[]> = {
    happy: [],
    proud: [],
    neutral: [],
    frustrated: [],
    chaotic: [],
    tired: [],
  };
  for (const rule of rules) {
    for (const match of text.matchAll(new RegExp(rule.pattern.source, "g"))) {
      const prefix = text.slice(Math.max(0, match.index! - 32), match.index);
      if (NEGATION.test(prefix)) continue;
      weights[rule.mood] += rule.weight;
      evidence[rule.mood].push(match[0]);
    }
  }
  // The sarcastic idiom should not also count as a happy breakthrough, but
  // other happy evidence in the same message ("yay, love it") still counts.
  if (text.includes("works on my machine")) {
    const kept = evidence.happy.filter((m) => m !== "it works");
    weights.happy = kept.length * 2;
    evidence.happy = kept;
  }
  const mood = (Object.keys(weights) as Mood[]).reduce(
    (best, key) => (weights[key] > weights[best] ? key : best),
    "neutral",
  );
  return {
    ...commit,
    mood,
    score: MOODS[mood].score,
    intensity: weights[mood],
    matches: [...new Set(evidence[mood])],
  };
}
export function breakdown(commits: AnalyzedCommit[]) {
  const counts = new Map<Mood, number>();
  for (const c of commits) counts.set(c.mood, (counts.get(c.mood) || 0) + 1);
  return (Object.keys(MOODS) as Mood[]).map((mood) => {
    const count = counts.get(mood) || 0;
    return {
      mood,
      ...MOODS[mood],
      count,
      percent: commits.length ? (100 * count) / commits.length : 0,
    };
  });
}
// Most frequent mood. Neutral wins ties so a 50/50 split is not reported as
// the more emotional category; remaining ties follow the MOODS order.
export function dominantMood(commits: AnalyzedCommit[]) {
  const dist = breakdown(commits);
  return [...dist].sort(
    (a, b) =>
      b.count - a.count ||
      Number(b.mood === "neutral") - Number(a.mood === "neutral"),
  )[0];
}
export function timeline(
  commits: AnalyzedCommit[],
  period: "week" | "month" = "week",
) {
  const buckets = new Map<string, AnalyzedCommit[]>();
  for (const c of commits) {
    const d = new Date(c.date);
    if (Number.isNaN(d.getTime())) continue;
    if (period === "month") d.setUTCDate(1);
    else d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const key = d.toISOString().slice(0, 10);
    buckets.set(key, [...(buckets.get(key) || []), c]);
  }
  return [...buckets]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => ({
      date,
      label:
        period === "month"
          ? // Include the year so Nov/2025 and Nov/2026 stay distinguishable.
            new Date(date + "T12:00:00Z")
              .toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" })
              .replace(/\.$/, "") +
            "/" +
            date.slice(2, 4)
          : new Date(date + "T12:00:00Z").toLocaleDateString("pt-BR", {
              day: "2-digit",
              month: "short",
              timeZone: "UTC",
            }),
      score: Math.round(
        (100 * list.reduce((s, c) => s + c.score, 0)) / list.length,
      ),
      count: list.length,
      positive: list.filter((c) => c.score > 0).length,
      negative: list.filter((c) => c.score < 0).length,
      chaotic: list.filter((c) => c.mood === "chaotic").length,
    }));
}
export function filterCommits(
  commits: AnalyzedCommit[],
  from: string,
  to: string,
  author: string,
  mood: string,
) {
  return commits.filter(
    (c) =>
      (!from || c.date.slice(0, 10) >= from) &&
      (!to || c.date.slice(0, 10) <= to) &&
      (!author || normalize(c.author).includes(normalize(author))) &&
      (mood === "all" || c.mood === mood),
  );
}
// Accent-insensitive diary search over message, author, SHA and repository.
export function searchCommits(commits: AnalyzedCommit[], query: string) {
  const needle = normalize(query.trim());
  if (!needle) return commits;
  return commits.filter((c) =>
    normalize(`${c.message} ${c.author} ${c.sha} ${c.repo}`).includes(needle),
  );
}
export function commitOfMonth(commits: AnalyzedCommit[], month: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) return undefined;
  return commits
    .filter((c) => c.date.startsWith(month) && c.intensity > 0)
    .sort(
      (a, b) => b.intensity - a.intensity || b.date.localeCompare(a.date),
    )[0];
}
// Per-author summary of the current cut: volume, dominant mood and the
// positive share. Authors are grouped by their exact name/login.
export function authorStats(commits: AnalyzedCommit[], limit = 5) {
  const byAuthor = new Map<string, AnalyzedCommit[]>();
  for (const c of commits)
    byAuthor.set(c.author, [...(byAuthor.get(c.author) || []), c]);
  return [...byAuthor]
    .map(([author, list]) => ({
      author,
      count: list.length,
      percent: commits.length ? (100 * list.length) / commits.length : 0,
      dominant: dominantMood(list),
      positivePercent: Math.round(
        (100 * list.filter((c) => c.score > 0).length) / list.length,
      ),
    }))
    .sort((a, b) => b.count - a.count || a.author.localeCompare(b.author))
    .slice(0, limit);
}
// Rhythm of the sample in UTC days: how many distinct days have commits, the
// longest run of consecutive days and the run ending on the most recent
// commit day. All figures describe the imported sample, not the full history.
export function dayStreaks(commits: AnalyzedCommit[]) {
  const days = [
    ...new Set(
      commits
        .map((c) => c.date.slice(0, 10))
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)),
    ),
  ].sort();
  let longest = 0,
    run = 0,
    previous = NaN;
  for (const day of days) {
    const time = Date.parse(day + "T00:00:00Z");
    run = time - previous === 86_400_000 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = time;
  }
  return { activeDays: days.length, longestStreak: longest, latestStreak: run };
}
