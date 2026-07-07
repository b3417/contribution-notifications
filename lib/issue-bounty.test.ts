import { describe, expect, test } from "bun:test"
import { extractIssueBountyAmount, formatBountyText } from "./issueBounty"

describe("issue bounty parsing", () => {
  test("parses bounty from issue body", () => {
    expect(extractIssueBountyAmount("Please fix this\n\n/bounty $75")).toBe(75)
  })

  test("prefers algora bot comments", () => {
    const amount = extractIssueBountyAmount("", [
      {
        body: "💎 $1 bounty • placeholder",
        user: { login: "algora-pbc[bot]" },
      },
      {
        body: "$99 bounty",
        user: { login: "someone-else" },
      },
    ])

    expect(amount).toBe(1)
  })

  test("falls back to any comment when no algora comment exists", () => {
    expect(
      extractIssueBountyAmount("", [
        {
          body: "This issue has a $25 bounty",
          user: { login: "helper" },
        },
      ]),
    ).toBe(25)
  })

  test("returns zero when no bounty exists", () => {
    expect(extractIssueBountyAmount("No bounty here", [])).toBe(0)
  })

  test("formats bounty text", () => {
    expect(formatBountyText(1000)).toBe("💎 $1,000 bounty")
  })
})

