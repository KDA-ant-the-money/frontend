var tt;function toast(m){var t=document.getElementById("toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(function(){t.classList.remove("on")},2600)}
document.getElementById("sub").onclick=function(){openLogin()};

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
const n1=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:Math.abs(v)<10?1:0}),won=v=>v==null?'-':Math.abs(v)>=1e4?(v/1e4).toLocaleString('ko-KR',{maximumFractionDigits:1})+'조 원':n1(v)+'억 원',pct=v=>v==null?'-':(v>0?'+':'')+v.toFixed(1)+'%',qn=q=>q.slice(0,4)+'년 '+q[5]+'분기',up=c=>c.n[3]>0?(c.n[0]/c.n[3]-1)*100:null;
let cur=null,indi='',mkt='',sort='rev',dir=-1,max=100;const draws={};
let watch={};try{watch=JSON.parse(localStorage.getItem('nostra.watch.real')||'{}')||{}}catch(e){}
function toggleWatch(c){if(watch[c])delete watch[c];else watch[c]=true;try{localStorage.setItem('nostra.watch.real',JSON.stringify(watch))}catch(e){}paintCount();toast(watch[c]?'관심 종목에 담았습니다.':'관심 종목에서 뺐습니다.')}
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

/* ---- 액체 버튼 컨트롤러 ----
   원본 프롬프트는 WebGL2 레이마칭 하이트필드 셰이더지만, 이 파일은 단일 HTML 아티팩트라
   같은 운동 상수를 CSS 레이어 위에서 다시 구현했습니다.
   HOVER_RATE 6 / FOLLOW_RATE 7 로 포인터를 쫓고, 지나간 자리에 0.075초 간격으로 고리를 남기고,
   누르면 0.25초 뒤부터 0.16초 간격으로 파문 세 겹이 퍼집니다. */
var LQ={HOVER_RATE:6,FOLLOW_RATE:7,WAKE_STEP:75,WAKE_GAP:4,WAVES:3,WAVE_DELAY:250,WAVE_GAP:160};
function initLiquid(root){
  if(slReduced())return;
  [].forEach.call((root||document).querySelectorAll(".btn:not(.ghost)"),function(b){
    if(b.dataset.lq)return;
    b.dataset.lq="1";
    /* 글자를 반사 레이어 위로 올립니다 */
    var lab=document.createElement("span");lab.className="lq-label";
    while(b.firstChild)lab.appendChild(b.firstChild);
    b.appendChild(lab);
    var sw=document.createElement("span");sw.className="lq-swell";
    var bu=document.createElement("span");bu.className="lq-bulge";
    var wk=document.createElement("span");wk.className="lq-wake";
    var sg=document.createElement("span");sg.className="lq-surge";
    /* 아래에서 위로: 느린 너울 → 포인터 부풂 → 지나간 자리 → 클릭 솟음 */
    b.insertBefore(sw,lab);b.insertBefore(bu,lab);b.insertBefore(wk,lab);b.insertBefore(sg,lab);

    var tx=0,ty=0,x=0,y=0,h=0,th=0,raf=0,last=0,lastWake=0,lwx=0,lwy=0;
    function step(t){
      var dt=Math.min(0.04,(t-(last||t))/1000);last=t;
      x=slLerp(x,tx,1-Math.exp(-LQ.FOLLOW_RATE*dt));
      y=slLerp(y,ty,1-Math.exp(-LQ.FOLLOW_RATE*dt));
      h=slLerp(h,th,1-Math.exp(-LQ.HOVER_RATE*dt));
      bu.style.setProperty("--bx",x.toFixed(1)+"px");
      bu.style.setProperty("--by",y.toFixed(1)+"px");
      bu.style.setProperty("--bh",h.toFixed(3));
      /* 다 가라앉으면 프레임 루프를 멈춥니다 */
      if(th<0.01&&h<0.01){raf=0;last=0;return}
      raf=requestAnimationFrame(step);
    }
    function wake(){
      if(wk.childElementCount>=14)wk.removeChild(wk.firstChild);
      var r=document.createElement("i");r.className="lq-ring";
      r.style.left=tx+"px";r.style.top=ty+"px";
      r.addEventListener("animationend",function(){if(r.parentNode)wk.removeChild(r)});
      wk.appendChild(r);
    }
    b.addEventListener("pointermove",function(e){
      var r=b.getBoundingClientRect();tx=e.clientX-r.left;ty=e.clientY-r.top;
      var now=performance.now();
      if(now-lastWake>LQ.WAKE_STEP&&Math.abs(tx-lwx)+Math.abs(ty-lwy)>LQ.WAKE_GAP){
        lastWake=now;lwx=tx;lwy=ty;wake();
      }
      if(!raf)raf=requestAnimationFrame(step);
    });
    b.addEventListener("pointerenter",function(e){
      var r=b.getBoundingClientRect();x=tx=e.clientX-r.left;y=ty=e.clientY-r.top;th=1;
      if(!raf)raf=requestAnimationFrame(step);
    });
    b.addEventListener("pointerleave",function(){th=0;if(!raf)raf=requestAnimationFrame(step)});
    b.addEventListener("pointerdown",function(e){
      var r=b.getBoundingClientRect(),cx=e.clientX-r.left,cy=e.clientY-r.top;
      sg.style.setProperty("--cx",cx+"px");sg.style.setProperty("--cy",cy+"px");
      sg.classList.remove("on");void sg.offsetWidth;sg.classList.add("on");
      for(var i=0;i<LQ.WAVES;i++){
        (function(i){setTimeout(function(){
          var w=document.createElement("i");w.className="lq-wave";
          w.style.left=cx+"px";w.style.top=cy+"px";
          w.style.opacity=String(1-i*0.28);
          w.addEventListener("animationend",function(){if(w.parentNode)wk.removeChild(w)});
          wk.appendChild(w);
        },LQ.WAVE_DELAY+i*LQ.WAVE_GAP)})(i);
      }
    });
  });
}

