import type { Commit, Repository } from "./types";
// Validation of repositories persisted in localStorage (key
// "codemood.repositories.v1", unchanged since 1.0). Valid entries are kept
// even when a sibling entry is corrupted, instead of discarding everything.
function validCommit(value: unknown): value is Commit {
  if (!value || typeof value !== "object") return false;
  const c = value as Record<string, unknown>;
  return (
    ["sha", "message", "date", "author", "repo"].every(
      (k) => typeof c[k] === "string",
    ) && !Number.isNaN(Date.parse(c.date as string))
  );
}
function validRepository(value: unknown): Repository | null {
  if (!value || typeof value !== "object") return null;
  const r = value as Record<string, unknown>;
  if (
    typeof r.name !== "string" ||
    !/^[^/\s]+\/[^/\s]+$/.test(r.name) ||
    typeof r.branch !== "string" ||
    r.demo ||
    !Array.isArray(r.commits) ||
    r.commits.length > 500 ||
    !r.commits.every(validCommit)
  )
    return null;
  return {
    name: r.name,
    branch: r.branch,
    demo: false,
    truncated: r.truncated === true ? true : undefined,
    commits: (r.commits as Commit[]).map((c) => ({
      sha: c.sha,
      message: c.message,
      date: c.date,
      author: c.author,
      repo: c.repo,
      ...(typeof c.url === "string" && c.url.startsWith("https://github.com/")
        ? { url: c.url }
        : {}),
    })),
  };
}
export function parseSavedRepos(value: unknown): Repository[] {
  if (!Array.isArray(value)) return [];
  const byName = new Map<string, Repository>();
  for (const entry of value) {
    const repo = validRepository(entry);
    if (repo) byName.set(repo.name, repo);
  }
  return [...byName.values()].slice(-8);
}
