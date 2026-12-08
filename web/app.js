/* ReachBridge Spatial LangGraph Studio Controller */

const appState = {
  presets: {},
  availableProviders: [],
  ollamaModels: [],
  creds: { groq: "", gemini: "", mistral: "", ollama_url: "http://localhost:11434" },
  runId: "",
  threadId: "",
  stage: "idle",
  status: "idle",
  logs: [],
  data: null,
  livePartial: null,
  graphFilter: "all",
  selectedNodeId: null,
  pollTimer: null,
};

const $ = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function switchPaneTab(pane, tab) {
  document.querySelectorAll(`.tab-btn[data-pane="${pane}"]`).forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tab);
  });
  document.querySelectorAll(`#left-overlap, #left-stream, #left-memory`).forEach((el) => {
    if (pane === "left") el.classList.toggle("active", el.id === `left-${tab}`);
  });
  document.querySelectorAll(`#right-gate, #right-studio, #right-negotiate`).forEach((el) => {
    if (pane === "right") el.classList.toggle("active", el.id === `right-${tab}`);
  });
  $("graphFilterGroup").style.display = pane === "left" && tab !== "overlap" ? "none" : "flex";
}

document.querySelectorAll(".tab-btn").forEach((b) => {
  b.addEventListener("click", () => switchPaneTab(b.dataset.pane, b.dataset.tab));
});

$("toggleDetailsBtn").addEventListener("click", () => {
  const d = $("detailsDrawer");
  const open = d.style.display === "none";
  d.style.display = open ? "block" : "none";
  $("toggleDetailsBtn").textContent = open
    ? "Hide Truth-Base & Unit Economics ▴"
    : "Edit Truth-Base & Unit Economics (LTV / Margin / Hours) ▾";
});

function openDrawer(title, htmlContent) {
  $("drawerTitle").textContent = title;
  $("drawerBody").innerHTML = htmlContent;
  $("drawerBackdrop").classList.add("open");
}

$("closeDrawerBtn").addEventListener("click", () => $("drawerBackdrop").classList.remove("open"));
$("drawerBackdrop").addEventListener("click", (e) => {
  if (e.target === $("drawerBackdrop")) $("drawerBackdrop").classList.remove("open");
});

$("openSettingsBtn").addEventListener("click", () => {
  const html = `
    <p style="color:var(--muted); font-size:12.5px; margin-top:0;">Enter any free-tier API keys below (kept in memory in this browser session only, never written to disk) or use local Ollama.</p>
    <div style="margin-bottom:10px;"><label>Groq API Key (Free Tier — Sub-second Speed)</label><input id="mGroq" type="password" value="${esc(appState.creds.groq)}" placeholder="Enter Groq API key" /></div>
    <div style="margin-bottom:10px;"><label>Google AI Studio Key (Free Tier)</label><input id="mGemini" type="password" value="${esc(appState.creds.gemini)}" placeholder="Enter Gemini API key" /></div>
    <div style="margin-bottom:10px;"><label>Mistral API Key (Free Mode — Cross-Model Critic)</label><input id="mMistral" type="password" value="${esc(appState.creds.mistral)}" placeholder="Enter Mistral API key" /></div>
    <div style="margin-bottom:12px;"><label>Local Ollama URL</label><input id="mOllama" type="text" value="${esc(appState.creds.ollama_url)}" /></div>
    <button id="saveCredsBtn" class="btn btn-primary" style="width:100%;">Save &amp; Verify Free Providers</button>
    <div id="credsMsg" style="margin-top:10px;"></div>
  `;
  openDrawer("Free-Tier AI Providers ($0.00)", html);
  $("saveCredsBtn").addEventListener("click", async () => {
    appState.creds = {
      groq: $("mGroq").value.trim(),
      gemini: $("mGemini").value.trim(),
      mistral: $("mMistral").value.trim(),
      ollama_url: $("mOllama").value.trim(),
    };
    const resp = await fetch("/api/providers/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(appState.creds),
    });
    const res = await resp.json();
    appState.availableProviders = res.available_providers;
    appState.ollamaModels = res.ollama_models;
    renderProviderBadges();
    $("credsMsg").innerHTML = `<div class="alert alert-ok">Active: ${esc(res.available_providers.join(", ") || "None")}</div>`;
  });
});

function renderProviderBadges() {
  const wrap = $("providerBadgeWrap");
  const avail = appState.availableProviders || [];
  if (!avail.length) {
    wrap.innerHTML = `<span class="pill warn">No Provider</span>`;
    return;
  }
  wrap.innerHTML = avail
    .map((p) => {
      const lbl = p === "ollama" && appState.ollamaModels.length ? `OLLAMA:${appState.ollamaModels[0]}` : p.toUpperCase();
      return `<span class="pill ok">${esc(lbl)}</span>`;
    })
    .join(" ");
}

function renderPresets() {
  const wrap = $("presetChips");
  const names = Object.keys(appState.presets || {});
  wrap.innerHTML = names
    .map((n, i) => `<button class="preset-pill ${i === 0 ? "active" : ""}" data-preset="${esc(n)}">${esc(n.split("—")[0].trim())}</button>`)
    .join("");
  wrap.querySelectorAll(".preset-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      wrap.querySelectorAll(".preset-pill").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      fillMissionForm(appState.presets[btn.dataset.preset]);
    });
  });
  if (names.length) fillMissionForm(appState.presets[names[0]]);
}

function fillMissionForm(p) {
  if (!p) return;
  $("sName").value = p.name || "";
  $("sUrl").value = p.url || "";
  $("sOneLiner").value = p.one_liner || "";
  $("sIcp").value = p.target_icp || "";
  $("sKeywords").value = (p.niche_keywords || []).join(", ");
  $("sCompetitors").value = (p.competitors || []).join(", ");
  $("sCaps").value = (p.verified_capabilities || []).join("\n");
  $("sLtv").value = p.ltv_eur ?? 200;
  $("sMargin").value = p.gross_margin_pct ?? 80;
  $("sHours").value = p.weekly_hours ?? 2.5;
}

