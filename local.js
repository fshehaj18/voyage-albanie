const $=window.jQuery;
document.querySelectorAll('.e-con.e-parent').forEach(e=>e.classList.add('e-lazyloaded'));
document.querySelectorAll('.elementor-invisible').forEach(e=>e.classList.remove('elementor-invisible'));
document.querySelectorAll('.tg-testimonial-slider').forEach(e=>{if(!e.swiper&&window.Swiper)new window.Swiper(e,{slidesPerView:1,spaceBetween:25,loop:true,autoplay:{delay:4000,disableOnInteraction:false},breakpoints:{768:{slidesPerView:2},1200:{slidesPerView:3}}});});
document.querySelectorAll('.tourex-swiper').forEach(e=>{
  if(e.swiper||!window.Swiper)return;
  let options={};try{options=JSON.parse(e.dataset.swiperOptions||'{}');}catch{}
  new window.Swiper(e,{...options,navigation:{nextEl:e.parentElement.querySelector('.tourex-swiper-button-next'),prevEl:e.parentElement.querySelector('.tourex-swiper-button-prev')},pagination:{el:e.parentElement.querySelector('.tourex-swiper-pagination'),clickable:true}});
});
// Theme widgets normally register these through Elementor.
if($){
  $(document).off('click','.wishlist-toggle');
  if(!document.querySelector('.tgmobile__menu-outer .navigation')){
    const menu=document.querySelector('.tgmenu__main-menu');
    const target=document.querySelector('.tgmobile__menu-outer');
    if(menu&&target){
      target.innerHTML=menu.innerHTML;
      target.querySelectorAll('.current-menu-item').forEach(li=>li.classList.add('active'));
      target.querySelectorAll('.menu-item-has-children').forEach(li=>{
        const toggle=document.createElement('div');toggle.className='dropdown-btn';toggle.tabIndex=0;toggle.setAttribute('role','button');toggle.setAttribute('aria-label','Expand services');toggle.setAttribute('aria-expanded','false');toggle.innerHTML='<span class="plus-line"></span>';
        const submenu=$(li).children('ul');
        const change=()=>{
          const opened=submenu.is(':visible');
          $(li).siblings('li').children('ul').stop(true,true).slideUp(300);
          $(li).siblings('li').children('.dropdown-btn').removeClass('open').attr('aria-expanded','false');
          toggle.classList.toggle('open',!opened);toggle.setAttribute('aria-expanded',String(!opened));toggle.setAttribute('aria-label',opened?'Expand services':'Collapse services');
          submenu.stop(true,true)[opened?'slideUp':'slideDown'](300);
        };
        toggle.addEventListener('click',change);toggle.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();change();}});li.append(toggle);
      });
    }
  }
  $('.mobile-nav-toggler').off('click').on('click',()=>document.body.classList.add('mobile-menu-visible'));
  $('.tgmobile__menu-backdrop,.tgmobile__menu .close-btn').off('click').on('click',()=>document.body.classList.remove('mobile-menu-visible'));
  $('.menu-tigger').on('click',()=>$('.offCanvas__info').addClass('active').add($('.offCanvas__overly')).addClass('active'));
  $('.offCanvas__close-btn,.menu-close button,.offCanvas__overly').on('click',()=>$('.offCanvas__info,.offCanvas__overly').removeClass('active'));
  if($.fn.magnificPopup)$('[data-elementor-open-lightbox="yes"]').magnificPopup({type:'image',gallery:{enabled:true}});
}
document.querySelectorAll('.mobile-nav-toggler,.close-btn,.menu-tigger,.scroll__top,.tg-hero-prev,.tg-hero-next').forEach(e=>{e.tabIndex=0;e.setAttribute('role','button');e.setAttribute('aria-label',e.classList.contains('mobile-nav-toggler')?'Open menu':e.classList.contains('tg-hero-next')?'Next slide':e.classList.contains('tg-hero-prev')?'Previous slide':e.classList.contains('scroll__top')?'Back to top':'Toggle panel');if(e.tagName!=='BUTTON')e.addEventListener('keydown',ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();e.click();}});});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.body.classList.remove('mobile-menu-visible');document.querySelectorAll('.offCanvas__info,.offCanvas__overly').forEach(e=>e.classList.remove('active'));}});
document.querySelectorAll('input,textarea,select').forEach(e=>{if(!e.getAttribute('aria-label'))e.setAttribute('aria-label',e.placeholder||e.name||'Input');});
document.querySelectorAll('button').forEach(e=>{if(!e.textContent.trim()&&!e.getAttribute('aria-label'))e.setAttribute('aria-label',e.closest('form')?'Submit':'Toggle panel');});
document.querySelectorAll('form').forEach(form=>{
  if(form.querySelector('[name="s"]')){form.action='/search';return;}
  if(form.classList.contains('wpte-trip__search-fields')){form.action='/search';return;}
  if(form.classList.contains('wte-ordering')){form.addEventListener('submit',e=>e.preventDefault());return;}
  const enquiry=form.classList.contains('wte_enquiry_contact_form');
  if(!form.classList.contains('wpcf7-form')&&!enquiry){
    form.addEventListener('submit',e=>{e.preventDefault();let status=form.querySelector('.local-form-status');if(!status){status=document.createElement('p');status.className='local-form-status';status.setAttribute('role','status');form.append(status);}status.textContent='Account access is unavailable in this local preview. Please use the contact form for travel enquiries.';});return;
  }
  form.action='/api/contact';form.removeAttribute('novalidate');
  const get=(...names)=>names.map(n=>form.elements.namedItem(n)).find(Boolean);
  const name=get('full-name','your-name','enquiry_name');
  const email=get('your-email','enquiry_email');
  const message=get('comment','your-message','enquiry_message');
  const newsletter=!name;
  if(enquiry){const subject=get('enquiry_subject');if(subject&&!subject.value)subject.defaultValue=subject.value=valueForSubject();}
  function valueForSubject(){return (get('package_name')?.value||'Travel')+' enquiry';}
  form.querySelectorAll('[aria-required="true"],[data-parsley-required="1"]').forEach(e=>{if(!e.closest('.akismet-fields-container'))e.required=true;});
  for(const field of ['departure-date','return-date']){const e=get(field);if(e){e.removeAttribute('readonly');e.type='date';}}
  const departure=get('departure-date'),end=get('return-date');
  departure?.addEventListener('change',()=>{if(end)end.min=departure.value;});
  const status=document.createElement('p');status.className='local-form-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');form.append(status);
  const button=form.querySelector('[type="submit"]');
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(!form.reportValidity())return;
    const value=(...names)=>get(...names)?.value||'';
    if(button)button.disabled=true;status.textContent='Saving…';status.dataset.error='false';
    try{
      const response=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:newsletter?'newsletter':enquiry?'enquiry':'contact',page:location.pathname,name:name?.value||'',email:email?.value||'',message:message?.value||'',phone:value('phone-number','enquiry_contact'),subject:value('enquiry_subject','your-subject'),country:value('enquiry_country'),adults:value('enquiry_adult'),children:value('enquiry_children'),travelers:value('travelers-number'),budget:value('budget'),departure:value('departure-date'),return:value('return-date'),package:value('package_name')})});
      const data=await response.json();if(!response.ok)throw Error(data.error);
      status.textContent='Saved on this computer. Local preview: this request has not been sent to Voyage Albanie.';form.reset();if(end)end.removeAttribute('min');
    }catch(err){status.dataset.error='true';status.textContent=err.message||'Unable to save. Please try again.';}finally{if(button)button.disabled=false;}
  });
});
document.querySelectorAll('.wpte__select-field').forEach(field=>{
  const input=field.querySelector('.wpte__input'),hidden=field.querySelector('.wpte__input-value');
  input?.addEventListener('click',()=>field.classList.toggle('local-open'));
  field.querySelectorAll('[data-value]').forEach(option=>{option.tabIndex=0;const choose=()=>{if(input){if(input.tagName==='INPUT')input.value=option.dataset.label||option.textContent.trim();else input.textContent=option.dataset.label||option.textContent.trim();}if(hidden)hidden.value=option.dataset.value;field.classList.remove('local-open');if(field.closest('.wte-ordering'))sortCards(option.dataset.value);};option.addEventListener('click',choose);option.addEventListener('keydown',e=>{if(e.key==='Enter')choose();});});
});
document.addEventListener('click',e=>document.querySelectorAll('.wpte__select-field.local-open').forEach(f=>{if(!f.contains(e.target))f.classList.remove('local-open');}));
document.querySelectorAll('.wishlist-toggle').forEach(e=>{
  const key='voyage-wishlist-'+e.dataset.product;
  const update=()=>{let saved=false;try{saved=localStorage.getItem(key)==='1';}catch{}e.classList.toggle('local-saved',saved);e.setAttribute('aria-pressed',String(saved));e.title=saved?'Remove from wishlist':'Add to wishlist';};update();
  e.addEventListener('click',ev=>{ev.preventDefault();let saved=false;try{saved=localStorage.getItem(key)!=='1';localStorage.setItem(key,saved?'1':'0');}catch{}document.querySelectorAll(`.wishlist-toggle[data-product="${e.dataset.product}"]`).forEach(x=>{x.classList.toggle('local-saved',saved);x.setAttribute('aria-pressed',String(saved));x.title=saved?'Remove from wishlist':'Add to wishlist';});});
});
function sortCards(order){
  const holder=document.querySelector('.category-main-wrap,.destination-holder,.activities-holder,.trip-types-holder');if(!holder)return;
  const cards=[...holder.children];cards.forEach((c,i)=>{if(!c.dataset.localOrder)c.dataset.localOrder=String(i+1);});
  const number=(c,selector)=>Number((c.querySelector(selector)?.textContent||'').replace(/[^\d.]/g,''))||0;
  cards.sort((a,b)=>{let n=0;if(order.startsWith('price'))n=number(a,'.actual-price,.wpte-trip-price')-number(b,'.actual-price,.wpte-trip-price');else if(order.startsWith('days'))n=number(a,'.wpte-trip-duration-value')-number(b,'.wpte-trip-duration-value');else if(['ASC','DESC','name','name-desc'].includes(order))n=(a.querySelector('h2,h3')?.textContent||a.textContent).trim().localeCompare((b.querySelector('h2,h3')?.textContent||b.textContent).trim());else n=Number(a.dataset.localOrder)-Number(b.dataset.localOrder);return order.endsWith('desc')||order==='DESC'?-n:n;});cards.forEach(c=>holder.append(c));
}
if(document.querySelector('#wte_search')){
  const cards=[...document.querySelectorAll('.category-main-wrap > .category-trips-single')];
  const status=document.createElement('p');status.className='local-filter-status';status.setAttribute('role','status');document.querySelector('.category-main-wrap')?.before(status);
  let taxonomies={};const ready=fetch('/api/trip-taxonomies').then(r=>r.json()).then(data=>taxonomies=data).catch(()=>{});
  const filter=async()=>{await ready;const term=document.querySelector('#wte_search').value.toLocaleLowerCase().trim();const groups={};document.querySelectorAll('.wte-filter-item:checked').forEach(e=>(groups[e.name]||= []).push(e.value));let count=0;cards.forEach(card=>{const href=card.querySelector('a[href*="/trip/"]')?.getAttribute('href')?.replace(/^\/fr\//,'/');const matches=card.textContent.toLocaleLowerCase().includes(term)&&Object.entries(groups).every(([name,values])=>values.some(v=>taxonomies[name+':'+v]?.includes(href)));card.style.display=matches?'':'none';if(matches)count++;});status.textContent=term||Object.keys(groups).length?`${count} matching trips on this page. Use the page links to browse more trips.`:'';const clear=document.querySelector('#reset-trip-search-criteria');if(clear)clear.style.display=term||Object.keys(groups).length?'':'none';};
  document.querySelector('#wte_search').addEventListener('input',filter);document.querySelectorAll('.wte-filter-item').forEach(e=>e.addEventListener('change',filter));document.querySelector('#reset-trip-search-criteria')?.addEventListener('click',()=>{document.querySelector('#wte_search').value='';document.querySelectorAll('.wte-filter-item').forEach(e=>e.checked=false);filter();});
}
document.querySelectorAll('.wte-terms-show-btns button').forEach(button=>button.addEventListener('click',()=>{const field=button.closest('.filter-section-content');const more=button.classList.contains('show-more-btn');field.querySelectorAll('li').forEach((li,i)=>li.style.display=more||i<4?'':'none');field.querySelector('.show-more-btn').style.display=more?'none':'';field.querySelector('.show-less-btn').style.display=more?'':'none';}));
document.querySelectorAll('.nb-tab-trigger').forEach(tab=>tab.addEventListener('click',e=>{e.preventDefault();const container=tab.closest('.wpte-tabs-container');container?.querySelectorAll('.nb-tab-trigger').forEach(t=>{t.classList.toggle('nav-tab-active',t===tab);t.setAttribute('aria-selected',String(t===tab));});const target=tab.getAttribute('aria-controls');if(target)container?.querySelectorAll('.nb-configurations').forEach(c=>{c.hidden=c.id!==target;c.style.display=c.id===target?'block':'none';});}));
document.querySelectorAll('.wte-itinerary-head-wrap').forEach(head=>{head.tabIndex=0;head.setAttribute('role','button');const toggle=()=>{const row=head.closest('.itinerary-row'),content=row.querySelector('.itinerary-content');const opened=row.classList.toggle('active');content.style.display=opened?'block':'none';head.setAttribute('aria-expanded',String(opened));};head.addEventListener('click',toggle);head.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();}});});
document.querySelector('#itinerary-toggle-button')?.addEventListener('change',e=>document.querySelectorAll('.itinerary-row').forEach(row=>{row.classList.toggle('active',e.target.checked);row.querySelector('.itinerary-content').style.display=e.target.checked?'block':'none';}));
document.querySelectorAll('.wte-book-now').forEach(button=>{button.disabled=false;button.classList.remove('btn-loading');button.addEventListener('click',()=>{const form=document.querySelector('.wte_enquiry_contact_form');if(form){form.scrollIntoView({behavior:'smooth',block:'start'});let note=form.querySelector('.local-availability');if(!note){note=document.createElement('p');note.className='local-availability';note.textContent='Use this form to save an availability enquiry locally. Live availability and payment are unavailable in this preview.';form.prepend(note);}form.querySelector('input[type="text"]')?.focus({preventScroll:true});}});});
document.querySelectorAll('.trp-language-item__current').forEach(button=>{
  const list=button.parentElement.querySelector('.trp-switcher-dropdown-list');if(!list)return;
  const toggle=()=>{const open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));button.closest('.trp-ls-dropdown')?.classList.toggle('is-open',open);list.hidden=!open;list.inert=!open;list.style.display=open?'block':'none';};button.addEventListener('click',toggle);button.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();}});
});
if($?.magnificPopup)document.querySelectorAll('.wpte-trip-feat-img img').forEach(img=>{img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label','View tour photo');const show=()=>$.magnificPopup.open({items:{src:img.currentSrc||img.src},type:'image'});img.addEventListener('click',show);img.addEventListener('keydown',e=>{if(e.key==='Enter')show();});});
const support=document.createElement('aside');support.className='local-support';support.innerHTML='<nav id="local-support-links" hidden><a href="https://wa.me/355696003525" target="_blank" rel="noopener">WhatsApp</a><a href="mailto:voyagealbanie.al@gmail.com">Email</a><a href="https://www.instagram.com/voyagealbanie.al/" target="_blank" rel="noopener">Instagram</a></nav><button aria-label="24/7 Support" aria-controls="local-support-links" aria-expanded="false">☏</button>';document.body.append(support);support.querySelector('button').addEventListener('click',()=>{const nav=support.querySelector('nav');nav.hidden=!nav.hidden;support.querySelector('button').setAttribute('aria-expanded',String(!nav.hidden));});
