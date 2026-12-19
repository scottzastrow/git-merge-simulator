# Changelog

Notable project changes are documented here. Dates use the project activity dates recorded in the academic submission and portfolio development log.

## v1.2.0 — Architectural Refactor

- Separate the HTML interface, CSS presentation, and JavaScript simulator into `index.html`, `css/styles.css`, and `js/simulator.js`.
- Preserve offline `file://` execution and GitHub Pages hosting through relative resource paths.
- Keep behavior, test expectations, and visual design unchanged.
- Separate the root HTML, application styles, and simulator logic/tests without adding build tooling or runtime dependencies.
- Suppress the browser's implicit missing-favicon request using an inline data URI, with no external asset or visual change.

## v1.1.0 — Portfolio Enhancements

**Released:** December 19, 2026

- Replace redundant repeated merge commits with an **Already up to date.** response when the feature tip is already included in main.
- Recalculate the common ancestor for later feature commits and preserve changes on both branches.
- Protect pending conflicts and partially edited resolution drafts from another merge attempt; block branch switching while a conflict is pending.
- Block merges that could discard uncommitted changes.
- Add nine merge-state regression checks while preserving the original seven merge scenarios and four UI checks.
- Add quick-start guidance and rewrite the README for a public portfolio audience.
- Remove the unrelated local Java starter and compiled output; retain local IntelliJ configuration and exclude IDE metadata from publication.
- Deploy the root-level standalone page to GitHub Pages from `main` at `/`: <https://scottzastrow.github.io/git-merge-simulator/>.

## v1.0.0 — Original Academic Submission

**Released:** December 19, 2026
**Baseline commit:** `0f9efa1f98c3983a6db6a79beedda9cf8b37b6d7`

- Publish the standalone Git Branching and Merge Conflict Simulator as a single `index.html` page.
- Provide simulated main and feature branches, editable files, commits, a visual commit history, three-way merging, conflict markers, manual resolution, reset, and in-page tests.
- Record the original academic README, test results, and agent development transcript.
- Preserve the original submission ZIP locally; it is not included in the repository.
