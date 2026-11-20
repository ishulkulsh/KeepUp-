/* =========================================================
   KeepUP! — Vanilla JavaScript Application Logic
   Features:
   - Light/Dark Mode with localStorage persistence
   - 5-Page SPA Navigation
   - Editable Skill Taxonomy (CRUD + Reset)
   - Self-Skill Assessment & Live Gap Calculation
   - Recommendations, Milestones & Sync to Assessment
   - Printable A4 Report + Copy Text Summary
========================================================= */

const STORAGE_KEYS = {
  THEME: "keepup_theme_v1",
  TAXONOMY: "keepup_taxonomy_v1",
  STATE: "keepup_state_v1"
};

const LEVEL_LABELS = ["None", "Beginner", "Intermediate", "Proficient", "Expert"];

// Default Target Skill Profiles
const DEFAULT_TAXONOMY = [
  {
    id: "frontend",
    name: "Frontend Developer",
    tag: "Web UI",
    description: "Build responsive, accessible web interfaces with HTML, CSS, JavaScript, and React.",
    skills: [
      { id: "fe_html", name: "HTML5 & Semantic Markup", category: "Core Web", target: 4, resource: "MDN HTML Guide + Accessibility (ARIA) basics" },
      { id: "fe_css", name: "CSS3, Flexbox & Grid", category: "Styling", target: 4, resource: "CSS Grid Garden, Flexbox Froggy & responsive layouts" },
      { id: "fe_js", name: "JavaScript (ES6+ & DOM)", category: "Programming", target: 4, resource: "JavaScript.info + async/await & fetch API practice" },
      { id: "fe_react", name: "React & Component State", category: "Framework", target: 3, resource: "Official React docs + build 2 CRUD apps" },
      { id: "fe_git", name: "Git & GitHub Workflows", category: "Tools", target: 3, resource: "Branching, PRs, merge conflicts & GitHub Pages" },
      { id: "fe_perf", name: "Web Performance & Testing", category: "Quality", target: 2, resource: "Lighthouse audits & basic Jest/Vitest unit tests" }
    ]
  },
  {
    id: "backend",
    name: "Backend Developer",
    tag: "Server & APIs",
    description: "Design scalable REST APIs, manage relational/NoSQL databases, and handle authentication.",
    skills: [
      { id: "be_node", name: "Node.js & Express", category: "Runtime", target: 4, resource: "Build RESTful APIs with middleware & error handling" },
      { id: "be_sql", name: "SQL & Relational Databases", category: "Database", target: 4, resource: "PostgreSQL joins, indexing, normalization & schemas" },
      { id: "be_auth", name: "Auth (JWT & OAuth2)", category: "Security", target: 3, resource: "Implement bcrypt hashing, JWT access/refresh tokens" },
      { id: "be_api", name: "REST API Design & Docs", category: "Architecture", target: 3, resource: "OpenAPI/Swagger specs, pagination & status codes" },
      { id: "be_docker", name: "Docker & Deployment", category: "DevOps", target: 2, resource: "Containerize Node + Postgres with docker-compose" },
      { id: "be_git", name: "Git & CI/CD Basics", category: "Tools", target: 3, resource: "GitHub Actions automated linting & tests" }
    ]
  },
  {
    id: "data_analyst",
    name: "Data Analyst",
    tag: "Analytics",
    description: "Clean, analyze, and visualize business datasets to uncover actionable insights.",
    skills: [
      { id: "da_sql", name: "SQL Querying & Window Functions", category: "Data Query", target: 4, resource: "Mode SQL Tutorial + LeetCode SQL 50" },
      { id: "da_excel", name: "Excel / Spreadsheets", category: "Analysis", target: 4, resource: "Pivot tables, XLOOKUP, Power Query & dashboards" },
      { id: "da_py", name: "Python (Pandas & NumPy)", category: "Programming", target: 3, resource: "Data cleaning, groupby aggregations & EDA notebooks" },
      { id: "da_bi", name: "Power BI / Tableau", category: "Visualization", target: 3, resource: "Build 2 interactive KPI dashboards with DAX" },
      { id: "da_stats", name: "Statistics & A/B Testing", category: "Math", target: 3, resource: "Distributions, hypothesis testing & p-values" },
      { id: "da_story", name: "Business Storytelling", category: "Communication", target: 3, resource: "Present insights with clear recommendations" }
    ]
  },
  {
    id: "java_fullstack",
    name: "Java Full Stack",
    tag: "Enterprise",
    description: "Develop end-to-end enterprise applications using Core Java, Spring Boot, SQL, and modern JS.",
    skills: [
      { id: "jf_java", name: "Core Java & OOP", category: "Language", target: 4, resource: "Collections, Streams API, Multithreading & Exceptions" },
      { id: "jf_spring", name: "Spring Boot & JPA", category: "Backend", target: 4, resource: "Build layered REST services with Spring Data JPA" },
      { id: "jf_sql", name: "MySQL / PostgreSQL", category: "Database", target: 3, resource: "Entity relationships, queries & transactions" },
      { id: "jf_fe", name: "HTML, CSS & JavaScript", category: "Frontend", target: 3, resource: "Consume Spring Boot APIs with Fetch / React" },
      { id: "jf_dsa", name: "Data Structures & Algorithms", category: "Problem Solving", target: 3, resource: "Arrays, Trees, Graphs & Dynamic Programming basics" },
      { id: "jf_git", name: "Maven, Git & Postman", category: "Tools", target: 3, resource: "Dependency management & API collection testing" }
    ]
  }
];

