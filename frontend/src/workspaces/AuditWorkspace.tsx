import React, { useState } from "react";
import { Check, Copy, Download } from "lucide-react";

interface AuditWorkspaceProps {
  runId: string;
  threadId: string;
  startupName: string;
  outcomes: Array<Record<string, unknown>>;
  setOutcomes: (v: Array<Record<string, unknown>>) => void;
  overrideLogs: Array<Record<string, unknown>>;
  testers: Array<Record<string, unknown>>;
  setTesters: (v: Array<Record<string, unknown>>) => void;
  disclosureMd: string;
  copiedId: string;
  onCopy: (id: string, text: string) => void;
}

export const AuditWorkspace: React.FC<AuditWorkspaceProps> = ({
  runId,
  threadId,
  startupName,
  outcomes,
  setOutcomes,
  overrideLogs,
  testers,
  setTesters,
  disclosureMd,
  copiedId,
  onCopy,
}) => {
  const [outcomeDrafts, setOutcomeDrafts] = useState<
    Record<string, { status: string; signups_driven: number; notes: string }>
  >({});
  const [savedPid, setSavedPid] = useState<string>("");
  const [testerSaved, setTesterSaved] = useState<boolean>(false);

  const [tLabel, setTLabel] = useState("");
  const [tStartup, setTStartup] = useState("");
  const [tManual, setTManual] = useState(360);
  const [tAgent, setTAgent] = useState(10);
  const [tFeedback, setTFeedback] = useState("");

  const totalPredicted = outcomes.reduce((acc, o) => acc + (Number(o.predicted_signups) || 0), 0);
  const totalActual = outcomes.reduce((acc, o) => acc + (Number(o.signups_driven) || 0), 0);

  return (
    <div className="space-y-5 animate-enter">
      {/* Calibration Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="editorial-card rounded-xl p-4">
          <div className="text-[10.5px] uppercase tracking-wider font-bold text-[#455956]">Tracked Partners</div>
          <div className="font-mono text-xl font-bold text-[#0C2422] mt-1">{outcomes.length}</div>
          <div className="text-[11px] text-[#6B7C78] mt-0.5">
            Predicted {totalPredicted} vs. {totalActual} actual signups
          </div>
        </div>
        <div className="editorial-card rounded-xl p-4">
          <div className="text-[10.5px] uppercase tracking-wider font-bold text-[#455956]">AI Override Events</div>
          <div className="font-mono text-xl font-bold text-[#0C2422] mt-1">{overrideLogs.length}</div>
          <div className="text-[11px] text-[#6B7C78] mt-0.5">Immutable SQLite judgment ledger</div>
        </div>
        <div className="editorial-card rounded-xl p-4">
          <div className="text-[10.5px] uppercase tracking-wider font-bold text-[#455956]">Outside Testers</div>
          <div className="font-mono text-xl font-bold text-[#0C2422] mt-1">{testers.length}</div>
          <div className="text-[11px] text-[#6B7C78] mt-0.5">Independent benchmark validation logs</div>
        </div>
      </div>

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Outcome Logging + Overrides */}
        <div className="editorial-card rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-lg font-bold text-[#0C2422]">
            Partner Outcome Logging &amp; Prediction Calibration
          </h3>
          {outcomes.length === 0 ? (
            <p className="text-xs text-[#6B7C78] bg-[#F8F5EE] border border-dashed border-[#D3C9B8] rounded-xl p-4">
              Approved partners appear here so you can log real replies, live publications, and paid conversions against your Decision Gate predictions.
            </p>
          ) : (
            <div className="space-y-2.5">
              {outcomes.map((o) => {
                const pid = String(o.partner_id);
                const draft = outcomeDrafts[pid] || {
                  status: String(o.status || "pitched"),
                  signups_driven: Number(o.signups_driven || 0),
                  notes: String(o.notes || ""),
                };
                return (
                  <div key={pid} className="p-3.5 rounded-xl bg-[#F8F5EE] border border-[#DFD6C7] text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0C2422] truncate">{String(o.partner_name)}</span>
                      <span className="text-[11px] text-[#455956] font-mono">
                        Predicted: <strong className="text-[#1C3F6E]">{String(o.predicted_outcome || "—")}</strong> (
                        {String(o.predicted_signups ?? 0)} signups)
                      </span>
                    </div>
                    <div className="grid grid-cols-12 gap-1.5 items-center">
                      <select
                        value={draft.status}
                        onChange={(e) => setOutcomeDrafts({ ...outcomeDrafts, [pid]: { ...draft, status: e.target.value } })}
                        className="col-span-3 h-8 px-2 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220]"
                      >
                        <option value="pitched">pitched</option>
                        <option value="replied">replied</option>
                        <option value="published">published</option>
                        <option value="declined">declined</option>
                      </select>
                      <input
                        type="number"
                        min={0}
                        value={draft.signups_driven}
                        onChange={(e) =>
                          setOutcomeDrafts({
                            ...outcomeDrafts,
                            [pid]: { ...draft, signups_driven: Number(e.target.value) },
                          })
                        }
                        className="col-span-2 h-8 px-2 rounded-lg bg-white border border-[#D7CEBF] text-xs font-mono text-[#112220]"
                        title="Actual signups driven"
                      />
                      <input
                        value={draft.notes}
                        onChange={(e) => setOutcomeDrafts({ ...outcomeDrafts, [pid]: { ...draft, notes: e.target.value } })}
                        placeholder="Outcome notes..."
                        className="col-span-5 h-8 px-2.5 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220]"
                      />
                      <button
                        onClick={async () => {
                          const resp = await fetch("/api/outcomes", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              run_id: String(o.run_id || runId || "manual"),
                              partner_id: pid,
                              partner_name: String(o.partner_name),
                              partner_key: String(o.partner_key),
                              channel_type: String(o.channel_type),
                              utm_campaign: String(o.utm_campaign || ""),
                              status: draft.status,
                              signups_driven: draft.signups_driven,
                              notes: draft.notes,
                            }),
                          });
                          if (resp.ok) {
                            const res = await resp.json();
                            setOutcomes(res.outcomes || []);
                            setSavedPid(pid);
                            setTimeout(() => setSavedPid(""), 1500);
                          }
                        }}
                        className="col-span-2 h-8 px-2 rounded-lg bg-[#0C2422] hover:bg-[#143633] text-white font-bold text-xs cursor-pointer"
                      >
                        {savedPid === pid ? "Saved" : "Save"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-[#EAE2D4] space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#455956]">
              Human Override Audit Log ({overrideLogs.length})
            </h4>
            {overrideLogs.length === 0 ? (
              <p className="text-xs text-[#6B7C78]">No Critic overrides or AI vetoes recorded yet.</p>
            ) : (
              <div className="space-y-1.5">
                {overrideLogs.map((ol, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-[#FCF6E8] border border-[#EAD29C] text-xs">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <strong className="text-[#78490A]">{String(ol.partner_name)}</strong>
                      <span className="px-2 py-0.5 rounded bg-white border border-[#EAD29C] text-[#78490A] text-[10.5px] font-bold">
                        AI: {String(ol.ai_verdict)} → Human: {String(ol.founder_action)}
                      </span>
                    </div>
                    <div className="text-[#78490A] mt-1">Rationale: {String(ol.rationale)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Outside Tester Log + Disclosure */}
        <div className="editorial-card rounded-2xl p-5 space-y-5">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0C2422] mb-2.5">Outside-Tester Timing Log</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
              <input
                value={tLabel}
                onChange={(e) => setTLabel(e.target.value)}
                placeholder="Tester #1"
                className="input-editorial h-9 px-2.5 rounded-lg text-xs outline-none"
              />
              <input
                value={tStartup}
                onChange={(e) => setTStartup(e.target.value)}
                placeholder="Startup"
                className="input-editorial h-9 px-2.5 rounded-lg text-xs outline-none"
              />
              <input
                type="number"
                value={tManual}
                onChange={(e) => setTManual(Number(e.target.value))}
                className="input-editorial h-9 px-2.5 rounded-lg text-xs font-mono outline-none"
                title="Manual baseline mins"
              />
              <input
                type="number"
                value={tAgent}
                onChange={(e) => setTAgent(Number(e.target.value))}
                className="input-editorial h-9 px-2.5 rounded-lg text-xs font-mono outline-none"
                title="ReachBridge mins"
              />
            </div>
            <div className="flex gap-2 mb-3">
              <input
                value={tFeedback}
                onChange={(e) => setTFeedback(e.target.value)}
                placeholder="Unassisted usability feedback..."
                className="input-editorial flex-1 h-9 px-3 rounded-lg text-xs outline-none"
              />
              <button
                onClick={async () => {
                  const resp = await fetch("/api/testers", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      tester_label: tLabel || "Tester",
                      startup_tested: tStartup || startupName,
                      manual_mins: tManual,
                      agent_mins: tAgent,
                      completed_unassisted: true,
                      feedback: tFeedback,
                    }),
                  });
                  if (resp.ok) {
                    const d = await resp.json();
                    setTesters(d.tester_logs || []);
                    setTesterSaved(true);
                    setTimeout(() => setTesterSaved(false), 1500);
                  }
                }}
                className="h-9 px-4 rounded-lg bg-[#0C2422] hover:bg-[#143633] text-xs font-bold text-white cursor-pointer"
              >
                {testerSaved ? "Logged" : "Log"}
              </button>
            </div>
            {testers.map((t, i) => (
              <div key={i} className="text-xs text-[#455956] py-2 border-b border-[#EAE2D4] flex justify-between gap-2">
                <span>
                  <strong className="text-[#0C2422]">{String(t.tester_label)}</strong> ({String(t.startup_tested)})
                </span>
                <span className="font-mono font-semibold text-[#157A52]">
                  {String(t.manual_mins)}m manual → {String(t.agent_mins)}m ReachBridge
                </span>
              </div>
            ))}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#455956]">AI Telemetry Disclosure</h4>
              <div className="flex items-center gap-3">
                {disclosureMd && (
                  <button
                    onClick={() => onCopy("disclosure", disclosureMd)}
                    className="text-xs text-[#455956] hover:text-[#0C2422] flex items-center gap-1 font-semibold cursor-pointer"
                  >
                    {copiedId === "disclosure" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedId === "disclosure" ? "Copied" : "Copy"}
                  </button>
                )}
                {threadId && (
                  <a
                    href={`/api/threads/${threadId}/export/disclosure`}
                    className="text-xs text-[#C0391E] hover:underline flex items-center gap-1 font-bold"
                  >
                    <Download className="w-3 h-3" /> Export .md
                  </a>
                )}
              </div>
            </div>
            <pre className="p-3.5 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] text-[11px] font-mono text-[#112220] whitespace-pre-wrap max-h-64 overflow-auto">
              {disclosureMd || "Run or load a scan to generate exact model & token telemetry."}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
};

