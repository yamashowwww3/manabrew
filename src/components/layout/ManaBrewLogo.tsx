import { APP_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";

// Brand mark for れっつごーPT東京: a shu-iro (vermilion) hinomaru disc with a
// subtle gold ring, next to the wordmark. Component name kept from upstream.
export function ManaBrewLogo({
  variant = "horizontal",
  height = 56,
  className,
  decorative = false,
}: {
  variant?: "horizontal" | "symbol";
  height?: number;
  className?: string;
  decorative?: boolean;
}) {
  const disc = Math.round(height * 0.62);
  return (
    <span
      className={cn("inline-flex items-center gap-2.5", className)}
      style={{ height }}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : APP_NAME}
      aria-hidden={decorative || undefined}
    >
      <svg
        width={disc}
        height={disc}
        viewBox="0 0 48 48"
        className="shrink-0"
        focusable="false"
        aria-hidden
      >
        <circle cx="24" cy="24" r="22" fill="none" stroke="#C9A227" strokeWidth="1.6" opacity="0.85" />
        <circle cx="24" cy="24" r="16.5" fill="#C73E2E" />
        <path
          d="M7 33c5.5-4.4 11-4.4 17 0s11.5 4.4 17 0"
          fill="none"
          stroke="#F7F1E3"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.9"
        />
      </svg>
      {variant === "horizontal" && (
        <span
          className="whitespace-nowrap font-serif font-bold tracking-wide text-foreground"
          style={{ fontSize: Math.max(15, Math.round(height * 0.42)), lineHeight: 1.1 }}
        >
          れっつごー<span className="text-primary">PT</span>東京
        </span>
      )}
    </span>
  );
}
