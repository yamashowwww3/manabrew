const CJK = /[\u3000-\u30ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/;
const CJK_UNIT =
  /[\u3000-\u30ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]|[^\u3000-\u30ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]+/gu;
const NO_LINE_START =
  /^[、。，．・：；？！）」』】〉》〕］｝ーぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ々]/;
const NO_LINE_END = /[（「『【〈《〔［｛]$/;

/** Japanese has no spaces to wrap at: any character may start a line except closing marks. */
export function splitAtLineBreaks(text: string): string[] {
  if (!CJK.test(text)) return [text];
  const parts: string[] = [];
  for (const unit of text.match(CJK_UNIT) ?? []) {
    const last = parts.at(-1);
    if (last !== undefined && (NO_LINE_START.test(unit) || NO_LINE_END.test(last)))
      parts[parts.length - 1] = last + unit;
    else parts.push(unit);
  }
  return parts;
}
