import type { Commit, Repository } from "./types";
export class GitHubError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
const REPO_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}\/[a-zA-Z0-9_.-]{1,100}$/;
// Accepts "owner/repo", github.com URLs (with or without scheme or "www."),
// SSH remotes ("git@github.com:owner/repo.git") and repository URLs copied
// from a branch page (".../tree/<branch>"), returning the branch when present.
export function parseRepoInput(input: string): {
  repo: string;
  branch?: string;
} {
  let value = input.trim().replace(/\/+$/, "");
  let branch: string | undefined;
  const ssh = value.match(/^git@github\.com:(.+)$/i);
  if (ssh) value = ssh[1].replace(/\/+$/, "");
  else if (/^(?:https?:\/\/)?(?:www\.)?github\.com\//i.test(value)) {
    let u: URL;
    try {
      u = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
    } catch {
      throw new GitHubError("URL inválida.");
    }
    if (
      !/^(?:www\.)?github\.com$/i.test(u.hostname) ||
      u.username ||
      u.password ||
      u.search ||
      u.hash
    )
      throw new GitHubError("Use uma URL de repositório em github.com.");
    const parts = u.pathname.slice(1).split("/");
    if (parts.length > 2) {
      // Only ".../tree/<branch>" is understood; a branch may contain "/".
      if (parts[2] !== "tree" || parts.length < 4)
        throw new GitHubError(
          "Informe proprietário/repositório ou a URL do GitHub.",
        );
      try {
        branch = parts.slice(3).map(decodeURIComponent).join("/");
      } catch {
        throw new GitHubError("URL inválida.");
      }
      if (!branch || branch.length > 200 || /[\x00-\x1f]/.test(branch))
        throw new GitHubError("Branch inválida.");
    }
    value = parts.slice(0, 2).join("/");
  }
  value = value.replace(/\.git$/i, "");
  if (
    !REPO_PATTERN.test(value) ||
    value.endsWith("/..") ||
    value.endsWith("/.")
  )
    throw new GitHubError(
      "Informe proprietário/repositório ou a URL do GitHub.",
    );
  return branch ? { repo: value, branch } : { repo: value };
}
export function parseRepo(input: string) {
  return parseRepoInput(input).repo;
}
export async function githubFetch(path: string, token?: string) {
  const response = await fetch("https://api.github.com" + path, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    if (response.status === 409) return { response, data: [] };
    const map: Record<number, string> = {
      401: "Sua sessão expirou. Conecte o GitHub novamente.",
      403: "Acesso negado ou limite do GitHub atingido. Tente novamente mais tarde.",
      404: "Repositório ou branch não encontrado. Nesta versão, use um repositório público.",
      422: "Branch ou filtro inválido.",
      429: "Limite do GitHub atingido. Aguarde antes de tentar novamente.",
    };
    let message =
      map[response.status] || "O GitHub não respondeu como esperado.";
    // When the quota is exhausted, say when it renews instead of "later".
    const reset = Number(response.headers.get("x-ratelimit-reset"));
    if (
      (response.status === 403 || response.status === 429) &&
      response.headers.get("x-ratelimit-remaining") === "0" &&
      reset > 0
    ) {
      const minutes = Math.max(
        1,
        Math.ceil((reset * 1000 - Date.now()) / 60000),
      );
      message = `Limite do GitHub atingido. A cota renova em cerca de ${minutes} min; tente novamente depois disso.`;
    }
    throw new GitHubError(message, response.status);
  }
  return { response, data: await response.json() };
}
export async function getCommits(repo: string, branch: string, token?: string) {
  const all: Commit[] = [];
  const seen = new Set<string>();
  let truncated = false;
  for (let page = 1; page <= 5; page++) {
    const q = new URLSearchParams({ per_page: "100", page: String(page) });
    if (branch) q.set("sha", branch);
    const { data, response } = await githubFetch(
      `/repos/${repo}/commits?${q}`,
      token,
    );
    if (!Array.isArray(data))
      throw new GitHubError("O GitHub não respondeu como esperado.", 502);
    for (const c of data) {
      const date = c.commit?.author?.date || c.commit?.committer?.date;
      // Skip malformed entries instead of crashing the analysis later, and
      // drop duplicates if the history shifts between pages.
      if (
        typeof c.sha !== "string" ||
        !c.sha ||
        typeof c.commit?.message !== "string" ||
        !date ||
        Number.isNaN(Date.parse(date)) ||
        seen.has(c.sha)
      )
        continue;
      seen.add(c.sha);
      all.push({
        sha: c.sha,
        message: c.commit.message,
        date: new Date(date).toISOString(),
        author: c.author?.login || c.commit.author?.name || "Unknown",
        url: `https://github.com/${repo}/commit/${c.sha}`,
        repo,
      });
    }
    const more = response.headers.get("link")?.includes('rel="next"');
    if (!more) break;
    if (page === 5) truncated = true;
  }
  return { commits: all, truncated };
}
// Shared by the API route (server, optional OAuth token) and by the static
// export (browser, public repositories only, straight to api.github.com).
export async function importRepository(
  input: string,
  branchInput: string,
  token?: string,
): Promise<Repository> {
  const { repo, branch: urlBranch } = parseRepoInput(input);
  const branch = branchInput.trim() || urlBranch || "";
  if (branch.length > 200 || /[\x00-\x1f]/.test(branch))
    throw new GitHubError("Branch inválida.");
  const { data: meta } = await githubFetch(`/repos/${repo}`, token);
  if (meta.private)
    throw new GitHubError(
      "Esta versão analisa somente repositórios públicos.",
      403,
    );
  const result = await getCommits(repo, branch, token);
  return {
    name: repo,
    branch: branch || meta.default_branch || "main",
    demo: false,
    ...result,
  };
}
