import React from "react";
import { Check, Copy, Download, ExternalLink, Mail } from "lucide-react";
import type { DealProposal, HumanDecision, PartnerCandidate } from "../types";

interface KitsWorkspaceProps {
  approvedPairs: Array<{ cand: PartnerCandidate; prop: DealProposal; dec: HumanDecision }>;
  threadId: string;
  startupUrl: string;
  copiedId: string;
  onCopy: (id: string, text: string) => void;
}

export const KitsWorkspace: React.FC<KitsWorkspaceProps> = ({
  approvedPairs,
  threadId,
  startupUrl,
  copiedId,
  onCopy,
}) => {
  return (
    <section className="editorial-card rounded-2xl p-6 space-y-5 animate-enter">
      <div className="flex items-center justify-between gap-3 flex-wrap pb-4 border-b border-[#EAE2D4]">
        <div>
          <h3 className="font-display text-xl font-bold text-[#0C2422]">Outreach &amp; Partner Kit Studio</h3>
          <p className="text-xs text-[#455956] mt-0.5">
            Signed-off partner pitches, sponsor newsletter blurbs, talking points, UTM attribution URLs &amp; exports
          </p>
        </div>
        {approvedPairs.length > 0 && threadId && (
          <div className="flex gap-2">
            <a
              href={`/api/threads/${threadId}/export/md`}
              className="px-3.5 py-2 rounded-xl bg-[#F8F5EE] hover:bg-[#EFE9DD] border border-[#D7CEBF] text-xs font-bold text-[#0C2422] flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export Markdown
            </a>
            <a
              href={`/api/threads/${threadId}/export/csv`}
              className="px-3.5 py-2 rounded-xl bg-[#0C2422] hover:bg-[#143633] text-xs font-bold text-white flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </a>
          </div>
        )}
      </div>

      {approvedPairs.length === 0 ? (
        <div className="h-[320px] rounded-xl border border-dashed border-[#D3C9B8] bg-[#F8F5EE] flex flex-col items-center justify-center text-center p-6">
          <div className="w-12 h-12 rounded-2xl bg-[#FDF2EE] border border-[#F5C7BA] flex items-center justify-center mb-3">
            <Mail className="w-5 h-5 text-[#D9482B]" />
          </div>
          <p className="font-display text-lg font-bold text-[#0C2422]">No Approved Partner Kits Yet</p>
          <p className="text-xs text-[#455956] max-w-sm mt-1.5 leading-relaxed">
            Approve verified channels in the Decision Gate to unlock tailored outreach correspondence, newsletter blurbs, and CSV/Markdown exports.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {approvedPairs.map(({ cand, prop, dec }) => {
            const base = startupUrl || "https://example.com";
            const utm = `${base}${base.includes("?") ? "&" : "?"}utm_source=reachbridge&utm_medium=partner&utm_campaign=${encodeURIComponent(
              prop.utm_campaign
            )}`;
            return (
              <div
                key={cand.id}
                className="rounded-2xl border border-[#DFD6C7] bg-[#F8F5EE] overflow-hidden flex flex-col shadow-xs hover:shadow-md transition-shadow"
              >
                <div className="px-4 py-3 bg-[#0C2422] text-white flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold min-w-0">
                    <Mail className="w-3.5 h-3.5 text-[#E29D38] shrink-0" />
                    <span className="truncate">{cand.name}</span>
                    <span className="px-2 py-0.5 rounded bg-[#143633] border border-[#245651] text-[#A7F3D0] text-[10px] shrink-0">
                      {dec.deal_format}
                    </span>
                  </div>
                  <button
                    onClick={() => onCopy(cand.id, `Subject: ${prop.pitch_subject}\n\n${dec.edited_pitch}`)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#D9482B] hover:bg-[#C0391E] text-[11px] font-bold text-white cursor-pointer shrink-0"
                  >
                    {copiedId === cand.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedId === cand.id ? "Copied" : "Copy Email"}
                  </button>
                </div>

                <div className="px-4 py-3 border-b border-[#E5DDD0] bg-white text-xs text-[#455956] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="truncate">
                      <strong className="text-[#0C2422]">Path:</strong>{" "}
                      <a
                        href={cand.submission_url || cand.homepage_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#C0391E] font-semibold hover:underline"
                      >
                        {cand.submission_url || cand.homepage_url}
                      </a>
                    </div>
                    <ExternalLink className="w-3 h-3 text-[#6B7C78] shrink-0" />
                  </div>
                  <div>
                    <strong className="text-[#0C2422]">Subject:</strong> {prop.pitch_subject}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <strong className="text-[#0C2422]">UTM Link:</strong>{" "}
                    <code className="text-[#1C3F6E] bg-[#F2F5FA] border border-[#C6D5E8] px-1.5 py-0.5 rounded text-[10.5px] break-all">
                      {utm}
                    </code>
                    <button
                      onClick={() => onCopy(`utm-${cand.id}`, utm)}
                      className="text-[10.5px] font-bold text-[#455956] hover:text-[#0C2422] underline cursor-pointer"
                    >
                      {copiedId === `utm-${cand.id}` ? "Copied!" : "Copy UTM"}
                    </button>
                  </div>
                  <div>
                    <strong className="text-[#0C2422]">Prediction:</strong>{" "}
                    <span className="font-mono text-[#157A52] font-semibold">
                      {dec.predicted_outcome} ({dec.predicted_signups} signups)
                    </span>
                  </div>
                </div>

                <div className="p-4 text-xs text-[#112220] whitespace-pre-wrap leading-relaxed flex-1 bg-white">
                  {dec.edited_pitch}
                </div>

                <div className="px-4 py-3 bg-[#F2EDE3] border-t border-[#E5DDD0] text-xs space-y-1.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#C0391E]">
                    Partner Kit ({dec.offer_type}: {dec.offer_value})
                  </div>
                  <p className="text-[#112220] font-medium">{prop.newsletter_blurb}</p>
                  <ul className="list-disc pl-4 text-[#455956] text-[11.5px] space-y-0.5">
                    {prop.talking_points.map((tp, i) => (
                      <li key={i}>{tp}</li>
                    ))}
                  </ul>
                  <div className="text-[11px] text-[#455956] pt-1">
                    <strong className="text-[#0C2422]">Day-5:</strong> {prop.day5_followup}
                  </div>
                  <div className="text-[11px] text-[#455956]">
                    <strong className="text-[#0C2422]">Day-12:</strong> {prop.day12_followup}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

