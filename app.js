var tt;function toast(m){var t=document.getElementById("toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(function(){t.classList.remove("on")},2600)}
document.getElementById("sub").onclick=function(){location.hash="checkout"};
document.getElementById("pay").onclick=function(){openLogin()};

var lg=document.getElementById("login"),lastFocus=null;
function openLogin(){lastFocus=document.activeElement;lg.classList.add("on");document.body.style.overflow="hidden";lg.querySelector(".kakao").focus()}
/* 모달 안에서만 탭이 돌도록 */
lg.addEventListener("keydown",function(e){
  if(e.key!=="Tab")return;
  /* 약관 패널이 열려 있으면 그 안에서만 돕니다 */
  var scope=(docEl&&!docEl.hidden)?docEl:lg;
  var f=scope.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
  if(!f.length)return;
  var first=f[0],last=f[f.length-1];
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
});
function closeLogin(){lg.classList.remove("on");document.body.style.overflow="";closeDoc();if(lastFocus)lastFocus.focus()}

/* ---- 약관·개인정보: 주소를 바꾸지 않고 모달 위에 겹쳐 엽니다 ---- */
var DOCS={
  terms:{t:"이용약관",h:[
    ["제1조 (목적)","이 약관은 Nostra(이하 \"회사\")가 제공하는 실적 추정 정보 서비스의 이용 조건과 절차, 회사와 이용자의 권리·의무를 정합니다."],
    ["제2조 (서비스의 성격)","회사가 제공하는 모든 수치는 공개 자료를 바탕으로 한 추정값이며, 투자 자문이나 종목 추천이 아닙니다. 투자 판단과 그 결과의 책임은 이용자 본인에게 있습니다."],
    ["제3조 (요금과 해지)","구독료는 월 7,900원이며 자동 갱신됩니다. 이용자는 언제든 해지할 수 있고 위약금은 없습니다. 해지 후에도 다음 결제일까지 이용할 수 있습니다."],
    ["제4조 (정확도)","회사는 과거 검증 결과를 공개하지만, 그 성과가 미래의 정확도를 보장하지 않습니다."]
  ]},
  privacy:{t:"개인정보 처리방침",h:[
    ["수집하는 항목","간편 로그인 시 제공받는 이름, 이메일 주소, 서비스 이용 기록(관심 종목, 알림 설정)을 수집합니다."],
    ["이용 목적","계정 식별, 구독 결제, 관심 종목 알림 발송에만 사용합니다."],
    ["보유 기간","회원 탈퇴 시 지체 없이 파기합니다. 다만 관계 법령이 정한 기간 동안 보관해야 하는 거래 기록은 그 기간을 따릅니다."],
    ["제3자 제공","법령에 따른 경우를 제외하고 이용자의 개인정보를 제3자에게 제공하지 않습니다."]
  ]}
};
var docEl=document.getElementById("doc"),docTitle=document.getElementById("docTitle"),docBody=document.getElementById("docBody"),docFrom=null;
function openDoc(k){
  var d=DOCS[k];if(!d)return;
  docFrom=document.activeElement;
  docTitle.textContent=d.t;
  docBody.innerHTML=d.h.map(function(x){return '<h4>'+x[0]+'</h4><p>'+x[1]+'</p>'}).join("")
    +'<div class="stub">데모 화면입니다. 정식 오픈 전까지 내용이 바뀔 수 있습니다.</div>';
  docEl.hidden=false;docBody.scrollTop=0;
  lg.querySelector(".in").setAttribute("aria-busy","true");
  document.getElementById("docBack").focus();
}
function closeDoc(){
  if(docEl.hidden)return;
  docEl.hidden=true;
  lg.querySelector(".in").removeAttribute("aria-busy");
  if(docFrom&&lg.classList.contains("on"))docFrom.focus();
  docFrom=null;
}
document.getElementById("docBack").onclick=closeDoc;
[].forEach.call(lg.querySelectorAll("[data-doc]"),function(b){b.onclick=function(){openDoc(b.dataset.doc)}});
document.getElementById("openLogin").onclick=openLogin;
document.getElementById("closeLogin").onclick=closeLogin;
lg.onclick=function(e){if(e.target===lg)closeLogin()};
document.addEventListener("keydown",function(e){
  if(e.key!=="Escape"||!lg.classList.contains("on"))return;
  if(!docEl.hidden){closeDoc()}else{closeLogin()}
});
[].forEach.call(lg.querySelectorAll("[data-sso]"),function(b){b.onclick=function(){
  closeLogin();
  toast(b.dataset.sso+" 로그인은 아직 연결되지 않은 데모 화면입니다. 목록에서 계속 둘러보세요.");
}});


/* ===== 실제 데이터 ===== */
/* 백엔드 주소. 배포하면 ''에 Render 주소를 넣음. 비어 있으면 주가 없이 나옴 */
const API=location.hostname=='localhost'?'http://localhost:3000':'https://backend-uz3o.onrender.com';
/* 자료: 백엔드 /api/screen(수퍼베이스 최신 자료, 업종 묶음·새 회사·고친 실적 반영)을 먼저 읽고, 안 되면 data.json */
const D=await (API?fetch(API+'/api/screen').then(r=>{if(!r.ok)throw 0;return r.json()}):Promise.reject()).catch(()=>fetch('data.json').then(r=>r.json()));
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),A='var(--blue)',B='var(--text)';
const C=D.c.map(x=>({code:x[0],name:x[1],ind:x[2],yoy:x[3],s:x[4],ra:x[5],rp:x[6],oa:x[7],op:x[8],c:x[9],n:x[10],err:x[11],mkt:x[12],prob:x[13],first:x[14],rep:x[15]})),BY=Object.fromEntries(C.map(c=>[c.code,c]));
const n1=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:Math.abs(v)<10?1:0}),won=v=>v==null?'-':Math.abs(v)>=1e4?(v/1e4).toLocaleString('ko-KR',{maximumFractionDigits:1})+'조 원':n1(v)+'억 원',pct=v=>v==null?'-':(v>0?'+':'')+v.toFixed(1)+'%',qn=q=>q.slice(0,4)+'년 '+q[5]+'분기',up=c=>c.n[3]>0?(c.n[0]/c.n[3]-1)*100:null,dw=(v,p)=>v==null||p==null?'':v==p?'0원':(v>p?'+':'−')+won(Math.abs(v-p));
let cur=null,indi='',mkt='',sort='rev',dir=-1,max=100;const draws={};
let watch={};try{watch=JSON.parse(localStorage.getItem('nostra.watch.real')||'{}')||{}}catch(e){}
function toggleWatch(c){if(watch[c])delete watch[c];else watch[c]=true;try{localStorage.setItem('nostra.watch.real',JSON.stringify(watch))}catch(e){}paintCount();toast(watch[c]?'관심 종목에 저장했습니다.':'관심 종목에서 삭제했습니다.')}
function paintCount(){const n=Object.keys(watch).filter(c=>BY[c]).length;document.querySelectorAll('.wcount').forEach(e=>e.textContent=n?'('+n+')':'')}
var SL={DT_MAX:0.04,PILL_K0:300,PILL_K_LEAD:230,PILL_K_TRAIL:150,PILL_K_RATE:6,
  HOVER_K:420,HOVER_C:36,FADE_K:200,FADE_C:26,
  SPEED_THIN:35,FOCUS_THIN:0.12,FOCUS_K:90,FOCUS_C:17,FOCUS_MAX:1.25,
  BLOOM:0.75,REARM:0.4,PULSE_DECAY:0.12,
  FOLLOW_RATE:9,TILT_RATE:6,TILT:-0.05,TILT_MAX:10,
  BEAM_OPACITY:[0.45,1],RIM_WIDTH:[0.3,0.9]};
