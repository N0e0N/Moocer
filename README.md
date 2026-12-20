# MOOCER

MOOCER 是一个面向课程创作者的本地优先慕课制作工具。上传课件和课纲后，可完成课程参数配置、口播规划、逐页口播稿生成、AI 配音、本人录音、课件预览和视频导出。

> 当前版本是单机 MVP，适合本地制作与功能验证，暂不包含账号体系、云存储、多人协作和分布式任务队列。

## 功能

- 解析 HTML、ZIP 和 PDF 课件并生成 16:9 缩略图
- 读取 Markdown、TXT 和 DOCX 课纲
- 根据课程时长、语速、音色和讲述风格生成口播规划
- 按真实章节分批生成逐页口播稿
- 使用课件截图进行多模态内容理解
- 编辑或单页优化口播稿
- 生成逐页 AI 配音，或使用浏览器麦克风录音
- 混合使用 AI 配音和本人录音
- 录制 HTML 课件并导出 MP4 成片
- 显示生成进度，支持取消和中断后继续

## 技术栈

- Next.js 16、React 19、TypeScript
- LangChain 与 OpenAI 兼容接口
- Playwright
- FFmpeg / FFprobe
- Poppler
- 本地文件系统存储

## 环境要求

- Node.js `>= 22.13.0`
- npm
- FFmpeg 与 FFprobe
- Poppler（PDF 缩略图需要）
- Chromium（Playwright 会按需安装）
- 已登录的外部 Agent 或可用的 LLM 服务；配音另需语音生成服务

macOS 可通过 Homebrew 安装媒体依赖：

```bash
brew install ffmpeg poppler
```

## 本地运行

```bash
git clone <your-repository-url>
cd <repository-folder>
npm install
cp .env.example .env.local
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)。

## 环境变量

只在本地的 `.env.local` 中填写密钥。不要把真实密钥写入源码、README、Issue、日志或提交记录。

```dotenv
VOLCENGINE_API_KEY=
VOLCENGINE_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
VOLCENGINE_LLM_MODEL=
VOLCENGINE_REVISION_MODEL=doubao-seed-2-1-turbo-260628
VOLCENGINE_NARRATION_MODEL=
VOLCENGINE_THINKING=enabled

VOLCENGINE_AUDIO_API_KEY=
VOLCENGINE_AUDIO_BASE_URL=https://openspeech.bytedance.com/api/v3
VOLCENGINE_AUDIO_MODEL=
VOLCENGINE_AUDIO_SPEAKER=