var SLPOS={};
function initSpotlight(root){
  [].forEach.call((root||document).querySelectorAll(".flt, .seg, .navtabs"),function(bar){
    if(bar.dataset.sl)return;
    bar.dataset.sl="1";
    if(bar.classList.contains("navtabs"))bar.dataset.slItems=":scope > .menu > .mtrig, :scope > a";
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
      beam.style.setProperty("--y",(ab.t-(bar.classList.contains("navtabs")?64:124))+"px");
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

var R=[["종이·목재",26,5.9,"3.0%p",1],["운송",27,7.0,"4.0%p",1],["식품",71,8.2,"4.1%p",1],["자동차·부품",96,8.2,"3.2%p",1],["gap","오차가 큰 업종"],["전자장비","",21.7,"",0],["기계·장비","",21.8,"",0],["미디어·엔터","",23.2,"",0],["반도체·디스플레이 장비","",36.2,"",0]];
document.querySelector("#rec tbody").innerHTML=R.map(function(r){
  if(r[0]=="gap")return '<tr class="gap"><td colspan="4">'+r[1]+'</td></tr>';
  return '<tr class="'+(r[4]?'':'w')+'"><td>'+r[0]+'</td><td>'+(r[1]||"")+'</td><td><div class="m"><i style="width:'+(r[2]*2.4)+'px"></i>'+r[2].toFixed(1)+'%</div></td><td>'+(r[3]||"")+'</td></tr>'}).join("");
var mtrig=document.getElementById("mtrig"),mdrop=document.getElementById("mdrop");
function closeMenu(){mdrop.classList.remove("on");mtrig.setAttribute("aria-expanded","false")}
mtrig.onclick=function(e){e.stopPropagation();var on=mdrop.classList.toggle("on");mtrig.setAttribute("aria-expanded",on)};
document.addEventListener("click",closeMenu);
document.addEventListener("keydown",function(e){if(e.key==="Escape")closeMenu()});
mdrop.onclick=function(e){e.stopPropagation()};

/* ===== 목록: 업종별 ===== */
const G=Object.groupBy(C,c=>c.ind),names=['',...Object.keys(G).sort((a,b)=>a.localeCompare(b,'ko'))],last=a=>a.length?a[a.length-1]:null;
/* 직전 분기와 비교. 직전 분기가 적자면 비율 대신 말로 적음 */
const chg=(v,p)=>v==null||p==null?'':p>0?(v<=0?'적자 전환':pct((v/p-1)*100)):v>0?'흑자 전환':'적자 지속';
/* ---- 지금 주가: 보이는 종목만 10초마다 ---- */
const Q={},quote=c=>{const q=Q[c];return q?q.price.toLocaleString()+'원'+(q.rate==null?'':`<small style="color:var(--${q.rate<0?'dn':q.rate>0?'up':'mute'})">${pct(q.rate)}</small>`):'-'};
const ask=async K=>{if(API)for(let i=0;i<K.length;i+=100)Object.assign(Q,await fetch(API+'/api/prices?codes='+K.slice(i,i+100)).then(r=>r.ok?r.json():{}).catch(()=>({})))};
async function live(){const E=()=>[...document.querySelectorAll('[data-p]')].filter(e=>e.offsetParent);if(document.hidden||!API)return;await ask([...new Set(E().map(e=>e.dataset.p))]);E().forEach(e=>{if(Q[e.dataset.p])e.innerHTML=quote(e.dataset.p)})}
setInterval(live,1e4);$('thp').hidden=!API;
const SORT={rev:c=>c.n[0],op:c=>c.n[4],err:c=>c.err};
$('inds').innerHTML=names.map(n=>`<button type="button" data-n="${esc(n)}">${esc(n)||'전체'}</button>`).join('');
$('inds').onclick=e=>{const b=e.target.closest('button');if(b){indi=b.dataset.n;max=100;list()}};
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{mkt=b.dataset.m;max=100;list()});
document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{const s=b.dataset.sort;dir=s==sort?-dir:s=='err'?1:-1;sort=s;list()});
$('more').onclick=()=>{max+=100;list()};
const by=(f,d)=>(a,b)=>{const x=f(a),y=f(b);return x==null?1:y==null?-1:(x-y)*d};
const arrow=(q,k,d)=>document.querySelectorAll(`[data-${q}]`).forEach(b=>b.closest('th').setAttribute('aria-sort',b.dataset[q]!=k?'none':d>0?'ascending':'descending'));
function list(){const w=location.hash=='#watch',L=(w?C.filter(c=>watch[c.code]):G[indi]||C).filter(c=>w||!mkt||c.mkt==mkt).sort(by(SORT[sort],dir));
 $('vh').textContent=w?'관심 종목':D.fq[5]+'분기 실적 미리보기';$('seg').hidden=$('inds').hidden=w;$('bell1').hidden=!w;$('lay').style.display=w?'block':'';arrow('sort',sort,dir);
 [...$('inds').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.n==indi));document.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m==mkt));
 const cell=(v,p)=>`<td><div class="cell num">${won(v)}<small>${chg(v,p)}</small></div>`;
 $('rows').innerHTML=L.slice(0,max).map(c=>`<tr class="row" data-c="${c.code}"><td><div class="cell co"><i>${esc(c.name[0])}</i><a class="nm" href="#${c.code}">${esc(c.name)}</a></div>${API?`<td><div class="cell num" data-p="${c.code}">${quote(c.code)}</div>`:''}${cell(c.n[0],last(c.ra))}${cell(c.n[4],last(c.oa))}<td><div class="cell num">${c.err==null?'-':c.err.toFixed(1)+'%'}</div><td><div class="cell" style="padding-block:2px"><button type="button" class="wstar" data-w="${c.code}" aria-pressed="${!!watch[c.code]}" aria-label="${esc(c.name)} 관심 종목">${watch[c.code]?'★':'☆'}</button></div></tr>`).join('');
 $('tb').hidden=!L.length;$('none').hidden=!!L.length;$('more').hidden=L.length<=max;live()}
