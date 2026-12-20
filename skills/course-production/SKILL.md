---
name: course-production
description: Request and monitor MOOCER narration audio and final video jobs with dependency checks and review. Use for voice generation, video export, task progress and saved results.
---

# 配音与成片
通过 artifact_read 查看 preview、final 的依赖、过期标记和可用音频。配音只能使用已接受且与当前规划一致的口播；导出范围内必须有有效音频。不能把过期或失败的输出称为最新成片。

用 course_request_job 提交明确参数：audio 指定 pages 与 force；video 指定 startPage、endPage 与 batchSize（1–12）。应用将生成任务确认卡片，用户接受后才调用原有媒体服务。不要替用户点击确认，也不要用终端绕过。

接受后用 course_job_status 查询真实任务和进度。失败、取消或进程重启导致的中断要如实报告，保留已有结果；再次生成必须重新申请任务。完成后用 artifact_select 展示 preview 或 final，成片版本ID与下载地址从真实产物读取，不自行拼造。

## 会话衔接
用户确认后可在同一对话继续；先读取最新产物和待处理状态，再决定下一步。不要依赖上轮缓存，也不要重复申请已完成任务。宿主自动生成真实产物卡片；用 artifact_select 展示目标，待确认内容不能称为已完成产物。
