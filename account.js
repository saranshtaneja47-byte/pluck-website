/* Everything the pages know about accounts goes through here. What the backend must provide is written in FRONTEND.md.
   Until those addresses exist, the pages run as a PREVIEW, in the visitor's own browser: no account is made, the password is never stored or sent on. */
const Account=(()=>{
  const LOCAL=['127.0.0.1','localhost'].includes(location.hostname),NOW='glitchsfx-preview',ALL='glitchsfx-preview-trials';
  /* Public values that switch on the real pages while there is no backend yet. None is a secret. Never put a secret key here.
     GOOGLE_ID: the "Client ID" of the website at console.cloud.google.com.   PAY_LINK: a Payment Link made at the payment company.
     FACEBOOK_ID: the "App ID" at developers.facebook.com.   FACEBOOK_OPEN: make it true only after Facebook has approved GlitchSFX; until then the button is hidden online, because strangers would get an error page. */
  const GOOGLE_ID='1095456206445-5s0rfeuaaboa6djbroo1tjm5imv56hua.apps.googleusercontent.com',PAY_LINK='',FACEBOOK_ID='1888429685802448',FACEBOOK_OPEN=false;
  const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
  let mode='';                                                       // live = backend is there, preview = this computer only, closed = online without a backend
  async function call(p,body){
    let r; try{r=await fetch(p,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined)}catch{throw Error('We can\u2019t reach GlitchSFX right now. Check your internet and try again.')}
    let d={}; try{d=await r.json()}catch{} if(!r.ok){const e=Error(d.error||'Something went wrong. Please try again.');e.code=r.status;throw e} return d}
  const preview=()=>{const n=read(NOW,null); return n&&{...n,plan:'free',find_left:3,add_left:1,...read(ALL,{})[n.email]}};
  async function get(){mode='preview';return preview()}
  const ready=async()=>{if(!mode)await get(); if(mode==='closed')throw Error('Sign-up isn\u2019t open yet. Please come back soon.')};
  async function enter(path,email,password){await ready(); if(mode==='live')return call(path,{email,password}); write(NOW,{email}); return preview()}
  /* Google's own "Choose an account" page, without a backend: Google sends the visitor back here with who they are, after the # (never sent to any server).
     It only fills in the email of the preview. A real account must be checked by the backend: /auth/google in FRONTEND.md. */
  const back=()=>location.origin+location.pathname.replace(/[^/]*$/,'')+(/\.html$/.test(location.pathname)?'signup.html':'signup');
  const rnd=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
  function google(){const g={state:rnd(),nonce:rnd()}; sessionStorage.setItem('glitchsfx-google',JSON.stringify(g));
    location.href='https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:GOOGLE_ID,redirect_uri:back(),response_type:'id_token',scope:'openid email',prompt:'select_account',...g})}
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
  function returned(){                                               // true = Google just sent this visitor back
    const h=new URLSearchParams(location.hash.slice(1)); if(!h.has('state')||!(h.has('id_token')||h.has('error')))return false;
    history.replaceState(null,'',location.pathname); let g=null; try{g=JSON.parse(sessionStorage.getItem('glitchsfx-google'))}catch{} sessionStorage.removeItem('glitchsfx-google');
    if(h.has('error'))throw Error(h.get('error')==='access_denied'?'You closed the Google page. Try again, or use your email.':'Google couldn\u2019t sign you in. Please use your email.');
    let t={}; try{t=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(h.get('id_token').split('.')[1].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))))}catch{}
    if(!g||h.get('state')!==g.state||t.nonce!==g.nonce||t.aud!==GOOGLE_ID||!/^(https:\/\/)?accounts\.google\.com$/.test(t.iss)||t.exp*1000<Date.now()||!t.email)throw Error('Google couldn\u2019t sign you in. Please try again.');
    write(NOW,{email:t.email}); return true}
  return{
    async returned(){await get(); return mode==='preview'&&(await fromFacebook()||!!GOOGLE_ID&&returned())},
    get, get mode(){return mode}, facebook:!!FACEBOOK_ID&&(LOCAL||FACEBOOK_OPEN),   // false hides the Facebook button
    signup:(e,p)=>enter('/api/signup',e,p), login:(e,p)=>enter('/api/login',e,p),
    async forgot(email){await ready(); if(mode==='live')await call('/api/forgot',{email}); return mode},
    async reset(token,password){await ready(); if(mode==='live')await call('/api/reset',{token,password}); return mode},
    async password(current,password){await ready(); if(mode==='live')await call('/api/password',{current,password}); return mode},
    async remove(password){await ready(); if(mode==='live')await call('/api/delete',{password}); else{const n=read(NOW,null),t=read(ALL,{}); if(n){delete t[n.email]; write(ALL,t)}} localStorage.removeItem(NOW)},
    async pay(method){await ready(); if(mode!=='live')return PAY_LINK; return (await call('/api/checkout',{plan:'monthly',method})).url},
    async billing(){return (await call('/api/billing',{ok:true})).url},
    async social(who){await ready(); if(mode==='live'){location.href='./';return false} if(who==='google'&&GOOGLE_ID){google();return false} if(who==='facebook'&&FACEBOOK_ID&&(LOCAL||FACEBOOK_OPEN)){facebook();return false} throw Error('Signing up with '+who[0].toUpperCase()+who.slice(1)+' isn\u2019t open yet. Please use Google or an email.')},
    async logout(){if(mode==='live')await call('/api/logout',{ok:true}); localStorage.removeItem(NOW)},
    usedPreview(){if(mode!=='preview')return; const n=read(NOW,null),t=read(ALL,{}); if(!n)return; const a=preview(); t[n.email]={find_left:Math.max(0,a.find_left-1),add_left:a.add_left}; write(ALL,t)}
  };
})();
