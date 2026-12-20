const fs=require('fs');
const file='/Users/melo/Desktop/华理/实际开发/赶进度/第17课口播稿/L17-voice-script.json';
const json=JSON.parse(fs.readFileSync(file,'utf8'));
const applyOpenings=!json.authoring?.oralizationPass?.startsWith('第二轮逐页口语化');
const spokenChars=text=>(text.match(/[\u3400-\u9fffA-Za-z0-9]/g)||[]).length;
let originalActive=0,originalChars=0;
for(const page of json.pages){const prompt=page.audio_prompts[0].audio_prompt;for(const m of prompt.matchAll(/\[([\d.]+)s:([\d.]+)s\]【([\s\S]*?)】/g)){originalActive+=Number(m[2])-Number(m[1]);originalChars+=spokenChars(m[3]);}}
const intendedCps=originalChars/originalActive;
const openings={
1:['大家好，欢迎进入第十七课。','大家好，欢迎进入第十七课。上一课我们用时间线安排网页元素登场；这一课，把时间线接到滚动条上，让观众的浏览动作参与播放。'],
2:['今天先看四类真实网页动效，再深入 ScrollTrigger 的触发位置、滚动同步和固定效果。','今天先看四类真实网页动效，再把 ScrollTrigger 的触发、同步和固定效果拆开。后半段比较 p5.js 与 GSAP，最后把技术选择落到品牌动态。'],
3:['上一课的 Hero 在页面加载时自动播放，观看者只能看着它走完。','上一课的 Hero 一加载就自动播放，观看者只能看着它走完。今天我们把播放头交给滚动条：往下滚就前进，往回滚也能倒着看。'],
5:['这四类案例都在使用 GSAP，但内容来源并不相同。','看这四类案例，它们都用了 GSAP，处理的内容却不一样：页面区块、Logo 路径、真实文字和产品图像。'],
6:['滚动叙事不是把所有内容一起放进视口，而是按照阅读顺序逐段交代。','滚动叙事不是把所有内容一起塞进视口，而是跟着阅读顺序，一段一段交代。'],
8:['这类 Logo 看起来像线条正在被画出来，真正变化的通常不是路径形状，而是描边可见的长度。','这类 Logo 看起来像现场画出来的，其实路径形状通常没变，变化的是描边露出了多少。'],
11:['文字入场仍然从真实 HTML 开始。','文字入场还是从真实 HTML 开始。SplitText 只是为了运动把它临时拆开，不应该让文字失去语义。'],
14:['产品展示常把主图暂时固定在屏幕上，再让缩放、旋转或细节揭示跟随滚动。','产品展示经常先把主图固定住，再让缩放、旋转和细节揭示跟着滚动发生。这里会同时用到 pin 和 scrub。'],
17:['高质量动效不是特效堆得多，而是三件事同时成立。','高质量网页动效，不是特效堆得多，而是三件事同时成立：结构清楚、节奏合理、运行稳定。'],
18:['GSAP 的优势不只是效果丰富。','GSAP 的优势不只是效果多，更重要的是时间线关系清楚、插件分工明确，也方便反复调整。'],
19:['四类案例先看到这里。','四类案例先看到这里。下面不再只看结果，而是打开 ScrollTrigger，看看滚动关系到底怎样写。'],
20:['给一条 tween 或 timeline 增加 scrollTrigger 配置，就把原来的时间动画接到了滚动条件上。','给 tween 或 timeline 加上 scrollTrigger 配置，原来的时间动画就有了滚动条件。'],
21:['start 和 end 最容易混淆，因为每个位置都写了两个值。','start 和 end 最容易看乱，因为每一项都写了两个位置。先把它读成“谁碰到谁”。'],
22:['markers 是学习和调试 ScrollTrigger 最直接的工具。','学习 ScrollTrigger 时，markers 是最直接的调试工具。它会把开始线、结束线和触发位置直接画在页面上。'],
24:['这段代码为每张卡片分别建立滚动缩放和固定规则。','看这组堆叠卡片，每张卡片都有自己的缩放和固定规则，多个触发器在同一页协作。'],
25:['scrub 打开以后，动画不再按自己的时钟播完，而是跟随滚动进度。','scrub 打开以后，动画不再按自己的时钟播完，而是把播放头交给滚动条。'],
27:['pin 会把触发元素暂时固定在屏幕上，其他内容继续滚动。','pin 会让触发元素暂时停在屏幕上，而其他内容继续滚动。关键不只是“固定”，还要处理它什么时候释放。'],
28:['把整条 Timeline 交给一个 ScrollTrigger，就能让标题、图片和正文在同一段滚动里依次揭示。','把整条 Timeline 交给一个 ScrollTrigger，标题、图片和正文就能在同一段滚动里按顺序揭示。'],
29:['平滑滚动可以减少原生滚动的跳顿，但它必须和 GSAP 的更新循环正确同步。','平滑滚动看起来更连贯，但它必须和 GSAP 的更新循环同步。否则画面虽然“滑”，触发位置却可能对不上。'],
30:['参数已经认识完，下一步解决更实际的问题：','参数认识完以后，下一步更实际：'],
31:['单张动态海报通常只有一个画面和一组参数，滚动网页却同时包含页面结构、元素选择器、内部时间线和滚动条件。','单张动态海报通常只有一组画面；滚动网页却同时有页面结构、元素选择器、内部时间线和滚动条件。描述不清，AI 很容易从第一步就选错对象。'],
32:['向 AI 描述一段复杂动效，先写四件事。','向 AI 描述复杂网页动效，先写四件事：页面结构、元素选择器、动效顺序和滚动条件。'],
33:['除了画面要求，还要说明代码怎样组织。','除了画面效果，还要告诉 AI 代码怎样组织，哪些参数集中管理，哪些部分需要单独测试。'],
34:['完整提示词先定义一个 story 区块和三个内部元素，再说明标题、图片、正文的入场顺序。','来看完整 Prompt。先定义 story 区块和内部元素，再写标题、图片、正文的顺序，最后补滚动范围和验收条件。'],
35:['第一版运行后先开 markers，不要立刻隐藏辅助线。','第一版运行以后，先把 markers 打开，不要急着隐藏辅助线。'],
36:['修改指令要描述可见问题和目标变化。','对话式迭代时，要写清眼前看见的问题、希望怎样变化，以及哪些部分保持不动。'],
37:['滚动时间线已经能够搭建。','滚动时间线已经能搭建了。接下来回到工具选型：同样是文字动效，什么时候用 p5.js，什么时候用 GSAP？'],
38:['同样是标题逐字入场，p5.js 和 GSAP 走的是两条不同路线。','同样是标题逐字入场，p5.js 和 GSAP 走的是两条完全不同的路线。先别急着判断谁更好，看文字在作品里究竟扮演什么角色。'],
39:['文字排版上，Canvas 里的字是绘制结果，真实 HTML 则保留浏览器的排版、选择和语义。','先看排版和语义。Canvas 里的字是绘制结果；真实 HTML 则保留浏览器的排版、选择和语义。'],
40:['性能差异来自对象模型。','再看性能和输出。差异不只来自库名，更来自它们管理的对象模型。'],
41:['如果任务是生成粒子、噪声纹理、大量对象和算法图形，p5.js 更自然。','如果任务核心是粒子、噪声、大量对象和算法图形，p5.js 更自然；如果核心是网页标题、按钮和滚动区块，GSAP 更直接。'],
42:['工具也可以组合。','当然，两条主线也可以组合。比如 p5.js 负责背景粒子，GSAP 负责编排上层文字。'],
43:['面对新需求，先问一句：我要动的是从零生成的视觉，还是已有的真实元素？','面对新需求，先问一句就够了：我要动的，是从零生成的视觉，还是页面里已有的真实元素？'],
44:['工具边界已经清楚，最后把技术选择转成品牌表达。','工具边界清楚以后，最后把技术选择转成品牌表达：同样的位移和淡入，怎样做出沉稳、活泼或克制？'],
45:['练习有三个方向。','品牌练习有三个方向，选一个完成就可以。'],
46:['先把气质词翻译成可以修改的技术选择。','先别直接写“高级”“年轻”。把气质词翻译成能修改的时长、缓动、幅度和先后顺序。'],
47:['品牌 Prompt 仍然沿用四件套。','品牌 Prompt 仍然沿用四件套：结构、选择器、顺序和滚动条件，再补一条不能破坏的设计边界。'],
48:['气质不符，先回到缓动和时长，不要立刻换整套结构。','如果气质不对，先回到缓动和时长，不要立刻推翻整套结构。'],
49:['完成后用三项标准评价。','完成以后，用三项标准评价：气质是否一致、信息层级是否清楚、运行和返回是否稳定。'],
50:['版本 A 使用较慢的 power2.inOut，位移克制，整体更沉稳。','最后把两个版本并排播放。版本 A 使用较慢的 power2.inOut 和克制位移，整体更沉稳。'],
51:['最后再看一遍成品。','最后再完整看一遍成品。这次不看单个效果，而是看视线有没有按预期移动。'],
52:['从第十一课的编程常识，到工具地图、p5.js 三部曲，再到两节 GSAP，我们已经完成两条主线。','从编程常识、工具地图，到 p5.js 三部曲和两节 GSAP，我们已经建立了两条创作主线。'],
53:['课后完善品牌动态，也可以换一个品牌重新制作。','课后完善今天的品牌动态，也可以换一个品牌重新制作。提交时重点说明：品牌气质是怎样被时长、缓动和顺序表达出来的。']};
const replacements=[
['大家好，欢迎进入第十七课。上一课我们用时间线安排网页元素登场；这一课，把时间线接到滚动条上，让观众的浏览动作参与播放。上一课我们学会了编排时间线，这一课把它接到滚动条上，再把动效真正放进品牌网页。','大家好，欢迎进入第十七课。上一课我们学会了编排时间线；这一课，把它接到滚动条上，让观众的浏览动作参与播放，再把动效真正放进品牌网页。'],
['今天先看四类真实网页动效，再把 ScrollTrigger 的触发、同步和固定效果拆开。后半段比较 p5.js 与 GSAP，最后把技术选择落到品牌动态。接着练习怎样向 AI 描述复杂时间线，然后重新比较 p5.js 与 GSAP 的选择边界。最后完成一段品牌动态，并用品牌气质、信息层级和观看路径来评价。','今天先看四类真实网页动效，再把 ScrollTrigger 的触发、同步和固定效果拆开。接着练习怎样向 AI 描述复杂时间线，比较 p5.js 与 GSAP 的选择边界，最后把技术选择落到品牌动态。'],
['如果任务核心是粒子、噪声、大量对象和算法图形，p5.js 更自然；如果核心是网页标题、按钮和滚动区块，GSAP 更直接。如果任务是编排标题、按钮、Logo、产品图片和页面区块，GSAP 更自然。','如果任务核心是粒子、噪声、大量对象和算法图形，p5.js 更自然；如果核心是标题、按钮、Logo、产品图片和页面区块，GSAP 更直接。'],
['当然，两条主线也可以组合。比如 p5.js 负责背景粒子，GSAP 负责编排上层文字。p5.js 负责生成一块动态背景，GSAP 负责前景标题、导航和滚动时间线，就能同时保留生成视觉和真实文字。','当然，两条主线也可以组合。比如 p5.js 负责生成动态背景，GSAP 负责前景标题、导航和滚动时间线，这样既保留生成视觉，也保留真实文字。'],
['提交时重点说明：品牌气质是怎样被时长、缓动和顺序表达出来的。作品要体现一种明确气质，信息层级清楚，并至少使用 ScrollTrigger、SplitText 或 DrawSVG 中的一项。提交页面链接，再用几句话说明气质如何被时长、缓动和顺序表达。','作品要体现一种明确气质，信息层级清楚，并至少使用 ScrollTrigger、SplitText 或 DrawSVG 中的一项。提交页面链接，再用几句话说明品牌气质是怎样被时长、缓动和顺序表达出来的。'],
['这里不是把滚动当成装饰，','这里不是给页面随便加一点滚动效果，'],['高质量不等于动画越多，','高质量不等于动画越多，'],['判断时先看','判断时，先看'],['真正需要核对的是','真正要核对的是'],['start 的第一个值描述触发元素，第二个值描述视口。','start 的第一个值说触发元素，第二个值说视口。'],['不要靠猜数值，','别靠猜数值，'],['scrub 的重点是','scrub 真正要处理的是'],['pin 最容易出现的问题是','pin 最容易出问题的地方，是'],['多个触发器同时工作时，','多个触发器一起工作时，'],['平滑滚动不是必须项。','平滑滚动不是必选项。'],['结构化描述不是写得越长越好，','结构化描述不是越长越好，'],['代码可读不是最后整理，','代码可读性不是最后再整理，'],['markers 只在调试阶段打开，','markers 在调试阶段打开就好，'],['修改后不要只看当前滚动位置，','修改以后，别只看当前滚动位置，'],['两条路线的差异不是视觉上能不能做到，','两条路线的差别，不在于视觉上能不能做出来，'],['混用时必须划清边界。','混用时一定要划清边界。'],['品牌气质不能停在形容词，','品牌气质不能只停在形容词上，'],['版本比较要保持同样内容和设备条件。','比较版本时，要保持相同内容和设备条件。'],['最终取舍不是“我更喜欢 B”，','最后的取舍不能只说“我更喜欢 B”，'],['课后检查时从页面上方完整滚动两遍，','课后检查时，从页面上方完整滚动两遍，']];
function oralize(text,page){const opening=openings[page];if(applyOpenings&&opening&&text.startsWith(opening[0]))text=opening[1]+text.slice(opening[0].length);for(const[from,to]of replacements)text=text.replace(from,to);return text.replace(/能够/g,'能').replace(/无需/g,'不用').replace(/不必(?!要)/g,'不用').replace(/例如/g,'比如').replace(/此时/g,'这时候').replace(/因此/g,'所以').replace(/进行检查/g,'检查').replace(/进行比较/g,'放在一起比较').replace(/进行验证/g,'动手验证').replace(/不用要/g,'不必要').replace(/可能所以发生/g,'可能会因此发生').replace(/没有所以消失/g,'没有因此消失').replace(/触发位置所以变得可见/g,'触发位置因此变得可见').replace(/设计判断所以进入/g,'设计判断因此进入').replace(/。{2,}/g,'。')}
function splitSentences(text){const out=[];let current='',inQuote=false;for(const char of text){current+=char;if(char==='“')inQuote=true;if(char==='”')inQuote=false;if(!inQuote&&/[。！？；]/.test(char)){out.push(current.trim());current='';}}if(current.trim())out.push(current.trim());return out;}
function buildPrompt(page,text,description,cps){const parts=splitSentences(text);let cursor=0;const lines=parts.map((part,index)=>{const end=cursor+spokenChars(part)/cps;const line=`[${cursor.toFixed(1)}s:${end.toFixed(1)}s]【${part}】`;if(index<parts.length-1)cursor=end+(/[？]$/.test(part)?.85:/[；]$/.test(part)?.38:.5);else cursor=end;return line;});return{duration:Math.round(cursor*10)/10,prompt:[`#口播${page}`,`描述：<${description}>`,'台词：',...lines].join('\n')}}
for(const page of json.pages){const old=page.audio_prompts[0].audio_prompt;const description=old.match(/描述：<([^>]*)>/)?.[1]||'自然、清楚地讲解。';page.narration=oralize(page.narration,page.page);const built=buildPrompt(page.page,page.narration,description,intendedCps);page.plannedDurationSeconds=built.duration;page.audio_prompts=[{audio_prompt:built.prompt}];}
json.plannedSpeechCharacters=json.pages.reduce((sum,page)=>sum+spokenChars(page.narration),0);json.plannedSpeechSeconds=Math.round(json.pages.reduce((sum,page)=>sum+page.plannedDurationSeconds,0)*10)/10;
if(json.timingBudget){json.timingBudget.plannedSpeechSeconds=json.plannedSpeechSeconds;json.timingBudget.totalPlannedSeconds=Math.round((json.plannedSpeechSeconds+json.timingBudget.visualHoldSeconds+json.timingBudget.coverSeconds+json.timingBudget.pageTransitionSeconds+json.timingBudget.batchGapSeconds+json.timingBudget.closingSeconds+json.timingBudget.reserveSeconds)*10)/10;json.timingBudget.note='第二轮口语化后按本课原分段有效语速重算；尚未依据新音频实测收敛到2700秒。';}
json.authoring={...json.authoring,oralizationPass:'第二轮逐页口语化：强化滚动观察、触发机制、工具选型和品牌动效判断；保留全部 GSAP 技术与可访问性边界。',polishedAt:'2026-08-24T00:00:00+08:00'};
fs.writeFileSync(file,`${JSON.stringify(json,null,2)}\n`);
