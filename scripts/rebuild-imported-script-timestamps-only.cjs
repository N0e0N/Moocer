const fs = require('fs');
const path = require('path');

const root = '/Users/melo/Desktop/华理/实际开发/赶进度';
const spokenChars = (text) => (text.match(/[\u3400-\u9fffA-Za-z0-9]/g) || []).length;

for (const lesson of [11, 12, 13, 14, 15]) {
  const file = path.join(root, `第${lesson}课口播稿`, `L${lesson}-voice-script.json`);
  const script = JSON.parse(fs.readFileSync(file, 'utf8'));
  const cps = script.calibration.charactersPerSecond;
  const description = script.pages[0].audio_prompts[0].audio_prompt.split('\n')[1];

  script.pages = script.pages.map((page) => {
    const segments = page.narration.match(/[^。！？!?；;]+[。！？!?；;]?/g) || [page.narration];
    let cursor = 0;
    const lines = segments.map((raw, index) => {
      const text = raw.trim();
      const end = cursor + spokenChars(text) / cps;
      const line = `[${cursor.toFixed(1)}s:${end.toFixed(1)}s]【${text}】`;
      cursor = end + (index === segments.length - 1 ? 0 : /[？?]$/.test(text) ? 0.85 : 0.48);
      return line;
    });
    return {
      ...page,
      plannedDurationSeconds: Math.round(cursor * 10) / 10,
      audio_prompts: [{audio_prompt: [`#口播${page.page}`, description, '台词：', ...lines].join('\n')}],
    };
  });
  script.plannedSpeechCharacters = script.pages.reduce((sum, page) => sum + spokenChars(page.narration), 0);
  script.plannedSpeechSeconds = Math.round(script.pages.reduce((sum, page) => sum + page.plannedDurationSeconds, 0) * 10) / 10;
  fs.writeFileSync(file, `${JSON.stringify(script, null, 2)}\n`);
  console.log(`L${lesson}: ${script.pages.length} pages, ${(script.plannedSpeechSeconds / 60).toFixed(1)} speech minutes`);
}
