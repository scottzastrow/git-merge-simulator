/*
 * Git Merge Simulator
 * Author: Scott Zastrow
 * Project: Git Merge Simulator
 * Version: 1.2.0
 */

"use strict";

const INITIAL_FILES = Object.freeze({
  "player.js": [
    "const player = {",
    "  name: \"Explorer\",",
    "  health: 100,",
    "  score: 0",
    "};",
    "",
    "console.log(player.name);"
  ].join("\n"),
  "settings.json": [
    "{",
    "  \"difficulty\": \"normal\",",
    "  \"sound\": true,",
    "  \"music\": true",
    "}"
  ].join("\n")
});

let state;
let activeFile = "player.js";

function cloneFiles(files) {
  return Object.fromEntries(Object.entries(files).map(([name, text]) => [name, text]));
}

function splitLines(text) {
  return text === "" ? [] : text.replace(/\r\n/g, "\n").split("\n");
}

function joinLines(lines) {
  return lines.join("\n");
}

function signature(value) {
  return JSON.stringify(value);
}

function diffHunks(baseText, branchText) {
  const base = splitLines(baseText);
  const branch = splitLines(branchText);
  const rows = base.length + 1;
  const cols = branch.length + 1;
  const lcs = Array.from({ length: rows }, () => new Uint32Array(cols));

  for (let i = base.length - 1; i >= 0; i--) {
    for (let j = branch.length - 1; j >= 0; j--) {
      lcs[i][j] = base[i] === branch[j]
        ? lcs[i + 1][j + 1] + 1
        : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const hunks = [];
  let current = null;
  let i = 0;
  let j = 0;

  function closeHunk() {
    if (current) {
      hunks.push(current);
      current = null;
    }
  }

  while (i < base.length || j < branch.length) {
    if (i < base.length && j < branch.length && base[i] === branch[j]) {
      closeHunk();
      i++;
      j++;
    } else if (
      i < base.length &&
      (j === branch.length || lcs[i + 1][j] >= lcs[i][j + 1])
    ) {
      if (!current) current = { start: i, deleteCount: 0, insert: [] };
      current.deleteCount++;
      i++;
    } else {
      if (!current) current = { start: i, deleteCount: 0, insert: [] };
      current.insert.push(branch[j]);
      j++;
    }
  }
  closeHunk();
  return hunks;
}

function hunkSignature(hunks) {
  return signature(hunks);
}

function hunksOverlap(a, b) {
  const aEnd = a.start + a.deleteCount;
  const bEnd = b.start + b.deleteCount;
  if (a.deleteCount === 0 && b.deleteCount === 0) {
    return a.start === b.start;
  }
  return a.start < bEnd && b.start < aEnd;
}

function mergeTextFiles(baseText, oursText, theirsText) {
  const base = splitLines(baseText);
  const oursHunks = diffHunks(baseText, oursText);
  const theirsHunks = diffHunks(baseText, theirsText);
  const clusters = [];

  for (const hunk of [...oursHunks.map(h => ({ side: "ours", hunk: h })),
                       ...theirsHunks.map(h => ({ side: "theirs", hunk: h }))]) {
    const connected = clusters.filter(cluster =>
      cluster.some(item => hunksOverlap(item.hunk, hunk.hunk))
    );

    if (connected.length === 0) {
      clusters.push([hunk]);
    } else {
      const merged = [hunk];
      for (const cluster of connected) {
        for (const item of cluster) merged.push(item);
        clusters.splice(clusters.indexOf(cluster), 1);
      }
      let changed = true;
      while (changed) {
        changed = false;
        for (let c = 0; c < clusters.length; c++) {
          if (clusters[c].some(item =>
            merged.some(other => hunksOverlap(item.hunk, other.hunk))
          )) {
            merged.push(...clusters[c]);
            clusters.splice(c, 1);
            changed = true;
            break;
          }
        }
      }
      clusters.push(merged);
    }
  }

  clusters.sort((a, b) => {
    const aStart = Math.min(...a.map(item => item.hunk.start));
    const bStart = Math.min(...b.map(item => item.hunk.start));
    return aStart - bStart;
  });

  let result = [];
  let cursor = 0;
  let conflictCount = 0;

  for (const cluster of clusters) {
    const start = Math.min(...cluster.map(item => item.hunk.start));
    const end = Math.max(...cluster.map(item =>
      item.hunk.start + item.hunk.deleteCount
    ));
    result.push(...base.slice(cursor, start));

    const oursItems = cluster.filter(item => item.side === "ours").map(item => item.hunk);
    const theirsItems = cluster.filter(item => item.side === "theirs").map(item => item.hunk);

    if (oursItems.length === 0) {
      result.push(...applyHunks(base, [theirsItems], start, end));
      cursor = end;
    } else if (theirsItems.length === 0) {
      result.push(...applyHunks(base, [oursItems], start, end));
      cursor = end;
    } else if (hunkSignature(oursItems) === hunkSignature(theirsItems)) {
      result.push(...applyHunks(base, [oursItems], start, end));
      cursor = end;
    } else {
      const baseSegment = base.slice(start, end);
      const oursSegment = applyHunks(base, oursItems, start, end);
      const theirsSegment = applyHunks(base, theirsItems, start, end);
      result.push(`<<<<<<< main`);
      result.push(...oursSegment);
      result.push(`=======`);
      result.push(...theirsSegment);
      result.push(`>>>>>>> feature`);
      conflictCount++;
      cursor = end;
    }
  }
  result.push(...base.slice(cursor));

  return { text: joinLines(result), conflicts: conflictCount };
}

function applyHunks(base, hunksArg, clusterStart, clusterEnd) {
  const hunks = Array.isArray(hunksArg[0]) ? hunksArg[0] : hunksArg;
  if (hunks.length === 0) return base.slice(clusterStart, clusterEnd);

  const sorted = [...hunks].sort((a, b) => a.start - b.start);
  let result = [];
  let cursor = clusterStart;

  for (const hunk of sorted) {
    if (hunk.start > cursor) result.push(...base.slice(cursor, hunk.start));
    result.push(...hunk.insert);
    cursor = Math.max(cursor, hunk.start + hunk.deleteCount);
  }
  if (cursor < clusterEnd) result.push(...base.slice(cursor, clusterEnd));
  return result;
}

function createInitialState() {
  const rootFiles = cloneFiles(INITIAL_FILES);
  const initialCommit = {
    id: "c1",
    label: "Initial commit",
    branch: "main",
    parents: [],
    files: rootFiles,
    merge: false
  };

  const working = {
    main: cloneFiles(rootFiles),
    feature: null
  };

  return {
    commits: [initialCommit],
    branches: { main: "c1" },
    head: "main",
    working,
    selectedFile: "player.js",
    nextCommit: 2,
    pendingMerge: null
  };
}

function snapshotFiles(branch) {
  const commitId = state.branches[branch];
  const commit = state.commits.find(item => item.id === commitId);
  return cloneFiles(commit.files);
}

function createFeatureBranch() {
  if (state.branches.feature) {
    setStatus("The feature branch already exists.", "warning");
    return;
  }
  if (state.head !== "main") {
    setStatus("Switch to main before creating the feature branch.", "warning");
    return;
  }

  state.branches.feature = state.branches.main;
  state.working.feature = cloneFiles(snapshotFiles("main"));
  state.head = "feature";
  updateBranchUI();
  renderEditor();
  renderGraph();
  setStatus("Created feature from main and switched to it.", "success");
}

function switchBranch(branch) {
  if (!state.branches[branch]) return;
  if (state.pendingMerge) {
    const message = "Resolve or cancel the pending merge before switching branches. Your conflict-resolution edits are preserved.";
    document.getElementById("branchSelect").value = state.head;
    setStatus(message, "warning");
    setResolutionStatus(message, "warning");
    return;
  }
  saveEditorToWorking();
  state.head = branch;
  if (!state.working[branch]) {
    state.working[branch] = cloneFiles(snapshotFiles(branch));
  }
  activeFile = Object.keys(state.working[branch])[0] || "player.js";
  updateBranchUI();
  renderEditor();
  setStatus(`Switched to ${branch}.`, "success");
}

function saveEditorToWorking() {
  const files = state.working[state.head];
  if (files && activeFile in files) files[activeFile] = document.getElementById("sourceEditor").value;
}

function commitChanges() {
  if (state.pendingMerge) {
    setStatus("Resolve or cancel the pending merge before making more commits.", "warning");
    return;
  }

  saveEditorToWorking();
  const branch = state.head;
  const baseFiles = snapshotFiles(branch);
  const workingFiles = cloneFiles(state.working[branch]);
  let changed = false;

  for (const name of new Set([...Object.keys(baseFiles), ...Object.keys(workingFiles)])) {
    if (baseFiles[name] !== workingFiles[name]) changed = true;
  }
  if (!changed) {
    setStatus("No changes to commit on this branch.", "warning");
    return;
  }

  const id = createCommitInState(state, branch, workingFiles);
  renderEditor();
  renderGraph();
  setStatus(`Committed changes to ${branch} as ${id}.`, "success");
}

function createCommitInState(simulation, branch, files) {
  const id = `c${simulation.nextCommit++}`;
  simulation.commits.push({
    id,
    label: `${branch} edit`,
    branch,
    parents: [simulation.branches[branch]],
    files: cloneFiles(files),
    merge: false
  });
  simulation.branches[branch] = id;
  simulation.working[branch] = cloneFiles(files);
  return id;
}

function ancestorDistances(commitId, commits) {
  const distances = new Map();
  const queue = [[commitId, 0]];
  for (let index = 0; index < queue.length; index++) {
    const [id, distance] = queue[index];
    if (!id || (distances.has(id) && distances.get(id) <= distance)) continue;
    distances.set(id, distance);
    const commit = commits.find(item => item.id === id);
    if (commit) {
      for (const parentId of commit.parents) queue.push([parentId, distance + 1]);
    }
  }
  return distances;
}

function getAncestors(commitId, commits = state.commits) {
  return new Set(ancestorDistances(commitId, commits).keys());
}

function isAncestor(ancestorId, descendantId, commits = state.commits) {
  return getAncestors(descendantId, commits).has(ancestorId);
}

function findCommonAncestor(oursId, theirsId, commits = state.commits) {
  const oursDistances = ancestorDistances(oursId, commits);
  const theirsDistances = ancestorDistances(theirsId, commits);
  const common = [...oursDistances.keys()].filter(id => theirsDistances.has(id));
  if (common.length === 0) return null;
  const commitOrder = new Map(commits.map((commit, index) => [commit.id, index]));
  common.sort((a, b) => {
    const distanceA = oursDistances.get(a) + theirsDistances.get(a);
    const distanceB = oursDistances.get(b) + theirsDistances.get(b);
    return distanceA - distanceB ||
      Math.max(oursDistances.get(a), theirsDistances.get(a)) -
        Math.max(oursDistances.get(b), theirsDistances.get(b)) ||
      commitOrder.get(b) - commitOrder.get(a);
  });
  return common[0];
}

function mergeBranchFiles(baseFiles, mainFiles, featureFiles) {
  const mergedFiles = {};
  let conflictCount = 0;
  const names = new Set([
    ...Object.keys(baseFiles),
    ...Object.keys(mainFiles),
    ...Object.keys(featureFiles)
  ]);
  for (const name of names) {
    const result = mergeTextFiles(
      baseFiles[name] || "",
      mainFiles[name] || "",
      featureFiles[name] || ""
    );
    mergedFiles[name] = result.text;
    conflictCount += result.conflicts;
  }
  return { mergedFiles, conflictCount };
}

function createMergeCommitInState(simulation, files, mainId, featureId) {
  const id = `c${simulation.nextCommit++}`;
  simulation.commits.push({
    id,
    label: "Merge feature into main",
    branch: "main",
    parents: [mainId, featureId],
    files: cloneFiles(files),
    merge: true
  });
  simulation.branches.main = id;
  simulation.working.main = cloneFiles(files);
  simulation.pendingMerge = null;
  return id;
}

function attemptMerge(simulation) {
  if (simulation.pendingMerge) {
    return { type: "pending" };
  }
  if (simulation.head !== "main") {
    return { type: "blocked", message: "Switch to main before merging feature into main." };
  }
  if (!simulation.branches.feature) {
    return { type: "blocked", message: "Create the feature branch first." };
  }

  const mainId = simulation.branches.main;
  const featureId = simulation.branches.feature;
  if (isAncestor(featureId, mainId, simulation.commits)) {
    return { type: "up-to-date" };
  }
  if (
    isWorkingTreeDirty(simulation, "main") ||
    isWorkingTreeDirty(simulation, "feature")
  ) {
    return {
      type: "blocked",
      message: "Commit or discard uncommitted changes on main and feature before merging."
    };
  }

  const baseId = findCommonAncestor(mainId, featureId, simulation.commits);
  if (!baseId) return { type: "error", message: "Unable to find a common ancestor for these branches." };
  const baseCommit = simulation.commits.find(item => item.id === baseId);
  const mainCommit = simulation.commits.find(item => item.id === mainId);
  const featureCommit = simulation.commits.find(item => item.id === featureId);
  if (!baseCommit || !mainCommit || !featureCommit) {
    return { type: "error", message: "A branch points to a missing commit." };
  }

  const { mergedFiles, conflictCount } = mergeBranchFiles(
    baseCommit.files,
    mainCommit.files,
    featureCommit.files
  );
  if (conflictCount > 0) {
    simulation.pendingMerge = {
      mainId,
      featureId,
      baseId,
      mergedFiles,
      conflictCount,
      resolutionDrafts: {}
    };
    return { type: "conflicts", conflictCount };
  }

  const id = createMergeCommitInState(simulation, mergedFiles, mainId, featureId);
  return { type: "merged", id };
}

function mergeFeatureIntoMain() {
  const outcome = attemptMerge(state);
  if (outcome.type === "pending") {
    const message = "Cannot start another merge while conflicts remain unresolved. Resolve or cancel the current merge first; your resolution edits are preserved.";
    setStatus(message, "warning");
    setResolutionStatus(message, "warning");
  } else if (outcome.type === "blocked" || outcome.type === "error") {
    setStatus(outcome.message, "warning");
  } else if (outcome.type === "up-to-date") {
    setStatus("Already up to date.", "success");
  } else if (outcome.type === "conflicts") {
    showResolutionPanel();
    setStatus(
      `Merge stopped: ${outcome.conflictCount} conflict${outcome.conflictCount === 1 ? "" : "s"} found. Resolve all conflict markers to complete the merge.`,
      "error"
    );
  } else {
    finishMerge(outcome.id);
  }
}

function finishMerge(id) {
  hideResolutionPanel();
  updateBranchUI();
  renderEditor();
  renderGraph();
  setStatus(`Merge succeeded. Created merge commit ${id}.`, "success");
}

function commitEdges(commits) {
  return commits.flatMap(commit =>
    commit.parents.map(parentId => ({ parentId, childId: commit.id }))
  );
}

function showResolutionPanel() {
  document.getElementById("editorPanel").style.display = "none";
  const panel = document.getElementById("resolutionPanel");
  panel.classList.add("active");
  const container = document.getElementById("conflictEditors");
  container.innerHTML = "";
  setResolutionStatus(
    "Merge blocked: conflict markers remain. Resolve every conflicted file before completing the merge.",
    "error"
  );

  for (const [name, text] of Object.entries(state.pendingMerge.mergedFiles)) {
    if (!text.includes("<<<<<<< main")) continue;
    const wrapper = document.createElement("div");
    const label = document.createElement("h3");
    label.textContent = name;
    const editor = document.createElement("textarea");
    editor.className = "conflict-editor";
    editor.dataset.file = name;
    editor.value = Object.prototype.hasOwnProperty.call(
      state.pendingMerge.resolutionDrafts,
      name
    ) ? state.pendingMerge.resolutionDrafts[name] : text;
    editor.spellcheck = false;
    editor.addEventListener("input", () => {
      saveResolutionDraft(state.pendingMerge, name, editor.value);
    });
    wrapper.append(label, editor);
    container.append(wrapper);
  }
}

function setResolutionStatus(message, kind = "") {
  const status = document.getElementById("resolutionStatus");
  if (!status) return;
  status.textContent = message;
  status.className = `status ${kind}`.trim();
}

function saveResolutionDraft(pendingMerge, file, text) {
  pendingMerge.resolutionDrafts[file] = text;
}

function hideResolutionPanel() {
  document.getElementById("resolutionPanel").classList.remove("active");
  document.getElementById("editorPanel").style.display = "";
}

function completeMergeResolution() {
  if (!state.pendingMerge) return;
  const markerPattern = /(<<<<<<< main|=======|>>>>>>> feature)/;
  const resolved = cloneFiles(state.pendingMerge.mergedFiles);

  for (const editor of document.querySelectorAll("#conflictEditors textarea")) {
    const text = editor.value.replace(/\r\n/g, "\n");
    if (markerPattern.test(text)) {
      const message = `Merge cannot be completed: conflict markers remain in ${editor.dataset.file}. Remove <<<<<<<, =======, and >>>>>>> markers and select the final text.`;
      setStatus(message, "error");
      setResolutionStatus(message, "error");
      return;
    }
    resolved[editor.dataset.file] = text;
  }

  const id = createMergeCommitInState(
    state,
    resolved,
    state.pendingMerge.mainId,
    state.pendingMerge.featureId
  );
  finishMerge(id);
}

function cancelMerge() {
  state.pendingMerge = null;
  hideResolutionPanel();
  updateBranchUI();
  renderEditor();
  setStatus("Merge canceled. No merge commit was created.", "warning");
}

function hasConflictMarkers(text) {
  return /(<<<<<<< main|=======|>>>>>>> feature)/.test(text);
}

function workingIndicatorText(commitId, dirty) {
  return dirty ? "Unsaved working changes" : `HEAD ${commitId}`;
}

function isWorkingTreeDirty(simulation, branch) {
  const commit = simulation.commits.find(item => item.id === simulation.branches[branch]);
  if (!commit) return false;
  const working = simulation.working[branch] || {};
  const names = new Set([...Object.keys(commit.files), ...Object.keys(working)]);
  return [...names].some(name => commit.files[name] !== working[name]);
}

function setStatus(message, kind = "") {
  const status = document.getElementById("actionStatus");
  status.textContent = message;
  status.className = `status ${kind}`.trim();
}

function updateBranchUI() {
  const select = document.getElementById("branchSelect");
  const branchNames = Object.keys(state.branches);
  select.innerHTML = "";
  for (const branch of branchNames) {
    const option = document.createElement("option");
    option.value = branch;
    option.textContent = branch;
    option.selected = branch === state.head;
    select.append(option);
  }

  document.getElementById("createFeatureButton").disabled = Boolean(state.branches.feature);
  document.getElementById("mergeButton").disabled = state.head !== "main" || !state.branches.feature;

  const badge = document.getElementById("currentBranchBadge");
  badge.classList.toggle("feature", state.head === "feature");
  document.getElementById("currentBranchName").textContent = state.head;

  const working = state.working[state.head];
  if (!working) {
    state.working[state.head] = cloneFiles(snapshotFiles(state.head));
  }
  const names = Object.keys(state.working[state.head]);
  if (!names.includes(activeFile)) activeFile = names[0];
}

function renderEditor() {
  const tabs = document.getElementById("fileTabs");
  tabs.innerHTML = "";
  const working = state.working[state.head];
  if (!working) return;

  for (const name of Object.keys(working)) {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = `file-tab ${name === activeFile ? "active" : ""}`;
    tab.textContent = name;
    tab.addEventListener("click", () => {
      saveEditorToWorking();
      activeFile = name;
      renderEditor();
      setStatus(`Editing ${name} on ${state.head}.`, "");
    });
    tabs.append(tab);
  }

  document.getElementById("sourceEditor").value = working[activeFile] || "";
  const commitId = state.branches[state.head];
  document.getElementById("workingIndicator").textContent =
    workingIndicatorText(commitId, isWorkingTreeDirty(state, state.head));
}

function renderGraph() {
  const svg = document.getElementById("historyGraph");
  svg.innerHTML = "";
  const laneX = { main: 70, feature: 170 };
  const rowHeight = 58;
  const height = Math.max(260, state.commits.length * rowHeight + 50);
  svg.setAttribute("viewBox", `0 0 240 ${height}`);
  svg.setAttribute("height", height);

  const positions = {};
  state.commits.forEach((commit, index) => {
    let lane = commit.branch === "feature" ? "feature" : "main";
    if (commit.merge) lane = "main";
    const x = laneX[lane];
    const y = 35 + index * rowHeight;
    positions[commit.id] = { x, y };

    for (const parentId of commit.parents) {
      const parent = positions[parentId];
      if (parent) {
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", parent.x);
        line.setAttribute("y1", parent.y);
        line.setAttribute("x2", x);
        line.setAttribute("y2", y);
        line.setAttribute("stroke", commit.merge ? "#34d399" : "#65728f");
        line.setAttribute("stroke-width", "2");
        svg.append(line);
      }
    }

    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", x);
    circle.setAttribute("cy", y);
    circle.setAttribute("r", "12");
    circle.setAttribute("fill", commit.merge ? "#34d399" : (lane === "feature" ? "#a78bfa" : "#38bdf8"));
    circle.setAttribute("stroke", "#0b1220");
    circle.setAttribute("stroke-width", "3");
    svg.append(circle);

    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("x", x + 20);
    text.setAttribute("y", y - 2);
    text.setAttribute("fill", "#edf2ff");
    text.setAttribute("font-size", "12");
    text.textContent = commit.id;
    svg.append(text);

    const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
    label.setAttribute("x", x + 20);
    label.setAttribute("y", y + 14);
    label.setAttribute("fill", "#aeb8d0");
    label.setAttribute("font-size", "11");
    label.textContent = commit.label;
    svg.append(label);
  });

  const mainLabel = document.createElementNS("http://www.w3.org/2000/svg", "text");
  mainLabel.setAttribute("x", 58);
  mainLabel.setAttribute("y", 18);
  mainLabel.setAttribute("fill", "#38bdf8");
  mainLabel.setAttribute("font-size", "11");
  mainLabel.textContent = "main";
  svg.append(mainLabel);

  const featureLabel = document.createElementNS("http://www.w3.org/2000/svg", "text");
  featureLabel.setAttribute("x", 154);
  featureLabel.setAttribute("y", 18);
  featureLabel.setAttribute("fill", "#a78bfa");
  featureLabel.setAttribute("font-size", "11");
  featureLabel.textContent = "feature";
  svg.append(featureLabel);
}

function resetSimulationState() {
  return createInitialState();
}

function resetSimulation() {
  state = resetSimulationState();
  activeFile = "player.js";
  hideResolutionPanel();
  updateBranchUI();
  renderEditor();
  renderGraph();
  setStatus("Simulation reset to the initial main branch.", "success");
}

function runBuiltInTests() {
  const cases = [
    {
      name: "unchanged",
      base: "one\ntwo",
      ours: "one\ntwo",
      theirs: "one\ntwo",
      conflicts: 0,
      text: "one\ntwo"
    },
    {
      name: "independent edits",
      base: "one\ntwo\nthree",
      ours: "ONE\ntwo\nthree",
      theirs: "one\ntwo\nTHREE",
      conflicts: 0,
      text: "ONE\ntwo\nTHREE"
    },
    {
      name: "identical edits",
      base: "one\ntwo",
      ours: "one\nTWO",
      theirs: "one\nTWO",
      conflicts: 0,
      text: "one\nTWO"
    },
    {
      name: "conflicting edits",
      base: "one\ntwo",
      ours: "one\nOURS",
      theirs: "one\nTHEIRS",
      conflicts: 1
    },
    {
      name: "manual conflict resolution",
      base: "one\ntwo",
      ours: "one\nOURS",
      theirs: "one\nTHEIRS",
      conflicts: 1,
      resolved: "one\nOURS"
    },
    {
      name: "unresolved conflict markers",
      base: "one\ntwo",
      ours: "one\nOURS",
      theirs: "one\nTHEIRS",
      conflicts: 1,
      unresolvedMarkers: true
    },
    {
      name: "resolved conflict markers",
      base: "one\ntwo",
      ours: "one\nOURS",
      theirs: "one\nTHEIRS",
      conflicts: 1,
      resolvedText: "one\nOURS"
    }
  ];

  const failures = [];
  for (const test of cases) {
    const result = mergeTextFiles(test.base, test.ours, test.theirs);
    if (result.conflicts !== test.conflicts) {
      failures.push(`${test.name}: expected ${test.conflicts} conflicts, got ${result.conflicts}`);
    }
    if (test.text !== undefined && result.text !== test.text) {
      failures.push(`${test.name}: unexpected merged text`);
    }
    if (test.resolved !== undefined) {
      const resolved = result.text.replace(
        /<<<<<<< main\n([\s\S]*?)\n=======\n[\s\S]*?\n>>>>>>> feature/,
        "$1"
      );
      if (resolved !== test.resolved) {
        failures.push(`${test.name}: manual resolution did not preserve the selected text`);
      }
    }
    if (test.unresolvedMarkers && !hasConflictMarkers(result.text)) {
      failures.push(`${test.name}: conflict markers were not retained`);
    }
    if (test.resolvedText !== undefined && hasConflictMarkers(test.resolvedText)) {
      failures.push(`${test.name}: resolved text unexpectedly contains conflict markers`);
    }
  }

  if (workingIndicatorText("c2", false) !== "HEAD c2") {
    failures.push("committed status: expected HEAD c2");
  }
  if (workingIndicatorText("c2", true) !== "Unsaved working changes") {
    failures.push("working status: expected Unsaved working changes");
  }
  if (!hasConflictMarkers("<<<<<<< main\nOURS\n=======\nTHEIRS\n>>>>>>> feature")) {
    failures.push("conflict marker check: expected markers to be detected");
  }
  if (hasConflictMarkers("one\nOURS\nTHEIRS")) {
    failures.push("conflict marker check: resolved text was flagged");
  }

  let stateRegressionChecks = 0;
  function checkState(name, condition) {
    stateRegressionChecks++;
    if (!condition) failures.push(`${name}: state regression check failed`);
  }

  function createBranchedState() {
    const simulation = createInitialState();
    simulation.branches.feature = simulation.branches.main;
    simulation.working.feature = cloneFiles(simulation.working.main);
    return simulation;
  }

  function editAndCommit(simulation, branch, file, edit) {
    const files = cloneFiles(simulation.working[branch]);
    files[file] = edit(files[file]);
    return createCommitInState(simulation, branch, files);
  }

  const automatic = createBranchedState();
  editAndCommit(automatic, "feature", "player.js", text => text.replace("score: 0", "score: 5"));
  editAndCommit(automatic, "main", "player.js", text => text.replace("health: 100", "health: 200"));
  const firstAutomaticMerge = attemptMerge(automatic);
  const automaticMergeCount = automatic.commits.length;
  const repeatedAutomaticMerge = attemptMerge(automatic);
  checkState(
    "repeat after automatic merge creates no redundant commit",
    firstAutomaticMerge.type === "merged" &&
      repeatedAutomaticMerge.type === "up-to-date" &&
      automatic.commits.length === automaticMergeCount &&
      automatic.commits.filter(commit => commit.merge).length === 1
  );
  const dirtyBranches = createBranchedState();
  editAndCommit(
    dirtyBranches,
    "feature",
    "player.js",
    text => text.replace("health: 100", "health: 150")
  );
  editAndCommit(dirtyBranches, "main", "settings.json", text => text.replace(
    '"difficulty": "normal"',
    '"difficulty": "hard"'
  ));
  dirtyBranches.working.feature["player.js"] = dirtyBranches.working.feature["player.js"]
    .replace("score: 0", "score: 5");
  const dirtyBranchCommitCount = dirtyBranches.commits.length;
  const dirtyMergeAttempt = attemptMerge(dirtyBranches);
  checkState(
    "merge refuses uncommitted edits without discarding them",
    dirtyMergeAttempt.type === "blocked" &&
      dirtyBranches.commits.length === dirtyBranchCommitCount &&
    dirtyBranches.working.feature["player.js"].includes("score: 5")
  );

  const conflict = createBranchedState();
  editAndCommit(conflict, "feature", "player.js", text => text.replace("health: 100", "health: 150"));
  editAndCommit(conflict, "main", "player.js", text => text.replace("health: 100", "health: 200"));
  const conflictOutcome = attemptMerge(conflict);
  const pendingReference = conflict.pendingMerge;
  saveResolutionDraft(
    conflict.pendingMerge,
    "player.js",
    "partially edited: health: 175"
  );
  const pendingSnapshot = JSON.stringify(conflict.pendingMerge);
  const commitsBeforeRetry = conflict.commits.length;
  const retryDuringConflict = attemptMerge(conflict);
  checkState(
    "retry during unresolved conflict preserves pending merge and resolution draft",
    conflictOutcome.type === "conflicts" &&
      retryDuringConflict.type === "pending" &&
      conflict.pendingMerge === pendingReference &&
      JSON.stringify(conflict.pendingMerge) === pendingSnapshot &&
      conflict.pendingMerge.resolutionDrafts["player.js"] === "partially edited: health: 175" &&
      conflict.commits.length === commitsBeforeRetry
  );

  const resolvedFiles = cloneFiles(conflict.pendingMerge.mergedFiles);
  resolvedFiles["player.js"] = resolvedFiles["player.js"].replace(
    /<<<<<<< main\n[\s\S]*?\n=======\n[\s\S]*?\n>>>>>>> feature/,
    "  health: 175,"
  );
  const manuallyResolvedMerge = createMergeCommitInState(
    conflict,
    resolvedFiles,
    conflict.pendingMerge.mainId,
    conflict.pendingMerge.featureId
  );
  const resolvedMergeCount = conflict.commits.length;
  const repeatedResolvedMerge = attemptMerge(conflict);
  checkState(
    "repeat after manual conflict resolution is already up to date",
    manuallyResolvedMerge &&
      repeatedResolvedMerge.type === "up-to-date" &&
      conflict.commits.length === resolvedMergeCount &&
      conflict.commits.filter(commit => commit.merge).length === 1
  );

  const previousFeatureTip = automatic.branches.feature;
  const mainOnlyCommit = editAndCommit(
    automatic,
    "main",
    "settings.json",
    text => text.replace('"difficulty": "normal"', '"difficulty": "hard"')
  );
  const newFeatureTip = editAndCommit(
    automatic,
    "feature",
    "player.js",
    text => text.replace('name: "Explorer"', 'name: "Ranger"')
  );
  const expectedBase = findCommonAncestor(
    automatic.branches.main,
    automatic.branches.feature,
    automatic.commits
  );
  const subsequentMerge = attemptMerge(automatic);
  const subsequentTip = automatic.commits.find(commit => commit.id === automatic.branches.main);
  checkState(
    "new feature commit merges against correct common ancestor",
    expectedBase === previousFeatureTip &&
      subsequentMerge.type === "merged" &&
      subsequentTip.parents[0] === mainOnlyCommit &&
      subsequentTip.parents[1] === newFeatureTip
  );
  checkState(
    "subsequent merge preserves main and feature changes",
    subsequentTip.files["settings.json"].includes('"difficulty": "hard"') &&
      subsequentTip.files["player.js"].includes('name: "Ranger"') &&
      subsequentTip.files["player.js"].includes("health: 200") &&
      subsequentTip.files["player.js"].includes("score: 5")
  );
  const graphEdges = commitEdges(automatic.commits);
  checkState(
    "commit graph includes both merge-parent relationships",
    graphEdges.some(edge =>
      edge.parentId === subsequentTip.parents[0] && edge.childId === subsequentTip.id
    ) &&
      graphEdges.some(edge =>
        edge.parentId === subsequentTip.parents[1] && edge.childId === subsequentTip.id
      )
  );

  const resetState = resetSimulationState();
  checkState(
    "reset state clears branches, merge history, and pending conflicts",
    automatic.commits.filter(commit => commit.merge).length >= 2 &&
      resetState.commits.length === 1 &&
      resetState.branches.main === "c1" &&
      !resetState.branches.feature &&
      resetState.pendingMerge === null &&
      resetState.nextCommit === 2
  );
  checkState(
    "branch HEAD indicator distinguishes clean and dirty working trees",
    !isWorkingTreeDirty(automatic, "main") &&
      workingIndicatorText(automatic.branches.main, false) === `HEAD ${automatic.branches.main}` &&
    automatic.head === "main" &&
    workingIndicatorText(automatic.branches.feature, false) === `HEAD ${automatic.branches.feature}` &&
      (() => {
        automatic.working.main["player.js"] += "\n// unsaved";
        return isWorkingTreeDirty(automatic, "main") &&
          workingIndicatorText(automatic.branches.main, true) === "Unsaved working changes";
      })()
  );

  const output = document.getElementById("testOutput");
  if (failures.length) {
    output.textContent = `FAILED\n${failures.join("\n")}`;
    output.className = "status error";
  } else {
    output.textContent =
      `PASSED: ${cases.length} merge scenarios, 4 UI regression checks, and ${stateRegressionChecks} merge-state regression checks`;
    output.className = "status success";
  }
}

document.getElementById("createFeatureButton").addEventListener("click", createFeatureBranch);
document.getElementById("branchSelect").addEventListener("change", event => switchBranch(event.target.value));
document.getElementById("commitButton").addEventListener("click", commitChanges);
document.getElementById("mergeButton").addEventListener("click", mergeFeatureIntoMain);
document.getElementById("completeMergeButton").addEventListener("click", completeMergeResolution);
document.getElementById("cancelMergeButton").addEventListener("click", cancelMerge);
document.getElementById("resetButton").addEventListener("click", resetSimulation);
document.getElementById("testButton").addEventListener("click", runBuiltInTests);
document.getElementById("sourceEditor").addEventListener("input", () => {
  saveEditorToWorking();
  document.getElementById("workingIndicator").textContent =
    workingIndicatorText(state.branches[state.head], isWorkingTreeDirty(state, state.head));
});

window.GitMergeSimulator = Object.freeze({
  diffHunks,
  mergeTextFiles,
  hasConflictMarkers,
  workingIndicatorText,
  isWorkingTreeDirty,
  getAncestors,
  isAncestor,
  findCommonAncestor,
  mergeBranchFiles,
  attemptMerge,
  commitEdges,
  resetSimulation,
  runBuiltInTests
});

resetSimulation();