// ================= APPLICATION STATE =================
let taxonomy = loadTaxonomy();
let appState = loadAppState();
let activeEditProfileId = taxonomy[0]?.id || null;
let pendingModalAction = null;

function loadTaxonomy() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.TAXONOMY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn("Could not load taxonomy:", e);
  }
  return structuredClone(DEFAULT_TAXONOMY);
}

function saveTaxonomy() {
  localStorage.setItem(STORAGE_KEYS.TAXONOMY, JSON.stringify(taxonomy));
}

function loadAppState() {
  const fallback = {
    studentName: "",
    studentCollege: "",
    selectedRoleId: taxonomy[0]?.id || "frontend",
    previewRoleId: taxonomy[0]?.id || "frontend",
    ratings: {},      // { skillId: 0..4 }
    roadmap: {}       // { skillId: { status: "Not Started"|"In Progress"|"Completed", milestones: [bool, bool, bool] } }
  };
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.STATE);
    if (saved) return { ...fallback, ...JSON.parse(saved) };
  } catch (e) {
    console.warn("Could not load state:", e);
  }
  return fallback;
}

function saveAppState() {
  localStorage.setItem(STORAGE_KEYS.STATE, JSON.stringify(appState));
}

// ================= THEME MANAGEMENT =================
function initTheme() {
  const saved = localStorage.getItem(STORAGE_KEYS.THEME);
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = saved || (prefersDark ? "dark" : "light");
  applyTheme(theme);

  document.getElementById("themeToggle").addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem(STORAGE_KEYS.THEME, next);
    showToast(`Switched to ${next === "dark" ? "Dark" : "Light"} Mode`);
  });
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  document.getElementById("themeIcon").textContent = theme === "dark" ? "☀️" : "🌙";
}

// ================= NAVIGATION =================
function navigateTo(pageId) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  const target = document.getElementById(`page-${pageId}`);
  if (target) target.classList.add("active");

  document.querySelectorAll(".nav-link").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === pageId);
  });

  // Close mobile menu
  document.getElementById("navLinks").classList.remove("open");

  // Re-render target page so data is always fresh
  if (pageId === "home") renderHome();
  if (pageId === "assess") renderAssessment();
  if (pageId === "roadmap") renderRoadmap();
  if (pageId === "report") renderReport();
  if (pageId === "taxonomy") renderTaxonomy();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ================= CORE GAP CALCULATION =================
function getProfileById(id) {
  return taxonomy.find(p => p.id === id) || taxonomy[0];
}

