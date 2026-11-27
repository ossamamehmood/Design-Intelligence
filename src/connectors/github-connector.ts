import type { DIConfig } from '../config.js';

const GITHUB_API = 'https://api.github.com';

export interface GitHubRepoSummary {
  name: string;
  fullName: string;
  htmlUrl: string;
  description: string | null;
  language: string | null;
  private: boolean;
  updatedAt: string;
  topics: string[];
}

export class GitHubConnector {
  private config: DIConfig;

  constructor(config: DIConfig) {
    this.config = config;
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'design-intelligence-cli',
    };
    if (this.config.githubToken) {
      h.Authorization = `Bearer ${this.config.githubToken}`;
    }
    return h;
  }

  async listUserRepos(username: string, perPage = 50): Promise<GitHubRepoSummary[]> {
    const res = await fetch(`${GITHUB_API}/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=${perPage}`, {
      headers: this.headers(),
    });
    if (!res.ok) {
      throw new Error(`GitHub API error (${res.status}): ${await res.text()}`);
    }
    const raw = (await res.json()) as Array<{
      name: string;
      full_name: string;
      html_url: string;
      description: string | null;
      language: string | null;
      private: boolean;
      updated_at: string;
      topics?: string[];
    }>;

    return raw.map((r) => ({
      name: r.name,
      fullName: r.full_name,
      htmlUrl: r.html_url,
      description: r.description,
      language: r.language,
      private: r.private,
      updatedAt: r.updated_at,
      topics: r.topics ?? [],
    }));
  }

  async getRepoFile(owner: string, repo: string, filePath: string): Promise<string> {
    const res = await fetch(
      `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${filePath}`,
      { headers: this.headers() }
    );
    if (!res.ok) {
      throw new Error(`GitHub file fetch failed (${res.status}) for ${owner}/${repo}/${filePath}`);
    }
    const data = (await res.json()) as { content?: string; encoding?: string };
    if (data.content && data.encoding === 'base64') {
      return Buffer.from(data.content, 'base64').toString('utf8');
    }
    return JSON.stringify(data);
  }
}
