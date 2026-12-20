---
name: course-revision
description: Interpret and validate natural-language MOOC lesson-plan or narration changes, generate reviewable page-level proposals, and verify accept/reject behavior. Use for changes to course scope, chapter pacing, page teaching direction, narration, or continuity in the MOOCER modification workflow.
---

# Course revision

Keep every modification provisional until the user accepts it.

Use Doubao 2.1 Turbo for both scope resolution and proposal generation. Present the workflow in the left-side modification component with one natural-language input; do not split scope and instruction into separate fields.

## Workflow contract

1. Read one natural-language request and resolve its target to the whole course, named/numbered chapters, explicit page ranges, page lists, or an unambiguous page title.
2. If either the target or the requested change is missing or ambiguous, stop before creating a proposal and ask for the missing information. Never default to the current page or whole course.
3. Generate exactly one proposed result for every resolved page. Do not add, remove, reorder, or silently include pages outside the target.
4. Preserve source facts. Modify teaching task, learning outcome, visual focus, page continuity, recording direction, planned duration, and existing narration only as needed by the request.
5. Without an explicit timing request, preserve every selected page's duration exactly. For timing requests, distribute the requested duration across the selected pages and update only affected chapter totals plus the course-total delta; never recalculate unrelated chapters.
6. Show the normalized scope, the user's requested change, and a concise 2–3 sentence adjustment approach. Highlight every affected chapter/page while the proposal is pending.
7. Reject must remove only the proposal and leave official course content and audio unchanged. Accept must apply atomically; in preview, regenerate audio only for affected pages and mark no accepted page stale afterward.

## Required validation

Cover at least: whole course, numbered chapter, named chapter, one page, continuous pages, discrete pages, semantic page title, missing scope, missing change, ambiguous title, out-of-range page, proposal rejection, planning acceptance, preview acceptance, and concurrent pending-proposal rejection. Verify both stored data and visible UI state.

Runtime sources of truth are `prompts/course-revision-scope.system.md`, `prompts/course-revision.system.md`, `lib/revision-agent.ts`, and the revisions API. Keep them aligned with this contract.
