const fs = require('fs');
const path = require('path');

const root = '/Users/melo/Desktop/华理/实际开发/赶进度';
const lessons = [11, 12, 13, 14, 15];

// 这些替换只处理稳定的书面语句式，不改技术名词和专业判断。
const phraseRules = [
  [/无需/g, '不用'],
  [/不必(?!要)/g, '不用'],
  [/并非/g, '不是'],
  [/从而/g, '这样一来'],
  [/即可/g, '就可以'],
  [/务必/g, '一定要'],
  [/应当/g, '要'],
  [/可以理解为/g, '可以把它理解成'],
  [/进行一次/g, '来一次'],
  [/进行比较/g, '放在一起比较'],
  [/进行验证/g, '动手验证'],
  [/进行检查/g, '检查'],
  [/进行测试/g, '测试'],
  [/进行调整/g, '调整'],
  [/检查是否/g, '看看是不是'],
  [/确认是否/g, '看看是不是'],
  [/判断是否/g, '看看是不是'],
  [/若需要/g, '如果要'],
  [/仍需要/g, '还是要'],
  [/也需要/g, '也要'],
  [/还需要/g, '还要'],
  [/只需要/g, '只要'],
  [/需要先/g, '要先'],
  [/若需(?!要)/g, '如果要'],
  [/仍需(?!要)/g, '还是要'],
  [/也需(?!要)/g, '也要'],
  [/还需(?!要)/g, '还要'],
  [/只需(?!要)/g, '只要'],
  [/需先/g, '要先'],
  [/(^|[。！？；，])若/g, '$1如果'],
  [/，则/g, '，就'],
  [/；则/g, '；就'],
  [/应先/g, '最好先'],
  [/也应/g, '也要'],
  [/还应/g, '还要'],
  [/都应/g, '都要'],
  [/不需要/g, '不用'],
];

// 高密度“说明书口吻”页面单独改写开头，让讲解从眼前的画面或情境出发。
const openingOverrides = {
  '11-5': ['可以把一个软件系统想成一家餐厅。', '这页名词很多，咱们先不背，把一个软件系统想成一家餐厅就好理解了。'],
  '11-9': ['选语言时别问“哪一种最高级”，要问作品最后在哪里运行。', '真到选语言这一步，先别问“哪一种最高级”。更有用的问题是：这个作品最后要在哪里跑？'],
  '11-10': ['Vibe Coding 并没有让思考变少，只是把时间从敲语法转到了描述、审核和修正。', '说到 Vibe Coding，有个误会要先放下：它并没有让思考变少，只是把时间从敲语法，转到了描述、审核和修正上。'],
  '11-23': ['版本号的三段数字，分别表示可能不兼容的大改、保持兼容的新功能，以及修补问题的小更新。', '先看版本号那三段数字。它们不是随便排的，大致对应三种变化：可能不兼容的大改、保持兼容的新功能，以及修补问题的小更新。'],
  '12-3': ['工具选错，很像在错误的地基上盖房子。', '先想一个很常见的情况：效果怎么都调不顺，不一定是你做得不够努力，可能一开始就选错了工具。这就像在错的地基上盖房子。'],
  '12-39': ['L-System 用很少的替换规则反复生长结构。', '这页看起来很复杂，其实起点可能只有几条规则。L-System 做的事，就是让这几条替换规则一轮轮长下去。'],
  '12-48': ['AI 的上下文更像一块容量有限的工作黑板，而不是无限硬盘。', '这里可以换个比喻。AI 的上下文更像一块面积有限的工作黑板，不是什么都能一直放着的无限硬盘。'],
  '13-13': ['WebGL 模式让 p5.js 可以调用显卡去处理三维物体、光照、材质和大量粒子。', '如果你把这一页切到 WebGL，第一感受往往是：怎么连原点都换了？这不是程序出错，而是我们真的进入了另一套空间规则。WebGL 模式可以调用显卡，去处理三维物体、光照、材质和大量粒子。'],
  '13-29': ['如果图形跑到画布外，先检查坐标方向；', '真遇到画面不对，先别一口气乱改。图形跑到画布外，我们就先看坐标方向；'],
  '14-17': ['“力除以质量得到加速度”在这里主要用来制造不同手感。', '这页有个公式，但咱们先不把它当数学题。“力除以质量得到加速度”，在这里主要是帮我们做出不同的运动手感。'],
  '14-26': ['边界反弹的核心是碰到某个方向的边缘后，把那个方向的速度反过来。', '看粒子撞到边缘的那一刻，我们真正要改的只有一件事：把它在这个方向上的速度反过来。'],
  '14-31': ['声音功能需要额外的库，还要面对浏览器的自动播放限制。', '做声音作品时，最容易让人误判的一刻，就是页面打开了，却一点声音都没有。先别急着判定代码坏了：声音功能除了需要额外的库，还会受到浏览器自动播放规则的限制。'],
  '15-24': ['无缝循环的价值很直接：作品反复播放时，观众不应该被突然跳回开头提醒“视频结束了”。', '这里可以连续看两轮。如果第二轮开始时，你明显感到画面“咔”地跳了一下，循环的接缝就被看见了。无缝循环的价值就在这里：作品反复播放时，观众不会被突然跳回开头提醒“视频结束了”。'],
  '15-28': ['循环时长通常要与观看场景匹配。', '循环做顺了，下一个问题是：这一轮到底该有多长？这没有一个固定答案，得看它出现在什么场景里。'],
  '15-51': ['常见问题可以沿前面的原则回查。', '最后来做一次真实的返工。别看到哪里不对就随手调个参数，我们先问：它到底是运行、信息，还是风格层的问题？'],
};

