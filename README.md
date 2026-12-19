# Git Merge Simulator

An interactive educational tool for exploring Git branches, three-way merges, merge conflicts, and manual conflict resolution. Work through simulated edits and watch branch tips and commit history change as you merge.

## Live Demo

Live demo: <https://scottzastrow.github.io/git-merge-simulator/>

The site is deployed from the `main` branch at the repository root.

## Features

- Create and switch between `main` and `feature` branches.
- Edit simulated source files and commit changes independently.
- Visualize commits, branch divergence, and both parents of merge commits.
- Automatically merge independent and identical edits.
- Detect conflicting edits and resolve them before creating a merge commit.
- Preserve in-progress conflict-resolution drafts if another merge is attempted.
- Block merges that could discard uncommitted working-tree edits.
- Report **Already up to date.** when the feature tip is already included in `main`, without creating a redundant merge commit.
- Merge later feature commits using the current common ancestor while retaining changes already on `main`.
- Run built-in merge and state regression checks.
- Reset the simulation to its initial state.

## Getting Started

Open `index.html` directly in a modern browser with the `css` and `js` directories beside it. No installation, compilation, server, or external dependencies are required. The same root page and relative resources are served by GitHub Pages at <https://scottzastrow.github.io/git-merge-simulator/>.

### Project Structure

- `index.html` contains the page structure and interface elements.
- `css/styles.css` contains all presentation, layout, colors, and responsive styles.
- `js/simulator.js` contains simulator logic, state, event handling, commit graph rendering, and built-in tests.

The page loads `./css/styles.css` and `./js/simulator.js` using relative paths, so the project works offline when opened locally as well as on static hosting.

## Interactive Walkthrough

1. Select **Reset Simulation**.
2. Select **Create feature branch**. The simulator switches to `feature`.
3. In the `player.js` editor, change `health: 100` to `health: 150`.
4. Select **Commit Changes**. The feature branch gets a new commit and its indicator shows the new HEAD.
5. Use the **Checked out** branch selector to switch to `main`.
6. In the `player.js` editor, change `health: 100` to `health: 200`.
7. Select **Commit Changes**. Main now has a different commit from the same starting point.
8. Select **Attempt Merge**.
9. A conflict appears because both branches changed `health` differently.
10. Select **Resolve and Complete Merge** without editing the conflict markers.
11. Verify the simulator rejects completion and explains that the conflict markers must be removed.
12. In the `player.js` conflict editor, remove the `<<<<<<< main`, `=======`, and `>>>>>>> feature` marker lines and replace the conflicting values with `health: 175,`, keeping the surrounding JavaScript syntax intact.
13. Select **Resolve and Complete Merge**. A merge commit is created, with both branch tips shown as its parents.
14. Select **Attempt Merge** again without creating new feature commits.
15. Verify the status reads **Already up to date.** and the commit graph remains unchanged.

## How the Merge Engine Works

The simulator finds a common ancestor of the current branch tips and compares each file's ancestor version with the `main` and `feature` versions. Independent changes are combined automatically, identical edits are included once, and overlapping edits that differ produce conflict markers. A merge commit is blocked until every conflict is manually resolved.

If the feature tip is already an ancestor of `main`, the simulator reports **Already up to date.** and adds no commit. When new feature commits are made, the common ancestor is recalculated and the later changes can be merged while retaining main's newer changes.

This is an educational, in-memory simulation—not a complete Git implementation. It uses a line-based merge model and does not create or modify a real repository. Simulation state is kept in browser memory and is reset when the page is reloaded.

## Testing and Verification

The in-page **Run Built-in Tests** button covers seven original merge scenarios, four UI regressions, and merge-state regressions for repeated merges, pending conflict safety, uncommitted working-tree protection, later feature commits, common ancestors, retained main changes, reset behavior, branch/HEAD status, and merge-parent graph edges.

See [Test-Results.txt](Test-Results.txt) for recorded automated results and separately identified manual browser acceptance results. To run the built-in checks, open `index.html` and select **Run Built-in Tests**. The walkthrough above provides a reproducible manual conflict-resolution and repeat-merge acceptance test. [CHANGELOG.md](CHANGELOG.md) distinguishes the original academic baseline from the portfolio enhancements released in v1.1.0.

## AI-Assisted Software Development

GitHub Copilot assisted with implementation, debugging, test design, and documentation. Human review and manual browser testing identified two UI defects that the original automated checks missed: the working indicator continued to show unsaved changes after a commit, and unresolved conflict feedback was hidden from the user. Both were corrected, and four UI regression checks were added.

Post-submission feedback prompted the repeated-merge improvements: detect when feature is already merged, avoid redundant merge commits, protect pending conflict-resolution work, and support later feature commits using an updated common ancestor.

See [Agent-Transcript.md](Agent-Transcript.md) for the development history, decisions, and verification notes.

## Project Origins

This application began as a final exam project for SEIS 606 — Vibe Coding at the University of St. Thomas in Fall 2026. It was subsequently enhanced as a software engineering portfolio project.

## Technology

- HTML
- CSS
- Vanilla JavaScript
- Git and GitHub
- GitHub Copilot

## Author

- Scott Zastrow
- Master of Software Engineering
- University of St. Thomas
