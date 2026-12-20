import assert from "node:assert/strict";
import test from "node:test";
import { formatRevisionScope,resolveRevisionScope } from "../lib/revision-scope.ts";

const project={slides:Array.from({length:20},(_,index)=>({page:index+1})),voicePlan:{sections:[{startPage:1,endPage:4},{startPage:5,endPage:12},{startPage:13,endPage:20}]}};
test("resolves whole-course aliases",()=>{assert.deepEqual(resolveRevisionScope("全部",project),Array.from({length:20},(_,index)=>index+1));assert.deepEqual(resolveRevisionScope("全课",project),Array.from({length:20},(_,index)=>index+1))});
test("resolves ranges, lists and chapter numbers",()=>{assert.deepEqual(resolveRevisionScope("第 10–15 页",project),[10,11,12,13,14,15]);assert.deepEqual(resolveRevisionScope("2, 4-6、9页",project),[2,4,5,6,9]);assert.deepEqual(resolveRevisionScope("第2章",project),[5,6,7,8,9,10,11,12])});
test("rejects ambiguous, reversed and out-of-bounds scopes",()=>{assert.throws(()=>resolveRevisionScope("后半部分",project),/无法识别范围/);assert.throws(()=>resolveRevisionScope("15-10",project),/起始页不能大于结束页/);assert.throws(()=>resolveRevisionScope("21",project),/不存在/)});
test("formats resolved pages for the state card",()=>{assert.equal(formatRevisionScope([1,2,3,8,10,11],20),"第 1–3 页、第 8 页、第 10–11 页");assert.equal(formatRevisionScope(Array.from({length:20},(_,index)=>index+1),20),"全部")});