function slReduced(){return window.matchMedia("(prefers-reduced-motion: reduce)").matches}
function slLerp(a,b,k){return a+(b-a)*k}
function slClamp(v,a,b){return Math.min(b,Math.max(a,v))}

/* ---- 빔 버튼 ----
   주요 버튼(.btn, .ghost 제외)에 회전 테두리 빛, 어두운 안쪽 바탕, 흐르는 점 무늬, 아래쪽 주황 빛, 화살표를 넣습니다.
   모양과 움직임은 style.css의 "빔 버튼"에 있습니다. */
var BM_ARROW='<svg class="bm-arrow" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';
function initBeam(root){
  [].forEach.call((root||document).querySelectorAll(".btn:not(.ghost)"),function(b){
    if(b.dataset.bm)return;
    b.dataset.bm="1";
    var lab=document.createElement("span");lab.className="bm-label";
    while(b.firstChild)lab.appendChild(b.firstChild);
    b.insertAdjacentHTML("beforeend",'<span class="bm-beam" aria-hidden="true"></span><span class="bm-in" aria-hidden="true"><span class="bm-dots"></span><span class="bm-glow"></span></span>');
    b.appendChild(lab);
    b.insertAdjacentHTML("beforeend",BM_ARROW);
  });
}

var SLPOS={};
function initSpotlight(root){
  [].forEach.call((root||document).querySelectorAll(".flt, .seg"),function(bar){
    if(bar.dataset.sl)return;
    bar.dataset.sl="1";
    bar.classList.add("sl");
    var pill=document.createElement("div");pill.className="sl-pill";
    var hov=document.createElement("div");hov.className="sl-hover";
    var rim=document.createElement("div");rim.className="sl-rimlight";
    var beam=document.createElement("div");beam.className="sl-beam";
    var floor=document.createElement("div");floor.className="sl-floor";
    [beam,floor,hov,pill,rim].forEach(function(n){n.setAttribute("aria-hidden","true");bar.appendChild(n)});

    var btns=[].slice.call(bar.querySelectorAll(bar.dataset.slItems||"button"))
      .filter(function(b){return b.offsetParent!==null||b.getClientRects().length});
    if(btns.length<2){bar.dataset.sl="";[beam,floor,hov,pill,rim].forEach(function(n){n.remove()});return}
    /* aria-pressed 또는 aria-current 로 활성 항목을 찾습니다. 없으면 알약을 숨깁니다 */
    function rawActive(){return btns.findIndex(function(b){
      return b.getAttribute("aria-pressed")==="true"||b.getAttribute("aria-current")==="page"})}
    function activeIdx(){var i=rawActive();return i<0?0:i}
    function hasActive(){return rawActive()>=0}
    function box(b){var r=b.getBoundingClientRect(),br=bar.getBoundingClientRect();
      return{l:r.left-br.left,r:r.right-br.left,t:r.top-br.top,h:r.height}}

    var key=(bar.className.replace(/\s+/g," ")+"|"+btns.map(function(b){return b.textContent.trim()}).join("|"));
    var a=box(btns[activeIdx()]),mem=SLPOS[key];
    var start=(mem&&Math.abs(mem.R-mem.L)>1)?mem:a;
    var a0={l:start.L!==undefined?start.L:start.l,r:start.R!==undefined?start.R:start.r};
    var st={L:a0.l,R:a0.r,vL:0,vR:0,kL:SL.PILL_K0,kR:SL.PILL_K0,
            hL:a0.l,hR:a0.r,hvL:0,hvR:0,op:0,opv:0,
            focus:1,fv:0,pulse:0,armed:true,cx:(a0.l+a0.r)/2,tilt:0,
            hover:-1,raf:0,last:0};

    function write(){
      var w=Math.max(0,st.R-st.L),ab=box(btns[activeIdx()]);
      pill.style.setProperty("--x",st.L+"px");pill.style.setProperty("--w",w+"px");
      pill.style.setProperty("--y",ab.t+"px");pill.style.setProperty("--h",ab.h+"px");
      var on=hasActive()?1:0;
      pill.style.opacity=on;rim.style.display=on?"":"none";beam.style.display=on?"":"none";floor.style.display=on?"":"none";
      var hb2=st.hover>=0?box(btns[st.hover]):ab;
      hov.style.setProperty("--x",st.hL+"px");hov.style.setProperty("--w",Math.max(0,st.hR-st.hL)+"px");
      hov.style.setProperty("--y",hb2.t+"px");hov.style.setProperty("--h",hb2.h+"px");
      hov.style.opacity=st.op.toFixed(3);
      var f=slClamp(st.focus,0,SL.FOCUS_MAX);
      var rw=w*slLerp(SL.RIM_WIDTH[0],SL.RIM_WIDTH[1],slClamp(f,0,1));
      rim.style.setProperty("--x",(st.L+(w-rw)/2)+"px");rim.style.setProperty("--w",rw+"px");
      rim.style.setProperty("--y",(ab.t-1)+"px");
      rim.style.setProperty("--o",(slClamp(f,0,1)*0.85+st.pulse*0.5).toFixed(3));
      beam.style.setProperty("--bw",(w*slLerp(0.18,1.05,slClamp(f,0,1))+16)+"px");
      beam.style.setProperty("--x",(st.cx-(w*slLerp(0.18,1.05,slClamp(f,0,1))+16)/2)+"px");
      beam.style.setProperty("--y",(ab.t-124)+"px");
      beam.style.setProperty("--tilt",st.tilt.toFixed(2)+"deg");
      beam.style.setProperty("--bo",(slLerp(SL.BEAM_OPACITY[0],SL.BEAM_OPACITY[1],slClamp(f,0,1))*0.55+st.pulse*0.35).toFixed(3));
      floor.style.setProperty("--x",st.L+"px");floor.style.setProperty("--w",w+"px");
      floor.style.setProperty("--y",(ab.t+ab.h-8)+"px");
      floor.style.setProperty("--fo",(0.18+slClamp(f,0,1)*0.22+st.pulse*0.4).toFixed(3));
      SLPOS[key]={L:st.L,R:st.R};
    }

    function settle(){
      var t=box(btns[activeIdx()]);
      st.L=t.l;st.R=t.r;st.vL=st.vR=0;st.cx=(t.l+t.r)/2;st.focus=1;st.pulse=0;st.tilt=0;
      st.hL=t.l;st.hR=t.r;st.op=0;
      write();
    }

    function step(now){
      var dt=Math.min(SL.DT_MAX,(now-st.last)/1000||1/60);st.last=now;
      var t=box(btns[activeIdx()]);
      /* 앞서는 모서리가 더 단단해서 알약이 늘었다가 뒤따라오는 모서리가 따라잡습니다 */
      var goingRight=t.l>st.L;
      var kLead=goingRight?SL.PILL_K_LEAD:SL.PILL_K_TRAIL, kTrail=goingRight?SL.PILL_K_TRAIL:SL.PILL_K_LEAD;
      st.kL=slLerp(st.kL,goingRight?kTrail:kLead,1-Math.exp(-SL.PILL_K_RATE*dt));
      st.kR=slLerp(st.kR,goingRight?kLead:kTrail,1-Math.exp(-SL.PILL_K_RATE*dt));
      function spring(x,v,target,k,c){var a=k*(target-x)-c*v;v+=a*dt;x+=v*dt;return[x,v]}
      var cL=2*Math.sqrt(st.kL),cR=2*Math.sqrt(st.kR);
      var oL=spring(st.L,st.vL,t.l,st.kL,cL);st.L=oL[0];st.vL=oL[1];
      var oR=spring(st.R,st.vR,t.r,st.kR,cR);st.R=oR[0];st.vR=oR[1];

      var hb=st.hover>=0?box(btns[st.hover]):{l:st.hL,r:st.hR};
      var h1=spring(st.hL,st.hvL,hb.l,SL.HOVER_K,SL.HOVER_C);st.hL=h1[0];st.hvL=h1[1];
      var h2=spring(st.hR,st.hvR,hb.r,SL.HOVER_K,SL.HOVER_C);st.hR=h2[0];st.hvR=h2[1];
      var want=(st.hover>=0&&st.hover!==activeIdx())?1:0;
      var o=spring(st.op,st.opv,want,SL.FADE_K,SL.FADE_C);st.op=o[0];st.opv=o[1];

      var speed=Math.abs(st.vL)+Math.abs(st.vR);
      var ft=speed>SL.SPEED_THIN?SL.FOCUS_THIN:1;
      var fo=spring(st.focus,st.fv,ft,SL.FOCUS_K,SL.FOCUS_C);
      var prev=st.focus;st.focus=slClamp(fo[0],0,SL.FOCUS_MAX);st.fv=fo[1];
      if(st.armed&&prev<SL.BLOOM&&st.focus>=SL.BLOOM){st.pulse=1;st.armed=false}
      if(st.focus<SL.REARM)st.armed=true;
      st.pulse*=Math.pow(SL.PULSE_DECAY,dt);

      var mid=(st.L+st.R)/2;
      var cxPrev=st.cx;
      st.cx=slLerp(st.cx,mid,1-Math.exp(-SL.FOLLOW_RATE*dt));
      var lag=mid-st.cx;
      st.tilt=slLerp(st.tilt,slClamp(lag*SL.TILT,-SL.TILT_MAX,SL.TILT_MAX),1-Math.exp(-SL.TILT_RATE*dt));
      void cxPrev;
      write();

      var still=speed<0.4&&Math.abs(st.op-want)<0.004&&Math.abs(st.focus-1)<0.004&&st.pulse<0.004
        &&Math.abs(st.hL-hb.l)<0.4&&Math.abs(mid-st.cx)<0.4;
      if(still){st.raf=0;return}
      st.raf=requestAnimationFrame(step);
    }
    function kick(){
      if(slReduced()){settle();return}
      if(st.raf)return;
      st.last=performance.now();st.raf=requestAnimationFrame(step);
    }

    btns.forEach(function(b,i){
      b.addEventListener("pointerenter",function(){st.hover=i;kick()});
      b.addEventListener("focus",function(){st.hover=i;kick()});
      b.addEventListener("click",function(){setTimeout(kick,0)});
    });
    bar.addEventListener("pointerleave",function(){st.hover=-1;kick()});
    bar.addEventListener("focusout",function(){st.hover=-1;kick()});
    /* 글꼴이 늦게 오거나 창이 바뀌면 자리를 다시 잽니다 */
    addEventListener("resize",function(){if(bar.isConnected)settle()});
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){if(bar.isConnected&&!st.raf)settle()});
    write();
    if(Math.abs(st.L-a.l)>0.5||Math.abs(st.R-a.r)>0.5){kick()}else{settle()}
  });
}