function readMissionProfile() {
  return {
    name: $("sName").value.trim() || "Startup",
    url: $("sUrl").value.trim(),
    one_liner: $("sOneLiner").value.trim() || "B2B startup solution.",
    target_icp: $("sIcp").value.trim() || "Startup founders",
    niche_keywords: $("sKeywords").value,
    competitors: $("sCompetitors").value,
    verified_capabilities: $("sCaps").value.split("\n").map((s) => s.trim()).filter(Boolean),
    ltv_eur: parseFloat($("sLtv").value || "200"),
    gross_margin_pct: parseFloat($("sMargin").value || "80"),
    weekly_hours: parseFloat($("sHours").value || "2.5"),
  };
}

/* =====================================================================
   LIVING LANGGRAPH DAG CANVAS
   ===================================================================== */
const DAG_NODES = [
  { id: "scout", label: "1. Scout", sub: "iTunes/RSS/YT/GH/HN", x: 20, y: 26, w: 148, h: 62 },
  { id: "filter", label: "2. Firewall", sub: "0-Tok >45d & Paths", x: 196, y: 26, w: 148, h: 62 },
  { id: "analyst", label: "3. Analyst", sub: "Quotes & Topic Gaps", x: 372, y: 26, w: 148, h: 62 },
  { id: "strategist", label: "4. Strategist", sub: "Offers & Partner Kits", x: 548, y: 26, w: 148, h: 62 },
  { id: "critic", label: "5. Critic", sub: "Anti-Slop & Margin", x: 724, y: 26, w: 148, h: 62 },
  { id: "checkpoint", label: "6. Human Gate", sub: "LangGraph Interrupt", x: 900, y: 26, w: 148, h: 62 },
];

function renderDagCanvas() {
  const svg = $("dagSvg");
  const state = appState.data?.state;
  const revCount = state?.revision_count || 0;
  const order = ["scout", "filter", "analyst", "strategist", "critic", "checkpoint"];
  const curIdx = order.indexOf(appState.stage);

  const pill = $("liveStatusPill");
  pill.textContent = appState.status.toUpperCase();
  pill.className = `pill ${appState.status === "failed" ? "bad" : appState.status === "awaiting_human" || appState.status === "completed" ? "ok" : appState.status === "running" ? "info" : ""}`;

  let edgesSvg = "";
  for (let i = 0; i < DAG_NODES.length - 1; i++) {
    const a = DAG_NODES[i];
    const b = DAG_NODES[i + 1];
    const x1 = a.x + a.w;
    const y1 = a.y + a.h / 2;
    const x2 = b.x;
    const y2 = b.y + b.h / 2;
    const flowing = appState.status === "running" && curIdx === i;
    const passed = curIdx > i || appState.status === "awaiting_human" || appState.status === "completed";
    const stroke = flowing ? "#38bdf8" : passed ? "#22c55e" : "rgba(148,163,184,0.25)";
    edgesSvg += `<path class="dag-edge ${flowing ? "flowing" : ""}" d="M ${x1} ${y1} L ${x2} ${y2}" stroke="${stroke}" stroke-width="2" fill="none" />`;
  }

  const stNode = DAG_NODES[3];
  const crNode = DAG_NODES[4];
  const loopActive = revCount > 1 || (appState.status === "running" && appState.stage === "critic");
  const loopStroke = revCount > 1 ? "#f59e0b" : "rgba(148,163,184,0.22)";
  edgesSvg += `
    <path class="dag-edge ${loopActive ? "flowing" : ""}" d="M ${crNode.x + crNode.w / 2} ${crNode.y + crNode.h} C ${crNode.x + crNode.w / 2} 118, ${stNode.x + stNode.w / 2} 118, ${stNode.x + stNode.w / 2} ${stNode.y + stNode.h}" stroke="${loopStroke}" stroke-width="1.8" fill="none" />
    <text x="${(stNode.x + crNode.x + crNode.w) / 2}" y="122" text-anchor="middle" fill="${revCount > 1 ? "#fbbf24" : "#64748b"}" font-size="10">Cyclic Revision Loop (${revCount} round${revCount === 1 ? "" : "s"})</text>
  `;

  const nodesSvg = DAG_NODES.map((n, i) => {
    const isRunning = appState.status === "running" && appState.stage === n.id;
    const isDone =
      appState.status === "completed" ||
      (appState.status === "awaiting_human" && i < 5) ||
      (curIdx > i && appState.status === "running");
    const isPausedGate = appState.status === "awaiting_human" && n.id === "checkpoint";

    const fill = isPausedGate ? "rgba(245,158,11,0.16)" : isRunning ? "rgba(56,189,248,0.18)" : isDone ? "rgba(34,197,94,0.13)" : "#0b111e";
    const stroke = isPausedGate ? "#f59e0b" : isRunning ? "#38bdf8" : isDone ? "#22c55e" : "rgba(255,255,255,0.12)";
    const titleCol = isPausedGate ? "#fbbf24" : isRunning ? "#38bdf8" : isDone ? "#4ade80" : "#e2e8f0";

    return `
      <g class="dag-node ${isRunning || isPausedGate ? "active" : ""}" data-dag="${n.id}">
        <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
        <text x="${n.x + 12}" y="${n.y + 24}" fill="${titleCol}" font-size="12.5" font-weight="700">${esc(n.label)}</text>
        <text x="${n.x + 12}" y="${n.y + 44}" fill="#94a3b8" font-size="10.5">${esc(n.sub)}</text>
      </g>
    `;
  }).join("");

  svg.innerHTML = edgesSvg + nodesSvg;
  svg.querySelectorAll(".dag-node").forEach((el) => {
    el.addEventListener("click", () => inspectDagNode(el.dataset.dag));
  });
}

