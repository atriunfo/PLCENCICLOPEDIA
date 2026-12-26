"use strict";
const bi=(es,en)=>({es,en});
const common={I_Run:bi("Orden de marcha","Run request"),I_StopOK:bi("Permiso de paro","Stop permissive")};
const cells={
sort:{name:bi("Clasificación de piezas","Part sorting"),cat:bi("Célula 01 · logística","Cell 01 · logistics"),desc:bi("Dos cintas y un desviador separan piezas metálicas y plásticas.","Two conveyors and a diverter sort metal and plastic parts."),inputs:{...common,I_Zone:bi("Pieza en clasificación","Part at sorting zone"),I_Metal:bi("Detector metálico","Metal detector"),I_Jam:bi("Atasco","Jam")},outputs:{Q_Belt1:bi("Cinta 1","Belt 1"),Q_Belt2:bi("Cinta 2","Belt 2"),Q_Diverter:bi("Desviador","Diverter")},memory:{},numeric:{},faults:{jam:bi("Atasco de pieza","Part jam"),sensor:bi("Detector metálico defectuoso","Metal sensor failure")},program:[["Q_Belt1",["I_Run","I_StopOK","!I_Jam"]],["Q_Belt2",["Q_Belt1"]],["Q_Diverter",["Q_Belt1","I_Zone","I_Metal"]]]},
bands:{name:bi("Tres bandas secuenciales","Three sequential conveyors"),cat:bi("Célula 02 · transporte","Cell 02 · transport"),desc:bi("Arranque de aguas abajo hacia aguas arriba, con confirmaciones de marcha.","Downstream-to-upstream startup with running confirmations."),inputs:{...common,I_Ready3:bi("Banda 3 confirmada","Belt 3 confirmed"),I_Ready2:bi("Banda 2 confirmada","Belt 2 confirmed"),I_Jam:bi("Atasco","Jam")},outputs:{Q_Belt3:bi("Banda 3","Belt 3"),Q_Belt2:bi("Banda 2","Belt 2"),Q_Belt1:bi("Banda 1","Belt 1")},memory:{},numeric:{},faults:{jam:bi("Atasco en banda 2","Belt 2 jam"),feedback:bi("Pérdida de confirmación B3","Lost B3 feedback")},program:[["Q_Belt3",["I_Run","I_StopOK","!I_Jam"]],["Q_Belt2",["Q_Belt3","I_Ready3"]],["Q_Belt1",["Q_Belt2","I_Ready2"]]]},
tank:{name:bi("Alternancia de dos bombas","Alternating pumps"),cat:bi("Célula 03 · fluidos","Cell 03 · fluids"),desc:bi("Llenado, vaciado y selección virtual de bomba principal por ciclo.","Filling, draining and virtual lead pump selection each cycle."),inputs:{...common,I_Low:bi("Nivel bajo ≤30 %","Low level ≤30%"),I_High:bi("Nivel alto ≥80 %","High level ≥80%"),I_LeadA:bi("Selector virtual A","Virtual lead selector A"),I_FaultA:bi("Falla A","Pump A fault"),I_FaultB:bi("Falla B","Pump B fault")},outputs:{Q_PumpA:bi("Bomba A","Pump A"),Q_PumpB:bi("Bomba B","Pump B")},memory:{M_Fill:bi("Memoria de llenado","Fill latch")},numeric:{AI_Level:bi("Nivel (%)","Level (%)")},faults:{pumpA:bi("Bomba A no disponible","Pump A unavailable"),pumpB:bi("Bomba B no disponible","Pump B unavailable")},program:[["M_Fill",["I_Run","I_StopOK","!I_High","I_Low"],["I_Run","I_StopOK","!I_High","M_Fill"]],["Q_PumpA",["M_Fill","I_LeadA","!I_FaultA"],["M_Fill","!I_LeadA","I_FaultB","!I_FaultA"]],["Q_PumpB",["M_Fill","!I_LeadA","!I_FaultB"],["M_Fill","I_LeadA","I_FaultA","!I_FaultB"]]]},
motor:{name:bi("Motor y encoder","Motor and encoder"),cat:bi("Célula 04 · movimiento","Cell 04 · motion"),desc:bi("Variador virtual, referencia de velocidad y diagnóstico del encoder.","Virtual drive, speed reference and encoder diagnostics."),inputs:{...common,I_DriveReady:bi("Variador disponible","Drive ready"),I_EncoderOK:bi("Encoder disponible","Encoder OK"),I_Overload:bi("Sobrecarga","Overload"),I_Reverse:bi("Sentido inverso","Reverse")},outputs:{Q_Run:bi("Marcha motor","Motor run"),Q_Reverse:bi("Sentido inverso","Reverse direction")},memory:{},numeric:{AI_SetRPM:bi("Referencia RPM","RPM reference"),AI_RPM:bi("RPM encoder","Encoder RPM")},faults:{encoder:bi("Pérdida de encoder","Encoder loss"),overload:bi("Sobrecarga simulada","Simulated overload"),drive:bi("Variador no disponible","Drive not ready")},program:[["Q_Run",["I_Run","I_StopOK","I_DriveReady","I_EncoderOK","!I_Overload"]],["Q_Reverse",["Q_Run","I_Reverse"]]]}
};
function defaultRungs(id){return cells[id].program.map(([out,...branches])=>({out,branches:branches.map(b=>b.map(s=>({tag:s.replace(/^!/,""),neg:s[0]==="!"})))}))}
function ladToScl(rungs){return rungs.map(r=>r.out+" := "+r.branches.map(b=>"("+b.map(c=>(c.neg?"NOT ":"")+c.tag).join(" AND ")+")").join(" OR ")+";").join("\n")}
function compileScl(src,id){
 const c=cells[id], types={}; for(const k of [...Object.keys(c.inputs),...Object.keys(c.outputs),...Object.keys(c.memory)])types[k.toUpperCase()]=[k,"bool"];for(const k of Object.keys(c.numeric))types[k.toUpperCase()]=[k,"num"];
 const writable=new Set([...Object.keys(c.outputs),...Object.keys(c.memory)]), t=[];let pos=0;
 const clean=src.replace(/\/\*[\s\S]*?\*\//g," ").replace(/\/\/[^\n]*/g," ");
 const re=/\s+|:=|>=|<=|<>|[();=<>]|[A-Za-z_]\w*|\d+(?:\.\d+)?/y;
 while(pos<clean.length){re.lastIndex=pos;const m=re.exec(clean);if(!m)throw Error("Token inválido / Invalid token: "+clean.slice(pos,pos+15));if(!/^\s+$/.test(m[0]))t.push(m[0].toUpperCase());pos=re.lastIndex}
 let i=0;function get(){return t[i]}function take(x){if(get()===x){i++;return true}return false}function req(x){if(!take(x))throw Error("Se esperaba / Expected "+x+" · "+(get()||"EOF"))}
 function atom(){if(take("(")){const a=expr();req(")");return a}let token=t[i++];if(token==="TRUE"||token==="FALSE")return ["bool",()=>token==="TRUE"];if(/^\d/.test(token||""))return ["num",()=>Number(token)];if(!types[token])throw Error("Variable desconocida / Unknown tag: "+(token||"EOF"));const [k,ty]=types[token];return [ty,v=>v[k]]}
 function compare(){let a=atom();const op=get();if(["=", "<>",">","<",">=","<="].includes(op)){i++;let b=atom();if(a[0]!==b[0]||(["<",">","<=",">="].includes(op)&&a[0]!=="num"))throw Error("Tipos incompatibles / Type mismatch");return ["bool",v=>{let x=a[1](v),y=b[1](v);return op==="="?x===y:op==="<>"?x!==y:op===">"?x>y:op==="<"?x<y:op===">="?x>=y:x<=y}]}return a}
 function bool(a){if(a[0]!=="bool")throw Error("Se esperaba BOOL / Expected BOOL");return a[1]}
 function unary(){if(take("NOT")){const a=bool(unary());return ["bool",v=>!a(v)]}return compare()}
 function group(next,ops){let a=next();while(ops.includes(get())){let op=t[i++],x=bool(a),y=bool(next());a=["bool",v=>op==="AND"?x(v)&&y(v):op==="OR"?x(v)||y(v):x(v)!==y(v)]}return a}
 function expr(){return group(()=>group(unary,["AND"]),["OR","XOR"])}
 const rules=[];while(i<t.length){const name=types[t[i++]]?.[0];if(!writable.has(name))throw Error("Destino no escribible / Not writable: "+(name||t[i-1]));req(":=");const f=bool(expr());req(";");rules.push({name,f});if(rules.length>100)throw Error("Máximo / Maximum: 100")}
 if(!rules.length)throw Error("Programa vacío / Empty program");return rules;
}
function makePlant(id){return {id,time:0,cycles:0,cmd:false,stopOK:true,faults:{},hmi:{auto:true,drain:6,setpoint:1200,reverse:false},bits:Object.fromEntries([...Object.keys(cells[id].outputs),...Object.keys(cells[id].memory)].map(k=>[k,false])),pieces:[],feed:0,serial:0,good:0,bad:0,delivered:0,violations:0,ready2:0,ready3:0,level:25,leadA:true,fillCycles:0,pumpA:0,pumpB:0,maxLevel:25,rpm:0,angle:0,history:[]}}
function addPiece(p,metal){if(p.pieces.some(a=>a.x<1.1))return false;p.pieces.push({x:.35,metal:metal??(p.serial%2===0),classified:false,lane:0,z:0});p.serial++;return true}
function inputImage(p){let v={I_Run:p.cmd,I_StopOK:p.stopOK};if(p.id==="sort"){let part=p.pieces.find(a=>a.x>=5.0&&a.x<=6.1&&!a.classified);Object.assign(v,{I_Zone:!!part,I_Metal:!!part?.metal&&!p.faults.sensor,I_Jam:!!p.faults.jam})}if(p.id==="bands")Object.assign(v,{I_Ready3:p.ready3>=.8&&!p.faults.feedback,I_Ready2:p.ready2>=.8,I_Jam:!!p.faults.jam});if(p.id==="tank")Object.assign(v,{I_Low:p.level<=30,I_High:p.level>=80,I_LeadA:p.leadA,I_FaultA:!!p.faults.pumpA,I_FaultB:!!p.faults.pumpB,AI_Level:p.level});if(p.id==="motor")Object.assign(v,{I_DriveReady:!p.faults.drive,I_EncoderOK:!p.faults.encoder,I_Overload:!!p.faults.overload,I_Reverse:p.hmi.reverse,AI_SetRPM:p.hmi.setpoint,AI_RPM:p.faults.encoder?0:p.rpm});return v}
function scan(p,rules,dt=.1){
 const v={...p.bits,...inputImage(p)},c=cells[p.id],written=new Set(rules.map(r=>r.name));for(const q of Object.keys(c.outputs))if(!written.has(q))v[q]=false;
 for(const r of rules)v[r.name]=!!r.f(v);
 for(const k of Object.keys(p.bits))p.bits[k]=v[k];
 const b=p.bits;
 if(p.id==="sort"||p.id==="bands"){
  if(p.id==="bands"){if(b.Q_Belt2&&!v.I_Ready3||b.Q_Belt1&&!v.I_Ready2)p.violations++;p.ready3=b.Q_Belt3?p.ready3+dt:0;p.ready2=b.Q_Belt2?p.ready2+dt:0}
  if(p.hmi.auto&&b.Q_Belt1&&!p.faults.jam){p.feed+=dt;if(p.feed>=2.4&&addPiece(p)){p.feed=0}}
  for(const a of p.pieces){let q=p.id==="sort"?(a.x<5.5?b.Q_Belt1:b.Q_Belt2):(a.x<4?b.Q_Belt1:a.x<8?b.Q_Belt2:b.Q_Belt3);if(q&&!p.faults.jam){
    const old=a.x;a.x+=dt*1.65;
    if(p.id==="sort"&&!a.classified&&old<5.5&&a.x>=5.5){a.classified=true;a.lane=b.Q_Diverter?1:0}
    if(p.id==="sort"&&a.classified&&a.lane)a.z=Math.min(2.4,a.z+dt*1.7);
  }}
  p.pieces=p.pieces.filter(a=>{if(a.x<11.8)return true;p.delivered++;if(p.id==="sort"){if(!!a.lane===a.metal)p.good++;else p.bad++}return false});
 }else if(p.id==="tank"){
  const a=b.Q_PumpA&&!p.faults.pumpA,bb=b.Q_PumpB&&!p.faults.pumpB,old=p.level; if(a)p.pumpA+=dt;if(bb)p.pumpB+=dt;
  p.level=Math.min(100,Math.max(0,p.level+(14*(Number(a)+Number(bb))-p.hmi.drain)*dt));p.maxLevel=Math.max(p.maxLevel,p.level);if(old<80&&p.level>=80){p.leadA=!p.leadA;p.fillCycles++}if(a&&bb)p.violations++;
 }else{
  const target=b.Q_Run&&!p.faults.drive&&!p.faults.overload?p.hmi.setpoint:0;p.rpm+=(target-p.rpm)*Math.min(1,dt/1.2);p.angle+=(b.Q_Reverse?-1:1)*p.rpm*dt*Math.PI/30;
 }
 p.time+=dt;p.cycles++;if(p.cycles%5===0){p.history.push({t:p.time,...getTrend(p)});if(p.history.length>180)p.history.shift()}return p;
}
function getTrend(p){return p.id==="motor"?{a:p.hmi.setpoint,b:p.faults.encoder?0:p.rpm}:p.id==="tank"?{a:p.level,b:(p.bits.Q_PumpA||p.bits.Q_PumpB)?100:0}:p.id==="sort"?{a:p.good,b:p.bad}:{a:p.delivered,b:p.violations}}
function runTests(id,rules){
 const result=[];const add=(es,en,ok,detail,pts)=>result.push({name:bi(es,en),ok:!!ok,detail,pts});
 const run=(p,s)=>{for(let i=0;i<Math.round(s*10);i++)scan(p,rules)};const p=makePlant(id);p.cmd=true;run(p,id==="tank"?95:id==="motor"?9:45);
 if(id==="sort"){add("Clasificación correcta","Correct sorting",p.good>=6&&p.bad===0,p.good+" / "+p.bad,40);p.cmd=false;run(p,1);add("Paro de cintas","Conveyors stop",!p.bits.Q_Belt1&&!p.bits.Q_Belt2,"Q_Belt1 / Q_Belt2",30);p.cmd=true;p.faults.jam=true;run(p,1);add("Respuesta a atasco","Jam response",!p.bits.Q_Belt1&&!p.bits.Q_Belt2,"I_Jam",30)}
 if(id==="bands"){add("Secuencia y producción","Sequence and throughput",p.delivered>=3&&p.violations===0,p.delivered+" / "+p.violations,40);p.cmd=false;run(p,1);add("Paro de tres bandas","Three belts stop",!Object.values(p.bits).some(Boolean),"Q_Belt1/2/3",30);p.cmd=true;p.faults.jam=true;run(p,1);add("Bloqueo por atasco","Jam interlock",!Object.values(p.bits).some(Boolean),"I_Jam",30)}
 if(id==="tank"){add("Alternancia y ciclos","Alternation and cycles",p.fillCycles>=2&&p.pumpA>0&&p.pumpB>0,p.fillCycles+" ciclos / cycles",40);add("Límite y exclusividad","Limit and exclusivity",p.maxLevel<=81&&p.violations===0,p.maxLevel.toFixed(1)+"%",30);const f=makePlant(id);f.cmd=true;f.faults.pumpA=true;run(f,1);add("Respaldo ante falla A","Backup on pump A fault",!f.bits.Q_PumpA&&f.bits.Q_PumpB,"Q_PumpB",30)}
 if(id==="motor"){add("Seguimiento de 1200 RPM","1200 RPM tracking",Math.abs(p.rpm-1200)<50,p.rpm.toFixed(0)+" RPM",40);p.cmd=false;run(p,8);add("Paro y desaceleración","Stop and deceleration",!p.bits.Q_Run&&p.rpm<100,p.rpm.toFixed(0)+" RPM",30);p.cmd=true;p.faults.encoder=true;run(p,1);add("Bloqueo por encoder","Encoder interlock",!p.bits.Q_Run,"I_EncoderOK",30)}
 return result;
}
