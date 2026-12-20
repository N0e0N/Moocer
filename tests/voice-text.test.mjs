import assert from "node:assert/strict";
import test from "node:test";
import { extractSpokenText } from "../lib/voice-text.ts";

test("TTS input joins spoken segments and removes timestamps and directions",()=>{
  const prompt="#口播5\n描述：<观察画面，不要朗读。>\n台词：\n[0.0s:1.3s]【先看这个作品集页面。】\n[1.3s:5.9s]【小鸭在水池中游动。】";
  assert.equal(extractSpokenText(prompt),"先看这个作品集页面。小鸭在水池中游动。");
  assert.doesNotMatch(extractSpokenText(prompt),/#口播|描述|\d+\.\d+s/);
});
