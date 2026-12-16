(function(){
  var $=function(s,r){return (r||document).querySelector(s)}, $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  var reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Site settings injected by the build: base path, lead endpoint, Metrica id. */
  var SITE=window.AVTO5||{};
  /* ---------- vertical rhythm: neighbours with the same background share one gap ---------- */
  function fixGaps(){
    $$("article[data-page]").forEach(function(art){
      if(art.hidden) return; var prev=null;
      [].forEach.call(art.children,function(sec){
        if(sec.tagName!=="SECTION"||!sec.offsetHeight) return;
        if(sec.hasAttribute("data-gap")){ sec.style.paddingTop=""; sec.setAttribute("data-gap",""); }
        if(prev&&!sec.classList.contains("manual")){
          var a=getComputedStyle(prev), b=getComputedStyle(sec);
          if(a.backgroundColor===b.backgroundColor&&a.backgroundImage==="none"&&b.backgroundImage==="none"){
            var pb=parseFloat(a.paddingBottom)||0, pt=parseFloat(b.paddingTop)||0, target=Math.min(pt,72), np=Math.max(0,target-pb);
            if(np<pt){ sec.style.paddingTop=np+"px"; sec.setAttribute("data-gap","1"); }
          }
        }
        prev=sec;
      });
    });
  }
  window.addEventListener("resize",fixGaps);
  setTimeout(fixGaps,0);


  /* ---------- menu ---------- */
  var menu=$("#menu"), burger=$("#burger");
  function openMenu(){menu.classList.add("open");menu.setAttribute("aria-hidden","false");burger.setAttribute("aria-expanded","true");document.body.style.overflow="hidden"}
  function closeMenu(){menu.classList.remove("open");menu.setAttribute("aria-hidden","true");burger.setAttribute("aria-expanded","false");if(!document.body.classList.contains("sheet-open"))document.body.style.overflow=""}
  burger.addEventListener("click",function(){menu.classList.contains("open")?closeMenu():openMenu()});
  $("#menuClose").addEventListener("click",closeMenu);
  $$("#menu nav a").forEach(function(a){a.addEventListener("click",closeMenu)});

  /* ---------- live status ----------
     Hours and the manual override live in one config object. On the production site this object is
     loaded from a small settings file the owner edits without a developer. */
  var CFG={open:8,close:22,mode:"auto"}; // mode: "auto" by hours | "busy" | "off"
  function statusNow(){
    var h=(new Date().getUTCHours()+3)%24, inHours=h>=CFG.open&&h<CFG.close, hrs="Ежедневно с "+CFG.open+":00 до "+CFG.close+":00";
    if(CFG.mode==="off") return {c:"off",k:"Не принимаем",t:"Сейчас выезды не принимаем",s:"Оставьте заявку, перезвоним, как только сможем"};
    if(!inHours) return {c:"off",k:"Закрыто",t:"Откроемся в "+CFG.open+":00",s:hrs+". Оставьте заявку, перезвоним утром"};
    if(CFG.mode==="busy") return {c:"busy",k:"Заняты",t:"Специалист занят",s:"Приедем позже обычного, время назовём при звонке"};
    return {c:"",k:"Свободны",t:"Работаем сейчас",s:hrs};
  }
  function paintStatus(){
    var st=statusNow();
    $$("[data-status]").forEach(function(el){ el.classList.remove("off","busy"); if(st.c) el.classList.add(st.c); $("span",el).textContent=st.t; el.title=st.t+". "+st.s; var sm=$("small",el); if(sm) sm.textContent=st.s; var kk=$(".st-k",el); if(kk) kk.textContent=st.k; });
    // after hours nobody answers the phone: primary buttons collect a request instead
    $$("[data-call]").forEach(function(b){
      if(!b.dataset.on) b.dataset.on=b.innerHTML;
      if(st.c==="off"){ b.textContent=CFG.mode==="off"?"Оставить заявку":b.dataset.off; b.setAttribute("data-sheet",""); }
      else { b.innerHTML=b.dataset.on; b.removeAttribute("data-sheet"); }
    });
  }
  paintStatus(); setInterval(paintStatus,60000);
  // status.json lets the owner switch "busy"/"off" or change hours without touching the pages
  if(window.fetch) fetch((SITE.base||"/")+"status.json",{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(j){
    if(!j) return; ["open","close","mode"].forEach(function(k){ if(j[k]!==undefined) CFG[k]=j[k]; }); paintStatus();
  }).catch(function(){});

  /* ---------- forms ---------- */
  var types={start:"Легковой",diag:"Легковой",china:"Грузовик",urea:"Грузовик",sheet:"Легковой",contact:"Запуск"};
  function formHTML(kind,id){
    var title={contact:"Оставить заявку",start:"Вызвать на запуск",diag:"Вызвать автоэлектрика",china:"Описать задачу",urea:"Отправить на оценку",sheet:"Заявка"}[kind];
    var sub={contact:"Запуск, диагностика или ремонт. Перезвоним за пару минут и назовём цену.",start:"Перезвоним за пару минут и уточним адрес.",diag:"Опишите симптомы, перезвоним и назовём стоимость диагностики.",china:"Модель, серийный номер и описание неисправности. Оценим возможность работ.",urea:"Пришлите данные техники, назовём состав работ и стоимость.",sheet:"Перезвоним за пару минут."}[kind];
    var tech = (kind==="china"||kind==="urea")
      ? '<label for="'+id+'-m">'+(kind==="china"?"Техника":"Техника и двигатель")+'<input id="'+id+'-m" placeholder="'+(kind==="china"?"Марка, модель, серийный номер":"Например, Shacman X3000, Weichai WP12")+'" autocomplete="off"></label>'
        +'<label for="'+id+'-d">Ошибки и описание<textarea id="'+id+'-d" placeholder="Коды ошибок, симптомы, что уже проверяли"></textarea></label>'
        +(kind==="urea"?'<label for="'+id+'-f">Фото шильдиков и панели<input id="'+id+'-f" type="file" multiple accept="image/*" style="padding-top:14px"></label>':'')
      : '<div><span style="font-size:.85rem;font-weight:700;display:block;margin-bottom:6px">'+(kind==="contact"?"Что нужно":"Что запускаем")+'</span><div class="seg" role="group" aria-label="'+(kind==="contact"?"Услуга":"Тип техники")+'">'
        +(kind==="contact"?['Запуск','Диагностика','Спецтехника']:['Легковой','Грузовик','Гибрид']).map(function(t){return '<button type="button" aria-pressed="'+(t===types[kind]?'true':'false')+'">'+t+'</button>'}).join('')+'</div></div>'
        +(kind==="diag"?'<label for="'+id+'-d"><span>Что случилось <span class="muted" style="font-weight:400">(необязательно)</span></span><textarea id="'+id+'-d" rows="2" placeholder="Например: горит чек, не заводится после мойки"></textarea></label>':'')
        +'<label for="'+id+'-a">Где находитесь<span class="addr"><input id="'+id+'-a" placeholder="Улица или ориентир" autocomplete="street-address"><button type="button" class="geo-btn" data-geo aria-label="Определить моё местоположение"><svg class="i" aria-hidden="true"><use href="#i-pin"/></svg><span>Я здесь</span></button></span></label><p class="geo-msg" hidden></p>';
    return '<form class="req" novalidate data-kind="'+kind+'">'
      +'<div class="stack" style="gap:4px"><h3>'+title+'</h3><p class="muted" style="font-size:.92rem">'+sub+'</p></div>'
      +'<label for="'+id+'-p">Телефон<input id="'+id+'-p" type="tel" inputmode="tel" autocomplete="tel" placeholder="+375 (29) 000-00-00" value="+375 "></label>'
      +tech
      +'<label class="hp" aria-hidden="true">Не заполняйте<input name="website" tabindex="-1" autocomplete="off"></label>'
      +'<p class="err" hidden>Проверьте номер: нужен код оператора и 7 цифр.</p>'
      +'<button class="btn btn-main" type="submit" style="width:100%">'+(kind==="urea"?"Отправить на оценку":"Жду звонка")+'</button>'
      +'<p class="fine">Нажимая кнопку, вы соглашаетесь на обработку телефона для обратного звонка. <a href="'+(SITE.base||"/")+'politika/">Политика обработки персональных данных</a>.</p>'
      +'</form>';
  }
  var n=0;
  function stamp(root){ $$("form.req",root).forEach(function(f){f._t0=Date.now()}); }
  // forms are pre-rendered by build.py (no layout shift); render here only if missing
  $$("[data-form]").forEach(function(box){ if(!box.querySelector("form")) box.innerHTML=formHTML(box.dataset.form,"f"+(n++)); else n++; });
  stamp(document);

  function maskPhone(v){
    var d=v.replace(/\D/g,""); if(d.indexOf("375")!==0) d="375"+d.replace(/^80?/,"");
    d=d.slice(0,12); var o="+375";
    if(d.length>3) o+=" ("+d.slice(3,5); if(d.length>=5) o+=")";
    if(d.length>5) o+=" "+d.slice(5,8); if(d.length>8) o+="-"+d.slice(8,10); if(d.length>10) o+="-"+d.slice(10,12);
    return o;
  }
  document.addEventListener("input",function(e){
    if(e.target.matches('form.req input[type="tel"]')){ e.target.value=maskPhone(e.target.value); e.target.removeAttribute("aria-invalid"); var er=$(".err",e.target.form); if(er){ er.hidden=true; er.textContent="Проверьте номер: нужен код оператора и 7 цифр."; } }
  });
  document.addEventListener("click",function(e){
    var b=e.target.closest(".seg button"); if(!b) return;
    $$("button",b.parentNode).forEach(function(x){x.setAttribute("aria-pressed",x===b?"true":"false")});
  });
  document.addEventListener("submit",function(e){
    var f=e.target; if(!f.matches("form.req")) return; e.preventDefault();
    var tel=$('input[type="tel"]',f), digits=tel.value.replace(/\D/g,"");
    if(digits.length!==12){ tel.setAttribute("aria-invalid","true"); $(".err",f).hidden=false; tel.focus(); return; }
    if(f.dataset.busy) return; f.dataset.busy="1";
    var btnS=$('button[type="submit"]',f); if(btnS){btnS.disabled=true; btnS.dataset.t=btnS.textContent; btnS.textContent="Отправляем…";}
    var fd=new FormData(), val=function(sel){var el=$(sel,f); return el?el.value.trim():"";}, seg=$('.seg button[aria-pressed="true"]',f);
    fd.append("kind",f.dataset.kind); fd.append("phone",tel.value); fd.append("page",location.pathname);
    fd.append("option",seg?seg.textContent:""); fd.append("address",val('input[id$="-a"]'));
    fd.append("model",val('input[id$="-m"]')); fd.append("details",val('textarea')); fd.append("website",val('input[name="website"]'));
    var note=$(".from-pick",f); if(note) fd.append("note",note.textContent);
    fd.append("t",String(Math.round((Date.now()-(f._t0||Date.now()))/1000)));
    var fi=$('input[type="file"]',f); if(fi&&fi.files) Array.prototype.slice.call(fi.files,0,5).forEach(function(x){fd.append("photos[]",x)});
    function done(){
      track("lead",{kind:f.dataset.kind});
      f.innerHTML='<div class="done"><span class="tick"><svg width="26" height="26" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span><h3>Заявка принята</h3><p class="muted">Перезвоним на '+tel.value.replace(/[<>&"]/g,"")+' в течение нескольких минут.</p><a class="btn btn-ghost" href="tel:+375293388568" style="margin-top:6px">Срочно? Позвоните сами</a></div>';
    }
    function fail(){
      delete f.dataset.busy; if(btnS){btnS.disabled=false; btnS.textContent=btnS.dataset.t;}
      var er=$(".err",f); er.hidden=false; er.innerHTML='Не получилось отправить заявку. Позвоните нам: <a href="tel:+375293388568">+375 29 338-85-68</a>';
    }
    if(!SITE.api){ done(); return; } // preview build without a backend
    fetch(SITE.api,{method:"POST",body:fd}).then(function(r){return r.json().catch(function(){return {}}).then(function(j){ if(r.ok&&j.ok) done(); else fail(); })}).catch(fail);
  });

  /* ---------- "I am here" geolocation ---------- */
  document.addEventListener("click",function(e){
    var b=e.target.closest("[data-geo]"); if(!b) return; e.preventDefault();
    var form=b.closest("form"), inp=$("input",b.parentNode), msg=$(".geo-msg",form);
    function say(t){ if(msg){msg.hidden=false;msg.textContent=t;} }
    var kind=form&&form.dataset.kind||"";
    track("geo_click",{kind:kind});
    if(!navigator.geolocation){ track("geo_fail",{kind:kind,reason:"unsupported"}); say("Браузер не умеет определять место. Впишите улицу или ориентир."); return; }
    b.classList.add("busy"); say("Определяем…");
    navigator.geolocation.getCurrentPosition(function(pos){
      b.classList.remove("busy");
      inp.value="Точка: "+pos.coords.latitude.toFixed(4)+", "+pos.coords.longitude.toFixed(4);
      say("Точность около "+Math.round(pos.coords.accuracy)+" м. Добавьте ориентир, если стоите во дворе или на парковке.");
      track("geo_ok",{kind:kind});
    },function(err){
      // 1 = permission denied, 2 = position unavailable, 3 = timeout
      track("geo_fail",{kind:kind,reason:({1:"denied",2:"unavailable",3:"timeout"})[err&&err.code]||"error"});
      b.classList.remove("busy"); say("Не получилось определить. Впишите улицу, дом или ориентир.");
    },{enableHighAccuracy:true,timeout:9000,maximumAge:60000});
  });

  /* ---------- conversion goals (GTM dataLayer) ---------- */
  // All goals go to the GTM dataLayer; Metrica/GA4 tags are configured in the GTM container.
  function track(goal,params){
    (window.dataLayer=window.dataLayer||[]).push({event:goal,params:params||{}});
  }
  document.addEventListener("click",function(e){
    var a=e.target.closest("a,button"); if(!a) return;
    var h=a.getAttribute("href")||"", box=a.closest("section,header,.actionbar,footer");
    if(a.hasAttribute("data-sheet")) track("form_open",{type:a.dataset.type||"sheet"});
    else if(h.indexOf("tel:")===0) track("call_click",{place:box?box.className:""});
    else if(h.indexOf("t.me")>-1) track("tg_click");
    else if(h.indexOf("viber:")===0) track("viber_click");
  },true);

  /* ---------- bottom sheet ---------- */
  var sheetBox=$('#sheet [data-form]');
  function openSheet(type,v,note){
    sheetBox.innerHTML=formHTML(type||"sheet","fs"+(n++)); stamp(sheetBox);
    // carry the picker answer into the request so the client does not repeat it
    if(v) $$("#sheet .seg button").forEach(function(x){x.setAttribute("aria-pressed",x.textContent===v?"true":"false")});
    if(note){ var h=$("#sheet form.req > .stack"); if(h) h.insertAdjacentHTML("beforeend",'<p class="from-pick">'+note+'</p>'); }
    document.body.classList.add("sheet-open"); document.body.style.overflow="hidden";
    setTimeout(function(){var i=$('#sheet input[type="tel"]'); if(i&&window.innerWidth>=900) i.focus();},250);
  }
  function closeSheet(){document.body.classList.remove("sheet-open");document.body.style.overflow=""}
  document.addEventListener("click",function(e){var t=e.target.closest("[data-sheet]"); if(t){e.preventDefault();closeMenu();openSheet(t.dataset.type,t.dataset.v,t.dataset.note);}});
  $("#sheetBg").addEventListener("click",closeSheet); $("#sheetClose").addEventListener("click",closeSheet);
  document.addEventListener("keydown",function(e){if(e.key==="Escape"){closeSheet();closeMenu();}});
  // swipe down to close on phones
  (function(){var y0=null,sh=$("#sheet");
    sh.addEventListener("touchstart",function(e){ if(sh.scrollTop<=0) y0=e.touches[0].clientY; },{passive:true});
    sh.addEventListener("touchmove",function(e){ if(y0===null) return; var dy=e.touches[0].clientY-y0; if(dy>0) sh.style.transform="translateY("+dy+"px)"; },{passive:true});
    sh.addEventListener("touchend",function(e){ if(y0===null) return; var dy=e.changedTouches[0].clientY-y0; sh.style.transform=""; y0=null; if(dy>90) closeSheet(); });
  })();

  /* ---------- symptom picker ---------- */
  var S={
    click:{tag:"Скорее всего: аккумулятор",h:"Щелчки без вращения стартера",p:"Типичный признак сильно разряженной батареи. Реже это окисленные клеммы, плохая масса или реле стартера.",l:["замеряем напряжение и смотрим клеммы","запускаем с пускового устройства","проверяем зарядку после запуска"],t:"start"},
    slow:{tag:"Скорее всего: аккумулятор",h:"Стартер крутит медленно",p:"Батарея не отдаёт ток, особенно в мороз. Аккумулятору уже 4–5 лет или больше? Если стартер стал крутить медленнее, стоит проверить, держит ли батарея заряд и пора ли её менять.",l:["замеряем напряжение под нагрузкой","запускаем и проверяем генератор","подскажем, нужна ли замена аккумулятора"],t:"start"},
    dead:{tag:"Аккумулятор или контакт",h:"Панель не горит совсем",p:"Батарея разряжена в ноль или пропал контакт: клемма, масса, силовой предохранитель.",l:["проверяем клеммы и массу","запускаем от пускового устройства","ищем причину разряда, если аккумулятор садится за ночь"],t:"start"},
    crank:{tag:"Нужно уточнить",h:"Причина не всегда видна по симптомам",p:"По одним симптомам причину не всегда можно определить. Опишите, что происходит при запуске: уточним, нужна ли помощь с аккумулятором или первичная диагностика.",l:["задаём несколько вопросов по телефону","при необходимости проверяем сканером до запуска","стоимость называем до выезда"],t:"diag",cta:"Позвонить и описать"},
    hybrid:{tag:"Гибрид · система 12 вольт",h:"Помощь 12-вольтовой системе гибрида",p:"Помощь вспомогательной 12-вольтовой системе гибрида возможна после уточнения модели и возможности безопасного подключения. С тяговой батареей не работаем.",l:["уточняем марку, модель и год по телефону","подтверждаем возможность до выезда","электромобили пока не обслуживаем"],t:"start",cta:"Уточнить по модели"}
  };
  var PV={car:{p:"40 BYN",n:"запуск легкового 12 В, выезд по Минску включён"},
          truck:{p:"80 BYN",n:"запуск грузовика или спецтехники 24 В, выезд по Минску включён"},
          hybrid:{p:"По модели",n:"возможность и цену подтвердим до выезда"}};
  var cur={v:"car",s:"click"};
  function pick(k){
    if(k) cur.s=k;
    var hy=cur.v==="hybrid", d=hy?S.hybrid:S[cur.s], pv=PV[cur.v];
    $$(".opt").forEach(function(o){o.setAttribute("aria-pressed",(!hy&&o.dataset.s===cur.s)?"true":"false")});
    var op=$("#symptoms .opts"); if(op){op.classList.toggle("off",hy); op.setAttribute("aria-disabled",hy?"true":"false");}
    var l=d.l.slice(); if(cur.v==="truck"&&!hy&&cur.s!=="crank") l[1]="запускаем оборудованием на 24 вольта";
    $("#verdict").innerHTML='<span class="tag">'+d.tag+'</span><h3>'+d.h+'</h3><p>'+d.p+'</p><ul>'+l.map(function(x){return '<li>'+x+'</li>'}).join('')+'</ul>'
      +'<div class="price"><b>'+pv.p+'</b><span>'+pv.n+'</span></div>'
      +'<div class="btn-row"><a class="btn btn-main" href="tel:+375293388568" data-call data-off="Оставить заявку на утро">'+(d.cta||"Вызвать на запуск")+'</a></div>';
    paintStatus();
  }
  var VN={car:"Легковой",truck:"Грузовик",hybrid:"Гибрид"},
      SN={click:"щёлкает, стартер не крутит",slow:"крутит медленно",dead:"панель не горит",crank:"не уверен, что дело в аккумуляторе"};
  // the picker answer travels with the request, so the master sees it without asking again
  function pickNote(){ return VN[cur.v]+": "+(cur.v==="hybrid"?"система 12 вольт":SN[cur.s]); }
  function syncPick(){
    var note=pickNote(), cta=$("#verdict [data-call]");
    if(cta){ cta.dataset.v=VN[cur.v]; cta.dataset.type="start"; cta.dataset.note=note; }
    $$('form.req[data-kind="start"]').forEach(function(f){
      if(f.closest("#sheet")) return;
      $$(".seg button",f).forEach(function(x){x.setAttribute("aria-pressed",x.textContent===VN[cur.v]?"true":"false")});
      var p=$(".from-pick",f); if(!p){ var h=$(".stack",f); if(!h) return; h.insertAdjacentHTML("beforeend",'<p class="from-pick"></p>'); p=$(".from-pick",f); }
      p.textContent=note;
    });
  }
  function showVerdict(){
    syncPick();
    track("picker",{v:cur.v,s:cur.s});
    if(window.innerWidth>=900) return;
    var r=$("#verdict").getBoundingClientRect();
    if(r.top>window.innerHeight*.55) window.scrollBy({top:r.top-140,behavior:"smooth"});
  }
  $$(".opt").forEach(function(o){o.addEventListener("click",function(){pick(o.dataset.s);showVerdict()})});
  $$("#symptoms .vt button").forEach(function(b){b.addEventListener("click",function(){
    cur.v=b.dataset.v; $$("#symptoms .vt button").forEach(function(x){x.setAttribute("aria-pressed",x===b?"true":"false")}); pick();
    if(cur.v==="hybrid") showVerdict(); else syncPick();
  })});
  if($("#verdict")) pick("click");

  /* ---------- rails: dots ---------- */
  function railsInit(){
    $$("[data-rail]").forEach(function(r){
      var hint=r.nextElementSibling; if(!hint||!hint.classList.contains("rail-hint")) return;
      var kids=r.children.length; if(hint.childElementCount!==kids){hint.innerHTML="";for(var i=0;i<kids;i++)hint.appendChild(document.createElement("i"));}
      function upd(){var w=r.children[0]?r.children[0].getBoundingClientRect().width+12:1; var k=Math.round(r.scrollLeft/w); $$("i",hint).forEach(function(x,j){x.classList.toggle("on",j===Math.min(k,kids-1))});}
      if(!r._b){r.addEventListener("scroll",upd,{passive:true});r._b=1;} upd();
    });
  }


  /* ---------- tabs ---------- */
  $$("[data-tabs]").forEach(function(t){
    function sel(k){ $$('[role="tab"]',t).forEach(function(b){b.setAttribute("aria-selected",b.dataset.tab===k?"true":"false")}); $$("[data-panel]",t).forEach(function(p){p.hidden=p.dataset.panel!==k}); }
    $$('[role="tab"]',t).forEach(function(b){b.addEventListener("click",function(){sel(b.dataset.tab)})});
    sel(($('[role="tab"][aria-selected="true"]',t)||$('[role="tab"]',t)).dataset.tab);
  });

  /* ---------- dashboard lamps (several instances) ---------- */
  var L={
    batt:{tag:"Красная лампа аккумулятора",h:"Генератор не заряжает",p:"На ходу машина едет на запасе батареи. Когда он закончится, двигатель заглохнет, поэтому далеко ехать не стоит.",l:["проверяем генератор, ремень и зарядку","смотрим проводку и клеммы","по возможности устраняем причину на месте"]},
    engine:{tag:"Жёлтый значок двигателя, «чек»",h:"Блок управления записал ошибку",p:"Причин много: от датчика до пропусков зажигания. Стереть ошибку – не значит устранить неисправность.",l:["считываем и сохраняем коды ошибок","смотрим текущие параметры","после устранения причины удаляем ошибки, которые допускают сброс"]},
    key:{tag:"Значок ключа или замка",h:"Машина не узнаёт ключ",p:"Иммобилайзер блокирует запуск. Иногда виновата батарейка в ключе или просевшее напряжение сети.",l:["проверяем питание и ошибки","пробуем запасной ключ","если нужна привязка ключа, подскажем специалиста"]},
    coil:{tag:"Спираль на дизеле",h:"Свечи накала или их реле",p:"Зимой дизель с неисправными свечами заводится тяжело или не заводится вовсе.",l:["проверяем свечи и реле","смотрим напряжение при прокрутке","запускаем, если дело в аккумуляторе"]},
    ss:{tag:"Start-Stop недоступен",h:"Машина сообщает о батарее",p:"Так автомобиль может реагировать на слабый основной или дополнительный аккумулятор. Само сообщение ещё не означает, что батарею пора менять.",l:["проверяем основной и дополнительный аккумулятор","смотрим датчик батареи и зарядку","при замене выполняем регистрацию, если она предусмотрена"]},
    off:{tag:"Панель тёмная",h:"Нет питания",p:"Аккумулятор разряжен в ноль или пропал контакт на клемме, массе или предохранителе.",l:["осматриваем аккумулятор, клеммы и массу","запускаем с пускового устройства","ищем причину разряда"]}
  };
  $$(".lampbox").forEach(function(box){
    var cl=$(".cluster",box), out=$(".verdict",box);
    function lampPick(k,user){
      var d=L[k]; $$(".lamp",box).forEach(function(o){o.setAttribute("aria-pressed",o.dataset.l===k?"true":"false")});
      if(user) cl.classList.remove("fresh");
      out.innerHTML='<span class="tag">'+d.tag+'</span><h3>'+d.h+'</h3><p>'+d.p+'</p><ul>'+d.l.map(function(x){return '<li>'+x+'</li>'}).join('')+'</ul>'
        +'<div class="btn-row"><a class="btn btn-main" href="tel:+375293388568">Вызвать автоэлектрика</a></div>';
    }
    $$(".lamp",box).forEach(function(o){o.addEventListener("click",function(){lampPick(o.dataset.l,true)})});
    lampPick("batt");
  });

  /* ---------- aerial platform hotspots ---------- */
  var H=[["Питание и запуск","Техника не запускается или пропадает питание? Проверяем аккумуляторы, цепи питания, массы и систему запуска."],["Управление надстройкой","Надстройка не реагирует на пульт или работает с перебоями? Проверяем пульты, контроллеры и связь между блоками."],["Датчики и проводка","Ищем обрывы и плохие контакты: кабели, разъёмы, датчики, концевики."],["Системы безопасности","Диагностика концевиков, блокировок и аварийного останова. Ремонт и настройка приборов безопасности, датчиков нагрузки."],["Управление гидравликой","Проверяем электрические цепи и блоки управления гидравликой."],["Двигатель и AdBlue","Диагностика двигателя и системы AdBlue. Программные работы согласуем под конкретную технику."]];
  function hotPick(i){ $$("#hot button").forEach(function(b){b.setAttribute("aria-pressed",+b.dataset.h===i?"true":"false")}); $("#hotCap").innerHTML="<b>"+(i+1)+". "+H[i][0]+"</b><span>"+H[i][1]+"</span>"; }
  $$("#hot button").forEach(function(b){ b.setAttribute("aria-label",(+b.dataset.h+1)+". "+H[+b.dataset.h][0]); b.addEventListener("click",function(){hotPick(+b.dataset.h)}); });
  if($("#hotCap")) hotPick(0);

  /* ---------- marquee: duplicate for a seamless loop ---------- */
  (function(){var m=$("#mq"); if(m&&!reduce) m.innerHTML+=m.innerHTML;})();

  /* ---------- urea checklist ---------- */
  (function(){var t=$("#todo"); if(!t) return; var boxes=$$("input",t);
    function upd(){var n=boxes.filter(function(b){return b.checked}).length; $(".todo-bar i",t).style.width=(n/boxes.length*100)+"%";
      $(".todo-st",t).textContent=n===boxes.length?"Всё собрано, можно отправлять":"Отметьте, что уже есть: "+n+" из "+boxes.length;
      boxes.forEach(function(b){b.parentNode.classList.toggle("on",b.checked)});}
    boxes.forEach(function(b){b.addEventListener("change",upd)}); upd();
  })();

  /* ---------- price filter ---------- */
  (function(){var p=$("#prices"); if(!p) return; var g=-1;
    Array.prototype.forEach.call(p.children,function(el){ if(el.classList.contains("grp")) g++; el.dataset.g=g; });
    $$("#priceF button").forEach(function(b){b.addEventListener("click",function(){
      $$("#priceF button").forEach(function(x){x.setAttribute("aria-pressed",x===b?"true":"false")});
      Array.prototype.forEach.call(p.children,function(el){el.hidden=b.dataset.f!=="all"&&el.dataset.g!==b.dataset.f});
    })});
  })();

  /* ---------- scanner widget ---------- */
  (function(){
    var g=$("#scanScr"); if(!g) return;
    var i=0, v=11.9, pts=[283,282,284,281,288,276,287,283,284], xs=[112,150,180,205,225,240,262,300,368];
    var F='font-family="Golos Text,sans-serif"', M='font-family="JetBrains Mono,monospace"';
    function num(x){return x.toFixed(1).replace(".",",")}
    function head(t){return '<text x="113" y="140" '+F+' font-size="12" font-weight="700" fill="#DCE8F2">'+t+'</text><text x="352" y="139" text-anchor="end" '+M+' font-size="10" fill="#8FA3B5">'+(i+1)+'/4</text>'}
    function box(code,txt){return '<rect x="110" y="156" width="260" height="36" rx="6" fill="#3A1612" stroke="#D93A1F"/>'+(code?'<text x="120" y="179" '+M+' font-size="15" font-weight="700" fill="#FF8A73">'+code+'</text>':'')+'<text x="'+(code?182:120)+'" y="179" '+F+' font-size="12" '+(code?'':'font-weight="700" ')+'fill="#F3D6CF">'+txt+'</text>'}
    function rows(r,y0){return r.map(function(x,k){var y=y0+k*24;return '<text x="112" y="'+y+'" '+F+' font-size="12" fill="#8FA3B5">'+x[0]+'</text><text x="368" y="'+y+'" text-anchor="end" '+M+' font-size="13" font-weight="700" fill="'+(x[2]||"#DCE8F2")+'">'+x[1]+'</text><path d="M110 '+(y+8)+'h260" stroke="#1D3445"/>'}).join("")}
    function wave(){return '<polyline points="'+xs.map(function(x,k){return x+","+pts[k]}).join(" ")+'" fill="none" stroke="#4DA3FF" stroke-width="1.5"/>'}
    var S=[
      function(){return head("Диагностика · двигатель")+box("P0562","Низкое напряжение сети")+rows([["Аккумулятор",num(v)+" В","#FFC21A"],["Генератор","нет зарядки","#FF8A73"],["Обороты двигателя","0 об/мин"]],214)+wave()},
      function(){return head("Ошибка 2 из 2")+box("P0622","Генератор: цепь возбуждения")+rows([["Статус","активная","#FF8A73"],["Напряжение на ходу",num(v+.2)+" В","#FFC21A"],["Норма на ходу","13,8–14,5 В"]],214)},
      function(){return head("Текущие параметры")+rows([["Аккумулятор",num(v)+" В","#FFC21A"],["Ток зарядки","0 А","#FF8A73"],["Ток утечки на стоянке","0,03 А","#4CC27D"],["Температура двигателя","4 °C"]],170)+wave()},
      function(){return head("Итог проверки")+box("","Генератор не заряжает аккумулятор")+rows([["Аккумулятор","разряжен, исправен","#FFC21A"],["Запуск","с пускового устройства","#4CC27D"],["Дальше","на месте или в сервисе"]],214)}
    ];
    function draw(){g.innerHTML=S[i]()}
    $("#scanOk").addEventListener("click",function(){i=(i+1)%S.length;draw()});
    $("#scanBack").addEventListener("click",function(){i=(i+S.length-1)%S.length;draw()});
    $("#scanPad").addEventListener("click",function(){v=11.6+Math.round(Math.random()*5)/10;pts=pts.map(function(){return 277+Math.round(Math.random()*11)});i=2;draw()});
    draw();
  })();

  /* ---------- booster widget ---------- */
  (function(){
    if(!$("#boost")) return; var mode=24, on=true;
    function draw(){
      $("#bVal").textContent=on?(mode===24?"24,1 В":"12,6 В"):"ВЫКЛ";
      $("#bLbl").textContent=on?"ГОТОВ К ПУСКУ":"";
      [12,24].forEach(function(m){var a=on&&mode===m; $("#b"+m+"r").setAttribute("fill",a?"url(#k-yel)":"#252D36"); $("#b"+m+"t").setAttribute("fill",a?"#121A22":"#8D99A5");});
      $("#bLed").setAttribute("opacity",on?"1":".15");
    }
    $("#bBtn12").addEventListener("click",function(){mode=12;on=true;draw()});
    $("#bBtn24").addEventListener("click",function(){mode=24;on=true;draw()});
    $("#bBtnP").addEventListener("click",function(){on=!on;draw()});
  })();

  railsInit();
})();



{
  // Address checker on the contacts page: matches the typed place against service zones.
  const Z = {
    city: ["Центральный","Советский","Первомайский","Партизанский","Заводской","Ленинский","Октябрьский","Московский","Фрунзенский","Центр","Немига","Уручье","Шабаны","Малиновка","Каменная Горка","Серебрянка","Чижовка","Сухарево","Лошица","Зелёный Луг","Ангарская","Кунцевщина","Восток","Курасовщина","Масюковщина","Брилевичи","Степянка","Минск"],
    region: ["Боровляны","Колодищи","Ждановичи","Сеница","Мачулищи","Заславль","Лесной","Копище","Ратомка","Острошицкий Городок","Михановичи","Хатежино","Цнянка","Озерцо","Тарасово","Гатово","Щомыслица","Новый Двор","Привольный","Самохваловичи","Минский район"],
    oblast: ["Борисов","Жодино","Смолевичи","Молодечно","Дзержинск","Фаниполь","Логойск","Руденск","Марьина Горка","Червень","Столбцы","Вилейка"]
  };
  const norm = t => t.toLowerCase().replace(/ё/g,"е").replace(/[^a-zа-я0-9 ]/g," ").replace(/\s+/g," ").trim();
  const box = document.getElementById("zcheck");
  if (box) {
    const inp = box.querySelector("#zcInput"), res = box.querySelector("#zcRes");
    const esc = t => t.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    const call = '<a class="more" href="tel:+375293388568">Позвонить: +375 29 338-85-68 →</a>';
    const find = q => {
      for (const k of ["city","region","oblast"]) {
        const hit = Z[k].find(n => norm(n).startsWith(q)) || Z[k].find(n => norm(n).includes(q));
        if (hit) return [k, hit];
      }
      return null;
    };
    const show = () => {
      const q = norm(inp.value);
      if (q.length < 2) { res.innerHTML = ""; return; }
      const m = find(q);
      if (!m) { res.innerHTML = '<span class="zt z3">Уточним</span><b>Такого места нет в списке</b><p>Позвоните или напишите: за минуту скажем, сможем ли приехать и сколько это будет стоить.</p>' + call; return; }
      const [k, name] = m, n = esc(name);
      if (k === "city") res.innerHTML = '<span class="zt">Основная зона</span><b>' + n + ': приедем</b><p>По Минску обычно 15–30 минут. Выезд уже включён в цену: запуск 12 В – 40 BYN, 24 В – 80 BYN.</p>' + call;
      else if (k === "region") res.innerHTML = '<span class="zt z2">Минский район</span><b>' + n + ': приедем</b><p>Выезд за МКАД – доплата 2 BYN за километр. Время приезда подскажем при звонке.</p>' + call;
      else res.innerHTML = '<span class="zt z3">По договорённости</span><b>' + n + ': обсудим по телефону</b><p>В область выезжаем по договорённости, чаще к грузовикам и спецтехнике. Стоимость назовём до выезда.</p>' + call;
      try { window.dataLayer && window.dataLayer.push({event:"zone_check", zone:k}); } catch (e) {} if (window.zmapSelect) window.zmapSelect(name);
    };
    inp.addEventListener("input", show);
    box.querySelectorAll(".zc-chips button").forEach(b => b.addEventListener("click", () => { inp.value = b.textContent; show(); }));
  }
}



{
  // Zone map: click a district or settlement to see travel time and price; the address checker drives it too.
  const svg = document.querySelector(".zm-svg svg"), info = document.getElementById("zmInfo");
  if (svg && info) {
    const items = [...svg.querySelectorAll("[data-n]")];
    const tpl = (z, n, m) => z === "city"
      ? '<span class="zt">Основная зона</span><b>' + n + ' район</b><p>' + (m ? m + " и весь район. " : "") + 'Обычно 15–30 минут. Выезд включён в цену: запуск 12 В – 40 BYN, 24 В – 80 BYN.</p>'
      : '<span class="zt z2">Минский район</span><b>' + n + '</b><p>Приедем. Выезд за МКАД – доплата 2 BYN за километр, время подскажем при звонке.</p>';
    const pick = el => {
      items.forEach(x => x.classList.toggle("on", x === el));
      info.innerHTML = tpl(el.dataset.z, el.dataset.n, el.dataset.m);
    };
    items.forEach(el => {
      el.addEventListener("click", () => pick(el));
      el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(el); } });
    });
    const box = document.getElementById("zmSvg");
    if (box && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(es => { if (es[0].isIntersecting && box.scrollWidth > box.clientWidth) { box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2; io.disconnect(); } });
      io.observe(box);
    }
    window.zmapSelect = name => {
      const n = name.toLowerCase();
      const el = items.find(x => x.dataset.n.toLowerCase() === n || (x.dataset.m || "").toLowerCase().split(", ").includes(n));
      if (el) pick(el); else items.forEach(x => x.classList.remove("on"));
    };
  }
}

