import assert from "node:assert/strict";
import test from "node:test";
import { createRenderBatches } from "../lib/video-batches.ts";

test("video export splits an inclusive range into stable batches",()=>{
  assert.deepEqual(createRenderBatches(1,20,6),[
    {startPage:1,endPage:6},{startPage:7,endPage:12},{startPage:13,endPage:18},{startPage:19,endPage:20}
  ]);
  assert.deepEqual(createRenderBatches(9,20,5),[
    {startPage:9,endPage:13},{startPage:14,endPage:18},{startPage:19,endPage:20}
  ]);
});