function inspectDagNode(nodeId) {
  const state = appState.data?.state || {};
  const partial = appState.livePartial || {};
  const cands = state.candidates || partial.candidates || [];
  const debates = state.debate_history || partial.debates || [];
  const usage = appState.data?.usage || partial.usage || {};

  let body = `<p style="color:var(--muted);">No trace recorded for <strong>${esc(nodeId)}</strong> yet. Launch a scan first.</p>`;
  if (nodeId === "scout" || nodeId === "filter") {
    const activeN = cands.filter((c) => !c.status.startsWith("killed")).length;
    body = `
      <div class="ev-card"><strong>Discovered:</strong> ${cands.length} live channels (${activeN} active, ${cands.length - activeN} eliminated deterministically)</div>
      <pre class="ev-card mono" style="font-size:11px; white-space:pre-wrap;">${esc(JSON.stringify(cands.slice(0, 6).map((c) => ({ name: c.name, type: c.channel_type, status: c.status, days_inactive: c.days_inactive, kill_reason: c.kill_reason, leverage: c.leverage_score })), null, 2))}</pre>
    `;
  } else if (nodeId === "analyst") {
    body = `
      <div class="ev-card"><strong>Ungrounded Quotes Stripped by Firewall:</strong> ${state.stripped_quotes_count ?? 0}</div>
      <pre class="ev-card mono" style="font-size:11px; white-space:pre-wrap;">${esc(JSON.stringify(cands.filter((c) => c.audience_summary).map((c) => ({ name: c.name, audience: c.audience_summary, gaps: c.topic_gaps })), null, 2))}</pre>
    `;
  } else if (nodeId === "strategist" || nodeId === "critic") {
    body = `<pre class="ev-card mono" style="font-size:11px; white-space:pre-wrap;">${esc(JSON.stringify(debates, null, 2))}</pre>`;
  } else if (nodeId === "checkpoint") {
    body = `<pre class="ev-card mono" style="font-size:11px; white-space:pre-wrap;">${esc(JSON.stringify({ status: state.status || appState.status, margin_limits: state.margin_limits, decisions: state.human_decisions, usage }, null, 2))}</pre>`;
  }
  openDrawer(`LangGraph Node Trace: ${nodeId.toUpperCase()}`, body);
}

/* =====================================================================
   INTERACTIVE OVERLAP NETWORK + EVIDENCE CARD
   ===================================================================== */
function classifyTier(c) {
  if (["killed_inactive", "killed_unreachable", "killed_critic", "rejected_human"].includes(c.status)) return "red";
  if ((c.competitor_overlap && c.competitor_overlap.length > 0) || c.status === "approved") return "green";
  return "amber";
}

function typeTag(t) {
  return { podcast: "POD", newsletter: "NEWS", youtube: "YT", saas_partner: "SAAS" }[t] || "CH";
}

function renderOverlapGraph() {
  const svg = $("overlapSvg");
  const state = appState.data?.state;
  const candsAll = state?.candidates || appState.livePartial?.candidates || [];
  const profile = state?.startup_profile || readMissionProfile();

  if (!candsAll.length) {
    svg.innerHTML = `<text x="0" y="0" text-anchor="middle" fill="#64748b" font-size="13">Launch a live scan or load a saved mission to inspect real channels.</text>`;
    return;
  }

  const cands = candsAll.filter((c) => appState.graphFilter === "all" || classifyTier(c) === appState.graphFilter);
  const comps = profile.competitors || [];
  const compPos = {};
  let edgeSvg = "";
  let nodeSvg = "";

  comps.forEach((comp, i) => {
    const a = (2 * Math.PI * i) / Math.max(1, comps.length) - Math.PI / 2;
    const x = 105 * Math.cos(a);
    const y = 85 * Math.sin(a);
    compPos[comp.toLowerCase()] = { x, y };
    edgeSvg += `<line x1="0" y1="0" x2="${x}" y2="${y}" stroke="rgba(168,85,247,0.35)" stroke-width="1.4" />`;
    nodeSvg += `
      <g class="ov-node">
        <circle cx="${x}" cy="${y}" r="18" fill="#a855f7" stroke="#060911" stroke-width="2" />
        <text x="${x}" y="${y + 30}" text-anchor="middle" fill="#e9d5ff" font-size="10.5" font-weight="600">${esc(comp)}</text>
      </g>
    `;
  });

  cands.forEach((c, i) => {
    const tier = classifyTier(c);
    const col = { green: "#22c55e", amber: "#f59e0b", red: "#ef4444" }[tier];
    const rx = tier === "red" ? 330 : 250;
    const ry = tier === "red" ? 185 : 150;
    const a = (2 * Math.PI * i) / Math.max(1, cands.length) + 0.15;
    const x = rx * Math.cos(a);
    const y = ry * Math.sin(a);
    const isSel = appState.selectedNodeId === c.id;

    edgeSvg += `<line x1="0" y1="0" x2="${x}" y2="${y}" stroke="${isSel ? col : "rgba(148,163,184,0.2)"}" stroke-width="${isSel ? 2.2 : 1}" />`;
    (c.competitor_overlap || []).forEach((ov) => {
      const cp = compPos[ov.toLowerCase()];
      if (cp) edgeSvg += `<line x1="${cp.x}" y1="${cp.y}" x2="${x}" y2="${y}" stroke="#22c55e" stroke-width="1.8" stroke-dasharray="4 3" />`;
    });

    const short = c.name.length > 18 ? c.name.slice(0, 17) + "…" : c.name;
    nodeSvg += `
      <g class="ov-node" data-nid="${esc(c.id)}">
        <circle cx="${x}" cy="${y}" r="${tier === "red" ? 13 : 17}" fill="${col}" stroke="${isSel ? "#ffffff" : "#060911"}" stroke-width="${isSel ? 3 : 2}" />
        <text x="${x}" y="${y + 3.5}" text-anchor="middle" fill="#060911" font-size="8.5" font-weight="800">${typeTag(c.channel_type)}</text>
        <text x="${x}" y="${y + 30}" text-anchor="middle" fill="#cbd5e1" font-size="10">${esc(short)}</text>
      </g>
    `;
  });

  nodeSvg += `
    <g>
      <circle cx="0" cy="0" r="24" fill="#38bdf8" stroke="#060911" stroke-width="2.5" />
      <text x="0" y="4" text-anchor="middle" fill="#060911" font-size="10" font-weight="800">${esc((profile.name || "YOU").slice(0, 8))}</text>
    </g>
  `;

  svg.innerHTML = edgeSvg + nodeSvg;
  svg.querySelectorAll(".ov-node[data-nid]").forEach((el) => {
    el.addEventListener("click", () => {
      const found = candsAll.find((c) => c.id === el.dataset.nid);
      if (found) {
        appState.selectedNodeId = found.id;
        renderOverlapGraph();
        renderEvidenceCard(found);
      }
    });
  });

  if (!appState.selectedNodeId && cands.length) {
    appState.selectedNodeId = cands[0].id;
    renderEvidenceCard(cands[0]);
  }
}

