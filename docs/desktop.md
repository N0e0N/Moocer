# MOOCER 桌面版

当前发行目标为 macOS Apple Silicon。打开 `MOOCER.app` 即可使用，不需要启动开发服务器、安装 Node 或打开浏览器。窗口由 Electron 承载，课程服务仅监听随机的本机地址，通过每次启动独立的令牌限制访问。现有的三阶段产物、Chatbot / Copilot、Codex ACP 和 WorkBuddy ACP 共用原有产品逻辑。

## 安装和数据

打开 `MOOCER-0.3.2-arm64.dmg`，把 MOOCER 拖入 Applications。开发机器上的安装版本已复制原有课程；其他机器可通过「文件 → 导入已有课程」选择包含 `data/projects` 的原项目文件夹。导入只复制课程，不覆盖同 ID 的已有课程。原文件保留。

课程、对话、修改提案、媒体任务及 Agent 工作目录保存于：

```
~/Library/Application Support/MOOCER/data
```

服务配置保存在该目录上一级的 `backend.env`，权限为仅本机用户可读写。运行日志位于同级 `logs`。菜单「MOOCER → 打开课程数据目录 / 打开配置文件 / 打开运行日志」可直接定位。升级应用不会清除这些数据。分发包不包含开发机器的课程、API key 或登录凭据。

Agent 仍需各自已登录的账号，音视频生成仍需相应服务配置及网络。应用内置 Codex、CodeBuddy ACP 适配器及执行程序。PPT / PPTX 转换仍需安装 LibreOffice；HTML、PDF 解析所需的 Chromium 和 PDF 工具已经打包。内置 FFmpeg 和 FFprobe 支持音视频处理。

## 构建和验证

在 macOS arm64 开发机器安装依赖后执行：

```
npm run desktop:build
```

构建会先生成 Next standalone 服务，再收集生产依赖、ACP 程序、Playwright Chromium、Node、FFmpeg、Poppler 工具及它们的本地动态库。开发机器需安装相应工具和 Playwright Chromium；最终用户无需安装这些工具。仅打包桌面壳可运行 `npm run desktop:package`，调试已准备的运行环境可运行 `npm run desktop:dev`。

输出在 `desktop-dist`，临时资源在 `.desktop-stage`。`scripts/desktop/stage.mjs` 保留相对符号链接，使运行环境可以从源项目移动到应用包。内置服务的所有持久数据均使用 `MOOCER_DATA_DIR`；只读模板、技能和提示词来自应用资源。

```
npm test
node scripts/desktop/verify.mjs
MOOCER_TEST_APP="$PWD/desktop-dist/mac-arm64/MOOCER.app/Contents/MacOS/MOOCER" node scripts/desktop/verify.mjs
```

桌面验收使用临时数据目录，检查真实 Electron 窗口、受限的桌面桥接、未授权 HTTP 访问、课程迁移、两种布局、本地 HTML 导入和缩略图、实际视频导出、退出后服务关闭。证据保存在 `outputs/desktop-*-verification.json` 和截图。

目前为本机构建，尚未使用 Apple Developer 证书签名和公证。对外公开分发前应使用发行证书和 Apple 公证服务完成发布签名；不要在应用代码中绕过系统检查。

## 0.2.1 对话界面

产物卡片是对话结果，不是每轮附带的阶段看板。只展示本轮产生、更新或明确打开的已有产物；未生成阶段、普通问答和拒绝提案不显示结果卡片。旧版自动附加的全量快照仅从界面隐藏，不改写历史文件。三个阶段仍完整保留在右侧工作区。

## 0.3.0 Figma 界面

按 moocer 设计页面重构首页、对话、阶段导航、教案、预览、制作操作和 Skill 抽屉，实际设计优先于初始 PRD。实现映射及验证见 figma-implementation.md。

## 0.3.2 Un-design

进一步精简重复说明、产物卡片和设置面板，按任务分组保留必要条件。详见 un-design-polish.md。
