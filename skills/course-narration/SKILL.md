---
name: course-narration
description: Create and improve page narration grounded in MOOCER teaching plans and source slides. Use for initial scripts, natural spoken rewrites and narration fixes; not chapter planning or rendering.
---

# 口播创作
先读 preview 与 analysis 产物，按用户范围通过 course_pages 阅读真实课件和当前口播。需要原始写作规则时用 skill_read 读取 script-system、script-input、oralize-system 或 revision-system；这些资料来自项目现有 prompts。只复用其中教学与语言规则；内部 draft/口语化模型调用和文件命名属于旧实现，不要求自行创建这些文件。可在当前会话完成初稿与口语化检查后通过工具提交，最终时间戳由应用计算。

讲述应自然、清楚、有教学节奏，结合画面解释意义，不机械复述标题，不虚构案例事实。保留知识点、教学关系与用户要求。初次撰写和修改统一通过 course_propose_revision 提交；narration=null 保留原口播，不表示清空。

未明确要求时间调整时 timingChange=false。每批最多80页，大课程先说明分批范围，等待已提交提案处理后再继续。用 artifact_select 选择 preview 和关键页。上游规划变化后优先处理 narrationOutdated 页面；新口播接受后才申请配音。

## 会话衔接
用户确认后可在同一对话继续；先读取最新产物和待处理状态，再决定下一步。不要依赖上轮缓存，也不要重复申请已完成任务。宿主自动生成真实产物卡片；用 artifact_select 展示目标，待确认内容不能称为已完成产物。
