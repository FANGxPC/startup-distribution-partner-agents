/* ReachBridge Modern Web UI Controller */

const appState = {
  presets: {},
  availableProviders: [],
  ollamaModels: [],
  runId: "",
  threadId: "",
  data: null,
  graphFilter: "all",
  selectedNodeId: null,
  pollTimer: null,
};

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getProviderCreds() {
  return {
    groq: $("keyGroq").value.trim(),
    gemini: $("keyGemini").value.trim(),
    mistral: $("keyMistral").value.trim(),
    ollama_url: $("ollamaUrl").value.trim() || "http://localhost:11434",
  };
}

function switchView(viewName) {
  document.querySelectorAll(".nav-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === viewName);
  });
  document.querySelectorAll(".view").forEach((v) => {
    v.classList.toggle("active", v.id === `view-${viewName}`);
  });
}

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

function renderProviders() {
  const wrap = $("providerPills");
  const avail = appState.availableProviders || [];
  if (!avail.length) {
    wrap.innerHTML = `<span class="pill warn">No Free Provider Active</span>`;
    return;
  }
  const pills = avail
    .map((p) => {
      const extra = p === "ollama" && appState.ollamaModels.length ? ` (${appState.ollamaModels[0]})` : "";
      return `<span class="pill ok">${escapeHtml(p.toUpperCase() + extra)}</span>`;
    })
    .join("");
  const hint =
    avail.length === 1 && avail[0] === "ollama"
      ? `<div style="font-size:11px; color:var(--text-muted); margin-top:4px;">Offline local inference active. Add a free Groq/Gemini key for sub-second speed.</div>`
      : "";
  wrap.innerHTML = pills + hint;
}

