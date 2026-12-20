const fs=require('fs');
const file='/Users/melo/Desktop/华理/实际开发/赶进度/第16课口播稿/L16-voice-script.json';
const json=JSON.parse(fs.readFileSync(file,'utf8'));
const applyOpenings=!json.authoring?.oralizationPass?.startsWith('第二轮逐页口语化');
const openings={
1:['大家好，欢迎进入第十六课。','大家好，欢迎进入第十六课。前面三节课，我们一直像画家一样在画布里生成画面；从这一课开始，换成导演思维，安排网页元素什么时候出现、怎样停下。'],
2:['这节课先比较 p5.js 和 GSAP 的两种创作思维，再认识四个核心方法和常用参数。','今天先把 p5.js 和 GSAP 的两种创作思维分开，再认识核心方法、缓动和时间线。后半段进入三个常用插件，最后完成一段 Hero 入场。'],
3:['上一课我们用 p5.js 每一帧重画画面，它很适合粒子、纹理和生成图形。','先回到 p5.js。上一课我们每一帧都在重画画面，所以它特别适合粒子、纹理和生成图形。'],
5:['这张表不用逐格背。','这张表不用逐格背，只抓住“对象从哪里来”这个差别。'],
6:['这一页的关键句是：先有元素，再有运动。','这一页只记一句话：先有元素，再有运动。GSAP 不是负责把标题画出来，而是安排现成标题怎么动。'],
7:['四个案例看起来不同，背后做的是同一件事。','看这四个案例，形式虽然不同，背后做的都是同一件事：编排网页里已经存在的元素。'],
9:['GSAP 操控的是网页元素，所以练习环境回到 HTML、CSS 和 JavaScript 三栏。','因为 GSAP 控制的是网页元素，练习环境也要回到 HTML、CSS 和 JavaScript 这三栏。'],
10:['环境跑通以后，先别急着堆效果。','环境跑通以后，先别急着堆效果。我们从一个方块、一个动作开始，把四个核心方法分清楚。'],
11:['大多数 GSAP 指令都可以拆成两部分。','大多数 GSAP 指令，都可以先拆成两部分来看：目标是谁，配置里又写了什么。'],
12:['四个方法的区别，关键在于我们知道哪一端。','四个核心方法看起来很像，真正的区别是：起点、终点，我们到底知道哪一端。'],
13:['Hero 入场最常使用 from。','做 Hero 入场时，from 很常用。因为页面最终状态已经由 CSS 排好，我们只需要告诉 GSAP 从哪里进来。'],
14:['位移、缩放、旋转和透明度，是网页入场动效里最常用的一组属性。','网页入场最常改的，就是位移、缩放、旋转和透明度。先把这几项用准，比一开始堆很多特效更重要。'],
16:['基础参数控制动画怎样播放。','属性决定“动什么”，基础参数则决定“怎么播放”。'],
17:['当目标是一组菜单项或卡片时，','如果目标是一组菜单项或卡片，'],
18:['现在对象、起点、终点和时长都已经明确。','对象、起点、终点和时长都明确以后，下一步就该问：为什么同样一秒，有的动作利落，有的动作柔和？'],
19:['三个方块都在一秒内从同一位置到达同一终点，为什么感受完全不同？','看这三个方块：同样是一秒，同样的起点和终点，为什么感受完全不同？答案就在 ease，也就是缓动。'],
21:['GSAP 的缓动名称可以拆成类型和方向。','GSAP 的缓动名称看起来多，其实可以拆成两部分：类型和方向。'],
22:['缓动最适合用眼睛和身体感受，不适合只靠名称猜。','缓动不要只靠名字猜，最有效的办法还是播放出来，用眼睛和身体去感受。'],
23:['这张对照表更适合当作起点，而不是答案。','这张对照表只能帮你找到起点，不能替你做最后选择。'],
24:['同一种缓动还可以继续微调。','同一种缓动，还可以继续调整强度、振幅和周期。'],
27:['一条动画的性格已经能够控制。','单个动作已经能控制了，接下来把多个动作放进同一条时间线。'],
28:['如果每个元素都靠 delay 排队，','如果每个元素都靠 delay 一个个排队，'],
29:['先创建一条时间线，再把动作按阅读顺序接进去。','Timeline 可以先理解成一条剪辑轨道：先创建轨道，再把动作按阅读顺序接进去。'],
30:['position 写在每个动作的最后，用来说明它在时间线的哪个位置开始。','position 参数负责回答一个问题：这一段动作，应该在时间线的什么位置开始？'],
31:['标题还没有完全停稳，副文就提前零点四秒开始，这会让两者形成连续的一口气。','看这个时间关系：标题还没完全停稳，副文就提前零点四秒开始，于是两个动作连成了一口气。'],
33:['一组动画通常共享基础时长和缓动。','一组动画往往共用同样的时长和缓动。与其每一行重复，不如把它们放进 defaults。'],
34:['页面复杂以后，','页面一复杂，'],
36:['Timeline 不只是自动播放的一串动作，','Timeline 不只是一串自动播放的动作，'],
37:['到这里，GSAP 核心已经能完成大多数入场和交互。','到这里，GSAP 核心已经能完成大多数入场和交互。下面的插件，是在核心时间线之外增加专门能力。'],
38:['插件可以理解成 GSAP 的专门能力。','插件可以理解成 GSAP 的专门工具：滚动、文字拆分、路径运动，各自解决一类问题。'],
39:['ScrollTrigger 有两种常见关系。','ScrollTrigger 最常见的有两种关系：一种是滚到位置后播放，另一种是滚多少、动画就走多少。'],
44:['滚动决定什么时候播放，下一项插件则解决标题内部怎样分组运动：按整行、按词，还是按单个字。','滚动解决“什么时候播”；下一项插件 SplitText，则解决标题内部按什么单位运动：整行、词，还是单个字。'],
45:['网页里的一段标题原本是一个整体，','网页里的一段标题，原本是一个整体；'],
48:['前两个插件分别把时间线连接到滚动，并把文字拆成可控制单元。','前两个插件，一个把时间线接到滚动，一个把文字拆成可控制单元。接下来让对象沿着指定路线运动。'],
49:['MotionPath 让元素沿一条 SVG 路径移动。','MotionPath 让元素沿 SVG 路径移动。路线已经有了，我们还要处理朝向、起止位置和不同屏幕下的缩放。'],
51:['插件先认识到这里。','插件先认识到这里。接下来把核心方法和节奏判断放进一个完整 Hero。'],
52:['静态 Hero 已经包含背景、标题、副文和按钮。','静态 Hero 里的背景、标题、副文和按钮都已经就位。现在我们只负责安排它们怎么登场。'],
53:['这份提示词可以拆成四层。','这份 Hero Prompt 可以拆成四层：结构、顺序、动作和验收。'],
54:['代码运行以后，按四个维度调整。','第一版运行以后，别凭感觉乱调。按四个维度依次看：时长、错开、缓动和幅度。'],
55:['如果动效抢戏，先减少背景和按钮的幅度，让标题成为最明确的运动重点。','进入纠偏时，先看最明显的问题。如果动效抢戏，就先减小背景和按钮的幅度，让标题重新成为运动重点。'],
56:['最后不要只问动画顺不顺，还要看它是否服务设计。','最后别只问动画顺不顺，还要问它有没有真正服务设计。'],
57:['回顾这一课，','最后把今天的路线串起来：'],
58:['现在工具箱里有两条互补主线。','现在我们的工具箱里，有两条互补主线：p5.js 负责生成画布内容，GSAP 负责编排网页元素。'],
59:['课后完善今天的 Hero 入场，也可以换一个品牌主题重新设计。','课后完善今天的 Hero 入场，也可以换一个品牌主题重新设计。重点不是多加效果，而是让顺序、节奏和品牌气质对应起来。']};
const replacements=[
['大家好，欢迎进入第十六课。前面三节课，我们一直像画家一样在画布里生成画面；从这一课开始，换成导演思维，安排网页元素什么时候出现、怎样停下。从这一课开始，我们把注意力从画布中的生成艺术，转向网页元素的精确编排。今天认识的工具叫 GSAP。','大家好，欢迎进入第十六课。前面三节课，我们一直像画家一样在画布里生成画面；从这一课开始，换成导演思维，用 GSAP 安排网页元素什么时候出现、怎样停下。'],
['今天先把 p5.js 和 GSAP 的两种创作思维分开，再认识核心方法、缓动和时间线。后半段进入三个常用插件，最后完成一段 Hero 入场。接着重点看缓动怎样改变动画性格，以及时间线怎样安排先后和重叠。最后预览三个插件，并完成一个网页 Hero 区的入场练习。','今天先把 p5.js 和 GSAP 的两种创作思维分开，再认识核心方法、缓动和时间线。后半段进入三个常用插件，最后完成一个网页 Hero 区的入场练习。'],
['前两个插件，一个把时间线接到滚动，一个把文字拆成可控制单元。接下来让对象沿着指定路线运动。第三个插件改变的是运动路线，让元素不再只走直线。','前两个插件，一个把时间线接到滚动，一个把文字拆成可控制单元。第三个插件 MotionPath，则让对象沿着指定路线运动，不再只走直线。'],
['静态 Hero 里的背景、标题、副文和按钮都已经就位。现在我们只负责安排它们怎么登场。任务不是重新设计版式，而是用一条时间线安排它们怎样登场。','静态 Hero 里的背景、标题、副文和按钮都已经就位。任务不是重新设计版式，而是用一条时间线安排它们怎样登场。'],
['没有所以消失','没有因此消失'],
['这里不是判断谁更高级，','这里不是比较谁更高级，'],['真正要先问的是','真正该先问的是'],['没有这些现成元素时，','如果页面里还没有这些元素，'],['最小示例只做一件事：','最小示例只验证一件事：'],['不要把参数表当成必须全部使用的清单。','别把参数表当成必须全部用上的清单。'],['这里的重点是建立因果：','这里要建立的是清楚的因果：'],['缓动不是装饰参数，','缓动不只是装饰参数，'],['实际比较时，','真正放在一起比较时，'],['命名不用全部背，','名称不用全部背，'],['同一个 ease 也会因为时长不同而呈现不同感受。','同一个 ease，只要时长变了，感受也会跟着变。'],['Timeline 的价值是','Timeline 真正有价值的地方，是'],['position 不是额外延迟，','注意，position 不是给每一段再加一个 delay，'],['过度重叠会让信息抢在一起，','重叠太多，信息就会抢在一起，'],['defaults 只放真正共享的参数。','defaults 里只放真正共用的参数。'],['嵌套的目的不是增加层级，','嵌套不是为了让代码看起来更复杂，'],['播放控制也要服务交互状态。','播放控制还要和真实交互状态对应。'],['插件不是越多越好，','插件不是装得越多越好，'],['注册完成不代表效果已经正确。','注册成功，只说明插件能用，不代表效果已经做对。'],['滚动动效最容易忽略的是','滚动动效最容易漏掉的是'],['固定时间过长会造成阅读压力。','固定太久，会让人感到页面被卡住，也会增加阅读压力。'],['SplitText 使用后还要检查','使用 SplitText 以后，还要检查'],['逐字入场只适合较短文字。','逐字入场更适合短标题。'],['MotionPath 的重点不是路径越复杂越好，','MotionPath 不是路径越复杂越好，'],['Hero 的目标不是让所有元素都动，','Hero 不是要让所有元素一起动，'],['提示词中的形容词要转成','Prompt 里的形容词，最后都要转成'],['四个维度不要同时修改。','这四个维度不要一次全改。'],['完成以后至少检查','完成以后，至少检查'],['可达性不是最后补丁，','可达性不是最后临时补的一层，']];
function oralize(text,page){const opening=openings[page];if(applyOpenings&&opening&&text.startsWith(opening[0]))text=opening[1]+text.slice(opening[0].length);for(const[from,to]of replacements)text=text.replace(from,to);return text.replace(/能够/g,'能').replace(/无需/g,'不用').replace(/不必(?!要)/g,'不用').replace(/例如/g,'比如').replace(/此时/g,'这时候').replace(/因此/g,'所以').replace(/进行检查/g,'检查').replace(/进行比较/g,'放在一起比较').replace(/进行验证/g,'动手验证').replace(/不用要/g,'不必要').replace(/可能所以发生/g,'可能会因此发生').replace(/没有所以消失/g,'没有因此消失').replace(/。{2,}/g,'。')}
const spokenChars=text=>(text.match(/[\u3400-\u9fffA-Za-z0-9]/g)||[]).length;
function splitSentences(text){const out=[];let current='',inQuote=false;for(const char of text){current+=char;if(char==='“')inQuote=true;if(char==='”')inQuote=false;if(!inQuote&&/[。！？；]/.test(char)){out.push(current.trim());current='';}}if(current.trim())out.push(current.trim());return out;}
function buildPrompt(page,text,description,cps){const parts=splitSentences(text);let cursor=0;const lines=parts.map((part,index)=>{const end=cursor+spokenChars(part)/cps;const line=`[${cursor.toFixed(1)}s:${end.toFixed(1)}s]【${part}】`;if(index<parts.length-1)cursor=end+(/[？]$/.test(part)?.85:/[；]$/.test(part)?.38:.5);else cursor=end;return line;});return{duration:Math.round(cursor*10)/10,prompt:[`#口播${page}`,`描述：<${description}>`,'台词：',...lines].join('\n')}}
const cps=json.timingBudget?.intended_characters_per_second||json.calibration.charactersPerSecond;
for(const page of json.pages){const old=page.audio_prompts[0].audio_prompt;const description=old.match(/描述：<([^>]*)>/)?.[1]||'自然、清楚地讲解。';page.narration=oralize(page.narration,page.page);const built=buildPrompt(page.page,page.narration,description,cps);page.plannedDurationSeconds=built.duration;page.audio_prompts=[{audio_prompt:built.prompt}];}
json.plannedSpeechCharacters=json.pages.reduce((sum,page)=>sum+spokenChars(page.narration),0);json.plannedSpeechSeconds=Math.round(json.pages.reduce((sum,page)=>sum+page.plannedDurationSeconds,0)*10)/10;
if(json.timingBudget){json.timingBudget.planned_speech_seconds=json.plannedSpeechSeconds;json.timingBudget.planned_total_seconds=Math.round((json.plannedSpeechSeconds+json.timingBudget.cover_seconds+json.timingBudget.visual_hold_seconds+json.timingBudget.page_transition_seconds+json.timingBudget.batch_gap_seconds+json.timingBudget.closing_hold_seconds+json.timingBudget.measurement_reserve_seconds)*10)/10;json.timingBudget.note='第二轮口语化后按原计划语速重算；尚未依据新音频实测收敛到2700秒。';}
json.authoring={...json.authoring,oralizationPass:'第二轮逐页口语化：强化导演视角、缓动对比、时间线节奏和插件演示；保留全部 GSAP 技术边界。',polishedAt:'2026-08-24T00:00:00+08:00'};
fs.writeFileSync(file,`${JSON.stringify(json,null,2)}\n`);
