import React, { useEffect, useState } from "react";

/**
 * Ticking UTC desk clock with a four-bar signal meter. The meter only animates
 * while the pipeline is live; the clock always reads as quiet utility telemetry.
 */
export const LiveClock: React.FC<{ active?: boolean }> = ({ active = false }) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const clock = now.toISOString().slice(11, 19);

  return (
    <span className="inline-flex items-center gap-2 font-mono text-[10.5px] text-[#625C4F] tnum">
      <span
        className={`signal-bars ${active ? "is-live" : ""}`}
        aria-hidden="true"
        title={active ? "Agents active" : "Desk ready"}
      >
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className={active ? "text-[#0B6B4F]" : "text-[#6F695B]"}>
        {active ? "LIVE" : "DESK"}
      </span>
      <span className="text-[#2C2922]">{clock}</span>
      <span className="text-[#6F695B]">UTC</span>
    </span>
  );
};
