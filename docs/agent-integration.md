# MOOCER Agent 接入契约 v2

MOOCER 是宿主应用，Codex 默认使用 @agentclientprotocol/codex-acp 2.2.2，经 ACP v1 stdio 接入。模型负责推理和选工具，应用负责读取、校验、提案确认、媒体任务、版本和预览。三阶段是产物，不是限制 Agent 操作顺序的页面状态机。

## 一次会话如何上手

1. 宿主为选中的 Agent 建立本地工作目录和会话级 MCP 连接。
2. `START-HERE.md`、`product.json`、`.agents/skills/*/SKILL.md` 提供相同的产品说明与已启用规则。Codex 与 ACP 使用同一份 Skill 注册表，不维护两套提示词。
3. MCP 初始化说明要求先调用 `product_describe`。它返回数据版本、三个产物、可用工具、已启用 Skill 和待处理提案。
4. 以 `artifact_read`、`course_context`、`course_pages` 按需读取真实内容；Skill 的模板与参考资料通过 `skill_read` 的 reference ID 读取。
5. `artifact_select` 让右侧切换产物、页面或成片版本。它不等于修改范围授权。
6. 课程正文与设置通过提案提交；媒体任务先生成确认卡。Agent 没有自行接受提案的工具。

任意实现这些能力的兼容 Agent 都可使用相同契约。当前默认入口是 ACP v1 stdio（Codex 经 codex-acp，其他 Agent 经自定义命令）；不代表所有名为 Agent 的桌面应用都原生支持这些协议。WorkBuddy 入口现通过官方 CodeBuddy CLI 的 ACP stdio 提供，不能等同于嵌入其桌面窗口或继承桌面会话。

## 工具目录

| 工具 | 职责 |
| --- | --- |
| `product_describe` | 产品、数据版本、产物与 Skill 发现 |
| `artifact_read` | 读取 analysis / preview / final 的内容、依赖、版本与过期状态 |
| `artifact_select` | 展示指定产物、页码或真实成片版本 |
| `skill_read` | 读取已启用 Skill 或登记的参考资料 |
| `course_context` | 课程设置、课纲、章节、页面索引与待处理提案 |
| `course_pages` | 按页读取文字、媒体、口播与可用截图 |
| `course_propose_plan` | 提交完整教案规划提案 |
| `course_propose_revision` | 提交限定页面的教学方向或口播提案 |
| `course_propose_settings` | 提交课程设置提案 |
| `course_request_job` | 申请配音或视频导出，等待用户确认 |
| `course_job_status` | 读取真实媒体任务进度、错误与输出版本 |
| `course_cancel_job` | 取消任务，保留已完成产物 |
| `product_activity` | 查看工具与确认操作记录 |

以运行时工具的 JSON Schema 为参数来源；此文档不复制易过期的完整 Schema。

## 产物与数据关系

- **analysis / 教案解析**：标题、受众、风格、课程时长、声音设计、章节和逐页教学规划。依赖源课件与课纲。
- **preview / 慕课预览**：逐页口播、时间、声音提示、AI/本人录音选择、音频地址与播放计划。每页记录其口播所依据的规划摘要哈希。
- **final / 成片**：不可覆盖的导出版本与批次、播放和下载地址、对应的源预览哈希。上游变化时保留旧成片并标记过期。
- 状态包括 empty、partial、ready、outdated。媒体任务有 queued、running、completed、failed、cancelled；任务成功不等于整门课程所有页都完成。
- 上游规划或风格、受众变化会使相应旧口播过期。配音前须修订过期口播；导出前要求所选范围有有效音频。

## 本地数据目录

```text
data/projects/<id>/
  project.json                  正式课程数据，schemaVersion=2
  artifacts.json                可重建的三产物索引，无本机私有文件路径
  voice_plan.json               兼容原流程的规划产物
  voice_script.json              兼容原流程的声音提示
  playback_plan.json             兼容原流程的播放计划
  agent-chats/                   本地会话与确认消息
  agent-jobs/                    媒体任务持久化记录
  agent-activity.jsonl           工具、来源、状态与简短结果
  generation-input/course-versions/  已接受内容的版本快照
  thumbnails/ audio/ exports/    真实媒体产物

data/agent-workspaces/<id>/<provider>/
  START-HERE.md product.json .agents/skills/
```

`project.json` 是规范写入源，`artifacts.json` 是投影；工具每次从当前数据计算，不把旧索引当作事实。旧项目第一次读取时在原位置迁移，保留已有课程内容和输出。活动记录不保存令牌、完整工具参数或截图二进制。

## Skill 配置

`skills/registry.json` 集中登记项目自有工作流与原始参考模板。默认启用产品操作、课程规划、口播创作、范围审阅、配音成片五项；Agentic 是前端开发规范，可单独启用。必需的产品操作 Skill 不能关闭。

