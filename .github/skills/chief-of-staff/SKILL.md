---
name: chief-of-staff
description: Catch Julie up on jmuzina.io when she comes back to it. Surveys open pull requests, CI, Dependabot, branches and worktrees, then reports the decisions waiting on her and a ready-to-run brief for each task an agent can take. Given an idea for new work, also checks it against work in flight and writes its brief. Use only when Julie asks for it. Doesn't edit files, commit, push or write to GitHub.
disable-model-invocation: true
---

# Chief of staff

Julie works on the site when she has time, not on a schedule. This skill catches her up when
she asks: what's open, what changed since she was last here, what needs her and what an agent
could take. If she names an idea for new work, it also runs intake on it (step 5). Run it only
when she asks. Never set it up on a schedule or a loop.

[AGENTS.md](../../../AGENTS.md) is the source of truth. If the two disagree, AGENTS.md wins.

## Rules

- **Read only.** Don't edit files, commit, push, or write to GitHub (comments, labels,
  reruns, issues). Use the read-only `gh` commands that `.claude/settings.json` allows, and
  skip `gh api`.
- **Dispatch, don't do.** Each task goes to a worker with a brief. Don't check out branches,
  run the test suite or read diffs in this session. Keep summaries, not diffs, so the session
  stays small.
- **Leave Julie's decisions to Julie.** Merging, pushing, new dependencies, CSR on a route,
  accepting visual baselines, removing worktrees and published copy are hers. List them with
  your recommendation; never act on them.
- **A worker's report is a claim.** Before you tell Julie a task is done, read its branch diff
  and its check results.

## 1. Find the last visit

There is no stored state. The later of Julie's newest commit on the shared branches and her
newest pull request merge stands in for her last visit:

```bash
git fetch origin
git log origin/dev origin/main -1 --author='Julie Mu' --format='%cs %h %s'
gh pr list --state merged --limit 20 --json number,title,mergedAt,mergedBy --jq '[.[] | select(.mergedBy.login == "jmuzina")] | max_by(.mergedAt) | "\(.mergedAt[:10]) #\(.number) \(.title)"'
```

`git fetch` runs outside the sandbox, so call it alone. `Julie Mu` matches both spellings of
her name in the history (`Muzina` and `Mužina`). Merges count because Dependabot's commits
have their own author, so merging them leaves no commit of hers. This is a guess: tell Julie
the date you used, so she can correct it.

## 2. Survey

```bash
gh pr list --state open --json number,title,author,headRefName,isDraft,updatedAt,mergeable,statusCheckRollup --jq '.[] | {number, title, author: .author.login, headRefName, isDraft, updatedAt, mergeable, notPassing: [.statusCheckRollup[] | select(.conclusion != "SUCCESS" and .conclusion != "SKIPPED" and .conclusion != "NEUTRAL") | "\(.name): \(.conclusion // .status)"]}'
gh pr list --state merged --search "merged:>=<last visit date>" --json number,title,mergedAt
gh run list --workflow ci.yml --branch dev --limit 5
gh run list --workflow ci.yml --branch main --limit 5
gh issue list --state open
git log --oneline origin/main..origin/dev
git worktree list
git for-each-ref refs/heads --format='%(refname:short) %(committerdate:short) %(upstream:short) %(upstream:track)'
```

For each worktree under `.claude/worktrees/`, note its branch, whether that branch is merged
into `origin/dev`, and whether it has uncommitted changes (`git -C <path> status --short`).

A local branch `ahead` of its upstream has unpushed work, and `[gone]` means its remote
branch was deleted, usually after a merge. Unpushed commits on a pull request's branch mean
someone already started on it.