const pageReplacements = {
  '11-6': [['把目前不需要的复杂度主动排除，是一种很重要的工程判断。', '把眼下用不到的复杂度先拿掉，项目反而会更清楚。']],
  '11-10': [['以后看到生成结果，至少做三次判断：它是否完成目标，是否引入多余复杂度，失败时能不能退回上一版。', '以后拿到生成结果，先问自己三个问题：目标做到了吗？有没有平白增加复杂度？要是这版失败，我能不能退回去？']],
  '12-54': [['整节课可以收成一条判断链：先把效果归入问题域，再决定维度和控制精度；选择工具后，用合适的算法描述生成规则；最后整理上下文，让 Agent 在明确边界内执行。', '回头看今天这张地图，其实我们一直在做同一件事：先问画面的核心动作是什么，再决定它是二维还是三维、要控制到多细。方向定了，才选工具和算法；等 Agent 真正开始做事时，再把材料、边界和检查点交代清楚。']],
  '14-3': [['每一种输入都应服务明确体验，同时向用户说明发生了什么。', '每一种输入都得有理由：它究竟为体验带来了什么，用户又知不知道正在发生什么。']],
  '14-47': [['二选一即可。', '这里不用两个都做，挑一个你更想继续调的就行。']],
  '15-2': [['这节课先看五类案例，学习怎样从成品反推视觉对象、运动方式和循环结构；再处理动态海报最容易失衡的三个问题：循环、信息密度和文字层级。', '今天不急着开新代码，先看五类成品。看的时候，我们会一边拆它用了什么对象、怎样运动、又是怎样回到开头，一边处理动态海报最容易失衡的三件事：循环、信息密度和文字层级。']],
  '15-11': [['高频闪烁还可能造成不适，最终输出要检查减少动态和闪光安全。', '高频闪烁还可能让人不适。最终输出时，要再看一眼减弱动态模式和闪光安全，别让视觉刺激变成观看负担。']],
};

const spokenChars = (s) => (s.match(/[\u3400-\u9fffA-Za-z0-9]/g) || []).length;

function polish(text, lesson, page) {
  const override = openingOverrides[`${lesson}-${page}`];
  if (override && text.startsWith(override[0])) text = override[1] + text.slice(override[0].length);
  for (const [from, to] of pageReplacements[`${lesson}-${page}`] || []) text = text.replace(from, to);
  for (const [from, to] of phraseRules) text = text.replace(from, to);
  return text
    .replace(/。{2,}/g, '。')
    .replace(/，{2,}/g, '，')
    .replace(/不是所有/g, '不是每一个');
}

function buildPrompt(page, text, cps, description) {
  const parts = text.match(/[^。！？!?；;]+[。！？!?；;]?/g) || [text];
  let cursor = 0;
  const lines = parts.map((raw, index) => {
    const part = raw.trim();
    const end = cursor + spokenChars(part) / cps;
    const line = `[${cursor.toFixed(1)}s:${end.toFixed(1)}s]【${part}】`;
    cursor = end + (index === parts.length - 1 ? 0 : /[？?]$/.test(part) ? 0.85 : 0.48);
    return line;
  });
  return {
    duration: Math.round(cursor * 10) / 10,
    prompt: [`#口播${page}`, description, '台词：', ...lines].join('\n'),
  };
}

for (const lesson of lessons) {
  const dir = path.join(root, `第${lesson}课口播稿`);
  const file = path.join(dir, `L${lesson}-voice-script.json`);
  const backup = path.join(dir, `L${lesson}-voice-script.before-asr-polish.json`);
  if (!fs.existsSync(backup)) fs.copyFileSync(file, backup);

  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  const cps = json.calibration.charactersPerSecond;
  const description = json.pages[0].audio_prompts[0].audio_prompt.split('\n')[1];
  let changedPages = 0;
  json.pages = json.pages.map((page) => {
    const narration = polish(page.narration, lesson, page.page);
    if (narration !== page.narration) changedPages += 1;
    const built = buildPrompt(page.page, narration, cps, description);
    return {
      ...page,
      narration,
      plannedDurationSeconds: built.duration,
      audio_prompts: [{ audio_prompt: built.prompt }],
    };
  });
  json.plannedSpeechCharacters = json.pages.reduce((sum, page) => sum + spokenChars(page.narration), 0);
  json.plannedSpeechSeconds = Math.round(json.pages.reduce((sum, page) => sum + page.plannedDurationSeconds, 0) * 10) / 10;
  json.authoring = {
    ...json.authoring,
    humanAsrPolish: '参考真人 ASR 的共同观察、自然因果、句长变化和画面回指；不照搬口误与过量语气词。',
    polishedAt: new Date().toISOString(),
  };
  fs.writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);

  const holdSeconds = (json.visual_holds || []).reduce((sum, hold) => sum + hold.seconds, 0);
  console.log(JSON.stringify({
    lesson,
    pages: json.pages.length,
    changedPages,
    speechMinutes: +(json.plannedSpeechSeconds / 60).toFixed(1),
    totalMinutes: +((json.plannedSpeechSeconds + holdSeconds) / 60).toFixed(1),
  }));
}
