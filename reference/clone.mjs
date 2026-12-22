import {mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const origin='https://voyage-albanie.al';
const refresh=process.argv.includes('--refresh');
const assets=new Map(), pages=new Map([['/',null]]), failures=[];
const decode=s=>s.replaceAll('&amp;','&').replaceAll('&#038;','&');
await mkdir(path.join(root,'assets'),{recursive:true});
await mkdir(path.join(root,'reference/pages'),{recursive:true});
try {const old=JSON.parse(await readFile(path.join(root,'reference/assets.json'),'utf8'));old.assets.forEach(a=>assets.set(a.url,{...a,done:false}));}catch{}
async function source(url){let last;for(let i=0;i<3;i++){try{const r=await fetch(url,{signal:AbortSignal.timeout(40000)});if(!r.ok)throw Error(`HTTP ${r.status}`);return r;}catch(e){last=e;}}throw last;}
function asset(value,base=origin){
  if(!value||/^(data:|#|\/assets\/)/i.test(value))return value;
  let u;try{u=new URL(decode(value),base);}catch{return value;}
  if(!/^https?:$/.test(u.protocol))return value;
  if(!assets.has(u.href)){
    const ext=path.extname(u.pathname)||(u.hostname==='fonts.googleapis.com'?'.css':'');
    const name=path.basename(u.pathname,path.extname(u.pathname)).replace(/[^\w-]/g,'-').slice(0,65)+'-'+createHash('sha256').update(u.href).digest('hex').slice(0,12)+ext;
    assets.set(u.href,{url:u.href,local:'/assets/'+name,done:false});
  }return assets.get(u.href).local;
}
function css(text,base){return text.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/g,(full,q,v)=>v?`url("${asset(v,base)}")`:full).replace(/@import\s+(['"])([^'"]+)\1/g,(_,q,v)=>`@import "${asset(v,base)}"`);}
function internal(v,base){try{const u=new URL(decode(v),base);if(u.hostname!=='voyage-albanie.al'||u.search||/wp-|\/feed|\/author\/|\/category\/|\/tag\//.test(u.pathname)||/\.[a-z0-9]+$/i.test(u.pathname))return null;return u.pathname;}catch{return null;}}
function transform(original,pagePath){
  const base=origin+pagePath;
  let html=original.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi,(full,attrs,body)=>{
    const src=attrs.match(/src=['"]([^'"]+)['"]/i)?.[1];
    if(src){
      if(/\/themes\/tourex\/assets\/js\/|\/jquery\/jquery(?:-migrate)?\.min|\/imagesloaded/.test(src))return `<script src="${asset(src,base)}"></script>`;
      return '';
    }
    return '';
  });
  html=html.replace(/<link\b[^>]*>/gi,tag=>/rel=['"](?:stylesheet|icon|apple-touch-icon)['"]/i.test(tag)?tag.replace(/href=(['"])(.*?)\1/i,(_,q,v)=>`href=${q}${asset(v,base)}${q}`):'');
  html=html.replace(/\b(src|poster|data-src)=(['"])(.*?)\2/gi,(full,key,q,v)=>/^(data:|\/assets\/)/.test(v)?full:`${key}=${q}${asset(v,base)}${q}`);
  html=html.replace(/\b(?:data-)?srcset=(['"])(.*?)\1/gi,(_,q,v)=>`srcset=${q}${v.split(',').map(s=>{const [url,...rest]=s.trim().split(/\s+/);return [asset(url,base),...rest].join(' ');}).join(', ')}${q}`);
  html=html.replace(/https?:\/\/(?:www\.)?voyage-albanie\.al\/wp-(?:content|includes)\/[^\s"'<>),\\]+/g,v=>asset(v,base));
  html=html.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi,(_,attrs,t)=>`<style${attrs}>${css(t,base)}</style>`);
  html=html.replace(/style=(['"])(.*?)\1/gi,(_,q,v)=>`style=${q}${css(v,base).replaceAll(q,q==='"'?'&quot;':'&#39;')}${q}`);
  html=html.replace(/\b(href|action)=(['"])(https?:\/\/voyage-albanie\.al[^'"]*)\2/gi,(_,key,q,v)=>{const u=new URL(decode(v));return `${key}=${q}${u.pathname}${u.search}${u.hash}${q}`;});
  html=html.replace(/<form\b([^>]*)>/gi,(_,a)=>`<form${a.replace(/action=['"][^'"]*['"]/,/wpcf7|enquiry|booking/i.test(a)?'action="/api/contact"':'action="/search"')}>`);
  html=html.replace('</head>','<link rel="stylesheet" href="/local.css">\n</head>').replace('</body>','<script src="/local.js" defer></script>\n</body>');
  return html;
}
while([...pages.values()].some(v=>v===null)){
  await Promise.all([...pages].filter(([,v])=>v===null).slice(0,5).map(async([p])=>{
    const cache=path.join(root,'reference/pages',createHash('sha256').update(p).digest('hex').slice(0,10)+'.html');
    try{
      let html;if(refresh){html=await(await source(origin+p)).text();}else{try{html=await readFile(p==='/'?path.join(root,'reference/home.html'):cache,'utf8');}catch{html=await(await source(origin+p)).text();}}
      for(const m of html.matchAll(/<a\b[^>]*href=['"]([^'"]+)['"]/gi)){const linked=internal(m[1],origin+p);if(linked&&!pages.has(linked)&&pages.size<300)pages.set(linked,null);}
      const file=p==='/'?'index.html':p.replace(/^\//,'').replace(/\/$/,'')+'/index.html';
      await mkdir(path.dirname(path.join(root,file)),{recursive:true});
      await writeFile(path.join(root,file),transform(html,p));await writeFile(cache,html);
      if(p==='/')await writeFile(path.join(root,'reference/home.html'),html);
      pages.set(p,{file,title:html.match(/<title>(.*?)<\/title>/)?.[1]||'Voyage Albanie'});
    }catch(e){pages.set(p,{error:e.message});failures.push({page:p,error:e.message});}
  }));
  console.log(`Pages ${[...pages.values()].filter(Boolean).length}/${pages.size}; assets ${assets.size}`);
}
while([...assets.values()].some(a=>!a.done)){
  const batch=[...assets.values()].filter(a=>!a.done).slice(0,12);
  await Promise.all(batch.map(async a=>{a.done=true;try{if(!refresh){try{await stat(path.join(root,a.local));return;}catch{}}const r=await source(a.url);let data=Buffer.from(await r.arrayBuffer());if((r.headers.get('content-type')||'').includes('text/css')||a.local.endsWith('.css'))data=Buffer.from(css(data.toString(),a.url));await writeFile(path.join(root,a.local),data);}catch(e){failures.push({url:a.url,local:a.local,error:e.message});}}));
  console.log(`Assets ${[...assets.values()].filter(a=>a.done).length}/${assets.size}`);
}
await writeFile(path.join(root,'reference/pages.json'),JSON.stringify(Object.fromEntries(pages),null,2));
await writeFile(path.join(root,'reference/assets.json'),JSON.stringify({source:origin,assets:[...assets.values()],failures},null,2));
console.log(JSON.stringify({pages:pages.size,assets:assets.size,failures},null,2));
