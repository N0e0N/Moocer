import path from "node:path";
/** Immutable application assets and writable course state have separate homes on desktop. */
export const dataRoot=()=>process.env.MOOCER_DATA_DIR?path.resolve(process.env.MOOCER_DATA_DIR):path.join(process.cwd(),"data");
export const dataHome=()=>path.dirname(dataRoot());
export const dataPath=(...parts:string[])=>path.join(dataRoot(),...parts);