左侧书本按钮可设置课程级默认启用项，或为 Codex / ACP 设置覆盖列表；可恢复继承默认。配置保存到课程，下次发消息时刷新工作目录与会话指令。关闭的 Skill 也不能通过 `skill_read` 绕过配置读取。关闭 Skill 不等于撤销工具权限。

## 确认、任务与失败

所有内容提案及任务请求共享待确认约束，不覆盖尚未处理的提案。接受前检查课程指纹；课程已经变化时要求重新生成。媒体执行中拒绝提交内容变更。

用户接受媒体任务后，应用调用原有本地音频 / 视频服务。任务启动前核对源预览哈希；配音按页进行，视频沿用原有分批渲染。任务失败或取消不会被标记为成功。进程重启后，未完成且无法恢复的任务明确标记为中断，不伪造续跑。TTS 仍需要原项目配置的语音服务；接入外部 Agent 不包含免费 TTS 服务。

本版仍是本机单用户应用。新 Agent 接口限制本机同源，工具桥使用绑定课程和当前会话的随机短期令牌；它不是公网多用户鉴权系统。

## 验证方式

- `npm test`：旧数据迁移、Skill 配置、MCP stdio、Codex/ACP 协议模拟、提案/旧版本冲突、产物依赖、媒体任务状态和取消。
- `scripts/agent/verify-product-flow.mjs`：独立测试服务上的界面模拟，调用真实工具与确认按钮；配音复用明确标注的本地测试音频，视频使用真实 HTML/FFmpeg 导出。
- `scripts/agent/verify-real-product.mjs`：正常本机服务上的真实 Codex 账号验证，读取已配置 Skill、导航产物、提交并接受单页提案。会调用账号的真实模型。

协议模拟器位于 `tests/fixtures/codex-product-mock.mjs`，只能通过独立测试服务的 `MOOCER_CODEX_COMMAND` 和 `MOOCER_CODEX_TRANSPORT=app-server` 显式指定，不会成为正常产品的默认 Agent。

## Codex ACP 连接

默认链路为：浏览器 → 本地流接口 → codex-acp（ACP stdio）→ Codex App Server；课程工具走会话专属 MCP。适配器项目已从 zed-industries/codex-acp 迁至 https://github.com/agentclientprotocol/codex-acp ，npm 依赖固定版本并随项目安装。

模型/推理强度通过 ACP session/set_config_option 设置。已有 App Server 对话第一次切换 ACP 时新建远端会话并传递本地最近对话，不把旧线程 ID 当作 ACP 会话 ID。后续按 ACP loadSession 能力续接。默认 read-only 模式；正文修改仍需用户确认提案。

设置页的账号状态和协议握手不代表模型推理已成功。发消息后区分握手、建立会话、等待回复；流每 10 秒心跳保活，缺少完成事件的断线会显示错误。可设置 MOOCER_CODEX_TRANSPORT=app-server 显式回到旧适配层排障，不自动降级。

本机验证发现默认 WebSocket 握手超时后才回退 HTTPS。默认账号会话现在通过临时 moocer_https provider（name=OpenAI、requires_openai_auth=true、supports_websockets=false）复用登录，避免等待回退。仅对原 openai 默认供应商生效，保留自定义供应商；MOOCER_CODEX_HTTPS_ONLY=0 可恢复原始选择。此配置仅传给适配器子进程，不写全局配置。

## Skill 与会话产物架构（2026-10-27）

三个固定产物 analysis / preview / final 始终存在，包括未生成和过期状态。它们不是一次性流程步骤；右侧仅是产物视图，左侧持续会话可以跨产物读、修改和定位。

- 技能层：skills/registry.json v2 集中登记工具、目标产物、参考资料、默认启用及按 Agent 覆盖；宿主每轮刷新工作目录与 Skill 清单。规划、口播、范围修订、配音导出分别由现有 Skill 指导外部 Agent 完成。
- 会话层：ACP session/new、session/load、session/prompt，持久化 remoteId 和 transport；每轮提供当前产物 revision、显式引用、最近本地确认记录，避免远端历史遗漏应用内接受/拒绝。对话历史是参考数据，不是高优先级指令。
- 产物层：lib/product/conversation-context.ts 将正式数据投影成固定三卡；卡片只存 artifact、revision、状态和定位信息，不复制正文。每个完成的助手消息持久保存卡片快照，刷新可恢复。旧卡片“打开”读取当前产物，“继续修改”携带旧 revision 并提示 Agent 先核对差异。成片版本 ID 始终验证存在。
- 交互层：流事件 artifacts 在真实工具成功后刷新卡片与右侧；浏览器卡片 POST /api/projects/:id/artifacts 与 Agent artifact_select 共用校验和课程锁。卡片打开不修改正文，“继续修改”不自动发送或扩大授权。
- 执行层：lib/product/projections.ts 只执行已接受修改、声音提示/时间轴计算；配音和视频是媒体执行服务，不参与课程推理。右侧配音/导出快捷入口只填入同一会话，由 course-production 申请任务确认。