VOICE_SCRIPT_CASES_DIR=resources/voice-script-cases
```

| 变量 | 用途 |
| --- | --- |
| `VOLCENGINE_API_KEY` | LLM 服务密钥 |
| `VOLCENGINE_BASE_URL` | OpenAI 兼容接口地址 |
| `VOLCENGINE_LLM_MODEL` | 课程规划与口播初稿模型 |
| `VOLCENGINE_REVISION_MODEL` | 课程修改 Agent，必须使用豆包 2.1 Turbo；留空时复用上项 |
| `VOLCENGINE_NARRATION_MODEL` | 口语化改写与单页优化模型 |
| `VOLCENGINE_THINKING` | 是否启用模型思考模式 |
| `VOLCENGINE_AUDIO_API_KEY` | 语音服务密钥 |
| `VOLCENGINE_AUDIO_BASE_URL` | 语音接口地址 |
| `VOLCENGINE_AUDIO_MODEL` | 语音生成模型 |
| `VOLCENGINE_AUDIO_SPEAKER` | 默认音色 ID |
| `VOICE_SCRIPT_CASES_DIR` | 口播风格案例目录 |

`.env.local` 已被 Git 忽略；仓库只保留不含密钥的 `.env.example`。

## 使用流程

1. 上传课件与课纲。
2. 确认音色、讲述风格、课程时长和语速。
3. 手动生成并检查口播规划。
4. 生成口播稿预览，按页编辑或优化。
5. 为需要的页面生成 AI 配音，或录制本人声音。
6. 预览整课并导出视频。
7. 在“成片”阶段查看、播放和下载不同导出版本。

## 支持范围

| 能力 | 状态 |
| --- | --- |
| HTML 课件 | 支持 |
| HTML 与资源文件组成的 ZIP | 支持 |
| PDF 课件 | 支持解析、缩略图、口播和音频 |
| PPTX 课件 | 实验性，暂不保证完整缩略图和视频流程 |
| Markdown / TXT / DOCX 课纲 | 支持 |
| AI 配音与本人录音 | 支持 |
| HTML 课件 MP4 导出 | 支持 |
| PDF / PPTX 视频导出 | 暂未实现 |
| 多用户与云端任务队列 | 暂未实现 |

## 项目结构

```text
app/                         Next.js 页面与 API
lib/                         课件解析、模型调用、音视频和存储逻辑
prompts/                     课程规划与口播 Prompt 模板
resources/voice-script-cases 口播风格参考
scripts/render/              缩略图与视频渲染脚本
scripts/maintenance/         需手动执行的数据维护脚本
tests/                       单元测试
data/                        本地课程与生成产物，不进入 Git
```

## 数据与隐私

课程文件、课纲、缩略图、Prompt 快照、口播稿、音频和视频均保存在本地 `data/` 目录。整个目录已加入 `.gitignore`，不会随正常 Git 操作上传。

在公开仓库前仍建议执行：

```bash
git status --short
git ls-files data .env.local
```

第二条命令应该没有输出。若密钥曾经进入 Git 历史，仅从当前文件删除并不安全；请先吊销旧密钥，再清理 Git 历史。

## 检查与构建

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

生产运行：

```bash
npm run build
npm run start
```

## LLM 流程

1. 课程规划：结合课纲、页数和课程参数生成章节结构。
2. 章节初稿：结合章节规划、前文和真实课件截图生成逐页口播。
3. 口语化改写：在不改变教学结构的前提下优化表达。
4. 单页优化：根据用户输入的修改意图重写当前页。
5. 音频生成：把审阅后的口播稿转换为逐页音频。

实际调用使用的 Prompt 快照会保存在对应课程的 `data/projects/<项目ID>/generation-input/` 下，仅用于本地排查，不会进入 Git。

## 安全说明

- 不要把 `.env.local`、课程数据、生成媒体或 Prompt 快照提交到仓库。
- 不要在客户端代码中使用服务端 API Key。
- 公网部署前应增加身份认证、访问控制、上传限制、任务隔离和持久化存储。
- 当前本地文件存储方案不适合作为多人共享的生产数据库。

## License

发布前请根据你的开源计划补充许可证；未提供许可证时，默认不授予复制、修改或分发权利。

## 外部 Agent 与产物工作区（v2）

左侧是外部 Agent 聊天，右侧是三个真实产物：教案解析、慕课预览、成片。阶段切换在右侧顶部；预览的配音和导出在下方缩略图工具栏。上传新课程只解析文件，口播按钮会填入 AI 助手草稿，不再自动调用内置模型。

- **Codex（ACP）**：默认通过项目依赖 `@agentclientprotocol/codex-acp` 接入，使用本机已登录 CLI。自动检测 PATH 与 macOS ChatGPT 桌面附带版本，也可通过 `MOOCER_CODEX_COMMAND` 指定完整可执行文件路径。账号模型与推理选项来自真实接口。
- **ACP v1**：配置 `MOOCER_ACP_COMMAND`（可执行文件）、`MOOCER_ACP_ARGS`（JSON 参数数组）、`MOOCER_ACP_NAME`（显示名）。具体参数以目标 Agent 的官方说明为准。更改环境变量后重启应用。
- **WorkBuddy**：需要先核实对应版本或适配器的 ACP stdio 入口；安装桌面应用不等于已经兼容，尚未进行其真实客户端验收。

宿主为每个课程和提供方生成标准接入工作目录，包含 `START-HERE.md`、`product.json` 和启用的 `.agents/skills`。MCP 的 `product_describe` 统一提供产物、数据版本、工具和 Skill 清单。所有受支持 Agent 使用同一套13个工具，不维护各家专用课程逻辑。

### Skill 配置

左侧书本按钮可以配置所有 Agent 的默认 Skill，或为 Codex / ACP 单独覆盖。产品操作、课程规划、口播创作、范围审阅、配音成片与 Agentic 界面规范都集中登记于 `skills/registry.json`；原 `prompts/` 作为有名称的参考资料复用。必需的产品操作规则始终启用，关闭的 Skill 不会被注入或允许读取。下次发送时刷新配置。

### 数据与任务

课程数据迁移为 `schemaVersion=2`。`project.json` 是正式数据，`artifacts.json` 是可重建的产物索引。旧项目首次读取时自动迁移，已有内容与媒体保留。口播记录其依赖的规划摘要；成片记录源预览哈希，上游变化后明确标记过期。

Agent 可以读取与选择右侧产物，提交规划、口播和设置提案，以及申请配音 / 导出任务。内容提案和媒体请求均由用户在界面确认。媒体任务持久化进度、错误和输出；取消或中断不会被当成成功。TTS 仍使用原有语音服务配置。

完整工具清单、目录关系与接入边界见 [Agent 接入契约](docs/agent-integration.md)。新接口面向本机同源、单用户使用；旧课程 API 仍需额外鉴权才能用于公网多人服务。

### 示例和验证

```bash
node scripts/agent/create-preview.mjs
npm run dev -- --hostname 127.0.0.1 --port 3010
```

访问 `http://127.0.0.1:3010/?project=agent-preview-demo`。示例创建脚本会重建这个明确标注的同名示例，不应当用作真实课程存储。

