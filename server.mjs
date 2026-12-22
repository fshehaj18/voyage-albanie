import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFile,mkdir,appendFile,stat} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {brotliCompress,gzip,constants as zlibConstants} from 'node:zlib';
import {promisify} from 'node:util';
const root=path.dirname(fileURLToPath(import.meta.url));
const port=Number(process.env.PORT||4175);
const pages=JSON.parse(await readFile(path.join(root,'reference/pages.json'),'utf8'));
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.eot':'application/vnd.ms-fontobject'};
const compressBrotli=promisify(brotliCompress),compressGzip=promisify(gzip);
const compressedFiles=new Map();
function encodingFor(header=''){
  const accepted=header.toLowerCase().split(',').map(part=>{const [name,...params]=part.trim().split(';');const q=params.find(p=>p.trim().startsWith('q='));return {name,q:q?Number(q.trim().slice(2)):1};});
  return ['br','gzip'].filter(name=>accepted.some(e=>e.name===name&&e.q>0)).sort((a,b)=>accepted.find(e=>e.name===b).q-accepted.find(e=>e.name===a).q)[0];
}
async function staticFile(req,res,file){
  const absolute=path.join(root,file),metadata=await stat(absolute);
  const ext=path.extname(file),type=types[ext]||'application/octet-stream';
  const compressible=/\.(html|css|js|svg)$/.test(ext);
  const encoding=compressible?encodingFor(req.headers['accept-encoding']):undefined;
  // Capture filenames hash their source URL; only generated perf files hash content.
  const immutable=/^assets\/perf-[a-f0-9]+(?:-\d+)?\./.test(file);
  const headers={'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':ext==='.html'?'no-cache':immutable?'public, max-age=31536000, immutable':'public, max-age=3600',ETag:`W/"${metadata.size.toString(16)}-${metadata.mtimeMs.toString(16)}"`,'Last-Modified':metadata.mtime.toUTCString()};
  if(compressible)headers.Vary='Accept-Encoding';
  if(encoding)headers['Content-Encoding']=encoding;
  if(req.headers['if-none-match']?.split(/,\s*/).includes(headers.ETag)||req.headers['if-none-match']==='*'){
    res.writeHead(304,headers);res.end();return;
  }
  let data;
  if(encoding){
    const key=`${file}:${encoding}`;let entry=compressedFiles.get(key);
    if(!entry||entry.etag!==headers.ETag){
      entry={etag:headers.ETag,data:readFile(absolute).then(buffer=>encoding==='br'?compressBrotli(buffer,{params:{[zlibConstants.BROTLI_PARAM_QUALITY]:4}}):compressGzip(buffer))};
      compressedFiles.set(key,entry);
      entry.data.catch(()=>{if(compressedFiles.get(key)===entry)compressedFiles.delete(key);});
    }
    data=await entry.data;
  }else if(req.method!=='HEAD')data=await readFile(absolute);
  headers['Content-Length']=data?.length??metadata.size;
  res.writeHead(200,headers);res.end(req.method==='HEAD'?undefined:data);
}
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plain=s=>s.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,' ').replace(/&[a-z#0-9]+;/g,' ').replace(/\s+/g,' ');
const index=await Promise.all(Object.entries(pages).filter(([,v])=>v.file).map(async([href,v])=>{const html=await readFile(path.join(root,v.file),'utf8');const main=html.match(/<main\b[\s\S]*?<\/main>/i)?.[0]||html.slice(html.indexOf('</header>')+9,html.lastIndexOf('<footer'));return {href,title:v.title,text:plain(main)};}));
const taxonomies={};
for(const [href,p]of Object.entries(pages)){
  const match=href.match(/^\/(?:fr\/)?(destinations|activities|trip-types)\/([^/]+)\//);if(!match||!p.file)continue;
  const html=await readFile(path.join(root,p.file),'utf8');const key=({destinations:'destination',activities:'activities','trip-types':'trip_types'})[match[1]]+':'+match[2];
  taxonomies[key]=[...new Set([...(taxonomies[key]||[]),...[...html.matchAll(/href=['"]((?:\/fr)?\/trip\/[^/'"#?]+\/)['"]/g)].map(m=>m[1].replace(/^\/fr\//,'/'))])];
}
function json(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
function searchHTML(query,lang){
  const terms=query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const results=index.filter(p=>p.href.startsWith('/fr/')===lang&&terms.every(t=>(p.title+' '+p.text).toLocaleLowerCase().includes(t)));
  return `<!doctype html><html lang="${lang?'fr':'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Search — Voyage Albanie</title><link rel="stylesheet" href="/local.css"></head><body class="local-results"><main><a class="local-home" href="${lang?'/fr/':'/'}">← Voyage Albanie</a><h1>${lang?'Résultats de recherche':'Search results'}</h1><form action="/search"><input aria-label="Search" name="s" value="${escape(query)}" required><button>Search</button></form><p>${results.length} results</p>${results.map(p=>{const at=p.text.toLowerCase().indexOf(terms[0]||'');return `<article><h2><a href="${escape(p.href)}">${p.title}</a></h2><p>${escape(p.text.slice(Math.max(0,at-50),Math.max(0,at-50)+220))}…</p></article>`;}).join('')||'<p>No matching pages. Try another destination or activity.</p>'}</main></body></html>`;
}
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/api/trip-taxonomies'&&req.method==='GET'){json(res,200,taxonomies);return;}
    if(url.pathname==='/api/contact'&&req.method==='POST'){
      let body='';for await(const c of req){body+=c;if(Buffer.byteLength(body)>24000){json(res,413,{error:'Request too large.'});return;}}
      let input;try{input=JSON.parse(body);}catch{json(res,400,{error:'Invalid request.'});return;}
      const entry=Object.fromEntries(['name','email','phone','subject','message','kind','page','country','adults','children','travelers','budget','departure','return','package'].map(k=>[k,typeof input?.[k]==='string'?input[k].trim().slice(0,4000):'']));
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.email)||!['newsletter','contact','enquiry'].includes(entry.kind)||(entry.kind!=='newsletter'&&(!entry.name||!entry.message))){json(res,400,{error:'Please enter your name, a valid email and a message.'});return;}
      if(entry.kind==='contact'&&(!entry.phone||!/^\d+$/.test(entry.travelers)||Number(entry.travelers)<1||entry.budget===''||!Number.isFinite(Number(entry.budget))||Number(entry.budget)<0||!/^\d{4}-\d{2}-\d{2}$/.test(entry.departure)||!/^\d{4}-\d{2}-\d{2}$/.test(entry.return)||entry.return<entry.departure)){json(res,400,{error:'Please enter valid travel details and dates.'});return;}
      if(entry.kind==='enquiry'&&(!entry.country||!entry.subject||!/^\d+$/.test(entry.adults)||Number(entry.adults)<1||(entry.children!==''&&(!/^\d+$/.test(entry.children))))){json(res,400,{error:'Please complete the enquiry details.'});return;}
      const id=randomUUID();await mkdir(path.join(root,'.data'),{recursive:true});await appendFile(path.join(root,'.data/requests.jsonl'),JSON.stringify({id,receivedAt:new Date().toISOString(),...entry})+'\n');json(res,201,{id,saved:true});return;
    }
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end('Method not allowed');return;}
    if(url.pathname==='/search'||url.searchParams.has('s')){const query=(url.searchParams.get('s')||url.searchParams.get('destination')||url.searchParams.get('trip_types')||'').replaceAll('-',' ').trim().slice(0,160);res.writeHead(200,{'Content-Type':types['.html'],'Cache-Control':'no-store'});res.end(req.method==='HEAD'?undefined:searchHTML(query,url.searchParams.get('lang')==='fr'));return;}
    let pathname=decodeURIComponent(url.pathname);if(pathname==='/index.html')pathname='/';
    if(!pathname.endsWith('/')&&pages[pathname+'/']){res.writeHead(302,{Location:pathname+'/'});res.end();return;}
    const file=pages[pathname]?.file||(['/local.css','/local.js'].includes(pathname)||/^\/assets\/[\w.-]+$/.test(pathname)?pathname.slice(1):null);
    if(!file){res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'});res.end('<h1>Page not found</h1><a href="/">Return to Voyage Albanie</a>');return;}
    await staticFile(req,res,file);
  }catch{res.writeHead(404);res.end('Not found');}
});
server.listen(port,'127.0.0.1',()=>console.log(`Voyage Albanie is running at http://localhost:${port}`));
server.on('error',e=>{console.error(e.message);process.exitCode=1;});
