import { describe, expect, it } from "vitest";
import { dropReadings } from "./cardReadings";

describe("dropReadings", () => {
  it("removes the readings and keeps everything else in brackets", () => {
    const card = {
      printed_name: "啓（けい）蒙（もう）の神（しん）殿（でん）",
      printed_text: "占（せん）術（じゅつ）１を行う。（あなたのライブラリーの一番上を見る。）",
      card_faces: [{ printed_name: "ギャラクシー級 （きゅう） 、U.S.S." }],
    };
    expect(dropReadings({ data: [card] }).data[0]).toEqual({
      printed_name: "啓蒙の神殿",
      printed_text: "占術１を行う。（あなたのライブラリーの一番上を見る。）",
      card_faces: [{ printed_name: "ギャラクシー級、U.S.S." }],
    });
  });

  it("takes a single card, a list of names and an empty answer", () => {
    expect(dropReadings({ printed_name: "燻（くん）蒸（じょう）" }).printed_name).toBe("燻蒸");
    expect(dropReadings({ data: ["Forest"] })).toEqual({ data: ["Forest"] });
    expect(dropReadings(null)).toBeNull();
  });
});