/* ===== 목록: 업종별 ===== */
const G=Object.groupBy(C,c=>c.ind),names=['',...Object.keys(G).sort((a,b)=>a.localeCompare(b,'ko'))],last=a=>a.length?a[a.length-1]:null;
/* 직전 분기와 비교. 직전 분기가 적자면 비율 대신 말로 적음 */
const chg=(v,p)=>v==null||p==null?'':p>0?(v<=0?'적자 전환':pct((v/p-1)*100)):v>0?'흑자 전환':'적자 지속';
/* ---- 지금 주가: 보이는 종목만 10초마다 ---- */
const Q={},quote=c=>{const q=Q[c];return q?q.price.toLocaleString()+'원'+(q.rate==null?'':`<small style="color:var(--${q.rate<0?'dn':q.rate>0?'up':'mute'})">${pct(q.rate)}</small>`):'-'};
const ask=async K=>{if(API)for(let i=0;i<K.length;i+=100)Object.assign(Q,await fetch(API+'/api/prices?codes='+K.slice(i,i+100)).then(r=>r.ok?r.json():{}).catch(()=>({})))};
async function live(){const E=()=>[...document.querySelectorAll('[data-p]')].filter(e=>e.offsetParent);if(document.hidden||!API)return;await ask([...new Set(E().map(e=>e.dataset.p))]);E().forEach(e=>{if(Q[e.dataset.p])e.innerHTML=quote(e.dataset.p)})}
setInterval(live,1e4);$('thp').innerHTML=API?'주가':'주가<small>테스트용 가상</small>';
const SORT={rev:c=>c.n[0],op:c=>c.n[4]},FK={};
$('inds').innerHTML=names.map(n=>`<button type="button" data-n="${esc(n)}">${esc(n)||'전체'}</button>`).join('');
$('inds').onclick=e=>{const b=e.target.closest('button');if(b){indi=b.dataset.n;max=100;list()}};
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{mkt=b.dataset.m;max=100;list()});
document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{const s=b.dataset.sort;dir=s==sort?-dir:s=='err'?1:-1;sort=s;list()});
$('more').onclick=()=>{max+=100;list()};
const by=(f,d)=>(a,b)=>{const x=f(a),y=f(b);return x==null?1:y==null?-1:(x-y)*d};
const arrow=(q,k,d)=>document.querySelectorAll(`[data-${q}]`).forEach(b=>b.closest('th').setAttribute('aria-sort',b.dataset[q]!=k?'none':d>0?'ascending':'descending'));
function list(){const w=location.hash=='#watch',L=(w?C.filter(c=>watch[c.code]):G[indi]||C).filter(c=>w||!mkt||c.mkt==mkt).sort(by(SORT[sort],dir));
 $('vh').textContent=w?'마이 페이지':'종목별 데이터';$('seg').hidden=$('indbox').hidden=w;$('bell1').hidden=!w;$('lay').style.display=w?'block':'';arrow('sort',sort,dir);
 [...$('inds').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.n==indi));document.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m==mkt));
 /* 값 옆에 (전분기 대비) 를 한 줄로. 주가는 백엔드가 없으면 상세 차트와 같은 테스트용 가상 주가의 마지막 값 */
 const ud=(v,p)=>v==null||p==null?'':v>p?'up':v<p?'dn':'',cell=(v,p,amt)=>{const t=amt?dw(v,p):chg(v,p);return`<td><div class="cell num">${won(v)}${t?`<small class="${ud(v,p)}">(${t})</small>`:''}</div>`};
 const px=c=>{if(API)return quote(c.code);const P=FK[c.code]||(FK[c.code]=fakePrices(c.code)),a=P.at(-1)[1],r=(a/P.at(-2)[1]-1)*100;return a.toLocaleString()+'원'+`<small class="${r>0?'up':r<0?'dn':''}">${pct(r)}</small>`};
 $('rows').innerHTML=L.slice(0,max).map(c=>`<tr class="row" data-c="${c.code}"><td><div class="cell co"><i>${esc(c.name[0])}</i><a class="nm" href="#${c.code}">${esc(c.name)}</a></div><td><div class="cell num"${API?` data-p="${c.code}"`:''}>${px(c)}</div>${cell(c.n[0],last(c.ra))}${cell(c.n[4],last(c.oa),1)}<td><div class="cell" style="padding-block:2px"><button type="button" class="wstar" data-w="${c.code}" aria-pressed="${!!watch[c.code]}" aria-label="${esc(c.name)} 관심 종목">${watch[c.code]?'★':'☆'}</button></div></tr>`).join('');
 $('tb').hidden=!L.length;$('none').hidden=!!L.length;$('none').textContent=w?'저장된 관심 종목이 없습니다. 종목 옆 ☆를 눌러 추가해 보세요.':'이 조건에 맞는 종목이 없습니다. 다른 업종이나 시장을 선택해 보세요.';$('vsub').hidden=!w;$('more').hidden=L.length<=max;live()}