$('rows').onclick=e=>{const w=e.target.closest('[data-w]'),r=e.target.closest('tr');if(w){toggleWatch(w.dataset.w);list()}else if(r)location.hash=r.dataset.c};
/* ===== 검색 ===== */
function wire(inp,box){const form=inp.closest('form');let L=[],at=0;
 const paint=()=>{const q=inp.value.trim();form.classList.toggle('has',!!q);box.innerHTML=L.length?L.map((c,i)=>`<button type="button" tabindex="-1" role="option" class="${i==at?'hl':''}" aria-selected="${i==at}" data-c="${c.code}"><span>${esc(c.name)}</span><em>${esc(c.ind)}</em></button>`).join(''):'<div class="none">찾는 종목이 없습니다.</div>';box.classList.toggle('on',!!q);inp.setAttribute('aria-expanded',!!q);const h=box.querySelector('.hl');if(h)h.scrollIntoView({block:'nearest'})};
 const close=()=>{box.classList.remove('on');inp.setAttribute('aria-expanded',false)},go=c=>{if(!c)return;inp.value='';form.classList.remove('has');close();inp.blur();location.hash=c.code};
 inp.oninput=()=>{const q=inp.value.trim().toLowerCase(),r=c=>{const n=c.name.toLowerCase();return n==q||c.code==q?0:n.startsWith(q)||c.code.startsWith(q)?1:n.includes(q)?2:9};L=q?C.map(c=>[r(c),c]).filter(x=>x[0]<9).sort((a,b)=>a[0]-b[0]).slice(0,30).map(x=>x[1]):[];at=0;paint()};
 inp.onkeydown=e=>{if(e.isComposing)return;const k={ArrowDown:1,ArrowUp:-1}[e.key];if(k){e.preventDefault();at=Math.max(0,Math.min(L.length-1,at+k));paint()}else if(e.key=='Escape')close()};
 form.onsubmit=e=>{e.preventDefault();go(L[at])};form.querySelector('[data-clear]').onclick=()=>{inp.value='';inp.oninput();inp.focus()};
 box.onpointerdown=e=>e.preventDefault();box.onclick=e=>{const b=e.target.closest('[data-c]');if(b)go(BY[b.dataset.c])};inp.onblur=close;inp.onfocus=()=>inp.value&&paint()}
