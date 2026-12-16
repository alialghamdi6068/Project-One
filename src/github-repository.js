const REPOSITORY = "alialghamdi6068/Project-One";
const BRANCH = "main";
const MAX_CONTENT_BYTES = 60000;
const ALLOWED_ROOTS = new Set(["src", "plugins", "test"]);
const PROTECTED_PATHS = new Set([
  "src/index.js",
  "src/bot-access.js",
  "src/file-manager.js",
  "src/owner-tools.js",
  "src/github-repository.js",
  "src/commands.js",
  "config.js",
  "config.example.js",
  "package.json",
  "package-lock.json"
]);

export function validateRepositoryWrite(input) {
  const value = String(input ?? "").trim().replace(/\\/g, "/");
  if (!value || value.includes("\0") || value.startsWith("/") || /^[a-zA-Z]:/.test(value)) {
    throw new Error("Repository path is invalid.");
  }
  const parts = value.split("/");
  if (parts.some(part => !part || part === "." || part === ".." || part.startsWith("."))) {
    throw new Error("Repository path is not allowed.");
  }
  if (parts.length < 2 || !ALLOWED_ROOTS.has(parts[0])) {
    if (value === "README.md") return value;
    throw new Error("Writes are limited to src/, plugins/, test/, and README.md.");
  }
  if (PROTECTED_PATHS.has(value) || /(^|\/)(?:\.github|node_modules|data|secrets?)(\/|$)/i.test(value)) {
    throw new Error("This repository path is protected from AI edits.");
  }
  if (!/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/.test(value)) {
    throw new Error("Repository path contains unsupported characters.");
  }
  return value;
}

export async function writeRepositoryFile({
  token,
  path,
  content,
  commitMessage = "chore: owner-authorized ASTRO update",
  authorizedUserId,
  fetchImpl = fetch
}) {
  if (String(authorizedUserId ?? "") !== "1293157778030071920") {
    throw new Error("Only the verified Bot Owner can authorize repository edits.");
  }
  const secret = String(token ?? "").trim();
  if (!secret || secret === "PUT_GITHUB_TOKEN_HERE") {
    throw new Error("GitHub token is not configured. Set ASTRO_GITHUB_TOKEN on the host.");
  }
  const safePath = validateRepositoryWrite(path);
  const source = String(content ?? "");
  const bytes = Buffer.byteLength(source, "utf8");
  if (!source.trim()) throw new Error("Repository file content cannot be empty.");
  if (bytes > MAX_CONTENT_BYTES) throw new Error("Repository file content exceeds 60,000 bytes.");

  const encodedPath = safePath.split("/").map(encodeURIComponent).join("/");
  const url = "https://api.github.com/repos/" + REPOSITORY + "/contents/" + encodedPath;
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: "Bearer " + secret,
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json"
  };
  let sha;
  const existing = await fetchImpl(url, { method: "GET", headers, signal: AbortSignal.timeout(15000) });
  if (existing.ok) {
    const file = await existing.json();
    if (file.type !== "file" || typeof file.sha !== "string") throw new Error("GitHub did not return a regular file.");
    sha = file.sha;
  } else if (existing.status !== 404) {
    throw new Error("GitHub read failed with HTTP " + existing.status + ".");
  }

  const response = await fetchImpl(url, {
    method: "PUT",
    headers,
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      message: String(commitMessage || "chore: owner-authorized ASTRO update").slice(0, 120),
      content: Buffer.from(source, "utf8").toString("base64"),
      branch: BRANCH,
      ...(sha ? { sha } : {})
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = String(result.message || "Unknown GitHub API error").slice(0, 220);
    throw new Error("GitHub write failed with HTTP " + response.status + ": " + message);
  }
  return {
    path: safePath,
    branch: BRANCH,
    action: sha ? "updated" : "created",
    commitSha: result.commit?.sha ?? null,
    htmlUrl: result.content?.html_url ?? null
  };
}
