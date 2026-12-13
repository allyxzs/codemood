import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyze,
  authorStats,
  commitOfMonth,
  dayStreaks,
  dominantMood,
  searchCommits,
  timeline,
} from "../lib/sentiment";
import {
  getCommits,
  githubFetch,
  importRepository,
  parseRepoInput,
} from "../lib/github";
import { parseSavedRepos } from "../lib/storage";
import { csvText } from "../lib/export";
import { configured } from "../lib/auth";
import type { Commit } from "../lib/types";
const c = (
  message: string,
  date = "2026-11-24T10:00:00Z",
  author = "Alex",
): Commit => ({ sha: "abc", message, date, repo: "a/b", author });

for (const [message, mood] of [
  ["muito orgulhoso desse release", "proud"],
  ["orgulhosa demais!", "proud"],
  ["estou frustrado com esse build", "frustrated"],
  ["frustrada com esse teste instável", "frustrated"],
  ["estou cansada hoje", "tired"],
  ["exausta, preciso dormir", "tired"],
  ["isso aqui está caótico", "chaotic"],
  ["happy with this fix", "happy"],
  ["angry at this flaky test", "frustrated"],
  ["muita raiva desse erro", "frustrated"],
  ["animada com o lançamento", "happy"],
  ["excited for the release", "happy"],
  ["don’t ask, just merge", "chaotic"],
] as const) {
  test(`1.1 dictionary: ${message}`, () =>
    assert.equal(analyze(c(message)).mood, mood));
}
test("negation spans intensifiers and auxiliaries", () => {
  for (const message of [
    "not at all tired",
    "não estou nada cansado",
    "nem um pouco cansado",
    "nunca mais fico cansado assim",
    "no longer tired",
  ])
    assert.equal(analyze(c(message)).mood, "neutral", message);
});
test("negation does not swallow the next clause", () => {
  assert.equal(analyze(c("not happy but proud of the team")).mood, "proud");
  assert.equal(analyze(c("never again, tired of this")).mood, "tired");
});
test("works-on-my-machine only cancels the 'it works' signal", () => {
  assert.equal(
    analyze(c("yay, it works on my machine, love it")).mood,
    "happy",
  );
  assert.equal(analyze(c("finally! it works on my machine")).mood, "chaotic");
});
test("commitOfMonth requires a full YYYY-MM month", () => {
  const list = [
    analyze(c("yay", "2026-11-05T00:00:00Z")),
    analyze(c("wtf damn hate ugh", "2026-10-05T00:00:00Z")),
  ];
  assert.equal(commitOfMonth(list, "2026-1"), undefined);
  assert.equal(commitOfMonth(list, ""), undefined);
  assert.equal(commitOfMonth(list, "2026-10")?.mood, "frustrated");
});
test("timeline skips invalid dates instead of throwing", () => {
  const t = timeline([analyze(c("yay", "not-a-date")), analyze(c("yay"))]);
  assert.equal(t.length, 1);
  assert.equal(t[0].count, 1);
});
test("monthly labels distinguish years; weeks cross the year boundary", () => {
  const months = timeline(
    [
      analyze(c("yay", "2025-11-10T00:00:00Z")),
      analyze(c("yay", "2026-11-10T00:00:00Z")),
    ],
    "month",
  );
  assert.deepEqual(
    months.map((p) => p.label),
    ["nov/25", "nov/26"],
  );
  const weeks = timeline([
    analyze(c("yay", "2025-12-29T00:00:00Z")),
    analyze(c("yay", "2026-01-01T00:00:00Z")),
  ]);
  assert.deepEqual(
    weeks.map((p) => [p.date, p.count]),
    [["2025-12-29", 2]],
  );
});
test("diary search is accent-insensitive and covers the repository", () => {
  const list = [
    analyze({ ...c("missão cumprida, café passado"), repo: "studio/orbit-ui" }),
    analyze(c("docs: update guide")),
  ];
  assert.equal(searchCommits(list, "missao").length, 1);
  assert.equal(searchCommits(list, "CAFE").length, 1);
  assert.equal(searchCommits(list, "orbit").length, 1);
  assert.equal(searchCommits(list, "  ").length, 2);
});
test("dominant mood: neutral wins ties", () => {
  const tie = [analyze(c("docs: update")), analyze(c("yay"))];
  assert.equal(dominantMood(tie).mood, "neutral");
  assert.equal(
    dominantMood([analyze(c("yay")), analyze(c("oba"))]).mood,
    "happy",
  );
});
test("author stats group, rank and summarize the dominant mood", () => {
  const list = [
    analyze(c("yay", "2026-11-24T10:00:00Z", "bia")),
    analyze(c("oba", "2026-11-24T11:00:00Z", "bia")),
    analyze(c("docs", "2026-11-24T12:00:00Z", "alex")),
  ];
  const stats = authorStats(list);
  assert.equal(stats[0].author, "bia");
  assert.equal(stats[0].count, 2);
  assert.equal(stats[0].dominant.mood, "happy");
  assert.equal(stats[0].positivePercent, 100);
  assert.equal(stats[1].dominant.mood, "neutral");
});
test("day streaks count active days and consecutive runs in UTC", () => {
  const list = [
    "2026-01-30T10:00:00Z",
    "2026-01-31T10:00:00Z",
    "2026-02-01T10:00:00Z",
    "2026-02-01T18:00:00Z",
    "2026-02-03T10:00:00Z",
  ].map((d) => analyze(c("docs", d)));
  assert.deepEqual(dayStreaks(list), {
    activeDays: 4,
    longestStreak: 3,
    latestStreak: 1,
  });
  assert.deepEqual(dayStreaks([]), {
    activeDays: 0,
    longestStreak: 0,
    latestStreak: 0,
  });
});
test("repo input accepts common paste formats and branch URLs", () => {
  for (const value of [
    "github.com/allyxzs/codemood",
    "www.github.com/allyxzs/codemood",
    "https://www.github.com/allyxzs/codemood",
    "git@github.com:allyxzs/codemood.git",
    "HTTPS://github.com/allyxzs/codemood",
  ])
    assert.deepEqual(parseRepoInput(value), { repo: "allyxzs/codemood" });
  assert.deepEqual(
    parseRepoInput(
      "https://github.com/allyxzs/codemood/tree/feature/nova-timeline",
    ),
    { repo: "allyxzs/codemood", branch: "feature/nova-timeline" },
  );
  assert.throws(() =>
    parseRepoInput("https://github.com/allyxzs/codemood/issues"),
  );
  assert.throws(() => parseRepoInput("https://github.com@evil.com/a/b"));
});
test("getCommits skips malformed entries and duplicates across pages", async () => {
  const saved = globalThis.fetch;
  let page = 0;
  globalThis.fetch = async () => {
    page++;
    const items =
      page === 1
        ? [
            {
              sha: "aaa",
              commit: {
                message: "yay",
                author: { date: "2026-11-24T00:00:00Z", name: "a" },
              },
            },
            { commit: { author: { date: "2026-11-24T00:00:00Z" } } },
            {
              sha: "bbb",
              commit: { message: "", author: { date: "2026-11-24T00:00:00Z" } },
            },
          ]
        : [
            {
              sha: "aaa",
              commit: {
                message: "yay",
                author: { date: "2026-11-24T00:00:00Z", name: "a" },
              },
            },
          ];
    return new Response(JSON.stringify(items), {
      headers: page === 1 ? { link: '<x>; rel="next"' } : {},
    });
  };
  try {
    const { commits } = await getCommits("a/b", "main");
    assert.deepEqual(
      commits.map((x) => x.sha),
      ["aaa", "bbb"],
    );
    assert.equal(commits[1].author, "Unknown");
  } finally {
    globalThis.fetch = saved;
  }
});
test("rate-limit errors say when the quota renews", async () => {
  const saved = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response("{}", {
      status: 403,
      headers: {
        "x-ratelimit-remaining": "0",
        "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 1800),
      },
    });
  try {
    await assert.rejects(
      () => githubFetch("/repos/a/b"),
      /renova em cerca de (29|30|31) min/,
    );
  } finally {
    globalThis.fetch = saved;
  }
});
test("importRepository rejects private repos and uses the default branch", async () => {
  const saved = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    urls.push(url);
    if (url.endsWith("/repos/a/privado"))
      return new Response(JSON.stringify({ private: true }));
    if (url.endsWith("/repos/a/publico"))
      return new Response(
        JSON.stringify({ private: false, default_branch: "develop" }),
      );
    return new Response("[]");
  };
  try {
    await assert.rejects(
      () => importRepository("a/privado", ""),
      /somente repositórios públicos/,
    );
    const repo = await importRepository(
      "https://github.com/a/publico/tree/feature/x",
      "",
    );
    assert.equal(repo.branch, "feature/x");
    assert.ok(urls.at(-1)?.includes("sha=feature%2Fx"));
  } finally {
    globalThis.fetch = saved;
  }
});
test("saved repositories: valid entries survive corrupted siblings", () => {
  const good = {
    name: "a/b",
    branch: "main",
    demo: false,
    commits: [
      {
        sha: "x",
        message: "yay",
        date: "2026-11-24T00:00:00Z",
        author: "a",
        repo: "a/b",
        url: "https://evil.example/x",
      },
    ],
  };
  const parsed = parseSavedRepos([
    good,
    { name: "sem-barra", branch: "main", commits: [] },
    { name: "c/d", branch: "main", demo: true, commits: [] },
    "lixo",
    { ...good, branch: "develop" },
  ]);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].branch, "develop");
  assert.equal(parsed[0].commits[0].url, undefined);
  assert.deepEqual(parseSavedRepos("não é lista"), []);
  const many = Array.from({ length: 10 }, (_, i) => ({
    name: `o/r${i}`,
    branch: "main",
    commits: [],
  }));
  assert.equal(parseSavedRepos(many).length, 8);
});
test("CSV export quotes fields and neutralizes spreadsheet formulas", () => {
  const list = [
    analyze(c('=HYPERLINK("x"); café')),
    analyze(c('docs: "quoted" message')),
  ];
  const csv = csvText(list);
  assert.ok(csv.startsWith("\uFEFFdata;repositorio;sha;autor;humor;"));
  assert.ok(csv.includes(`"'=HYPERLINK(""x""); café"`));
  assert.ok(csv.includes(`"docs: ""quoted"" message"`));
  assert.ok(csv.endsWith("\r\n"));
});
test("OAuth stays off with a malformed or insecure APP_URL", () => {
  const env = { ...process.env };
  process.env.GITHUB_CLIENT_ID = "id";
  process.env.GITHUB_CLIENT_SECRET = "secret";
  process.env.SESSION_SECRET = "a".repeat(64);
  try {
    process.env.APP_URL = "não é url";
    assert.equal(configured(), false);
    process.env.APP_URL = "http://exemplo.com";
    Object.assign(process.env, { NODE_ENV: "production" });
    assert.equal(configured(), false);
    process.env.APP_URL = "https://exemplo.com";
    assert.equal(configured(), true);
  } finally {
    process.env = env;
  }
});