wire($('srchInput'),$('sug'));wire($('navInput'),$('navSug'));
$('msearch').onclick=()=>{location.hash='';setTimeout(()=>$('srchInput').focus(),60)};
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>location.hash=b.dataset.go);
document.querySelectorAll('[data-mkt]').forEach(b=>b.onclick=()=>{closeMenu();mkt=b.dataset.mkt;if(location.hash=='#list')list();else location.hash='list'});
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
const SPAN=[['6M',2],['1Y',4],['3Y',12],['ALL',99]];
function spans(id,on,f){$(id).innerHTML=SPAN.map(([n])=>`<button type="button">${n}</button>`).join('');[...$(id).children].forEach((b,i)=>b.onclick=()=>{[...$(id).children].forEach((x,k)=>x.setAttribute('aria-pressed',k==i));f(SPAN[i][1])});$(id).children[on].click()}

/* ---- 발표일: 예측 → 잠정실적 → 정기보고서 ---- */
const DAY=864e5,qend=q=>Date.UTC(+q.slice(0,4),q[5]*3,0),md=t=>{const d=new Date(t);return d.getUTCMonth()+1+'.'+d.getUTCDate()},ymd=t=>{const d=new Date(t);return d.getUTCFullYear()+'년 '+(d.getUTCMonth()+1)+'월 '+d.getUTCDate()+'일'};
/* 다음 발표일은 작년 같은 분기에 걸린 날수로 짐작 */
const next=c=>{const i=D.rq.length-4,g=c.first[i]??c.rep[i];return g==null?null:qend(D.fq)+g*DAY};
/* 주가 선 위에 예측일과 발표일을 찍음. 주가 파일이 없으면 날짜만 */
function days(c,n,P){const el=$('c1'),t1=Date.now(),t0=Math.max(Date.parse(D.asofs[0]),n>90?0:t1-n*91.3*DAY),R=[];
 D.rq.forEach((q,i)=>{if(c.rep[i]!=null)R.push({q,a:Date.parse(D.asofs[i]),f:c.first[i]==null?null:qend(q)+c.first[i]*DAY,r:qend(q)+c.rep[i]*DAY})});
 R.push({q:D.fq,a:Date.parse(D.asof)});P=P.filter(p=>p[0]>=t0);
 el.innerHTML='<svg role="img"></svg><div class="tip" hidden></div>';const s=el.firstChild,tip=el.lastChild;let X;
 s.setAttribute('aria-label',R.filter(r=>(r.f??r.r??t1)>t0).map(r=>`${qn(r.q)} 예측 ${ymd(r.a)}`+(r.r?`, 발표 ${ymd(r.f??r.r)}`:'')).join('. '));
 const draw=()=>{const W=s.clientWidth,H=s.clientHeight,L=P.length?74:14,Rt=14,T=34,Bt=52;if(!W)return;X=t=>L+(W-L-Rt)*(t-t0)/(t1-t0);
  const v=P.map(p=>p[1]),st=step(Math.max(...v)-Math.min(...v)||1),lo=Math.floor(Math.min(...v)/st)*st,hi=Math.ceil(Math.max(...v)/st)*st;
  const Y=v=>T+(H-T-Bt)*(hi-v)/(hi-lo||1),at=t=>{if(!P.length)return(T+H-Bt)/2;const k=P.findIndex(p=>p[0]>=t);if(k<0)return Y(P.at(-1)[1]);if(!k)return Y(P[0][1]);const[a,b]=[P[k-1],P[k]];return Y(a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0]))};let o='',dots='';
  if(P.length)for(let v=lo;v<=hi;v+=st)o+=`<line x1="${L}" x2="${W-Rt}" y1="${Y(v)}" y2="${Y(v)}" stroke="#151c33"/><text x="${L-8}" y="${Y(v)+5}" text-anchor="end">${v.toLocaleString()}</text>`;
  R.forEach(r=>{const e=r.f??r.r??t1;if(e<=t0)return;const x=X(Math.max(r.a,t0)),w=X(e)-x,m=x+w/2;
   o+=`<rect x="${x}" y="${T}" width="${Math.max(w,2)}" height="${H-T-Bt}" fill="${A}" opacity="${r.r?.2:.1}"/>`;
   if(w>74)o+=`<text x="${m}" y="${T-12}" text-anchor="middle" style="fill:var(--text)">${r.r?Math.round((e-r.a)/DAY)+'일 먼저':'발표 전'}</text><text x="${m}" y="${H-8}" text-anchor="middle">${qn(r.q)}</text>`;else if(r.q[5]=='1')o+=`<text x="${m}" y="${H-8}" text-anchor="middle">${r.q.slice(0,4)}</text>`;
   const dot=(t,k)=>{if(t&&t>=t0)dots+=`<circle cx="${X(t)}" cy="${at(t)}" r="${n>90?4:6}" ${k}/>`+(w>74&&t!=r.r||w>74&&!r.f?`<text x="${X(t)}" y="${H-30}" text-anchor="middle">${md(t)}</text>`:'')};
   dot(r.r,'fill="var(--mute2)"');dot(r.f,`fill="var(--card)" stroke="${A}" stroke-width="2.5"`);dot(r.a,`fill="${A}" stroke="var(--card)" stroke-width="2"`)});
  o+=P.length?`<path d="${P.map((p,i)=>(i?'L':'M')+X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join('')}" fill="none" stroke="${B}" stroke-width="2"/>`:`<line x1="${L}" x2="${W-Rt}" y1="${at()}" y2="${at()}" stroke="#38466f"/>`;
  s.innerHTML=o+dots+`<line class="h" y1="${T}" y2="${H-Bt}" stroke="var(--mute2)" visibility="hidden"/>`};
 s.onpointermove=s.onpointerdown=e=>{const x=e.clientX-s.getBoundingClientRect().left,t=t0+(x-X(t0))/(X(t1)-X(t0))*(t1-t0),r=R.findLast(r=>r.a<=t),p=P.findLast(p=>p[0]<=t),h=s.querySelector('.h');if(t<t0||t>t1)return s.onpointerleave();
  h.setAttribute('x1',x);h.setAttribute('x2',x);h.setAttribute('visibility','visible');
  tip.innerHTML=[p&&`<b>${p[1].toLocaleString()}원</b> ${ymd(p[0])}`,r&&qn(r.q)+' 예측 '+ymd(r.a),r?.f&&'잠정실적 '+ymd(r.f),r?.r&&'정기보고서 '+ymd(r.r)].filter(Boolean).map(x=>`<div>${x}</div>`).join('');tip.hidden=false;
  const w=tip.offsetWidth;tip.style.left=Math.max(0,Math.min(s.clientWidth-w,x>s.clientWidth/2?x-w-12:x+12))+'px'};
 s.onpointerleave=()=>{tip.hidden=true;s.querySelector('.h').setAttribute('visibility','hidden')};draws.c1=draw;draw()}

