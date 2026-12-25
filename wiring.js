"use strict";
const KEY="plcpedia.wiring.v1.8";
const blank=()=>({wires:[],notes:"",verified:false,tests:[],assisted:false});
const empty=()=>({lang:"es",projector:false,active:"digital",alias:"",records:{}});
const COLORS=[["auto","#8297a2",tr("Automático","Automatic")],["red","#ff7474",tr("Rojo","Red")],["blue","#76bfff",tr("Azul","Blue")],["green","#70e0aa",tr("Verde","Green")],["amber","#ffc16f",tr("Ámbar","Amber")],["purple","#c1a5ff",tr("Violeta","Purple")],["white","#eaf2fa",tr("Blanco","White")]];
const KINDCOLOR={power:"red",ref:"blue",digital:"green",analog:"amber",process:"purple"};
const $=id=>document.getElementById(id);
const clip=(v,n)=>String(v??"").slice(0,n);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pinsFor=s=>s.devices.flatMap(d=>d.pins.map(p=>({...p,device:d.id,deviceName:d.name})));
const stBy=id=>stations.find(s=>s.id===id);
const wireKey=(a,b)=>[a,b].sort().join("|");
const fmt=(n,dec=0)=>n===null||n===undefined?"—":Number(n).toLocaleString(lang==="es"?"es-MX":"en-US",{minimumFractionDigits:dec,maximumFractionDigits:dec});
let storageOK=true,db=empty();
function cleanData(raw){
 const d=empty();if(!raw||typeof raw!=="object")return d;
 d.lang=raw.lang==="en"?"en":"es";d.projector=!!raw.projector;d.active=stBy(raw.active)?raw.active:"digital";d.alias=clip(raw.alias,80);
 for(const st of stations){let r=raw.records?.[st.id];if(!r||typeof r!=="object")continue;const ids=new Set(pinsFor(st).map(p=>p.id)),seen=new Set();
   let ws=Array.isArray(r.wires)?r.wires.filter(w=>w&&ids.has(w.a)&&ids.has(w.b)&&w.a!==w.b&&COLORS.some(c=>c[0]===w.color)&&!seen.has(wireKey(w.a,w.b))&&seen.add(wireKey(w.a,w.b))).slice(0,150).map(w=>({a:w.a,b:w.b,color:w.color})):[];let verified=!!r.verified;
   let tests=verified&&topology(st,ws).valid&&Array.isArray(r.tests)&&r.tests.length===st.tests.length?st.tests.map((t,i)=>({index:i,pass:r.tests[i]?.pass===true})):[];d.records[st.id]={wires:ws,notes:clip(r.notes,4000),verified,tests,assisted:!!r.assisted};
 }
 return d;
}
try{const r=localStorage.getItem(KEY);if(r)db=cleanData(JSON.parse(r));}catch(e){storageOK=false;}
let lang=db.lang,station=stBy(db.active),selected=null,color="auto",diagnostic=null,power=false,run=false,fault=false,value=station.range?.[3]??0,hints=false,hoverWire=-1,toastTimer;
const L=(es,en)=>lang==="es"?es:en,T=x=>x?.[lang]??"";
const record=()=>db.records[station.id]||(db.records[station.id]=blank());
function save(){try{localStorage.setItem(KEY,JSON.stringify(db));storageOK=true;}catch(e){storageOK=false;}}
function notify(msg){$("toast").textContent=msg;$("toast").hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,3300);}
function persistNotice(){if(!storageOK)notify(L("No se pudo guardar; descarga el informe antes de cerrar.","Storage unavailable; download the report before closing."));}
function pinMap(st){return new Map(pinsFor(st).map(p=>[p.id,p]));}
function label(id,st=station){let p=pinMap(st).get(id);return p?T(p.deviceName)+" · "+p.label:id;}
function shortLabel(id,st=station){let p=pinMap(st).get(id);return p?p.label:id;}
function topology(st,wires){
 const pins=pinsFor(st),ids=pins.map(p=>p.id),parent=new Map(ids.map(id=>[id,id]));
 const root=x=>{let r=x;while(parent.get(r)!==r)r=parent.get(r);while(parent.get(x)!==x){let next=parent.get(x);parent.set(x,r);x=next;}return r};
 for(const w of wires){if(!parent.has(w.a)||!parent.has(w.b))continue;parent.set(root(w.a),root(w.b));}
 let groups=new Map();for(const id of ids){let r=root(id);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(id);}
 let current=[...groups.values()], candidates=[st.nets,...(st.alternatives||[])].map(nets=>{
   const expected=new Map(nets.flatMap((g,i)=>g.map(v=>[v,i]))),complete=[],missing=[],cross=[];
   for(let i=0;i<nets.length;i++){let g=nets[i],component=groups.get(root(g[0]));if(g.every(v=>component.includes(v))&&component.every(v=>expected.get(v)===i))complete.push(i);else if(!g.every(v=>root(v)===root(g[0])))missing.push(g);}
   for(let g of current){if(g.length<2)continue;let mapped=new Set(g.map(v=>expected.has(v)?expected.get(v):"unused"));if(mapped.has("unused")||mapped.size>1)cross.push(g);}
   return {nets,current,complete,missing,cross,valid:complete.length===nets.length&&cross.length===0};
 });
 candidates.sort((a,b)=> Number(b.valid)-Number(a.valid)||b.complete.length-a.complete.length||a.cross.length-b.cross.length||a.missing.length-b.missing.length);
 return candidates[0];
}
function simModel(st,s){
 if(!s.power)return {signal:null,percent:null,rpm:null,actual:null,output:0,feedback:0,alarm:false};
 const val=Number(s.value||0),bad=!!s.fault,run=!!s.run;
 switch(st.id){
  case "digital":return {output:run&&!bad?1:0,stop:bad?0:1,alarm:bad};
  case "voltage":return {signal:bad?0:val/10,percent:bad?0:val,raw:Math.round((bad?0:val)*27648/100),alarm:false};
  case "current":return {signal:bad?0:4+16*val/100,percent:bad?null:val,alarm:bad};
  case "rtd":return {signal:bad?null:100*(1+.0039083*val-.0000005775*val*val),temperature:bad?null:val,alarm:bad};
  case "encoder":return {signal:bad?0:val*600/60,rpm:bad?0:val,actual:val,alarm:bad&&val>0};
  case "contactor":return {output:run?1:0,feedback:run&&!bad?1:0,alarm:run&&bad};
  case "drive":{let actual=run?val:0,rpm=bad?0:actual;return {signal:val/180,actual,rpm,frequency:rpm*600/60,output:run?1:0,alarm:bad&&actual>0}}
 }
 return {};
}
function testSuite(st){return st.tests.map((t,i)=>{let v=simModel(st,{power:true,run:false,fault:false,value:st.range?.[3]??0,...t.settings});return {index:i,pass:!!t.check(v)}});}
function scoreFor(st,r){let d=topology(st,r.wires),w=r.verified?Math.round(70*d.complete.length/d.nets.length):0;let f=r.verified&&d.valid?Math.round(20*r.tests.filter(t=>t.pass).length/st.tests.length):0;let n=r.notes.trim().length>=12?10:0;return {w,f,n,total:w+f+n,complete:d.valid&&r.verified&&r.tests.length===st.tests.length&&r.tests.every(t=>t.pass)}}
function wireColor(w){const pm=pinMap(station),p=pm.get(w.a),q=pm.get(w.b);let c=w.color;if(c==="auto"){c=p.kind===q.kind?KINDCOLOR[p.kind]:p.kind==="power"||q.kind==="power"?"red":p.kind==="ref"||q.kind==="ref"?"blue":KINDCOLOR[p.kind]||"white"}return COLORS.find(x=>x[0]===c)?.[1]||"#fff";}
function changeWiring(){let r=record();r.verified=false;r.tests=[];power=false;run=false;fault=false;diagnostic=null;save();renderBench();renderDiagnostic();renderSimulation();renderGrade();renderStations();persistNotice();}
function addWire(a,b){let r=record();if(a===b){notify(L("Selecciona otro borne.","Choose another terminal."));return false;}if(r.wires.some(w=>wireKey(w.a,w.b)===wireKey(a,b))){notify(L("Ese cable ya existe.","That wire already exists."));return false;}if(r.wires.length>=150){notify(L("Límite de cables.","Wire limit reached."));return false;}r.wires.push({a,b,color});selected=null;changeWiring();return true;}
function pinClick(id){if(selected===null){selected=id;paintPins();return;}if(selected===id){selected=null;paintPins();return;}addWire(selected,id);}
function renderStations(){let completed=0;$("stations").innerHTML=stations.map((s,i)=>{let c=scoreFor(s,db.records[s.id]||blank()).complete;completed+=Number(c);return '<button class="station" data-station="'+s.id+'" aria-current="'+(s.id===station.id)+'" data-done="'+c+'"><span>'+String(i+1).padStart(2,"0")+(c?" · ✓":"")+'</span>'+esc(T(s.short))+'</button>'}).join("");$("stations").querySelectorAll("[data-station]").forEach(b=>b.onclick=()=>selectStation(b.dataset.station));$("progress").textContent=completed+" / "+stations.length;$("progressbar").style.width=completed/stations.length*100+"%";}
function selectStation(id){if(!stBy(id))return;station=stBy(id);db.active=id;selected=null;color="auto";hints=false;power=false;run=false;fault=false;value=station.range?.[3]??0;hoverWire=-1;diagnostic=record().verified?topology(station,record().wires):null;save();renderAll();}
function renderLesson(){ $("lesson-cat").textContent=T(station.cat);$("lesson-title").textContent=T(station.title);$("lesson-goal").textContent=T(station.goal);$("hintbox").hidden=!hints;$("hintbox").innerHTML='<h3>'+L("Pistas de la estación","Station hints")+'</h3><ul class="hints">'+station.hints.map(x=>'<li>'+esc(T(x))+'</li>').join("")+'</ul>';$("hint").setAttribute("aria-expanded",String(hints));$("notes").value=record().notes;$("alias").value=db.alias;
 $("reference").innerHTML=station.refs.map(k=>'<a href="'+REF[k].url+'" target="_blank" rel="noopener">'+esc(T(REF[k].title))+' ↗</a>').join("")+'<p class="muted">'+L("Las direcciones y los rangos de los módulos reales se deben confirmar en la configuración de hardware. Los valores aquí son modelos ideales o supuestos explícitos.","Real module addresses and ranges must be confirmed in the hardware configuration. Values here are ideal models or explicit assumptions.")+'</p>';
}
function renderBench(){
 const r=record();$("devices").innerHTML=station.devices.map(d=>'<article class="device"><div class="device-head"><span class="device-icon">'+esc(d.icon)+'</span><div><h3>'+esc(T(d.name))+'</h3><small>'+esc(T(d.sub))+'</small></div></div><div class="pins">'+d.pins.map(p=>'<button class="pin" data-pin="'+p.id+'" data-kind="'+p.kind+'" aria-pressed="false"><span class="pin-dot"></span><span class="pin-label">'+esc(p.label)+'<small>'+esc(T(p.desc))+'</small></span><span class="pin-count"></span></button>').join("")+'</div></article>').join("");
 $("devices").querySelectorAll("[data-pin]").forEach(b=>b.onclick=()=>pinClick(b.dataset.pin));
 $("legend").innerHTML=[["power",L("Alimentación","Power"),"#ff9292"],["ref",L("Referencia","Reference"),"#8dc8f9"],["digital",L("Digital","Digital"),"#80e5bb"],["analog",L("Analógica / RTD","Analog / RTD"),"#ffc675"],["process",L("Enlace funcional","Functional link"),"#c5b1ff"]].map(x=>'<span><i style="background:'+x[2]+'"></i>'+x[1]+'</span>').join("");
 $("colors").innerHTML=COLORS.map(c=>'<button class="color" type="button" data-color="'+c[0]+'" style="--c:'+c[1]+'" aria-label="'+esc(T(c[2]))+'" title="'+esc(T(c[2]))+'" aria-pressed="'+(c[0]===color)+'">'+(c[0]==="auto"?"A":"")+'</button>').join("");$("colors").querySelectorAll("[data-color]").forEach(b=>b.onclick=()=>{color=b.dataset.color;$("colors").querySelectorAll("[data-color]").forEach(z=>z.setAttribute("aria-pressed",String(z.dataset.color===color)))});
 $("wireCount").textContent=r.wires.length+" "+L("cables","wires");$("undo").disabled=!r.wires.length;
 $("wirelist").innerHTML=r.wires.length?r.wires.map((w,i)=>'<div class="wire-row" data-wire="'+i+'"><i style="--c:'+wireColor(w)+'"></i><span>'+esc(label(w.a))+' ↔ '+esc(label(w.b))+'</span><button data-delete="'+i+'" aria-label="'+esc(L("Quitar cable ","Remove wire ")+(i+1))+'">×</button></div>').join(""):'<div class="muted">'+L("Todavía no hay cables. Selecciona un borne y después otro.","No wires yet. Select one terminal and then another.")+'</div>';
 $("wirelist").querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>{record().wires.splice(Number(b.dataset.delete),1);hoverWire=-1;selected=null;changeWiring()});
 $("wirelist").querySelectorAll("[data-wire]").forEach(row=>{row.onmouseenter=()=>{hoverWire=Number(row.dataset.wire);drawWires()};row.onmouseleave=()=>{hoverWire=-1;drawWires()}});
 paintPins();requestAnimationFrame(drawWires);
}
function livePins(){
 if(!power||!record().verified||!diagnostic?.valid)return new Set();
 let v=simModel(station,{power,run,fault,value}),p=[];
 for(const n of station.nets){if(n.some(id=>["ps+","ref+"].includes(id)))p.push(...n);}
 if(station.id==="digital"){if(v.output)p.push("q0","led");if(v.stop)p.push("s2o","i1")}
 if(station.id==="voltage"&&!fault)p.push("potout","ai0");
 if(station.id==="current"&&!fault)p.push("tx-","rx+");
 if(station.id==="rtd"&&!fault)p.push("a1","a2","b","sense1","sense2","senseb");
 if(station.id==="encoder"&&v.signal>0)p.push("enc-a","intin","intout","hsc");
 if(station.id==="contactor"){if(v.output)p.push("q0","drvin","drvout","coilcmd");if(v.feedback)p.push("fb","fbmon")}
 if(station.id==="drive"){if(v.output)p.push("hmi-run","plc-run","plc-do","vfd-run","vfd-speed","motor-cmd");if(v.signal>0)p.push("plc-ao","vfd-ai","hmi-ref","plc-sp");if(v.actual>0)p.push("motor-rpm","enc-motion");if(v.rpm>0)p.push("enc-pulses","plc-hsc")}
 return new Set(p);
}
function paintPins(){
 const counts=new Map(),errs=new Set(diagnostic?.cross.flat()||[]),active=livePins();
 record().wires.forEach(w=>{counts.set(w.a,(counts.get(w.a)||0)+1);counts.set(w.b,(counts.get(w.b)||0)+1)});
 $("devices").querySelectorAll("[data-pin]").forEach(p=>{let id=p.dataset.pin; p.classList.toggle("selected",id===selected);p.classList.toggle("connected",counts.has(id));p.classList.toggle("error",errs.has(id));p.classList.toggle("live",active.has(id));p.setAttribute("aria-pressed",String(id===selected));p.querySelector(".pin-count").textContent=counts.has(id)?"×"+counts.get(id):"";});
 $("selection").textContent=selected?L("Seleccionado: ","Selected: ")+label(selected)+L(" · elige el otro borne (ESC cancela)."," · select the other terminal (ESC cancels)."):L("Selecciona dos bornes. Usa × en la lista para quitar un cable.","Select two terminals. Use the wire list to remove a wire.");drawWires();
}
function drawWires(){
 const canvas=$("wires"),b=$("bench");if(!b||!canvas)return;const br=b.getBoundingClientRect(),w=b.clientWidth,h=b.clientHeight;if(!w||!h)return;
 const dpr=Math.min(2,window.devicePixelRatio||1);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 const ctx=canvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 const positions=new Map();$("devices").querySelectorAll("[data-pin]").forEach(p=>{const d=p.querySelector(".pin-dot").getBoundingClientRect(),card=p.closest(".device").getBoundingClientRect();positions.set(p.dataset.pin,{x:d.left+d.width/2-br.left,y:d.top+d.height/2-br.top,left:card.left-br.left,right:card.right-br.left,top:card.top-br.top,bottom:card.bottom-br.top})});
 const rows=[...new Set([...positions.values()].map(p=>p.top))].sort((a,b)=>a-b).map(top=>({top,bottom:Math.max(...[...positions.values()].filter(p=>p.top===top).map(p=>p.bottom))}));
 const live=livePins();let list=record().wires.map((q,i)=>({q,i}));if(hoverWire>=0)list.sort((a,b)=>Number(a.i===hoverWire)-Number(b.i===hoverWire));
 for(let {q,i} of list){let a=positions.get(q.a),b=positions.get(q.b);if(!a||!b)continue;const lane=7+(i%5)*4;let ax=Math.max(2,a.left-lane),bx=Math.max(2,b.left-lane);let active=power&&live.has(q.a)&&live.has(q.b),highlight=i===hoverWire;
  ctx.save();ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(ax,a.y);
  if(Math.abs(ax-bx)<6){let x=Math.max(2,Math.min(ax,bx));ctx.lineTo(x,a.y);ctx.lineTo(x,b.y)}
  else{let y;const lower=Math.max(a.top,b.top),idx=rows.findIndex(r=>r.top===lower);if(a.top!==b.top&&idx>0)y=(rows[idx-1].bottom+rows[idx].top)/2+(i%4-1.5)*5;else y=Math.max(3,lower-8-(i%4)*5);ctx.lineTo(ax,y);ctx.lineTo(bx,y);ctx.lineTo(bx,b.y)}
  ctx.lineTo(b.x,b.y);ctx.lineCap="round";ctx.lineJoin="round";ctx.strokeStyle="#08151d";ctx.globalAlpha=.9;ctx.lineWidth=highlight?8:5;ctx.stroke();ctx.strokeStyle=wireColor(q);ctx.lineWidth=highlight?5:active?3.6:2.6;ctx.globalAlpha=hoverWire>=0&&!highlight?.24:active||highlight?1:.87;ctx.stroke();ctx.restore();
 }
}
function renderDiagnostic(){
 const badge=$("diagnosticBadge"),box=$("diagnosis");badge.className="pill";
 if(!diagnostic){badge.textContent=L("Sin validar","Not validated");box.innerHTML='<div class="item">'+L("Valida después de tender los cables. El diagnóstico compara redes eléctricas funcionales, no solo el orden de los cables.","Validate after wiring. Diagnostics compare functional electrical nets, not merely wire order.")+'</div>';return;}
 let d=diagnostic;badge.textContent=d.valid?L("Correcto","Correct"):L("Corregir","Correct errors");badge.classList.add(d.valid?"ok":"bad");let items='<div class="item '+(d.valid?"ok":"warn")+'"><strong>'+d.complete.length+" / "+d.nets.length+" "+L("redes correctas","correct nets")+'</strong></div>';
 if(d.valid)items+='<div class="item ok">'+L("Circuito funcional correcto. Puedes activar la simulación virtual.","Functional circuit is correct. You can enable virtual simulation.")+'</div>';
 for(const c of d.cross){const pm=pinMap(station);let powerShort=c.some(id=>pm.get(id).kind==="power")&&c.some(id=>pm.get(id).kind==="ref");items+='<div class="item bad"><strong>'+ (powerShort?L("Posible corto virtual alimentación–referencia","Possible virtual supply–reference short"):L("Redes incompatibles unidas","Incompatible nets joined"))+'</strong><p>'+esc(c.map(x=>label(x)).join(" · "))+'</p></div>'}
 if(d.missing.length)items+='<div class="item warn"><strong>'+d.missing.length+" "+(d.missing.length===1?L("red incompleta","incomplete net"):L("redes incompletas","incomplete nets"))+'</strong><p>'+L("Revisa señales y referencias. Usa las pistas para orientarte.","Review signals and references. Use the hints for guidance.")+'</p></div>';
 if(record().assisted)items+='<div class="item">'+L("Modo ejemplo: el circuito fue cargado con ayuda. El resultado es formativo.","Example mode: the circuit was loaded with assistance. The result is formative.")+'</div>';
 box.innerHTML=items;paintPins();
}
function validate(){diagnostic=topology(station,record().wires);record().verified=true;record().tests=[];power=false;run=false;fault=false;save();renderDiagnostic();renderSimulation();renderGrade();renderStations();notify(diagnostic.valid?L("Topología validada.","Topology validated."):L("Revisa las conexiones indicadas.","Review the indicated connections."));persistNotice();}
function renderSimulation(){
 let can=!!diagnostic?.valid&&record().verified;let button=$("power"),badge=$("powerBadge");button.disabled=!can;button.classList.toggle("active",power);button.textContent=power?L("Desactivar simulación","Disable simulation"):L("Activar simulación","Enable simulation");badge.className="pill"+(power?" ok":"");badge.textContent=power?"RUN":"OFF";
 let html='<div class="control-box">';
 if(station.range){html+='<label class="range-field"><span>'+esc(T(station.sliderName))+' · <strong id="rangeValue">'+fmt(value)+'</strong></span><input id="slider" type="range" min="'+station.range[0]+'" max="'+station.range[1]+'" step="'+station.range[2]+'" value="'+value+'" '+(!power?"disabled":"")+'></label>'}
 if(station.control==="run"||station.control==="drive"){html+='<div class="sim-buttons"><button id="start" class="runbtn" '+(!power?"disabled":"")+'>'+L("Marcha","Start")+'</button><button id="stop" class="stopbtn" '+(!power?"disabled":"")+'>'+L("Paro","Stop")+'</button></div>'}
 html+='<button id="fault" class="faultbtn'+(fault?" active":"")+'" aria-pressed="'+fault+'" '+(!power?"disabled":"")+'>'+esc(T(station.fault))+'</button><p id="faultinfo" class="muted" '+(!fault?"hidden":"")+'>'+esc(T(station.faultInfo))+'</p>';
 if(station.id==="drive"||station.id==="encoder"||station.id==="contactor"){html+='<div class="motor"><div class="motor-disc" id="motorIcon"><i></i></div><div><strong>'+L("Motor/eje virtual","Virtual motor/shaft")+'</strong><p class="muted" id="motorText">—</p></div></div>'}
 html+='</div>';$("controls").innerHTML=html;
 if($("slider"))$("slider").oninput=e=>{value=+e.target.value;$("rangeValue").textContent=fmt(value);renderMetrics();};
 if($("start"))$("start").onclick=()=>{if(station.id==="digital"&&fault){run=false;notify(L("Paro abierto: marcha inhibida.","Open stop: start inhibited."))}else run=true;renderMetrics()};
 if($("stop"))$("stop").onclick=()=>{run=false;renderMetrics()};
 $("fault").onclick=()=>{fault=!fault;if(station.id==="digital"&&fault)run=false;$("fault").classList.toggle("active",fault);$("fault").setAttribute("aria-pressed",String(fault));$("faultinfo").hidden=!fault;renderMetrics()};
 $("test").disabled=!can;renderMetrics();
}
function metric(name,val,unit="", cls=""){return '<div class="metric"><small>'+esc(name)+'</small><strong class="'+cls+'">'+esc(val)+(unit&&val!=="—"?" "+esc(unit):"")+'</strong></div>'}
function renderMetrics(){
 let v=simModel(station,{power,run,fault,value});let html="",on=v=>power?String(v):"—",status=L("Normal","Normal");
 if(station.id==="digital"){html=metric("I0.1 · "+L("Paro NC","Stop NC"),on(v.stop??0))+metric("Q0.0 · "+L("Indicador","Indicator"),on(v.output),"",v.output?"good":"");}
 if(station.id==="voltage"){html=metric(L("Tensión medida","Measured voltage"),fmt(v.signal,2),"V")+metric(L("Normalizado ideal","Ideal normalized"),fmt(power?v.percent/100:null,2))+metric(L("Escala didáctica","Didactic scale"),fmt(v.raw))+metric(L("Porcentaje","Percentage"),fmt(v.percent,1),"%");}
 if(station.id==="current"){html=metric(L("Corriente medida","Measured current"),fmt(v.signal,2),"mA")+metric(L("Nivel escalado","Scaled level"),fmt(v.percent,1),"%");}
 if(station.id==="rtd"){html=metric(L("Resistencia ideal","Ideal resistance"),fmt(v.signal,2),"Ω")+metric(L("Temperatura","Temperature"),fmt(v.temperature,1),"°C");}
 if(station.id==="encoder"){html=metric(L("Pulsos por segundo","Pulses per second"),fmt(v.signal),"Hz")+metric(L("Velocidad medida","Measured speed"),fmt(v.rpm),"RPM")+metric(L("Velocidad de eje","Shaft speed"),fmt(v.actual),"RPM");}
 if(station.id==="contactor"){html=metric(L("Orden de bobina","Coil command"),on(v.output),"",v.output?"good":"")+metric(L("Confirmación","Feedback"),on(v.feedback),"",v.feedback?"good":"");}
 if(station.id==="drive"){html=metric(L("Orden RUN","RUN command"),on(v.output))+metric(L("Referencia analógica","Analog reference"),fmt(v.signal,2),"V")+metric(L("RPM del motor ideal","Ideal motor RPM"),fmt(v.actual),"RPM")+metric(L("RPM del encoder","Encoder RPM"),fmt(v.rpm),"RPM")+metric(L("Frecuencia pulsos","Pulse frequency"),fmt(v.frequency),"Hz");}
 html+=metric(L("Diagnóstico","Diagnostics"),power?(v.alarm?L("ALARMA","ALARM"):status):"—","",v.alarm?"bad":power?"good":"");$("metrics").innerHTML=html;
 if($("motorIcon")){let spinning=station.id==="contactor"?v.feedback===1:(v.actual||0)>0;$("motorIcon").classList.toggle("spinning",!!power&&spinning);$("motorText").textContent=power?(station.id==="contactor"?(spinning?L("Actuador activo","Actuator on"):L("Actuador parado","Actuator stopped")):fmt(v.actual)+" RPM"):"—";}
 paintPins();
}
function renderGrade(){let s=scoreFor(station,record());$("score").textContent=s.total;$("scoreparts").innerHTML='<div><span>'+L("Redes correctas","Correct nets")+'</span><b>'+s.w+' / 70</b></div><div><span>'+L("Pruebas virtuales","Virtual tests")+'</span><b>'+s.f+' / 20</b></div><div><span>'+L("Bitácora (registro ≥12 caracteres)","Log (entry ≥12 characters)")+'</span><b>'+s.n+' / 10</b></div>'+(record().assisted?'<p class="muted">'+L("Con ayuda de ejemplo","With example assistance")+'</p>':'');
 const r=record();$("testresults").innerHTML=r.tests.length?r.tests.map(x=>'<div class="testrow'+(!x.pass?" fail":"")+'"><b>'+(x.pass?"✓":"×")+'</b><div><strong>'+esc(T(station.tests[x.index].name))+'</strong><p class="muted">'+esc(T(station.tests[x.index].expected))+'</p></div></div>').join(""):"";
}
function renderAll(){document.documentElement.lang=lang;document.body.classList.toggle("projector",db.projector);$("project").setAttribute("aria-pressed",String(db.projector));$("lang").textContent=lang==="es"?"EN":"ES";$("lang").setAttribute("aria-label",lang==="es"?"English":"Español");document.querySelectorAll("[data-es][data-en]").forEach(e=>e.textContent=e.dataset[lang]);document.querySelectorAll("[data-placeholder-es]").forEach(e=>e.placeholder=lang==="es"?e.dataset.placeholderEs:e.dataset.placeholderEn);renderStations();renderLesson();renderBench();renderDiagnostic();renderSimulation();renderGrade();persistNotice()}
function makeReport(){return {format:"PLCpedia-Wiring-v1.8",alias:db.alias,timestamp:new Date().toISOString(),exercises:stations.map(st=>{let r=db.records[st.id]||blank(),s=scoreFor(st,r),d=topology(st,r.wires);return {id:st.id,title:st.title.es,score:s.total,wiringPoints:s.w,testPoints:s.f,logPoints:s.n,validated:r.verified&&d.valid,completed:s.complete,assisted:r.assisted,wires:r.wires,correctNets:d.complete.length,totalNets:d.nets.length,tests:r.tests.map(x=>({name:st.tests[x.index].name.es,pass:x.pass})),notes:r.notes}})}}
function download(name,content,mime){let u=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function cell(v){let s=String(v??"");if(/^\s*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
$("undo").onclick=()=>{if(record().wires.length){record().wires.pop();selected=null;changeWiring()}};
$("validate").onclick=validate;
$("power").onclick=()=>{if(!record().verified||!diagnostic?.valid)return;power=!power;run=false;fault=false;renderSimulation()};
$("test").onclick=()=>{if(!record().verified||!diagnostic?.valid)return;record().tests=testSuite(station);save();renderGrade();renderStations();notify(L("Pruebas virtuales ejecutadas.","Virtual tests executed."));persistNotice()};
$("hint").onclick=()=>{hints=!hints;renderLesson()};
$("solution").onclick=()=>{if(!confirm(L("¿Cargar la conexión de ejemplo? Reemplaza los cables de esta práctica y queda marcada como asistida.","Load example wiring? This replaces current wires and marks the exercise as assisted.")))return;record().wires=station.nets.flatMap(net=>net.slice(1).map(id=>({a:net[0],b:id,color:"auto"})));record().assisted=true;selected=null;changeWiring();notify(L("Ejemplo cargado. Valida el circuito.","Example loaded. Validate the circuit."))};
$("reset").onclick=()=>{if(!confirm(L("¿Reiniciar esta práctica? Se borran sus cables, resultados y bitácora.","Reset this exercise? Its wires, results and notes will be deleted.")))return;db.records[station.id]=blank();save();selectStation(station.id)};
$("notes").oninput=e=>{record().notes=clip(e.target.value,4000);save();renderGrade()};$("alias").oninput=e=>{db.alias=clip(e.target.value,80);save()};
$("export").onclick=()=>download("PLCpedia_cableado_informe.json",JSON.stringify(makeReport(),null,2),"application/json");
$("csv").onclick=()=>{let r=makeReport(),rows=[["Alias","Estación","Calificación","Redes correctas","Redes totales","Pruebas virtuales","Asistida","Completada","Bitácora"],...r.exercises.map(x=>[r.alias,x.title,x.score,x.correctNets,x.totalNets,x.tests.filter(t=>t.pass).length,x.assisted?"Sí":"No",x.completed?"Sí":"No",x.notes])];download("PLCpedia_cableado_informe.csv","\uFEFF"+rows.map(x=>x.map(cell).join(",")).join("\r\n"),"text/csv;charset=utf-8")};
$("print").onclick=()=>window.print();
$("lang").onclick=()=>{lang=lang==="es"?"en":"es";db.lang=lang;save();renderAll()};
$("project").onclick=()=>{db.projector=!db.projector;save();renderAll();requestAnimationFrame(drawWires)};
$("full").onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else notify(L("Pantalla completa no disponible","Fullscreen unavailable"))}catch(e){notify(L("Pantalla completa no disponible","Fullscreen unavailable"))}};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&selected){selected=null;paintPins()}});
window.addEventListener("resize",()=>requestAnimationFrame(drawWires));
if(typeof ResizeObserver!=="undefined")new ResizeObserver(()=>requestAnimationFrame(drawWires)).observe($("bench"));
diagnostic=record().verified?topology(station,record().wires):null;
renderAll();
