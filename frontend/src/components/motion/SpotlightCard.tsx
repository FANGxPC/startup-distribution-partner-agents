import React, { useRef } from "react";

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  spotColor?: string;
  children: React.ReactNode;
}

/**
 * Smoked-glass obsidian card with 60fps cursor-tracking radial sheen via CSS variables.
 * Uses direct DOM style mutation on pointer move so hover never triggers React re-renders.
 */
export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  spotColor = "rgba(20, 164, 178, 0.13)",
  className = "",
  style,
  onMouseMove,
  children,
  ...rest
}) => {
  const ref = useRef<HTMLDivElement | null>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
      el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
    }
    onMouseMove?.(e);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      style={
        {
          "--spot-color": spotColor,
          ...style,
        } as React.CSSProperties
      }
      className={`glass-panel paper-card spotlight-card ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};