;(function(){
  var src=document.querySelector("#zmSvg svg"), tpl=document.getElementById("zmSrc");
  if(!src&&tpl) src=tpl.content.querySelector("svg");
  if(!src) return;
  document.querySelectorAll("[data-minimap]").forEach(function(h){
    var c=src.cloneNode(true);
    c.setAttribute("aria-hidden","true"); c.setAttribute("role","presentation");
    c.querySelectorAll("[tabindex]").forEach(function(e){ e.setAttribute("tabindex","-1"); e.setAttribute("role","presentation"); e.classList.remove("on"); });
    var box=document.createElement("span"); box.className="zt-mapbox"; box.appendChild(c);
    var add=function(t,x,y,cls){ var l=document.createElement("span"); l.className="zt-lb "+cls; l.textContent=t; l.style.left=((x+70)/8)+"%"; l.style.top=(y/5.6)+"%"; box.appendChild(l); };
    ["Боровляны","Колодищи","Ждановичи","Мачулищи"].forEach(function(n){
      var g=c.querySelector('.sp[data-n="'+n+'"]'); if(!g) return; var k=g.querySelector("circle"); g.classList.add("hl");
      var x=+k.getAttribute("cx"), y=+k.getAttribute("cy"); add(n, x+(x>330?16:-16), y, x>330?"r":"l");
    });
    add("Минск",330,280,"c");
    h.appendChild(box);
  });
})();