/* ---- 막대: 매출과 영업이익, 점과 선: 예측. 세 분기가 보이고 옆으로 밀면 지난 분기 ---- */
function bars(c){const el=$('c2'),R=[...D.rq,D.fq].map((q,i)=>({q,v:[[c.ra[i],c.rp[i]],[c.oa[i],c.op[i]]]})),end=R.at(-1);end.v=[[null,c.n[0]],[null,c.n[4]]];
 while(R.length>3&&R[0].v.flat().every(v=>v==null))R.shift();let W0=0;
 const C2=[A,'#e0b36a'],draw=()=>{const V=el.clientWidth;if(!V||V==W0)return;W0=V;const w=V/3,W=w*R.length,H=380,T=14,Bt=78,all=R.flatMap(r=>r.v.flat()).filter(v=>v!=null),hi=Math.max(0,...all),lo=Math.min(0,...all),Y=v=>T+(H-T-Bt)*(hi-v)/(hi-lo||1),b=w*.24,X=(i,k)=>w*(i+.5)+(k?1:-1)*(b/2+3);
  let o=`<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#38466f"/>`,dots='';
  R.forEach((r,i)=>r.v.forEach(([a,p],k)=>{const v=a??(r==end?p:null),x=X(i,k);if(v==null)return;
   o+=`<rect x="${x-b/2}" width="${b}" y="${Math.min(Y(0),Y(v))}" height="${Math.max(1,Math.abs(Y(v)-Y(0)))}" rx="4" fill="${C2[k]}" ${a==null?`fill-opacity=".12" stroke="${C2[k]}" stroke-dasharray="5 4"`:'opacity=".8"'}/>`}));
  [0,1].forEach(k=>{let d='';R.forEach((r,i)=>{const p=r.v[k][1];if(p==null)return;d+=(d&&R[i-1].v[k][1]!=null?'L':'M')+X(i,k)+' '+Y(p);dots+=`<circle cx="${X(i,k)}" cy="${Y(p)}" r="5.5" fill="${B}" stroke="var(--card)" stroke-width="2"/>`});o+=`<path d="${d}" fill="none" stroke="${B}" stroke-width="2" ${k?'stroke-dasharray="5 4"':''}/>`});
  const s=V<600;R.forEach((r,i)=>{o+=`<text x="${w*(i+.5)}" y="${H-54}" text-anchor="middle" style="fill:var(--text)">${s?r.q.slice(2,4)+'.'+r.q[5]+'분기':qn(r.q)}</text>`;
   r.v.forEach(([a,p],k)=>{const v=a??p;if(v!=null)o+=`<text x="${w*(i+.5)}" y="${H-30+k*22}" text-anchor="middle">${s?won(v):(k?'영업이익 ':'매출 ')+won(v)+(a==null?' 예상':p==null?'':` (예측 ${won(p)})`)}</text>`})});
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
function openAlt(a){const c=cur;let n=12,vs='rev';$('altname').textContent=a.name;
 $('altwhat').textContent=SRC.find(x=>x[0].test(a.name))[1]+' 작년 같은 분기보다 몇 % 변했는지 보여드립니다.';
 const k=a.v.findLastIndex(v=>v!=null),v=a.v[k],p=a.v[k-1];$('altnow').textContent=`${qn(D.qs[k])}${D.qs[k]==D.fq?'(지금까지 나온 달)':''}에 작년보다 ${Math.abs(v)}% ${v<0?'줄었습니다':'늘었습니다'}.`+(p==null?'':` 앞 분기(${pct(p)})보다 ${v>p?'높아졌습니다':v<p?'낮아졌습니다':'그대로입니다'}.`);
 $('altfit').textContent=a.n?`이 자료만으로 과거 ${a.n}개 분기의 매출을 맞혀 보니, 늘지 줄지를 ${Math.round(a.hit)}% 맞혔습니다.`:'비교할 분기가 부족합니다.';
 const show=()=>{const f=Math.max(0,D.qs.length-1-n),x=D.qs.slice(f),S=[{n:a.name,c:B,v:a.v.slice(f)}];if(vs=='rev')S.unshift({n:'매출',c:A,v:c.yoy.slice(f),fill:1});key('k6',S);line('c6',x,S,pct,{unit:'%'});
  $('vs').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v==vs));const g=Math.max(0,D.rq.length-n);$('opbox').hidden=vs!='op';if(vs=='op')line('c7',D.rq.slice(g),[{n:'영업이익',c:A,v:c.oa.slice(g),fill:1}],won);else delete draws.c7};
 $('vs').onclick=e=>{const b=e.target.closest('button');if(b){vs=b.dataset.v;show()}};$('vs').children[1].hidden=!c.oa.some(v=>v!=null);
 $('alt').showModal();spans('r2',2,m=>{n=m;show()})}
