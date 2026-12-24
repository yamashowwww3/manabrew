import { accountApiOrigin } from "@/api/nicknameAccount";
import type { MatchReportPayload } from "@/lib/matchReport";

export async function submitMatchReport(
  payload: MatchReportPayload,
  token: string | null,
): Promise<void> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(`${accountApiOrigin()}/api/match-reports`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error(`match report failed: ${response.status}`);
  } finally {
    clearTimeout(timeout);
  }
}
