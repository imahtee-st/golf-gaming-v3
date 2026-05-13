const DEFAULT_COURSES = [
  { name: "Pines", club: "Nilai Spring", par: [4, 5, 3, 4, 5, 4, 4, 3, 4], index: [10, 8, 16, 4, 14, 12, 2, 18, 6] },
  { name: "Mango", club: "Nilai Spring", par: [5, 4, 3, 4, 4, 3, 5, 4, 4], index: [3, 13, 7, 5, 11, 15, 9, 17, 1] },
  { name: "Island", club: "Nilai Spring", par: [5, 4, 4, 3, 4, 4, 3, 5, 4], index: [2, 16, 8, 10, 4, 18, 12, 14, 6] },
  { name: "South", club: "Staffield", par: [5, 3, 4, 4, 4, 5, 4, 3, 4], index: [6, 18, 10, 14, 16, 8, 12, 4, 2] },
  { name: "West", club: "Staffield", par: [5, 4, 4, 4, 5, 3, 4, 3, 4], index: [13, 15, 7, 1, 5, 9, 11, 17, 3] },
  { name: "North", club: "Staffield", par: [4, 4, 5, 3, 4, 4, 3, 4, 5], index: [10, 4, 12, 16, 6, 2, 14, 8, 18] },
  { name: "rusa 1", club: "PDGCC", par: [4, 4, 4, 3, 4, 3, 5, 4, 5], index: [9, 1, 11, 15, 13, 17, 5, 3, 7] },
  { name: "rusa 2", club: "PDGCC", par: [5, 4, 5, 3, 4, 4, 4, 3, 4], index: [6, 18, 2, 14, 12, 8, 4, 16, 10] },
  { name: "KS1", club: "Kota Seriemas", par: [5, 4, 4, 4, 4, 3, 5, 3, 4], index: [11, 1, 3, 13, 9, 17, 5, 15, 7] },
  { name: "KS2", club: "Kota Seriemas", par: [5, 4, 4, 4, 3, 5, 3, 4, 4], index: [12, 6, 4, 14, 18, 16, 10, 8, 2] }
];

const PLAYER_CODES = ["A", "B", "C", "D", "E", "F"];
const STORAGE_KEY = "golf-gaming-round-v1";
const state = loadState();
let activeTab = "setup";
let activeHole = 0;
let activeNine = "front";
let activeCourseName = state.frontCourse;

const $ = (id) => document.getElementById(id);

function defaultState() {
  const players = PLAYER_CODES.map((code, idx) => ({
    code,
    name: ["Tan", "Darren", "Alvin", "Eric", "", ""][idx] || "",
    active: idx < 3
  }));
  return {
    roundName: "Weekend game",
    playerCount: 3,
    frontCourse: "North",
    backCourse: "West",
    courses: DEFAULT_COURSES.map(copyCourse),
    players,
    manualPoints: Object.fromEntries(PLAYER_CODES.map((code) => [code, ""])),
    handicapTakers: { front: {}, back: {} },
    handicaps: { front: {}, back: {} },
    holes: Array.from({ length: 18 }, (_, hole) => ({
      scores: Object.fromEntries(PLAYER_CODES.map((code) => [code, ""])),
      ups: Object.fromEntries(PLAYER_CODES.map((code) => [code, true])),
      fringes: Object.fromEntries(PLAYER_CODES.map((code) => [code, ""]))
    }))
  };
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved ? migrateState(saved) : defaultState();
  } catch {
    return defaultState();
  }
}

