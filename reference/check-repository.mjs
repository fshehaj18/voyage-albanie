import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
assert.equal(path.resolve(git('rev-parse','--show-toplevel')),root,'Run this check in the standalone project repository.');
const files=git('ls-files','-z').split('\0').filter(Boolean);
const tracked=new Set(files);
assert(files.length,'Stage the project files before running this check.');
assert(!files.some(f=>/^(?:\.data|node_modules|test-results|playwright-report)\//.test(f)||/(?:^|\/)\.env(?:\.|$)/.test(f)&&!f.endsWith('.env.example')),'Local data or environment files must not be tracked.');
for(const f of ['server.mjs','local.js','local.css','package.json','package-lock.json','reference/pages.json','reference/assets.json'])assert(tracked.has(f),`Missing required file: ${f}`);
const pages=JSON.parse(await readFile(path.join(root,'reference/pages.json'),'utf8'));
for(const page of Object.values(pages))if(page.file)assert(tracked.has(page.file),`Page missing from Git: ${page.file}`);
const inventory=JSON.parse(await readFile(path.join(root,'reference/assets.json'),'utf8'));
const unavailable=new Set(inventory.failures.map(f=>f.local));
for(const asset of inventory.assets)if(!unavailable.has(asset.local))assert(tracked.has(asset.local.replace(/^\//,'')),`Asset missing from Git: ${asset.local}`);
const variants=JSON.parse(await readFile(path.join(root,'reference/image-variants.json'),'utf8'));
for(const image of Object.values(variants))for(const variant of image.variants)assert(tracked.has(variant.local.slice(1)),`Optimized image missing from Git: ${variant.local}`);
const styles=JSON.parse(await readFile(path.join(root,'reference/optimized-css.json'),'utf8'));
for(const local of Object.values(styles))assert(tracked.has(local.slice(1)),`Optimized CSS missing from Git: ${local}`);
let bytes=0,largest=0;
for(const file of files){const size=(await stat(path.join(root,file))).size;assert(size<100*1024*1024,`File exceeds 100 MiB: ${file}`);bytes+=size;largest=Math.max(largest,size);}
console.log(JSON.stringify({branch:git('branch','--show-current'),files:files.length,pages:Object.keys(pages).length,totalMiB:Number((bytes/1024/1024).toFixed(1)),largestFileMiB:Number((largest/1024/1024).toFixed(1)),localDataExcluded:true,requiredPagesAndAssetsIncluded:true},null,2));
