import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const browser=await chromium.launch({headless:true});const report={};
try{
  for(const [name,origin]of [['original','https://voyage-albanie.al'],['local','http://localhost:4175']]){
    const page=await browser.newPage({viewport:{width:1440,height:1000}});
    await page.goto(origin,{waitUntil:'networkidle',timeout:60000});
    for(let y=0;y<await page.evaluate(()=>document.body.scrollHeight);y+=750){await page.evaluate(y=>scrollTo(0,y),y);await page.waitForTimeout(140);}
    await page.evaluate(()=>{scrollTo(0,0);document.querySelectorAll('.swiper-container').forEach(e=>{e.swiper?.autoplay?.stop();e.swiper?.slideToLoop(0,0);});});await page.waitForTimeout(650);
    await page.screenshot({path:fileURLToPath(new URL(`${name}-desktop-top.png`,import.meta.url))});
    await page.screenshot({path:fileURLToPath(new URL(`${name}-desktop-full.png`,import.meta.url)),fullPage:true});
    report[name]={desktop:await page.evaluate(()=>({height:document.body.scrollHeight,width:document.documentElement.scrollWidth,header:document.querySelector('header').getBoundingClientRect().height,hero:document.querySelector('.tg-hero-area').getBoundingClientRect().height}))};
    await page.setViewportSize({width:390,height:844});await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(350);await page.screenshot({path:fileURLToPath(new URL(`${name}-mobile-top.png`,import.meta.url))});report[name].mobile=await page.evaluate(()=>({height:document.body.scrollHeight,width:document.documentElement.scrollWidth}));await page.close();
  }
  await writeFile(new URL('comparison.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
