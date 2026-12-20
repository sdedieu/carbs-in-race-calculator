# Issue tracker: Jira

Issues and specs for this repo live in Jira, project **KAN** ("AppStrophe team") on
`appstrophe.atlassian.net`. The code lives on GitHub (`sdedieu/carbs-in-race-calculator`), but
GitHub Issues are not used. Use the Atlassian MCP connector for every operation, with
`cloudId` `be98f84d-551c-433b-8a12-f74ab717404a` as a top-level argument.

## Conventions

- **Create an issue**: `createJiraIssue` with `projectKey: "KAN"`, issue type `Story` (feature),
  `Bug` or `Task`, and the label `carbs-calculator` so issues of this app stay filterable. Add a
  feature label too when one exists (e.g. `recipes`).
- **Read an issue**: `getJiraIssue` with the key (e.g. `KAN-4`), then `listJiraIssueComments` for
  the discussion.
- **List issues**: `searchJiraIssuesUsingJql`, e.g.
  `project = KAN AND labels = carbs-calculator AND statusCategory != Done ORDER BY created DESC`,
  adding `AND labels = <triage-label>` to filter by triage role.
- **Make an issue a child of a parent**: set the parent field on the child (a Story or Task under
  an Epic). Without an Epic, put `Part of KAN-<n>` at the top of the child description.
- **Blocking**: a Jira issue link of type **Blocks** (`KAN-<blocker>` blocks `KAN-<child>`); find
  the link operation with `discover` if it is not a primary tool. Without links, put
  `Blocked by: KAN-<n>, KAN-<n>` at the top of the child description. A ticket is unblocked when
  every blocker is Done.
- **Comment on an issue**: `addOrEditJiraIssueComment`.
- **Apply / remove labels**: `editJiraIssue` on the `labels` field (send the full new list). Jira
  creates a label the first time it is used.
- **Close**: post the explanation as a comment, then `transitionJiraIssue` to Done (read the
  available transitions first). For a won't-fix, apply `wontfix` before closing.

File issues only into project KAN.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Pull requests live on GitHub and are not part of the Jira
triage queue. Set to `yes` only if external GitHub PRs should be triaged as requests.)_

## When a skill says "publish to the issue tracker"

Create a Jira issue in KAN as in **Create an issue** above.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above. Branch names and commit messages carry the key (e.g.
`feat/KAN-4-recipes`, `... (KAN-4)`).

## Wayfinding operations

Used by `/matt-wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: an Epic in KAN labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog
  description.
- **Child ticket**: a Story or Task whose parent is the map Epic. Labels: `wayfinder:<type>`
  (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the driving
  dev.
- **Blocking**: see **Blocking** under Conventions.
- **Frontier query**: `searchJiraIssuesUsingJql` with
  `parent = KAN-<map> AND statusCategory != Done AND assignee IS EMPTY ORDER BY rank`, then drop
  any ticket with an open blocker; the first remaining wins.
- **Claim**: assign the ticket to the current user (`atlassianUserInfo` gives the accountId), the
  session's first write.
- **Resolve**: comment the answer, transition to Done, then add a context pointer (gist + link)
  under the map's `## Decisions so far` heading.
