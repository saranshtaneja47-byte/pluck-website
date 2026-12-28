/* Everything the pages know about accounts goes through here. What the backend must provide is written in FRONTEND.md.
   Until those addresses exist, the pages run as a PREVIEW, in the visitor's own browser: no account is made, the password is never stored or sent on. */
const Account=(()=>{
  const LOCAL=['127.0.0.1','localhost'].includes(location.hostname),NOW='pluck-preview',ALL='pluck-preview-trials';
  const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
  let mode='';                                                       // live = backend is there, preview = this computer only, closed = online without a backend
  async function call(p,body){
    let r; try{r=await fetch(p,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined)}catch{throw Error('We can\u2019t reach Pluck right now. Check your internet and try again.')}
    let d={}; try{d=await r.json()}catch{} if(!r.ok){const e=Error(d.error||'Something went wrong. Please try again.');e.code=r.status;throw e} return d}
  const preview=()=>{const n=read(NOW,null); return n&&{...n,plan:'free',find_left:3,add_left:1,...read(ALL,{})[n.email]}};
  async function get(){mode='preview';return preview()}
  const ready=async()=>{if(!mode)await get(); if(mode==='closed')throw Error('Sign-up isn\u2019t open yet. Please come back soon.')};
  async function enter(path,email,password){await ready(); if(mode==='live')return call(path,{email,password}); write(NOW,{email}); return preview()}
  return{
    get, get mode(){return mode},
    signup:(e,p)=>enter('/api/signup',e,p), login:(e,p)=>enter('/api/login',e,p),
    async forgot(email){await ready(); if(mode==='live')await call('/api/forgot',{email}); return mode},
    async reset(token,password){await ready(); if(mode==='live')await call('/api/reset',{token,password}); return mode},
    async password(current,password){await ready(); if(mode==='live')await call('/api/password',{current,password}); return mode},
    async remove(password){await ready(); if(mode==='live')await call('/api/delete',{password}); else{const n=read(NOW,null),t=read(ALL,{}); if(n){delete t[n.email]; write(ALL,t)}} localStorage.removeItem(NOW)},
    async pay(method){await ready(); if(mode!=='live')return ''; return (await call('/api/checkout',{plan:'monthly',method})).url},
    async billing(){return (await call('/api/billing',{ok:true})).url},
    async social(who){await ready(); if(mode==='live'){location.href='./';return false} write(NOW,{email:who+' preview'}); return true},
    async logout(){if(mode==='live')await call('/api/logout',{ok:true}); localStorage.removeItem(NOW)},
    usedPreview(){if(mode!=='preview')return; const n=read(NOW,null),t=read(ALL,{}); if(!n)return; const a=preview(); t[n.email]={find_left:Math.max(0,a.find_left-1),add_left:a.add_left}; write(ALL,t)}
  };
})();