$('rows').onclick=e=>{const w=e.target.closest('[data-w]'),r=e.target.closest('tr');if(w){toggleWatch(w.dataset.w);list()}else if(r)location.hash=r.dataset.c};
/* ===== 검색 ===== */
function wire(inp,box){const form=inp.closest('form');let L=[],at=0;
 const paint=()=>{const q=inp.value.trim();form.classList.toggle('has',!!q);box.innerHTML=L.length?L.map((c,i)=>`<button type="button" tabindex="-1" role="option" id="sugo${i}" class="${i==at?'hl':''}" aria-selected="${i==at}" data-c="${c.code}"><span>${esc(c.name)}</span><em>${esc(c.ind)}</em></button>`).join(''):'<div class="none">찾는 종목이 없습니다. 종목명이나 6자리 종목코드로 다시 검색해 보세요.</div>';box.classList.toggle('on',!!q);inp.setAttribute('aria-expanded',!!q);L.length&&q?inp.setAttribute('aria-activedescendant','sugo'+at):inp.removeAttribute('aria-activedescendant');const h=box.querySelector('.hl');if(h)h.scrollIntoView({block:'nearest'})};
 const close=()=>{box.classList.remove('on');inp.setAttribute('aria-expanded',false);inp.removeAttribute('aria-activedescendant')},go=c=>{if(!c)return;inp.value='';form.classList.remove('has');close();inp.blur();location.hash=c.code};
 inp.oninput=()=>{const q=inp.value.trim().toLowerCase(),r=c=>{const n=c.name.toLowerCase();return n==q||c.code==q?0:n.startsWith(q)||c.code.startsWith(q)?1:n.includes(q)?2:9};L=q?C.map(c=>[r(c),c]).filter(x=>x[0]<9).sort((a,b)=>a[0]-b[0]).slice(0,30).map(x=>x[1]):[];at=0;paint();$('sugStatus').textContent=q?(L.length?`검색 결과 ${L.length}개. 위아래 화살표로 고르고 Enter로 이동합니다.`:'찾는 종목이 없습니다. 종목명이나 6자리 종목코드로 다시 검색해 보세요.'):''};
 inp.onkeydown=e=>{if(e.isComposing)return;const k={ArrowDown:1,ArrowUp:-1}[e.key];if(k){e.preventDefault();at=Math.max(0,Math.min(L.length-1,at+k));paint()}else if(e.key=='Escape')close()};
 form.onsubmit=e=>{e.preventDefault();go(L[at])};form.querySelector('[data-clear]').onclick=()=>{inp.value='';inp.oninput();inp.focus()};
 box.onpointerdown=e=>e.preventDefault();box.onclick=e=>{const b=e.target.closest('[data-c]');if(b)go(BY[b.dataset.c])};inp.onblur=close;inp.onfocus=()=>inp.value&&paint()}
wire($('srchInput'),$('sug'));
$('msearch').onclick=()=>{location.hash='';setTimeout(()=>$('srchInput').focus(),60)};
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>location.hash=b.dataset.go);
/* ---- 그래프 ---- */
const key=(id,S)=>$(id).innerHTML=S.map(s=>`<span><i style="border-color:${s.c};${s.dash?'border-top-style:dashed':''}"></i>${esc(s.n)}</span>`).join('');
function step(r){r=r||1;const p=10**Math.floor(Math.log10(r/4)),m=r/4/p;return(m>5?10:m>2?5:m>1?2:1)*p}
function line(id,x,S,fmt,o2={}){const el=$(id);el.innerHTML='<svg tabindex="0" role="img"></svg><div class="tip" hidden></div>';const s=el.firstChild;s.setAttribute('aria-label',S.map(k=>k.n).join(', ')+' 꺾은선 그래프. 화살표 키로 분기별 값을 볼 수 있습니다.');let X;
 const draw=()=>{const W=s.clientWidth,H=s.clientHeight,L=60,R=14,T=12,Bt=28;if(!W)return;
  const all=S.flatMap(k=>k.v).concat(o2.range||[]).filter(v=>v!=null);let lo=Math.min(...all),hi=Math.max(...all);const st=step(hi-lo||Math.abs(hi));lo=Math.floor(lo/st)*st;hi=Math.ceil(hi/st)*st;if(hi==lo)hi+=st;
  const jo=!o2.unit&&hi>=1e4,tick=v=>(jo?v/1e4:v).toLocaleString('ko-KR',{maximumFractionDigits:2})+(o2.unit||(jo?'조':''));
  X=i=>L+(W-L-R)*i/(x.length-1);const Y=v=>T+(H-T-Bt)*(hi-v)/(hi-lo);let o='';
  for(let i=0;i<=Math.round((hi-lo)/st);i++){const v=lo+i*st,z=Math.abs(v)<st/9;o+=`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${z?'#38466f':'#151c33'}"/><text x="${L-8}" y="${Y(v)+5}" text-anchor="end">${tick(z?0:v)}</text>`}
  x.forEach((q,i)=>{const s=x.length<9;if(s||q[5]=='1'&&(W>420||q[3]%2==0))o+=`<text x="${X(i)}" y="${H-6}" text-anchor="${s&&i==x.length-1?'end':'middle'}">${s?q.slice(2,4)+'.'+q[5]+'분기':q.slice(0,4)}</text>`});
  if(o2.range){const i=x.length-1;o+=`<line x1="${X(i)}" x2="${X(i)}" y1="${Y(o2.range[0])}" y2="${Y(o2.range[1])}" stroke="${B}" stroke-width="8" stroke-linecap="round" opacity=".25"/>`}
  S.forEach(k=>{const e=k.v.findLastIndex(v=>v!=null),b=k.v.findIndex(v=>v!=null);if(e<0)return;let d='',pen=0;k.v.forEach((v,i)=>{if(v==null){pen=0;return}d+=(pen?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1);pen=1});
   if(k.fill&&lo<=0&&!k.v.slice(b,e).includes(null))o+=`<path d="${d}L${X(e)} ${Y(Math.min(hi,0))}L${X(b)} ${Y(Math.min(hi,0))}Z" fill="${k.c}" opacity=".13"/>`;
   o+=`<path d="${d}" fill="none" stroke="${k.c}" stroke-width="2.5" stroke-linejoin="round" ${k.dash?'stroke-dasharray="5 4"':''}/><circle cx="${X(e)}" cy="${Y(k.v[e])}" r="4.5" fill="${k.c}" stroke="var(--card)" stroke-width="2"/>`});
  s.innerHTML=o+`<line class="h" y1="${T}" y2="${H-Bt}" stroke="var(--mute2)" visibility="hidden"/>`};
 hover(s,el.lastChild,x,()=>X,i=>[[qn(x[i])],...S.filter(k=>k.v[i]!=null).map(k=>[k.n,fmt(k.v[i]),k.c])]);draws[id]=draw;draw()}
function hover(s,tip,x,gx,rows){let at=x.length-1;const show=i=>{at=i=Math.max(0,Math.min(x.length-1,i));const X=gx(),h=s.querySelector('.h');h.setAttribute('x1',X(i));h.setAttribute('x2',X(i));h.setAttribute('visibility','visible');
  tip.replaceChildren(...rows(i).map(([n,v,c])=>{const d=document.createElement('div');if(c){const m=document.createElement('i');m.style.borderColor=c;d.append(m)}if(v!=null){const b=document.createElement('b');b.textContent=v;d.append(b)}d.append(n);return d}));tip.hidden=false;
  const w=tip.offsetWidth,W=s.clientWidth;tip.style.left=Math.max(0,Math.min(W-w,X(i)>W/2?X(i)-w-12:X(i)+12))+'px'};
 const hide=()=>{tip.hidden=true;s.querySelector('.h')?.setAttribute('visibility','hidden')};
 s.onpointermove=s.onpointerdown=e=>{const X=gx(),p=e.clientX-s.getBoundingClientRect().left;show(Math.round((p-X(0))/(X(1)-X(0))))};s.onpointerleave=hide;s.onblur=hide;s.onfocus=()=>s.matches(':focus-visible')&&show(at);
 s.onkeydown=e=>{const k={ArrowLeft:-1,ArrowRight:1}[e.key];if(k){e.preventDefault();show(at+k)}}}

