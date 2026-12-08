import React, { useState } from "react";
import { CheckCircle2, Loader2, X } from "lucide-react";
import type {
  CritiqueHistoryItem,
  PartnerCandidate,
  ProviderCredentials,
  RunDataPayload,
  UsageSummary,
} from "../types";

interface InspectorDrawerProps {
  drawer: { title: string; kind: "settings" | "trace"; nodeId?: string };
  onClose: () => void;
  creds: ProviderCredentials;
  setCreds: React.Dispatch<React.SetStateAction<ProviderCredentials>>;
  availableProviders: string[];
  ollamaModels: string[];
  onVerifyProviders: (creds: ProviderCredentials) => Promise<{ available_providers?: string[]; ollama_models?: string[] }>;
  activeDebates: CritiqueHistoryItem[];
  activeCandidates: PartnerCandidate[];
  status: string;
  runData: RunDataPayload | null;
  activeUsage?: UsageSummary;
}

export const InspectorDrawer: React.FC<InspectorDrawerProps> = ({
  drawer,
  onClose,
  creds,
  setCreds,
  availableProviders,
  ollamaModels,
  onVerifyProviders,
  activeDebates,
  activeCandidates,
  status,
  runData,
  activeUsage,
}) => {
  const [verifying, setVerifying] = useState(false);
  const [verifiedMsg, setVerifiedMsg] = useState("");

  const handleVerify = async () => {
    setVerifying(true);
    setVerifiedMsg("");
    try {
      const res = await onVerifyProviders(creds);
      const list = res.available_providers || [];
      setVerifiedMsg(
        list.length > 0
          ? `Active providers: ${list.join(", ")}${res.ollama_models?.length ? ` (${res.ollama_models.join(", ")})` : ""}`
          : "No cloud/local keys detected — Zero-Key Extractive NLP Mode is ready."
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0C2422]/45 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-white border-l border-[#DFD6C7] p-6 overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5 pb-3 border-b border-[#E5DDD0]">
          <h2 className="font-display text-lg font-bold text-[#0C2422]">{drawer.title}</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#F8F5EE] text-[#455956] cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {drawer.kind === "settings" ? (
          <div className="space-y-4 text-xs">
            <p className="text-[#455956] leading-relaxed">
              Configure <strong>any</strong> free provider: Groq, Google AI Studio, OpenRouter (:free), Hugging Face, local Ollama, or Zero-Key Extractive NLP fallback. Keys stay in session memory and are never committed.
            </p>

            {/* Current Active Providers Banner */}
            <div className="p-3 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] space-y-1.5">
              <div className="text-[10.5px] uppercase tracking-wider font-bold text-[#455956]">
                Currently Detected
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableProviders.length > 0 ? (
                  availableProviders.map((p) => (
                    <span
                      key={p}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EEF8F2] border border-[#B8DFC9] text-[#0D4A31] font-mono text-[10.5px] font-bold"
                    >
                      <CheckCircle2 className="w-3 h-3 text-[#157A52]" />
                      {p === "ollama" && ollamaModels[0] ? `ollama:${ollamaModels[0]}` : p}
                    </span>
                  ))
                ) : (
                  <span className="text-[11px] font-semibold text-[#78490A]">
                    Zero-Key Extractive NLP Mode (no live LLM keys active)
                  </span>
                )}
              </div>
            </div>

            {(
              [
                ["groq", "Groq API Key (Free Tier)"],
                ["gemini", "Google AI Studio Key (Free Tier)"],
                ["openrouter", "OpenRouter API Key (:free models)"],
                ["huggingface", "Hugging Face Token (Free Inference)"],
              ] as const
            ).map(([k, label]) => (
              <div key={k}>
                <label className="block text-[10.5px] uppercase text-[#455956] font-bold mb-1">
                  {label}
                </label>
                <input
                  type="password"
                  value={creds[k]}
                  onChange={(e) => setCreds({ ...creds, [k]: e.target.value })}
                  placeholder={`Optional ${k} key`}
                  className="input-editorial w-full px-3 py-2 rounded-lg text-xs outline-none"
                />
              </div>
            ))}

            <div>
              <label className="block text-[10.5px] uppercase text-[#455956] font-bold mb-1">
                Local Ollama URL
              </label>
              <input
                value={creds.ollama_url}
                onChange={(e) => setCreds({ ...creds, ollama_url: e.target.value })}
                className="input-editorial w-full px-3 py-2 rounded-lg text-xs font-mono outline-none"
              />
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2.5 text-[#112220] cursor-pointer">
                <input
                  type="checkbox"
                  checked={creds.use_local_ollama}
                  onChange={(e) => setCreds({ ...creds, use_local_ollama: e.target.checked })}
                  className="accent-[#0C2422] w-4 h-4"
                />
                <span>Enable local Ollama execution ({ollamaModels[0] || "auto-detect"})</span>
              </label>
              <label className="flex items-center gap-2.5 text-[#112220] cursor-pointer">
                <input
                  type="checkbox"
                  checked={creds.allow_zero_key_fallback}
                  onChange={(e) => setCreds({ ...creds, allow_zero_key_fallback: e.target.checked })}
                  className="accent-[#0C2422] w-4 h-4"
                />
                <span>Enable Zero-Key Extractive NLP Fallback if no keys exist</span>
              </label>
            </div>

            {verifiedMsg && (
              <div className="p-3 rounded-xl bg-[#EEF8F2] border border-[#B8DFC9] text-[11.5px] text-[#0D4A31] font-medium">
                {verifiedMsg}
              </div>
            )}

            <button
              onClick={handleVerify}
              disabled={verifying}
              className="cta-vermilion w-full py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {verifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Verify Providers
            </button>
          </div>
        ) : (
          <pre className="p-3.5 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] text-[11px] font-mono text-[#112220] whitespace-pre-wrap">
            {JSON.stringify(
              drawer.nodeId === "strategist" || drawer.nodeId === "critic"
                ? activeDebates
                : drawer.nodeId === "checkpoint"
                ? {
                    status,
                    margin_limits: runData?.state?.margin_limits,
                    decisions: runData?.state?.human_decisions,
                    usage: activeUsage,
                  }
                : activeCandidates.slice(0, 6).map((c) => ({
                    name: c.name,
                    type: c.channel_type,
                    status: c.status,
                    signals: c.signal_breakdown,
                    kill_reason: c.kill_reason,
                  })),
              null,
              2
            )}
          </pre>
        )}
      </div>
    </div>
  );
};

