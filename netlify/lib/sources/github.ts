import { z } from 'zod'
import type { FactItem, SourceFacts } from '../../../src/lib/types.ts'
import { title } from './feed.ts'
import { fetchJson, UpstreamError } from './http.ts'
import { collected, inPeriod, PERIOD_START, periodEnd } from '../coverage.ts'
const repoSchema = z.object({ description: z.string().nullable().optional(), language: z.string().nullable().optional(), name: z.string().regex(/^[\w.-]+$/), fork: z.boolean(), private: z.boolean(), pushed_at: z.string().nullable(), created_at: z.string().optional(), size: z.number().optional() })
const commitSchema = z.object({ sha: z.string(), commit: z.object({ committer: z.object({ date: z.string() }) }) })
export async function github(username: string, signal: AbortSignal): Promise<SourceFacts> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  const base = 'https://api.github.com'
  const repos: z.infer<typeof repoSchema>[] = []
  let enumerationComplete = false, started = false
  // Operational budgets are not annual totals: hitting any budget means partial.
  try {
    for (let page = 1; page <= 100 && !signal.aborted; page++) {
      const batch = z.array(repoSchema).parse(await fetchJson(`${base}/users/${username}/repos?type=owner&sort=full_name&per_page=100&page=${page}`, signal, headers))
      started = true
      repos.push(...batch.filter(r => !r.fork && !r.private))
      if (batch.length < 100) { enumerationComplete = true; break }
    }
  } catch { if (!started) throw new Error('Repository list unavailable') }
  // A latest push after 2026 must not hide a repo with activity during 2026.
  const candidates = [...new Map(repos.map(r => [r.name, r])).values()].filter(r =>
    r.pushed_at && new Date(r.pushed_at).getTime() >= Date.parse(PERIOD_START) && (!r.created_at || new Date(r.created_at).getTime() <= Date.parse(periodEnd())))
  const items: FactItem[] = []
  const monthlyCounts: Record<string, number> = {}
  const commits = { count: 0, reposChecked: 0, reposFailed: 0, truncated: false }
  let next = 0
  async function worker() {
    while (next < candidates.length) {
      const repo = candidates[next++]
      let complete = false
      const seen = new Set<string>()
      let latest: string | null = null
      try {
        for (let page = 1; page <= 100 && !signal.aborted; page++) {
          const batch = z.array(commitSchema).parse(await fetchJson(`${base}/repos/${username}/${encodeURIComponent(repo.name)}/commits?author=${username}&since=${PERIOD_START}&until=${periodEnd()}&per_page=100&page=${page}`, signal, headers))
          for (const commit of batch) {
            const date = inPeriod(commit.commit.committer.date)
            if (date && !seen.has(commit.sha)) { seen.add(commit.sha); monthlyCounts[date.slice(0, 7)] = (monthlyCounts[date.slice(0, 7)] ?? 0) + 1; if (!latest || date > latest) latest = date }
          }
          if (batch.length < 100) { complete = true; break }
        }
      } catch (error) {
        // GitHub's documented empty-repository response; no commit history exists.
        if (error instanceof UpstreamError && error.emptyRepository && seen.size === 0) complete = true
      }
      commits.count += seen.size
      if (complete) commits.reposChecked++; else commits.reposFailed++
      if (latest) items.push({ id: `github:${username}/${repo.name}`, title: title(repo.name), ...(repo.description ? { description: title(repo.description) } : {}), ...(repo.language ? { language: title(repo.language) } : {}), date: latest, url: `https://github.com/${username}/${repo.name}` })
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, candidates.length) }, worker))
  const complete = enumerationComplete && commits.reposFailed === 0
  commits.truncated = !complete
  return { ...collected('github', items, complete, 'owned public non-fork repositories with your default-branch commits in the requested period', 'github-paginated',
    `${complete ? 'All repository and commit pages were read.' : 'A timeout, API limit, failed page, or collection budget stopped verification; counts are lower bounds.'} Private repositories, organization-owned repositories, other branches, and the contribution calendar are outside this scope.`), commits, monthlyCounts, monthlyMeasure: 'commits' }
}