function computeProfileAnalysis(profile, useSampleIfEmpty = false) {
  const skills = profile.skills || [];
  let hasAnyRating = skills.some(s => appState.ratings[s.id] !== undefined);

  let totalTarget = 0;
  let totalAchieved = 0;
  let matched = 0;
  let partial = 0;
  let critical = 0;

  const details = skills.map((skill, idx) => {
    let current = appState.ratings[skill.id];
    if (current === undefined) {
      if (useSampleIfEmpty && !hasAnyRating) {
        // Deterministic sample scores for Home preview
        const samplePattern = [4, 3, 3, 2, 3, 1];
        current = Math.min(4, samplePattern[idx % samplePattern.length]);
      } else {
        current = 0;
      }
    }

    const gap = Math.max(0, skill.target - current);
    totalTarget += skill.target;
    totalAchieved += Math.min(current, skill.target);

    let status = "matched";
    if (gap === 0) matched++;
    else if (gap === 1) {
      status = "partial";
      partial++;
    } else {
      status = "critical";
      critical++;
    }

    return { ...skill, current, gap, status };
  });

  const readiness = totalTarget > 0 ? Math.round((totalAchieved / totalTarget) * 100) : 100;
  return {
    readiness,
    matched,
    partial,
    critical,
    details,
    isSample: useSampleIfEmpty && !hasAnyRating
  };
}

// ================= PAGE 1: HOME =================
function renderHome() {
  // Stats
  const totalSkills = taxonomy.reduce((sum, p) => sum + p.skills.length, 0);
  document.getElementById("homeProfileCount").textContent = taxonomy.length;
  document.getElementById("homeSkillCount").textContent = totalSkills;

  // Populate preview role dropdown
  const select = document.getElementById("previewRoleSelect");
  select.innerHTML = taxonomy.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");
  if (!taxonomy.some(p => p.id === appState.previewRoleId)) {
    appState.previewRoleId = taxonomy[0].id;
  }
  select.value = appState.previewRoleId;

  // Render preview card
  const profile = getProfileById(appState.previewRoleId);
  const analysis = computeProfileAnalysis(profile, true);

  document.getElementById("previewRoleTitle").textContent = profile.name;
  document.getElementById("previewRoleDesc").textContent = profile.description;
  document.getElementById("previewMatchPct").textContent = `${analysis.readiness}%`;
  document.getElementById("previewModeLabel").textContent = analysis.isSample ? "Sample" : "Live";
  document.getElementById("previewProgressBar").style.width = `${analysis.readiness}%`;

  const skillsEl = document.getElementById("previewSkillsList");
  skillsEl.innerHTML = analysis.details.map(s => {
    const icon = s.status === "matched" ? "✓" : s.status === "partial" ? "▲" : "!";
    return `<span class="skill-pill ${s.status}">${icon} ${escapeHtml(s.name)} (${s.current}/${s.target})</span>`;
  }).join("");

  // Render Popular Target Skill Profiles Grid
  const grid = document.getElementById("homeProfilesGrid");
  grid.innerHTML = taxonomy.map(p => `
    <div class="card profile-card">
      <div>
        <div class="profile-card-top">
          <span class="badge-subtle">${escapeHtml(p.tag)}</span>
          <span class="badge-subtle">${p.skills.length} skills</span>
        </div>
        <h3>${escapeHtml(p.name)}</h3>
        <p>${escapeHtml(p.description)}</p>
        <div class="profile-tags">
          ${p.skills.slice(0, 4).map(s => `<span class="tag-chip">${escapeHtml(s.name)}</span>`).join("")}
          ${p.skills.length > 4 ? `<span class="tag-chip">+${p.skills.length - 4} more</span>` : ""}
        </div>
      </div>
      <div class="profile-card-actions">
        <button class="btn btn-outline btn-sm" onclick="previewProfileFromGrid('${p.id}')">Preview</button>
        <button class="btn btn-primary btn-sm" onclick="assessProfileFromGrid('${p.id}')">Assess Now</button>
      </div>
    </div>
  `).join("");
}

window.previewProfileFromGrid = function (profileId) {
  appState.previewRoleId = profileId;
  saveAppState();
  renderHome();
  window.scrollTo({ top: 0, behavior: "smooth" });
  showToast(`Previewing ${getProfileById(profileId).name}`);
};

window.assessProfileFromGrid = function (profileId) {
  appState.selectedRoleId = profileId;
  saveAppState();
  navigateTo("assess");
};

