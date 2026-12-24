import { useId } from "react";
import { cn } from "@/lib/utils";

interface PlayModeArtProps {
  variant: "single" | "multi";
  className?: string;
}

function seigaihaRows(baseY: number): Array<{ d: string; opacity: number }> {
  const rows: Array<{ d: string; opacity: number }> = [];
  const radius = 18;
  for (let row = 0; row < 3; row++) {
    const y = baseY + row * 16;
    const offset = row % 2 === 0 ? 0 : radius;
    for (let cx = 12 + offset; cx <= 240; cx += radius * 2) {
      rows.push({
        d: `M ${cx - radius} ${y} A ${radius} ${radius} 0 0 1 ${cx + radius} ${y}`,
        opacity: 0.8 - row * 0.18,
      });
      rows.push({
        d: `M ${cx - radius / 2} ${y} A ${radius / 2} ${radius / 2} 0 0 1 ${cx + radius / 2} ${y}`,
        opacity: 0.6 - row * 0.14,
      });
    }
  }
  return rows;
}

export function PlayModeArt({ variant, className }: PlayModeArtProps) {
  const clipId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const waves = seigaihaRows(variant === "single" ? 192 : 206);
  return (
    <svg
      viewBox="0 0 240 240"
      aria-hidden="true"
      focusable="false"
      className={cn("pointer-events-none select-none", className)}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="120" cy="118" r="104" />
        </clipPath>
      </defs>
      <circle
        cx="120"
        cy="118"
        r="104"
        className="fill-background stroke-brand-accent/50"
        strokeWidth="2"
      />
      <g clipPath={`url(#${clipId})`}>
        <circle
          cx="120"
          cy="72"
          r="42"
          className="fill-none stroke-brand-accent"
          strokeWidth="3"
          opacity="0.65"
        />
        <circle cx="120" cy="72" r="34" className="fill-primary" />
        {variant === "single" ? (
          <>
            <path d="M24 184 L92 104 Q120 88 148 104 L216 184 Z" className="fill-secondary" />
            <path
              d="M120 96 L148 104 L216 184 L120 184 Z"
              className="fill-foreground"
              opacity="0.14"
            />
            <path
              d="M92 104 Q120 88 148 104 L136 121 Q128 112 120 121 Q112 112 104 121 Z"
              className="fill-background"
            />
          </>
        ) : (
          <>
            <path d="M66 92 L82 92 L86 198 L62 198 Z" className="fill-primary" />
            <path d="M158 92 L174 92 L178 198 L154 198 Z" className="fill-primary" />
            <path
              d="M158 92 L174 92 L178 198 L166 198 Z"
              className="fill-foreground"
              opacity="0.14"
            />
            <rect x="48" y="120" width="144" height="12" rx="3" className="fill-primary" />
            <rect x="114" y="94" width="12" height="26" className="fill-primary" />
            <path
              d="M34 76 Q120 60 206 76 L201 94 Q120 80 39 94 Z"
              className="fill-primary"
            />
            <rect x="54" y="198" width="38" height="8" rx="2" className="fill-secondary" />
            <rect x="148" y="198" width="38" height="8" rx="2" className="fill-secondary" />
          </>
        )}
        {waves.map((wave, index) => (
          <path
            key={index}
            d={wave.d}
            className="fill-none stroke-brand-accent"
            strokeWidth="2.5"
            opacity={wave.opacity}
          />
        ))}
      </g>
    </svg>
  );
}