function renderEvidenceCard(c) {
  const tier = classifyTier(c);
  const pillCls = tier === "green" ? "ok" : tier === "amber" ? "warn" : "bad";
  const evHtml = (c.evidence_items || [])
    .slice(0, 3)
    .map(
      (ev) => `
      <div class="ev-card">
        <div style="font-weight:600; font-size:12.5px;">${esc(ev.title)}</div>
        <div style="font-size:11px; color:var(--muted); margin:3px 0;">
          ${esc((ev.published_at || "").slice(0, 16) || "no date")} · HTTP ${ev.http_status || "?"}
          ${ev.competitor_mentioned ? ` · <span class="pill ok">Mentions ${esc(ev.competitor_mentioned)}</span>` : ""}
        </div>
        ${ev.quote_verified && ev.verified_quote ? `<div class="alert alert-ok" style="padding:5px 8px; margin:5px 0; font-size:11.5px;">Verified Quote: “${esc(ev.verified_quote)}”</div>` : ""}
        <div style="font-size:11.5px; color:#cbd5e1;">${esc((ev.raw_excerpt || "").slice(0, 200))}</div>
        <a href="${esc(ev.source_url)}" target="_blank" style="color:var(--cyan); font-size:11px;">Open Source ↗</a>
      </div>`
    )
    .join("");

  $("evidenceCardBox").innerHTML = `
    <div class="ev-card" style="border-color:var(--border-hi);">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <strong style="font-size:14.5px;">${esc(c.name)}</strong>
        <span class="pill ${pillCls}">${esc(c.status)} · ${c.leverage_score}/100</span>
      </div>
      <div style="font-size:11.5px; color:var(--muted); margin:4px 0 8px;">
        ${esc(c.channel_type.toUpperCase())} · Last post ${c.days_inactive ?? "?"}d ago
        ${c.submission_url ? ` · <a href="${esc(c.submission_url)}" target="_blank" style="color:var(--cyan);">Public Submission Page ↗</a>` : ""}
      </div>
      ${c.kill_reason ? `<div class="alert alert-err" style="padding:6px 8px; font-size:12px;">${esc(c.kill_reason)}</div>` : ""}
      ${c.audience_summary ? `<div style="font-size:12px; margin-bottom:4px;"><strong>Audience:</strong> ${esc(c.audience_summary)}</div>` : ""}
      ${(c.topic_gaps || []).length ? `<div style="font-size:12px;"><strong>Topic Gaps:</strong> ${esc(c.topic_gaps.join(" · "))}</div>` : ""}
    </div>
    ${evHtml}
  `;
}

document.querySelectorAll(".graph-filter").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".graph-filter").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    appState.graphFilter = btn.dataset.filter;
    renderOverlapGraph();
  });
});

/* =====================================================================
   AGENT STREAM, BEFORE/AFTER CRITIC DIFF & HUMAN CHECKPOINT
   ===================================================================== */
function renderAgentStream() {
  const box = $("agentStreamBox");
  const logs = appState.logs || [];
  if (!logs.length) return;
  const metaMap = {
    init: ["SYS", "#64748b", "System"],
    scout: ["SCT", "#38bdf8", "Scout Agent"],
    filter: ["FWL", "#22c55e", "0-Token Firewall"],
    analyst: ["ANL", "#a855f7", "Content Analyst"],
    strategist: ["STR", "#818cf8", "Deal Strategist"],
    critic: ["CRT", "#f59e0b", "Red-Team Critic"],
    checkpoint: ["HITL", "#22c55e", "Human Gate"],
    error: ["ERR", "#ef4444", "Runtime Error"],
  };
  box.innerHTML = logs
    .map((l) => {
      const [abbr, col, label] = metaMap[l.stage] || ["AGT", "#38bdf8", l.stage];
      return `
        <div class="agent-msg">
          <div class="agent-avatar" style="background:${col}22; color:${col}; border:1px solid ${col}55;">${abbr}</div>
          <div>
            <div style="font-size:11.5px; font-weight:700; color:${col};">${esc(label)}</div>
            <div style="font-size:12.5px; color:#e2e8f0;">${esc(l.message)}</div>
          </div>
        </div>
      `;
    })
    .join("");
}