function migrateState(saved) {
  const base = defaultState();
  return {
    ...base,
    ...saved,
    courses: normalizeCourses(saved.courses || base.courses),
    players: PLAYER_CODES.map((code, idx) => ({ ...base.players[idx], ...(saved.players?.[idx] || {}) })),
    manualPoints: { ...base.manualPoints, ...(saved.manualPoints || {}) },
    handicapTakers: { ...base.handicapTakers, ...(saved.handicapTakers || {}) },
    handicaps: { ...base.handicaps, ...(saved.handicaps || {}) },
    holes: base.holes.map((hole, idx) => ({
      scores: { ...hole.scores, ...(saved.holes?.[idx]?.scores || {}) },
      ups: { ...hole.ups, ...(saved.holes?.[idx]?.ups || {}) },
      fringes: { ...hole.fringes, ...(saved.holes?.[idx]?.fringes || {}) }
    }))
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function activePlayers() {
  return state.players.slice(0, Number(state.playerCount));
}

function copyCourse(course) {
  return {
    name: course.name,
    club: course.club,
    par: course.par.slice(0, 9),
    index: course.index.slice(0, 9)
  };
}

function normalizeCourses(courses) {
  const valid = courses
    .filter((course) => course?.name)
    .map((course) => ({
      name: String(course.name).trim(),
      club: String(course.club || "Custom").trim(),
      par: normalizeNine(course.par, 4),
      index: normalizeNine(course.index, 1)
    }));
  return valid.length ? valid : DEFAULT_COURSES.map(copyCourse);
}

function normalizeNine(values, fallback) {
  return Array.from({ length: 9 }, (_, idx) => {
    const value = Number(values?.[idx]);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  });
}

function courseByName(name) {
  return state.courses.find((course) => course.name === name) || state.courses[0];
}

function holeCourse(holeIndex) {
  return holeIndex < 9 ? courseByName(state.frontCourse) : courseByName(state.backCourse);
}

function holeInfo(holeIndex) {
  const course = holeCourse(holeIndex);
  const local = holeIndex % 9;
  return {
    number: holeIndex + 1,
    course,
    par: course.par[local],
    index: course.index[local],
    nine: holeIndex < 9 ? "front" : "back"
  };
}

function pairKey(a, b) {
  return `${a}-${b}`;
}

function getHandicap(nine, a, b) {
  const key = pairKey(a, b);
  if (state.handicaps[nine]?.[key] !== undefined) return Number(state.handicaps[nine][key]) || 0;
  const reverse = pairKey(b, a);
  if (state.handicaps[nine]?.[reverse] !== undefined) return -(Number(state.handicaps[nine][reverse]) || 0);
  return 0;
}

function getHandicapTaker(nine, a, b) {
  const key = pairKey(a, b);
  const saved = state.handicapTakers?.[nine]?.[key];
  if (saved === a || saved === b) return saved;
  return getHandicap(nine, a, b) < 0 ? b : a;
}

function setHandicapAmount(nine, a, b, value) {
  const amount = Math.abs(Number(value) || 0);
  const taker = getHandicapTaker(nine, a, b);
  state.handicapTakers[nine][pairKey(a, b)] = taker;
  state.handicaps[nine][pairKey(a, b)] = taker === a ? amount : -amount;
}

function switchHandicapTaker(nine, a, b) {
  const current = getHandicapTaker(nine, a, b);
  const next = current === a ? b : a;
  const amount = Math.abs(getHandicap(nine, a, b));
  state.handicapTakers[nine][pairKey(a, b)] = next;
  state.handicaps[nine][pairKey(a, b)] = next === a ? amount : -amount;
  saveAndRender();
}

function bonusStroke(index, diff) {
  const absDiff = Math.abs(Number(diff) || 0);
  if (absDiff === 0) return 0;
  const cappedDiff = Math.min(absDiff, 18);
  const strokeRank = index % 2 === 0 ? index / 2 : (index + 1) / 2;
  return Math.floor(cappedDiff / 9) + (strokeRank <= cappedDiff % 9 ? 1 : 0);
}

function strokeAdjustment(nine, a, b, index) {
  const diff = getHandicap(nine, a, b);
  if (diff === 0) return 0;
  const stroke = bonusStroke(index, Math.abs(diff));
  return stroke * (diff / -Math.abs(diff));
}

function scoreValue(raw) {
  const value = Number(raw);
  return Number.isFinite(value) ? value : 0;
}

function pairHoleResult(a, b, holeIndex) {
  const info = holeInfo(holeIndex);
  const hole = state.holes[holeIndex];
  const scoreA = scoreValue(hole.scores[a]);
  const scoreB = scoreValue(hole.scores[b]);
  const adjustment = strokeAdjustment(info.nine, a, b, info.index);
  const adjustedA = scoreA + adjustment;
  const bet = adjustedA !== scoreB
    ? (hole.ups[a] ? (hole.ups[b] ? 4 : 2) : (hole.ups[b] ? 2 : 1))
    : 0;
  let value = 0;
  if (adjustedA < scoreB) value = scoreA < 0 ? bet * 2 : bet;
  if (scoreB < adjustedA) value = scoreB < 0 ? -bet * 2 : -bet;
  return { value, bet, adjustment, adjustedA, scoreA, scoreB };
}

function allPairs() {
  const players = activePlayers();
  const pairs = [];
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      pairs.push([players[i], players[j]]);
    }
  }
  return pairs;
}

