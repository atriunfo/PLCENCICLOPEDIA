"use strict";
// Original educational HMI project format, linked to the v2.1 virtual plant.
const H_COLS=12,H_ROWS=8;
const H_TYPES={
 text:{label:bi("Texto","Text"),icon:"T",w:4,h:1},
 button:{label:bi("Pulsador BOOL","BOOL button"),icon:"▣",w:3,h:1},
 lamp:{label:bi("Piloto","Indicator"),icon:"●",w:3,h:1},
 number:{label:bi("Lectura digital","Digital value"),icon:"123",w:4,h:2},
 slider:{label:bi("Referencia RPM","RPM setpoint"),icon:"↔",w:4,h:2},
 gauge:{label:bi("Instrumento","Gauge"),icon:"◴",w:4,h:3},
 tank:{label:bi("Barra de nivel","Level bar"),icon:"▥",w:3,h:3},
 trend:{label:bi("Tendencia","Trend"),icon:"⌁",w:8,h:3},
 alarm:{label:bi("Resumen alarmas","Alarm summary"),icon:"!",w:4,h:2},
 nav:{label:bi("Navegación","Navigation"),icon:"→",w:3,h:1}
};
const H_COLORS={orange:"#ff9a45",teal:"#53d6c3",green:"#5cdb98",blue:"#70b9ff",red:"#ff727e",white:"#e6eef4"};
const hc=x=>JSON.parse(JSON.stringify(x));
function hMeta(factory){
 const s=bSchema(factory),m={};for(let [k,v] of Object.entries(s.inputs))m[k]={label:v,type:"BOOL",write:["I_Run","I_StopOK","I_Aux1","I_Aux2"].includes(k),unit:""};
 for(let [k,v] of Object.entries({...s.outputs,...s.memory}))m[k]={label:v,type:"BOOL",write:false,unit:""};
 for(let n of factory.nodes){if(["tank","encoder"].includes(n.type))m[bTag(n)]={label:B_TYPES[n.type].label,type:"REAL",write:false,unit:n.type==="tank"?"%":"RPM",min:0,max:n.type==="tank"?100:1800};
 if(n.type==="motor")m["SP_"+n.tag]={label:bi("Referencia "+n.tag,"Setpoint "+n.tag),type:"REAL",write:true,unit:"RPM",min:0,max:1800};
 if(n.type==="bin")m["COUNT_"+n.tag]={label:bi("Piezas "+n.tag,"Parts "+n.tag),type:"REAL",write:false,unit:"pcs",min:0,max:100};
 m["FAULT_"+n.tag]={label:bi("Falla "+n.tag,"Fault "+n.tag),type:"BOOL",write:false,unit:""}}
 m.SYS_Time={label:bi("Tiempo virtual","Virtual time"),type:"REAL",write:false,unit:"s",min:0,max:60};
 m.SYS_Scans={label:bi("Ciclos PLC","PLC scans"),type:"REAL",write:false,unit:"",min:0,max:600};m.SYS_Parts={label:bi("Piezas terminadas","Completed parts"),type:"REAL",write:false,unit:"pcs",min:0,max:100};return m
}
function hValues(factory,plant){let v={...bImage(factory,plant),...plant.bits};for(let n of factory.nodes){let a=plant.states[n.id];if(n.type==="motor")v["SP_"+n.tag]=n.rate;if(n.type==="bin")v["COUNT_"+n.tag]=a.count;v["FAULT_"+n.tag]=!!a.fault}v.SYS_Time=plant.time;v.SYS_Scans=plant.scan;v.SYS_Parts=factory.nodes.filter(n=>n.type==="bin").reduce((a,n)=>a+plant.states[n.id].count,0);return v}
function hWrite(factory,plant,k,value){let m=hMeta(factory)[k];if(!m?.write)return false;if(m.type==="BOOL"){plant.input[k]=!!value;return true}let n=factory.nodes.find(n=>n.type==="motor"&&"SP_"+n.tag===k);if(n&&Number.isFinite(Number(value))){n.rate=Math.max(m.min,Math.min(m.max,Number(value)));return true}return false}
function hAllowed(meta,type){return Object.keys(meta).filter(k=>type==="button"?meta[k].type==="BOOL"&&meta[k].write:type==="lamp"?meta[k].type==="BOOL":type==="slider"?meta[k].type==="REAL"&&meta[k].write:["number","gauge","tank","trend"].includes(type)?meta[k].type==="REAL":false)}
function hWidget(type,id,x,y,meta,over={}){let d=H_TYPES[type],tag=hAllowed(meta,type)[0]||"";return {id,type,x,y,w:d.w,h:d.h,label:d.label.es,tag,tag2:"",action:"toggle",color:"teal",min:meta[tag]?.min??0,max:meta[tag]?.max??100,target:"",...over}}
function hOverlap(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}
function hSlot(screen,w,h){for(let y=0;y<=H_ROWS-h;y++)for(let x=0;x<=H_COLS-w;x++)if(!screen.widgets.some(a=>hOverlap(a,{x,y,w,h})))return [x,y];return null}
function hNew(factory,template=true){
 let m=hMeta(factory),p={version:22,name:"HMI · "+factory.name,factory:hc(factory),screens:[{id:"s1",name:"Operación",widgets:[]},{id:"s2",name:"Diagnóstico",widgets:[]}],alarms:[],next:1,selected:"s1"};
 const add=(s,type,x,y,w,h,label,tag,extra={})=>{p.screens[s].widgets.push(hWidget(type,"w"+p.next++,x,y,m,{w,h,label,tag:tag||"",...extra}))};
 if(template){let motor=factory.nodes.find(n=>n.type==="motor"),enc=factory.nodes.find(n=>n.type==="encoder"),tank=factory.nodes.find(n=>n.type==="tank"),q=motor?bTag(motor):tank?(factory.nodes.find(n=>n.type==="pump")?bTag(factory.nodes.find(n=>n.type==="pump")):"I_Run"):(Object.keys(bSchema(factory).outputs)[0]||"I_Run"),main=enc?bTag(enc):tank?bTag(tank):"SYS_Parts",span=m[main]?.max||100;
 add(0,"text",0,0,9,1,factory.name);add(0,"nav",9,0,3,1,"Diagnóstico",null,{target:"s2",color:"orange"});
 add(0,"button",0,1,3,1,"MARCHA","I_Run",{action:"set",color:"green"});add(0,"button",3,1,3,1,"PARO","I_Run",{action:"reset",color:"red"});add(0,"lamp",6,1,3,1,"Salida PLC",q);add(0,"alarm",9,1,3,2,"Alarmas");
 add(0,tank?"tank":"gauge",0,2,4,4,tank?"Nivel de depósito":enc?"Velocidad real":"Producción",main,{max:span});
 if(motor){add(0,"slider",4,2,5,2,"Referencia RPM","SP_"+motor.tag,{max:1800});add(0,"number",4,4,5,2,"RPM encoder",main,{max:span})}else{add(0,"number",4,2,5,2,tank?"Nivel (%)":"Piezas entregadas",main,{max:span});add(0,"lamp",4,4,5,2,"Permiso de paro","I_StopOK")}
 add(0,"trend",0,6,12,2,"Tendencia del proceso",main,{tag2:motor?"SP_"+motor.tag:"",max:span});
 add(1,"text",0,0,9,1,"Diagnóstico del proceso");add(1,"nav",9,0,3,1,"Operación",null,{target:"s1",color:"orange"});add(1,"alarm",0,1,4,2,"Alarmas activas");
 add(1,"number",4,1,4,2,"Tiempo virtual","SYS_Time",{max:60});add(1,"number",8,1,4,2,"Ciclos","SYS_Scans",{max:600});
 let list=factory.nodes.filter(n=>B_TYPES[n.type].kind==="out").slice(0,4);for(let [i,n] of list.entries())add(1,"lamp",(i%2)*6,3+Math.floor(i/2),6,1,n.tag,bTag(n));add(1,"trend",0,5,12,3,"Histórico de proceso",main,{max:span});
 for(let n of factory.nodes)p.alarms.push({id:"a"+p.next++,label:"Falla · "+n.tag,tag:"FAULT_"+n.tag,op:"on",value:0,severity:"high"});
 if(tank)p.alarms.push({id:"a"+p.next++,label:"Nivel alto de aviso",tag:bTag(tank),op:"gt",value:85,severity:"warn"});
 }
 return p
}
function hValidate(raw){
 if(!raw||raw.version!==22||!Array.isArray(raw.screens)||raw.screens.length<1||raw.screens.length>8||!Array.isArray(raw.alarms)||raw.alarms.length>48)throw Error("Formato HMI inválido / Invalid HMI format");
 let factory=bValidate(raw.factory),m=hMeta(factory),ids=new Set(),all=new Set(),p={version:22,name:String(raw.name||"Proyecto HMI").slice(0,80),factory,screens:[],alarms:[],selected:"",next:1};
 const validId=(k,prefix)=>typeof k==="string"&&new RegExp("^"+prefix+"[0-9]{1,8}$").test(k),norm=(v,min,max)=>Number.isFinite(+v)?Math.max(min,Math.min(max,+v)):min;
 for(let s of raw.screens){if(!s||!validId(s.id,"s")||ids.has(s.id)||!Array.isArray(s.widgets)||s.widgets.length>48)throw Error("Pantalla inválida / Invalid screen");ids.add(s.id);let wlist=[];
 for(let w of s.widgets){if(!w||!Object.hasOwn(H_TYPES,w.type)||!validId(w.id,"w")||all.has(w.id)||![w.x,w.y,w.w,w.h].every(Number.isInteger)||w.x<0||w.y<0||w.w<1||w.h<1||w.x+w.w>12||w.y+w.h>8||wlist.some(a=>hOverlap(a,w)))throw Error("Objeto inválido o solapado / Invalid or overlapping object");
 all.add(w.id);let allowed=hAllowed(m,w.type);let tag=allowed.includes(w.tag)?w.tag:"",tag2=w.type==="trend"&&allowed.includes(w.tag2)?w.tag2:"";let min=norm(w.min,-100000,999999),max=norm(w.max,min+.1,1000000);wlist.push({id:w.id,type:w.type,x:w.x,y:w.y,w:w.w,h:w.h,label:String(w.label??"").slice(0,80),tag,tag2,action:["set","reset","toggle"].includes(w.action)?w.action:"toggle",color:Object.hasOwn(H_COLORS,w.color)?w.color:"teal",min,max,target:String(w.target||"").slice(0,10)})}
 p.screens.push({id:s.id,name:String(s.name||"Pantalla").slice(0,50),widgets:wlist})}
 for(let s of p.screens)for(let w of s.widgets)if(w.type==="nav"&&!ids.has(w.target))w.target="";
 for(let a of raw.alarms){if(!a||!validId(a.id,"a")||all.has(a.id)||!Object.hasOwn(m,a.tag)||!(m[a.tag].type==="BOOL"?["on","off"]:["gt","lt"]).includes(a.op))throw Error("Alarma inválida / Invalid alarm");all.add(a.id);p.alarms.push({id:a.id,label:String(a.label||a.tag).slice(0,80),tag:a.tag,op:a.op,value:norm(a.value,-100000,1000000),severity:a.severity==="high"?"high":"warn"})}
 p.selected=ids.has(raw.selected)?raw.selected:p.screens[0].id;p.next=1+Math.max(0,...[...ids,...all].map(k=>+k.slice(1)));return p
}
function hAlarmState(){return {active:{},log:[]}}
function hProcessAlarms(p,a,vals,time){for(let r of p.alarms){let v=vals[r.tag],cond=v!==undefined&&(r.op==="on"?v===true:r.op==="off"?v===false:r.op==="gt"?v>r.value:v<r.value),old=a.active[r.id];
 if(cond&&!old){a.active[r.id]={time,ack:false};a.log.push({time,id:r.id,label:r.label,tag:r.tag,event:"ACTIVE",value:v,severity:r.severity})}
 else if(!cond&&old){delete a.active[r.id];a.log.push({time,id:r.id,label:r.label,tag:r.tag,event:"CLEAR",value:v,severity:r.severity})}}
 if(a.log.length>2000)a.log.splice(0,a.log.length-2000)}
function hAck(p,a,id,vals,time){let r=p.alarms.find(x=>x.id===id),s=a.active[id];if(!r||!s||s.ack)return false;s.ack=true;a.log.push({time,id,label:r.label,tag:r.tag,event:"ACK",value:vals[r.tag],severity:r.severity});return true}