function updateBudgetMeter() {
  const state = appState.data?.state;
  if (!state) return;
  const budget = Math.round((state.startup_profile?.weekly_hours || 2.5) * 60);
  let total = 0;
  document.querySelectorAll(".chk-card").forEach((card) => {
    if (card.querySelector(".chk-decision").value !== "reject") {
      total += parseInt(card.querySelector(".chk-mins").value || "0", 10);
    }
  });
  $("budgetText").textContent = `${total} / ${budget} mins`;
  const pct = Math.min(100, Math.round((total / Math.max(1, budget)) * 100));
  const fill = $("budgetBarFill");
  fill.style.width = `${pct}%`;
  fill.classList.toggle("over", total > budget);
}

function renderCheckpoint() {
  const state = appState.data?.state;
  const debates = state?.debate_history || appState.livePartial?.debates || [];
  const cands = state?.candidates || appState.livePartial?.candidates || [];
  const candMap = Object.fromEntries(cands.map((c) => [c.id, c]));

  if (debates.length) {
    $("debateDiffSection").innerHTML = `
      <div style="font-size:12px; font-weight:700; text-transform:uppercase; color:var(--muted); margin-bottom:8px;">Cross-Model Strategist ↔ Critic Audit (${debates.length} check${debates.length === 1 ? "" : "s"})</div>
      ${debates
        .map((d) => {
          const name = candMap[d.partner_id]?.name || d.partner_id;
          const issues = [...(d.deterministic_violations || []), ...(d.critic_issues || [])];
          return `
            <div class="ev-card">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>Iter ${d.iteration} · ${esc(name)}</strong>
                <span class="pill ${d.passed ? "ok" : "warn"}">${d.passed ? "PASSED" : "FLAGGED / REVISED"}</span>
              </div>
              <div style="font-size:11px; color:var(--muted); margin:3px 0;">${esc(d.strategist_model)} ↔ ${esc(d.critic_model)}</div>
              ${issues.length ? `<div class="diff-box"><div class="diff-old"><strong>Violations Caught:</strong><br/>${esc(issues.join(" · "))}</div><div class="diff-new"><strong>Fix Instruction:</strong><br/>${esc(d.revision_instructions || "Regenerated with real citation & margin caps.")}</div></div>` : ""}
            </div>
          `;
        })
        .join("")}
    `;
  }

  if (!state) return;
  const limits = state.margin_limits || {};
  $("marginCapBanner").style.display = "block";
  $("marginCapBanner").innerHTML = `Margin Guardrails: Max Safe CPA <strong>€${limits.max_safe_cpa_eur ?? "?"}</strong> · Max Rev-Share <strong>${limits.max_safe_rev_share_pct ?? "?"}%</strong>`;

  if (state.status === "completed") {
    $("budgetMeterWrap").style.display = "none";
    $("checkpointCards").innerHTML = `<div class="alert alert-ok">Decisions locked &amp; persisted in SQLite! Inspect your Email Previews &amp; Partner Kits in <strong>Email &amp; Kit Studio</strong>.</div>`;
    $("resumeGraphBtn").style.display = "none";
    return;
  }

  const proposals = state.proposals || {};
  const entries = Object.entries(proposals);
  if (!entries.length) {
    $("checkpointCards").innerHTML = `<div class="alert alert-warn">No viable proposals reached the gate. Try broader keywords.</div>`;
    $("resumeGraphBtn").style.display = "none";
    return;
  }

  $("budgetMeterWrap").style.display = "block";
  $("resumeGraphBtn").style.display = "inline-flex";
  $("checkpointCards").innerHTML = entries
    .map(([cid, prop]) => {
      const c = candMap[cid] || { name: cid, channel_type: "podcast", leverage_score: 0, status: "needs_review" };
      const flagged = c.status === "killed_critic";
      const wc = (prop.pitch_body || "").trim().split(/\s+/).filter(Boolean).length;
      return `
        <div class="ev-card chk-card" data-pid="${esc(cid)}" data-format="${esc(prop.deal_format)}" data-orig="${esc(prop.pitch_body)}" style="border-color:${flagged ? "rgba(239,68,68,0.45)" : "var(--border)"};">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <strong>${esc(c.name)} (${esc(c.channel_type)}) · Leverage ${c.leverage_score}/100</strong>
            <span class="pill ${flagged ? "bad" : "ok"}">${flagged ? "CRITIC FLAGGED" : "PASS"}</span>
          </div>
          ${flagged ? `<div class="alert alert-err" style="padding:6px 8px; font-size:11.5px;">${esc(c.kill_reason)}</div>` : ""}
          <div class="grid-4" style="margin-bottom:8px;">
            <div><label>Gate 1: Action</label>
              <select class="chk-decision">
                <option value="approve" ${!flagged ? "selected" : ""}>Approve</option>
                ${flagged ? `<option value="override_approve">Override &amp; Approve</option>` : ""}
                <option value="reject" ${flagged ? "selected" : ""}>Reject</option>
              </select>
            </div>
            <div><label>Gate 2: Offer</label>
              <select class="chk-otype">
                <option value="Zero-Cash Swap">Zero-Cash Swap</option>
                <option value="Capped Rev-Share">Capped Rev-Share</option>
                <option value="Performance Bounty">Performance Bounty</option>
                <option value="Free Community Accounts">Free Accounts</option>
              </select>
            </div>
            <div><label>Terms</label><input class="chk-oval" value="${esc(prop.offer_summary)}" /></div>
            <div><label>Gate 3: Mins</label><input class="chk-mins" type="number" min="5" max="180" value="${prop.estimated_prep_minutes || 25}" /></div>
          </div>
          <div style="margin-bottom:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
              <label style="margin:0;">Inline Pitch (<span class="chk-wc mono">${wc}</span> / 145 words · Cites: <em>${esc(prop.cited_episode_title.slice(0, 40))}</em>)</label>
              <button type="button" class="btn btn-sm revert-btn">Undo Edits</button>
            </div>
            <textarea class="chk-pitch" rows="4">${esc(prop.pitch_body)}</textarea>
          </div>
          <div><label>Required Strategic Rationale</label><input class="chk-rat" value="Verified audience overlap (${esc(c.channel_type)}) within safe margin cap." /></div>
        </div>
      `;
    })
    .join("");

  document.querySelectorAll(".chk-decision, .chk-mins").forEach((el) => el.addEventListener("change", updateBudgetMeter));
  document.querySelectorAll(".chk-pitch").forEach((ta) => {
    ta.addEventListener("input", () => {
      ta.closest(".chk-card").querySelector(".chk-wc").textContent = ta.value.trim().split(/\s+/).filter(Boolean).length;
    });
  });
  document.querySelectorAll(".revert-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = btn.closest(".chk-card");
      const ta = card.querySelector(".chk-pitch");
      ta.value = card.dataset.orig;
      card.querySelector(".chk-wc").textContent = ta.value.trim().split(/\s+/).filter(Boolean).length;
    });
  });
  updateBudgetMeter();
}