// ================= PAGE 2: ASSESSMENT =================
function renderAssessment() {
  document.getElementById("studentName").value = appState.studentName;
  document.getElementById("studentCollege").value = appState.studentCollege;

  const select = document.getElementById("assessRoleSelect");
  select.innerHTML = taxonomy.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");
  if (!taxonomy.some(p => p.id === appState.selectedRoleId)) {
    appState.selectedRoleId = taxonomy[0].id;
  }
  select.value = appState.selectedRoleId;

  const profile = getProfileById(appState.selectedRoleId);
  document.getElementById("assessRoleHeading").textContent = `${profile.name} Skills`;
  document.getElementById("assessSkillCountBadge").textContent = `${profile.skills.length} skills`;

  const container = document.getElementById("assessmentSkillsContainer");
  container.innerHTML = profile.skills.map(skill => {
    const val = appState.ratings[skill.id] ?? 0;
    return `
      <div class="skill-rating-item">
        <div class="skill-meta">
          <h4>${escapeHtml(skill.name)}</h4>
          <small>${escapeHtml(skill.category)} • Target: <strong>${skill.target} (${LEVEL_LABELS[skill.target]})</strong></small>
        </div>
        <div class="rating-buttons" role="group" aria-label="Rate ${escapeHtml(skill.name)}">
          ${[0, 1, 2, 3, 4].map(lvl => `
            <button type="button" class="rate-btn ${val === lvl ? "selected" : ""}"
              title="${LEVEL_LABELS[lvl]}"
              onclick="setSkillRating('${skill.id}', ${lvl})">${lvl}</button>
          `).join("")}
        </div>
      </div>
    `;
  }).join("");

  updateGapDashboard();
}

window.setSkillRating = function (skillId, level) {
  appState.ratings[skillId] = level;
  saveAppState();
  renderAssessment();
};

function updateGapDashboard() {
  const profile = getProfileById(appState.selectedRoleId);
  const analysis = computeProfileAnalysis(profile, false);

  document.getElementById("gapReadinessPct").textContent = `${analysis.readiness}%`;
  document.getElementById("gapReadinessBar").style.width = `${analysis.readiness}%`;
  document.getElementById("kpiMatched").textContent = analysis.matched;
  document.getElementById("kpiPartial").textContent = analysis.partial;
  document.getElementById("kpiCritical").textContent = analysis.critical;

  let verdict = "Keep building your core skills — focus on critical gaps first.";
  if (analysis.readiness >= 90) verdict = "Excellent! You are interview-ready for this role.";
  else if (analysis.readiness >= 70) verdict = "Strong foundation! Close the remaining partial gaps to stand out.";
  else if (analysis.readiness >= 45) verdict = "Good progress — follow the personalized roadmap to level up.";
  document.getElementById("gapVerdictText").textContent = verdict;

  const barsEl = document.getElementById("gapComparisonBars");
  barsEl.innerHTML = analysis.details.map(s => {
    const targetPct = (s.target / 4) * 100;
    const currentPct = (s.current / 4) * 100;
    return `
      <div class="gap-bar-row">
        <div class="gap-bar-labels">
          <span>${escapeHtml(s.name)}</span>
          <strong>${s.current} / ${s.target}</strong>
        </div>
        <div class="dual-bar">
          <div class="dual-bar-target" style="width: ${targetPct}%;"></div>
          <div class="dual-bar-current ${s.status}" style="width: ${currentPct}%;"></div>
        </div>
      </div>
    `;
  }).join("");
}

// ================= PAGE 3: ROADMAP & PROGRESS =================
function getRoadmapEntry(skillId) {
  if (!appState.roadmap[skillId]) {
    appState.roadmap[skillId] = {
      status: "Not Started",
      milestones: [false, false, false]
    };
  }
  return appState.roadmap[skillId];
}

