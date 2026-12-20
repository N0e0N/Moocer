const fs = require('fs');

const file = '/Users/melo/Desktop/华理/实际开发/赶进度/第18课口播稿/L18-voice-script.json';
const json = JSON.parse(fs.readFileSync(file, 'utf8'));
const spokenChars = text => (text.match(/[\u3400-\u9fffA-Za-z0-9]/g) || []).length;

let originalActive = 0;
let originalChars = 0;
for (const page of json.pages) {
  const prompt = page.audio_prompts[0].audio_prompt;
  for (const match of prompt.matchAll(/\[([\d.]+)s:([\d.]+)s\]【([\s\S]*?)】/g)) {
    originalActive += Number(match[2]) - Number(match[1]);
    originalChars += spokenChars(match[3]);
  }
}
const intendedCps = originalChars / originalActive;

const fullPageRewrites = {
  1: '大家好，欢迎进入第十八课。前面几课，我们一直在用 Prompt 推动具体任务。今天换个视角：不再只写下一条 Prompt，而是把这些零散经验整理成一套能长期复用的方法。',
  2: '今天的内容分成前后两部分。前半段，把 Prompt 从一句“咒语”还原成设计说明书，再学习色彩、材质、形态和动态四个关键词维度。接着，用身份、视觉、动态、交互四段式组织要求，并从案例里反向提取方法。后半段，再把一次对话沉淀成项目规则、Memory、Skill 和个人资产库。',
  3: 'AI 反复跑偏，通常不是少了某个神奇关键词，而是目标、结构和边界没有说清。稳定的 Prompt，要说明为谁做、做成什么、哪些不能改，以及怎样才算完成。今天我们沿着一条完整路径推进：先把视觉意图翻译成变量，再把稳定规则写进项目，最后把反复使用的方法封装成可调用的资产。',
  5: '先看两种写法。“做一个高级感的科技海报”，把大部分决定都留给了 AI，结果很容易变成通用模板。换成深色背景、青绿单主色、大量留白、无衬线字体、粒子缓慢漂浮，再加上四秒无缝循环，AI 才知道该控制哪些对象和参数。所以，结构化不是把句子写长，而是把感觉拆成能观察、能修改、能验收的条件。',
  8: '“高级感”本身没法直接执行，但可以继续往下拆。比如，不超过三种颜色、大量留白、低饱和、慢速动效和克制位移。这些条件不是绝对公式，却已经能拿来生成、比较和调整。以后遇到感觉词，就追问一句：它在色彩、材质、形态和运动上，分别有什么看得见的证据？Prompt 工程的核心，就是完成这次从感觉到变量的翻译。',
  18: '四段式包括身份、视觉、动态和交互。先看身份。它不是让 AI 角色扮演，而是告诉 AI 优先关注什么。比如，“从网页动效设计师的角度，优先保证真实 HTML、响应式和减少动态支持”，就比“你是世界顶级大师”更有用。再看视觉段，要写能看见的特征。与其只说“未来感”，不如写清深色背景、冷色高光、细线网格、低密度粒子和大面积留白，还要标出谁是主体，谁只能做背景。第三段是动态，负责交代时间关系。除了快慢，还要说明出现顺序、是否重叠、循环多久，以及最后停在哪里。比如，标题先稳定，粒子随后增强，按钮最后出现；循环六秒，首尾连续，文字不参与循环。最后是交互，把输入和反馈一一对应。鼠标移动改变什么，点击切换什么，滚动是触发一次还是持续控制，键盘能不能完成同样操作，都要说清楚。没有交互，这一段可以省略。写完以后，再检查四段有没有冲突。比如，视觉要求随机粒子，动态却要求完全复现；桌面要求跟随鼠标，移动端却没有鼠标。遇到冲突，要明确优先级，或者分别规定桌面和触控方案。记住这个顺序：身份决定判断标准，视觉建立静态基线，动态安排时间变化，交互说明用户怎样介入。四段式不是为了让 Prompt 变长，而是为了提前发现遗漏、冲突和没法验收的描述。',
  19: '前面学过几套框架，它们其实并不冲突。对象、动作、条件、结果，主要落在视觉、动态和交互里。主题、文字、风格、动态、输出，是海报场景的具体展开。结构、选择器、顺序、触发，则是网页时间线的工程化版本。四段式提供上层地图，到了具体项目，还是可以换成更贴近场景的字段。',
  24: '前面一直在练习怎样写 Prompt。现在换个方向：面对一件已经打动我们的作品，不从空白开始写，而是反向提取它的关键词、结构、限制条件和可变参数。',
  29: '一份好 Prompt，可以解决眼前这一次任务。但下次打开新对话，项目背景、视觉规则和文件位置，可能还得重新解释。下面开始解决长期协作的问题：哪些信息留在这次 Prompt，哪些写进项目文档，哪些应该变成规则或 Skill。',
  32: '遇到一条信息，先看它该放在哪里。只影响这一次的要求，放在 Prompt。以后每次都必须遵守的规则，放进 AGENTS.md。稳定的品牌色、组件和设计决策，写进 Markdown 文档。有帮助、但不强制的个人偏好，可以交给 Memory。能够重复执行的方法，做成 Skill。至于 Figma、GitHub 这些外部系统里的最新内容，要通过连接能力读取。把信息分对层，往往比继续加长 Prompt 更有效。',
  36: '项目事实可以按用途拆进 Markdown。PROJECT 记录项目目标、受众和术语；DESIGN_SYSTEM 记录颜色、字体、间距和组件；MOTION 记录节奏、缓动和降级；DECISIONS 记录关键取舍；QA 记录交付检查；ASSETS 记录素材位置和许可。文档不是越多越专业，关键是每类事实都有清楚的归宿，也有人持续维护。小项目只建真正需要的两三份就够了。',
  43: '重复工作出现时，先别急着自己造一个 Skill。先看看 Codex 已有的 Skills、Plugins 和可信仓库。找到候选以后，要读完整说明，并检查触发条件、执行步骤、脚本、联网和写入行为、依赖以及许可证。只有成熟方案覆盖不了自己的品牌方法、资产或验收标准时，再创建个人 Skill。复用可以减少重复踩坑，但前提是先确认它真的适合当前项目。',
  47: '成熟的 Skill，会把不同复杂度放到合适的位置。参考型 Skill 让主说明负责指路，详细规范按需放进 references。脚本型 Skill 把渲染、检查、转换这类确定性工作放进 scripts。流程型 Skill 则把正确顺序、权限边界、证据和完成标准说清楚。好 Skill 不一定文件多。关键是把重复判断和易错步骤放对层，让每次任务既节省上下文，又能验证结果。',
  55: 'scripts、references 和 assets，各自负责一类内容。需要运行的自动化放进 scripts，比如截图、转换和 token 检查。需要阅读的知识放进 references，比如品牌规范、组件模式和真实踩坑。产出时直接复用的文件放进 assets，比如 Logo、字体、图标和模板。判断时只问一句：这份内容是要运行、要阅读，还是要拿来产出？分清以后，Agent 才能在正确的时机使用它。',
  56: '设计 Skill 的材料，应该来自真实项目。设计稿提供布局和组件，代码仓提供 token 和技术限制，规范文档提供品牌要求与验收标准，参考图提供关键词，踩坑记录提供原因和正确做法。整理时，先把重复内容去掉，再把可重复流程、按需知识、可执行检查和可复用资产分开。别从空白出发，想象一套所谓完美流程。',
  58: '创建个人 Skill 时，别只说“帮我做一个设计 Skill”。先准备两三个真实任务，让 skill-creator 围绕这些任务追问。哪些请求应该触发？需要什么输入？输出和验收是什么？哪些步骤保留判断，哪些交给脚本？references 和 assets 又分别需要什么？真实任务会暴露边界，也能帮助我们生成最小而准确的结构。',
  65: '以高还原度网页为例，先准备 Figma、参考图、代码仓和品牌资产。任务开始后，先读取 AGENTS 和设计系统，再调用 Skill 的核心流程。需要细节时，再读取 references；需要现成资源时，复用 assets；需要稳定执行的步骤时，运行 scripts。最后，完成多尺寸、视觉、性能和边界验收。Skill 不会替代 Prompt，它保存的是 Prompt 背后的方法、知识、资产和检查。',
  66: '最后，把各层的职责再连起来。Prompt 负责说清这一次。项目规则和 Markdown 负责保存必须遵守的规则与稳定事实。Memory 带回辅助偏好。成熟 Skill 复用已有方法，个人 Skill 封装专有流程，资产库则负责长期积累。这里没有哪一层天然更高级。只有当问题已经稳定、重复，而且能够验证时，才值得把它放进更长期的层。',
  68: '最后回顾整条方法链。先用视觉关键词和四段式说清设计意图。再用 AGENTS 和 Markdown 保存规则与事实，把 Memory 放在辅助位置。接着，先审查能复用的成熟 Skill；确实有专有需求，再创建个人 Skill。最后，把规则、知识、工具、素材和证据放进资产库。Prompt 决定一次对话能做到多好，系统化上下文则决定长期协作能不能稳定。',
  69: '以后遇到新任务，先问五个问题。第一，这一次的目标是什么？第二，需要哪些上下文、边界和完成标准？第三，哪些规则必须长期保留，哪些事实应该写进可维护的文档？第四，有没有成熟的 Skill 或 Plugin 可以先审查、再复用？第五，哪些重复步骤、知识和资产值得封装？这五个问题，会带着我们从眼前任务逐步走向长期系统，比寻找一条万能 Prompt 更可靠。'
};

