import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const origin=process.env.SITE_URL||'http://localhost:4176';
const label=process.argv.includes('--baseline')?'baseline':'optimized';
const browser=await chromium.launch({headless:true});
const report={label,origin,measurements:[]};
try{
  for(const width of [1440,390]){
    const context=await browser.newContext({viewport:{width,height:width===390?844:1000}});
    const page=await context.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      window.layoutShifts=0;
      window.layoutShiftDetails=[];
      new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput){window.layoutShifts+=e.value;window.layoutShiftDetails.push({value:e.value,time:e.startTime,sources:e.sources.map(s=>({node:s.node?.className||s.node?.nodeName,previous:s.previousRect.toJSON(),current:s.currentRect.toJSON()}))});}}).observe({type:'layout-shift',buffered:true});
      new PerformanceObserver(list=>{window.lastLCP=list.getEntries().at(-1)?.startTime;}).observe({type:'largest-contentful-paint',buffered:true});
    });
    await page.goto(origin,{waitUntil:'networkidle'});
    await page.evaluate(()=>document.querySelectorAll('.swiper-container').forEach(el=>el.swiper?.autoplay?.stop()));
    await page.waitForTimeout(300);
    const initial=await page.evaluate(()=>{
      const resources=performance.getEntriesByType('resource');
      const hero=document.querySelector('.swiper-slide-active .tg-hero-thumb');
      return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,transferBytes:resources.reduce((n,r)=>n+r.transferSize,0),imageBytes:resources.filter(r=>/\.(png|jpe?g|webp)(\?|$)/.test(r.name)).reduce((n,r)=>n+r.encodedBodySize,0),requests:resources.length,lcpMs:Math.round(window.lastLCP||0),layoutShifts:window.layoutShifts,layoutShiftDetails:window.layoutShiftDetails.filter(e=>e.value>0.01),missingDimensions:[...document.images].filter(i=>!i.hasAttribute('width')||!i.hasAttribute('height')).length,heroCoversSlide:!hero||hero.offsetHeight===hero.closest('.swiper-slide').offsetHeight};
    });
    for(let y=0;y<await page.evaluate(()=>document.body.scrollHeight);y+=700){await page.evaluate(y=>scrollTo(0,y),y);await page.waitForTimeout(120);}
    await page.waitForLoadState('networkidle');
    const full=await page.evaluate(()=>({imageBytes:performance.getEntriesByType('resource').filter(r=>/\.(png|jpe?g|webp)(\?|$)/.test(r.name)).reduce((n,r)=>n+r.encodedBodySize,0),brokenImages:[...document.images].filter(i=>!i.naturalWidth&&i.getBoundingClientRect().width&&i.getBoundingClientRect().height).map(i=>i.src)}));
    if(label==='optimized'){assert.equal(initial.scrollWidth,width);assert.deepEqual(errors,[]);assert.deepEqual(full.brokenImages,[]);assert.equal(initial.missingDimensions,0);assert(initial.heroCoversSlide,'Hero must cover the full slider height');assert(initial.layoutShifts<0.1,'Initial layout shifts must stay below 0.1');}
    report.measurements.push({initial,full,errors});
    await context.close();
  }
  await writeFile(new URL(`performance-${label}.json`,import.meta.url),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
