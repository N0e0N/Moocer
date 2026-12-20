/** Convert one timestamped voice prompt into the plain text accepted by TTS V3. */
export function extractSpokenText(value:string){
  const segments=[...value.matchAll(/【([\s\S]*?)】/g)].map(match=>match[1].trim()).filter(Boolean);
  if(segments.length)return segments.join("");
  return value
    .replace(/^#口播\d+\s*/gm,"")
    .replace(/^描述：[^\n]*\s*/gm,"")
    .replace(/^台词：\s*/gm,"")
    .replace(/^\[[\d.]+s:[\d.]+s\]\s*/gm,"")
    .replace(/[【】]/g,"")
    .trim();
}