const replacements = [
  ['凭直觉说风格，很容易只顾颜色，忘记材质、形态和运动。', '凭直觉说风格，很容易只顾颜色，却忘了材质、形态和运动。'],
  ['每一维都先问“这个作品的取值是什么”，有用的才写进 Prompt。', '每一维都先问一句：“这个作品的取值是什么？”真正有用的，再写进 Prompt。'],
  ['这里最有用的是数量和关系，而不是罗列很多色名。', '这里真正有用的是颜色的数量和关系，不是罗列一串色名。'],
  ['描述时不要只写“有质感”，要点明是哪一种材质，以及它出现在哪个区域。', '描述时，别只写“有质感”。要说清是哪一种材质，它出现在哪个区域。'],
  ['动态描述先回答四个问题：', '描述动态时，先回答四个问题：'],
  ['写 Prompt 前，把色彩、材质、形态和动态快速过一遍。', '写 Prompt 以前，把色彩、材质、形态和动态快速过一遍。'],
  ['四项完成后，我们得到的不是一张截图说明，而是一份可以再次运行的设计配方。', '做完这四项，我们得到的就不再是一张截图说明，而是一份可以再次运行的设计配方。'],
  ['不要寻找万能文件。', '别去寻找一个万能文件。'],
  ['判断一条内容是否该进入这里，可以问：', '判断一条内容要不要放进这里，可以问一句：'],
  ['不要把所有规范复制进 AGENTS.md，也不要要求每次先读完整个 docs。', '别把所有规范都复制进 AGENTS.md，也别要求每次任务都先读完整个 docs。'],
  ['Memory 适合保存沟通偏好和反复出现的背景，例如', 'Memory 适合保存沟通偏好和反复出现的背景，比如'],
  ['可以看五个信号：', '可以看五个信号：'],
  ['一个最小 Skill，只需要 SKILL.md。', '最小的 Skill，只需要一个 SKILL.md。'],
  ['判断题交给 Agent，机械题交给脚本。', '需要判断的事交给 Agent，机械而固定的事交给脚本。'],
  ['这个顺序叫渐进披露。', '这就叫渐进披露。'],
  ['例如移动端截图看起来正常，', '比如，移动端截图看起来正常，'],
  ['个人资产库不只是收藏夹。', '个人资产库不能只是一个收藏夹。'],
  ['课后不要求一次完成全部系统。', '课后不用一次搭完全部系统。']
];