/* ---- 기간 단추 ---- */
const SPAN=[['6개월',2],['1년',4],['3년',12],['전체',99]];
function spans(id,on,f){$(id).innerHTML=SPAN.map(([n])=>`<button type="button">${n}</button>`).join('');[...$(id).children].forEach((b,i)=>b.onclick=()=>{[...$(id).children].forEach((x,k)=>x.setAttribute('aria-pressed',k==i));f(SPAN[i][1])});$(id).children[on].click()}

/* ---- 발표일: 예측 → 잠정실적 → 정기보고서 ---- */
const DAY=864e5,qend=q=>Date.UTC(+q.slice(0,4),q[5]*3,0),md=t=>{const d=new Date(t);return d.getUTCMonth()+1+'.'+d.getUTCDate()},ymd=t=>{const d=new Date(t);return d.getUTCFullYear()+'년 '+(d.getUTCMonth()+1)+'월 '+d.getUTCDate()+'일'};
/* 다음 발표일은 작년 같은 분기에 걸린 날수로 짐작 */
const next=c=>{const i=D.rq.length-4,g=c.first[i]??c.rep[i];return g==null?null:qend(D.fq)+g*DAY};
/* 주가 차트. 가장 최근에 실적이 나온 분기(지금은 2026년 3분기)의 세 시점을 주가 선 위에 찍고,
   점에 커서를 올리면 그때의 수치를 보여 줌. 주가가 없으면 가로선 위에 점만 찍음 */
/* 테스트용 가상 주가: 백엔드 주가가 없을 때만 씀. 종목코드로 씨앗을 정해 늘 같은 모양이 나옴 */
function fakePrices(code){let s=+code||1;const r=()=>(s=(s*1103515245+12345)%2147483648)/2147483648,g=()=>Math.sqrt(-2*Math.log(r()||1e-9))*Math.cos(2*Math.PI*r()),P=[];
 let p=5000+Math.floor(r()*95)*1000;for(let t=Date.UTC(2021,0,4);t<=Date.now();t+=DAY){const w=new Date(t).getUTCDay();if(w&&w<6){p*=1+.0003+.015*g();P.push([t,Math.max(10,Math.round(p/10)*10)])}}return P}
const EV={f:'Nostra 예측 발표',p:'잠정 실적 발표',r:'실제 실적 발표'};
function days(c,n,P,fake){const el=$('c1'),t1=Date.now(),t0=n>90?(P.length?P[0][0]:Date.parse(D.asofs[0])):t1-n*91.3*DAY,i=D.rq.length-1,q=D.rq[i],E=[];
 E.push({k:'f',t:Date.parse(D.asofs[i]),v:[['예측 매출',c.rp[i]],['예측 영업이익',c.op[i]]]});
 if(c.first[i]!=null)E.push({k:'p',t:qend(q)+c.first[i]*DAY,v:[]});
 if(c.rep[i]!=null)E.push({k:'r',t:qend(q)+c.rep[i]*DAY,v:[['매출',c.ra[i]],['영업이익',c.oa[i]]]});
 P=P.filter(p=>p[0]>=t0);
 el.innerHTML='<svg role="img"></svg><div class="tip" hidden></div>';const s=el.firstChild,tip=el.lastChild;let X,at,on=[];
 s.setAttribute('aria-label',(P.length?c.name+(fake?' 테스트용 가상 주가. ':' 주가. '):'')+E.map(e=>`${qn(q)} ${EV[e.k]} ${ymd(e.t)}`+e.v.map(([k,v])=>`, ${k} ${won(v)}`).join('')).join('. '));
 const draw=()=>{const W=s.clientWidth,H=s.clientHeight,L=P.length?74:14,Rt=14,T=58,Bt=34;if(!W)return;X=t=>L+(W-L-Rt)*(t-t0)/(t1-t0);
  const v=P.map(p=>p[1]),st=step(Math.max(...v)-Math.min(...v)||1),lo=Math.floor(Math.min(...v)/st)*st,hi=Math.ceil(Math.max(...v)/st)*st;
  const Y=v=>T+(H-T-Bt)*(hi-v)/(hi-lo||1);at=t=>{if(!P.length)return(T+H-Bt)/2;const k=P.findIndex(p=>p[0]>=t);if(k<0)return Y(P.at(-1)[1]);if(!k)return Y(P[0][1]);const[a,b]=[P[k-1],P[k]];return Y(a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0]))};let o='',dots='';
  if(P.length)for(let v=lo;v<=hi;v+=st)o+=`<line x1="${L}" x2="${W-Rt}" y1="${Y(v)}" y2="${Y(v)}" stroke="#151c33"/><text x="${L-8}" y="${Y(v)+5}" text-anchor="end">${v.toLocaleString()}</text>`;
  /* 아래 날짜 눈금: 기간이 길수록 성기게 */
  const g=t1-t0,mstep=g<220*DAY?1:g<400*DAY?3:g<1200*DAY?6:12,d0=new Date(t0);
  for(let d=new Date(Date.UTC(d0.getUTCFullYear(),d0.getUTCMonth()+1,1));+d<=t1;d=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1))){const m=d.getUTCMonth();if(m%mstep)continue;
   o+=`<text x="${X(+d)}" y="${H-8}" text-anchor="middle">${mstep==12||!m?d.getUTCFullYear()+'년':m+1+'월'}</text>`}
  o+=P.length?`<path d="${P.map((p,i)=>(i?'L':'M')+X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join('')}" fill="none" stroke="${B}" stroke-width="2"/>`:`<line x1="${L}" x2="${W-Rt}" y1="${at()}" y2="${at()}" stroke="#38466f"/><text x="${L}" y="${T-34}">주가를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</text>`;
  if(P.length&&fake)o+=`<text x="${L}" y="${T-34}">테스트용 가상 주가</text>`;
  on=E.filter(e=>e.t>=t0&&e.t<=t1);
  /* 예상치 발표부터 실제 실적 발표까지(아직이면 오늘까지) 위에서 아래까지 반투명 파랑으로 채움 */
  let band='';const ef=E.find(e=>e.k=='f'),er=E.find(e=>e.k=='r');
  if(ef){const b0=Math.max(ef.t,t0),b1=Math.min(er?er.t:t1,t1);if(b1>b0){const x0=X(b0),x1=X(b1);
   band=`<rect x="${x0}" y="${T}" width="${x1-x0}" height="${H-T-Bt}" fill="${A}" opacity=".24"/>`;
   if(x1-x0>84)o+=`<text x="${(x0+x1)/2}" y="${T+20}" text-anchor="middle" style="fill:var(--text)">${qn(q)}</text>`}}
  /* 점마다 이름표: 가까우면 두 줄로 엇갈려 겹치지 않게 */
  let lx=-1e9,row=0;
  on.forEach(e=>{const x=X(e.t);o+=`<line x1="${x}" x2="${x}" y1="${T}" y2="${H-Bt}" stroke="var(--line2)" stroke-dasharray="3 4"/>`;
   row=x-lx<92?1-row:0;lx=x;const tx=Math.min(W-Rt-34,Math.max(L+34,x));
   o+=`<text x="${tx}" y="${row?T-28:T-10}" text-anchor="middle" style="fill:var(--text);font-size:13px">${{f:'Nostra 예측',p:'잠정 실적',r:'실제 실적'}[e.k]}</text>`;
   dots+=`<circle cx="${x}" cy="${at(e.t)}" r="${n>90?5:6.5}" ${e.k=='f'?`fill="${A}" stroke="var(--card)" stroke-width="2"`:e.k=='p'?`fill="var(--card)" stroke="${A}" stroke-width="2.5"`:'fill="var(--mute2)" stroke="var(--card)" stroke-width="2"'}/>`});
  o=band+o;
  s.innerHTML=o+dots+`<line class="h" y1="${T}" y2="${H-Bt}" stroke="var(--mute2)" visibility="hidden"/>`};
 const price=t=>{const p=P.findLast(p=>p[0]<=t)||P[0];return p?p[1].toLocaleString()+'원'+(fake?' (가상)':''):null};
 s.onpointermove=s.onpointerdown=e=>{const x=e.clientX-s.getBoundingClientRect().left,t=t0+(x-X(t0))/(X(t1)-X(t0))*(t1-t0),h=s.querySelector('.h');if(t<t0||t>t1)return s.onpointerleave();
  /* 점 근처(12px)면 그 시점의 수치, 아니면 그날 주가 */
  const ev=on.map(e=>[e,Math.abs(X(e.t)-x)]).filter(([,d])=>d<=12).sort((a,b)=>a[1]-b[1])[0]?.[0],p=P.findLast(p=>p[0]<=t);let hx=x,L;
  if(ev){hx=X(ev.t);L=[`<b>${EV[ev.k]}</b>`,ymd(ev.t),...ev.v.map(([k,v])=>`${k} <b>${won(v)}</b>`),P.length&&`주가 ${price(ev.t)}`]}
  else if(p)L=[`<b>${p[1].toLocaleString()}원</b>${fake?' (가상)':''} ${ymd(p[0])}`];
  else return s.onpointerleave();
  h.setAttribute('x1',hx);h.setAttribute('x2',hx);h.setAttribute('visibility','visible');
  tip.innerHTML=L.filter(Boolean).map(x=>`<div>${x}</div>`).join('');tip.hidden=false;
  const w=tip.offsetWidth;tip.style.left=Math.max(0,Math.min(s.clientWidth-w,hx>s.clientWidth/2?hx-w-12:hx+12))+'px'};
 s.onpointerleave=()=>{tip.hidden=true;s.querySelector('.h')?.setAttribute('visibility','hidden')};draws.c1=draw;draw()}

