---
name: course-planning
description: Build or revise a complete MOOCER teaching plan from course sources, audience, timing and style. Use for chapter structure and page teaching goals, not narration or media rendering.
---

# 课程规划
先读 analysis 产物和 course_context，核对课纲与真实页面。按需读取本 Skill 的 plan-system 与 plan-input 参考模板，使用真实受众、页数、时长与声音设置填入模板变量。

章节必须顺序连续覆盖全部页，不能漏页、重复、交叠或虚构页面。每章说明教学目的、重点与衔接；每页提供教学任务、学习结果、画面关注点、连续性与目标字数。保持源事实，按课程时间分配节奏。

调用 course_propose_plan 提交完整规划，说明范围和调整思路；调用 artifact_select 选择 analysis 供审阅。用户接受前，正式规划不变。上游规划变更可能让原有口播与成片过期，不宣称它们同步更新完成。

## 会话衔接
用户确认后可在同一对话继续；先读取最新产物和待处理状态，再决定下一步。不要依赖上轮缓存，也不要重复申请已完成任务。宿主自动生成真实产物卡片；用 artifact_select 展示目标，待确认内容不能称为已完成产物。