function renderPresets() {
  const wrap = $("presetChips");
  const names = Object.keys(appState.presets || {});
  wrap.innerHTML = names
    .map((name, i) => `<button class="preset-chip ${i === 0 ? "active" : ""}" data-preset="${escapeHtml(name)}">${escapeHtml(name)}</button>`)
    .join("");

  wrap.querySelectorAll(".preset-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      wrap.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      fillMissionForm(appState.presets[chip.dataset.preset]);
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
  $("sHours").value = p.weekly_hours ?? 2.0;
}

function readMissionProfile() {
  return {
    name: $("sName").value.trim(),
    url: $("sUrl").value.trim(),
    one_liner: $("sOneLiner").value.trim(),
    target_icp: $("sIcp").value.trim(),
    niche_keywords: $("sKeywords").value,
    competitors: $("sCompetitors").value,
    verified_capabilities: $("sCaps").value.split("\n").map((s) => s.trim()).filter(Boolean),
    ltv_eur: parseFloat($("sLtv").value || "180"),
    gross_margin_pct: parseFloat($("sMargin").value || "80"),
    weekly_hours: parseFloat($("sHours").value || "2.0"),
  };
}

function renderSavedRuns(runs) {
  const sel = $("savedRunsSelect");
  if (!runs || !runs.length) {
    sel.innerHTML = `<option value="">No saved runs yet</option>`;
    return;
  }
  sel.innerHTML = runs
    .map(
      (r) =>
        `<option value="${escapeHtml(r.thread_id)}">${escapeHtml(r.startup_name)} (${escapeHtml(r.status)}) · ${escapeHtml((r.started_at || "").slice(0, 16))}</option>`
    )
    .join("");
}

function updateTopKpis(data) {
  const usage = data?.usage || {};
  const meta = data?.run_meta || {};
  $("kpiCost").textContent = `$${(usage.estimated_cost_usd || 0).toFixed(2)}`;
  $("kpiTokens").textContent = (usage.total_tokens || 0).toLocaleString();
  $("kpiCache").textContent = `${usage.cache_hits || 0} / ${usage.total_calls || 0}`;
  $("kpiRuntime").textContent = meta.agent_duration_secs ? `${Number(meta.agent_duration_secs).toFixed(1)}s` : "—";
}

function updateStepper(stage, status, logs) {
  const order = ["scout", "filter", "analyst", "strategist", "critic", "checkpoint"];
  const mappedStage = stage === "critic" ? "strategist" : stage;
  const idx = order.indexOf(stage);
  document.querySelectorAll(".step-node").forEach((el) => {
    const step = el.dataset.step;
    const sIdx = order.indexOf(step);
    el.classList.remove("running", "done");
    if (status === "awaiting_human" || status === "completed") {
      el.classList.add("done");
    } else if (step === mappedStage) {
      el.classList.add("running");
    } else if (idx > sIdx) {
      el.classList.add("done");
    }
  });
  const pill = $("liveStatusPill");
  pill.textContent = status.toUpperCase();
  pill.className = `pill ${status === "failed" ? "bad" : status === "awaiting_human" || status === "completed" ? "ok" : "info"}`;

  $("liveLogs").innerHTML = (logs || [])
    .map((l) => `<div class="log-line"><span class="log-stage">[${escapeHtml(l.stage)}]</span> ${escapeHtml(l.message)}</div>`)
    .join("");
  $("liveLogs").scrollTop = $("liveLogs").scrollHeight;
}

/* =========================================================
   INTERACTIVE SVG OVERLAP GRAPH + EVIDENCE DRAWER
   ========================================================= */
function classifyNodeColor(c) {
  if (["killed_inactive", "killed_unreachable", "killed_critic", "rejected_human"].includes(c.status)) return "red";
  if ((c.competitor_overlap && c.competitor_overlap.length > 0) || c.status === "approved") return "green";
  return "amber";
}

function renderOverlapGraph() {
  const svg = $("overlapSvg");
  const state = appState.data?.state;
  if (!state || !state.candidates) {
    svg.innerHTML = `<text x="0" y="0" text-anchor="middle" fill="#94a3b8" font-size="14">Run or load a mission to inspect the live Overlap Graph.</text>`;
    return;
  }

  const profile = state.startup_profile;
  const allCands = state.candidates;
  const cands = allCands.filter((c) => appState.graphFilter === "all" || classifyNodeColor(c) === appState.graphFilter);

  const nodes = [];
  const edges = [];

  nodes.push({ id: "STARTUP", label: profile.name, kind: "startup", x: 0, y: 0, color: "#38bdf8", r: 26 });

  const comps = profile.competitors || [];
  const compPos = {};
  comps.forEach((comp, i) => {
    const a = (2 * Math.PI * i) / Math.max(1, comps.length) - Math.PI / 2;
    const x = 115 * Math.cos(a);
    const y = 95 * Math.sin(a);
    const cid = `COMP:${comp}`;
    compPos[comp.toLowerCase()] = { id: cid, x, y };
    nodes.push({ id: cid, label: comp, kind: "competitor", x, y, color: "#a855f7", r: 19 });
    edges.push({ x1: 0, y1: 0, x2: x, y2: y, highlight: false });
  });

  cands.forEach((c, i) => {
    const tier = classifyNodeColor(c);
    const colorMap = { green: "#22c55e", amber: "#f59e0b", red: "#ef4444" };
    const radX = tier === "red" ? 330 : 255;
    const radY = tier === "red" ? 225 : 185;
    const a = (2 * Math.PI * i) / Math.max(1, cands.length) + 0.2;
    const x = radX * Math.cos(a);
    const y = radY * Math.sin(a);

    nodes.push({ id: c.id, label: c.name, kind: "partner", cand: c, x, y, color: colorMap[tier], r: tier === "red" ? 13 : 17 });
    const isSel = appState.selectedNodeId === c.id;
    edges.push({ x1: 0, y1: 0, x2: x, y2: y, highlight: isSel, color: colorMap[tier] });

    (c.competitor_overlap || []).forEach((ov) => {
      const cp = compPos[ov.toLowerCase()];
      if (cp) {
        edges.push({ x1: cp.x, y1: cp.y, x2: x, y2: y, highlight: true, color: "#22c55e" });
      }
    });
  });

  const edgeSvg = edges
    .map((e) => {
      const stroke = e.highlight ? e.color || "#38bdf8" : "rgba(148,163,184,0.22)";
      const sw = e.highlight ? 2.1 : 1;
      return `<line x1="${e.x1}" y1="${e.y1}" x2="${e.x2}" y2="${e.y2}" stroke="${stroke}" stroke-width="${sw}" />`;
    })
    .join("");

  const nodeSvg = nodes
    .map((n) => {
      const short = n.label.length > 20 ? n.label.slice(0, 19) + "…" : n.label;
      const selectedRing = appState.selectedNodeId === n.id ? `stroke="#ffffff" stroke-width="3"` : `stroke="#070b14" stroke-width="2"`;
      return `
        <g class="node-group" data-node-id="${escapeHtml(n.id)}">
          <circle cx="${n.x}" cy="${n.y}" r="${n.r}" fill="${n.color}" ${selectedRing} />
          <text x="${n.x}" y="${n.y + n.r + 14}" text-anchor="middle" fill="#e2e8f0" font-size="11" font-weight="500">${escapeHtml(short)}</text>
        </g>
      `;
    })
    .join("");

  svg.innerHTML = `${edgeSvg}${nodeSvg}`;
  svg.querySelectorAll(".node-group").forEach((g) => {
    g.addEventListener("click", () => {
      const nid = g.dataset.nodeId;
      const found = allCands.find((c) => c.id === nid);
      if (found) {
        appState.selectedNodeId = nid;
        renderOverlapGraph();
        renderEvidenceDrawer(found);
      }
    });
  });

  if (!appState.selectedNodeId && cands.length) {
    appState.selectedNodeId = cands[0].id;
    renderEvidenceDrawer(cands[0]);
  }
}

function renderEvidenceDrawer(c) {
  const d = $("evidenceDrawer");
  const tier = classifyNodeColor(c);
  const pillCls = tier === "green" ? "ok" : tier === "amber" ? "warn" : "bad";
  const evHtml = (c.evidence_items || [])
    .map(
      (ev) => `
      <div class="ev-item">
        <div style="font-weight:600; font-size:13px;">${escapeHtml(ev.title)}</div>
        <div style="font-size:11px; color:var(--text-muted); margin:3px 0;">
          ${escapeHtml((ev.published_at || "").slice(0, 16) || "no date")} · HTTP ${ev.http_status || "?"}
          ${ev.competitor_mentioned ? ` · <span class="pill ok">Mentions ${escapeHtml(ev.competitor_mentioned)}</span>` : ""}
        </div>
        ${ev.quote_verified && ev.verified_quote ? `<div class="quote-highlight">Verified Quote: “${escapeHtml(ev.verified_quote)}”</div>` : ""}
        <div style="font-size:12px; color:#cbd5e1; margin-top:4px;">${escapeHtml((ev.raw_excerpt || "").slice(0, 280))}</div>
        <a href="${escapeHtml(ev.source_url)}" target="_blank" style="color:var(--accent); font-size:11px;">Open Source URL ↗</a>
      </div>`
    )
    .join("");

  d.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:start; gap:8px;">
      <h3 style="margin:0; font-size:16px;">${escapeHtml(c.name)}</h3>
      <span class="pill ${pillCls}">${escapeHtml(c.status)}</span>
    </div>
    <p class="subtitle">${escapeHtml(c.channel_type.toUpperCase())} · Leverage <strong>${c.leverage_score}/100</strong> · Last Post: ${c.days_inactive ?? "?"}d ago</p>
    ${c.kill_reason ? `<div class="alert alert-err" style="margin-top:10px;">${escapeHtml(c.kill_reason)}</div>` : ""}
    ${c.submission_url ? `<p style="font-size:12px;"><strong>Public Submission Link:</strong> <a href="${escapeHtml(c.submission_url)}" target="_blank" style="color:var(--accent);">${escapeHtml(c.submission_url)} ↗</a></p>` : ""}
    ${c.audience_summary ? `<p style="font-size:12px;"><strong>Audience:</strong> ${escapeHtml(c.audience_summary)}</p>` : ""}
    ${(c.topic_gaps || []).length ? `<p style="font-size:12px;"><strong>Topic Gaps:</strong> ${escapeHtml(c.topic_gaps.join(" · "))}</p>` : ""}
    <div class="side-title" style="margin-top:12px;">Fetched Live Evidence (${(c.evidence_items || []).length})</div>
    ${evHtml || "<p class='subtitle'>No RSS items extracted.</p>"}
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

/* =========================================================
   DEBATE & 3-GATE HUMAN CHECKPOINT
   ========================================================= */
function updateBudgetMeter() {
  const state = appState.data?.state;
  if (!state) return;
  const budget = Math.round((state.startup_profile?.weekly_hours || 2) * 60);
  let total = 0;
  document.querySelectorAll(".chk-card").forEach((card) => {
    const dec = card.querySelector(".chk-decision").value;
    const mins = parseInt(card.querySelector(".chk-mins").value || "0", 10);
    if (dec !== "reject") total += mins;
  });
  $("budgetText").textContent = `${total} / ${budget} mins`;
  const pct = Math.min(100, Math.round((total / Math.max(1, budget)) * 100));
  const fill = $("budgetBarFill");
  fill.style.width = `${pct}%`;
  fill.classList.toggle("over", total > budget);
}

function renderCheckpointView() {
  const state = appState.data?.state;
  if (!state) return;

  const cands = state.candidates || [];
  const candMap = Object.fromEntries(cands.map((c) => [c.id, c]));
  const debates = state.debate_history || [];
  const limits = state.margin_limits || {};
  const profile = state.startup_profile || {};

  $("debateList").innerHTML = debates.length
    ? debates
        .map((d) => {
          const name = candMap[d.partner_id]?.name || d.partner_id;
          const badge = d.passed ? `<span class="pill ok">PASSED</span>` : `<span class="pill warn">FLAGGED</span>`;
          return `
            <div class="debate-item">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>Iter ${d.iteration} · ${escapeHtml(name)}</strong>${badge}
              </div>
              <div style="font-size:11px; color:var(--text-muted); margin:4px 0;">${escapeHtml(d.strategist_model)} ↔ ${escapeHtml(d.critic_model)}</div>
              ${(d.deterministic_violations || []).length ? `<div class="alert alert-err" style="margin:6px 0; padding:6px 8px; font-size:12px;">${escapeHtml(d.deterministic_violations.join(" | "))}</div>` : ""}
              ${(d.critic_issues || []).length ? `<div class="alert alert-warn" style="margin:6px 0; padding:6px 8px; font-size:12px;">${escapeHtml(d.critic_issues.join(" | "))}</div>` : ""}
            </div>
          `;
        })
        .join("")
    : `<p class="subtitle">No debate traces recorded yet.</p>`;

  $("marginCapBanner").innerHTML = `Max Safe CPA: <strong>€${limits.max_safe_cpa_eur ?? "?"}</strong> · Max Safe Rev-Share: <strong>${limits.max_safe_rev_share_pct ?? "?"}%</strong> · Weekly Budget: <strong>${profile.weekly_hours ?? 2} hrs</strong>`;

  const proposals = state.proposals || {};
  const entries = Object.entries(proposals);
  if (state.status === "completed") {
    $("checkpointCards").innerHTML = `<div class="alert alert-ok">Decisions locked &amp; LangGraph thread completed! View Partner Kits &amp; Exports in Tab 4.</div>`;
    $("resumeGraphBtn").style.display = "none";
    return;
  }
  if (!entries.length) {
    $("checkpointCards").innerHTML = `<div class="alert alert-warn">No proposals reached the checkpoint. Try broader keywords or different competitors.</div>`;
    $("resumeGraphBtn").style.display = "none";
    return;
  }

  $("resumeGraphBtn").style.display = "inline-flex";
  $("checkpointCards").innerHTML = entries
    .map(([cid, prop]) => {
      const c = candMap[cid] || { name: cid, channel_type: "podcast", leverage_score: 0, status: "needs_review" };
      const flagged = c.status === "killed_critic";
      const wc = (prop.pitch_body || "").trim().split(/\s+/).filter(Boolean).length;
      return `
        <div class="card chk-card" data-pid="${escapeHtml(cid)}" data-format="${escapeHtml(prop.deal_format)}" style="background:#0a101d;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <strong>${escapeHtml(c.name)} (${escapeHtml(c.channel_type)}) · Leverage ${c.leverage_score}/100</strong>
            <span class="pill ${flagged ? "bad" : "ok"}">${flagged ? "CRITIC FLAGGED" : "READY"}</span>
          </div>
          ${flagged ? `<div class="alert alert-warn" style="padding:6px 10px; font-size:12px;">Critic Warning: ${escapeHtml(c.kill_reason)}</div>` : ""}
          <div class="grid-4">
            <div class="field"><label>Gate 1: Decision</label>
              <select class="chk-decision">
                <option value="approve" ${!flagged ? "selected" : ""}>Approve</option>
                ${flagged ? `<option value="override_approve">Override Critic &amp; Approve</option>` : ""}
                <option value="reject" ${flagged ? "selected" : ""}>Reject</option>
              </select>
            </div>
            <div class="field"><label>Gate 2: Offer Type</label>
              <select class="chk-otype">
                <option value="Zero-Cash Swap">Zero-Cash Swap</option>
                <option value="Capped Rev-Share">Capped Rev-Share</option>
                <option value="Performance Bounty">Performance Bounty</option>
                <option value="Free Community Accounts">Free Community Accounts</option>
              </select>
            </div>
            <div class="field"><label>Offer Terms</label><input class="chk-oval" value="${escapeHtml(prop.offer_summary)}" /></div>
            <div class="field"><label>Gate 3: Prep Mins</label><input class="chk-mins" type="number" min="5" max="180" value="${prop.estimated_prep_minutes || 25}" /></div>
          </div>
          <div class="field">
            <label>Inline Pitch Editor (<span class="chk-wc mono">${wc}</span> / 145 words · Must keep citation: <em>${escapeHtml(prop.cited_episode_title)}</em>)</label>
            <textarea class="chk-pitch" rows="4">${escapeHtml(prop.pitch_body)}</textarea>
          </div>
          <div class="field"><label>Required 1-Line Strategic Rationale</label><input class="chk-rat" value="Strong ICP overlap (${escapeHtml(c.channel_type)}); fits safe unit-economics cap." /></div>
        </div>
      `;
    })
    .join("");

  document.querySelectorAll(".chk-decision, .chk-mins").forEach((el) => el.addEventListener("change", updateBudgetMeter));
  document.querySelectorAll(".chk-pitch").forEach((ta) => {
    ta.addEventListener("input", () => {
      const wc = ta.value.trim().split(/\s+/).filter(Boolean).length;
      ta.closest(".chk-card").querySelector(".chk-wc").textContent = wc;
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
      body: JSON.stringify({ decisions, providers: getProviderCreds() }),
    });
    const body = await resp.json();
    if (!resp.ok) throw new Error(body.detail || "Resume failed");
    appState.data = body;
    refreshAllViews();
    switchView("kits");
  } catch (err) {
    errBox.textContent = err.message;
    errBox.style.display = "block";
  } finally {
    $("resumeGraphBtn").disabled = false;
  }
});

/* =========================================================
   PARTNER KITS & BREAK-EVEN NEGOTIATION
   ========================================================= */
function renderKitsView() {
  const state = appState.data?.state;
  const container = $("kitsContainer");
  const exBtns = $("exportBtns");

  if (!state || !(state.human_decisions || []).length) {
    container.innerHTML = `<p class="subtitle">Approve partners at the Human Gate (Tab 3) to unlock Partner Kits and exports.</p>`;
    exBtns.innerHTML = "";
    return;
  }

  const candMap = Object.fromEntries((state.candidates || []).map((c) => [c.id, c]));
  const props = state.proposals || {};
  const approved = (state.human_decisions || []).filter((d) => d.decision !== "reject" && candMap[d.partner_id] && props[d.partner_id]);

  if (!approved.length) {
    container.innerHTML = `<p class="subtitle">No partners were approved in this thread.</p>`;
    exBtns.innerHTML = "";
    return;
  }

  const tid = appState.threadId;
  exBtns.innerHTML = `
    <a class="btn btn-sm" href="/api/threads/${tid}/export/md">Download Kits (.md)</a>
    <a class="btn btn-sm" href="/api/threads/${tid}/export/csv">Download Tracker (.csv)</a>
    <a class="btn btn-sm" href="/api/threads/${tid}/export/ics">Download Follow-Ups (.ics)</a>
  `;

  const baseUrl = state.startup_profile?.url || "https://example.com";
  container.innerHTML = approved
    .map((dec) => {
      const c = candMap[dec.partner_id];
      const p = props[dec.partner_id];
      const sep = baseUrl.includes("?") ? "&" : "?";
      const utm = `${baseUrl}${sep}utm_source=reachbridge&utm_medium=partner&utm_campaign=${encodeURIComponent(p.utm_campaign || "partner")}`;
      const pts = (p.talking_points || []).map((t) => `<li>${escapeHtml(t)}</li>`).join("");
      return `
        <div class="kit-card">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <div>
              <span class="pill info">PLUG-AND-PLAY PARTNER KIT</span>
              <h3 style="margin:6px 0 2px 0;">${escapeHtml(state.startup_profile.name)} × ${escapeHtml(c.name)}</h3>
              <span class="subtitle">${escapeHtml(dec.deal_format)} · ${escapeHtml(dec.offer_type)} (${escapeHtml(dec.offer_value)})</span>
            </div>
            <button class="btn btn-sm copy-pitch-btn" data-text="${escapeHtml(dec.edited_pitch)}">Copy Pitch</button>
          </div>
          <div class="grid-2" style="margin-top:12px;">
            <div class="ev-item">
              <div class="side-title">Approved Pitch (Subject: ${escapeHtml(p.pitch_subject)})</div>
              <div style="font-size:13px;">${escapeHtml(dec.edited_pitch)}</div>
            </div>
            <div class="ev-item">
              <div class="side-title">50-Word Newsletter Blurb &amp; Talking Points</div>
              <div style="font-size:13px; margin-bottom:8px;">${escapeHtml(p.newsletter_blurb)}</div>
              <ul style="margin:0; padding-left:18px; font-size:12px; color:#cbd5e1;">${pts}</ul>
            </div>
          </div>
          <div style="font-size:12px; color:var(--text-muted); margin-top:6px;">
            <strong>UTM Link:</strong> <code style="color:var(--accent);">${escapeHtml(utm)}</code> ·
            <strong>Day-5:</strong> ${escapeHtml(p.day5_followup)}
          </div>
        </div>
      `;
    })
    .join("");

  container.querySelectorAll(".copy-pitch-btn").forEach((b) => {
    b.addEventListener("click", () => {
      navigator.clipboard.writeText(b.dataset.text);
      b.textContent = "Copied!";
      setTimeout(() => (b.textContent = "Copy Pitch"), 1400);
    });
  });
}

$("negBtn").addEventListener("click", async () => {
  const profile = appState.data?.state?.startup_profile || readMissionProfile();
  const resBox = $("negResult");
  resBox.innerHTML = `<p class="subtitle">Calculating deterministic break-even ROI...</p>`;
  try {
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
        providers: getProviderCreds(),
      }),
    });
    const r = await resp.json();
    const cls = r.is_profitable_at_ask ? "alert-ok" : "alert-err";
    resBox.innerHTML = `
      <div class="grid-4" style="margin-bottom:10px;">
        <div class="kpi"><div class="kpi-label">Expected Signups</div><div class="kpi-val">${r.expected_paid_signups}</div></div>
        <div class="kpi"><div class="kpi-label">Expected Gross Profit</div><div class="kpi-val">€${r.expected_gross_profit_eur.toFixed(2)}</div></div>
        <div class="kpi"><div class="kpi-label">Max Safe Flat Fee</div><div class="kpi-val cyan">€${r.max_safe_flat_fee_eur.toFixed(2)}</div></div>
        <div class="kpi"><div class="kpi-label">Max Safe Bounty</div><div class="kpi-val green">€${r.max_safe_bounty_per_signup_eur.toFixed(2)}/user</div></div>
      </div>
      <div class="alert ${cls}">${escapeHtml(r.recommendation)}</div>
      ${r.counter_draft ? `<div class="ev-item"><strong>${escapeHtml(r.counter_draft.reply_subject)}</strong><p style="margin:6px 0 0 0;">${escapeHtml(r.counter_draft.reply_body)}</p></div>` : ""}
    `;
  } catch (err) {
    resBox.innerHTML = `<div class="alert alert-err">${escapeHtml(err.message)}</div>`;
  }
});