/* ---- 막대: 매출과 영업이익, 점과 선: 예측. 세 분기가 보이고 옆으로 밀면 지난 분기 ---- */
function bars(c){const el=$('c2'),R=[...D.rq,D.fq].map((q,i)=>({q,v:[[c.ra[i],c.rp[i]],[c.oa[i],c.op[i]]]})),end=R.at(-1);end.v=[[null,c.n[0]],[null,c.n[4]]];
 while(R.length>3&&R[0].v.flat().every(v=>v==null))R.shift();let W0=0;
 const C2=[A,'#b9a8ff'],draw=()=>{const V=el.clientWidth;if(!V||V==W0)return;W0=V;const w=V/3,W=w*R.length,H=380,T=14,Bt=78,all=R.flatMap(r=>r.v.flat()).filter(v=>v!=null),hi=Math.max(0,...all),lo=Math.min(0,...all),Y=v=>T+(H-T-Bt)*(hi-v)/(hi-lo||1),b=w*.24,X=(i,k)=>w*(i+.5)+(k?1:-1)*(b/2+3);
  let o=`<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#38466f"/>`,dots='';
  R.forEach((r,i)=>r.v.forEach(([a,p],k)=>{const v=a??(r==end?p:null),x=X(i,k);if(v==null)return;
   o+=`<rect x="${x-b/2}" width="${b}" y="${Math.min(Y(0),Y(v))}" height="${Math.max(1,Math.abs(Y(v)-Y(0)))}" rx="4" fill="${C2[k]}" ${a==null?`fill-opacity=".12" stroke="${C2[k]}" stroke-dasharray="5 4"`:'opacity=".8"'}/>`}));
  [0,1].forEach(k=>{let d='';R.forEach((r,i)=>{const p=r.v[k][1];if(p==null)return;d+=(d&&R[i-1].v[k][1]!=null?'L':'M')+X(i,k)+' '+Y(p);dots+=`<circle cx="${X(i,k)}" cy="${Y(p)}" r="5.5" fill="${B}" stroke="var(--card)" stroke-width="2"/>`});o+=`<path d="${d}" fill="none" stroke="${B}" stroke-width="2" ${k?'stroke-dasharray="5 4"':''}/>`});
  const s=V<600;R.forEach((r,i)=>{o+=`<text x="${w*(i+.5)}" y="${H-54}" text-anchor="middle" style="fill:var(--text)">${s?r.q.slice(2,4)+'.'+r.q[5]+'분기':qn(r.q)}</text>`;
   r.v.forEach(([a,p],k)=>{const v=a??p;if(v!=null)o+=`<text x="${w*(i+.5)}" y="${H-30+k*22}" text-anchor="middle">${s?won(v):(k?'영업이익 ':'매출 ')+won(v)+(a==null?' 예측':p==null?'':` (예측 ${won(p)})`)}</text>`})});
  el.innerHTML=`<svg width="${W}" height="${H}" role="img" aria-label="${R.slice(-5).map(r=>`${qn(r.q)} 매출 ${won(r.v[0][0])}, 예측 ${won(r.v[0][1])}, 영업이익 ${won(r.v[1][0])}, 예측 ${won(r.v[1][1])}`).join('. ')}">${o+dots}</svg>`;el.scrollLeft=W};
 draws.c2=draw;draw()}

/* ---- 대체데이터 하나로 매출 증가율을 맞혀 본 성적: 앞선 분기들로만 식을 세우고 다음 분기를 맞힘 ---- */
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
function fit(c,v){const P=c.yoy.map((y,i)=>[v[i],y]).filter(([a,b])=>a!=null&&b!=null),E=[];
 for(let i=8;i<P.length;i++){const T=P.slice(0,i),mx=avg(T.map(t=>t[0])),my=avg(T.map(t=>t[1])),sx=T.reduce((s,t)=>s+(t[0]-mx)**2,0),b=sx?T.reduce((s,t)=>s+(t[0]-mx)*(t[1]-my),0)/sx:0,h=my+b*(P[i][0]-mx);E.push([(h>0)==(P[i][1]>0),Math.abs(h-P[i][1])])}
 return E.length<8?{n:0}:{n:E.length,hit:E.filter(e=>e[0]).length/E.length*100,err:E.map(e=>e[1]).sort((a,b)=>a-b)[E.length>>1]}}
function spark(v){const P=v.slice(-12),o=P.filter(x=>x!=null),lo=Math.min(...o),hi=Math.max(...o);let d='';P.forEach((x,i)=>{if(x!=null)d+=(d?'L':'M')+(2+i*96/11).toFixed(1)+' '+(28-(x-lo)/(hi-lo||1)*24).toFixed(1)});return`<svg width="100" height="32" aria-hidden="true"><path d="${d}" fill="none" stroke="${A}" stroke-width="2"/></svg>`}
let altk='hit',altd=-1,ALT=[];
function alts(){ALT.sort(by(a=>a[altk],altd));arrow('alt',altk,altd);
 $('alts').innerHTML=ALT.map((a,i)=>`<tr class="row" data-i="${i}"><td><div class="cell"><button type="button" class="nm">${esc(a.name)}</button></div><td><div class="cell num">${pct(a.now)}</div><td><div class="cell num">${a.n?Math.round(a.hit)+'%':'-'}</div><td><div class="cell num">${a.n?a.err.toFixed(1)+'%p':'-'}</div><td><div class="cell">${spark(a.v)}</div></tr>`).join('')}
