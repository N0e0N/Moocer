GATE: FAIL 23（官网模板规则，与桌面 Figma 约束冲突；未宣称通过）

# MOOCER 0.3.1 · Taste Skill 界面优化

使用来源：Leonxlnx/taste-skill，skills/taste-skill，Skill 名称 design-taste-frontend，当前下载内容标注 tasteskill 2.5.1。

用户提供的 npx skills add 命令在克隆阶段持续等待，改用 Skill Installer 的 GitHub 下载方式完成安装。原文、参考资料和脚本完整保存在 skills/design-taste-frontend，通过 .agents/skills/design-taste-frontend 注册到本项目；后续对话可发现这个 Skill。产品内也登记为可选的设计类 Skill，默认关闭，不自动注入课程制作对话。

## 应用边界

产品类型：已有 macOS 课程制作工具，主操作是选择课件、与 Agent 对话、审阅修改和打开产物。

延续已确认的 Figma 配色、字体、布局、三阶段导航和操作位置。将 Skill 中统一视觉系统、文字可读性、留白、控件反馈、键盘焦点和减少动态效果的规范用于现有组件。

该 Skill 当前版本主要针对企业官网和落地页；其全屏营销 Hero、随机调色、宣传照片、WebGL 场景、品牌宣传段落、手机营销导航等规则不适用于本任务。按用户的桌面产品与 Figma 约束保留实际布局。没有新增随机视觉元素、宣传文案或虚构数据。

## 修改

- 正文以 16px 和 1.75 行高为主，辅助信息以 13px 为主，阅读区域沿用当前 Figma 对齐线。
- 控件 8px、卡片 12px、输入框 16px，统一边线和表面色；一个深橙强调色标记主要操作。
- 卡片悬停抬升 2px，按钮轻微按压，箭头移动 3px，缩略图在自己的边框内放大；均只在精确指针下启用，减少动态效果时关闭。
- 明确键盘焦点，保留输入框聚焦反馈，数字与时间使用等宽数字。
- 修改审阅直接显示第一页原文摘要和新稿，完整的多页变化仍可展开；接受与拒绝继续走原有确认流程。
- 最近课程名称、时间、制作状态，以及输入框与 Skill 开关的层级和字号保持一致。

细化样式集中在 app/taste-ui.css。原 Skill 文件未修改。项目检查排除第三方 Skill 的自带示例和工具脚本；产品代码继续接受原有类型、规范和功能检查。

## 验证记录

项目检查：TypeScript、ESLint、npm test。
产品验收：独立临时目录下的真实桌面窗口、产物卡片、工作区切换、Skill 抽屉、1024 窗口、课件导入、缩略图、真实视频导出及退出清理。

Skill 自带官网 Gate 的原始结果、适用性说明和截图见 outputs/taste 下的记录；不将营销页面评分当作桌面产品流程验收通过的依据。

## Skill Gate 结果

GATE: FAIL 23（首轮官网规则检查）。原始记录保存在 outputs/taste/gate-round-1.txt，逐项详情保存在 consistency-round-1.json。未修改检查脚本，未添加豁免，也未将结果写成通过。

其中品牌标点对比度、课程列表行缩进、320px 首页标题相撞已修正。其余结果包含全屏 Hero、独占一屏的章节、官网结尾 CTA、.wrap 容器结构、宣传视觉、无 JavaScript 的静态页面等要求，与已确认的桌面 Figma 结构或 React 应用运行方式冲突；中文标题还触发了英文词数判断。字体沿用 Figma 指定的 Inter / PingFang 回退，未为营销检查另换字体。桌面应用最小宽度仍为 760px。

布局与产品能力由真实桌面验收另行检查，不用伪造数据或新增宣传模块来清除官网检查项。

最终产品检查：TypeScript、ESLint 和 30 项功能测试通过；0.3.1 安装包内的桌面验收通过。Skill 自带 shoot.mjs 已生成 1440px 首页截图 outputs/taste/home.png。