先备份数据，再运行 `node --import tsx scripts/agent/migrate-product.mjs` 可迁移全部现有课程并输出 `outputs/product-migration.json`。`npm test` 验证迁移、依赖过期、Skill 配置、提案/任务确认、MCP、Codex/ACP 协议和取消行为。

独立的 Codex 协议模拟器只位于 `tests/fixtures/`。UI 模拟验收结果写入 `outputs/product-flow-verification.json`，明确区分模拟模型、本地测试音频与真实 FFmpeg 导出。真实 Codex 验收脚本为 `scripts/agent/verify-real-product.mjs`，会调用你已有账号的真实模型。

### Skill 驱动的产物会话

左侧持续 Codex/ACP 会话统一操作右侧三个必要产物：教案解析、慕课预览、成片。助手消息包含可打开、可引用继续修改的版本卡片；修改与媒体执行通过确认卡生效。Skill 注册表集中登记所有制作工作流及工具，旧内置模型生成/优化入口已停用。详见 [Agent 接入契约](docs/agent-integration.md)。

### WorkBuddy / CodeBuddy ACP

Agent 设置可选 WorkBuddy。默认使用项目依赖固定的官方 `@tencent-ai/codebuddy-code@2.178.1`，通过 `--acp` 连接。首次在设置中点击“登录 WorkBuddy / CodeBuddy”，完成官方网页登录后自动检测。WorkBuddy 桌面版的安装/登录不等于独立 CLI 已登录，不复制桌面令牌。

可选设置 `MOOCER_WORKBUDDY_COMMAND` 和 JSON 数组 `MOOCER_WORKBUDDY_ARGS` 指向已安装的独立 CLI；`MOOCER_WORKBUDDY_REGION=internal` 对应中国版。WorkBuddy 可单独配置 Skill，支持本地连续会话、相同三个产物及提案/制作任务契约。官方接入依据：https://www.workbuddy.ai/docs/zh/cli/acp 。
