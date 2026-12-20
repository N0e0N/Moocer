import crypto from "node:crypto";
import { z } from "zod";
import type { Project } from "../types";

export const safeId = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const teachingTask = z.enum(["导入", "提出问题", "展示案例", "解释机制", "比较", "总结", "转场"]);
export const pageChangeSchema = z.object({
  page: z.number().int().positive(), teachingTask, learningOutcome: z.string().min(1),
  visualFocus: z.string(), continuity: z.string(), recordingDirection: z.string(),
  plannedDurationSeconds: z.number().positive().max(1800), narration: z.string().min(1).nullable(),
});
export const voicePlanSchema = z.object({
  courseSummary: z.string().optional(), courseThesis: z.string().min(1), manuscript: z.string().optional(),
  sections: z.array(z.object({title: z.string().min(1), startPage: z.number().int().positive(), endPage: z.number().int().positive(), purpose: z.string(), keyPoints: z.array(z.string()).optional(), connectionToNext: z.string().optional(), targetMinutes: z.number().positive()})).min(1),
  keyPages: z.array(z.object({page: z.number().int().positive(), title: z.string(), reason: z.string()})).optional(),
  pages: z.array(z.object({page: z.number().int().positive(), teachingTask, learningOutcome: z.string(), visualFocus: z.string(), continuity: z.string(), targetChars: z.number().int().positive()})).min(1),
});
export function fingerprint(project: Project) {
  return crypto.createHash("sha256").update(JSON.stringify({title:project.title,audience:project.audience,style:project.style,slides:project.slides,voicePlan:project.voicePlan,targetMinutes:project.targetMinutes,design:project.design,intentions:project.intentions})).digest("hex");
}
export function validatePlan(project: Project, input: unknown) {
  const plan = voicePlanSchema.parse(input), pages = project.slides.map(s => s.page);
  const actual = plan.pages.map(p => p.page);
  if (actual.length !== pages.length || new Set(actual).size !== actual.length || pages.some(p => !actual.includes(p))) throw new Error("规划必须准确覆盖所有课件页面，且不能重复。");
  let offset = 0;
  for (const section of plan.sections) {
    const selected = pages.slice(offset).filter(p => p <= section.endPage);
    if (section.startPage !== pages[offset] || !selected.length || selected.at(-1) !== section.endPage) throw new Error("章节必须按顺序连续覆盖所有页面，不能交叠或遗漏。");
    offset += selected.length;
  }
  if (offset !== pages.length || plan.keyPages?.some(p => !pages.includes(p.page))) throw new Error("规划的章节或重点页范围不正确。");
  return plan;
}
export function validateChanges(project: Project, input: unknown) {
  const pages = z.array(pageChangeSchema).min(1).max(80).parse(input);
  if (new Set(pages.map(p => p.page)).size !== pages.length || pages.some(p => !project.slides.some(s => s.page === p.page))) throw new Error("修改包含重复或不存在的页面。");
  return pages;
}
