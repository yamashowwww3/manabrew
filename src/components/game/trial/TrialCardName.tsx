import { useDisplayCardName } from "@/hooks/useDisplayCardName";

export function TrialCardName({ name }: { name: string }) {
  return <>{useDisplayCardName(name)}</>;
}
