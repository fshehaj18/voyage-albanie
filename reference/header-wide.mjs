import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const browser=await chromium.launch({headless:true});const report=[];
try{
 for(const item of [
  {name:'local-wide',origin:'http://localhost:4175',width:1895,scale:1},
  {name:'live-wide',origin:'https://voyage-albanie.al',width:1895,scale:1},
  {name:'local-scaled',origin:'http://localhost:4175',width:1378,scale:1.375},
  {name:'live-scaled',origin:'https://voyage-albanie.al',width:1514,scale:1.25},
 ]){
  const page=await browser.newPage({viewport:{width:item.width,height:900},deviceScaleFactor:item.scale});await page.goto(item.origin,{waitUntil:'networkidle',timeout:60000});await page.evaluate(()=>document.fonts.ready);
  const metrics=await page.evaluate(()=>({width:innerWidth,dpr:devicePixelRatio,elements:[...document.querySelectorAll('header.header .header-logo img,header.header .tgmenu__navbar-wrap > ul > li > a,header.header .tg-btn-header,header.header .menu-tigger,header.header .elementor-element-a83e41b')].map(e=>({class:e.className,text:e.textContent.trim(),rect:e.getBoundingClientRect().toJSON(),font:getComputedStyle(e).font}))}));
  await page.screenshot({path:fileURLToPath(new URL(`header/${item.name}.png`,import.meta.url)),clip:{x:0,y:0,width:item.width,height:120}});report.push({name:item.name,...metrics});await page.close();
 }
 await writeFile(new URL('header/wide.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report.map(x=>({name:x.name,width:x.width,dpr:x.dpr,elements:x.elements.map(e=>({text:e.text,x:e.rect.x,y:e.rect.y,width:e.rect.width,height:e.rect.height}))})),null,2));
}finally{await browser.close();}