$("resumeGraphBtn").addEventListener("click", async () => {
  const errBox = $("checkpointError");
  errBox.style.display = "none";
  const decisions = [];
  document.querySelectorAll(".chk-card").forEach((card) => {
    decisions.push({
      partner_id: card.dataset.pid,
      decision: card.querySelector(".chk-decision").value,
      deal_format: card.dataset.format,
      offer_type: card.querySelector(".chk-otype").value,
      offer_value: card.querySelector(".chk-oval").value.trim(),
      edited_pitch: card.querySelector(".chk-pitch").value.trim(),
      rationale: card.querySelector(".chk-rat").value.trim(),
      allocated_minutes: parseInt(card.querySelector(".chk-mins").value || "25", 10),
    });
  });

  $("resumeGraphBtn").disabled = true;
  try {
    const resp = await fetch(`/api/threads/${appState.threadId}/resume`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decisions, providers: appState.creds }),
    });
    const body = await resp.json();
    if (!resp.ok) throw new Error(body.detail || "Resume failed");
    appState.data = body;
    appState.stage = "checkpoint";
    appState.status = "completed";
    refreshAll();
    switchPaneTab("right", "studio");
  } catch (err) {
    errBox.textContent = err.message;
    errBox.style.display = "block";
  } finally {
    $("resumeGraphBtn").disabled = false;
  }
});

/* =====================================================================
   EMAIL PREVIEW & PLUG-AND-PLAY PARTNER KIT STUDIO
   ===================================================================== */
function renderStudio() {
  const state = appState.data?.state;
  const container = $("kitsContainer");
  const exBtns = $("exportBtns");

  if (!state || !(state.human_decisions || []).length) {
    exBtns.innerHTML = "";
    return;
  }

  const candMap = Object.fromEntries((state.candidates || []).map((c) => [c.id, c]));
  const props = state.proposals || {};
  const approved = (state.human_decisions || []).filter((d) => d.decision !== "reject" && candMap[d.partner_id] && props[d.partner_id]);

  if (!approved.length) {
    container.innerHTML = `<div class="alert alert-warn">No partners approved in this run.</div>`;
    exBtns.innerHTML = "";
    return;
  }

  const tid = appState.threadId;
  exBtns.innerHTML = `
    <a class="btn btn-sm" href="/api/threads/${tid}/export/md">Kits .md</a>
    <a class="btn btn-sm" href="/api/threads/${tid}/export/csv">Tracker .csv</a>
    <a class="btn btn-sm" href="/api/threads/${tid}/export/ics">Follow-Ups .ics</a>
  `;

  const baseUrl = state.startup_profile?.url || "https://example.com";
  container.innerHTML = approved
    .map((dec) => {
      const c = candMap[dec.partner_id];
      const p = props[dec.partner_id];
      const sep = baseUrl.includes("?") ? "&" : "?";
      const utm = `${baseUrl}${sep}utm_source=reachbridge&utm_medium=partner&utm_campaign=${encodeURIComponent(p.utm_campaign || "partner")}`;
      const pts = (p.talking_points || []).map((t) => `<li>${esc(t)}</li>`).join("");
      return `
        <div class="email-frame">
          <div class="email-chrome">
            <span><strong>Outreach Preview:</strong> ${esc(c.name)}</span>
            <div style="display:flex; gap:6px;">
              <span class="pill ok">${esc(dec.deal_format)}</span>
              <button class="btn btn-sm copy-btn" data-text="${esc(dec.edited_pitch)}">Copy Pitch</button>
            </div>
          </div>
          <div class="email-meta">
            <div><strong>Submission Path:</strong> ${c.submission_url ? `<a href="${esc(c.submission_url)}" target="_blank" style="color:var(--cyan);">${esc(c.submission_url)} ↗</a>` : esc(c.homepage_url)}</div>
            <div><strong>Subject:</strong> ${esc(p.pitch_subject)}</div>
            <div><strong>Attribution UTM:</strong> <code style="color:var(--cyan);">${esc(utm)}</code></div>
          </div>
          <div class="email-body">${esc(dec.edited_pitch)}</div>
          <div style="padding:12px 14px; background:#090f1d; border-top:1px solid var(--border);">
            <div style="font-size:11px; color:var(--cyan); font-weight:700; text-transform:uppercase; margin-bottom:4px;">Plug-and-Play Partner Kit (${esc(dec.offer_type)}: ${esc(dec.offer_value)})</div>
            <div style="font-size:12.5px; margin-bottom:6px;">${esc(p.newsletter_blurb)}</div>
            <ul style="margin:0 0 6px 0; padding-left:18px; font-size:12px; color:#cbd5e1;">${pts}</ul>
            <div style="font-size:11.5px; color:var(--muted);"><strong>Day-5 Bump:</strong> ${esc(p.day5_followup)}</div>
          </div>
        </div>
      `;
    })
    .join("");

  container.querySelectorAll(".copy-btn").forEach((b) => {
    b.addEventListener("click", () => {
      navigator.clipboard.writeText(b.dataset.text);
      b.textContent = "Copied!";
      setTimeout(() => (b.textContent = "Copy Pitch"), 1200);
    });
  });
}