function pairSummary(a, b) {
  const front = Array.from({ length: 9 }, (_, idx) => pairHoleResult(a, b, idx).value).reduce((sum, v) => sum + v, 0);
  const back = Array.from({ length: 9 }, (_, idx) => pairHoleResult(a, b, idx + 9).value).reduce((sum, v) => sum + v, 0);
  return { front, back, total: front + back };
}

function pairHoleWin(result) {
  if (result.value > 0) return 1;
  if (result.value < 0) return -1;
  return 0;
}

function pairHoleSummary(a, b) {
  const front = Array.from({ length: 9 }, (_, idx) => pairHoleWin(pairHoleResult(a, b, idx))).reduce((sum, v) => sum + v, 0);
  const back = Array.from({ length: 9 }, (_, idx) => pairHoleWin(pairHoleResult(a, b, idx + 9))).reduce((sum, v) => sum + v, 0);
  return { front, back, total: front + back };
}

function totalsByPlayer() {
  const totals = pairTotalsByPlayer();
  activePlayers().forEach((player) => {
    totals[player.code] += manualPointValue(player.code);
  });
  return totals;
}

function pairTotalsByPlayer() {
  const totals = Object.fromEntries(activePlayers().map((player) => [player.code, 0]));
  allPairs().forEach(([a, b]) => {
    const total = pairSummary(a.code, b.code).total;
    totals[a.code] += total;
    totals[b.code] -= total;
  });
  return totals;
}

function fringeCount(value) {
  const count = Number(value);
  return Number.isFinite(count) ? count : 0;
}

function fringePoints(code, holeIndex) {
  return fringeCount(state.holes[holeIndex].fringes?.[code]) * 2;
}

function fringePointsByPlayer() {
  return Object.fromEntries(activePlayers().map((player) => [
    player.code,
    state.holes.reduce((sum, hole, idx) => sum + fringePoints(player.code, idx), 0)
  ]));
}

function fringeCountsByPlayer() {
  return Object.fromEntries(activePlayers().map((player) => [
    player.code,
    state.holes.reduce((sum, hole) => sum + fringeCount(hole.fringes?.[player.code]), 0)
  ]));
}

function manualPointValue(code) {
  const value = Number(state.manualPoints?.[code]);
  return Number.isFinite(value) ? value : 0;
}

function holeNetTotals(holeIndex) {
  const totals = Object.fromEntries(activePlayers().map((player) => [player.code, 0]));
  allPairs().forEach(([a, b]) => {
    const value = pairHoleResult(a.code, b.code, holeIndex).value;
    totals[a.code] += value;
    totals[b.code] -= value;
  });
  return totals;
}

function honorCodesForHole(holeIndex) {
  for (let idx = holeIndex - 1; idx >= 0; idx -= 1) {
    const totals = holeNetTotals(idx);
    const high = Math.max(...Object.values(totals));
    if (high > 0) {
      return Object.entries(totals)
        .filter(([, value]) => value === high)
        .map(([code]) => code);
    }
  }
  return [];
}

function saveAndRender() {
  saveState();
  render();
}

function renderCourseOptions() {
  const options = state.courses.map((course) => `<option value="${escapeHtml(course.name)}">${escapeHtml(course.club)} - ${escapeHtml(course.name)}</option>`).join("");
  $("frontCourse").innerHTML = options;
  $("backCourse").innerHTML = options;
  $("frontCourse").value = state.frontCourse;
  $("backCourse").value = state.backCourse;
}

