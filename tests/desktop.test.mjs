import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {importCourses,importConfiguration} from '../desktop/shell/state.mjs';
import {dataRoot,dataHome} from '../lib/runtime-paths.ts';
import {proxy} from '../proxy.ts';
import {NextRequest} from 'next/server';
test('桌面版复制课程与配置，保留原文件且不覆盖已有数据或跟随外部符号链接',async()=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'moocer-desktop-test-')),source=path.join(temp,'source'),target=path.join(temp,'profile'),course=path.join(source,'data/projects/course-one');
 try{await fs.mkdir(course,{recursive:true});await fs.writeFile(path.join(course,'project.json'),'original');await fs.writeFile(path.join(source,'.env.local'),'EXAMPLE_KEY=local-test');await fs.writeFile(path.join(temp,'outside'),'private');await fs.symlink(path.join(temp,'outside'),path.join(course,'outside'));
  assert.deepEqual(await importCourses(source,target),{imported:1,skipped:0});assert.equal(await fs.readFile(path.join(target,'data/projects/course-one/project.json'),'utf8'),'original');await assert.rejects(()=>fs.access(path.join(target,'data/projects/course-one/outside')));assert.equal(await fs.readFile(path.join(course,'project.json'),'utf8'),'original');
  await fs.writeFile(path.join(course,'project.json'),'source-change');assert.deepEqual(await importCourses(source,target),{imported:0,skipped:1});assert.equal(await fs.readFile(path.join(target,'data/projects/course-one/project.json'),'utf8'),'original');
  assert.equal(await importConfiguration(source,target),true);assert.equal(await importConfiguration(source,target),false);assert.equal((await fs.stat(path.join(target,'backend.env'))).mode&0o777,0o600);
 }finally{await fs.rm(temp,{recursive:true,force:true});}
});
test('桌面数据目录独立于应用资源，非桌面模式保持原路径',()=>{const old=process.env.MOOCER_DATA_DIR;try{process.env.MOOCER_DATA_DIR='/tmp/moocer-user/data';assert.equal(dataRoot(),'/tmp/moocer-user/data');assert.equal(dataHome(),'/tmp/moocer-user');delete process.env.MOOCER_DATA_DIR;assert.equal(dataRoot(),path.join(process.cwd(),'data'));}finally{if(old===undefined)delete process.env.MOOCER_DATA_DIR;else process.env.MOOCER_DATA_DIR=old;}});
test('桌面内置服务要求应用Cookie或内部请求令牌',()=>{const old=process.env.MOOCER_DESKTOP_TOKEN;try{process.env.MOOCER_DESKTOP_TOKEN='desktop-test';const make=headers=>new NextRequest('http://127.0.0.1:45678/api/projects/list',{headers});assert.equal(proxy(make({})).status,403);assert.equal(proxy(make({cookie:'moocer-desktop=desktop-test'})).status,200);assert.equal(proxy(make({'x-moocer-desktop-token':'desktop-test'})).status,200);delete process.env.MOOCER_DESKTOP_TOKEN;assert.equal(proxy(make({})).status,200);}finally{if(old===undefined)delete process.env.MOOCER_DESKTOP_TOKEN;else process.env.MOOCER_DESKTOP_TOKEN=old;}});
