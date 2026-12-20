const globalJobs=globalThis as typeof globalThis&{__moocerVideoJobs?:Map<string,AbortController>};
const jobs=globalJobs.__moocerVideoJobs??(globalJobs.__moocerVideoJobs=new Map<string,AbortController>());

export function beginVideoJob(projectId:string){
  jobs.get(projectId)?.abort();
  const controller=new AbortController();jobs.set(projectId,controller);return controller;
}
export function finishVideoJob(projectId:string,controller:AbortController){if(jobs.get(projectId)===controller)jobs.delete(projectId)}
export function cancelVideoJob(projectId:string){const controller=jobs.get(projectId);if(!controller)return false;controller.abort();jobs.delete(projectId);return true}