/* =====================================================================
   NEGOTIATION, MEMORY & BOOTSTRAP
   ===================================================================== */
$("negBtn").addEventListener("click", async () => {
  const profile = appState.data?.state?.startup_profile || readMissionProfile();
  const box = $("negResult");
  box.innerHTML = `<p style="color:var(--muted);">Running break-even math...</p>`;
  const resp = await fetch("/api/negotiate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      run_id: appState.runId || "negotiation",
      profile,
      partner_name: $("negPartner").value.trim(),
      asked_flat_fee_eur: parseFloat($("negFee").value || "0"),
      asked_rev_share_pct: parseFloat($("negRev").value || "0"),
      estimated_reach: parseInt($("negReach").value || "4000", 10),
      assumed_ctr_pct: parseFloat($("negCtr").value || "2.0"),
      assumed_signup_conv_pct: parseFloat($("negConv").value || "2.5"),
      partner_reply_text: $("negReply").value.trim(),
      providers: appState.creds,
    }),
  });
  const r = await resp.json();
  box.innerHTML = `
    <div class="grid-4" style="margin-bottom:10px;">
      <div class="ev-card"><div style="font-size:11px; color:var(--muted);">Expected Signups</div><strong>${r.expected_paid_signups}</strong></div>
      <div class="ev-card"><div style="font-size:11px; color:var(--muted);">Gross Profit</div><strong>€${r.expected_gross_profit_eur.toFixed(2)}</strong></div>
      <div class="ev-card"><div style="font-size:11px; color:var(--muted);">Max Safe Flat</div><strong style="color:var(--cyan);">€${r.max_safe_flat_fee_eur.toFixed(2)}</strong></div>
      <div class="ev-card"><div style="font-size:11px; color:var(--muted);">Max Bounty</div><strong style="color:var(--green);">€${r.max_safe_bounty_per_signup_eur.toFixed(2)}/user</strong></div>
    </div>
    <div class="alert ${r.is_profitable_at_ask ? "alert-ok" : "alert-err"}">${esc(r.recommendation)}</div>
    ${r.counter_draft ? `<div class="ev-card"><strong>${esc(r.counter_draft.reply_subject)}</strong><p style="margin:6px 0 0 0;">${esc(r.counter_draft.reply_body)}</p></div>` : ""}
  `;
});

