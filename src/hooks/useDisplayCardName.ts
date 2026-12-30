import { localizedCardName } from "@/lib/localizedCardText";
import { useCard } from "@/stores/useScryfallStore";

export function useDisplayCardName(name: string | undefined): string {
  const info = useCard(name ? { name } : null)?.info;
  return name ? localizedCardName(info, name) : "";
}