If the harness can list other sessions (Claude Code's desktop app can), check them. A branch
or pull request another session is working on is waiting, not a task to delegate.

Dependabot opens one weekly pull request for the minor and patch group, and a separate one for
each major update (`.github/dependabot.yml`). A failed `visual` job uploads `visual-diff` and
`visual-baselines` artifacts. Only Julie can accept new baselines, after she reads the diff.

## 3. Sort

Put every item in one group:

- **Needs Julie:** a decision AGENTS.md reserves for her, or one the evidence can't settle. A
  pull request that passes its checks and a worker has verified goes here: merging is hers.
  A Dependabot pull request whose CI passed in full (build, test and visual) needs no
  worker, since CI already ran every check a worker would. Commits on `origin/dev` that
  aren't on `origin/main` also go here: releasing is hers.
- **Can delegate:** work an agent can do in a worktree and report on. For example: verify a
  Dependabot pull request, find why a run failed, or review a pull request with the
  [code-review](../code-review/SKILL.md) skill.
- **Waiting:** CI still running, or a worker still working.
- **Stale:** a worktree whose branch is merged, or a branch or pull request with no activity
  since before the last visit. Removing or closing it is Julie's call.
- **Backlog:** open issues. Most are content in Julie's voice, which is hers to write, so
  list them without proposing work.

Green runs and merged pull requests need nothing. They go in one line of the report.

## 4. Brief the workers

Write one brief per item you can delegate. A worker starts with none of this session's
context, so the brief must stand alone:

- **Goal:** what the task is and what done means.
- **Base:** the branch to start from, such as `origin/<pull request branch>`. The worker makes a
  built-in worktree and resets it to that branch, as the Git section of AGENTS.md says.
- **Steps:** what to run or read. For a pull request: the checks in AGENTS.md "Verify, then
  report", then the code-review skill. For a failed run: `gh run view <id> --log-failed`.
- **Limits:** no push, no merge, no GitHub writes, no baseline updates. A worker that changes
  code commits unsigned on its own branch, as AGENTS.md says.
- **Report:** check results with output, visual diffs, and any friction it hit.

If the harness can offer a session that Julie starts herself (Claude Code's desktop app can),
offer one per brief. Otherwise put the briefs in the report for her to paste. Never start a
worker yourself.

## 5. Intake

Only when Julie names an idea for new work. Intake places the idea among the work in flight
and hands it off. It doesn't design the change: the approach is Julie's, and the worker asks
her for it before building.

1. **Restate it** in one line. If the scope is unclear, ask Julie rather than guess.
2. **Match an issue** from the survey, if one covers it.
3. **Check overlap.** For each branch, pull request or session in flight, list its files with
   `git diff --name-only origin/dev...<branch>` and compare them with the areas the idea will
   likely touch (for example `src/routes/blog/` for a post, `package.json` for a dependency).
   Name each overlap and what it means: a likely conflict, or a change the idea should build
   on.
4. **Pick the base and the order:** `origin/dev` by default, an in-flight branch the idea
   depends on, or wait until a pull request lands. Say why.
5. **Write the brief** as step 4 describes, plus the skills to use where the harness has
   them: advance-change to build it, then the [code-review](../code-review/SKILL.md) skill
   before merging.

## 6. Report

Lead with the decisions, and keep it short enough to read in two minutes:

1. **Last visit:** the date and commit you used.
2. **New work:** when Julie named an idea, its overlaps, base and order, and its brief.
3. **Decisions for you:** each with its evidence, your recommendation, and what happens if
   she waits.
4. **Ready to delegate:** one line per brief, with its session or its text.
5. **Waiting, stale and backlog.**
6. **Landed since your last visit:** one line.
7. **Friction:** anything in the repo, its docs or this skill that got in the way or
   contradicted itself. Omit it when there's none.
8. **Where stored state would have helped:** this skill keeps no state on purpose, and Julie
   wants to know when that costs something, so she can decide when to add it. Name concrete
   cases: an item she already set aside that came back, a last-visit date that was wrong, an
   earlier worker's result you couldn't find, or work in progress you couldn't tell apart from
   abandoned work. Omit it when there's none.
