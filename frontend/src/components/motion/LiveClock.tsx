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
    <span className="inline-flex items-center gap-2 font-mono text-[10.5px] text-[#9D9A92] tnum">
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
      <span className={active ? "text-[#34C98A]" : "text-[#8F8C85]"}>
        {active ? "LIVE" : "DESK"}
      </span>
      <span className="text-[#D8D5CF]">{clock}</span>
      <span className="text-[#8F8C85]">UTC</span>
    </span>
  );
};