function renderCourseEditor() {
  if (!courseByName(activeCourseName)) activeCourseName = state.frontCourse;
  const course = copyCourse(courseByName(activeCourseName));
  $("courseEditSelect").innerHTML = state.courses.map((item) => (
    `<option value="${escapeHtml(item.name)}">${escapeHtml(item.club)} - ${escapeHtml(item.name)}</option>`
  )).join("");
  $("courseEditSelect").value = course.name;
  $("courseClub").value = course.club;
  $("courseName").value = course.name;
  $("courseHoleEditor").innerHTML = course.par.map((par, idx) => `
    <div class="course-hole-row">
      <strong>${idx + 1}</strong>
      <label>
        <span>Par</span>
        <input data-course-par="${idx}" type="number" inputmode="numeric" min="1" value="${par}">
      </label>
      <label>
        <span>Index</span>
        <input data-course-index="${idx}" type="number" inputmode="numeric" min="1" max="18" value="${course.index[idx]}">
      </label>
    </div>
  `).join("");
  $("deleteCourseBtn").disabled = state.courses.length <= 1;
}

function renderPlayers() {
  $("playerCount").value = state.playerCount;
  $("setupStatus").textContent = `${state.playerCount} players`;
  $("playerCards").innerHTML = activePlayers().map((player, idx) => `
    <article class="player-card">
      <div class="badge">${player.code}</div>
      <label class="field">
        <span>Player ${idx + 1}</span>
        <input data-player-name="${idx}" type="text" value="${escapeHtml(player.name)}" placeholder="Name">
      </label>
    </article>
  `).join("");
}

function renderHandicaps() {
  $("handicapMatrix").innerHTML = allPairs().map(([a, b]) => {
    const taker = getHandicapTaker(activeNine, a.code, b.code);
    const takerName = taker === a.code ? displayName(a) : displayName(b);
    return `
      <div class="matrix-row">
        <strong>${displayName(a)} vs ${displayName(b)}</strong>
        <input data-hcap="${a.code}:${b.code}" type="number" inputmode="numeric" min="0" value="${Math.abs(getHandicap(activeNine, a.code, b.code))}" aria-label="${displayName(a)} vs ${displayName(b)} strokes">
        <button class="taker-button" data-hcap-switch="${a.code}:${b.code}" type="button">${takerName} take</button>
      </div>
    `;
  }).join("");
}

function renderHoleStepper() {
  $("holeStepper").innerHTML = Array.from({ length: 18 }, (_, idx) => `
    <button class="hole-btn ${idx === activeHole ? "active" : ""}" data-hole="${idx}" type="button">${idx + 1}</button>
  `).join("");
}

function renderScores() {
  const info = holeInfo(activeHole);
  const honors = honorCodesForHole(activeHole);
  $("holeMeta").textContent = `${info.course.name} - Par ${info.par} - Index ${info.index}`;
  $("scoreCards").innerHTML = activePlayers().map((player) => {
    const hole = state.holes[activeHole];
    const score = hole.scores[player.code];
    const up = hole.ups[player.code];
    const fringe = hole.fringes[player.code];
    const isHonor = honors.includes(player.code);
    return `
      <article class="score-card">
        <div class="score-head">
          <span class="score-name ${isHonor ? "honor-name" : ""}">${displayName(player)}</span>
          <span class="hint">${isHonor ? "Highest winner" : `Hole ${activeHole + 1}`}</span>
        </div>
        <div class="score-controls">
          <label class="field">
            <span>Score</span>
            <input data-score="${player.code}" type="number" inputmode="numeric" value="${score}" placeholder="0">
          </label>
          <label class="field">
            <span>Fringe</span>
            <input data-fringe="${player.code}" type="number" inputmode="numeric" min="0" value="${fringe}" placeholder="0">
          </label>
          <div class="toggle" aria-label="${displayName(player)} up status">
            <button data-up="${player.code}:true" class="${up ? "active" : ""}" type="button">Y</button>
            <button data-up="${player.code}:false" class="${!up ? "active" : ""}" type="button">No</button>
          </div>
        </div>
      </article>
    `;
  }).join("");
  renderScoreSummary();
}