/* =========================================================
   MEMORY, TESTERS & AI DISCLOSURE
   ========================================================= */
function renderOutcomes(outcomes) {
  const wrap = $("outcomesWrap");
  if (!outcomes || !outcomes.length) {
    wrap.innerHTML = `<p class="subtitle">Approved partners will appear here for weekly reply &amp; signup tracking.</p>`;
    return;
  }
  wrap.innerHTML = `
    <table>
      <thead><tr><th>Partner</th><th>Channel</th><th>UTM</th><th>Status</th><th>Signups</th><th></th></tr></thead>
      <tbody>
        ${outcomes
          .map(
            (o) => `
          <tr data-oid="${escapeHtml(o.partner_id)}">
            <td><strong>${escapeHtml(o.partner_name)}</strong></td>
            <td>${escapeHtml(o.channel_type)}</td>
            <td class="mono" style="font-size:11px;">${escapeHtml(o.utm_campaign)}</td>
            <td>
              <select class="out-st">
                ${["pitched", "replied", "published", "declined"].map((s) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}
              </select>
            </td>
            <td><input class="out-sig" type="number" min="0" value="${o.signups_driven}" style="width:80px;" /></td>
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
        body: JSON.stringify({
          ...o,
          status: tr.querySelector(".out-st").value,
          signups_driven: parseInt(tr.querySelector(".out-sig").value || "0", 10),
        }),
      });
      btn.textContent = "Saved!";
      setTimeout(() => (btn.textContent = "Save"), 1200);
    });
  });
}

