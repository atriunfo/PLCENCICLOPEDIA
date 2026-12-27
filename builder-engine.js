"use strict";
// Educational plant model. No network or physical I/O.
const B_TYPES={
 feeder:{label:bi("Alimentador","Feeder"),icon:"▦",kind:"out",desc:bi("Genera piezas alternadas metal/plástico","Creates alternating metal/plastic parts"),rate:2},
 belt:{label:bi("Banda","Conveyor"),icon:"▰",kind:"out",desc:bi("Transporta piezas hacia otra estación","Moves parts to the next station"),rate:1.6},
 diverter:{label:bi("Desviador","Diverter"),icon:"⇄",kind:"out",desc:bi("Q=0 → A; Q=1 → B","Q=0 → A; Q=1 → B"),rate:.8},
 bin:{label:bi("Contenedor","Bin"),icon:"▣",kind:"none",desc:bi("Recibe y cuenta piezas","Receives and counts parts"),rate:1},
 sensor:{label:bi("Sensor presencia","Presence sensor"),icon:"◉",kind:"in",desc:bi("Detecta pieza en estación enlazada","Detects part at linked station"),rate:1},
 metal:{label:bi("Detector metal","Metal detector"),icon:"◈",kind:"in",desc:bi("Detecta metal en estación enlazada","Detects metal at linked station"),rate:1},
 tank:{label:bi("Depósito","Tank"),icon:"▥",kind:"analog",desc:bi("Nivel virtual 0–100 %","Virtual 0–100% level"),rate:25},
 pump:{label:bi("Bomba","Pump"),icon:"◍",kind:"out",desc:bi("Llena depósito conectado (%/s)","Fills linked tank (%/s)"),rate:12},
 valve:{label:bi("Válvula","Valve"),icon:"⨝",kind:"out",desc:bi("Vacía depósito conectado (%/s)","Drains linked tank (%/s)"),rate:5},
 level:{label:bi("Sensor nivel","Level switch"),icon:"◑",kind:"in",desc:bi("Activo cuando nivel ≥ umbral","Active when level ≥ threshold"),rate:80},
 motor:{label:bi("Motor","Motor"),icon:"◉",kind:"out",desc:bi("RPM de referencia y rampa","RPM reference and ramp"),rate:1200},
 encoder:{label:bi("Encoder","Encoder"),icon:"◎",kind:"analog",desc:bi("Lectura virtual de velocidad RPM","Virtual RPM reading"),rate:1}
};
const B_RANGES={feeder:[.5,10,.5],belt:[.5,10,.1],diverter:[.3,5,.1],tank:[0,100,1],pump:[1,25,1],valve:[1,25,1],level:[0,100,1],motor:[0,1800,50]};
const B_PORTS={feeder:[["out","material",["belt","diverter","bin"]]],belt:[["out","material",["belt","diverter","bin"]]],diverter:[["A","material",["belt","bin"]],["B","material",["belt","bin"]]],sensor:[["sense","sense",["belt","diverter"]]],metal:[["sense","sense",["belt","diverter"]]],pump:[["flow","fluid",["tank"]]],tank:[["drain","fluid",["valve"]]],level:[["sense","sense",["tank"]]],motor:[["drive","drive",["belt"]]],encoder:[["sense","sense",["motor"]]]};
const B_COLS=6,B_ROWS=4;
const cloneB=x=>JSON.parse(JSON.stringify(x));
function bTag(n){return (B_TYPES[n.type].kind==="out"?"Q_":B_TYPES[n.type].kind==="in"?"I_":"AI_")+n.tag}
function bMakeNode(type,id,x,y,tag){return {id,type,x,y,tag:tag||"N"+id,rate:B_TYPES[type].rate}}
function bEmpty(){return {version:21,name:"Mi fábrica",nodes:[],links:[],nextId:1,mode:"lad",rungs:[],scl:""}}
function bLinkAllowed(p,from,port,to){let a=p.nodes.find(n=>n.id===from),b=p.nodes.find(n=>n.id===to);return !!a&&!!b&&from!==to&&!!(B_PORTS[a.type]||[]).find(q=>q[0]===port&&q[2].includes(b.type))}
function bTarget(p,from,port){return p.links.find(l=>l.from===from&&l.port===port)?.to}
function bSchema(p){const c={inputs:{I_Run:bi("Marcha virtual","Virtual run"),I_StopOK:bi("Permiso de paro virtual","Virtual stop permissive"),I_Aux1:bi("Entrada auxiliar 1","Auxiliary input 1"),I_Aux2:bi("Entrada auxiliar 2","Auxiliary input 2")},outputs:{},memory:{M_0:bi("Memoria BOOL 0","BOOL memory 0"),M_1:bi("Memoria BOOL 1","BOOL memory 1")},numeric:{}};for(let n of p.nodes){let kind=B_TYPES[n.type].kind,cat=kind==="out"?"outputs":kind==="in"?"inputs":kind==="analog"?"numeric":null;if(cat)c[cat][bTag(n)]=B_TYPES[n.type].label}return c}
function bCompile(p){cells.builder=bSchema(p);return compileScl(p.mode==="lad"?ladToScl(p.rungs):p.scl,"builder")}
function bDraft(p){return p.nodes.filter(n=>B_TYPES[n.type].kind==="out").map(n=>({out:bTag(n),branches:[[{tag:"I_Run",neg:false},{tag:"I_StopOK",neg:false}]]}))}
function bPreset(which){
 let p=bEmpty(),n=(type,x,y,tag,rate)=>{let a=bMakeNode(type,p.nextId++,x,y,tag);if(rate!==undefined)a.rate=rate;p.nodes.push(a);return a.id},l=(from,port,to)=>p.links.push({from,port,to});
 if(which==="sort"){p.name="Clasificación de piezas";let a=n("feeder",0,1,"FEED"),b=n("belt",1,1,"BELT1"),d=n("diverter",2,1,"DIV"),c=n("belt",3,0,"BELT_A"),e=n("belt",3,2,"BELT_B"),f=n("bin",5,0,"PLASTIC"),g=n("bin",5,2,"METAL_BIN"),s=n("metal",2,0,"METAL"),t=n("sensor",1,2,"PRESENCE");l(a,"out",b);l(b,"out",d);l(d,"A",c);l(d,"B",e);l(c,"out",f);l(e,"out",g);l(s,"sense",d);l(t,"sense",b);p.rungs=bDraft(p);p.rungs.find(r=>r.out==="Q_DIV").branches[0].push({tag:"I_METAL",neg:false});}
 if(which==="water"){p.name="Control de nivel";let a=n("pump",0,1,"PUMP"),b=n("tank",2,1,"LEVEL",25),c=n("valve",4,1,"DRAIN",5),d=n("level",2,0,"HIGH",80),e=n("level",2,2,"LOW",30);l(a,"flow",b);l(b,"drain",c);l(d,"sense",b);l(e,"sense",b);p.rungs=[{out:"M_0",branches:[[{tag:"I_Run"},{tag:"I_StopOK"},{tag:"I_HIGH",neg:true},{tag:"I_LOW",neg:true}],[{tag:"I_Run"},{tag:"I_StopOK"},{tag:"I_HIGH",neg:true},{tag:"M_0"}]]},{out:"Q_PUMP",branches:[[{tag:"M_0"}]]},{out:"Q_DRAIN",branches:[[{tag:"I_Run"},{tag:"I_StopOK"}]]}]}
 if(which==="motor"){p.name="Motor y encoder";let a=n("feeder",0,1,"FEED"),b=n("belt",2,1,"BELT"),c=n("bin",4,1,"BIN"),d=n("motor",2,2,"MOTOR"),e=n("encoder",3,2,"ENC");l(a,"out",b);l(b,"out",c);l(d,"drive",b);l(e,"sense",d);p.rungs=bDraft(p)}
 p.scl=ladToScl(p.rungs);return p
}
function bPlant(p){let schema=bSchema(p),states={};for(let n of p.nodes)states[n.id]={part:null,clock:0,level:n.type==="tank"?n.rate:0,rpm:0,count:0,metal:0,plastic:0,fault:false};return {states,bits:Object.fromEntries([...Object.keys(schema.outputs),...Object.keys(schema.memory)].map(k=>[k,false])),input:{I_Run:false,I_StopOK:true,I_Aux1:false,I_Aux2:false},time:0,scan:0,serial:0,history:[],blocked:0}}
function bImage(p,s){const v={...s.input};for(let n of p.nodes){let st=s.states[n.id],t=s.states[bTarget(p,n.id,"sense")];if(n.type==="sensor")v[bTag(n)]=!st.fault&&!!t?.part;if(n.type==="metal")v[bTag(n)]=!st.fault&&!!t?.part?.metal;if(n.type==="level")v[bTag(n)]=!st.fault&&!!t&&t.level>=n.rate;if(n.type==="tank")v[bTag(n)]=st.level;if(n.type==="encoder")v[bTag(n)]=st.fault?0:(t?.rpm||0)}return v}
function bScan(p,s,rules,dt=.1){
 const schema=bSchema(p),img=bImage(p,s),v={...s.bits,...img},written=new Set(rules.map(r=>r.name));for(let k in schema.outputs)if(!written.has(k))v[k]=false;for(let r of rules)v[r.name]=!!r.f(v);for(let k in s.bits)s.bits[k]=v[k];
 const st=s.states,on=n=>!!s.bits[bTag(n)]&&!st[n.id].fault;
 // First update rotational dynamics and fluid flows from the PLC output image.
 for(let n of p.nodes)if(n.type==="motor")st[n.id].rpm+=((on(n)?n.rate:0)-st[n.id].rpm)*Math.min(1,dt/1.2);
 let change={};for(let n of p.nodes){if(n.type==="pump"&&on(n)){let t=bTarget(p,n.id,"flow");if(t)change[t]=(change[t]||0)+n.rate*dt}if(n.type==="tank"){let valve=p.nodes.find(x=>x.id===bTarget(p,n.id,"drain"));if(valve&&on(valve))change[n.id]=(change[n.id]||0)-valve.rate*dt}}
 for(let n of p.nodes)if(n.type==="tank")st[n.id].level=Math.max(0,Math.min(100,st[n.id].level+(change[n.id]||0)));
 // Discrete pieces: one piece per transport station. Transfers are synchronous.
 for(let n of p.nodes)if(n.type==="feeder"&&on(n)&&!st[n.id].part){st[n.id].clock+=dt;if(st[n.id].clock>=n.rate){st[n.id].clock=0;st[n.id].part={metal:s.serial++%2===0,progress:1}}}
 const transfers=[],occupied=new Set(p.nodes.filter(n=>st[n.id].part).map(n=>n.id));
 for(let n of p.nodes){const a=st[n.id],part=a.part;if(!part)continue;if(n.type==="belt"){let drive=p.links.find(l=>l.port==="drive"&&l.to===n.id),factor=drive?st[drive.from].rpm/1200:1;if(on(n))part.progress=Math.min(1,part.progress+dt*factor/n.rate)}if(n.type==="diverter"&&!a.fault)part.progress=Math.min(1,part.progress+dt/n.rate);if(part.progress<1||a.fault||(n.type==="belt"&&!on(n))||(n.type==="feeder"&&!on(n))||(n.type==="diverter"&&!s.input.I_Run))continue;
 let port=n.type==="diverter"?(on(n)?"B":"A"):"out",dst=bTarget(p,n.id,port),target=p.nodes.find(x=>x.id===dst);if(!target||st[dst].fault||(target.type!=="bin"&&occupied.has(dst))){s.blocked++;continue}if(target.type!=="bin")occupied.add(dst);transfers.push([n.id,dst,part,target.type])}
 for(let [from,to,part,type] of transfers){st[from].part=null;if(type==="bin"){st[to].count++;st[to][part.metal?"metal":"plastic"]++}else st[to].part={metal:part.metal,progress:0}}
 s.scan++;s.time+=dt;if(s.scan%5===0){s.history.push({time:+s.time.toFixed(1),...bImage(p,s),...s.bits});if(s.history.length>1200)s.history.shift()}return s
}
function bValidate(raw){
 if(!raw||raw.version!==21||!Array.isArray(raw.nodes)||raw.nodes.length>24||!Array.isArray(raw.links)||raw.links.length>60)throw Error("Formato de proyecto no válido / Invalid project format");
 let p=bEmpty(),ids=new Set(),tags=new Set(),positions=new Set();p.name=String(raw.name||"Proyecto").slice(0,80);
 for(let n of raw.nodes){if(!n||!Object.hasOwn(B_TYPES,n.type)||!Number.isInteger(n.id)||n.id<1||n.id>9999||ids.has(n.id)||!Number.isInteger(n.x)||!Number.isInteger(n.y)||n.x<0||n.x>=6||n.y<0||n.y>=4||positions.has(n.x+":"+n.y)||!/^[_A-Z][A-Z0-9_]{0,19}$/.test(n.tag)||tags.has(n.tag)||["RUN","STOPOK","AUX1","AUX2"].includes(n.tag)||!Number.isFinite(n.rate))throw Error("Componente inválido / Invalid component");
  let range=B_RANGES[n.type];if(range&&(n.rate<range[0]||n.rate>range[1]))throw Error("Parámetro fuera de rango / Parameter out of range");ids.add(n.id);tags.add(n.tag);positions.add(n.x+":"+n.y);p.nodes.push({id:n.id,type:n.type,x:n.x,y:n.y,tag:n.tag,rate:n.rate})}
 for(let l of raw.links){if(!l||!bLinkAllowed(p,l.from,l.port,l.to)||p.links.some(a=>a.from===l.from&&a.port===l.port)||l.port==="drive"&&p.links.some(a=>a.port==="drive"&&a.to===l.to)||l.port==="drain"&&p.links.some(a=>a.port==="drain"&&a.to===l.to))throw Error("Conexión inválida / Invalid link");p.links.push({from:l.from,port:l.port,to:l.to})}
 p.nextId=Math.max(0,...ids)+1;p.mode=raw.mode==="scl"?"scl":"lad";p.scl=String(raw.scl||"").slice(0,20000);p.rungs=Array.isArray(raw.rungs)?raw.rungs.slice(0,100).map(r=>({out:String(r.out).slice(0,50),branches:Array.isArray(r.branches)?r.branches.slice(0,12).map(b=>Array.isArray(b)?b.slice(0,20).map(c=>({tag:String(c.tag).slice(0,50),neg:!!c.neg})):[]):[]})):[];
 return p
}
function bAudit(p,rules){let result=[],add=(es,en,pass,detail)=>result.push({name:bi(es,en),pass,detail});let schema=bSchema(p);add("Componentes + actuadores","Components + actuators",p.nodes.length>0&&Object.keys(schema.outputs).length>0,p.nodes.length+" / "+Object.keys(schema.outputs).length);let missing=p.nodes.filter(n=>(B_PORTS[n.type]||[]).some(a=>a[0]!=="drive"&&!bTarget(p,n.id,a[0])));add("Puertos requeridos conectados","Required ports connected",missing.length===0,missing.map(n=>n.tag).join(", ")||"OK");let s=bPlant(p);s.input.I_Run=true;for(let i=0;i<450;i++)bScan(p,s,rules);let bins=p.nodes.filter(n=>n.type==="bin"),count=bins.reduce((a,n)=>a+s.states[n.id].count,0);let motors=p.nodes.filter(n=>n.type==="motor"),tanks=p.nodes.filter(n=>n.type==="tank");add("Ejecución del proceso (45 s)","Process execution (45 s)",bins.length?count>0:motors.length?motors.some(n=>s.states[n.id].rpm>10):tanks.length?tanks.some(n=>Math.abs(s.states[n.id].level-n.rate)>1):false,bins.length?count+" parts":motors.length?motors.map(n=>Math.round(s.states[n.id].rpm)+" RPM").join(", "):tanks.map(n=>s.states[n.id].level.toFixed(1)+"%").join(", "));s.input.I_Run=false;s.input.I_StopOK=false;for(let i=0;i<5;i++)bScan(p,s,rules);add("Órdenes de salida a cero al paro","Output commands zero at stop",Object.keys(schema.outputs).every(k=>!s.bits[k]),Object.entries(s.bits).filter(([k,v])=>k.startsWith("Q_")&&v).map(([k])=>k).join(", ")||"OK");return result}