function renderScoreSummary() {
  const players = activePlayers();
  const fringeTotals = fringePointsByPlayer();
  const fringeCounts = fringeCountsByPlayer();
  $("scoreSummary").innerHTML = `
    <div class="table-scroll">
      <table class="live-score-table">
        <thead>
          <tr>
            <th>Hole</th>
            <th>Par</th>
            ${players.map((player) => `<th>${escapeHtml(displayName(player))}<br>Score</th><th>Fringe</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${Array.from({ length: 18 }, (_, idx) => {
            const info = holeInfo(idx);
            return `
              <tr class="${idx === activeHole ? "active-row" : ""}">
                <td><button data-hole="${idx}" type="button">${idx + 1}</button></td>
                <td>${info.par}</td>
                ${players.map((player) => `<td>${displayScore(state.holes[idx].scores[player.code])}</td><td>${displayScore(state.holes[idx].fringes[player.code])}</td>`).join("")}
              </tr>
            `;
          }).join("")}
        </tbody>
        <tfoot>
          <tr>
            <th>Total</th>
            <th>${Array.from({ length: 18 }, (_, idx) => holeInfo(idx).par).reduce((sum, par) => sum + par, 0)}</th>
            ${players.map((player) => `<th>${playerGrossTotal(player.code)}</th><th>${fringeCounts[player.code]} (${formatAmount(fringeTotals[player.code])})</th>`).join("")}
          </tr>
        </tfoot>
      </table>
    </div>
  `;
}

function playerGrossTotal(code) {
  return state.holes.reduce((sum, hole) => sum + scoreValue(hole.scores[code]), 0);
}

function renderResults() {
  const totals = totalsByPlayer();
  const pairTotals = pairTotalsByPlayer();
  const fringeTotals = fringePointsByPlayer();
  const fringeCounts = fringeCountsByPlayer();
  const sorted = activePlayers().slice().sort((a, b) => totals[b.code] - totals[a.code]);
  $("resultStatus").textContent = `${allPairs().length} matches`;
  $("leaderboard").innerHTML = sorted.map((player) => `
    <article class="leader-card">
      <div>
        <strong>${displayName(player)}</strong>
        <span>Match ${formatAmount(pairTotals[player.code])} / Fringe record ${fringeCounts[player.code]} (${formatAmount(fringeTotals[player.code])})</span>
        <label class="manual-field">
          <span>Manual points</span>
          <input data-manual-point="${player.code}" type="number" inputmode="numeric" value="${state.manualPoints[player.code]}" placeholder="0">
        </label>
        <span>Final points</span>
      </div>
      <span data-final-total="${player.code}" class="amount ${amountClass(totals[player.code])}">${formatAmount(totals[player.code])}</span>
    </article>
  `).join("");
  $("pairResults").innerHTML = allPairs().map(([a, b]) => {
    const pointResult = pairSummary(a.code, b.code);
    const holeResult = pairHoleSummary(a.code, b.code);
    return `
      <article class="pair-card">
        <div class="pair-head">
          <strong>${displayName(a)} vs ${displayName(b)}</strong>
          <span class="amount ${amountClass(holeResult.total)}">${formatHoleCount(holeResult.total)}</span>
        </div>
        <div class="pair-grid">
          <div class="mini-stat"><span>1st 9 holes</span><strong>${formatHoleCount(holeResult.front)}</strong></div>
          <div class="mini-stat"><span>2nd 9 holes</span><strong>${formatHoleCount(holeResult.back)}</strong></div>
          <div class="mini-stat"><span>Points</span><strong>${formatAmount(pointResult.total)}</strong></div>
          <div class="mini-stat"><span>Status</span><strong>${holeResult.total === 0 ? "square" : holeResult.total > 0 ? "up" : "down"}</strong></div>
        </div>
      </article>
    `;
  }).join("");
  $("printReport").innerHTML = buildReportHtml(totals);
}

function updateFinalDisplays() {
  const totals = totalsByPlayer();
  activePlayers().forEach((player) => {
    const node = document.querySelector(`[data-final-total="${player.code}"]`);
    if (!node) return;
    node.textContent = formatAmount(totals[player.code]);
    node.className = `amount ${amountClass(totals[player.code])}`;
  });
  $("printReport").innerHTML = buildReportHtml(totals);
}

function buildReportHtml(totals) {
  const players = activePlayers();
  const pairTotals = pairTotalsByPlayer();
  const fringeTotals = fringePointsByPlayer();
  const fringeCounts = fringeCountsByPlayer();
  const pairSections = allPairs().map(([a, b]) => buildPairReport(a, b)).join("");
  return `
    <article class="report-doc">
      <div class="report-title">
        <div>
          <p class="eyebrow">Full detail report</p>
          <h2>${escapeHtml(state.roundName || "Golf round")}</h2>
        </div>
        <span>${escapeHtml(courseByName(state.frontCourse).name)} / ${escapeHtml(courseByName(state.backCourse).name)}</span>
      </div>
      <div class="report-split report-summary">
        <span>${players.length} players</span>
        <span>${allPairs().length} matches</span>
        <span>Front ${escapeHtml(courseByName(state.frontCourse).name)}</span>
        <span>Back ${escapeHtml(courseByName(state.backCourse).name)}</span>
      </div>
      <table class="report-table compact">
        <thead>
          <tr>${players.map((player) => `<th>${escapeHtml(displayName(player))}</th>`).join("")}</tr>
        </thead>
        <tbody>
          <tr>${players.map((player) => `<td>Match ${formatAmount(pairTotals[player.code])}</td>`).join("")}</tr>
          <tr>${players.map((player) => `<td>Fringe record ${fringeCounts[player.code]} (${formatAmount(fringeTotals[player.code])})</td>`).join("")}</tr>
          <tr>${players.map((player) => `<td>Manual ${formatAmount(manualPointValue(player.code))}</td>`).join("")}</tr>
          <tr>${players.map((player) => `<td class="${amountClass(totals[player.code])}">Final ${formatAmount(totals[player.code])}</td>`).join("")}</tr>
        </tbody>
      </table>

      <h3>Individual score by hole</h3>
      <div class="table-scroll">
        <table class="report-table">
          <thead>
            <tr>
              <th>Hole</th>
              <th>Par</th>
              <th>Index</th>
              ${players.map((player) => `<th>${escapeHtml(displayName(player))}<br>Score</th><th>Up</th><th>Fringe</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${Array.from({ length: 18 }, (_, idx) => {
              const info = holeInfo(idx);
              return `
                <tr>
                  <td>${idx + 1}</td>
                  <td>${info.par}</td>
                  <td>${info.index}</td>
                  ${players.map((player) => `
                    <td>${displayScore(state.holes[idx].scores[player.code])}</td>
                    <td>${state.holes[idx].ups[player.code] ? "Y" : "No"}</td>
                    <td>${displayScore(state.holes[idx].fringes[player.code])}</td>
                  `).join("")}
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>

      <h3>Player vs player hole-by-hole</h3>
      ${pairSections}
    </article>
  `;
}

function buildPairReport(a, b) {
  let runningHoles = 0;
  const pointSummary = pairSummary(a.code, b.code);
  const holeSummary = pairHoleSummary(a.code, b.code);
  return `
    <section class="pair-report">
      <h4>${escapeHtml(displayName(a))} vs ${escapeHtml(displayName(b))} (${formatHoleCount(holeSummary.total)}, points ${formatAmount(pointSummary.total)})</h4>
      <div class="table-scroll">
        <table class="report-table compact">
          <thead>
            <tr>
              <th>Hole</th>
              <th>Par</th>
              <th>Index</th>
              <th>${escapeHtml(displayName(a))}</th>
              <th>Adj</th>
              <th>${escapeHtml(displayName(b))}</th>
              <th>Bet</th>
              <th>Winner</th>
              <th>Hole win</th>
              <th>Points</th>
              <th>Run holes</th>
            </tr>
          </thead>
          <tbody>
            ${Array.from({ length: 18 }, (_, idx) => {
              const info = holeInfo(idx);
              const result = pairHoleResult(a.code, b.code, idx);
              const holeWin = pairHoleWin(result);
              runningHoles += holeWin;
              return `
                <tr>
                  <td>${idx + 1}</td>
                  <td>${info.par}</td>
                  <td>${info.index}</td>
                  <td>${displayScore(state.holes[idx].scores[a.code])}</td>
                  <td>${formatAdjustment(result.adjustment)}</td>
                  <td>${displayScore(state.holes[idx].scores[b.code])}</td>
                  <td>${result.bet}</td>
                  <td>${pointWinner(result.value, a, b)}</td>
                  <td class="${amountClass(holeWin)}">${formatHoleWin(holeWin)}</td>
                  <td class="${amountClass(result.value)}">${formatAmount(result.value)}</td>
                  <td class="${amountClass(runningHoles)}">${formatHoleCount(runningHoles)}</td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
      <div class="report-split">
        <span>1st 9 ${formatHoleCount(holeSummary.front)}</span>
        <span>2nd 9 ${formatHoleCount(holeSummary.back)}</span>
        <span>Total ${formatHoleCount(holeSummary.total)}</span>
        <span>Points ${formatAmount(pointSummary.total)}</span>
      </div>
    </section>
  `;
}

function displayScore(value) {
  return value === "" || value === undefined ? "-" : escapeHtml(value);
}

function pointWinner(value, a, b) {
  if (value > 0) return escapeHtml(displayName(a));
  if (value < 0) return escapeHtml(displayName(b));
  return "Square";
}

function formatAdjustment(value) {
  if (value > 0) return `+${value}`;
  if (value < 0) return `${value}`;
  return "0";
}

function collectCourseFromForm() {
  return {
    club: $("courseClub").value.trim() || "Custom",
    name: $("courseName").value.trim() || uniqueCourseName("New course"),
    par: Array.from({ length: 9 }, (_, idx) => positiveNumber(document.querySelector(`[data-course-par="${idx}"]`)?.value, 4)),
    index: Array.from({ length: 9 }, (_, idx) => positiveNumber(document.querySelector(`[data-course-index="${idx}"]`)?.value, idx + 1))
  };
}

function positiveNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function uniqueCourseName(baseName) {
  let name = baseName;
  let suffix = 2;
  while (state.courses.some((course) => course.name === name)) {
    name = `${baseName} ${suffix}`;
    suffix += 1;
  }
  return name;
}

function addCourse() {
  const name = uniqueCourseName("New course");
  state.courses.push({ name, club: "Custom", par: Array(9).fill(4), index: [1, 2, 3, 4, 5, 6, 7, 8, 9] });
  activeCourseName = name;
  saveAndRender();
}

function saveCourse() {
  const oldName = activeCourseName;
  const course = collectCourseFromForm();
  const conflict = state.courses.some((item) => item.name === course.name && item.name !== oldName);
  if (conflict) {
    alert("Course name already exists. Please use a different name.");
    return;
  }
  const idx = state.courses.findIndex((item) => item.name === oldName);
  if (idx >= 0) state.courses[idx] = course;
  if (state.frontCourse === oldName) state.frontCourse = course.name;
  if (state.backCourse === oldName) state.backCourse = course.name;
  activeCourseName = course.name;
  saveAndRender();
}

function deleteCourse() {
  if (state.courses.length <= 1) return;
  if (!confirm(`Delete ${activeCourseName}?`)) return;
  state.courses = state.courses.filter((course) => course.name !== activeCourseName);
  const replacement = state.courses[0].name;
  if (state.frontCourse === activeCourseName) state.frontCourse = replacement;
  if (state.backCourse === activeCourseName) state.backCourse = replacement;
  activeCourseName = replacement;
  saveAndRender();
}

function render() {
  document.querySelectorAll(".view").forEach((view) => view.classList.toggle("active", view.id === activeTab));
  document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === activeTab));
  document.querySelectorAll(".mini-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.nine === activeNine));
  $("roundTitle").textContent = state.roundName || "New round";
  $("roundName").value = state.roundName;
  renderCourseOptions();
  renderCourseEditor();
  renderPlayers();
  renderHandicaps();
  renderHoleStepper();
  renderScores();
  renderResults();
}

function displayName(player) {
  return player.name?.trim() || player.code;
}

function formatAmount(value) {
  if (value > 0) return `+${value}`;
  return `${value}`;
}

function formatHoleWin(value) {
  if (value > 0) return "+1";
  if (value < 0) return "-1";
  return "0";
}

function formatHoleCount(value) {
  if (value === 0) return "square";
  return `${value > 0 ? "+" : ""}${value} ${Math.abs(value) === 1 ? "hole" : "holes"}`;
}

function amountClass(value) {
  if (value > 0) return "win";
  if (value < 0) return "lose";
  return "";
}

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[char]));
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("button");
  if (!target) return;
  if (target.dataset.tab) activeTab = target.dataset.tab;
  if (target.dataset.nine) activeNine = target.dataset.nine;
  if (target.dataset.hole) activeHole = Number(target.dataset.hole);
  if (target.dataset.up) {
    const [code, value] = target.dataset.up.split(":");
    state.holes[activeHole].ups[code] = value === "true";
  }
  if (target.dataset.hcapSwitch) {
    const [a, b] = target.dataset.hcapSwitch.split(":");
    switchHandicapTaker(activeNine, a, b);
    return;
  }
  if (target.id === "nextHoleBtn") activeHole = Math.min(17, activeHole + 1);
  if (target.id === "prevHoleBtn") activeHole = Math.max(0, activeHole - 1);
  if (target.id === "addCourseBtn") {
    addCourse();
    return;
  }
  if (target.id === "saveCourseBtn") {
    saveCourse();
    return;
  }
  if (target.id === "deleteCourseBtn") {
    deleteCourse();
    return;
  }
  if (target.id === "printReportBtn") {
    window.print();
    return;
  }
  if (target.id === "newRoundBtn" && confirm("Reset this round?")) {
    const courses = state.courses.map(copyCourse);
    Object.assign(state, defaultState(), { courses });
    activeTab = "setup";
    activeHole = 0;
    activeCourseName = state.frontCourse;
  }
  saveAndRender();
});