$('alt').onclose=()=>{delete draws.c6;delete draws.c7};
document.querySelectorAll('dialog').forEach(d=>d.onclick=e=>{if(e.target==d||e.target.closest('[data-close]'))d.close()});

/* ---- 알림 설정 ---- */
let noti={};try{noti=JSON.parse(localStorage.getItem('nostra.noti')||'{}')||{}}catch(e){}
$('noti').querySelectorAll('input').forEach(i=>{i.checked=!!noti[i.value];i.onchange=()=>{noti[i.value]=i.checked;try{localStorage.setItem('nostra.noti',JSON.stringify(noti))}catch(e){}}});
$('bell1').onclick=$('bell2').onclick=()=>$('noti').showModal();

/* ===== 종목 화면 ===== */
/* 예측이 작년 같은 분기보다 늘지 줄지를 맞힌 비율 */
const rate=H=>H.length?Math.round(H.filter(Boolean).length/H.length*100)+'%':'-';
function company(c){cur=c;Object.keys(draws).forEach(k=>k!='c0'&&delete draws[k]);$('alt').close();
 const off=D.qs.indexOf(D.rq[0]),rh=[],oh=[],oe=[];
 c.rp.forEach((p,i)=>{const a=c.ra[i],y=c.yoy[off+i];if(p!=null&&a!=null&&y!=null)rh.push(p>a/(1+y/100)==y>0)});
 c.op.forEach((p,i)=>{const a=c.oa[i],l=c.oa[i-4],s=c.ra[i];if(p==null||a==null)return;if(l!=null)oh.push(p>l==a>l);if(s>0)oe.push(Math.abs(p-a)/s*100)});
 $('code').textContent=c.code+' · '+c.ind;$('name').textContent=c.name;star();$('price').href='https://finance.naver.com/item/main.naver?code='+c.code;
 $('badge').hidden=c.prob==null;$('badge').textContent=c.prob>=50?'High':'Low';$('badge').title=`매출이 작년보다 늘어날 확률 ${c.prob}%`;
 const two=(t,a,b)=>`<div><small>${t}</small><dl><dt>매출</dt><dd>${a}</dd><dt>영업이익</dt><dd>${b}</dd></dl></div>`;
 $('kpi').innerHTML=two(D.fq[5]+'분기 예상',won(c.n[0]),won(c.n[4]))+two('오차율',c.err==null?'-':c.err.toFixed(1)+'%',oe.length?`매출의 ${avg(oe).toFixed(1)}%`:'-')+two('적중률',rate(rh),rate(oh))+`<div><small>매출이 늘어날 확률</small><strong>${c.prob==null?'-':c.prob+'%'}</strong></div>`;
 const e=next(c);$('nx').textContent=e?'다음 발표 예상 '+ymd(e):'';$('p1').hidden=!c.rep.some(v=>v!=null);
 const chart=P=>{$('c1').style.height=P.length?'':'190px';$('t1').textContent=P.length?'주가와 실적 발표일':'실적 발표보다 얼마나 먼저 나왔나';spans('r1',0,n=>days(c,n,P))};
 /* 주가가 늦게 오면 날짜부터 보여 주고, 오면 다시 그림 */
 const b=$('price');delete b.dataset.p;b.textContent='주가 보기';const late=setTimeout(()=>cur==c&&chart([]),700);
 Promise.all([API?fetch(API+'/api/prices/'+c.code).then(r=>r.ok?r.json():[]).catch(()=>[]):[],ask([c.code])]).then(([P])=>{clearTimeout(late);if(cur!=c)return;P=P.map(([d,v])=>[Date.parse(d),v]);const q=Q[c.code];if(q){P.push([Date.now(),q.price]);b.dataset.p=c.code;b.innerHTML=quote(c.code)}chart(P)});
 $('p2').hidden=!c.ra.length;if(!$('p2').hidden)bars(c);
 ALT=c.s.map(i=>{const[name,v]=D.s[i];return{name,v,now:v.findLast(x=>x!=null),...fit(c,v)}});$('p4').hidden=!ALT.length;alts();
 const now=Date.now(),L=G[c.ind].filter(x=>x!=c).map(x=>[x,next(x)]).filter(x=>x[1]>now).sort((a,b)=>a[1]-b[1]).slice(0,5);$('p5').hidden=!L.length;
 $('peers').innerHTML=L.map(([x,t])=>`<tr class="row" data-c="${x.code}"><td><div class="cell co"><i>${esc(x.name[0])}</i><a class="nm" href="#${x.code}">${esc(x.name)}</a></div><td><div class="cell num">${md(t)}<small>D-${Math.ceil((t-now)/DAY)}</small></div><td><div class="cell num">${x.err==null?'-':x.err.toFixed(1)+'%'}</div></tr>`).join('')}
