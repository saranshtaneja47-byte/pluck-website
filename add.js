/* Adds sound effects to a video, all inside the visitor's own browser: nothing is uploaded.
   Same method as add-sounds/finder.py and add-sounds/add.py (change both together): find cuts, slides and key words lighting up in the picture,
   put one sound on each good moment with its loudest point on that moment, and mix under the voice. The picture is copied untouched. */
const AddSounds=(()=>{
  const FPS=25,SR=48000,MAX=180,say=t=>Object.assign(Error(t),{plain:true});
  const u32=(d,p)=>d.getUint32(p),cc=(d,p)=>String.fromCharCode(d.getUint8(p),d.getUint8(p+1),d.getUint8(p+2),d.getUint8(p+3));
  /* ---------- reading the MP4 or MOV file ---------- */
  function boxes(d,a,b){const L=[];while(a+8<=b){let s=u32(d,a),h=8;if(s===1){s=Number(d.getBigUint64(a+8));h=16}else if(s===0)s=b-a;if(s<h||a+s>b)break;L.push({t:cc(d,a+4),a,s,p:a+h,e:a+s});a+=s}return L}
  const kid=(d,b,...n)=>{for(const x of n){b=b&&boxes(d,b.p,b.e).find(k=>k.t===x)}return b};
  async function open(file){
    let at=0,moov=null,frag=false,open_=false; while(at+8<=file.size){const d=new DataView(await file.slice(at,at+16).arrayBuffer());let s=u32(d,0);const t=cc(d,4);if(!at&&!['ftyp','moov','mdat','wide','free','skip'].includes(t))throw say('Please use an MP4 or MOV video.');if(s===1)s=Number(d.getBigUint64(8));else if(s===0){s=file.size-at;open_=true}if(s<8)break;if(t==='moov')moov={at,s};if(t==='moof')frag=true;at+=s}
    if(!moov||frag||open_||at>file.size)throw say('This video is saved in a way GlitchSFX can\u2019t open. Export it again as an MP4, then try once more.');
    const buf=await file.slice(moov.at,moov.at+moov.s).arrayBuffer(),d=new DataView(buf),root=boxes(d,0,buf.byteLength)[0],mv=kid(d,root,'mvhd'),ts=u32(d,mv.p+(d.getUint8(mv.p)?20:12));
    const T=boxes(d,root.p,root.e).filter(b=>b.t==='trak').map(b=>track(d,b,ts)),v=T.find(t=>t.kind==='vide'&&t.size.length),a=T.filter(t=>t.kind==='soun');
    if(!v)throw say('We couldn\u2019t find a picture in that file. Please choose a video.');
    return{file,d,buf,root,moov,ts,mv,v,a:a.find(t=>t.on)||a[0],sounds:a,len:v.len}}
  function track(d,b,mts){
    const tk=kid(d,b,'tkhd'),v1=d.getUint8(tk.p),id=u32(d,tk.p+(v1?20:12)),m=tk.p+(v1?52:40),mat=[d.getInt32(m),d.getInt32(m+4),d.getInt32(m+12),d.getInt32(m+16)].map(x=>x/65536);
    const md=kid(d,b,'mdia'),mh=kid(d,md,'mdhd'),kind=cc(d,kid(d,md,'hdlr').p+8),ts=u32(d,mh.p+(d.getUint8(mh.p)?20:12)),st=kid(d,md,'minf','stbl'),out={b,id,kind,ts,mat,on:!!(d.getUint8(tk.p+3)&1),size:[],off:[],dts:[],cts:[],key:null};
    if(!st||!'vide soun'.includes(kind))return out; const g=n=>kid(d,st,n);
    const sd=g('stsd');out.entry=boxes(d,sd.p+8,sd.e)[0];
    const sz=g('stsz'),n=u32(d,sz.p+8),same=u32(d,sz.p+4);for(let i=0;i<n;i++)out.size.push(same||u32(d,sz.p+12+4*i));
    const co=g('stco'),c8=g('co64'),nc=u32(d,(co||c8).p+4),ch=i=>co?u32(d,co.p+8+4*i):Number(d.getBigUint64(c8.p+8+8*i)),sc=g('stsc'),ns=u32(d,sc.p+4);
    for(let r=0,i=0;r<ns;r++){const f=u32(d,sc.p+8+12*r)-1,per=u32(d,sc.p+12+12*r),to=r+1<ns?u32(d,sc.p+8+12*(r+1))-1:nc;for(let c=f;c<to;c++){let o=ch(c);for(let k=0;k<per&&i<n;k++,i++){out.off.push(o);o+=out.size[i]}}}
    const tt=g('stts');let t=0;for(let r=0,q=u32(d,tt.p+4);r<q;r++){const k=u32(d,tt.p+8+8*r),dl=u32(d,tt.p+12+8*r);for(let i=0;i<k;i++){out.dts.push(t);t+=dl}}out.total=t;
    const ct=g('ctts');if(ct){for(let r=0,q=u32(d,ct.p+4);r<q;r++){const k=u32(d,ct.p+8+8*r),o=d.getInt32(ct.p+12+8*r);for(let i=0;i<k;i++)out.cts.push(o)}}
    const ss=g('stss');if(ss){out.key=new Set();for(let r=0,q=u32(d,ss.p+4);r<q;r++)out.key.add(u32(d,ss.p+8+4*r)-1)}
    let skip=0,wait=0,use=0;const el=kid(d,b,'edts','elst');if(el){const v=d.getUint8(el.p),q=u32(d,el.p+4);for(let r=0,p=el.p+8,seen=false;r<q;r++,p+=v?20:12){const du=v?Number(d.getBigUint64(p)):u32(d,p),mt=v?Number(d.getBigInt64(p+8)):d.getInt32(p+4);if(mt<0){if(!seen)wait+=du/mts}else{if(!seen)skip=mt;seen=true;use+=du/mts}}}
    out.when=i=>(out.dts[i]+(out.cts[i]||0)-skip)/ts+wait;out.len=wait+(use||(t-skip)/ts);return out}
  const find4=(d,b,n)=>{for(let p=b.p;p<b.e-8;p++)if(cc(d,p)===n)return{p:p+4,e:Math.min(b.e,p-4+u32(d,p-4))}};
  const hex=x=>x.toString(16).padStart(2,'0').toUpperCase();
  function pictureSetup(m){const d=m.d,e=m.v.entry,w=d.getUint16(e.p+24),h=d.getUint16(e.p+26);let c;
    if(c=find4(d,e,'avcC'))return{codec:'avc1.'+hex(d.getUint8(c.p+1))+hex(d.getUint8(c.p+2))+hex(d.getUint8(c.p+3)),description:m.buf.slice(c.p,c.e),codedWidth:w,codedHeight:h};
    if(c=find4(d,e,'hvcC')){const b=d.getUint8(c.p+1);let r=0,f=u32(d,c.p+2);for(let i=0;i<32;i++){r=(r<<1|f&1)>>>0;f>>>=1}const k=[];for(let i=0;i<6;i++)k.push(d.getUint8(c.p+6+i));while(k.length&&!k[k.length-1])k.pop();return{codec:'hvc1.'+['','A','B','C'][b>>6]+(b&31)+'.'+r.toString(16).toUpperCase()+'.'+(b&32?'H':'L')+d.getUint8(c.p+12)+k.map(x=>'.'+x.toString(16).toUpperCase()).join(''),description:m.buf.slice(c.p,c.e),codedWidth:w,codedHeight:h}}
    return null}
  /* reads the file in pieces, so a big video never has to fit in memory */
  function reader(file){let a=0,b=0,buf;return async(o,s)=>{if(o<a||o+s>b){a=o;b=Math.min(file.size,o+Math.max(s,8<<20));buf=await file.slice(a,b).arrayBuffer()}return new Uint8Array(buf,o-a,s)}}
  const quiet=async(c,max)=>{while(c.state==='configured'&&(c.decodeQueueSize>max||c.encodeQueueSize>max))await new Promise(r=>{c.addEventListener('dequeue',r,{once:true});setTimeout(r,500)})};
  /* ---------- watching the picture (finder.py) ---------- */
  function watcher(W,H){
    const N=W*H,R=16,ring=[],move=[],area=[],lit=[],bh=Math.max(8,Math.floor(H/14)),bw=Math.floor(W/3),S1=new Float64Array((W+1)*(H+1)),S2=new Float64Array((W+1)*(H+1));let n=0;
    const F=i=>ring[i%R];
    function word(i){                                                 // needs frames i-4 .. i+8
      let top=0;for(let k=i-3;k<i+9;k++)top=Math.max(top,move[k]);if(top>22)return 0;
      const b=[F(i-4),F(i-3),F(i-2),F(i-1)],a=F(i+5),c=F(i+8);
      for(let y=0,p=0;y<H;y++){let r1=0,r2=0;const o=(y+1)*(W+1),q=y*(W+1);for(let x=0;x<W;x++,p++){
        const A=a[p],up=Math.max(0,Math.min(A,c[p])-Math.max(b[0][p],b[1][p],b[2][p],b[3][p])-18);r1+=up;
        if(up>30&&x&&x<W-1&&(Math.abs(a[p+1]-A)>45||Math.abs(a[p-1]-A)>45))r2++;
        S1[o+x+1]=S1[q+x+1]+r1;S2[o+x+1]=S2[q+x+1]+r2}}
      let best=0;for(let y=bh;y<=H;y++){const o=y*(W+1),q=(y-bh)*(W+1);for(let x=bw;x<=W;x++){const s=S2[o+x]-S2[q+x]-S2[o+x-bw]+S2[q+x-bw];if(s){const u=(S1[o+x]-S1[q+x]-S1[o+x-bw]+S1[q+x-bw])*Math.min(1,s/40);if(u>best)best=u}}}
      return best/(bh*bw)}
    return{get n(){return n},
      frame(px){let g=ring[n%R]??=new Uint8Array(N);const q=n?F(n-1):null;let s=0,k=0;for(let p=0;p<N;p++){const v=px[p];if(q){const e=Math.abs(v-q[p]);s+=e;if(e>25)k++}g[p]=v}move[n]=s/N;area[n]=k/N;n++;if(n>=14)lit[n-10]=word(n-10)},
      again(){const q=F(n-1),g=ring[n%R]??=new Uint8Array(N);g.set(q);move[n]=area[n]=0;n++;if(n>=14)lit[n-10]=word(n-10)},
      done(){for(let i=0;i<n;i++)lit[i]??=0;return{move,area,lit,n}}}}
  const peak=(a,i,r,n)=>{for(let k=Math.max(0,i-r);k<Math.min(n,i+r+1);k++)if(a[k]>a[i])return false;return true};
  function pct(a,p){a=[...a].sort((x,y)=>x-y);const k=(a.length-1)*p/100,i=Math.floor(k);return a[i]+(a[Math.min(i+1,a.length-1)]-a[i])*(k-i)}
  function moments({move,area,lit,n},gap=.75){
    const out=[],slide=move.map((_,i)=>{let s=0;for(let k=-2;k<=2;k++)s+=move[i+k]||0;return s/5});
    for(let i=1;i<n;i++)if(area[i]>.45&&peak(move,i,8,n))out.push({t:i/FPS,kind:'cut',power:move[i]});
    const cuts=out.map(m=>m.t);for(let i=1;i<n;i++)if(slide[i]>8&&peak(slide,i,12,n)&&cuts.every(c=>Math.abs(i/FPS-c)>.6))out.push({t:i/FPS,kind:'slide',power:slide[i]});
    const k=lit.filter(x=>x>0),bar=k.length?Math.max(25,pct(k,80)):1e9;for(let i=1;i<n;i++)if(lit[i]>=bar&&peak(lit,i,12,n))out.push({t:(i+2)/FPS,kind:'word',power:lit[i]});
    const w=m=>m.power*(m.kind==='word'?1:2),keep=[];out.sort((a,b)=>w(b)-w(a));for(const m of out)if(keep.every(q=>Math.abs(m.t-q.t)>=gap))keep.push(m);return keep.sort((a,b)=>a.t-b.t)}
  /* a picture made small: the average of each little block, then its brightest colour. Drawing on a canvas gives the same but takes 4 to 10 times as long */
  function shrinker(W,H,turn){
    const side=Math.abs(turn)===90,w=side?H:W,h=side?W:H,Y=new Float32Array(w*h),U=new Float32Array(w*h),V=new Float32Array(w*h),out=new Uint8Array(W*H),sum=new Int32Array(w);let buf=new Uint8Array(0);
    /* up to 4 x 4 fixed points in each block, evenly spread */
    const spots=(size,cells,most)=>{const q=Math.max(1,Math.min(most,Math.round(size/cells))),L=new Int32Array(cells*q);for(let i=0;i<L.length;i++)L[i]=Math.min(size-1,Math.floor((i+.5)*size/(cells*q)));return[q,L]};
    const put=(S,o,row,sx,pw,ph,most)=>{const [qx,X]=spots(pw,w,most),[qy,Y]=spots(ph,h,most),B=buf,l=X.length,z=1/(qx*qy);for(let i=0;i<l;i++)X[i]*=sx;for(let y=0,k=0;y<h;y++){const k0=k;for(let j=0;j<qy;j++){const r=o+Y[y*qy+j]*row;k=k0;for(let i=0;i<l;k++){let t=0;for(const e=i+qx;i<e;i++)t+=B[r+X[i]];sum[k-k0]=(j?sum[k-k0]:0)+t}}for(let x=0;x<w;x++)S[k0+x]=sum[x]*z}};
    return async f=>{
      if(f.format!=='I420'&&f.format!=='NV12')return null;const z=f.allocationSize();if(buf.length<z)buf=new Uint8Array(z);const L=await f.copyTo(buf),vw=f.visibleRect.width,vh=f.visibleRect.height,cw=vw+1>>1,ch=vh+1>>1,nv=f.format==='NV12';
      put(Y,L[0].offset,L[0].stride,1,vw,vh,4);put(U,L[1].offset,L[1].stride,nv?2:1,cw,ch,2);if(nv)put(V,L[1].offset+1,L[1].stride,2,cw,ch,2);else put(V,L[2].offset,L[2].stride,1,cw,ch,2);
      const c=f.colorSpace,hd=c?.matrix==='bt709'||!c?.matrix&&Math.min(vw,vh)>=720,full=!!c?.fullRange,a=full?1:255/219,o=full?0:16,e=full?1:255/224,[rv,gu,gv,bu]=hd?[1.5748,.1873,.4681,1.8556]:[1.402,.3441,.7141,1.772];
      for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k++){const l=(Y[k]-o)*a,u=(U[k]-128)*e,v=(V[k]-128)*e,g=Math.max(l+rv*v,l-gu*u-gv*v,l+bu*u),q=turn===90?x*W+W-1-y:turn===-90?(H-1-x)*W+y:turn?(H-1-y)*W+W-1-x:k;out[q]=g<0?0:g>255?255:g+.5}
      return out}}
  async function watch(m,tell){
    const D=m.v.mat,turn=Math.round(Math.atan2(D[1],D[0])*180/Math.PI/90)*90,e=m.v.entry,cw=m.d.getUint16(e.p+24),ch=m.d.getUint16(e.p+26),side=Math.abs(turn)%180===90,vw=side?ch:cw,vh=side?cw:ch,W=vh>=vw?180:320,H=Math.round(W*vh/vw/2)*2;
    const cv=new OffscreenCanvas(W,H),g=cv.getContext('2d',{alpha:false}),eye=watcher(W,H),end=Math.floor(Math.min(m.len,MAX+1)*FPS);g.imageSmoothingQuality='high';
    /* pictures come in order, and each is held until the next, 25 a second. When two fall on one moment the later one counts, as in ffmpeg */
    const one=new Uint8Array(W*H),slot=t=>Math.round(t*FPS),canvas=draw=>{draw();const d=g.getImageData(0,0,W,H).data;for(let p=0,j=0;p<one.length;p++,j+=4)one[p]=Math.max(d[j],d[j+1],d[j+2]);return one};
    let held=false;const put=(k,px)=>{if(k<0||k>=end||eye.n>k)return;while(held&&eye.n<k)eye.again();do eye.frame(px);while(eye.n<=k);held=true};
    const cfg=pictureSetup(m);let ok=false;if(cfg&&self.VideoDecoder)for(const h of['prefer-software','no-preference'])try{if(!ok){cfg.hardwareAcceleration=h;ok=(await VideoDecoder.isConfigSupported(cfg)).supported}}catch{}   // getting pictures back from the graphics chip is slower than decoding them here
    if(ok){let bad,open=0,last=null,line=Promise.resolve();const small=shrinker(W,H,turn===-180?180:turn),V=m.v,rd=reader(m.file),drop=f=>{f.close();open--};
      const see=async f=>{try{if(!bad){const px=await small(f)||canvas(()=>{g.setTransform(1,0,0,1,W/2,H/2);g.rotate(turn*Math.PI/180);const a=side?H:W,b=side?W:H;g.drawImage(f,-a/2,-b/2,a,b)});put(slot(f.timestamp/1e6),px)}}catch(x){bad??=x}drop(f)},next=f=>{line=line.then(()=>see(f))};
      const dec=new VideoDecoder({output:f=>{open++;if(last){if(slot(last.timestamp/1e6)===slot(f.timestamp/1e6))drop(last);else next(last)}last=f},error:x=>bad??=x});dec.configure(cfg);
      for(let i=0;i<V.size.length&&!bad;i++){dec.decode(new EncodedVideoChunk({type:!V.key||V.key.has(i)?'key':'delta',timestamp:Math.round(V.when(i)*1e6),data:await rd(V.off[i],V.size[i])}));await quiet(dec,12);if(open>4)await line;if(i%15===0)tell(i/V.size.length)}
      if(!bad)await dec.flush().catch(x=>bad=x);if(last)next(last);await line;if(dec.state!=='closed')dec.close();if(bad)ok=false}
    if(!ok&&eye.n)throw say('This video couldn\u2019t be read all the way through. Export it again as an MP4, then try once more.');
    if(!ok)await played(m,(t,draw)=>put(slot(t),canvas(draw)),(v)=>{g.setTransform(1,0,0,1,0,0);g.drawImage(v,0,0,W,H)},tell);
    if(eye.n<14)throw say('That video is too short to work with.');return eye.done()}
  /* for kinds of video the fast reader can't take: play it silently, twice as fast */
  function played(m,see,draw,tell){return new Promise((yes,no)=>{const v=document.createElement('video'),u=URL.createObjectURL(m.file),fail=()=>{URL.revokeObjectURL(u);no(say('Your browser can\u2019t open this kind of video. Export it as an MP4 (H.264), then try again.'))};
    if(!v.requestVideoFrameCallback)return fail();v.muted=true;v.playsInline=true;v.src=u;v.onerror=fail;const f=(_,q)=>{see(q.mediaTime,()=>draw(v));tell(v.currentTime/m.len);v.requestVideoFrameCallback(f)};v.requestVideoFrameCallback(f);v.onended=()=>{URL.revokeObjectURL(u);yes()};v.playbackRate=2;v.play().catch(fail)})}
  /* ---------- the video's own sound, at 48,000 samples a second ---------- */
  function ownSetup(d,b){const e=find4(d,b,'esds');if(!e)return null;let p=e.p+4,asc=null,oti=0;const len=()=>{let n=0,c;do{c=d.getUint8(p++);n=n<<7|c&127}while(c&128);return n};
    while(p<e.e){const t=d.getUint8(p++),n=len();if(t===3){const f=d.getUint8(p+2);p+=3+(f&128?2:0)+(f&64?1+d.getUint8(p):0)+(f&32?2:0)}else if(t===4){oti=d.getUint8(p);p+=13}else if(t===5){asc=d.buffer.slice(p,p+n);break}else p+=n}
    if(oti!==0x40||!asc)return null;const a=new DataView(asc),b0=a.getUint8(0),b1=a.getUint8(1),R=[96000,88200,64000,48000,44100,32000,24000,22050,16000,12000,11025,8000,7350],r=R[(b0&7)<<1|b1>>7],c=b1>>3&15;return r&&c?{codec:'mp4a.40.'+(b0>>3),description:asc,sampleRate:r,numberOfChannels:c}:null}
  async function decode(cfg,list){const out=[];let bad;const dec=new AudioDecoder({output:a=>{const c=[];for(let i=0;i<a.numberOfChannels;i++){const x=new Float32Array(a.numberOfFrames);a.copyTo(x,{planeIndex:i,format:'f32-planar'});c.push(x)}out.push({t:a.timestamp/1e6,r:a.sampleRate,c});a.close()},error:x=>bad=x});dec.configure(cfg);
    for await(const k of list){if(bad)break;dec.decode(new EncodedAudioChunk(k));await quiet(dec,60)}if(!bad)await dec.flush().catch(x=>bad=x);if(dec.state!=='closed')dec.close();if(bad)throw bad;return out}
  async function voice(m){
    const n=Math.round(m.len*SR);if(!m.a||!m.a.size.length)return[new Float32Array(n),new Float32Array(n)];
    const A=m.a,cfg=ownSetup(m.d,A.entry);let ok=false;if(cfg&&self.AudioDecoder)try{ok=(await AudioDecoder.isConfigSupported(cfg)).supported}catch{}
    if(ok)try{const rd=reader(m.file),P=await decode(cfg,async function*(){for(let i=0;i<A.size.length;i++)yield{type:'key',timestamp:Math.round(A.when(i)*1e6),data:await rd(A.off[i],A.size[i])}}());
      if(P.length){const r=P[0].r,c=Math.min(6,P[0].c.length),L=Math.ceil(m.len*r),x=new OfflineAudioContext(2,n,SR),b=x.createBuffer(c,L,r);let at=Math.round(P[0].t*r);
        for(const q of P){const s=Math.round(q.t*r);if(Math.abs(s-at)>r*.03)at=s;for(let i=0;i<c;i++){let d=q.c[i],o=at;if(o<0){d=d.subarray(-o);o=0}if(o<L&&d.length)b.copyToChannel(d.subarray(0,L-o),i,o)}at+=q.c[0].length}
        const s=x.createBufferSource();s.buffer=b;s.connect(x.destination);s.start();const y=await x.startRendering();return[y.getChannelData(0),y.getChannelData(1)]}}catch{}
    try{const b=await new OfflineAudioContext(2,n,SR).decodeAudioData(await m.file.arrayBuffer()),f=i=>{const o=new Float32Array(n);o.set(b.getChannelData(Math.min(i,b.numberOfChannels-1)).subarray(0,n));return o};return[f(0),f(1)]}
    catch{throw say('We couldn\u2019t read the sound in this video. Export it again as an MP4, then try once more.')}}
  /* ---------- choosing and mixing (add.py) ---------- */
  let KIT;const kit=async()=>KIT??=(async()=>{const r=await fetch('sfx/list.json');if(!r.ok)throw Error();const K=await r.json(),x=new OfflineAudioContext(2,1,SR);await Promise.all(Object.entries(K.sounds).map(async([id,s])=>{const q=await fetch('sfx/'+id+'.flac');if(!q.ok)throw Error();const b=await x.decodeAudioData(await q.arrayBuffer());s.c=[b.getChannelData(0),b.getChannelData(Math.min(1,b.numberOfChannels-1))]}));return K})().catch(()=>{KIT=null;throw say('The sounds couldn\u2019t be loaded. Check your internet, then try again.')});
  function choose(ms,K){
    const G=K.groups,c={cut:0,slide:0,STRONG:0,LIGHT:0},pw=ms.filter(m=>m.kind==='word').map(m=>m.power).sort((a,b)=>a-b),mid=pw.length?pw[pw.length>>1]:0,air=[];
    /* few whooshes: the biggest moves first, never close together */
    for(const m of ms.filter(m=>m.kind!=='word').sort((a,b)=>(b.kind==='cut')-(a.kind==='cut')||b.power-a.power))if(air.every(q=>Math.abs(q.t-m.t)>=(m.kind==='cut'?K.gap.cut:K.gap.slide)))air.push(m);
    const use=ms.filter(m=>m.kind==='word'||air.includes(m)),out=use.map(m=>{const k=m.kind==='word'?(m.power>=mid?'STRONG':'LIGHT'):m.kind,L=G[k];return{t:m.t,kind:m.kind,id:L[c[k]++%L.length]}});
    const big=use.filter(m=>m.kind==='cut'&&m.t>1.6&&!use.some(q=>m.t-q.t>0&&m.t-q.t<1.3));if(big.length)out.push({t:big.reduce((a,b)=>b.power>a.power?b:a).t,kind:'build-up',id:G.RISER});return out.sort((a,b)=>a.t-b.t)}
  function mix(own,plan,K){
    const n=own[0].length,sum=[own[0].slice(),own[1].slice()];let top=.89;for(const c of own)for(let i=0;i<n;i++){const v=Math.abs(c[i]);if(v>top)top=v}
    for(const p of plan){const s=K.sounds[p.id],L=s.c[0].length,at=Math.round((p.t-s.at)*SR),a=Math.max(0,at),b=Math.min(n,at+L);p.clip=null;if(b<=a)continue;
      let e=0;for(let i=a;i<b;i++)e+=Math.abs(own[0][i])+Math.abs(own[1][i]);const g=10**(((e/(b-a)/2>.008)?s.under:0)/20)*(p.kind==='build-up'?.6:1),k=Math.min(b-a,SR/50);
      const y=s.c.map(c=>{const o=new Float32Array(b-a);for(let i=0;i<b-a;i++){let v=c[i+a-at]*g;if(at<0&&i<k)v*=i/(k-1);const z=b-a-1-i;if(at+L>n&&z<k)v*=z/(k-1);o[i]=v}return o});
      /* too loud together: only this sound dips, only around that instant, never the voice */
      const N=b-a;let dip=null;for(let i=0;i<N;i++){let q=1;for(let c=0;c<2;c++){const w=sum[c][a+i],v=y[c][i];if(Math.abs(w+v)>top)q=Math.min(q,Math.max(0,(top-Math.abs(w))/Math.max(Math.abs(v),1e-9)))}if(q<1){dip??=new Float32Array(N).fill(1);for(let k=Math.max(0,i-240);k<Math.min(N,i+241);k++)if(dip[k]>q)dip[k]=q}}
      if(dip){const z=k=>dip[Math.max(0,Math.min(N-1,k))];let r=0;for(let k=-120;k<=120;k++)r+=z(k);const o=new Float32Array(N);for(let i=0;i<N;i++){o[i]=Math.min(1,r/241);r+=z(i+121)-z(i-120)}for(const c of y)for(let i=0;i<N;i++)c[i]*=o[i]}
      for(let c=0;c<2;c++)for(let i=0;i<N;i++)sum[c][a+i]+=y[c][i];p.clip={at:a/SR,c:y}}
    return sum}
  /* ---------- writing the finished file: the original, with only its sound replaced ---------- */
  const AAC={codec:'mp4a.40.2',sampleRate:SR,numberOfChannels:2,bitrate:192000};
  async function canWrite(){try{return!!self.AudioEncoder&&(await AudioEncoder.isConfigSupported(AAC)).supported}catch{return false}}
  async function encode(sum){
    const n=sum[0].length,B=4800,P=[];let cfg,bad;const enc=new AudioEncoder({output:(c,x)=>{if(x?.decoderConfig)cfg=x.decoderConfig;const u=new Uint8Array(c.byteLength);c.copyTo(u);P.push(u)},error:x=>bad=x});enc.configure(AAC);
    for(let i=0;i<n+4*B&&!bad;i+=B){const d=new Float32Array(2*B);for(let c=0;c<2;c++)if(i<n)d.set(sum[c].subarray(i,Math.min(n,i+B)),c*B);const a=new AudioData({format:'f32-planar',sampleRate:SR,numberOfFrames:B,numberOfChannels:2,timestamp:Math.round(i/SR*1e6),data:d});enc.encode(a);a.close();await quiet(enc,30)}
    if(!bad)await enc.flush();if(enc.state!=='closed')enc.close();if(bad||!cfg?.description)throw Error('encode');
    const asc=new Uint8Array(ArrayBuffer.isView(cfg.description)?cfg.description.buffer.slice(cfg.description.byteOffset,cfg.description.byteOffset+cfg.description.byteLength):cfg.description.slice(0));
    /* encoders start a little late, each by its own amount: listen back to a piece, measure it, and note it in the file */
    let hi=0,s=0;for(let i=0;i<n;i+=SR>>2){let e=0;for(let k=i;k<Math.min(n,i+8192);k++)e+=Math.abs(sum[0][k]+sum[1][k]);if(e>hi&&i+8192<n){hi=e;s=i}}
    const f=Math.max(0,Math.floor(s/1024)-4),X=(await decode({...AAC,description:asc.buffer},async function*(){for(let i=f;i<Math.min(P.length,f+24);i++)yield{type:'key',timestamp:Math.round(i*1024/SR*1e6),data:P[i]}}())),y=new Float32Array(26*1024);let o=0;for(const q of X){for(let i=0;i<q.c[0].length&&o+i<y.length;i++)y[o+i]=q.c[0][i]+q.c[Math.min(1,q.c.length-1)][i];o+=q.c[0].length}
    let late=0,best=-1;const z=s-f*1024;for(let l=0;l<=4096;l++){let r=0,w=0;for(let i=0;i<8192;i+=3){const v=y[z+l+i]||0;r+=v*(sum[0][s+i]+sum[1][s+i]);w+=v*v}r/=Math.sqrt(w)||1;if(r>best){best=r;late=l}}
    return{P,asc,late:hi?late:1024,n}}
  const cat=L=>{const o=new Uint8Array(L.reduce((s,x)=>s+x.length,0));let p=0;for(const x of L){o.set(x,p);p+=x.length}return o},b4=x=>new Uint8Array([x>>>24,x>>>16&255,x>>>8&255,x&255]),b2=x=>new Uint8Array([x>>8,x&255]),nil=n=>new Uint8Array(n),txt=s=>new TextEncoder().encode(s),bx=(t,...L)=>{const c=cat(L);return cat([b4(c.length+8),txt(t),c])};
  function soundTrack(id,s,off,mts){
    const n=s.P.length,dur=Math.round(s.n/SR*mts),de=(t,...L)=>{const c=cat(L);return cat([new Uint8Array([t,c.length]),c])},big=Math.max(...s.P.map(p=>p.length));
    const es=bx('esds',nil(4),de(3,b2(id&65535),nil(1),de(4,new Uint8Array([0x40,0x15,big>>16&255,big>>8&255,big&255]),b4(256000),b4(192000),de(5,s.asc)),de(6,new Uint8Array([2]))));
    const sd=bx('stsd',nil(4),b4(1),bx('mp4a',nil(6),b2(1),nil(8),b2(2),b2(16),nil(4),b4(SR*65536),es)),hi=Math.floor(off/2**32);
    return bx('trak',bx('tkhd',b4(3),nil(8),b4(id),nil(4),b4(dur),nil(8),nil(2),b2(1),b2(256),nil(2),b4(65536),nil(12),b4(65536),nil(12),b4(0x40000000),nil(8)),
      bx('edts',bx('elst',nil(4),b4(1),b4(dur),b4(s.late),b4(65536))),
      bx('mdia',bx('mdhd',nil(12),b4(SR),b4(n*1024),b2(0x55C4),nil(2)),bx('hdlr',nil(8),txt('soun'),nil(12),txt('Sound\0')),
        bx('minf',bx('smhd',nil(8)),bx('dinf',bx('dref',nil(4),b4(1),bx('url ',b4(1)))),bx('stbl',sd,bx('stts',nil(4),b4(1),b4(n),b4(1024)),bx('stsc',nil(4),b4(1),b4(1),b4(n),b4(1)),bx('stsz',nil(8),b4(n),...s.P.map(p=>b4(p.length))),bx('co64',nil(4),b4(1),b4(hi),b4(off%2**32))))))}
  function write(m,s){
    const F=m.file,u=new Uint8Array(m.buf),total=s.P.reduce((a,p)=>a+p.length,0),off=F.size+8,keep=[],drop=new Set(m.sounds.map(t=>t.b.a));let id=m.a?.id;
    const ids=boxes(m.d,m.root.p,m.root.e).filter(b=>b.t==='trak').map(b=>{const t=kid(m.d,b,'tkhd');return u32(m.d,t.p+(m.d.getUint8(t.p)?20:12))});id??=Math.max(0,...ids)+1;let last=0;
    for(const b of boxes(m.d,m.root.p,m.root.e)){if(drop.has(b.a))continue;const x=u.slice(b.a,b.e);if(b.t==='mvhd')x.set(b4(Math.max(id+1,Math.max(0,...ids)+1)),x.length-4);keep.push(x);if(b.t==='trak')last=keep.length}
    keep.splice(last,0,soundTrack(id,s,off,m.ts));
    return new Blob([F.slice(0,m.moov.at+4),'free',F.slice(m.moov.at+8),cat([b4(total+8),txt('mdat')]),...s.P,bx('moov',...keep)],{type:'video/mp4'})}
  function wav(plan,n){const o=new DataView(new ArrayBuffer(44+n*4)),x=[new Float32Array(n),new Float32Array(n)];for(const p of plan)if(p.clip)for(let c=0;c<2;c++){const a=Math.round(p.clip.at*SR);for(let i=0;i<p.clip.c[c].length;i++)x[c][a+i]+=p.clip.c[c][i]}
    const t=(p,s)=>[...s].forEach((c,i)=>o.setUint8(p+i,c.charCodeAt(0)));t(0,'RIFF');o.setUint32(4,36+n*4,true);t(8,'WAVEfmt ');o.setUint32(16,16,true);o.setUint16(20,1,true);o.setUint16(22,2,true);o.setUint32(24,SR,true);o.setUint32(28,SR*4,true);o.setUint16(32,4,true);o.setUint16(34,16,true);t(36,'data');o.setUint32(40,n*4,true);for(let i=0;i<n;i++)for(let c=0;c<2;c++)o.setInt16(44+i*4+c*2,Math.round(Math.max(-1,Math.min(1,x[c][i]))*32767),true);return new Blob([o],{type:'audio/wav'})}
  /* ---------- what the page uses ---------- */
  return{canWrite,
    async start(file,tell){tell('Opening your video',.01);const m=await open(file);if(m.len>MAX+1)throw say('That video is '+Math.floor(m.len/60)+':'+String(Math.floor(m.len%60)).padStart(2,'0')+' long. Please use one of up to 3 minutes.');
      const [K,own]=await Promise.all([kit(),voice(m)]);tell('Finding the moments',.08);const seen=await watch(m,p=>tell('Finding the moments',.08+.82*p));const paint=()=>new Promise(r=>setTimeout(r,120));tell('Choosing the sounds',.92);await paint();
      const found=moments(seen),plan=choose(found,K);for(const p of plan)p.name=K.sounds[p.id].name;tell('Putting them in place',.97);await paint();mix(own,plan,K);return{m,K,own,plan,found,len:m.len}},
    remix(j,on){return mix(j.own,on,j.K)},
    async video(j,on){const s=await encode(mix(j.own,on,j.K));j.late=s.late;return write(j.m,s)},
    sounds(j,on){mix(j.own,on,j.K);return wav(on,j.own[0].length)}}
})();
