import {readFile,writeFile,readdir,stat,unlink} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import sharp from 'sharp';
import {transform} from 'esbuild';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=file=>readFile(path.join(root,file),'utf8');
const write=(file,data)=>writeFile(path.join(root,file),data);
const pages=JSON.parse(await read('reference/pages.json'));
const manifestFile='reference/image-variants.json';
let previous={};try{previous=JSON.parse(await read(manifestFile));}catch{}
const originals=new Map();
for(const [source,info] of Object.entries(previous))for(const variant of info.variants)originals.set(variant.local,source);
const sourceOf=url=>originals.get(url)||url;
const documents=await Promise.all(Object.values(pages).filter(p=>p.file).map(async p=>({file:p.file,html:await read(p.file)})));
const styles=await Promise.all((await readdir(path.join(root,'assets'))).filter(f=>f.endsWith('.css')&&!f.startsWith('perf-')).map(async f=>({file:'assets/'+f,css:await read('assets/'+f)})));
const images=new Set();
for(const {html} of documents)for(const match of html.matchAll(/\s(?:src|data-background)=["'](\/assets\/[\w.-]+\.(?:png|jpe?g|webp))["']/g))images.add(sourceOf(match[1]));
for(const text of [...documents.map(p=>p.html),...styles.map(s=>s.css)])for(const match of text.matchAll(/url\(["']?(\/assets\/[\w.-]+\.(?:png|jpe?g|webp))/g))images.add(sourceOf(match[1]));
const inventory={};let savedBytes=0;
for(const source of [...images].sort()){
  const data=await readFile(path.join(root,source.slice(1)));
  const metadata=await sharp(data).metadata();
  const {width,height}=metadata;
  const info={width,height,originalBytes:data.length,variants:[]};
  if(data.length>20000&&width>=200&&!metadata.pages){
    const widths=[...new Set([320,640,960,1440,1920].filter(w=>w<width).concat(Math.min(width,1920)))];
    for(const w of widths){
      const key=createHash('sha256').update(data).update(`webp-v1-${w}-78`).digest('hex').slice(0,16);
      const local=`/assets/perf-${key}-${w}.webp`;
      try{await stat(path.join(root,local.slice(1)));}catch{await write(local.slice(1),await sharp(data).rotate().resize({width:w,withoutEnlargement:true}).webp({quality:78,effort:4}).toBuffer());}
      info.variants.push({local,width:w,bytes:(await stat(path.join(root,local.slice(1)))).size});
    }
    savedBytes+=data.length-info.variants.at(-1).bytes;
  }
  inventory[source]=info;
}
function infoFor(url){return inventory[sourceOf(url)];}
function best(url){return infoFor(url)?.variants.at(-1)?.local||url;}
function attr(tag,name){return tag.match(new RegExp(`\\s${name}=['"]([^'"]*)['"]`,'i'))?.[1];}
function set(tag,name,value){const pattern=new RegExp(`\\s${name}=(['"])[\\s\\S]*?\\1`,'i');return pattern.test(tag)?tag.replace(pattern,` ${name}="${value}"`):tag.replace(/\s*\/?>(\s*)$/,` ${name}="${value}">$1`);}
function optimizeImage(tag,{hero=false,priority=false,lazy=false}={}){
  const src=attr(tag,'src');const info=infoFor(src);
  if(!info)return tag;
  // Existing dimensions can intentionally set an image's display size.
  if(!attr(tag,'width')&&!attr(tag,'height')){tag=set(tag,'width',info.width);tag=set(tag,'height',info.height);}
  else if(!attr(tag,'height'))tag=set(tag,'height',Math.round(Number(attr(tag,'width'))*info.height/info.width));
  else if(!attr(tag,'width'))tag=set(tag,'width',Math.round(Number(attr(tag,'height'))*info.width/info.height));
  if(info.variants.length){
    tag=set(tag,'src',info.variants.at(-1).local);
    tag=set(tag,'srcset',info.variants.map(v=>`${v.local} ${v.width}w`).join(', '));
    const classes=attr(tag,'class')||'';
    const sizes=hero?'(max-width: 767px) 1200px, 100vw':/tg-card-border|wpte-trip-image/.test(classes)?'(max-width: 767px) 100vw, (max-width: 1199px) 50vw, 440px':attr(tag,'sizes')||`(max-width: 767px) 100vw, ${Math.min(960,Number(attr(tag,'width'))||960)}px`;
    tag=set(tag,'sizes',sizes);
  }
  tag=set(tag,'decoding','async');
  if(priority){tag=set(tag,'loading','eager');tag=set(tag,'fetchpriority','high');}
  else if(lazy)tag=set(tag,'loading','lazy');
  return tag;
}
function backgrounds(text){return text.replace(/url\((['"]?)(\/assets\/[\w.-]+\.(?:png|jpe?g|webp))\1\)/g,(_,q,url)=>`url("${best(url)}")`);}

// Generated styles have content hashes, allowing long-lived immutable caching.
const cssMap=new Map();
for(const {file,css} of styles){
  let updated=backgrounds(css).replace(/@font-face\s*\{([^}]+)\}/gi,(_,body)=>`@font-face{${body.replace(/font-display\s*:[^;}]*(;|$)/gi,'')};font-display:swap;}`);
  updated=(await transform(updated,{loader:'css',minify:true,legalComments:'none',logLevel:'silent'})).code;
  const local='/assets/perf-'+createHash('sha256').update(updated).digest('hex').slice(0,16)+'.css';
  await write(local.slice(1),updated);cssMap.set('/'+file,local);
}
// Map generated CSS back to originals, so rerunning the command is safe.
let oldCSS={};try{oldCSS=JSON.parse(await read('reference/optimized-css.json'));}catch{}
const cssSources=new Map(Object.entries(oldCSS).map(([source,local])=>[local,source]));
for(const document of documents){
  let html=document.html;let heroIndex=0;let firstHero;
  html=html.replace(/<link\b[^>]*data-perf-preload[^>]*>\r?\n?/gi,'');
  html=html.replace(/<div\b[^>]*class="tg-hero-thumb"[^>]*data-background="([^"]+)"[^>]*><\/div>/gi,(_,url)=>{
    const first=heroIndex++===0;
    const img=optimizeImage(`<img class="tg-hero-thumb" src="${url}" alt="">`,{hero:true,priority:first,lazy:!first});
    if(first)firstHero=img;
    return img;
  });
  const headerEnd=html.indexOf('</header>');let contentImages=0;
  html=html.replace(/<img\b[^>]*>/gi,(tag,offset)=>{
    if(/class="tg-hero-thumb"/.test(tag)){
      const first=attr(tag,'fetchpriority')==='high';
      const img=optimizeImage(tag,{hero:true,priority:first,lazy:!first});if(first)firstHero=img;return img;
    }
    const content=offset>headerEnd&&!/logo|trp-flag-image/.test(attr(tag,'class')||'');
    const first=content&&contentImages++===0;
    return optimizeImage(tag,{priority:!firstHero&&first,lazy:content&&(!first||!!firstHero)});
  });
  if(firstHero){
    const preload=`<link data-perf-preload rel="preload" as="image" href="${attr(firstHero,'src')}" imagesrcset="${attr(firstHero,'srcset')||''}" imagesizes="${attr(firstHero,'sizes')||'100vw'}" fetchpriority="high">`;
    html=html.replace(/(<meta[^>]+charset[^>]*>)[\r\n]*/i,`$1\n${preload}\n`);
  }
  html=backgrounds(html);
  html=html.replace(/\sdata-background="([^"]+)"/g,(_,url)=>` data-background="${best(url)}"`);
  html=html.replace(/<link\b[^>]*href=['"]([^'"]+\.css)['"][^>]*>/gi,(tag,url)=>tag.replace(url,cssMap.get(cssSources.get(url)||url)||url));
  // The capture puts header/widget CSS near the footer. Discover it before
  // first paint instead of restyling the header after it has been displayed.
  const headEnd=html.indexOf('</head>');
  const lateStyles=[];
  const body=html.slice(headEnd+7).replace(/<link\b[^>]*rel=['"]stylesheet['"][^>]*>/gi,tag=>{lateStyles.push(tag);return '';});
  html=html.slice(0,headEnd)+(lateStyles.length?lateStyles.join('\n')+'\n':'')+'</head>'+body;
  // Preserve dependency order while removing parser-blocking scripts.
  html=html.replace(/<script\b([^>]*\bsrc=['"][^'"]+['"][^>]*)>/gi,(tag,attrs)=>/\bdefer\b/.test(attrs)?tag:`<script${attrs} defer>`);
  html=html.replace(/^[\t ]+\r?$/gm,'');
  await write(document.file,html);
}
await write(manifestFile,JSON.stringify(inventory,null,2)+'\n');
await write('reference/optimized-css.json',JSON.stringify(Object.fromEntries(cssMap),null,2)+'\n');
// Remove only this tool's obsolete generated files, keeping originals intact.
const generated=new Set([...Object.values(inventory).flatMap(i=>i.variants.map(v=>v.local)),...cssMap.values()]);
for(const file of await readdir(path.join(root,'assets')))if(/^perf-[a-f0-9]{16}(?:-\d+)?\.(?:webp|css)$/.test(file)&&!generated.has('/assets/'+file))await unlink(path.join(root,'assets',file));
console.log(JSON.stringify({pages:documents.length,images:images.size,generatedImages:Object.values(inventory).reduce((n,i)=>n+i.variants.length,0),stylesheets:cssMap.size,fullSizeImageSavingsMiB:Number((savedBytes/1024/1024).toFixed(2))},null,2));