function oralize(text, page) {
  if (fullPageRewrites[page]) text = fullPageRewrites[page];
  for (const [from, to] of replacements) text = text.replace(from, to);
  return text
    .replace(/能够/g, '能')
    .replace(/无需/g, '不用')
    .replace(/不必(?!要)/g, '不用')
    .replace(/例如/g, '比如')
    .replace(/此时/g, '这时候')
    .replace(/进行检查/g, '检查')
    .replace(/进行比较/g, '放在一起比较')
    .replace(/进行验证/g, '动手验证')
    .replace(/。{2,}/g, '。');
}

function splitSentences(text) {
  const out = [];
  let current = '';
  let inQuote = false;
  for (const char of text) {
    current += char;
    if (char === '“') inQuote = true;
    if (char === '”') inQuote = false;
    if (!inQuote && /[。！？；]/.test(char)) {
      out.push(current.trim());
      current = '';
    }
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

function buildPrompt(page, text, description, cps) {
  const parts = splitSentences(text);
  let cursor = 0;
  const lines = parts.map((part, index) => {
    const end = cursor + spokenChars(part) / cps;
    const line = `[${cursor.toFixed(1)}s:${end.toFixed(1)}s]【${part}】`;
    if (index < parts.length - 1) cursor = end + (/[？]$/.test(part) ? .85 : /[；]$/.test(part) ? .38 : .5);
    else cursor = end;
    return line;
  });
  return {
    duration: Math.round(cursor * 10) / 10,
    prompt: [`#口播${page}`, `描述：<${description}>`, '台词：', ...lines].join('\n')
  };
}

for (const page of json.pages) {
  const old = page.audio_prompts[0].audio_prompt;
  const description = old.match(/描述：<([^>]*)>/)?.[1] || '自然、清楚地讲解。';
  page.narration = oralize(page.narration, page.page);
  const built = buildPrompt(page.page, page.narration, description, intendedCps);
  page.plannedDurationSeconds = built.duration;
  page.audio_prompts = [{ audio_prompt: built.prompt }];
}

json.plannedSpeechCharacters = json.pages.reduce((sum, page) => sum + spokenChars(page.narration), 0);
json.plannedSpeechSeconds = Math.round(json.pages.reduce((sum, page) => sum + page.plannedDurationSeconds, 0) * 10) / 10;
if (json.timingBudget) {
  json.timingBudget.plannedSpeechSeconds = json.plannedSpeechSeconds;
  json.timingBudget.totalPlannedSeconds = Math.round((json.plannedSpeechSeconds + json.timingBudget.visualHoldSeconds + json.timingBudget.coverSeconds + json.timingBudget.pageTransitionSeconds + json.timingBudget.batchGapSeconds + json.timingBudget.closingSeconds + json.timingBudget.reserveSeconds) * 10) / 10;
  json.timingBudget.note = '第二轮逐页口语化后按本课原分段有效语速重算；尚未依据新音频实测收敛到2700秒。';
}
json.authoring = {
  ...json.authoring,
  oralizationPass: '第二轮逐页口语化：拆解 Prompt、AGENTS、Markdown、Memory、Skill 与 Plugin 的密集概念；强化口头转场、层级提示和安全边界。',
  polishedAt: '2026-08-24T00:00:00+08:00'
};

fs.writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
