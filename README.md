<!--
Final Exam Code Project

Author: Scott Zastrow
University: University of St. Thomas
Course: SEIS 606 — Vibe Coding, Fall 2026
Assignment: Final Exam Mini-Project
Date: December 16, 2026
-->

# Final Exam Code Project

**Author:** Scott Zastrow  
**University:** University of St. Thomas  
**Course:** SEIS 606 — Vibe Coding, Fall 2026  
**Assignment:** Final Exam Mini-Project  
**Date:** December 16, 2026

## Running the Project

Compile and run the Java project from the project root:

```text
javac -d out src\Main.java
java -cp out Main
```

## Git Branching and Merge Conflict Simulator

Open `index.html` in a modern browser. It runs locally with no external dependencies.

1. Use **Create feature branch** to diverge from `main`.
2. Edit a source file and select **Commit Changes**.
3. Switch branches to make independent or conflicting edits.
4. Return to `main` and use **Attempt Merge**.
5. If conflicts appear, edit the conflict-marked files and use **Resolve and Complete Merge**.

The merge engine uses the common ancestor of both branch tips and a line-based three-way merge:

- Independent changes are retained automatically.
- Identical edits on both branches merge once.
- A conflict is created when both branches change the same or overlapping lines differently.
- No merge commit is created until every conflict marker is removed.
- **Reset Simulation** restores the initial two-file, one-commit state.

Use **Run Built-in Tests** in the page to check unchanged, independent, identical, conflicting, and manual-resolution scenarios.

## Final Test Coverage

The built-in test runner checks:

- Seven merge scenarios: unchanged branches, independent edits, identical edits, conflicting edits, manual conflict resolution, unresolved conflict markers, and resolved conflict markers.
- Four UI regressions: committed HEAD status, unsaved working-change status, unresolved conflict-marker detection, and resolved conflict-marker detection.

Final browser verification confirmed the HEAD c2 status after feature-branch commits, a conflict between health values 150 and 200, a visible unresolved-marker error for `player.js`, and successful manual resolution to health 175 with merge commit c4.

### Comment-exempt files

The following plain-text file does not support source comments, so its author and course information are included directly in the file:

- `Test-Results.txt`

No comment-exempt source or documentation files are otherwise created by the standalone simulator. Compiled Java artifacts in `out/` and IDE/editor metadata in `.idea/` are generated or tool-managed files and are not source or documentation files.
