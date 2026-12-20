const state=globalThis as typeof globalThis&{__moocerCourseLocks?:Map<string,Promise<void>>};
const locks=state.__moocerCourseLocks??=new Map();
export async function withCourseLock<T>(id:string,action:()=>Promise<T>):Promise<T>{
  const previous=locks.get(id)||Promise.resolve();let release!:()=>void;
  const current=new Promise<void>(resolve=>{release=resolve;});locks.set(id,current);
  await previous;
  try{return await action();}finally{release();if(locks.get(id)===current)locks.delete(id);}
}
