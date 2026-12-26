/* Shared contact and analytics behavior. No customer form content belongs in analytics. */
(() => {
  'use strict';
  const legacyKey = 'inselman-analytics-consent-v2';
  const consentKey = 'inselman-analytics-consent-v3';
  const ownerKey = 'inselman-internal-traffic';
  const gaId = 'G-G25PMCDVXQ';
  const clarityId = 'xjyb7pg6fq';
  const read = key => { try { return localStorage.getItem(key); } catch (_) { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch (_) {} };
  const pageUrl = new URL(location.href);
  if (pageUrl.searchParams.get('id_internal') === '1') write(ownerKey, '1');
  if (pageUrl.searchParams.get('id_internal') === '0') write(ownerKey, '0');
  const internal = pageUrl.searchParams.get('id_internal') === '1' || (pageUrl.searchParams.get('id_internal') !== '0' && read(ownerKey) === '1');
  const production = ['inselmandigital.com', 'www.inselmandigital.com'].includes(location.hostname);
  let choice=read(consentKey);
  if(choice!=='accepted' && choice!=='rejected') choice=read(legacyKey)==='rejected'?'rejected':null;
  const blocked=internal || !production || navigator.webdriver===true || navigator.globalPrivacyControl===true || navigator.doNotTrack==='1' || window.doNotTrack==='1';
  const excluded=()=>blocked || choice==='rejected';
  const consent=status=>({analytics_storage:status,ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  // Older website forms could fall back to GET. Remove their known fields from
  // the current history entry before initializing any page tracking.
  let scrubbed = false;
  ['name','company','email','phone','project_type','message','timeline','_honey','_replyto','_subject','_template','_captcha'].forEach(key => {
    if (pageUrl.searchParams.has(key)) { pageUrl.searchParams.delete(key); scrubbed = true; }
  });
  if (scrubbed) history.replaceState(history.state, '', pageUrl.pathname + pageUrl.search + pageUrl.hash);
  let loaded = false;
  const queuedEvents = [];
  const allowedEvents = new Set(['generate_lead','quote_submit_error','project_form_started','project_submit_attempt','project_validation','open_project_form','open_demo_contact','click_contact','click_call','click_text','click_email','click_demo','click_resume','click_package_website_1500','click_package_care_299','click_package_managed_599']);
  function track(name, details = {}) {
    if (excluded() || !allowedEvents.has(name)) return;
    const safe = { page_path: location.pathname };
    for (const key of ['contact_method','placement','failure_type','package_id']) {
      if (typeof details[key] === 'string' && /^[a-z0-9_-]{1,40}$/i.test(details[key])) safe[key] = details[key];
    }
    if (!loaded) { if (queuedEvents.length < 30) queuedEvents.push({name,safe}); return; }
    try { window.gtag('event', name, safe); window.clarity('event', name); } catch (_) { /* Contact still works if tracking is unavailable. */ }
  }
  function loadAnalytics() {
    if (loaded || excluded()) return;
    loaded = true;
    window['ga-disable-' + gaId] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent','default',consent(choice==='accepted'?'granted':'denied'));
    window.gtag('js', new Date());
    const clean = new URL(location.origin + location.pathname);
    ['utm_source','utm_medium','utm_campaign'].forEach(key => {
      const value = pageUrl.searchParams.get(key);
      if (value && /^[a-z0-9_. -]{1,100}$/i.test(value)) clean.searchParams.set(key,value);
    });
    window.gtag('config',gaId,{content_group:/^\/(silverback|metal-building-spray-foam)\.html$/.test(location.pathname)?'Silverback':'Inselman Digital',page_location:clean.href,page_referrer:document.referrer.split('?')[0].split('#')[0],allow_google_signals:false,allow_ad_personalization_signals:false});
    window.clarity = window.clarity || function () { (window.clarity.q=window.clarity.q||[]).push(arguments); };
    window.clarity('consentv2',{analytics_Storage:choice==='accepted'?'granted':'denied',ad_Storage:'denied'});
    for (const src of ['https://www.googletagmanager.com/gtag/js?id='+gaId,'https://www.clarity.ms/tag/'+clarityId]) {
      const script=document.createElement('script'); script.async=true; script.src=src; document.head.appendChild(script);
    }
    queuedEvents.splice(0).forEach(({name,safe})=>track(name,safe));
  }
  // Keep the old hidden banner out of the way; this shared preference UI works on every page.
  document.getElementById('idConsent')?.setAttribute('hidden', '');
  const preferences=document.createElement('div');
  preferences.className='id-privacy-controls';
  preferences.style.cssText='padding:12px 16px;text-align:center;font:14px/1.5 system-ui,sans-serif;color:inherit';
  const privacy=document.createElement('a'); privacy.href='/privacy.html'; privacy.textContent='Privacy'; preferences.appendChild(privacy);
  if(internal) { const note=document.createElement('span');note.textContent=' — Owner/testing mode: analytics excluded on this browser.';preferences.appendChild(note); }
  let panel=null;
  let settings=null;
  function renderBanner() {
    if (!panel) return;
    const modal=document.getElementById('contactModal');
    panel.style.display=(!panel.hidden && (!modal || modal.hidden))?'block':'none';
    settings.setAttribute('aria-expanded',String(!panel.hidden));
  }
  function setChoice(next) {
    choice=next;
    write(consentKey,next);
    write(legacyKey,next);
    const persisted=read(consentKey)===next;
    if(next==='accepted') {
      if(!loaded) loadAnalytics();
      else {
        window['ga-disable-'+gaId]=false;
        window.gtag('consent','update',consent('granted'));
        window.clarity('consentv2',{analytics_Storage:'granted',ad_Storage:'denied'});
      }
    } else {
      queuedEvents.length=0;
      if(loaded) {
        window.gtag('consent','update',consent('denied'));
        window.clarity('consentv2',{analytics_Storage:'denied',ad_Storage:'denied'});
        window['ga-disable-'+gaId]=true;
      }
      try {
        const names=document.cookie.split(';').map(v=>v.split('=')[0].trim()).filter(n=>n==='_ga'||n.startsWith('_ga_')||n==='_clck'||n==='_clsk');
        for(const name of names) {
          const expiry=name+'=; Max-Age=0; Path=/; SameSite=Lax';
          document.cookie=expiry;
          document.cookie=expiry+'; Domain=inselmandigital.com';
          document.cookie=expiry+'; Domain='+location.hostname;
        }
      } catch (_) {}
    }
    // Reload after a saved choice so the page view starts in the correct consent state.
    if(persisted) { location.reload(); return; }
    const status=panel?.querySelector('[role="status"]');
    if(status) status.textContent='Your preference applies to this page. Your browser prevented saving it.';
  }
  if(!blocked) {
    panel=document.createElement('section'); panel.id='idAnalyticsChoice';
    panel.setAttribute('aria-label','Optional website analytics');
    const bannerStyle=document.createElement('style');
    bannerStyle.textContent='#idAnalyticsChoice{position:fixed;inset:auto 20px 20px auto;z-index:190;box-sizing:border-box;margin:0;padding:13px 15px;width:min(440px,calc(100% - 32px));max-height:calc(100dvh - 32px);overflow:auto;border:1px solid #796344;border-radius:12px;background:#171a20;color:#eee;box-shadow:0 12px 36px #0008;font:13px/1.45 system-ui,sans-serif}#idAnalyticsChoice[hidden],body:has(#contactModal:not([hidden])) #idAnalyticsChoice{display:none!important}#idAnalyticsChoice p{color:#ddd}#idAnalyticsChoice [role=status]:empty{display:none}#idAnalyticsChoice button:focus-visible,#idAnalyticsChoice a:focus-visible{outline:2px solid #f5bc65;outline-offset:3px}@media(max-width:1099px){#idAnalyticsChoice{left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));width:auto;max-width:480px;margin-inline:auto;max-height:calc(100dvh - 32px)}body:has(.mobile-contact-bar) #idAnalyticsChoice{bottom:calc(84px + env(safe-area-inset-bottom,0px));max-height:calc(100dvh - 100px - env(safe-area-inset-bottom,0px))}}';
    document.head.appendChild(bannerStyle);
    const message=document.createElement('p'); message.style.cssText='margin:0 0 10px';
    message.textContent='Help us improve our site with optional Google Analytics and Microsoft Clarity cookies. Until you choose, we use limited cookieless measurement. Advertising cookies stay off.';
    const actions=document.createElement('div'); actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center';
    const style='padding:9px 13px;min-height:44px;border:1px solid #b6a58b;border-radius:7px;background:#22262e;color:#fff;font:600 14px system-ui,sans-serif;cursor:pointer';
    const allow=document.createElement('button'); allow.type='button'; allow.style.cssText=style; allow.textContent='Allow analytics'; allow.addEventListener('click',()=>setChoice('accepted'));
    const decline=document.createElement('button'); decline.type='button'; decline.style.cssText=style; decline.textContent='Decline analytics'; decline.addEventListener('click',()=>setChoice('rejected'));
    const learn=document.createElement('a'); learn.href='/privacy.html';learn.textContent='Privacy policy';learn.style.color='#f2bd62';
    const status=document.createElement('p'); status.setAttribute('role','status');status.style.cssText='margin:4px 0 0';
    actions.append(allow,decline,learn);panel.append(message,actions,status);
    settings=document.createElement('button');settings.type='button';settings.textContent='Analytics preferences';settings.style.cssText='margin-left:12px;background:none;color:inherit;border:0;text-decoration:underline;cursor:pointer;font:inherit;min-height:44px';
    settings.addEventListener('click',()=>{panel.hidden=!panel.hidden;renderBanner();if(!panel.hidden){allow.focus({preventScroll:true});}});
    preferences.appendChild(settings);
    document.body.appendChild(panel);
    panel.hidden=choice!==null;renderBanner();
  }
  document.body.appendChild(preferences);
  loadAnalytics();
  window.InselmanPrivacy=Object.freeze({reset(){if(panel){panel.hidden=false;renderBanner();}},status(){return excluded()?'excluded':choice==='accepted'?'granted':'cookieless';}});
  window.InselmanAnalytics=Object.freeze({track,get excluded(){return excluded();},internal});

  window.InselmanLead=(name,method)=>track(name,{contact_method:method});
  document.addEventListener('click',event=>{
    const packageButton=event.target.closest('a[data-package],button[data-package]');
    if(packageButton){
      const packageId=packageButton.getAttribute('data-package');
      if(['website_1500','care_299','managed_599'].includes(packageId)){
        track('click_package_'+packageId,{package_id:packageId,placement:'pricing_card'});
      }
    }
    const el=event.target.closest('a[href]'); if(!el)return;
    // Silverback pages already have their own contact event handlers.
    if(/(?:silverback|metal-building-spray-foam)\.html$/.test(location.pathname))return;
    const href=el.getAttribute('href')||'';
    if(href === '#contact')track('click_contact',{contact_method:'section',placement:el.closest('header')?'header':el.closest('footer')?'footer':'page'});
    else if(href.startsWith('tel:'))track('click_call',{contact_method:'phone'});
    else if(href.startsWith('sms:'))track('click_text',{contact_method:'sms'});
    else if(href.startsWith('mailto:'))track('click_email',{contact_method:'email'});
  });
})();