document.addEventListener("input", (event) => {
  const target = event.target;
  if (target.id === "roundName") state.roundName = target.value;
  if (target.id === "playerCount") state.playerCount = Number(target.value);
  if (target.id === "frontCourse") state.frontCourse = target.value;
  if (target.id === "backCourse") state.backCourse = target.value;
  if (target.id === "courseEditSelect") {
    activeCourseName = target.value;
    renderCourseEditor();
    return;
  }
  if (target.dataset.playerName) state.players[Number(target.dataset.playerName)].name = target.value;
  if (target.dataset.score) state.holes[activeHole].scores[target.dataset.score] = target.value;
  if (target.dataset.fringe) state.holes[activeHole].fringes[target.dataset.fringe] = target.value;
  if (target.dataset.manualPoint) {
    state.manualPoints[target.dataset.manualPoint] = target.value;
    saveState();
    updateFinalDisplays();
    return;
  }
  if (target.dataset.hcap) {
    const [a, b] = target.dataset.hcap.split(":");
    setHandicapAmount(activeNine, a, b, target.value);
    saveState();
    renderResults();
    return;
  }
  if (target.dataset.score || target.dataset.fringe) {
    saveState();
    renderScoreSummary();
    renderResults();
    return;
  }
  if (target.id === "playerCount" || target.id === "frontCourse" || target.id === "backCourse") {
    saveAndRender();
    return;
  }
  if (target.id === "roundName") $("roundTitle").textContent = state.roundName || "New round";
  saveState();
  renderResults();
});

document.addEventListener("change", (event) => {
  const target = event.target;
  if (target.id === "courseEditSelect") {
    activeCourseName = target.value;
    renderCourseEditor();
  }
  if (target.id === "frontCourse" || target.id === "backCourse") {
    state[target.id] = target.value;
    saveAndRender();
  }
});

render();
