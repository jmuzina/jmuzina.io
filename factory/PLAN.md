# A ticket factory for jmuzina.io

A proposal. Nothing here is built. It adapts the factory in the `starport` repo.

## What the `starport` factory does

`factory/run.sh` works through `tickets/ready/` with nobody watching:

1. A fresh headless `claude -p` takes one ticket, in a separate clone with no remote and no
   network.
2. The script runs the checks.
3. A second Claude reviews the change and can't edit it. A failed review gets one retry.
4. A pass becomes one commit on a `night/` branch. Anything else parks the ticket with a
   question.
5. `factory/take.sh` cherry-picks the night's commits into your checkout.

It also proves its fence before each run (`preflight.sh`), waits out usage limits, records
costs and tests itself with a fake `claude`. Its own log: 28 tries, 17 done, 11 parked,
about $84 by Claude Code's estimate.

## What carries over

| Piece                                        | Here                                                  |
| -------------------------------------------- | ----------------------------------------------------- |
| Queue, report, parking, costs, limit waiting | Copy. Start from `dev`, not `main`                    |
| `take.sh`, `watch.py`, `transcript.py`       | Copy. Drop the Godot probes                           |
| Ticket template                              | Copy, plus a `Screenshots:` line                      |
| Worker settings                              | Copy, and also deny `package.json`, lockfile, CI      |
| `check.sh` and `checks.sb`                   | Replace with a container                              |
| Worker and reviewer prompts                  | Rewrite. The reviewer follows the `code-review` skill |

The worker runs with `--restricted`, which ignores project settings. That matters:
`.claude/settings.json` here runs `pnpm test` outside the sandbox, which an unattended
worker must not get.

## The difference: checks need browsers

The `starport` worker runs every check itself, because headless Godot works inside Seatbelt.
Chromium and WebKit don't (see `AGENTS.md`). So the checks split in two.

**The worker**, in Seatbelt, runs `check`, `lint`, `test:unit`, `build` and `lint:build`.
On `dev` these pass sandboxed in about 35 seconds. That was measured in an interactive
session's sandbox, not yet with the factory's settings.

**The script** then runs everything, including component, e2e and visual tests, in the
Playwright image with `--network none`. Localhost still works inside the container.

- `setup.sh` builds the image while online: dependencies, Node 26.10, Vale and ShellCheck
  at the versions CI pins. It rebuilds when the lockfile changes. Workers can't change the
  lockfile.
- Component and e2e tests can run natively on arm64. Visual tests stay on amd64 to match CI.
- A container with no network also fences code Claude just wrote, so `checks.sb` isn't
  needed.

Because the worker never sees a browser test run, **a failed check must go back to the same
session for its one retry.** `starport` parks on the first failed check.

## Screenshots

`AGENTS.md` lets baselines in only after you've approved the diff. Proposed:

- A ticket names the pages whose screenshots may change. The default is none.
- A diff on any other page is a failed check.
- An expected diff puts the new baselines in their own commit in the factory's clone, marked
  unapproved. `take.sh` leaves it out unless you say you've looked at the report.

This needs your OK: it's an agent committing baselines you haven't seen, although only in a
clone that can't push.

## Tickets that suit this repo

- **Good:** accessibility fixes, inline script and component behavior, gaps in e2e
  coverage, feed, sitemap and SEO logic.
- **Park or don't queue:** posts and copy, visual design, new dependencies, CI, deploys,
  analytics.

## One gate worth adding

"Mutation-check every new test" is a rule here, and the worker can't do it for browser
tests. The script can do a coarse version: run the new tests against the old code and
require a failure.

## Order of work

1. **One offline command for the whole suite** (`factory/check.sh` and its Dockerfile).
   It settles the only real unknown and is useful without the rest. You have to run it,
   because agents can't reach Docker.
2. **The run loop**, settings, prompts, preflight and tests.
3. **The screenshot and new-test gates.**

Step 2 is most of the roughly 1,600 lines in `starport`. It pays off only if you queue several
tickets at a time. Copy first. Share code between the repos only if both keep changing it.

## Fix first

The CI run for `dev` at `c733928` fails its visual job, so every ticket would fail too.

- `/privacy` got taller and its baselines weren't updated.
- The step that regenerates baselines also fails: Vite finds a preview server still running
  from the first test run and won't start another. The `visual-baselines` artifact from
  that run therefore holds the old screenshots.