function renderOutcomes(outcomes) {
  const wrap = $("outcomesWrap");
  if (!outcomes?.length) {
    wrap.innerHTML = `<p style="color:var(--muted); font-size:12px;">No approved partners logged yet.</p>`;
    return;
  }
  wrap.innerHTML = `
    <table>
      <thead><tr><th>Partner</th><th>Type</th><th>Status</th><th>Signups</th><th></th></tr></thead>
      <tbody>
        ${outcomes
          .map(
            (o) => `
          <tr data-oid="${esc(o.partner_id)}">
            <td><strong>${esc(o.partner_name)}</strong></td>
            <td>${esc(o.channel_type)}</td>
            <td><select class="out-st">${["pitched", "replied", "published", "declined"].map((s) => `<option ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></td>
            <td><input class="out-sig" type="number" min="0" value="${o.signups_driven}" style="width:68px;" /></td>
            <td><button class="btn btn-sm out-save">Save</button></td>
          </tr>`
          )
          .join("")}
      </tbody>
    </table>
  `;
  wrap.querySelectorAll(".out-save").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const tr = btn.closest("tr");
      const o = outcomes.find((x) => x.partner_id === tr.dataset.oid);
      await fetch("/api/outcomes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...o, status: tr.querySelector(".out-st").value, signups_driven: parseInt(tr.querySelector(".out-sig").value || "0", 10) }),
      });
      btn.textContent = "Saved";
      setTimeout(() => (btn.textContent = "Save"), 1200);
    });
  });
}

function renderTesters(logs) {
  const wrap = $("testersWrap");
  if (!logs?.length) {
    wrap.innerHTML = `<p style="color:var(--muted); font-size:12px;">No outside tester timings logged yet.</p>`;
    return;
  }
  wrap.innerHTML = `
    <table>
      <thead><tr><th>Tester</th><th>Startup</th><th>Manual</th><th>Agent</th><th>Notes</th></tr></thead>
      <tbody>
        ${logs.map((t) => `<tr><td>${esc(t.tester_label)}</td><td>${esc(t.startup_tested)}</td><td>${t.manual_mins}m</td><td>${t.agent_mins}m</td><td>${esc(t.feedback)}</td></tr>`).join("")}
      </tbody>
    </table>
  `;
}

$("tSaveBtn").addEventListener("click", async () => {
  const resp = await fetch("/api/testers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      tester_label: $("tLabel").value.trim() || "Tester",
      startup_tested: $("tStartup").value.trim() || "Startup",
      manual_mins: parseFloat($("tManual").value || "360"),
      agent_mins: parseFloat($("tAgent").value || "10"),
      completed_unassisted: $("tUnassisted").checked,
      feedback: $("tFeedback").value.trim(),
    }),
  });
  const d = await resp.json();
  renderTesters(d.tester_logs);
});

async function refreshDisclosure() {
  if (!appState.threadId) return;
  const r = await fetch(`/api/threads/${appState.threadId}/export/disclosure`);
  if (r.ok) $("disclosurePre").textContent = await r.text();
}

$("dlDisclosureBtn").addEventListener("click", () => {
  if (appState.threadId) window.location.href = `/api/threads/${appState.threadId}/export/disclosure`;
});

function refreshAll() {
  const usage = appState.data?.usage || appState.livePartial?.usage || {};
  const meta = appState.data?.run_meta || {};
  $("kpiCost").textContent = `$${(usage.estimated_cost_usd || 0).toFixed(2)}`;
  $("kpiTokens").textContent = (usage.total_tokens || 0).toLocaleString();
  $("kpiCache").textContent = `${usage.cache_hits || 0} / ${usage.total_calls || 0}`;
  $("kpiRuntime").textContent = meta.agent_duration_secs ? `${Number(meta.agent_duration_secs).toFixed(1)}s` : "—";

  renderDagCanvas();
  renderOverlapGraph();
  renderAgentStream();
  renderCheckpoint();
  renderStudio();
  refreshDisclosure();
}

/* =====================================================================
   AUTO-EXTRACT FROM URL & LIVE LAUNCH
   ===================================================================== */
$("extractBtn").addEventListener("click", async () => {
  const url = $("sUrl").value.trim();
  if (!url) return;
  $("extractBtn").disabled = true;
  $("missionMsg").textContent = `Fetching ${url}...`;
  try {
    const resp = await fetch("/api/extract-profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, providers: appState.creds }),
    });
    const body = await resp.json();
    if (!resp.ok) throw new Error(body.detail || "Extraction failed");
    fillMissionForm(body.profile);
    $("missionMsg").textContent = body.source_status;
    $("detailsDrawer").style.display = "block";
  } catch (err) {
    $("missionMsg").textContent = `Extract Error: ${err.message}`;
  } finally {
    $("extractBtn").disabled = false;
  }
});

$("stopScanBtn").addEventListener("click", () => {
  if (appState.pollTimer) clearInterval(appState.pollTimer);
  $("stopScanBtn").style.display = "none";
  $("startScanBtn").disabled = false;
  $("missionMsg").textContent = "Polling paused by user.";
});

$("startScanBtn").addEventListener("click", async () => {
  $("startScanBtn").disabled = true;
  $("stopScanBtn").style.display = "inline-flex";
  $("missionMsg").textContent = "Launching live multi-agent mission...";
  appState.selectedNodeId = null;

  try {
    const resp = await fetch("/api/runs/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile: readMissionProfile(), providers: appState.creds }),
    });
    const body = await resp.json();
    if (!resp.ok) throw new Error(body.detail || "Failed to start");

    appState.runId = body.run_id;
    appState.threadId = body.thread_id;
    appState.status = "running";
    appState.stage = "scout";
    appState.data = null;
    appState.livePartial = null;
    renderDagCanvas();
    switchPaneTab("left", "stream");

    if (appState.pollTimer) clearInterval(appState.pollTimer);
    appState.pollTimer = setInterval(async () => {
      const stResp = await fetch(`/api/runs/${appState.runId}/status`);
      const st = await stResp.json();
      const prog = st.progress;
      appState.stage = prog.stage;
      appState.status = prog.status;
      appState.logs = prog.logs || [];
      appState.livePartial = st.live_partial || null;

      if (prog.logs?.length) {
        $("dagSummaryText").textContent = prog.logs[prog.logs.length - 1].message;
      }
      if (st.live_partial?.candidates?.length && $("left-stream").classList.contains("active") && prog.stage === "analyst") {
        switchPaneTab("left", "overlap");
      }

      if (prog.status === "awaiting_human" || prog.status === "completed") {
        clearInterval(appState.pollTimer);
        $("stopScanBtn").style.display = "none";
        $("startScanBtn").disabled = false;
        appState.data = st.data;
        $("missionMsg").textContent = "Paused at Human Judgment Gate! Review diffs & approve in Right Pane.";
        switchPaneTab("left", "overlap");
        switchPaneTab("right", "gate");
      } else if (prog.status === "failed") {
        clearInterval(appState.pollTimer);
        $("stopScanBtn").style.display = "none";
        $("startScanBtn").disabled = false;
        $("missionMsg").textContent = `Error: ${prog.error}`;
      }
      refreshAll();
    }, 1100);
  } catch (err) {
    $("missionMsg").textContent = err.message;
    $("startScanBtn").disabled = false;
    $("stopScanBtn").style.display = "none";
  }
});

$("loadRunBtn").addEventListener("click", async () => {
  const tid = $("savedRunsSelect").value;
  if (!tid) return;
  const resp = await fetch(`/api/threads/${tid}`);
  if (!resp.ok) return;
  const data = await resp.json();
  appState.data = data;
  appState.threadId = data.thread_id;
  appState.runId = data.run_id;
  appState.stage = "checkpoint";
  appState.status = data.state?.status || "awaiting_human";
  appState.selectedNodeId = null;
  refreshAll();
});

(async function init() {
  const resp = await fetch("/api/bootstrap");
  const boot = await resp.json();
  appState.presets = boot.presets || {};
  appState.availableProviders = boot.available_providers || [];
  appState.ollamaModels = boot.ollama_models || [];
  renderProviderBadges();
  renderPresets();
  const sel = $("savedRunsSelect");
  sel.innerHTML = (boot.past_runs || []).length
    ? boot.past_runs.map((r) => `<option value="${esc(r.thread_id)}">${esc(r.startup_name)} (${esc(r.status)})</option>`).join("")
    : `<option value="">No saved threads</option>`;
  renderOutcomes(boot.outcomes);
  renderTesters(boot.tester_logs);
  renderDagCanvas();
  renderOverlapGraph();
})();
