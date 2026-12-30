import { describe, expect, it } from "vitest";

import { splitAtLineBreaks } from "@/lib/lineBreak";

describe("splitAtLineBreaks", () => {
  it("leaves a word without Japanese whole", () => {
    expect(splitAtLineBreaks("battlefield.")).toEqual(["battlefield."]);
  });

  it("breaks between Japanese characters", () => {
    expect(splitAtLineBreaks("森を引く")).toEqual(["森", "を", "引", "く"]);
  });

  it("keeps closing marks with what they close and opening marks with what they open", () => {
    expect(splitAtLineBreaks("《森》、カード。")).toEqual(["《森》、", "カー", "ド。"]);
  });

  it("keeps numbers together", () => {
    expect(splitAtLineBreaks("＋1/+1カウンター10個")).toEqual([
      "＋",
      "1/+1",
      "カ",
      "ウ",
      "ン",
      "ター",
      "10",
      "個",
    ]);
  });
});
