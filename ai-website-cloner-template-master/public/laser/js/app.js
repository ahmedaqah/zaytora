(function(){
"use strict";
var $=function(s,r){return (r||document).querySelector(s)};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/* وضع خفيف للهواتف: تمرير أصلي، وبلا تأثيرات ثقيلة */
var lite=window.matchMedia("(pointer:coarse)").matches||window.innerWidth<860||(navigator.hardwareConcurrency||8)<=4;
if(lite)document.documentElement.classList.add("lite");
var still=reduce||lite;
var NS="http://www.w3.org/2000/svg";
var clamp=function(v,a,b){return Math.max(a,Math.min(b,v))};
var smooth=function(a,b,x){x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
function store(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}
function el(n,a,p){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e}
function clone(o){return JSON.parse(JSON.stringify(o))}
gsap.registerPlugin(ScrollTrigger);
var A=window.ANIMS;

/* ---------- أزرار التواصل ---------- */
(function(){
  var c=window.CLINIC||{},html="";
  if(c.whatsapp) html+='<a class="btn btn--gold" target="_blank" rel="noopener" href="https://wa.me/'+String(c.whatsapp).replace(/\D/g,"")+'">راسلينا على واتساب</a>';
  if(c.phone) html+='<a class="btn btn--line" href="tel:'+String(c.phone).replace(/[^\d+]/g,"")+'">اتصلي بنا</a>';
  ["contactCta","footCta"].forEach(function(id){$("#"+id).innerHTML=html});
})();

/* ---------- التمرير الناعم ---------- */
var lenis=null;
if(!reduce&&!lite&&window.Lenis){
  lenis=new Lenis({lerp:.09,smoothWheel:true,wheelMultiplier:.95});
  lenis.on("scroll",ScrollTrigger.update);
  gsap.ticker.add(function(t){lenis.raf(t*1000)});
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
function goTo(target,offset){
  if(lenis)lenis.scrollTo(target,{offset:offset||0,duration:1.6,easing:function(t){return 1-Math.pow(1-t,4)}});
  else{var e=typeof target==="string"?$(target):null;if(e)e.scrollIntoView({behavior:"auto"});else if(typeof target==="number")window.scrollTo(0,target)}
}
$$("[data-go]").forEach(function(a){a.addEventListener("click",function(e){
  var h=a.getAttribute("href");if(!h||h.charAt(0)!=="#")return;e.preventDefault();
  if(h==="#top"){goTo(0);return}
  var t=$(h);if(!t)return;
  // نذهب لبطاقة الفصل قبل المسار المثبّت
  var map={"#before":"#ch-before","#during":"#ch-during","#after":"#ch-after"};
  goTo(map[h]?$(map[h]):t,0);
})});

/* ---------- Lottie: أدوات ---------- */
function mount(container,data,o){
  o=o||{};
  return lottie.loadAnimation({container:container,renderer:"svg",loop:!!o.loop,autoplay:!!o.autoplay,animationData:clone(data),rendererSettings:{preserveAspectRatio:o.par||"xMidYMid meet",progressiveLoad:false}});
}
var iconIO=("IntersectionObserver" in window)?new IntersectionObserver(function(es){
  es.forEach(function(e){
    if(!e.isIntersecting)return;
    var host=e.target,an=host._anim;
    if(!an){
      var d=A.icons[host.dataset.icon];if(!d)return;
      an=host._anim=mount(host,d,{loop:true,autoplay:false});host.classList.add("licon");
      if(reduce){an.goToAndStop(120,true);return}
      an.addEventListener("complete",function(){if(lite){an.goToAndStop(219,true);return}an.loop=true;an.playSegments([70,220],true)});
      an.playSegments([0,70],true);
      host.addEventListener("pointerenter",function(){an.playSegments([0,70],true)});
    }else if(!still){an.play()}
  });
},{threshold:.25}):null;
$$("[data-icon]").forEach(function(h){iconIO&&iconIO.observe(h)});

/* ---------- شاشة الافتتاح ---------- */
var fx=null;
function intro(){
  document.body.classList.remove("is-loading");
  $("#loader").classList.add("is-out");
  setTimeout(function(){$("#loader").style.display="none"},1300);
  if(lenis)lenis.start();
  if(!reduce){
    gsap.from(".hero__title .w>span",{yPercent:115,duration:1.3,ease:"expo.out",stagger:.12,delay:.25});
    gsap.from([".hero__lead",".hero__sub"],{opacity:0,y:20,duration:1.1,ease:"power3.out",stagger:.15,delay:.7});
    gsap.from("#luxLottie",{scale:.82,opacity:0,duration:1.8,ease:"expo.out",delay:.1});
  }
  ScrollTrigger.refresh();
}
(function(){
  var seen=store("lc2_seen")==="1";
  var done=false;function finish(){if(done)return;done=true;store("lc2_seen","1");intro()}
  if(reduce){finish();return}
  var lg=mount($("#loaderLottie"),A.logo,{loop:false,autoplay:true});
  lg.setSpeed(seen?2.4:1.5);
  var bar=$(".loader__line i");
  var total=lg.totalFrames;
  lg.addEventListener("enterFrame",function(e){bar.style.transform="scaleX("+clamp(e.currentTime/total,0,1)+")"});
  lg.addEventListener("complete",function(){setTimeout(finish,seen?100:450)});
  setTimeout(finish,7000);
})();

/* ---------- الشريط العلوي: التقدّم والفصل الحالي ---------- */
(function(){
  var beam=$("#beam"),spy=$$("[data-spy]"),secs=$$("[data-phase]"),now=$("#nowLabel");
  var names={before:"قبل الجلسة",during:"أثناء الجلسة",after:"بعد الجلسة",faq:"أسئلة شائعة","":"المقدمة"};
  var last="x";
  function upd(){
    var h=document.documentElement,p=window.scrollY/Math.max(1,h.scrollHeight-h.clientHeight);
    beam.style.transform="scaleX("+clamp(p,0,1)+")";
    var cur="",y=window.innerHeight*.5;
    secs.forEach(function(s){if(s.getBoundingClientRect().top<=y)cur=s.dataset.phase});
    if(cur!==last){last=cur;spy.forEach(function(a){a.classList.toggle("is-on",a.dataset.spy===cur)});now.textContent=names[cur]||""}
  }
  window.addEventListener("scroll",upd,{passive:true});upd();
})();

/* ---------- المؤشر المضيء ---------- */
(function(){
  if(reduce||!window.matchMedia("(hover:hover) and (pointer:fine)").matches)return;
  document.documentElement.classList.add("has-cursor");
  var c=$("#cursor"),dot=$("i",c),ring=$("b",c),x=-100,y=-100,rx=-100,ry=-100;
  window.addEventListener("pointermove",function(e){x=e.clientX;y=e.clientY;
    var hot=e.target.closest&&e.target.closest("a,button,label,input,summary,.chk");c.classList.toggle("is-hot",!!hot)},{passive:true});
  gsap.ticker.add(function(){rx+=(x-rx)*.16;ry+=(y-ry)*.16;
    dot.style.transform="translate("+x+"px,"+y+"px)";ring.style.transform="translate("+rx+"px,"+ry+"px)"});
  // أزرار مغناطيسية
  $$(".btn").forEach(function(b){
    b.addEventListener("pointermove",function(e){var r=b.getBoundingClientRect();
      gsap.to(b,{x:(e.clientX-r.left-r.width/2)*.22,y:(e.clientY-r.top-r.height/2)*.3,duration:.4,ease:"power3"})});
    b.addEventListener("pointerleave",function(){gsap.to(b,{x:0,y:0,duration:.6,ease:"elastic.out(1,.5)"})});
  });
})();

/* ---------- المشهد الأول: الواجهة ← بوابة ← دورة الشعر ---------- */
(function(){
  var stage=$("#stage1"),hero=$("#hero"),copy=$("#heroCopy"),ringEl=$(".hero__ring"),why=$("#why");
  var lux=mount($("#luxLottie"),A.lux,{loop:!reduce,autoplay:!reduce});
  if(reduce)lux.goToAndStop(120,true);
  var canvas=$("#fx");
  if(window.Silk&&!still){fx=window.Silk(canvas);if(fx){fx.start();
    hero.addEventListener("pointermove",function(e){var r=hero.getBoundingClientRect();fx.pointer((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)});
  }}else if(window.Silk){fx=window.Silk(canvas);if(fx)fx.once()}
  if(!fx)hero.style.background="radial-gradient(60% 60% at 50% 40%,#5a0a1c,#1A0105)";
  if(!reduce){
    var qx=gsap.quickTo(ringEl,"x",{duration:1,ease:"power3"}),qy=gsap.quickTo(ringEl,"y",{duration:1,ease:"power3"});
    hero.addEventListener("pointermove",function(e){var r=hero.getBoundingClientRect();qx(((e.clientX-r.left)/r.width-.5)*-30);qy(((e.clientY-r.top)/r.height-.5)*-20)});
  }
  // دورة الشعر
  var cyc=mount($("#cycleLottie"),A.cycle,{loop:false,autoplay:false,par:"xMidYMid slice"});
  var caps=$$(".cap"),dots=$$("#whyDots li"),tag=$("#cycleTag"),tagB=$("b",tag),tagDot=$(".dot",tag);
  var tagInfo=[["Anagen","#6C0012"],["Catagen","#A87A38"],["Telogen","#B9A3A3"],["Anagen","#6C0012"]];
  var capIdx=-1,lastFrame=-1,luxOn=true;
  function setCap(i){
    if(i===capIdx)return;capIdx=i;
    caps.forEach(function(c,k){c.classList.toggle("is-on",k===i)});
    dots.forEach(function(d,k){d.classList.toggle("is-on",k===i)});
    tagB.textContent=tagInfo[i][0];tagDot.style.background=tagInfo[i][1];
  }
  var TOTAL=cyc.totalFrames-1;
  function render(p){
    // 0..0.10 تلاشي الواجهة، 0.06..0.26 فتح البوابة، 0.26..1 دورة الشعر
    var out=smooth(0,.12,p),open=smooth(.07,.27,p);
    gsap.set(copy,{y:-90*out,opacity:1-out});
    gsap.set(ringEl,{scale:1+open*5.5,opacity:1-smooth(.15,.27,p)});
    if(lite){why.style.opacity=open}else why.style.clipPath="circle("+(open*155)+"% at 50% 40%)";
    if(lite&&lux){var on=out<.5;if(on!==luxOn){luxOn=on;on?lux.play():lux.pause()}}
    why.style.visibility=open>0?"visible":"hidden";
    if(fx)fx.dim(open);
    var cp=clamp((p-.27)/.73,0,1),f=Math.round(cp*TOTAL);
    if(f!==lastFrame){lastFrame=f;cyc.goToAndStop(f,true)}
    setCap(f<118?0:f<248?1:f<392?2:3);
  }
  render(0);
  ScrollTrigger.create({trigger:stage,start:"top top",end:"+=460%",pin:true,anticipatePin:1,onUpdate:function(s){render(s.progress)},
    onToggle:function(s){if(fx&&!still){s.isActive||s.progress<.5?fx.start():fx.stop()}}});
  ScrollTrigger.create({trigger:stage,start:"top top",end:"+=460%",onLeave:function(){fx&&fx.stop()},onEnterBack:function(){fx&&!still&&fx.start()}});
})();

/* ---------- جرّبي بنفسكِ: محاكاة دورة الشعر ---------- */
(function(){
  var svg=$("#simSvg"),N=9,X0=34,DX=36.5,SURF=160;
  var stages=["a","t","a","c","t","a","c","a","t"],RES=6;
  var treated=[],session=1,busy=false;
  var spec={a:{h:96,d:62,w:3.2,c:"#6C0012"},c:{h:56,d:36,w:2.4,c:"#A87A38"},t:{h:26,d:18,w:1.8,c:"#B9A3A3"}};
  el("rect",{x:-20,y:SURF,width:400,height:100,class:"sim-skin"},svg);
  el("rect",{x:-20,y:SURF,width:400,height:7,class:"sim-skin2"},svg);
  var hairs=[];
  stages.forEach(function(_,i){
    var g=el("g",{transform:"translate("+(X0+i*DX)+",0)"},svg);
    var sheath=el("path",{fill:"none",stroke:"#C98474","stroke-width":5,"stroke-linecap":"round",opacity:.55},g);
    var shaft=el("line",{x1:0,x2:0,"stroke-linecap":"round"},g);
    var bulb=el("ellipse",{cx:0,rx:7,ry:8.5},g);
    var glow=el("circle",{cx:0,cy:0,r:3,fill:"#FFD08A",opacity:0},g);
    hairs.push({g:g,sheath:sheath,shaft:shaft,bulb:bulb,glow:glow});
  });
  var beamG=el("g",{opacity:0},svg);
  var bl=el("rect",{x:-9,y:0,width:18,height:250,fill:"#E9C48A",opacity:.35},beamG);bl.setAttribute("style","filter:blur(5px)");
  el("rect",{x:-1.5,y:0,width:3,height:250,fill:"#FFE7B8"},beamG);
  function draw(i){
    var s=stages[i],p=spec[s],h=hairs[i],t=treated[i],dead=t&&i!==RES,thin=t&&i===RES;
    h.shaft.setAttribute("y1",SURF);h.shaft.setAttribute("y2",SURF-p.h);
    h.shaft.setAttribute("stroke",p.c);h.shaft.setAttribute("stroke-width",thin?1.4:p.w);
    h.shaft.setAttribute("opacity",dead?0:(thin?.55:1));
    h.sheath.setAttribute("d","M0 "+SURF+" L0 "+(SURF+p.d));
    h.bulb.setAttribute("cy",SURF+p.d+4);h.bulb.setAttribute("fill",t?"#9C8E90":p.c);
    h.bulb.setAttribute("opacity",t?(thin?.8:.4):1);
  }
  function drawAll(){stages.forEach(function(_,i){draw(i)})}
  function count(){var n=0;treated.forEach(function(t,i){if(t&&i!==RES)n++});$("#simActive").textContent=n;$("#simNo").textContent=session}
  function note(t){$("#simNote").textContent=t}
  drawAll();count();
  function fire(){
    if(busy)return;busy=true;$("#simFire").disabled=true;
    var hit=[];stages.forEach(function(s,i){if(s==="a"&&!treated[i])hit.push(i)});
    var dur=reduce?.01:2.2,x0=X0+(N-1)*DX+24,x1=X0-24;
    gsap.set(beamG,{x:x0,opacity:1});
    var tl=gsap.timeline({onComplete:function(){
      busy=false;count();
      note([
        "النبضة أثّرت في الشعيرات التي كانت في مرحلة النمو النشط فقط. أما الأخرى فبقيت كما هي، لأنها لم تكن مستعدة بعد.",
        "الشعيرات التي دخلت مرحلة النمو النشط خلال الأسابيع الماضية أصبحت هي المستهدفة الآن.",
        "قد يبقى بعض الشعر ينمو، وإن كان أرفع، من بصيلات لم تتأثر بما يكفي. يحدد المختص عدد الجلسات الذي يناسب حالتكِ."
      ][session-1]);
      $("#simNext").disabled=session>=3;
    }});
    tl.to(beamG,{x:x1,duration:dur,ease:"none",onUpdate:function(){
      var bx=gsap.getProperty(beamG,"x");
      hit.forEach(function(i){
        if(!treated[i]&&bx<=X0+i*DX+2){
          treated[i]=true;draw(i);
          if(!reduce){
            gsap.fromTo(hairs[i].glow,{opacity:1,attr:{cy:SURF+spec.a.d+4,r:4}},{opacity:0,attr:{r:20},duration:.8,ease:"power2.out"});
            if(i!==RES)gsap.fromTo(hairs[i].shaft,{y:0},{y:10,duration:1,ease:"power1.in"});
          }
        }
      });
    }});
    tl.to(beamG,{opacity:0,duration:.3});
  }
  function next(){
    if(busy)return;
    stages=stages.map(function(s,i){if(treated[i]&&i!==RES)return s;return s==="t"?"a":(s==="c"?"t":"c")});
    session++;drawAll();hairs.forEach(function(h){gsap.set(h.shaft,{y:0})});
    count();$("#simFire").disabled=false;$("#simNext").disabled=true;
    note("مرّت عدة أسابيع، ودخلت شعيرات جديدة مرحلة النمو النشط. اضغطي لإطلاق النبضة التالية.");
  }
  $("#simFire").addEventListener("click",fire);$("#simNext").addEventListener("click",next);
})();

/* ---------- بطاقات الفصول ---------- */
$$(".chap").forEach(function(ch){
  var word=$(".chap__word",ch);
  ScrollTrigger.create({trigger:ch,start:"top 75%",end:"center 45%",scrub:true,onUpdate:function(s){word.style.setProperty("--p",(s.progress*100).toFixed(1)+"%")}});
  if(!reduce){
    gsap.fromTo(word,{yPercent:18,scale:1.12},{yPercent:-10,scale:.94,ease:"none",scrollTrigger:{trigger:ch,start:"top bottom",end:"bottom top",scrub:true}});
    gsap.from([$(".chap__no",ch),$(".chap__line",ch)],{opacity:0,y:30,duration:1,ease:"power3.out",stagger:.15,scrollTrigger:{trigger:ch,start:"top 60%"}});
  }
});

/* ---------- قبل: المسار الأفقي + المخطط الزمني ---------- */
(function(){
  var sec=$("#before"),stage=$("#hpinStage"),track=$("#hpinTrack"),panels=$$(".hp",track);
  var inp=$("#sessionDate"),hint=$("#plannerHint"),boxes=$$("input[type=checkbox]",track),
      fg=$("#ringFg"),num=$("#ringNum"),tot=$("#ringTot"),C=113.1;
  tot.textContent=boxes.length;
  var marksEl=$("#hpinMarks");panels.forEach(function(){marksEl.appendChild(document.createElement("li"))});
  var marks=$$("li",marksEl);
  function fmt(d){try{return d.toLocaleDateString("ar-PS-u-nu-latn",{weekday:"long",day:"numeric",month:"long"})}catch(e){return d.toDateString()}}
  function setDates(v){
    $$(".hp[data-off]",track).forEach(function(it){
      var t=$("time",it);
      if(!v){t.textContent="";t.classList.remove("is-set");return}
      var d=new Date(v+"T12:00:00");d.setDate(d.getDate()-parseInt(it.dataset.off,10));
      t.textContent=fmt(d);t.classList.add("is-set");
    });
    hint.textContent=v?"موعد كل خطوة محسوب من تاريخ جلستكِ.":"لم تختاري تاريخاً بعد.";
  }
  inp.addEventListener("change",function(){setDates(inp.value);store("lc_date",inp.value)});
  var sd=store("lc_date");if(sd){inp.value=sd;setDates(sd)}
  var saved={};try{saved=JSON.parse(store("lc_chk")||"{}")}catch(e){}
  boxes.forEach(function(b,i){b.checked=!!saved[i];b.addEventListener("change",function(){saved[i]=b.checked;store("lc_chk",JSON.stringify(saved));upd()})});
  function upd(){var n=boxes.filter(function(b){return b.checked}).length;num.textContent=n;fg.style.strokeDashoffset=C*(1-n/boxes.length)}
  upd();
  var c0=[243,227,221],c1=[58,6,16];
  function mix(t){return"rgb("+c0.map(function(a,i){return Math.round(a+(c1[i]-a)*t)}).join(",")+")"}
  var dist=0;
  function measure(){dist=Math.max(0,track.scrollWidth-window.innerWidth)}
  measure();
  ScrollTrigger.addEventListener("refreshInit",measure);
  ScrollTrigger.create({trigger:sec,start:"top top",end:function(){return"+="+(dist*1.15+window.innerHeight*.2)},pin:stage,pinSpacing:true,anticipatePin:1,invalidateOnRefresh:true,
    onUpdate:function(s){
      var p=s.progress,m=clamp(p/.94,0,1);
      gsap.set(track,{x:dist*m});
      var t=smooth(.62,.97,p);
      stage.style.background=mix(t);
      var dark=t>.5;sec.classList.toggle("is-dark",dark);
      sec.style.setProperty("--num",dark?"#E9C48A":"#6C0012");
      panels.forEach(function(_,i){marks[i].style.setProperty("--f",clamp(m*panels.length-i,0,1).toFixed(3))});
    }});
})();

/* ---------- أثناء: مشهد النبضة (يُحرَّك بالتمرير) ---------- */
(function(){
  var S=[
    ["نبضة ضوئية","يرسل الجهاز نبضة ضوئية بطول موجي محدد نحو المنطقة المراد علاجها.",0,30],
    ["الميلانين يمتص الطاقة","يمتص الميلانين، وهو الصبغة المسؤولة عن لون الشعر، جزءاً من طاقة الليزر.",100,135],
    ["الضوء يتحول إلى حرارة","تتحول الطاقة الضوئية الممتصة إلى طاقة حرارية داخل البنى المستهدفة في بصيلة الشعر.",175,235],
    ["التأثير في البصيلة","تنتقل الحرارة إلى الأنسجة المستهدفة داخل البصيلة، فتضعف قدرتها على إنتاج الشعر مستقبلاً.",290,325],
    ["تبريد سطح البشرة","تطلق تقنية DCD رذاذاً مبرداً من الكرايوجين للمساعدة في حماية الطبقات السطحية من الجلد أثناء العلاج.",350,430]
  ];
  var starts=S.map(function(s){return s[2]}),pul=mount($("#pulseLottie"),A.pulse,{loop:false,autoplay:false,par:"xMidYMid slice"});
  var TOTAL=pul.totalFrames-1,dots=$("#cineDots"),card=$("#cineCard"),cur=-1,target=0,shown=-1,st=null,sec=$("#during");
  S.forEach(function(_,i){var li=document.createElement("li"),b=document.createElement("button");b.type="button";b.textContent=i+1;b.setAttribute("aria-label","الخطوة "+(i+1));b.addEventListener("click",function(){go(i)});li.appendChild(b);dots.appendChild(li)});
  function idx(f){var k=0;for(var i=0;i<starts.length;i++)if(f>=starts[i]-1)k=i;return k}
  function setStep(i){
    if(i===cur)return;cur=i;
    $("#cineTitle").textContent=S[i][0];$("#cineText").textContent=S[i][1];
    card.classList.remove("swap");void card.offsetWidth;card.classList.add("swap");
    $$("button",dots).forEach(function(b,k){b.classList.toggle("is-on",k===i);b.classList.toggle("is-past",k<i)});
    $("#cinePrev").disabled=i===0;$("#cineNext").disabled=i===S.length-1;
    if(i>0)$("#cineHint").classList.add("is-gone");
  }
  function go(i){
    var f=S[i][3];
    if(st){var y=st.start+(f/TOTAL)*(st.end-st.start);goTo(y)}
    else{target=f;pul.goToAndStop(f,true);setStep(i)}
  }
  $("#cinePrev").addEventListener("click",function(){go(Math.max(0,cur-1))});
  $("#cineNext").addEventListener("click",function(){go(Math.min(S.length-1,cur+1))});
  setStep(0);pul.goToAndStop(0,true);
  st=ScrollTrigger.create({trigger:sec,start:"top top",end:"+=480%",pin:true,anticipatePin:1,onUpdate:function(s){target=s.progress*TOTAL;if(reduce){pul.goToAndStop(target,true);shown=target;setStep(idx(target))}}});
  var smoothF=0;
  gsap.ticker.add(function(){
    if(reduce)return;
    smoothF+=(target-smoothF)*.14;
    if(lite?Math.round(smoothF)!==Math.round(shown):Math.abs(smoothF-shown)>.05){shown=smoothF;pul.goToAndStop(lite?Math.round(smoothF):smoothF,true)}
    setStep(idx(target));
  });
})();

/* ---------- بعد: شريط الزمن ---------- */
(function(){
  var MAXH=504,rng=$("#tlRange"),list=$("#tlList");
  function plural(n,one,two,few,many){return n===1?one:n===2?two:(n>=3&&n<=10)?n+" "+few:n+" "+many}
  function label(h){
    if(h<1)return"الجلسة مباشرة";
    if(h<48){var x=Math.round(h);return plural(x,"ساعة","ساعتان","ساعات","ساعة")}
    var d=Math.floor(h/24);return plural(d,"يوم","يومان","أيام","يوماً")
  }
  var I=[
    {t:"الكريم المرمم والمهدّئ",d:"خالٍ من العطور، صباحاً ومساءً لمدة 3–5 أيام",ic:"jar",k:"do",a:72,b:120,s:["استخدميه الآن","قد يكفي، حسب بشرتكِ","انتهت المدة المعتادة"]},
    {t:"الاستحمام",d:"ماء فاتر دون فرك أو ليفة، وتجنّبي الماء الساخن",ic:"drop",k:"r",a:24,b:48,s:["أجّليه","بماء فاتر عند الضرورة","مسموح بلطف"]},
    {t:"الساونا والبخار والسباحة والرياضة الشاقة",d:"48 ساعة على الأقل وحتى زوال التهيج",ic:"steam",k:"r",a:48,b:48,s:["ممنوع","","مسموح إن زال التهيج"]},
    {t:"العلاقة الحميمة",d:"بعد معالجة المناطق الحساسة، وحتى زوال الاحمرار",ic:"heart",k:"r",a:24,b:48,s:["ممنوع","انتظري زوال الاحمرار","مسموح إن زال التهيج"]},
    {t:"العطور والمكياج ومزيل العرق",d:"على المناطق المعالجة، وحتى زوال التهيج",ic:"perfume",k:"r",a:24,b:48,s:["ممنوع","انتظري زوال التهيج","مسموح إن زال التهيج"]},
    {t:"الملابس الضيقة",d:"فضّلي القطن الواسع لتقليل الاحتكاك",ic:"shirt",k:"r",a:48,b:48,s:["تجنّبيها","","مسموحة"]},
    {t:"التقشير والحمام المغربي والريتينول والأحماض",d:"والليفة الخشنة، 7 أيام على الأقل وحتى تعافي البشرة",ic:"scrub",k:"r",a:168,b:168,s:["ممنوع","","مسموح إن تعافت البشرة"]},
    {t:"الشمس المباشرة والتسمير والسولاريوم",d:"أسبوعان على الأقل. وواقي SPF 50+ يومياً دائماً",ic:"sun",k:"r",a:336,b:336,s:["تجنّبيها","","مسموحة مع واقي الشمس"]},
    {t:"تساقط الشعر المعالج",d:"نحو 7–21 يوماً. اتركيه يسقط ولا تنزعيه",ic:"strands",k:"i",a:168,b:504,s:["لم يبدأ غالباً","","متوقع الآن"]}
  ];
  list.innerHTML=I.map(function(x){return '<li class="ti"><div class="ti__ic" data-icon="'+x.ic+'"></div><h4>'+x.t+'</h4><p>'+x.d+'</p><span class="ti__st"></span></li>'}).join("");
  $$("[data-icon]",list).forEach(function(h){iconIO&&iconIO.observe(h)});
  var rows=$$(".ti",list);
  function render(h){
    I.forEach(function(x,i){
      var r=rows[i],st=0,cls;
      if(x.k==="i"){st=h<x.a?0:2;cls=h<=x.b?"info":"ok"}
      else if(h<x.a){st=0;cls=x.k==="do"?"do":"avoid"}
      else if(h<x.b){st=1;cls="maybe"}
      else{st=2;cls="ok"}
      var txt=x.s[st]||x.s[2];
      if(x.k==="i"&&h>x.b)txt="انتهت الفترة المتوقعة";
      r.className="ti ti--"+cls;$(".ti__st",r).textContent=txt;
    });
  }
  function hours(p){return MAXH*Math.pow(p/1000,2)}
  function set(h){
    h=clamp(h,0,MAXH);var p=Math.sqrt(h/MAXH)*1000;rng.value=p;
    var lab=label(h);$("#tlLabel").textContent=lab;rng.setAttribute("aria-valuetext",lab);
    rng.style.setProperty("--fill",(p/10)+"%");render(h);
    $$(".tl__chips button").forEach(function(b){b.classList.toggle("is-on",Math.abs(+b.dataset.h-h)<1)});
  }
  rng.addEventListener("input",function(){var h=hours(+rng.value);[24,48,168,336].forEach(function(s){if(Math.abs(h-s)<s*.025)h=s});set(h)});
  $$(".tl__chips button").forEach(function(b){b.addEventListener("click",function(){
    var to=+b.dataset.h;if(reduce){set(to);return}
    var o={v:hours(+rng.value)};gsap.to(o,{v:to,duration:.9,ease:"power3.inOut",onUpdate:function(){set(o.v)},onComplete:function(){set(to)}});
  })});
  set(0);
  if(!reduce)gsap.from(".tile",{opacity:0,y:50,duration:1,ease:"power3.out",stagger:.1,scrollTrigger:{trigger:".tiles",start:"top 85%"}});
})();

/* ---------- تنبيه ---------- */
(function(){
  var host=$("#warnLottie"),w=mount(host,A.warn,{loop:false,autoplay:false});
  new IntersectionObserver(function(e,o){if(e[0].isIntersecting){if(reduce)w.goToAndStop(w.totalFrames-1,true);else w.goToAndPlay(0,true);o.disconnect()}},{threshold:.5}).observe(host);
  host.addEventListener("pointerenter",function(){if(!reduce)w.goToAndPlay(0,true)});
})();

/* ---------- الأسئلة ---------- */
$$("#faqList details").forEach(function(d){
  var s=$("summary",d),c=$("div",d),anim;
  s.addEventListener("click",function(e){
    e.preventDefault();if(anim)anim.cancel();
    var after=function(){ScrollTrigger.refresh()};
    if(!d.open){
      d.open=true;if(reduce){after();return}
      var h=c.offsetHeight;anim=c.animate({height:["0px",h+"px"],opacity:[0,1]},{duration:420,easing:"cubic-bezier(.22,.8,.24,1)"});
      anim.onfinish=function(){anim=null;after()};
    }else{
      if(reduce){d.open=false;after();return}
      var h2=c.offsetHeight;anim=c.animate({height:[h2+"px","0px"],opacity:[1,0]},{duration:320,easing:"cubic-bezier(.22,.8,.24,1)"});
      anim.onfinish=function(){d.open=false;anim=null;after()};
    }
  });
});

/* ---------- الشريط المتحرك في التذييل ---------- */
(function(){
  if(reduce)return;
  var m=$("#marq"),x=0,w=0;
  function measure(){var s=$("span",m);w=s.getBoundingClientRect().width*2}
  measure();window.addEventListener("resize",measure);
  gsap.ticker.add(function(){
    var v=lenis?lenis.velocity:0;
    x+=(.7+Math.abs(v)*.12)*(v<0?-1:1);
    if(x>w)x-=w;if(x<0)x+=w;
    m.style.transform="translateX("+x+"px)";
  });
})();

window.addEventListener("load",function(){ScrollTrigger.refresh()});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){ScrollTrigger.refresh()});
})();
