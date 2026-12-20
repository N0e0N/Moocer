---
name: course-revision
description: Interpret and validate natural-language MOOC lesson-plan or narration changes, generate reviewable page-level proposals, and verify accept/reject behavior. Use for changes to course scope, chapter pacing, page teaching direction, narration, or continuity in the MOOCER modification workflow.
---

# Course revision

Keep every modification provisional until the user accepts it.

Use the user-selected agent with MOOCER MCP tools. Resolve scope within the conversation; do not bind the workflow to a model provider. The left AI assistant submits proposals and the right artifacts show the result.

## Workflow contract

1. Read one natural-language request and resolve its target to the whole course, named/numbered chapters, explicit page ranges, page lists, or an unambiguous page title.
2. If either the target or the requested change is missing or ambiguous, stop before creating a proposal and ask for the missing information. Never default to the current page or whole course.
3. Generate exactly one proposed result for every resolved page. Do not add, remove, reorder, or silently include pages outside the target.
4. Preserve source facts. Modify teaching task, learning outcome, visual focus, page continuity, recording direction, planned duration, and existing narration only as needed by the request.
5. Without an explicit timing request, preserve every selected page's duration exactly. For timing requests, distribute the requested duration across the selected pages and update only affected chapter totals plus the course-total delta; never recalculate unrelated chapters.
6. Show the normalized scope, the user's requested change, and a concise 2–3 sentence adjustment approach. Highlight every affected chapter/page while the proposal is pending.
7. Reject must remove only the proposal and leave official course content and audio unchanged. Accept must apply atomically. Mark affected existing audio outdated after narration changes; request audio regeneration separately and do not mark it fresh until generation succeeds.

## Required validation

Cover at least: whole course, numbered chapter, named chapter, one page, continuous pages, discrete pages, semantic page title, missing scope, missing change, ambiguous title, out-of-range page, proposal rejection, planning acceptance, preview acceptance, and concurrent pending-proposal rejection. Verify both stored data and visible UI state.

Use skill_read references scope-system and revision-contract for scope and teaching rules. The old reference defaults narration to null on empty pages; this protects unrelated content, but an explicit user request for an initial script authorizes creating narration through course_propose_revision. Follow the tool schema rather than old internal file/output instructions. The external-agent tools and artifact APIs enforce the product contract. Legacy model-specific endpoints are not the agent integration boundary.

## 会话衔接
用户确认后可在同一对话继续；先读取最新产物和待处理状态，再决定下一步。不要依赖上轮缓存，也不要重复申请已完成任务。宿主自动生成真实产物卡片；用 artifact_select 展示目标，待确认内容不能称为已完成产物。
