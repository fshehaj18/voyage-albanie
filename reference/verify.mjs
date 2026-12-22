import {chromium} from 'playwright';
import {readFile,writeFile,unlink} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const browser=await chromium.launch({headless:true});
const origin=process.env.SITE_URL||'http://localhost:4175';
const report={pages:[],errors:[],failed:[],external:[]};
const context=await browser.newContext({viewport:{width:1440,height:1000}});
const page=await context.newPage();
page.setDefaultTimeout(10000);
const dataFile=new URL('../.data/requests.jsonl',import.meta.url);let savedData;try{savedData=await readFile(dataFile);}catch{}
page.on('pageerror',e=>report.errors.push({page:page.url(),error:e.message}));
page.on('response',r=>{if(r.status()>=400)report.failed.push({status:r.status(),url:r.url()});});
page.on('request',r=>{if(!r.url().startsWith(origin)&&!r.url().startsWith('data:'))report.external.push(r.url());});
try{
  for(const pathname of ['/','/contact/','/trip/boat-tours/','/activities-2/','/fr/']){
    await page.goto(origin+pathname,{waitUntil:'networkidle'});
    await page.waitForTimeout(700);
    for(let y=0;y<await page.evaluate(()=>document.body.scrollHeight);y+=850){await page.evaluate(y=>scrollTo(0,y),y);await page.waitForTimeout(50);}
    await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(250);
    report.pages.push(await page.evaluate(()=>({url:location.pathname,title:document.title,height:document.body.scrollHeight,width:document.documentElement.scrollWidth,images:[...document.images].filter(e=>!e.naturalWidth&&!e.closest('[hidden]')).map(e=>e.src),menus:[...document.querySelectorAll('[class*=offcanvas],[class*=offCanvas]')].map(e=>e.className),sliders:[...document.querySelectorAll('.swiper-container')].map(e=>({class:e.className,initialized:!!e.swiper}))})));
    if(pathname==='/'){await page.screenshot({path:fileURLToPath(new URL('local-desktop.png',import.meta.url))});await page.screenshot({path:fileURLToPath(new URL('local-desktop-full.png',import.meta.url)),fullPage:true});}
  }
  await page.setViewportSize({width:390,height:844});
  console.log('Desktop page rendering checked. Testing interactions.');
  await page.goto(origin,{waitUntil:'networkidle'});
  await page.screenshot({path:fileURLToPath(new URL('local-mobile.png',import.meta.url)),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await page.locator('.mobile-nav-toggler').click();assert(await page.locator('body').evaluate(e=>e.classList.contains('mobile-menu-visible')));
  await page.locator('.tgmobile__menu-outer .dropdown-btn').click();await page.locator('.tgmobile__menu-outer a[href="/activities-2/"]').click();await page.waitForURL('**/activities-2/');
  await page.goto(origin,{waitUntil:'networkidle'});await page.locator('.trp-language-item__current').click();await page.locator('.trp-switcher-dropdown-list a').click();await page.waitForURL('**/fr/');
  await page.setViewportSize({width:1440,height:1000});await page.goto(origin,{waitUntil:'networkidle'});
  console.log('Mobile navigation and language switching passed.');
  await page.locator('.menu-tigger').click();assert(await page.locator('.offCanvas__info').evaluate(e=>e.classList.contains('active')));await page.locator('.menu-close button').click();assert(!(await page.locator('.offCanvas__info').evaluate(e=>e.classList.contains('active'))));
  await page.locator('.tg-hero-slider-active').evaluate(e=>e.swiper.autoplay.stop());const initial=await page.locator('.tg-hero-slider-active').evaluate(e=>e.swiper.realIndex);await page.locator('.swiper-slide-active .tg-hero-next').click();await page.waitForTimeout(2200);assert.notEqual(await page.locator('.tg-hero-slider-active').evaluate(e=>e.swiper.realIndex),initial);
  const newsletter=page.locator('.wpcf7-form');await newsletter.locator('[name="your-email"]').fill('preview-test@example.test');await newsletter.locator('[type="submit"]').click();await newsletter.locator('.local-form-status').filter({hasText:'not been sent'}).waitFor();
  await page.goto(origin+'/contact/',{waitUntil:'networkidle'});const contact=page.locator('.wpcf7-form').first();
  console.log('Panel, carousel and newsletter passed.');
  for(const [name,value]of Object.entries({'full-name':'Preview Test','phone-number':'+355691234567','your-email':'preview-test@example.test','travelers-number':'2',budget:'600','departure-date':'2027-06-15','return-date':'2027-06-20',comment:'Synthetic local preview verification.'}))await contact.locator(`[name="${name}"]`).fill(value);
  await contact.locator('[type="submit"]').click();await contact.locator('.local-form-status').filter({hasText:'not been sent'}).waitFor();
  await page.goto(origin+'/trip/grama-bay/',{waitUntil:'networkidle'});
  console.log('Contact persistence passed.');
  await page.getByRole('tab',{name:'Itinerary',exact:true}).click();assert(await page.locator('#nb-2-configurations').isVisible());assert(!(await page.locator('#nb-1-configurations').isVisible()));
  await page.locator('.wpte-trip-feat-img img').click();await page.locator('.mfp-img').waitFor();await page.keyboard.press('Escape');
  const heart=page.locator('.wishlist-toggle').first();await heart.click();assert.equal(await heart.getAttribute('aria-pressed'),'true');await page.reload({waitUntil:'networkidle'});assert.equal(await page.locator('.wishlist-toggle').first().getAttribute('aria-pressed'),'true');await page.locator('.wishlist-toggle').first().click();
  await page.locator('.wte-book-now').click();assert(await page.locator('.local-availability').isVisible());const enquiry=page.locator('.wte_enquiry_contact_form');
  for(const[name,value]of Object.entries({enquiry_name:'Preview Test',enquiry_email:'preview-test@example.test',enquiry_contact:'+355691234567',enquiry_adult:'2',enquiry_message:'Synthetic local enquiry verification.'}))await enquiry.locator(`[name="${name}"]`).fill(value);
  await enquiry.locator('[name="enquiry_country"]').selectOption('AL');await enquiry.locator('[type="submit"]').click();await enquiry.locator('.local-form-status').filter({hasText:'not been sent'}).waitFor();
  const entries=(await readFile(dataFile,'utf8')).trim().split('\n').map(s=>JSON.parse(s));assert.equal(entries.filter(e=>e.email==='preview-test@example.test').length,3);
  assert.equal((await page.request.post(origin+'/api/contact',{data:{kind:'newsletter',email:'invalid'}})).status(),400);
  assert.equal((await page.request.post(origin+'/api/contact',{data:{kind:'contact',name:'X',email:'test@example.test',message:'x'}})).status(),400);
  for(const pathname of ['/.data/requests.jsonl','/reference/home.html','/server.mjs','/%2e%2e/package.json'])assert.equal((await page.request.get(origin+pathname)).status(),404);
  await page.goto(origin+'/search?s=grama',{waitUntil:'networkidle'});assert(await page.locator('article a[href="/trip/grama-bay/"]').count());
  await page.goto(origin+'/destination/',{waitUntil:'networkidle'});await page.locator('.wpte__input').click();await page.locator('[data-value="DESC"]').click();const names=await page.locator('.wpte-trip-category-title').allTextContents();assert(names[0].includes('Vlore'));
  const inventory=JSON.parse(await readFile(new URL('pages.json',import.meta.url),'utf8'));const broken=[];
  for(let i=0,keys=Object.keys(inventory);i<keys.length;i+=12){await Promise.all(keys.slice(i,i+12).map(async p=>{const r=await page.request.get(origin+p);if(r.status()!==200)broken.push({p,status:r.status()});}));}
  assert.deepEqual(broken,[]);assert.deepEqual(report.errors,[]);assert.deepEqual(report.failed,[]);assert.deepEqual(report.external,[]);
  report.checkedPages=Object.keys(inventory).length;report.interactions='Passed: desktop panel, mobile navigation, French switch, hero carousel, newsletter/contact/enquiry persistence, invalid input, private files, search, tour tabs, photo viewer, wishlist, availability enquiry and destination sorting.';
  await writeFile(new URL('verification.json',import.meta.url),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
}finally{if(savedData)await writeFile(dataFile,savedData);else await unlink(dataFile).catch(()=>{});await browser.close();}