document.querySelectorAll('[data-alt]').forEach(b=>b.onclick=()=>{const k=b.dataset.alt;altd=k==altk?-altd:k=='err'?1:-1;altk=k;alts()});
$('alts').onclick=e=>{const r=e.target.closest('tr');if(r)openAlt(ALT[r.dataset.i])};

/* ---- 대체데이터 팝업 ---- */
const SRC=[[/ 값$/,'한국은행 생산자물가에서 이 품목의 값입니다.'],[/수출 단가$/,'관세청 수출 통계에서 무게당 수출 금액입니다.'],[/수출액$/,'관세청 수출 통계에서 이 품목의 수출 금액입니다.'],[/ (생산|출하)$/,'통계청이 조사한 이 업종 공장들의 생산·출하량입니다.'],[/ 매출$/,'통계청이 조사한 이 업종 전체의 매출입니다.'],[/./,'정부가 공개하는 통계입니다.']];
function openAlt(a){const c=cur;let n=12;const on={rev:true,op:false};$('altname').textContent=a.name;
 $('altwhat').textContent=SRC.find(x=>x[0].test(a.name))[1]+' 작년 같은 분기보다 몇 % 변했는지 보여드립니다.';
 const k=a.v.findLastIndex(v=>v!=null),v=a.v[k],p=a.v[k-1];$('altnow').textContent=`${qn(D.qs[k])}${D.qs[k]==D.fq?'(지금까지 나온 달)':''}에 작년보다 ${Math.abs(v)}% ${v<0?'줄었습니다':'늘었습니다'}.`+(p==null?'':` 앞 분기(${pct(p)})보다 ${v>p?'높아졌습니다':v<p?'낮아졌습니다':'그대로입니다'}.`);
 $('altfit').textContent=a.n?`이 자료만으로 과거 ${a.n}개 분기의 매출을 맞혀 보니, 늘지 줄지를 ${Math.round(a.hit)}% 맞혔습니다.`:'비교할 분기가 부족합니다.';
 const show=()=>{const f=Math.max(0,D.qs.length-1-n),x=D.qs.slice(f),S=[{n:a.name,c:B,v:a.v.slice(f)}];if(on.rev)S.unshift({n:'매출',c:A,v:c.yoy.slice(f),fill:1});key('k6',S);line('c6',x,S,pct,{unit:'%'});
  const g=Math.max(0,D.rq.length-n);$('opbox').hidden=!on.op;if(on.op)line('c7',D.rq.slice(g),[{n:'영업이익',c:A,v:c.oa.slice(g),fill:1}],won);else delete draws.c7};
 /* 체크한 실적만 대체데이터와 함께 그림: 매출액은 같은 그래프에, 영업이익은 바로 아래 그래프에 */
 const opOK=c.oa.some(v=>v!=null);if(!opOK)on.op=false;
 $('vs').querySelectorAll('input').forEach(i=>{i.checked=on[i.value];i.onchange=()=>{on[i.value]=i.checked;show()}});$('vs').querySelector('[value=op]').closest('label').hidden=!opOK;
 $('alt').showModal();spans('r2',2,m=>{n=m;show()})}
$('alt').onclose=()=>{delete draws.c6;delete draws.c7};
document.querySelectorAll('dialog').forEach(d=>d.onclick=e=>{if(e.target==d||e.target.closest('[data-close]'))d.close()});

/* ---- 알림 설정 ---- */
let noti={};try{noti=JSON.parse(localStorage.getItem('nostra.noti')||'{}')||{}}catch(e){}
$('noti').querySelectorAll('input').forEach(i=>{i.checked=!!noti[i.value];i.onchange=()=>{noti[i.value]=i.checked;try{localStorage.setItem('nostra.noti',JSON.stringify(noti))}catch(e){}}});
$('bell1').onclick=$('bell2').onclick=()=>$('noti').showModal();

/* ===== 종목 화면 ===== */
/* 예측이 작년 같은 분기보다 늘지 줄지를 맞힌 비율 */
/* 영업이익 오차율: 분기마다 |예측-실제| 를 그 분기 매출로 나눈 값의 평균 (업종별 표의 영업이익 오차와 같은 방식) */
const opErr=c=>{const E=[];c.op.forEach((p,i)=>{const a=c.oa[i],s=c.ra[i];if(p!=null&&a!=null&&s>0)E.push(Math.abs(p-a)/s*100)});return E.length?avg(E):null};
const rate=H=>H.length?Math.round(H.filter(Boolean).length/H.length*100)+'%':'-';
function company(c){cur=c;Object.keys(draws).forEach(k=>k!='c0'&&delete draws[k]);$('alt').close();
 const off=D.qs.indexOf(D.rq[0]),rh=[],oh=[];
 c.rp.forEach((p,i)=>{const a=c.ra[i],y=c.yoy[off+i];if(p!=null&&a!=null&&y!=null)rh.push(p>a/(1+y/100)==y>0)});
 c.op.forEach((p,i)=>{const a=c.oa[i],l=c.oa[i-4];if(p==null||a==null)return;if(l!=null)oh.push(p>l==a>l)});
 $('code').textContent=c.code+' · '+c.ind;$('name').textContent=c.name;star();$('price').href='https://finance.naver.com/item/main.naver?code='+c.code;
 $('badge').hidden=c.prob==null;$('badge').textContent=c.prob>=50?'증가 가능성 높음':'증가 가능성 낮음';$('badge').title=`작년 같은 분기 대비 매출 증가 확률 ${c.prob}%`;
 const oe=opErr(c),qoq=(v,p,amt)=>{const t=amt?dw(v,p):chg(v,p);return t?` <small class="qoq ${v>p?'up':v<p?'dn':''}" title="전분기 대비"><span class="sr">전분기 대비 </span>${t}</small>`:''};
 /* 상단 요약: 다음 분기 예측을 가장 크게, 오차율·적중률·증가 확률은 보조 정보로 */
 const big=(t,v,q)=>`<div><span>${t}</span><strong>${won(v)}</strong>${q}</div>`,sub=(t,v)=>`<div><dt>${t}</dt><dd>${v}</dd></div>`,pr=v=>v==null?'-':v;
 $('kpi').innerHTML=`<div class="kpi-main"><small>${D.fq[5]}분기 예측</small><div class="kpi-big">${big('매출',c.n[0],qoq(c.n[0],last(c.ra)))}${big('영업이익',c.n[4],qoq(c.n[4],last(c.oa),1))}</div></div><dl class="kpi-sub">`
  +sub('오차율',`매출 ${c.err==null?'-':c.err.toFixed(1)+'%'} · 영업이익 ${oe==null?'-':'매출 대비 '+oe.toFixed(1)+'%'}`)
  +sub('적중률 <span class="hint" title="지난 분기들에서 작년보다 늘지 줄지를 맞힌 비율">ⓘ</span>',`매출 ${pr(rate(rh))} · 영업이익 ${pr(rate(oh))}`)
  +sub('<span title="작년 같은 분기 대비">매출 증가 확률</span>',c.prob==null?'-':c.prob+'%')+`</dl>`;
 const e=next(c);$('nx').textContent=e?'다음 발표 예상 '+ymd(e):'';$('p1').hidden=!c.rep.some(v=>v!=null);
 const chart=(P,fake)=>{$('c1').style.height=P.length?'':'190px';spans('r1',0,n=>days(c,n,P,fake))};
 /* 주가가 늦게 오면 날짜부터 보여 주고, 오면 다시 그림 */
 const b=$('price');delete b.dataset.p;b.textContent='주가 보기 ↗';const late=setTimeout(()=>cur==c&&chart([]),700);
 Promise.all([API?fetch(API+'/api/prices/'+c.code).then(r=>r.ok?r.json():[]).catch(()=>[]):[],ask([c.code])]).then(([P])=>{clearTimeout(late);if(cur!=c)return;P=P.map(([d,v])=>[Date.parse(d),v]);const fake=!P.length;if(fake)P=fakePrices(c.code);const q=Q[c.code];if(q){P.push([Date.now(),q.price]);b.dataset.p=c.code;b.innerHTML=quote(c.code)}chart(P,fake)});
 $('p2').hidden=!c.ra.length;if(!$('p2').hidden)bars(c);
 ALT=c.s.map(i=>{const[name,v]=D.s[i];return{name,v,now:v.findLast(x=>x!=null),...fit(c,v)}});$('p4').hidden=!ALT.length;alts();
 const now=Date.now(),L=G[c.ind].filter(x=>x!=c).map(x=>[x,next(x)]).filter(x=>x[1]>now).sort((a,b)=>a[1]-b[1]).slice(0,5);$('p5').hidden=!L.length;
 $('peers').innerHTML=L.map(([x,t])=>`<tr class="row" data-c="${x.code}"><td><div class="cell co"><i>${esc(x.name[0])}</i><a class="nm" href="#${x.code}">${esc(x.name)}</a></div><td><div class="cell num">${md(t)}<small>D-${Math.ceil((t-now)/DAY)}</small></div><td><div class="cell num">${x.err==null?'-':x.err.toFixed(1)+'%'}</div><td><div class="cell num">${(e=>e==null?'-':e.toFixed(1)+'%')(opErr(x))}</div></tr>`).join('')}