$('peers').onclick=e=>{const r=e.target.closest('tr');if(r)location.hash=r.dataset.c};
function star(){const on=!!watch[cur.code];$('w2').textContent=on?'★':'☆';$('w2').setAttribute('aria-pressed',on)}
$('w2').onclick=()=>{toggleWatch(cur.code);star()};
$('pageBack').onclick=()=>{location.hash=cur?'list':''};
function route(){const h=location.hash.slice(1),c=BY[h],l=h=='list'||h=='watch';document.body.classList.toggle('browsing',!!c||l);$('vlist').hidden=!l;$('vco').hidden=!c;$('pageNav').hidden=!c&&!l;
 $('mtrig').setAttribute('aria-pressed',!!c||h=='list');document.querySelectorAll('.navtabs>a').forEach(a=>a.getAttribute('href')=='#'+h?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 if(c){company(c)}else{cur=null;if(l){list();initSpotlight($('vlist'));dispatchEvent(new Event('resize'));$('inds').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'center',inline:'center'})}}
 const t=(h=='record'||h=='pricing')&&$(h);t?t.scrollIntoView():scrollTo({top:0,behavior:'instant'})}
/* 첫 화면 카드 */
{const c=BY['002310']||C[0];if(c){$('pvb').innerHTML=`<div class="pvh"><div><b>${esc(c.name)}</b><span>${esc(c.ind)}</span></div><span class="qtag" style="font-size:14px">${qn(D.fq)}</span></div><div class="kpi two"><div><small>예상 매출</small><strong>${won(c.n[0])}</strong></div><div><small>작년 대비</small><strong class="up">${pct(up(c))}</strong></div></div><div class="key" id="k0"></div><div class="fig mini" id="c0"></div><a class="btn" style="display:block;text-align:center;margin-top:20px" href="#${c.code}">자세히 보기</a>`;
 const S=[{n:'매출',c:A,v:c.yoy,fill:1}];if(c.s.length)S.push({n:D.s[c.s[0]][0],c:B,v:D.s[c.s[0]][1]});key('k0',S);line('c0',D.qs,S,pct,{unit:'%'})}}
$('cnt').textContent=C.length.toLocaleString();$('foot').textContent=`자료 DART·한국은행·통계청·관세청${API?'·키움증권':''} | 기준일 ${D.asof} | 과거 예측은 재현한 값 | 투자 권유 아님`;
paintCount();initSpotlight(document.querySelector('header'));initLiquid(document);addEventListener('hashchange',route);route();
const ro=new ResizeObserver(()=>Object.values(draws).forEach(f=>f()));ro.observe(document.querySelector('main'));ro.observe($('vco'));