function renderTesters(logs) {
  const wrap = $("testersWrap");
  if (!logs || !logs.length) {
    wrap.innerHTML = `<p class="subtitle">No outside tester sessions logged yet.</p>`;
    return;
  }
  wrap.innerHTML = `
    <table>
      <thead><tr><th>Tester</th><th>Startup</th><th>Manual (min)</th><th>ReachBridge (min)</th><th>Unassisted</th><th>Feedback</th></tr></thead>
      <tbody>
        ${logs
          .map(
            (t) => `<tr><td>${escapeHtml(t.tester_label)}</td><td>${escapeHtml(t.startup_tested)}</td><td>${t.manual_mins}</td><td>${t.agent_mins}</td><td>${t.completed_unassisted ? "Yes" : "No"}</td><td>${escapeHtml(t.feedback)}</td></tr>`
          )
          .join("")}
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
  const data = await resp.json();
  renderTesters(data.tester_logs);
});

async function refreshDisclosure() {
  if (!appState.threadId) {
    $("disclosurePre").textContent = "Run or load a mission to generate live AI model & token disclosure telemetry.";
    return;
  }
  const resp = await fetch(`/api/threads/${appState.threadId}/export/disclosure`);
  if (resp.ok) $("disclosurePre").textContent = await resp.text();
}

$("dlDisclosureBtn").addEventListener("click", () => {
  if (appState.threadId) window.location.href = `/api/threads/${appState.threadId}/export/disclosure`;
});

function refreshAllViews() {
  updateTopKpis(appState.data);
  renderOverlapGraph();
  renderCheckpointView();
  renderKitsView();
  refreshDisclosure();
}

/* =========================================================
   BOOT & LIVE RUN POLLING
   ========================================================= */
$("checkProvidersBtn").addEventListener("click", async () => {
  const resp = await fetch("/api/providers/check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(getProviderCreds()),
  });
  const res = await resp.json();
  appState.availableProviders = res.available_providers;
  appState.ollamaModels = res.ollama_models;
  renderProviders();
});

$("startScanBtn").addEventListener("click", async () => {
  const btn = $("startScanBtn");
  const msg = $("missionMsg");
  msg.textContent = "";
  btn.disabled = true;

  try {
    const resp = await fetch("/api/runs/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile: readMissionProfile(), providers: getProviderCreds() }),
    });
    const body = await resp.json();
    if (!resp.ok) throw new Error(body.detail || "Failed to start scan");

    appState.runId = body.run_id;
    appState.threadId = body.thread_id;
    $("liveProgressCard").style.display = "block";
    updateStepper("scout", "running", [{ stage: "init", message: "Starting live multi-agent pipeline..." }]);

    if (appState.pollTimer) clearInterval(appState.pollTimer);
    appState.pollTimer = setInterval(async () => {
      const stResp = await fetch(`/api/runs/${appState.runId}/status`);
      const stData = await stResp.json();
      const prog = stData.progress;
      updateStepper(prog.stage, prog.status, prog.logs);

      if (prog.status === "awaiting_human" || prog.status === "completed") {
        clearInterval(appState.pollTimer);
        appState.data = stData.data;
        btn.disabled = false;
        refreshAllViews();
        msg.textContent = "Paused at Human Checkpoint! Inspect Overlap Graph (Tab 2) & Debate Gate (Tab 3).";
      } else if (prog.status === "failed") {
        clearInterval(appState.pollTimer);
        btn.disabled = false;
        msg.textContent = `Error: ${prog.error}`;
      }
    }, 1200);
  } catch (err) {
    msg.textContent = err.message;
    btn.disabled = false;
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
  refreshAllViews();
  switchView("graph");
});

(async function init() {
  const resp = await fetch("/api/bootstrap");
  const boot = await resp.json();
  appState.presets = boot.presets || {};
  appState.availableProviders = boot.available_providers || [];
  appState.ollamaModels = boot.ollama_models || [];
  renderProviders();
  renderPresets();
  renderSavedRuns(boot.past_runs);
  renderOutcomes(boot.outcomes);
  renderTesters(boot.tester_logs);
})();