$('peers').onclick=e=>{const r=e.target.closest('tr');if(r)location.hash=r.dataset.c};
function star(){const on=!!watch[cur.code];$('w2').textContent=on?'★':'☆';$('w2').setAttribute('aria-pressed',on)}
$('w2').onclick=()=>{toggleWatch(cur.code);star()};
$('pageBack').onclick=()=>{location.hash=cur?'list':''};
function route(){const h=location.hash.slice(1),c=BY[h],l=h=='list'||h=='watch',p=h=='checkout';document.body.classList.toggle('browsing',!!c||l||p);$('vlist').hidden=!l;$('vco').hidden=!c;$('vpay').hidden=!p;$('pageNav').hidden=!c&&!l&&!p;
 [['mhome',!h],['mtrig',!!c||h=='list'],['mwatch',h=='watch'],['mpay',p]].forEach(([i,on])=>on?$(i).setAttribute('aria-current','page'):$(i).removeAttribute('aria-current'));
 if(c){company(c)}else{cur=null;if(l){list();initSpotlight($('vlist'));dispatchEvent(new Event('resize'));$('inds').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'center',inline:'center'})}}
 const t=h=='pricing'&&$(h);t?t.scrollIntoView():scrollTo({top:0,behavior:'instant'});
 /* 화면마다 탭 제목을 바꾸고, 첫 로딩이 아니면 새 화면 제목으로 포커스를 옮겨 스크린리더에 알립니다 */
 document.title=(c?c.name:h=='list'?'종목별 데이터':h=='watch'?'마이 페이지':p?'요금제':'')+(c||l||p?' · ':'')+'Nostra';
 const f=c?$('name'):l?$('vh'):p?$('payTitle'):null;if(routed&&f)f.focus({preventScroll:true});routed=1}
let routed=0;
/* 첫 화면 카드 */
// 홈 서비스 소개: 보이는 순간 한 번만 나타나고(ease-out), 단계는 화면 가운데에 온 것이 켜집니다
{const R=slReduced(),ab=$('about');ab.classList.add('anim');
 $('cnt3').textContent=C.length.toLocaleString();$('svN').textContent=D.s.length.toLocaleString();
 $('svChips').innerHTML=[...new Set(D.s.map(x=>x[0]))].filter((_,i)=>i%37==0).slice(0,7).map((n,i)=>`<span style="--i:${i}">${esc(n)}</span>`).join('');
 const c=BY['005930']||C[0],L=D.rq.length-1,er=(f,a)=>Math.abs(f-a)/Math.abs(a)*100;
 $('svFc').innerHTML=`<p class="sv-t">예측 예시 · ${esc(c.name)} ${qn(D.fq)}</p><div class="sv-big"><div><small>예측 매출</small><strong>${won(c.n[0])}</strong></div></div><div class="sv-prob"><small>작년 대비 매출 증가 확률</small><div class="sv-bar"><i style="--w:${Math.round(c.prob)}%"></i></div><b>${Math.round(c.prob)}%</b></div>`;
 const E=C.map(x=>x.rp?.[L]!=null&&x.ra?.[L]?er(x.rp[L],x.ra[L]):null).filter(x=>x!=null).sort((p,q)=>p-q),md=E[E.length>>1],f=c.rp[L],r=c.ra[L],mx=Math.max(f,r);
 $('svCk').innerHTML=`<p class="sv-t">검증 예시 · ${esc(c.name)} ${qn(D.rq[L])}</p><div class="sv-cmp"><div class="sv-g"><div><span>Nostra 예측</span><div class="sv-bar f"><i style="--w:${f/mx*100}%"></i></div><b>${won(f)}</b></div><div><span>실제 실적</span><div class="sv-bar a"><i style="--w:${r/mx*100}%"></i></div><b>${won(r)}</b></div></div></div><p class="sv-note">매출 오차 ${er(f,r).toFixed(1)}%</p>`;
 const cnt=(el,v)=>{if(R){el.textContent=v.toLocaleString();return}const t0=performance.now(),go=t=>{const k=Math.min(1,(t-t0)/900),e=1-Math.pow(1-k,3);el.textContent=Math.round(v*e).toLocaleString();k<1&&requestAnimationFrame(go)};requestAnimationFrame(go)};
 const nums={stC:C.length,stS:D.s.length,stQ:D.rq.length};
 const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;e.target.classList.add('in');io.unobserve(e.target);const b=e.target.querySelector('[data-count]');b&&cnt(b,nums[b.id])}),{rootMargin:'0px 0px -12% 0px'});
 ab.querySelectorAll('.rv,.step,.story-vis').forEach(x=>io.observe(x));
 const steps=[...ab.querySelectorAll('.step')],ps=[...ab.querySelectorAll('.sv-p')];
 const pick=i=>{steps.forEach((x,j)=>x.classList.toggle('on',j==i));ps.forEach((x,j)=>x.classList.toggle('on',j==i))};
 const so=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&pick(+e.target.dataset.s)),{rootMargin:matchMedia('(max-width:900px)').matches?'-62% 0px -28% 0px':'-45% 0px -45% 0px'});
 steps.forEach(x=>so.observe(x));
 const bar=$('story');let q=0;const prog=()=>{q=0;const r=bar.getBoundingClientRect(),h=innerHeight*.5,k=Math.min(1,Math.max(0,(h-r.top)/r.height));$('sline').style.transform=`scaleY(${k.toFixed(3)})`};
 addEventListener('scroll',()=>{q||(q=requestAnimationFrame(prog))},{passive:true});prog()}
$('cnt').textContent=$('cnt2').textContent=C.length.toLocaleString();$('foot').textContent=`자료 DART·한국은행·통계청·관세청${API?'·키움증권':''} | 기준일 ${D.asof} | 과거 예측은 당시 자료로 다시 계산한 값입니다. 투자 권유가 아닙니다.`;
{const v=document.querySelector('.stage-bg');if(v&&slReduced()){v.removeAttribute('autoplay');v.pause()}}
paintCount();initBeam(document);addEventListener('hashchange',route);route();
const ro=new ResizeObserver(()=>Object.values(draws).forEach(f=>f()));ro.observe(document.querySelector('main'));ro.observe($('vco'));
