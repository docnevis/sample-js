---
module: .github/
files: 2
source: aa6e5760fa9e30ac
generated_by: DocNevis (claude-haiku-5-5)
---

# .github/

## Purpose

GitHub Actions workflow that runs the docnevis/docnevis action to check documentation on pull requests and to open or update a documentation-fix pull request after pushes to main.

## Key files

- `.github/workflows/docs.yml`: Defines the Docs workflow, its triggers, workflow-level permissions, a concurrency group, the docnevis job, the docnevis/docnevis@v0.1.0 action inputs (mode, fail-on) and env (ANTHROPIC_API_KEY).
- `.github/dependabot.yml`: Weekly Dependabot config for the github-actions ecosystem. Opens a pull request when an Action this repository uses (such as docnevis/docnevis) has a new release.

## Public surface

- Workflow name: Docs
- Triggers: pull_request (all PRs) and push to branch main
- Concurrency group: docs-${{ github.ref }}, cancel-in-progress only for pull_request events
- Job id: docnevis (runs on ubuntu-latest)
- Action: docnevis/docnevis@v0.1.0 with inputs mode and fail-on
- Secrets read: ANTHROPIC_API_KEY
- Permissions: contents: write, pull-requests: write
- Checkout: actions/checkout@v7 with fetch-depth: 0

## How it works

The workflow runs on every pull request and on pushes to main. Runs are serialised per ref through the concurrency group docs-${{ github.ref }}: on pull_request events a newer run cancels the one in progress, while on push events a newer run waits and replaces an older waiting run. It checks out the repo with fetch-depth 0 so the action can compare a pull request against its base. The mode and fail-on inputs are chosen from github.event_name: on pull_request events, mode is report and fail-on is any, so the run fails when docs need attention; on push events, mode is pr and fail-on is never, so the action opens or updates a pull request with doc fixes instead of failing. The action authenticates to the API with ANTHROPIC_API_KEY from repository secrets. This file passes no docs repository or docs token to the action.

## Watch out for

- Keep fetch-depth: 0 on checkout. Without full history, the comparison between a pull request and its base does not work.
- mode and fail-on depend on github.event_name. Changing the trigger list or the event logic changes whether a run reports, fails, or opens a PR.
- The concurrency group keys on github.ref, and cancel-in-progress is tied to pull_request. Changing either changes whether a push run can cancel or be cancelled, and whether pull request runs on the same branch interfere with each other.
- The write permissions are declared at workflow level. The file does not show which token the action uses to write to other repositories, so narrow or extend permissions with care.
- The workflow relies on the ANTHROPIC_API_KEY repository secret existing. Without it the action cannot call the API.
- docnevis/docnevis is pinned to @v0.1.0, so action behaviour can change without any change in this repo. Pinning to a full commit SHA is a separate decision.
- Version pins such as actions/checkout@v7 are copied as written. Check them before editing. Dependabot (`.github/dependabot.yml`) opens pull requests that bump these pins, so they can change through those PRs as well as by hand.
