# MOOCER 0.3.0 · Figma 实现记录

设计依据：[moocer 页面](https://www.figma.com/design/KBG5UsB8Yzdj1TAuAL5GO9?node-id=66-49)。2026-11-08 读取并实现；设计与原 PRD 冲突时，以实际画面为准。

## 页面对应

| 当前界面 | 设计节点 |
| --- | --- |
| 上传与最近课程列表 | 67:44740 |
| 完整聊天、右侧阶段快捷入口 | 67:44947 |
| 修改审阅 | 67:45426 |
| 逐页教案 | 67:45728 |
| 课件预览、口播和缩略图 | 67:45846 |
| 成片结果 | 67:46730 |
| Skill 抽屉 | 67:47036 |
| 输入框上方制作操作与更多菜单 | 68:1747 |

配音、导出和更多操作按最新设计放在协作模式左侧输入框上方。对话模式右侧保留三个产物快捷入口。三阶段仍保留，未生成的产物不会预先出现在对话流里。

复用已有 React 组件、Next 数据接口、Agent ACP 连接和确认流程。课件图像、口播、课程列表、任务和成片使用真实项目数据；不以设计稿的演示内容替换用户课程。实际媒体是否可生成仍取决于课件、口播、音频与账号配置。课程设置先进入输入框并交给 Agent 提出审阅建议；不会绕过原有确认流程直接写入课程。

静态图标位于 public/figma，来自设计上下文提供的资源，保留原始 SVG 尺寸。macOS 使用真实窗口按钮，无需在网页层叠加仿制按钮。布局与语义变量集中在 app/figma-ui.css。对话分栏支持鼠标拖动与方向键调整；窄窗口改为上下预览或单面板。

## 验证

运行 npm test、npm run lint、npm run desktop:verify。桌面验收使用独立临时数据目录和明确标注的结果卡片测试数据，不修改用户课程，也不调用付费 AI 生成。检查：导入和缩略图、结果卡片导航、显示区域边界、静态图标加载与原始尺寸、Skill 抽屉、窄窗口口播可见性、MP4 导出、退出后的服务清理。

截图保存在 outputs/figma-home-implementation.png、outputs/desktop-clean-chat.png、outputs/desktop-packaged.png、outputs/figma-skills-implementation.png、outputs/figma-narrow-implementation.png。
