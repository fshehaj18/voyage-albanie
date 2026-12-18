import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const pages=JSON.parse(await readFile(path.join(root,'reference/pages.json'),'utf8'));
const missing=new Map(),forms=new Map();
for(const [href,p]of Object.entries(pages)){
  if(!p.file)continue;const html=await readFile(path.join(root,p.file),'utf8');
  for(const m of html.matchAll(/<a\b[^>]*href=['"]([^'"]+)['"]/gi)){
    if(!m[1].startsWith('/')||m[1].startsWith('//'))continue;
    const u=new URL(m[1],'http://localhost');if(u.pathname.startsWith('/assets/')||u.pathname==='/search')continue;
    if(!pages[u.pathname]&&!pages[u.pathname+'/']){if(!missing.has(u.pathname))missing.set(u.pathname,[]);missing.get(u.pathname).push(href);}
  }
  for(const m of html.matchAll(/<form\b[\s\S]*?<\/form>/gi)){
    const cls=m[0].match(/class=['"]([^'"]*)/)?.[1]||'search';
    if(!forms.has(cls))forms.set(cls,{page:href,names:[...m[0].matchAll(/name=['"]([^'"]+)/g)].map(x=>x[1])});
  }
}
const report={pages:Object.keys(pages).length,missing:Object.fromEntries(missing),forms:Object.fromEntries(forms)};
await writeFile(new URL('audit.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
