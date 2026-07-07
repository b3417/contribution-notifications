export interface IssueComment {
  body?: string | null
  user?: {
    login?: string | null
  } | null
}

const BOUNTY_PATTERNS = [
  /\/bounty\s*\$([0-9,]+(?:\.\d+)?)/i,
  /💎\s*\$([0-9,]+(?:\.\d+)?)\s*bounty/i,
  /\$([0-9,]+(?:\.\d+)?)\s*bounty/i,
]

const parseBountyAmount = (text?: string | null): number => {
  if (!text) return 0

  for (const pattern of BOUNTY_PATTERNS) {
    const match = text.match(pattern)
    if (!match) continue

    const amount = Number.parseFloat(match[1].replaceAll(",", ""))
    if (Number.isFinite(amount) && amount > 0) return amount
  }

  return 0
}

export const formatBountyText = (amount: number): string =>
  `💎 $${amount.toLocaleString("en-US")} bounty`

export const extractIssueBountyAmount = (
  issueBody?: string | null,
  comments: IssueComment[] = [],
): number => {
  const bodyAmount = parseBountyAmount(issueBody)
  if (bodyAmount > 0) return bodyAmount

  const algoraComments = comments.filter((comment) =>
    /algora/i.test(comment.user?.login ?? ""),
  )
  const searchOrder = [...algoraComments, ...comments]

  for (const comment of searchOrder) {
    const commentAmount = parseBountyAmount(comment.body)
    if (commentAmount > 0) return commentAmount
  }

  return 0
}
