export type RenderBatch={startPage:number;endPage:number};

export function createRenderBatches(startPage:number,endPage:number,batchSize:number):RenderBatch[]{
  const size=Math.max(1,Math.floor(batchSize)),batches:RenderBatch[]=[];
  for(let start=startPage;start<=endPage;start+=size)batches.push({startPage:start,endPage:Math.min(endPage,start+size-1)});
  return batches;
}
