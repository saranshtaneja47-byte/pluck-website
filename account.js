/* Everything the pages know about accounts goes through here. What the backend must provide is written in FRONTEND.md.
   Until those addresses exist, the pages run as a PREVIEW, on this computer only: no account is made, the password is never stored or sent on. */
const Account=(()=>{
  /* the site was called Pluck until 31 December 2026: keep what this browser remembers under the new name */
  try{for(const k of Object.keys(localStorage))if(k.startsWith('pluck-')){const n='glitchsfx-'+k.slice(6);if(localStorage.getItem(n)===null)localStorage.setItem(n,localStorage.getItem(k));localStorage.removeItem(k)}}catch{}
  const LOCAL=['127.0.0.1','localhost'].includes(location.hostname),NOW='glitchsfx-preview',ALL='glitchsfx-preview-trials';
  /* Public values that switch on the real pages while there is no backend yet. None is a secret. Never put a secret key here.
     GOOGLE_ID: the "Client ID" of the website at console.cloud.google.com.   PAY_LINK: a Payment Link made at the payment company.
     FACEBOOK_ID: the "App ID" at developers.facebook.com.   FACEBOOK_OPEN: make it true only after Facebook has approved GlitchSFX; until then the button is hidden online, because strangers would get an error page. */
  const GOOGLE_ID='1095456206445-5s0rfeuaaboa6djbroo1tjm5imv56hua.apps.googleusercontent.com',PAY_LINK='',FACEBOOK_ID='1888429685802448',FACEBOOK_OPEN=false;
  /* The sign-up database (Supabase). Both values are public by design: the key only lets a visitor sign up, log in and delete their own account.
     The secret (service) key must never be written here. Filled in = accounts are real; empty = pretend. The owner sees everyone who signed up at supabase.com, project pluck, Authentication, Users. */
  const DB={url:'https://czseniuknyzhkrqdfkdt.supabase.co',key:'sb_publishable_xQyfkmukNasv0BKxBpVJ4g_fPJn_o2L'},WHO='glitchsfx-login',WAIT='glitchsfx-confirm';
  /* The "are you human" check (Cloudflare Turnstile). HUMAN is its public "site key"; empty = no check. Its secret key belongs only in Supabase: Authentication, Attack Protection.
     Order matters: publish the site key here FIRST, then switch the check on in Supabase. The other way round, nobody can sign up or log in with an email. Google sign-up doesn't use it. */
  const HUMAN='0x4AAAAAAHIPpM65hGBlAjpB';
  let loading=null;
  const checker=()=>loading??=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.onload=()=>ok(window.turnstile);s.onerror=()=>{loading=null;s.remove();no(Error('We couldn\u2019t load the check that you\u2019re human. Turn off any ad blocker for this page, or use Google.'))};document.head.append(s)});
  const wide=box=>box.clientWidth<300?'compact':'flexible';
  let seen=null;                                                     // the box that is always in view on the sign-up page: {t,id,token,ask,wait}
  async function showHuman(box){                                     // the user wants people to SEE the check, so it is never hidden
    if(!HUMAN||seen)return; const t=await checker(); if(seen)return; const me=seen={t,token:'',ask:false,bad:false,wait:null},end=(k,v)=>{const w=me.wait;me.wait=null;w&&w[k](v)};
    const bad=()=>{me.bad=true;me.token='';end('no',Error('We couldn\u2019t check that you\u2019re human. Please try again, or use Google.'));return true};
    me.id=t.render(box,{sitekey:HUMAN,appearance:'always',size:wide(box),theme:'light',callback:k=>{me.token=k;me.ask=me.bad=false;end('ok',k)},'before-interactive-callback':()=>{me.ask=true;end('no',Error('Please tick \u201cVerify you are human\u201d first.'))},'expired-callback':()=>{me.token=''},'error-callback':bad,'timeout-callback':bad,'unsupported-callback':bad})}
  async function human(){                                             // what to send along with an email form. Each check can be used once, so the box starts again afterwards
    if(!HUMAN)return{}; const pack=k=>({gotrue_meta_security:{captcha_token:k}});
    if(seen){const s=seen; if(s.bad){s.bad=false;s.t.reset(s.id)} if(!s.token&&s.ask)throw Error('Please tick \u201cVerify you are human\u201d first.');
      const k=s.token||await new Promise((ok,no)=>{s.wait={ok,no}}); s.token=''; setTimeout(()=>s.t.reset(s.id),1500); return pack(k)}
    const t=await checker(),box=document.createElement('div'),f=document.activeElement?.closest('form')||[...document.forms].filter(f=>f.offsetParent&&f.querySelector('[type=email],[type=password]')).pop(); let id;
    box.style.margin='12px 0'; const b=f&&[...f.querySelectorAll('button:not([type=button])')].pop(); b?b.before(box):(f||document.body).append(box);
    try{return pack(await new Promise((ok,no)=>{const bad=()=>{no(Error('We couldn\u2019t check that you\u2019re human. Please try again, or use Google.'));return true};
      id=t.render(box,{sitekey:HUMAN,appearance:'always',size:wide(box),theme:'light',retry:'never',callback:ok,'error-callback':bad,'timeout-callback':bad,'unsupported-callback':bad})}))}
    finally{if(id!==undefined)t.remove(id);box.remove()}}
  const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
  let mode='';                                                       // live = backend is there, preview = this computer only, closed = online without a backend
  async function call(p,body){
    let r; try{r=await fetch(p,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined)}catch{throw Error('We can\u2019t reach GlitchSFX right now. Check your internet and try again.')}
    let d={}; try{d=await r.json()}catch{} if(!r.ok){const e=Error(d.error||'Something went wrong. Please try again.');e.code=r.status;throw e} return d}
  const SAY={captcha_failed:'We couldn\u2019t check that you\u2019re human. Please try again.',invalid_credentials:'That email and password don\u2019t match.',user_already_exists:'There\u2019s already an account with that email. Log in instead.',email_exists:'There\u2019s already an account with that email. Log in instead.',weak_password:'That password is too easy to guess. Please choose another.',email_not_confirmed:'Please open the link we emailed you first, then log in.',email_address_invalid:'We can\u2019t use that email address. Please check it.',same_password:'That\u2019s the password you already have.',email_address_not_authorized:'Signing up with an email isn\u2019t ready yet. Please use Google for now.',over_email_send_rate_limit:'We\u2019ve sent too many emails just now. Please try again in an hour.',over_request_rate_limit:'Too many tries. Please wait a few minutes.'};
  async function db(p,body,o={}){
    let r; try{r=await fetch(DB.url+p,{method:o.method||'POST',headers:{'Content-Type':'application/json',apikey:DB.key,...(o.as?{Authorization:'Bearer '+o.as}:{})},body:body&&JSON.stringify(body)})}catch{throw Error('We can\u2019t reach GlitchSFX right now. Check your internet and try again.')}
    let d={}; try{d=await r.json()}catch{} if(!r.ok){const e=Error(SAY[d.error_code||d.code]||'Something went wrong. Please try again.');e.code=r.status;throw e} return d}
  const keep=d=>{write(WHO,{at:d.access_token,rt:d.refresh_token,end:Date.now()+((d.expires_in||3600)-60)*1000,email:d.user.email,pw:(d.user.app_metadata?.providers||[]).includes('email')});return d};
  async function signedIn(){                                         // the visitor's login, renewed when it is an hour old; null = not logged in
    const n=read(WHO,null); if(!n)return null; if(Date.now()<n.end)return n;
    try{keep(await db('/auth/v1/token?grant_type=refresh_token',{refresh_token:n.rt}));return read(WHO,null)}catch(e){if(!e.code||e.code>=500||e.code===429)throw e; localStorage.removeItem(WHO);return null}}
  const early=n=>n&&{email:n.email,password:n.pw,plan:'free',find_left:3,add_left:1};
  const must=async()=>{const n=await signedIn(); if(!n)throw Error('Please log in again.'); return n};
  const preview=()=>{const n=read(NOW,null); return n&&{...n,plan:'free',find_left:3,add_left:1,...read(ALL,{})[n.email]}};
  async function get(){if(DB.url){mode='early';return early(await signedIn())} try{const a=await call('/api/account');mode='live';return a}catch(e){if(e.code===401){mode='live';return null} if(e.code!==404)throw e; mode=LOCAL?'preview':'closed';return mode==='preview'?preview():null}}
  const ready=async()=>{if(!mode)await get(); if(mode==='closed')throw Error('Sign-up isn\u2019t available right now.')};
  async function enter(path,email,password){await ready(); if(mode==='live')return call(path,{email,password});
    if(mode==='early'){const up=path==='/api/signup',d=await db(up?'/auth/v1/signup?redirect_to='+encodeURIComponent(back()):'/auth/v1/token?grant_type=password',{email,password,...await human()}); if(!d.access_token){write(WAIT,email.toLowerCase());return null} keep(d); return get()} write(NOW,{email}); return preview()}
  /* Google's own "Choose an account" page, without a backend: Google sends the visitor back here with who they are, after the # (never sent to any server).
     It only fills in the email of the preview. A real account must be checked by the backend: /auth/google in FRONTEND.md. */
  const back=()=>location.origin+location.pathname.replace(/[^/]*$/,'')+(LOCAL&&/\.html$/.test(location.pathname)?'signup.html':'signup');
  /* The addresses on Google's list (Google Cloud, project GlitchSFX, Clients, Web client 1). Anywhere else Google shows "Error 400: redirect_uri_mismatch", so we say it plainly instead. A new address must be added there first, then here. */
  const GOOGLE_AT=['https://glitchsfx.netlify.app/signup','https://deploy-preview-1--glitchsfx.netlify.app/signup','http://localhost:8770/signup','http://localhost:8772/signup.html'];
  const rnd=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
  const mixed=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,'0')).join('');
  async function google(){if(!GOOGLE_AT.includes(back()))throw Error('Google sign-up doesn\u2019t work at this address. Please use your email.'); const g={state:rnd(),nonce:rnd()}; sessionStorage.setItem('glitchsfx-google',JSON.stringify(g));
    location.href='https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:GOOGLE_ID,redirect_uri:back(),response_type:'id_token',scope:'openid email',prompt:'select_account',state:g.state,nonce:await mixed(g.nonce)})}
  /* The same with Facebook. It sends back a short-lived key, which is used once to ask Facebook for the email and is then forgotten. */
  function facebook(){const state='fb-'+rnd(); sessionStorage.setItem('glitchsfx-facebook',state);
    location.href='https://www.facebook.com/v27.0/dialog/oauth?'+new URLSearchParams({client_id:FACEBOOK_ID,redirect_uri:back(),response_type:'token',scope:'email',auth_type:'rerequest',state})}
  async function fromFacebook(){                                     // true = Facebook just sent this visitor back
    const h=new URLSearchParams(location.hash.slice(1)),q=new URLSearchParams(location.search),v=k=>h.get(k)||q.get(k)||''; if(!v('state').startsWith('fb-')||!(v('access_token')||v('error')||v('error_code')))return false;
    history.replaceState(null,'',location.pathname); const state=sessionStorage.getItem('glitchsfx-facebook'),no=Error('Facebook couldn\u2019t sign you in. Please use Google or your email.'); sessionStorage.removeItem('glitchsfx-facebook');
    if(v('error')==='access_denied')throw Error('You closed the Facebook page. Try again, or use your email.'); if(!v('access_token')||v('state')!==state)throw no;
    let d={}; try{d=await(await fetch('https://graph.facebook.com/v27.0/me?'+new URLSearchParams({fields:'email',access_token:v('access_token')}),{referrerPolicy:'no-referrer'})).json()}catch{throw no} if(d.error||!d.id)throw no;
    if(!d.email)throw Error('Facebook didn\u2019t share an email address. Please use Google or type your email.');
    write(NOW,{email:d.email}); return true}
  /* Somebody opened the link in our email: Supabase sends them back here with their login after the #. True = logged in, 'confirmed' = their email is confirmed but they must log in.
     Only the browser that signed up with that email is logged in by the link, so nobody can be put into another person's account by a link they were sent. A password reset link is handled by signup.html. */
  async function fromEmail(){
    const h=new URLSearchParams(location.hash.slice(1)); if(h.has('state')||h.get('type')==='recovery')return false;
    if(h.has('error_code')||h.has('error')){history.replaceState(null,'',location.pathname);throw Error(h.get('error_code')==='otp_expired'?'That link has expired or was already used. Try logging in. If that doesn\u2019t work, ask for a new link.':'That link didn\u2019t work. Please try again.')}
    if(!h.get('access_token')||!h.get('refresh_token'))return false;
    history.replaceState(null,'',location.pathname); const user=await db('/auth/v1/user',null,{method:'GET',as:h.get('access_token')}),mine=read(WAIT,null)===(user.email||'').toLowerCase(); localStorage.removeItem(WAIT);
    if(!mine)return 'confirmed'; keep({access_token:h.get('access_token'),refresh_token:h.get('refresh_token'),expires_in:+h.get('expires_in')||3600,user}); return true}
  async function returned(){                                               // true = Google just sent this visitor back
    const h=new URLSearchParams(location.hash.slice(1)); if(!h.has('state')||!(h.has('id_token')||h.has('error')))return false;
    history.replaceState(null,'',location.pathname); let g=null; try{g=JSON.parse(sessionStorage.getItem('glitchsfx-google'))}catch{} sessionStorage.removeItem('glitchsfx-google');
    if(h.has('error'))throw Error(h.get('error')==='access_denied'?'You closed the Google page. Try again, or use your email.':'Google couldn\u2019t sign you in. Please use your email.');
    let t={}; try{t=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(h.get('id_token').split('.')[1].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))))}catch{}
    if(!g||h.get('state')!==g.state||t.nonce!==await mixed(g.nonce)||t.aud!==GOOGLE_ID||!/^(https:\/\/)?accounts\.google\.com$/.test(t.iss)||t.exp*1000<Date.now()||!t.email)throw Error('Google couldn\u2019t sign you in. Please try again.');
    if(mode==='early')keep(await db('/auth/v1/token?grant_type=id_token',{provider:'google',id_token:h.get('id_token'),nonce:g.nonce})); else write(NOW,{email:t.email}); return true}
  return{
    async returned(){await get(); const mail=mode==='early'&&await fromEmail(); return mail||mode==='preview'&&await fromFacebook()||(mode==='preview'||mode==='early')&&!!GOOGLE_ID&&returned()},
    async token(){return mode==='early'?(await must()).at:''},      // proves to the sound tool who is asking
    get, showHuman, get mode(){return mode}, facebook:!!DB.url||!!FACEBOOK_ID&&(LOCAL||FACEBOOK_OPEN),   // false hides the Facebook button. With the database, it shows and says it isn't open yet
    signup:(e,p)=>enter('/api/signup',e,p), login:(e,p)=>enter('/api/login',e,p),
    async forgot(email){await ready(); if(mode==='live')await call('/api/forgot',{email}); if(mode==='early')await db('/auth/v1/recover?redirect_to='+encodeURIComponent(back()),{email,...await human()}); return mode},
    async reset(token,password){await ready(); if(mode==='live')await call('/api/reset',{token,password}); if(mode==='early')await db('/auth/v1/user',{password},{method:'PUT',as:token}); return mode},
    async password(current,password){await ready(); if(mode==='live')await call('/api/password',{current,password}); if(mode==='early'){const n=await must(); keep(await db('/auth/v1/token?grant_type=password',{email:n.email,password:current,...await human()})); await db('/auth/v1/user',{password},{method:'PUT',as:read(WHO,{}).at}); await db('/auth/v1/logout?scope=others',null,{as:read(WHO,{}).at}).catch(()=>{})} return mode},
    async remove(password){await ready(); if(mode==='live')await call('/api/delete',{password}); else if(mode==='early'){const n=await must(); if(n.pw)keep(await db('/auth/v1/token?grant_type=password',{email:n.email,password,...await human()})); await db('/rest/v1/rpc/delete_me',{},{as:read(WHO,{}).at}); localStorage.removeItem(WHO)} else{const n=read(NOW,null),t=read(ALL,{}); if(n){delete t[n.email]; write(ALL,t)}} localStorage.removeItem(NOW)},
    async pay(method){await ready(); if(mode==='early')return ''; if(mode!=='live')return PAY_LINK; return (await call('/api/checkout',{plan:'monthly',method})).url},
    async billing(){return (await call('/api/billing',{ok:true})).url},
    async social(who){await ready(); if(mode==='live'){location.href='/auth/'+who;return false} if(who==='google'&&GOOGLE_ID){await google();return false} if(who==='facebook'&&!DB.url&&FACEBOOK_ID&&(LOCAL||FACEBOOK_OPEN)){facebook();return false} throw Error('Signing up with '+who[0].toUpperCase()+who.slice(1)+' isn\u2019t open yet. Please use Google or an email.')},
    async logout(){if(mode==='live')await call('/api/logout',{ok:true}); const n=read(WHO,null); if(n)await db('/auth/v1/logout?scope=local',null,{as:n.at}).catch(()=>{}); localStorage.removeItem(WHO); localStorage.removeItem(NOW)},
    usedPreview(){if(mode!=='preview')return; const n=read(NOW,null),t=read(ALL,{}); if(!n)return; const a=preview(); t[n.email]={find_left:Math.max(0,a.find_left-1),add_left:a.add_left}; write(ALL,t)}
  };
})();
