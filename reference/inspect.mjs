import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(process.argv[2]||'https://voyage-albanie.al/',{waitUntil:'networkidle',timeout:60000});
await page.waitForTimeout(1200);
await page.screenshot({path:new URL('original-desktop.png',import.meta.url).pathname.replace(/^\/([A-Z]:)/,'$1'),fullPage:true});
console.log(JSON.stringify(await page.evaluate(()=>({title:document.title,height:document.body.scrollHeight,forms:[...document.forms].map(f=>({cls:f.className,html:f.outerHTML.slice(0,1500)})),sliders:[...document.querySelectorAll('[class*=swiper]')].slice(0,20).map(e=>({cls:e.className,html:e.outerHTML.slice(0,400)})),menu:[...document.querySelectorAll('[class*=menu],[class*=offcanvas]')].filter(e=>/button|span/.test(e.tagName.toLowerCase())).map(e=>({tag:e.tagName,cls:e.className})).slice(0,30)})),null,2));
console.log('Errors',errors);
await browser.close();