function renderRoadmap() {
  const profile = getProfileById(appState.selectedRoleId);
  const analysis = computeProfileAnalysis(profile, false);
  const gaps = analysis.details
    .filter(s => s.gap > 0)
    .sort((a, b) => b.gap - a.gap);

  document.getElementById("roadmapRoleName").textContent = profile.name;
  document.getElementById("roadmapCurrentPct").textContent = `${analysis.readiness}%`;

  // Compute projected readiness & milestone count
  let totalMilestones = 0;
  let doneMilestones = 0;
  let projectedAchieved = 0;
  let totalTarget = 0;

  analysis.details.forEach(s => {
    totalTarget += s.target;
    if (s.gap === 0) {
      projectedAchieved += s.target;
    } else {
      const entry = getRoadmapEntry(s.id);
      totalMilestones += 3;
      const done = entry.milestones.filter(Boolean).length;
      doneMilestones += done;
      if (entry.status === "Completed") {
        projectedAchieved += s.target;
      } else {
        projectedAchieved += Math.min(s.target, s.current + Math.round((done / 3) * s.gap));
      }
    }
  });

  const projectedPct = totalTarget > 0 ? Math.round((projectedAchieved / totalTarget) * 100) : 100;
  document.getElementById("roadmapProjectedPct").textContent = `${projectedPct}%`;
  document.getElementById("roadmapMilestonesDone").textContent = `${doneMilestones} / ${totalMilestones}`;

  const container = document.getElementById("roadmapContainer");

  if (gaps.length === 0) {
    container.innerHTML = `
      <div class="card celebration-card">
        <h2>🎉 100% Target Profile Ready!</h2>
        <p>You have met or exceeded every required skill level for <strong>${escapeHtml(profile.name)}</strong>.</p>
        <div style="margin-top: 18px;">
          <button class="btn btn-primary" onclick="navigateTo('report')">View Printable Report</button>
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = gaps.map(skill => {
    const entry = getRoadmapEntry(skill.id);
    const priority = skill.gap >= 2 ? "high" : "medium";
    const milestoneTexts = [
      `Study fundamentals & core docs for ${skill.name}`,
      `Build a hands-on mini project using ${skill.name}`,
      `Review best practices & test yourself at Level ${skill.target}`
    ];

    return `
      <div class="card roadmap-card">
        <div class="roadmap-card-head">
          <div>
            <h3>${escapeHtml(skill.name)}</h3>
            <small style="color: var(--text-muted);">Current: ${skill.current} → Target: ${skill.target} (Gap: ${skill.gap})</small>
          </div>
          <span class="priority-badge ${priority}">${priority === "high" ? "High Priority" : "Medium Priority"}</span>
        </div>

        <div class="resource-box">
          <strong>Recommended Focus:</strong> ${escapeHtml(skill.resource)}
        </div>

        <div class="milestone-list">
          ${milestoneTexts.map((txt, i) => `
            <label class="milestone-item ${entry.milestones[i] ? "done" : ""}">
              <input type="checkbox" ${entry.milestones[i] ? "checked" : ""}
                onchange="toggleMilestone('${skill.id}', ${i}, this.checked)" />
              <span>${escapeHtml(txt)}</span>
            </label>
          `).join("")}
        </div>

        <div class="roadmap-status-row">
          <span style="font-size: 0.82rem; color: var(--text-muted);">Status</span>
          <select class="input-select compact" onchange="updateRoadmapStatus('${skill.id}', this.value)">
            ${["Not Started", "In Progress", "Completed"].map(st => `
              <option value="${st}" ${entry.status === st ? "selected" : ""}>${st}</option>
            `).join("")}
          </select>
        </div>
      </div>
    `;
  }).join("");
}

window.toggleMilestone = function (skillId, index, checked) {
  const entry = getRoadmapEntry(skillId);
  entry.milestones[index] = checked;
  const doneCount = entry.milestones.filter(Boolean).length;
  if (doneCount === 3) entry.status = "Completed";
  else if (doneCount > 0) entry.status = "In Progress";
  else entry.status = "Not Started";
  saveAppState();
  renderRoadmap();
};

window.updateRoadmapStatus = function (skillId, status) {
  const entry = getRoadmapEntry(skillId);
  entry.status = status;
  if (status === "Completed") entry.milestones = [true, true, true];
  if (status === "Not Started") entry.milestones = [false, false, false];
  saveAppState();
  renderRoadmap();
};

// ================= PAGE 4: PRINTABLE REPORT =================
function renderReport() {
  const profile = getProfileById(appState.selectedRoleId);
  const analysis = computeProfileAnalysis(profile, false);
  const now = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

  document.getElementById("reportDate").textContent = `Generated on: ${now}`;
  document.getElementById("repStudentName").textContent = appState.studentName.trim() || "Student";
  document.getElementById("repStudentCollege").textContent = appState.studentCollege.trim() || "Not Specified";
  document.getElementById("repTargetRole").textContent = profile.name;
  document.getElementById("repReadiness").textContent = `${analysis.readiness}%`;

  document.getElementById("repExecSummary").textContent =
    `${appState.studentName.trim() || "The student"} achieved an overall readiness score of ${analysis.readiness}% for the ${profile.name} profile. Out of ${analysis.details.length} required skills, ${analysis.matched} are matched, ${analysis.partial} have partial gaps, and ${analysis.critical} require priority focus.`;

  const skillsBody = document.getElementById("repSkillsTableBody");
  skillsBody.innerHTML = analysis.details.map(s => `
    <tr>
      <td><strong>${escapeHtml(s.name)}</strong></td>
      <td>${escapeHtml(s.category)}</td>
      <td>${s.current} (${LEVEL_LABELS[s.current]})</td>
      <td>${s.target} (${LEVEL_LABELS[s.target]})</td>
      <td>${s.gap === 0 ? "0" : `-${s.gap}`}</td>
      <td><span class="skill-pill ${s.status}">${s.status === "matched" ? "Matched" : s.status === "partial" ? "Partial Gap" : "Critical Gap"}</span></td>
    </tr>
  `).join("");

  const gaps = analysis.details.filter(s => s.gap > 0).sort((a, b) => b.gap - a.gap);
  const roadmapBody = document.getElementById("repRoadmapTableBody");

  if (gaps.length === 0) {
    roadmapBody.innerHTML = `<tr><td colspan="4">All required skills are matched! No pending gaps.</td></tr>`;
  } else {
    roadmapBody.innerHTML = gaps.map(s => {
      const entry = getRoadmapEntry(s.id);
      return `
        <tr>
          <td><strong>${s.gap >= 2 ? "High" : "Medium"}</strong></td>
          <td>${escapeHtml(s.name)}</td>
          <td>${escapeHtml(s.resource)}</td>
          <td>${escapeHtml(entry.status)}</td>
        </tr>
      `;
    }).join("");
  }
}

function buildPlainTextReport() {
  const profile = getProfileById(appState.selectedRoleId);
  const analysis = computeProfileAnalysis(profile, false);
  const lines = [
    `KeepUP! Skill Gap Assessment Report`,
    `===================================`,
    `Student: ${appState.studentName || "Student"} (${appState.studentCollege || "N/A"})`,
    `Target Role: ${profile.name}`,
    `Overall Readiness: ${analysis.readiness}% (Matched: ${analysis.matched}, Partial: ${analysis.partial}, Critical: ${analysis.critical})`,
    ``,
    `Skill Comparison:`
  ];
  analysis.details.forEach(s => {
    lines.push(`- ${s.name}: ${s.current}/${s.target} (${s.gap === 0 ? "Matched" : `Gap of ${s.gap}`})`);
  });
  return lines.join("\n");
}

// ================= PAGE 5: EDITABLE TAXONOMY =================
function renderTaxonomy() {
  if (!taxonomy.some(p => p.id === activeEditProfileId)) {
    activeEditProfileId = taxonomy[0]?.id || null;
  }

  const listEl = document.getElementById("taxonomyProfileList");
  listEl.innerHTML = taxonomy.map(p => `
    <button class="taxonomy-item ${p.id === activeEditProfileId ? "active" : ""}" onclick="selectTaxonomyProfile('${p.id}')">
      <div>
        <strong>${escapeHtml(p.name)}</strong><br/>
        <small>${escapeHtml(p.tag)} • ${p.skills.length} skills</small>
      </div>
      <span>→</span>
    </button>
  `).join("");

  const active = getProfileById(activeEditProfileId);
  if (!active) return;

  document.getElementById("editorHeading").textContent = `Edit: ${active.name}`;
  document.getElementById("editProfileName").value = active.name;
  document.getElementById("editProfileTag").value = active.tag;
  document.getElementById("editProfileDesc").value = active.description;
  document.getElementById("editorSkillCount").textContent = `${active.skills.length} skills`;

  const skillsEl = document.getElementById("editorSkillsList");
  if (active.skills.length === 0) {
    skillsEl.innerHTML = `<p style="color: var(--text-muted); font-size: 0.9rem;">No skills yet. Add one below.</p>`;
  } else {
    skillsEl.innerHTML = active.skills.map(s => `
      <div class="editor-skill-row">
        <div class="editor-skill-info">
          <strong>${escapeHtml(s.name)}</strong> <span class="tag-chip">${escapeHtml(s.category)}</span>
          <p>${escapeHtml(s.resource)}</p>
        </div>
        <div class="editor-skill-controls">
          <select class="input-select compact" onchange="updateSkillTarget('${active.id}', '${s.id}', this.value)">
            ${[1, 2, 3, 4].map(lvl => `<option value="${lvl}" ${s.target === lvl ? "selected" : ""}>Target: ${lvl}</option>`).join("")}
          </select>
          <button class="btn btn-danger-outline btn-xs" onclick="confirmDeleteSkill('${active.id}', '${s.id}', '${escapeHtml(s.name)}')">Remove</button>
        </div>
      </div>
    `).join("");
  }
}

window.selectTaxonomyProfile = function (profileId) {
  activeEditProfileId = profileId;
  renderTaxonomy();
};

window.updateSkillTarget = function (profileId, skillId, newTarget) {
  const profile = getProfileById(profileId);
  const skill = profile.skills.find(s => s.id === skillId);
  if (skill) {
    skill.target = Number(newTarget);
    saveTaxonomy();
    showToast(`Updated target for ${skill.name}`);
  }
};

window.confirmDeleteSkill = function (profileId, skillId, skillName) {
  openConfirmModal(
    "Remove Skill",
    `Are you sure you want to remove "${skillName}" from this profile?`,
    () => {
      const profile = getProfileById(profileId);
      profile.skills = profile.skills.filter(s => s.id !== skillId);
      saveTaxonomy();
      renderTaxonomy();
      showToast(`Removed ${skillName}`);
    }
  );
};

// ================= MODAL & TOAST HELPERS =================
function openConfirmModal(title, message, onConfirm) {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalMessage").textContent = message;
  pendingModalAction = onConfirm;
  document.getElementById("confirmModal").classList.remove("hidden");
}

function closeConfirmModal() {
  document.getElementById("confirmModal").classList.add("hidden");
  pendingModalAction = null;
}

let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// ================= EVENT LISTENERS =================
function bindEvents() {
  // Nav buttons & data-goto buttons
  document.querySelectorAll("[data-page]").forEach(el => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      navigateTo(el.dataset.page);
    });
  });

  document.querySelectorAll("[data-goto]").forEach(el => {
    el.addEventListener("click", () => navigateTo(el.dataset.goto));
  });

  // Mobile menu toggle
  document.getElementById("menuToggle").addEventListener("click", () => {
    document.getElementById("navLinks").classList.toggle("open");
  });

  // Home preview selector & Assess button
  document.getElementById("previewRoleSelect").addEventListener("change", (e) => {
    appState.previewRoleId = e.target.value;
    saveAppState();
    renderHome();
  });

  document.getElementById("previewAssessBtn").addEventListener("click", () => {
    appState.selectedRoleId = appState.previewRoleId;
    saveAppState();
    navigateTo("assess");
  });

  // Assessment student inputs & role select
  document.getElementById("studentName").addEventListener("input", (e) => {
    appState.studentName = e.target.value;
    saveAppState();
  });

  document.getElementById("studentCollege").addEventListener("input", (e) => {
    appState.studentCollege = e.target.value;
    saveAppState();
  });

  document.getElementById("assessRoleSelect").addEventListener("change", (e) => {
    appState.selectedRoleId = e.target.value;
    saveAppState();
    renderAssessment();
  });

  // Quick Fill Sample & Reset Ratings
  document.getElementById("quickFillBtn").addEventListener("click", () => {
    const profile = getProfileById(appState.selectedRoleId);
    const sample = [4, 3, 2, 1, 3, 2];
    profile.skills.forEach((s, i) => {
      appState.ratings[s.id] = sample[i % sample.length];
    });
    if (!appState.studentName) appState.studentName = "Riya Verma";
    if (!appState.studentCollege) appState.studentCollege = "B.Tech CSE, Final Year";
    saveAppState();
    renderAssessment();
    showToast("Sample skill ratings applied!");
  });

  document.getElementById("resetRatingsBtn").addEventListener("click", () => {
    const profile = getProfileById(appState.selectedRoleId);
    profile.skills.forEach(s => delete appState.ratings[s.id]);
    saveAppState();
    renderAssessment();
    showToast("Ratings reset for current profile");
  });

  // Sync Completed Roadmap Skills to Assessment
  document.getElementById("syncToAssessmentBtn").addEventListener("click", () => {
    const profile = getProfileById(appState.selectedRoleId);
    let updated = 0;
    profile.skills.forEach(skill => {
      const entry = appState.roadmap[skill.id];
      if (entry && entry.status === "Completed" && (appState.ratings[skill.id] ?? 0) < skill.target) {
        appState.ratings[skill.id] = skill.target;
        updated++;
      }
    });
    saveAppState();
    renderRoadmap();
    showToast(updated > 0 ? `Synced ${updated} completed skill(s) to Assessment!` : "Mark a skill as Completed first to sync.");
  });

  // Report Copy & Print
  document.getElementById("copyReportBtn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextReport());
      showToast("Report summary copied to clipboard!");
    } catch {
      showToast("Could not copy automatically.");
    }
  });

  document.getElementById("printReportBtn").addEventListener("click", () => {
    window.print();
  });

  // Taxonomy: Save Profile Details
  document.getElementById("profileMetaForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const profile = getProfileById(activeEditProfileId);
    profile.name = document.getElementById("editProfileName").value.trim();
    profile.tag = document.getElementById("editProfileTag").value.trim();
    profile.description = document.getElementById("editProfileDesc").value.trim();
    saveTaxonomy();
    renderTaxonomy();
    showToast("Profile details saved!");
  });

  // Taxonomy: Add Skill
  document.getElementById("addSkillForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const profile = getProfileById(activeEditProfileId);
    const name = document.getElementById("newSkillName").value.trim();
    const category = document.getElementById("newSkillCategory").value.trim();
    const target = Number(document.getElementById("newSkillTarget").value);
    const resource = document.getElementById("newSkillResource").value.trim();
    if (!name) return;

    profile.skills.push({
      id: `skill_${Date.now()}`,
      name,
      category,
      target,
      resource
    });
    saveTaxonomy();
    e.target.reset();
    renderTaxonomy();
    showToast(`Added "${name}" to ${profile.name}`);
  });

  // Taxonomy: New Profile
  document.getElementById("addNewProfileBtn").addEventListener("click", () => {
    const newId = `profile_${Date.now()}`;
    taxonomy.push({
      id: newId,
      name: "New Custom Role",
      tag: "Custom",
      description: "Describe the target responsibilities for this career profile.",
      skills: [
        { id: `sk_${Date.now()}`, name: "Core Skill 1", category: "Fundamentals", target: 3, resource: "Add a recommended course or project" }
      ]
    });
    activeEditProfileId = newId;
    saveTaxonomy();
    renderTaxonomy();
    showToast("Created new target profile!");
  });

  // Taxonomy: Delete Profile
  document.getElementById("deleteProfileBtn").addEventListener("click", () => {
    if (taxonomy.length <= 1) {
      showToast("At least one target profile is required.");
      return;
    }
    const profile = getProfileById(activeEditProfileId);
    openConfirmModal(
      "Delete Profile",
      `Delete "${profile.name}" and all its skills? This cannot be undone.`,
      () => {
        taxonomy = taxonomy.filter(p => p.id !== activeEditProfileId);
        activeEditProfileId = taxonomy[0].id;
        saveTaxonomy();
        renderTaxonomy();
        showToast("Profile deleted");
      }
    );
  });

  // Taxonomy: Reset to Defaults
  document.getElementById("resetTaxonomyBtn").addEventListener("click", () => {
    openConfirmModal(
      "Reset Taxonomy",
      "Restore all default profiles and skills? Your custom edits will be overwritten.",
      () => {
        taxonomy = structuredClone(DEFAULT_TAXONOMY);
        activeEditProfileId = taxonomy[0].id;
        saveTaxonomy();
        renderTaxonomy();
        showToast("Taxonomy restored to defaults");
      }
    );
  });

  // Modal controls
  document.getElementById("modalCancelBtn").addEventListener("click", closeConfirmModal);
  document.getElementById("modalConfirmBtn").addEventListener("click", () => {
    if (pendingModalAction) pendingModalAction();
    closeConfirmModal();
  });
}

// ================= INIT =================
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  bindEvents();
  renderHome();
});
