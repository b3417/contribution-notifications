import { Octokit } from "@octokit/rest"
import { WebhookClient, MessageCreateOptions } from "discord.js"
import { getRepos } from "../lib/getRepos"
import { extractIssueBountyAmount, formatBountyText } from "../lib/issueBounty"

const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN })

const discordWebhook = new WebhookClient({ url: process.env.ISSUES_DISCORD_WEBHOOK_URL || "" })

interface Issue {
  number: number
  title: string
  html_url: string
  user: {
    login: string
  }
  created_at: string
  body?: string | null
  comments?: number
}

async function getRecentIssues(repo: string): Promise<Issue[]> {
  const [owner, repoName] = repo.split("/")
  const sixtyMinutesAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()

  const { data } = await octokit.issues.listForRepo({
    owner,
    repo: repoName,
    state: "open",
    since: sixtyMinutesAgo,
    sort: "created",
    direction: "desc",
  })

  return data.filter((issue) => !issue.pull_request && new Date(issue.created_at) >= new Date(sixtyMinutesAgo)) as Issue[]
}

async function getIssueComments(repo: string, issueNumber: number) {
  const [owner, repoName] = repo.split("/")
  const { data } = await octokit.issues.listComments({
    owner,
    repo: repoName,
    issue_number: issueNumber,
    per_page: 100,
  })

  return data
}

async function notifyDiscord(issues: Issue[], repo: string) {
  if (issues.length === 0) return

  const issueLines = await Promise.all(
    issues.map(async (issue) => {
      const comments = (issue.comments ?? 0) > 0 ? await getIssueComments(repo, issue.number) : []
      const bountyAmount = extractIssueBountyAmount(issue.body, comments)
      const bountySuffix = bountyAmount > 0 ? ` • ${formatBountyText(bountyAmount)}` : ""

      return `• #${issue.number} ${issue.title} by ${issue.user.login}${bountySuffix} - <${issue.html_url}>`
    }),
  )

  const messageContent = `New issues in ${repo}:\n${issueLines.join("\n")}`

  const messageOptions: MessageCreateOptions = {
    content: messageContent,
    allowedMentions: { parse: [] },
  }

  await discordWebhook.send(messageOptions)
}

async function main() {
  const repos = await getRepos()
  const allIssues: { [repo: string]: Issue[] } = {}

  for (const repo of repos) {
    console.log(`Checking issues for ${repo}`)
    const recentIssues = await getRecentIssues(repo)
    if (recentIssues.length > 0) {
      allIssues[repo] = recentIssues
    }
  }

  for (const [repo, issues] of Object.entries(allIssues)) {
    await notifyDiscord(issues, repo)
  }
}

main().catch(console.error)
