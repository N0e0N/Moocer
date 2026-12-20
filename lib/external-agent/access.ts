import crypto from "node:crypto";
import { safeId } from "./contracts";

type Grant = { onTool?:(name:string)=>Promise<void>; projectId: string; provider: string; origin: string; expires: number; signal: AbortSignal; stage: "解析与规划" | "慕课预览" | "成片" };
const state = globalThis as typeof globalThis & { __moocerGrants?: Map<string, Grant> };
const grants = state.__moocerGrants ??= new Map();
export function issueGrant(grant: Omit<Grant, "expires">) {
  const token = crypto.randomBytes(32).toString("hex");
  grants.set(token, {...grant, expires: Date.now() + 30 * 60 * 1000});
  return {token, revoke: () => grants.delete(token)};
}
export function readGrant(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "") || "";
  const grant = grants.get(token);
  if (!grant || grant.expires < Date.now() || grant.signal.aborted) throw new Error("工具连接已过期，请重新发送任务。");
  return grant;
}
export function localRequest(request: Request) {
  const url = new URL(request.url), origin = request.headers.get("origin");
  // Next may normalize request.url to localhost while preserving a 127.0.0.1 Host.
  const host = request.headers.get("host") || url.host;
  const requested = new URL(`${url.protocol}//${host}`);
  const loopback = (hostname:string) => ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  if (!loopback(url.hostname) || !loopback(requested.hostname) || requested.username || requested.password || (origin && origin !== requested.origin)) throw new Error("Agent 连接仅允许本机同源访问。");
  return requested.origin;
}
export function projectId(value: string) { return safeId.parse(value); }
