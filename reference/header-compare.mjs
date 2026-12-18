import {chromium} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const dir=new URL('header/',import.meta.url);await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true});const report={};
const rects=()=>[...document.querySelectorAll('header.header .header-logo,header.header .header-logo img,header.header .tgmenu__navbar-wrap,header.header .tgmenu__navbar-wrap > ul > li > a,header.header .tg-btn-header,header.header .mobile-nav-toggler,header.header .menu-tigger,header.header [data-widget_type="tourex-iconbox.default"],header.header .elementor-element-0926807')].map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return{selector:e.className,text:e.textContent.trim().replace(/\s+/g,' ').slice(0,75),x:r.x,y:r.y,width:r.width,height:r.height,display:s.display,font:s.font,fontFamily:s.fontFamily,padding:s.padding,margin:s.margin,color:s.color,background:s.backgroundColor};});
const mobileRects=()=>[...document.querySelectorAll('.tgmobile__menu-box,.tgmobile__menu .nav-logo,.tgmobile__search,.tgmobile__menu .navigation a,.tgmobile__menu .dropdown-btn,.tgmobile__menu .plus-line,.tgmobile__menu .social-links')].map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return{text:e.textContent.trim(),x:r.x,y:r.y,width:r.width,height:r.height,color:s.color,background:s.backgroundColor,font:s.font,padding:s.padding,margin:s.margin};});
try{
 for(const[name,origin]of [['original','https://voyage-albanie.al'],['local','http://localhost:4175']]){
  const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin,{waitUntil:'networkidle',timeout:60000});await page.evaluate(()=>document.fonts.ready);report[name]={};
  for(const width of [1440,1280,1024,768,390]){
   await page.setViewportSize({width,height:1000});await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(350);
   report[name][width]={metrics:await page.evaluate(rects)};
   await page.screenshot({path:fileURLToPath(new URL(`${name}-${width}.png`,dir)),clip:{x:0,y:0,width,height:170}});
   await page.screenshot({path:fileURLToPath(new URL(`${name}-navbar-${width}.png`,dir)),clip:{x:0,y:0,width,height:width===390?93:96}});
   if(width===1440){await page.locator('.tgmenu__navbar-wrap > ul > li.menu-item-has-children > a').hover();await page.waitForTimeout(450);await page.screenshot({path:fileURLToPath(new URL(`${name}-dropdown.png`,dir)),clip:{x:0,y:0,width,height:460}});}
   if(width===390){
    await page.locator('.mobile-nav-toggler').click();await page.waitForTimeout(650);await page.screenshot({path:fileURLToPath(new URL(`${name}-mobile-open.png`,dir))});report[name][width].menu=await page.locator('.tgmobile__menu-outer').innerHTML();report[name][width].collapsed=await page.evaluate(mobileRects);
    await page.locator('.tgmobile__menu-box').screenshot({path:fileURLToPath(new URL(`${name}-mobile-panel.png`,dir))});
    await page.locator('.tgmobile__menu .dropdown-btn').click();await page.waitForTimeout(650);report[name][width].expanded=await page.evaluate(mobileRects);await page.locator('.tgmobile__menu-box').screenshot({path:fileURLToPath(new URL(`${name}-mobile-expanded.png`,dir))});
    await page.locator('.tgmobile__menu .dropdown-btn').click();await page.waitForTimeout(650);await page.locator('.tgmobile__menu .close-btn').click();
   }
  }
  await page.setViewportSize({width:1440,height:1000});await page.evaluate(()=>scrollTo(0,600));await page.waitForTimeout(450);report[name].scrolled=await page.evaluate(()=>({header:document.querySelector('header.header').getBoundingClientRect().toJSON(),html:document.querySelector('header.header').outerHTML.slice(0,600)}));report[name].errors=errors;await page.close();
 }
 await writeFile(new URL('comparison.json',dir),JSON.stringify(report,null,2));
 for(const width of [1440,1280,1024,768,390]){
  const a=report.original[width].metrics,b=report.local[width].metrics;const differences=[];
  a.forEach((item,i)=>{const local=b[i];if(!local){differences.push({item,local});return;}for(const key of ['x','y','width','height','font','padding','margin','display'])if(item[key]!==local[key])differences.push({text:item.text,selector:item.selector,key,original:item[key],local:local[key]});});console.log(JSON.stringify({width,differences}));
 }
 console.log(JSON.stringify({originalScrolled:report.original.scrolled,localScrolled:report.local.scrolled}));
 for(const state of ['collapsed','expanded'])console.log(JSON.stringify({state,matching:JSON.stringify(report.original[390][state])===JSON.stringify(report.local[390][state])}));
}finally{await browser.close();}