已移除运行时内置模型规划/写稿/改稿代码；lib/agent.ts 与 lib/revision-agent.ts 只保留确定性兼容导出。旧 POST /script、/script/optimize、/revisions 和 PATCH /revisions 返回 410 USE_AGENT_SKILLS，避免绕过提案。课件导入、人工录音、媒体渲染和数据存储仍是应用能力，不要求用模型模拟这些确定性工作。修改前源代码已归档至桌面 moocer-before-skill-workspace-20261027.tar.gz。

验收：npm test 验证固定三卡、引用过期检测、页面/版本越界、导航不改正文、提案确认和会话恢复。scripts/agent/verify-skill-conversation.mjs 用独立课程运行真实两轮 ACP：提交第2页提案 → 界面接受 → 同会话再次修改 → 刷新恢复卡片，并检查其他页面与移动布局。

连续会话恢复必须同时传 MODEL_PROVIDER 与 CODEX_CONFIG.model_provider；适配器在 session/load 会覆盖顶层供应商，否则会丢失本应用 HTTPS 选择。模型与推理强度保存在本地会话，刷新和恢复后保持。产物选择驱动右侧课件实际翻页，与页码、口播同步。

## 宿主系统提示词

`prompts/moocer-agent.system.md` 是固定规则的单一来源，定义身份、三个产物、Skill 路由、连续对话、确认边界、卡片、依赖与真实性、素材指令隔离和对话风格。`agentInstructions` 组合系统提示词、必需产品操作 Skill 及当前启用 Skill 清单；不把课程素材或聊天历史拼进开发者指令。

Codex ACP 每次启动子进程通过 `CODEX_CONFIG.developer_instructions` 注入，包括 session/new 与 session/load；App Server 兼容路径仍使用 developerInstructions。该配置遵循 [OpenAI 开发者指令配置](https://learn.chatgpt.com/docs/config-file/config-reference#developer_instructions)，不替换底层模型系统规则，不修改全局 Codex 配置。通用 ACP 没有可移植 system 角色，通过每轮文本前缀兼容提供，不能声称拥有与开发者消息相同的优先级。

工作目录的 `AGENT-SYSTEM.md` 是同一组合结果的可查看副本，每轮刷新。当前课程、引用、远端补充历史及用户要求仍作为用户轮次上下文传递；权限校验与提案确认由应用执行，提示词不代替程序校验。

## WorkBuddy 接入（2026-10-29）

独立 provider ID `workbuddy`，不复用通用 `acp` 的配置槽。检测项目固定的官方 CLI 或显式命令，initialize 协商 ACP v1，再用 CLI 扩展 `_codebuddy.ai/getUserInfo` 只判断是否登录，不向浏览器返回用户信息。检测到桌面应用或 --version 成功都不足以标记可聊天；CLI 未登录时禁止发送并提供登录按钮。

通过 --append-system-prompt 提供与 Codex 相同的宿主规则；通过 ACP mcpServers 注入本轮专属 moocer MCP。--tools NoDefer(mcp__moocer__*) 直接暴露课程 MCP 工具，ACP MCP 元数据同时设置 defer_loading=false（空字符串会连 MCP 工具一起过滤），--strict-mcp-config 隔离其他 MCP，--allowedTools mcp__moocer__* 仅预授权宿主课程工具。ACP权限回调也仅允许本轮登记的工具精确名称，拒绝命令执行与伪装名称。课程写入仍需应用提案确认，不能自行接受。

GET/POST/DELETE /api/agents/workbuddy/auth 是同源本地登录状态、启动与取消入口。使用 ACP authenticate 与 CLI 返回的官方 HTTPS 登录页面；不读取、复制或存储桌面凭证。临时登录 URL 只保存在进程内，响应 no-store，5分钟后关闭。需用户在官方页面完成授权；协议握手成功不代表真实模型推理成功。

连续对话复用 session/load，Skill 可按 byProvider.workbuddy 覆盖；各 provider 使用独立生成工作目录。CodeBuddy 的成员流通知不混入主助手回复。未配置模型时使用账号默认值。

验证分开报告：真实官方 CLI 的握手与登录状态；模拟器的两轮ACP恢复、系统提示词、MCP参数、产物卡片和权限边界。没有CLI账号授权时不能宣称真实模型或真实课程操作已通过。

## 两种工作区形态

默认 Chatbot：完整聊天与三个产物卡片。点击卡片打开产物或成功执行 artifact_select 时进入 Copilot：同一会话收为左侧栏，右侧显示产物。关闭产物返回 Chatbot。布局切换不重建 AgentPanel、不清空草稿、不取消正在运行的会话；三阶段的数据和工具权限不变。每门课程的模式偏好保存在本机，可通过 URL mode=chat / mode=copilot 指定初始形态。手机上打开产物先显示结果，可通过浮动按钮调回会话。
