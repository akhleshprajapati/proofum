import { fetchWithTimeout, scrubPii } from "@/lib/api-guard";

export interface RepoContext {
  repoName: string;
  defaultBranch: string;
  description: string;
  language: string;
  topics: string[];
  files: string[];
  codePaths: string[];
  manifestSnippet: string;
  sourceSnippets: string;
  readmeSnippet: string;
}

export function parseGitHubUrl(url: string): { owner: string; repo: string } | null {
  const match = url.trim().match(/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/i);
  if (!match) return null;
  const owner = match[1];
  const repo = match[2].replace(/\.git$/i, "");
  if (!repo || owner === "." || owner === ".." || repo === "." || repo === "..") {
    return null;
  }
  return { owner, repo };
}

function githubHeaders() {
  return {
    "User-Agent": "ProofOS-Repo-Explorer",
    Accept: "application/vnd.github+json",
    ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
  };
}

function pickCoreSourceFiles(codePaths: string[]): string[] {
  const codeExt = /\.(ts|tsx|js|jsx|py|go|rs|java|kt|cpp|c|ino|rb|php)$/i;
  const skip = /(test|spec|config|eslint|prettier|tailwind|postcss|next\.config|vite\.config|d\.ts)/i;
  const priority = /(^|\/)(main|index|app|server|page|route|layout|cli|bot|model)\.[^/]+$/i;

  const candidates = codePaths.filter((p) => codeExt.test(p) && !skip.test(p));
  const prioritized = [
    ...candidates.filter((p) => priority.test(p)),
    ...candidates.filter((p) => !priority.test(p)),
  ];
  return prioritized.slice(0, 3);
}

export async function fetchPublicRepoContext(repoUrl: string): Promise<RepoContext> {
  const parsed = parseGitHubUrl(repoUrl);
  if (!parsed) {
    throw new Error("Invalid GitHub URL. Use format: https://github.com/username/repo");
  }

  const headers = githubHeaders();
  const base = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`;
  const repoRes = await fetchWithTimeout(base, { headers }, 10000);

  if (repoRes.status === 404) {
    throw new Error("Repository not found or private. Paste your project notes below instead.");
  }
  if (!repoRes.ok) {
    console.error(`GitHub repo fetch failed (${repoRes.status}) for ${parsed.owner}/${parsed.repo}`);
    throw new Error("GitHub API rate limit or network error. Paste project notes manually.");
  }

  const repoData = await repoRes.json();
  const defaultBranch = typeof repoData.default_branch === "string" ? repoData.default_branch : "main";

  const [contentsRes, readmeRes, treeRes] = await Promise.all([
    fetchWithTimeout(`${base}/contents`, { headers }, 10000).catch(() => null),
    fetchWithTimeout(`${base}/readme`, { headers }, 10000).catch(() => null),
    fetchWithTimeout(
      `${base}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`,
      { headers },
      10000
    ).catch(() => null),
  ]);

  let files: string[] = [];
  if (contentsRes && contentsRes.ok) {
    const list = await contentsRes.json();
    if (Array.isArray(list)) {
      files = list
        .slice(0, 30)
        .map((item: { name?: string; type?: string }) =>
          item.type === "dir" ? `${item.name}/` : String(item.name || "")
        )
        .filter(Boolean);
    }
  }

  let codePaths: string[] = [];
  if (treeRes && treeRes.ok) {
    const treeJson = await treeRes.json();
    if (Array.isArray(treeJson?.tree)) {
      const ignored = /^(node_modules|\.git|\.next|dist|build|coverage|__pycache__|\.venv|vendor)\//i;
      codePaths = treeJson.tree
        .filter(
          (item: { path?: unknown; type?: unknown }) =>
            item?.type === "blob" &&
            typeof item?.path === "string" &&
            !ignored.test(item.path)
        )
        .map((item: { path: string }) => item.path)
        .slice(0, 40);
    }
  }

  const manifestCandidates = [
    "package.json",
    "requirements.txt",
    "pyproject.toml",
    "Cargo.toml",
    "go.mod",
    "pom.xml",
    "build.gradle",
    "Dockerfile",
  ];
  const rootFileSet = new Set(files);
  const foundManifests = manifestCandidates.filter((name) => rootFileSet.has(name)).slice(0, 2);
  const coreSources = pickCoreSourceFiles(codePaths);

  const [manifestResponses, sourceResponses] = await Promise.all([
    Promise.all(
      foundManifests.map((fileName) =>
        fetchWithTimeout(`${base}/contents/${encodeURIComponent(fileName)}`, { headers }, 8000)
          .then(async (res) => (res.ok ? { fileName, json: await res.json() } : null))
          .catch(() => null)
      )
    ),
    Promise.all(
      coreSources.map((filePath) => {
        const encodedPath = filePath.split("/").map(encodeURIComponent).join("/");
        return fetchWithTimeout(`${base}/contents/${encodedPath}`, { headers }, 8000)
          .then(async (res) => (res.ok ? { filePath, json: await res.json() } : null))
          .catch(() => null);
      })
    ),
  ]);

  const manifestChunks: string[] = [];
  for (const entry of manifestResponses) {
    if (entry && typeof entry.json?.content === "string") {
      const decoded = Buffer.from(entry.json.content, "base64").toString("utf-8").slice(0, 1400);
      manifestChunks.push(`--- ${entry.fileName} ---\n${scrubPii(decoded)}`);
    }
  }

  const sourceChunks: string[] = [];
  for (const entry of sourceResponses) {
    if (entry && typeof entry.json?.content === "string") {
      const decoded = Buffer.from(entry.json.content, "base64").toString("utf-8").slice(0, 1200);
      sourceChunks.push(`--- ${entry.filePath} ---\n${scrubPii(decoded)}`);
    }
  }

  let readmeSnippet = "";
  if (readmeRes && readmeRes.ok) {
    const readmeJson = await readmeRes.json();
    if (typeof readmeJson?.content === "string") {
      readmeSnippet = scrubPii(
        Buffer.from(readmeJson.content, "base64").toString("utf-8").slice(0, 2200)
      );
    }
  }

  return {
    repoName: repoData.full_name || `${parsed.owner}/${parsed.repo}`,
    defaultBranch,
    description: repoData.description || "No description provided",
    language: repoData.language || "Mixed",
    topics: Array.isArray(repoData.topics) ? repoData.topics : [],
    files,
    codePaths,
    manifestSnippet: manifestChunks.join("\n\n"),
    sourceSnippets: sourceChunks.join("\n\n"),
    readmeSnippet: readmeSnippet || "No README found.",
  };
}

export async function fetchSingleRepoFile(repoUrl: string, filePath: string): Promise<string> {
  const parsed = parseGitHubUrl(repoUrl);
  if (!parsed) {
    throw new Error("Invalid GitHub URL.");
  }

  const cleanPath = filePath.trim().replace(/^\/+/, "");
  if (!cleanPath || cleanPath.includes("..") || cleanPath.length > 260) {
    throw new Error("Invalid file path.");
  }

  const encodedPath = cleanPath.split("/").map(encodeURIComponent).join("/");
  const url = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/contents/${encodedPath}`;
  const res = await fetchWithTimeout(url, { headers: githubHeaders() }, 10000);

  if (!res.ok) {
    throw new Error(`Could not load ${cleanPath} from GitHub (status ${res.status}).`);
  }

  const json = await res.json();
  if (typeof json?.content !== "string") {
    throw new Error(`${cleanPath} is not a readable text file.`);
  }

  return scrubPii(Buffer.from(json.content, "base64").toString("utf-8").slice(0, 5000));
}
