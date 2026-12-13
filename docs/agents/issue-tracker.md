# GitHub Issues

Use `gh` in this repo for issues and specs. Before the first issue
creation of each session, verify that `gh repo view --json nameWithOwner`
returns `Jbmanllr/themattic`. Ask before filing elsewhere.

**PRs as a request surface: no.**

- Publish with `gh issue create`. Fetch with
  `gh issue view <n> --json number,title,body,labels,comments`.
- List open tickets with `gh issue list --state open`.
- Use `gh issue edit` to add or remove labels.
- Explain the resolution with `gh issue comment` before `gh issue close`.
- Use GitHub sub-issues and native blocking dependencies. If unavailable,
  record `Part of #<parent>` and `Blocked by: #<n>` in the child body.
  A ticket is unblocked when all blockers are closed.

## Wayfinder

Use a `wayfinder:map` issue with `wayfinder:<type>` children.
If sub-issues are unavailable, list children in the map's task list.
Claim the first open, unassigned, unblocked child in map order with
`gh issue edit <n> --add-assignee @me`. After resolving it, add a
summary and link under `## Decisions so far` in the map.
