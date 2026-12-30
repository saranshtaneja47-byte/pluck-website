/* the top menu on phones, and the right buttons for somebody who is already logged in (every page except the front page, which has its own) */
(()=>{const h=document.querySelector('header.site'),b=document.getElementById('menu');if(!h||!b)return;
  const set=on=>{h.classList.toggle('open',on);b.setAttribute('aria-expanded',on);b.textContent=on?'Close':'Menu'},open=()=>h.classList.contains('open');
  b.onclick=()=>set(!open());h.querySelector('nav').onclick=()=>set(false);
  addEventListener('keydown',e=>{if(e.key==='Escape'&&open()){set(false);b.focus()}});addEventListener('click',e=>{if(!h.contains(e.target))set(false)});
  let on=false;try{on=!!localStorage.getItem('glitchsfx-login')}catch{}
  if(on){h.querySelectorAll('.in,.inmenu').forEach(a=>a.remove());const u=h.querySelector('.up');u.textContent='Dashboard';u.href=u.getAttribute('href').replace('signup','dashboard')}
})();