/* ---------- equal rows ---------- */
// Side-by-side cards whose titles wrap to a different number of lines push the text below out of line.
// Give the titles of each visual row the height of the tallest one. Recomputed after fonts load and on resize.
;(function(){
  var SEL = ".facts > div > b, .r3 .card h3, .bento .bt h3, .terms .card h3, .risk3 > div > h3, .tariffs .tariff h3";
  function run(){
    var els = [].slice.call(document.querySelectorAll(SEL)).filter(function(e){ return e.offsetParent; });
    els.forEach(function(e){ e.style.minHeight = ""; e.removeAttribute("data-eq-h"); });
    var rows = {};
    els.forEach(function(e){
      // a row = same grid/flex container (the card's parent) and the same top edge of the card
      var card = e.closest(".facts > div, .card, .bt, .risk3 > div, .tariff") || e.parentNode;
      var key = (card.parentNode.__eqId || (card.parentNode.__eqId = Math.random())) + ":" + Math.round(card.getBoundingClientRect().top);
      (rows[key] = rows[key] || []).push(e);
    });
    Object.keys(rows).forEach(function(k){
      var row = rows[k]; if (row.length < 2) return;
      var h = Math.max.apply(null, row.map(function(e){ return e.getBoundingClientRect().height; }));
      row.forEach(function(e){ if (e.getBoundingClientRect().height < h - 1) { e.style.minHeight = h + "px"; e.setAttribute("data-eq-h", ""); } });
    });
  }
  run();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
  var t; window.addEventListener("resize", function(){ clearTimeout(t); t = setTimeout(run, 120); });
  window.addEventListener("load", run);
})();
