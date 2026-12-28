"use strict";
// PLCpedia v2.4 — deterministic classroom simulation. No physical I/O, sockets or broker.
const D_META={
 RPM:bi("RPM medidas","Measured RPM"),SP_RPM:bi("Referencia RPM","RPM setpoint"),TEMP_C:bi("Temperatura","Temperature"),VIB_MM_S:bi("Vibración","Vibration"),
 RUN:bi("Línea en marcha","Line running"),PLANNED:bi("Turno activo","Shift active"),STOPPED:bi("Paro durante turno","Stop during shift"),
 TOTAL:bi("Piezas totales","Total parts"),GOOD:bi("Piezas buenas","Good parts"),REJECT:bi("Piezas rechazadas","Rejected parts"),TRACK_ERR:bi("Error de velocidad","Speed error"),WEAR:bi("Desgaste simulado","Simulated wear")
};
const D_UNITS={RPM:"RPM",SP_RPM:"RPM",TEMP_C:"°C",VIB_MM_S:"mm/s",TOTAL:"pcs",GOOD:"pcs",REJECT:"pcs",TRACK_ERR:"RPM",WEAR:"%"};
const D_BOOL=new Set(["RUN","PLANNED","STOPPED"]);
const D_CAP=1800,D_IDEAL=2,D_STEP=.1;
function dClamp(v,a,b){return Math.max(a,Math.min(b,v))}
function dLine(){return {kind:"line",t:0,planned:0,runTime:0,sp:1500,rpm:0,actual:0,temp:29,vib:1.15,wear:0,cmd:false,shift:true,fault:"none",total:0,good:0,reject:0,progress:0,serial:0,downtime:{operator:0,jam:0},rng:921345}}
function dNoise(s){s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0;return s.rng/4294967296-.5}
function dRunning(s){return s.shift&&s.cmd&&s.fault!=="jam"&&s.sp>0}
function dLineTick(s,dt=D_STEP){
 s.t+=dt;const running=dRunning(s);if(s.shift){s.planned+=dt;if(running)s.runTime+=dt;else s.downtime[s.fault==="jam"?"jam":"operator"]+=dt}
 if(s.fault==="wear"&&running)s.wear=dClamp(s.wear+dt*1.35,0,100);
 const target=running?s.sp*(1-.0045*s.wear):0;s.actual+=(target-s.actual)*Math.min(1,dt/1.1);
 s.rpm=s.fault==="encoder"?0:Math.max(0,s.actual+(running?dNoise(s)*12:0));
 const heat=running?38+24*s.actual/1500+.28*s.wear:29;s.temp+=(heat-s.temp)*dt/14;
 s.vib=Math.max(.25,(running?1.2+.00018*s.actual+.062*s.wear:.4)+dNoise(s)*.18);
 if(running){s.progress+=dt*dClamp(s.actual/1500,0,1)/D_IDEAL;while(s.progress>=1-1e-9){s.progress=Math.max(0,s.progress-1);s.total++;s.serial++;const reject=s.fault==="quality"?s.serial%3===0:s.wear>35?s.serial%5===0:s.serial%20===0;if(reject)s.reject++;else s.good++}}
 return s
}
function dOee(s){if(!s||s.kind!=="line")return null;const a=s.planned>0?s.runTime/s.planned:null,p=s.runTime>0?s.total*D_IDEAL/s.runTime:null,q=s.total>0?s.good/s.total:null;return {a,p,q,o:a!==null&&p!==null&&q!==null?a*p*q:null,planned:s.planned,run:s.runTime,stop:Math.max(0,s.planned-s.runTime),total:s.total,good:s.good,reject:s.reject,ideal:D_IDEAL,downtime:{...s.downtime}}}
function dLineValues(s){const r=dRunning(s);return {RPM:s.rpm,SP_RPM:s.sp,TEMP_C:s.temp,VIB_MM_S:s.vib,RUN:r,PLANNED:s.shift,STOPPED:s.shift&&!r,TOTAL:s.total,GOOD:s.good,REJECT:s.reject,TRACK_ERR:r?Math.abs(s.sp-s.rpm):0,WEAR:s.wear}}
function dLineMeta(){return Object.fromEntries(Object.entries(D_META).map(([k,label])=>[k,{label,type:D_BOOL.has(k)?"BOOL":"REAL",unit:D_UNITS[k]||"",min:0,max:k==="VIB_MM_S"?10:k==="TEMP_C"?100:k==="WEAR"?100:k.includes("RPM")||k==="TRACK_ERR"?1800:100}]))}
function dSourceFrom(raw){if(raw?.version===23)return nValidate(raw);if(raw?.version===22)return nIntegrate(hValidate(raw));if(raw?.version===21)return nIntegrate(hNew(bValidate(raw)));throw Error("Formato esperado v21, v22 o v23 / Expected v21, v22 or v23 format")}
function dNetSources(p){return p.nodes.filter(n=>!nIsBridge(n)&&Object.keys(nMeta(p,n.id)).length>0)}
function dDefaultNode(p){return p.hmiNode&&dNetSources(p).some(n=>n.id===p.hmiNode)?p.hmiNode:dNetSources(p)[0]?.id||""}
function dNetworkValues(p,s,node){const meta=nMeta(p,node),device=p.nodes.find(n=>n.id===node),values={},quality={};for(let k of Object.keys(meta)){const inCh=p.channels.filter(c=>c.enabled&&((c.op==="read"&&c.src===node&&c.local===k)||(c.op==="write"&&c.dst===node&&c.remote===k)));let good=!!device?.online,code=good?"GOOD":"OFFLINE";
 if(good&&inCh.length){const states=inCh.map(c=>s.channels[c.id]);good=states.every(x=>x&&x.rx>0&&x.code==="OK");code=good?"GOOD":states.find(x=>x?.code!=="OK")?.code||"WAIT"}
 if(node===p.hmiNode&&p.hmi&&!meta[k].operator&&!inCh.length){good=false;code="NO_CHANNEL"}
 const val=nValue(p,s,node,k);values[k]=typeof val==="boolean"||Number.isFinite(val)?val:null;quality[k]=good&&values[k]!==null?"GOOD":code==="GOOD"?"BAD":code
 }return {values,quality}}
function dDefaultRules(meta,isLine){
 const rules=[];if(isLine)rules.push({id:"a1",tag:"TEMP_C",op:">=",limit:65,label:"Temperatura alta / High temperature"},{id:"a2",tag:"VIB_MM_S",op:">=",limit:4.5,label:"Vibración alta / High vibration"},{id:"a3",tag:"STOPPED",op:"true",limit:0,label:"Paro de producción / Production stop"});
 else {const tags=Object.keys(meta),k=tags.find(k=>meta[k].type==="REAL")||tags[0];if(k)rules.push({id:"a1",tag:k,op:"bad",limit:0,label:"Calidad de dato / Data quality"})}
 return rules
}
function dAlarmState(){return {active:{},events:[],serial:0}}
function dEvent(a,t,r,state,value,quality){a.events.push({id:++a.serial,t,rule:r.id,label:r.label,tag:r.tag,state,value,quality});if(a.events.length>1000)a.events.shift()}
function dAlarmTick(a,rules,rec){for(let r of rules){let v=rec.values[r.tag],q=rec.quality[r.tag]||"MISSING",valid=q==="GOOD";let hit=r.op==="bad"?(!valid):valid&&(r.op===">="?typeof v==="number"&&v>=r.limit:r.op==="<="?typeof v==="number"&&v<=r.limit:r.op==="true"?v===true:v===false);let old=a.active[r.id];if(hit&&!old){a.active[r.id]={since:rec.t,ack:false,value:v,quality:q};dEvent(a,rec.t,r,"ACTIVE",v,q)}else if(old&&hit){old.value=v;old.quality=q}else if(old&&!hit){
 // On a bad-quality value a process condition is unknown, not cleared.
 if(!valid&&r.op!=="bad")continue;dEvent(a,rec.t,r,"CLEAR",v,q);delete a.active[r.id]}}}
function dAck(a,rules,t,id){for(let r of rules){const x=a.active[r.id];if(x&&!x.ack&&(!id||r.id===id)){x.ack=true;dEvent(a,t,r,"ACK",x.value,x.quality)}}}
function dRuleValid(r,meta){return !!meta[r.tag]&&["bad",...meta[r.tag].type==="BOOL"?["true","false"]:[">=","<="]].includes(r.op)&&Number.isFinite(r.limit)}
function dRecord(t,values,quality,tags){let v={},q={};for(let k of tags){v[k]=values[k]??null;q[k]=quality[k]||"MISSING"}return {t:Math.round(t*1000)/1000,values:v,quality:q}}
function dFilterValid(s){return typeof s==="string"&&s.length>0&&s.length<=150&&!s.includes("\0")&&s.split("/").every((l,i,a)=>l==="#"?i===a.length-1:l==="+"||!/[+#]/.test(l))}
function dTopicValid(s){return typeof s==="string"&&s.length>0&&s.length<=150&&!/[+#\0]/.test(s)}
function dMatch(filter,topic){if(!dFilterValid(filter)||!dTopicValid(topic))return false;const f=filter.split("/"),v=topic.split("/");if(topic.startsWith("$")&&["#","+"].includes(f[0]))return false;for(let i=0;i<f.length;i++){if(f[i]==="#")return true;if(i>=v.length||f[i]!=="+"&&f[i]!==v[i])return false}return f.length===v.length}
function dFlowDefault(tag){return {base:"plcpedia/linea",filter:"plcpedia/linea/#",tag,mode:"pass",factor:1,limit:60,online:true}}
function dFlowState(){return {published:0,delivered:0,matched:0,passed:0,dropped:0,stored:0,logs:[],sink:[],last:null}}
function dTransform(msg,c){if(msg.quality!=="GOOD"||msg.payload===null)return null;if(c.mode==="pass")return msg;if(typeof msg.payload!=="number")return null;if(c.mode==="above")return msg.payload>=c.limit?msg:null;return {...msg,payload:msg.payload*c.factor}}
function dPublish(f,c,rec){if(!Object.hasOwn(rec.values,c.tag))return;const topic=c.base+"/"+c.tag;if(!dTopicValid(topic)||!dFilterValid(c.filter))return;const msg={_msgid:"m"+(++f.published),topic,payload:rec.values[c.tag],quality:rec.quality[c.tag],ts:rec.t};f.last=msg;
 let state="BROKER_OFF";if(c.online){f.delivered++;state="NO_MATCH";if(dMatch(c.filter,topic)){f.matched++;const out=dTransform(msg,c);if(out){f.passed++;f.stored++;state="STORED";f.sink.push(out);if(f.sink.length>D_CAP)f.sink.shift()}else{f.dropped++;state="FILTERED"}}}f.logs.push({...msg,state});if(f.logs.length>300)f.logs.shift()}
function dStats(records,tag){const good=records.filter(r=>r.quality[tag]==="GOOD"&&typeof r.values[tag]==="number").map(r=>r.values[tag]);if(!good.length)return {n:0,min:null,max:null,mean:null,sd:null};const mean=good.reduce((a,b)=>a+b,0)/good.length,sd=Math.sqrt(good.reduce((a,x)=>a+(x-mean)**2,0)/Math.max(1,good.length-1));return {n:good.length,min:Math.min(...good),max:Math.max(...good),mean,sd}}
function dTrain(records,tag,meta,count=30){let list=records.slice(-count),s=dStats(list,tag);if(!meta||meta.type==="BOOL"||s.n<20||s.n!==list.length)throw Error("Se necesitan al menos 20 muestras consecutivas numéricas de calidad GOOD / Need at least 20 consecutive numeric GOOD samples");
 // Minimum spread makes the score finite for constant or quantized signals.
 let floor=tag==="VIB_MM_S"?.05:tag==="TEMP_C"?.15:Math.max(.01,Math.abs(s.mean)*.005);
 return {tag,n:s.n,mean:s.mean,sd:s.sd,sigma:Math.max(s.sd,floor),threshold:3,trainedAt:list.at(-1).t}
}
function dScore(model,rec){if(!model||rec.quality[model.tag]!=="GOOD"||typeof rec.values[model.tag]!=="number")return null;return Math.abs(rec.values[model.tag]-model.mean)/model.sigma}
function dPredict(model,points){if(!model)return {score:null,slope:null,eta:null};let z=points.at(-1)?.z??null;if(z===null)return {score:null,slope:null,eta:null};let tail=points.slice(-10);if(tail.length<5||tail.some(p=>p.z===null))return {score:z,slope:null,eta:null};let mx=tail.reduce((a,b)=>a+b.t,0)/tail.length,my=tail.reduce((a,b)=>a+b.z,0)/tail.length,ss=tail.reduce((a,b)=>a+(b.t-mx)**2,0),slope=ss>0?tail.reduce((a,b)=>a+(b.t-mx)*(b.z-my),0)/ss:0;return {score:z,slope,eta:z>=model.threshold?0:slope>.01?Math.min(9999,(model.threshold-z)/slope):null}}
function dCSV(rows){const esc=v=>{let s=v===null||v===undefined?"":String(v);if(typeof v==="string"&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};return "\ufeff"+rows.map(r=>r.map(esc).join(",")).join("\r\n")}
function dHistoryCSV(rows,tags){return dCSV([["t_s",...tags.flatMap(k=>[k,k+"_quality"])],...rows.map(r=>[r.t,...tags.flatMap(k=>[r.values[k],r.quality[k]])])])}
function dNodeRed(c,latest){
 if(!dTopicValid(c.base)||!dFilterValid(c.filter))throw Error("Tema o filtro inválido / Invalid topic or filter");
 // A standard, importable Node-RED flow for a LOCAL broker. No external address or PLC writes.
 let id="plcpedia24",topic=c.base+"/"+c.tag,payload=typeof latest==="number"||typeof latest==="boolean"?latest:42;
 const code="const quality = msg.payload && typeof msg.payload === 'object' ? msg.payload.quality : 'GOOD';\nlet v = msg.payload && typeof msg.payload === 'object' ? msg.payload.value : msg.payload;\nif (quality !== 'GOOD') return null;\n"+(c.mode==="pass"?"":c.mode==="scale"?"if (typeof v !== 'number') return null;\nv *= "+Number(c.factor)+";\n":"if (typeof v !== 'number' || v < "+Number(c.limit)+") return null;\n")+"msg.payload=v; return msg;";
 return [{id,type:"tab",label:"PLCpedia v2.4 — MQTT local",disabled:false,info:"Ejemplo didáctico. Instale un broker MQTT local autorizado. Solo datos sintéticos; no escribe PLC."},{id:"d24comment",type:"comment",z:id,name:"Demo local: broker 127.0.0.1, sin PLC físico",info:"El inyector publica una muestra sintética; MQTT IN procesa y Debug muestra el resultado. Configure el broker local antes de desplegar.",x:350,y:40,wires:[]},{id:"d24inject",type:"inject",z:id,name:"Muestra sintética",props:[{p:"payload"},{p:"topic",vt:"str"}],repeat:"",crontab:"",once:false,onceDelay:.1,topic,payload:JSON.stringify({value:payload,quality:"GOOD"}),payloadType:"json",x:130,y:100,wires:[["d24out"]]},{id:"d24out",type:"mqtt out",z:id,name:"Publicar local",topic:"",qos:"0",retain:"false",respTopic:"",contentType:"",userProps:"",correl:"",expiry:"",broker:"d24broker",x:350,y:100,wires:[]},{id:"d24in",type:"mqtt in",z:id,name:"Suscripción local",topic:c.filter,qos:"0",datatype:"json",broker:"d24broker",nl:false,rap:true,rh:0,inputs:0,x:140,y:180,wires:[["d24fn"]]},{id:"d24fn",type:"function",z:id,name:"Validar / transformar",func:code,outputs:1,noerr:0,initialize:"",finalize:"",libs:[],x:360,y:180,wires:[["d24debug"]]},{id:"d24debug",type:"debug",z:id,name:"Salida procesada",active:true,tosidebar:true,console:false,tostatus:false,complete:"true",targetType:"full",statusVal:"",statusType:"auto",x:590,y:180,wires:[]},{id:"d24broker",type:"mqtt-broker",name:"Broker local (configurar)",broker:"127.0.0.1",port:"1883",clientid:"",autoConnect:true,usetls:false,protocolVersion:"4",keepalive:"60",cleansession:true,autoUnsubscribe:true,birthTopic:"",birthQos:"0",birthPayload:"",birthMsg:{},closeTopic:"",closeQos:"0",closePayload:"",closeMsg:{},willTopic:"",willQos:"0",willPayload:"",willMsg:{}}]
}
// Validate archival JSON before showing it; only data records, never imported executable code.
function dArchiveValidate(a){
 const fail=()=>{throw Error("Archivo de sesión no válido / Invalid session archive")},finite=x=>typeof x==="number"&&Number.isFinite(x),obj=x=>x&&typeof x==="object"&&!Array.isArray(x),arr=(x,max)=>Array.isArray(x)&&x.length<=max,text=(x,max=160)=>typeof x==="string"&&x.length<=max,nonneg=x=>finite(x)&&x>=0;
 if(!obj(a)||a.version!==24||!["line","network"].includes(a.kind)||!nonneg(a.t)||!text(a.name)||!arr(a.records,D_CAP)||!arr(a.tags,12)||!arr(a.rules,12)||!obj(a.alarms)||!obj(a.flow)||!obj(a.flowState)||!arr(a.scores,D_CAP)||![.5,1,2,5].includes(a.period))fail();
 let p=a.kind==="network"?nValidate(a.source):null,m=p?nMeta(p,a.node):dLineMeta();if(!Object.keys(m).length||!a.tags.length||new Set(a.tags).size!==a.tags.length||a.tags.some(k=>!Object.hasOwn(m,k)))fail();
 function image(x){if(!obj(x)||!obj(x.values)||!obj(x.quality))fail();let v={},q={};for(let k of Object.keys(x.values)){let y=x.values[k],z=x.quality[k];if(!Object.hasOwn(m,k)||!(y===null||typeof y==="boolean"||finite(y))||!text(z,40))fail();v[k]=y;q[k]=z}return {values:v,quality:q}}
 let last=-1,records=a.records.map(x=>{if(!obj(x)||!nonneg(x.t)||x.t<last||x.t>a.t+.01)fail();last=x.t;return {t:x.t,...image(x)}});
 let ids=new Set(),rules=a.rules.map(r=>{if(!obj(r)||!text(r.id,90)||ids.has(r.id)||!text(r.label,100)||!dRuleValid(r,m))fail();ids.add(r.id);return {id:r.id,label:r.label,tag:r.tag,op:r.op,limit:r.limit}});
 let alarm=a.alarms;if(!obj(alarm.active)||!arr(alarm.events,1000)||!nonneg(alarm.serial))fail();for(let [k,v] of Object.entries(alarm.active)){if(!ids.has(k)||!obj(v)||!nonneg(v.since)||typeof v.ack!=="boolean"||!(v.value===null||finite(v.value)||typeof v.value==="boolean")||!text(v.quality,40))fail()}
 for(let e of alarm.events)if(!obj(e)||!nonneg(e.t)||!text(e.label,100)||!text(e.tag,100)||!text(e.quality,40)||!["ACTIVE","ACK","CLEAR"].includes(e.state)||!(e.value===null||finite(e.value)||typeof e.value==="boolean"))fail();
 let f=a.flow;if(!Object.hasOwn(m,f.tag)||!text(f.base,150)||!dTopicValid(f.base+"/"+f.tag)||!dFilterValid(f.filter)||!["pass","scale","above"].includes(f.mode)||!finite(f.factor)||!finite(f.limit)||Math.abs(f.factor)>1e6||Math.abs(f.limit)>1e6||typeof f.online!=="boolean")fail();
 let fs=a.flowState;for(let k of ["published","delivered","matched","passed","dropped","stored"])if(!nonneg(fs[k]))fail();
 function message(e){return obj(e)&&text(e.topic,150)&&text(e._msgid,80)&&text(e.quality,40)&&nonneg(e.ts)&&(e.payload===null||finite(e.payload)||typeof e.payload==="boolean")}
 if(!arr(fs.logs,300)||!arr(fs.sink,D_CAP)||fs.logs.some(x=>!message(x)||!text(x.state,40))||fs.sink.some(x=>!message(x))||fs.last!==null&&!message(fs.last))fail();
 let model=a.model;if(model!==null&&(!obj(model)||!Object.hasOwn(m,model.tag)||m[model.tag].type!=="REAL"||!finite(model.mean)||!nonneg(model.sd)||!finite(model.sigma)||model.sigma<=0||model.threshold!==3||!nonneg(model.trainedAt)||!nonneg(model.n)||model.n<20))fail();
 if(a.scores.some(x=>!obj(x)||!nonneg(x.t)||!(x.z===null||nonneg(x.z))))fail();
 let oee=null,networkTotals=null;if(p){if(!obj(a.networkTotals)||!["tx","rx","err"].every(k=>nonneg(a.networkTotals[k])))fail();networkTotals=a.networkTotals}
 else{let o=a.oee;if(!obj(o)||!obj(o.downtime)||!["planned","run","stop","total","good","reject","ideal"].every(k=>nonneg(o[k]))||o.good+o.reject!==o.total||o.ideal!==D_IDEAL||o.run>o.planned+.01||!nonneg(o.downtime.operator)||!nonneg(o.downtime.jam))fail();oee=dOee({kind:"line",planned:o.planned,runTime:o.run,total:o.total,good:o.good,reject:o.reject,downtime:{operator:o.downtime.operator,jam:o.downtime.jam}})}
 return {...a,meta:m,source:p,records,rules,latest:image(a.latest),oee,networkTotals,netLabels:p?.nodes.map(n=>({id:n.id,name:n.name,type:n.type,online:n.online,x:n.x,y:n.y}))||[],netLinks:p?.links||[]}
}
// v2.5 portable telemetry archive. No request to gateway, no executable fields.
// Source label is file metadata, not proof of measurement provenance.
function dEdgeArchive(raw){
 const fail=()=>{throw Error("Histórico Edge v2.5 inválido / Invalid Edge v2.5 history")};
 if(!raw||raw.version!==25||raw.format!=="plcpedia-edge-history"||!["demo","real"].includes(raw.source)||typeof raw.asset_id!=="string"||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,47}$/.test(raw.asset_id)||typeof raw.session_id!=="string"||raw.session_id.length>100||!Array.isArray(raw.samples)||raw.samples.length>1800||!Array.isArray(raw.events)||raw.events.length>250||!Number.isFinite(raw.interval_s)||raw.interval_s<.5||raw.interval_s>5)fail();
 const fields=[
 ["RPM_PV","rpm_real","RPM medidas","Measured RPM","RPM"],["RPM_SP","rpm_set","Referencia RPM","RPM setpoint","RPM"],
 ["ENC_HZ","encoder_hz","Frecuencia encoder","Encoder frequency","Hz"],["AO_RAW","ao_raw","Copia orden analógica","Analog command copy",""],["HEARTBEAT","heartbeat","Heartbeat","Heartbeat",""],["Z_SCORE","score","Z-score","Z-score",""],
 ["ERROR_RPM","tracking_error_rpm","Error de seguimiento","Tracking error","RPM"],["PRED_RPM","prediction_rpm","Velocidad predicha","Predicted speed","RPM"],
 ["RUN_CMD","run_cmd","Orden marcha","Run command","BOOL"],["READY","ready","Variador listo","Drive ready","BOOL"],["STABLE","stable","Régimen estable","Stable operation","BOOL"],["ANOMALY","anomaly","Alarma modelo","Model alarm","BOOL"]
 ];
 const meta=Object.fromEntries(fields.map(([k,_,es,en,u])=>[k,{label:bi(es,en),unit:u==="BOOL"?"":u,type:u==="BOOL"?"BOOL":"REAL",write:false}]));
 let last=-1,lastSeq=-1;const cleanRows=raw.samples.map(r=>{
 if(!r||r.source!==raw.source||r.asset_id!==raw.asset_id||r.session_id!==raw.session_id||!Number.isFinite(r.elapsed_s)||r.elapsed_s<0||r.elapsed_s<last||!Number.isSafeInteger(r.sequence)||r.sequence<=lastSeq||typeof r.quality!=="string"||!/^[A-Z_]{1,40}$/.test(r.quality))fail();last=r.elapsed_s;lastSeq=r.sequence;
 const out={source:raw.source,asset_id:raw.asset_id,session_id:raw.session_id,sequence:r.sequence,elapsed_s:r.elapsed_s,quality:r.quality,timestamp:typeof r.timestamp==="string"?r.timestamp.slice(0,50):""};
 for(const [k,src,es,en,u] of fields){let v=r[src]??null;if(v!==null&&(u==="BOOL"?typeof v!=="boolean":!Number.isFinite(v)))fail();out[src]=r.quality==="GOOD"?v:null}
 return out;});
 let records=cleanRows.map(r=>{let values={},quality={};for(const [k,src] of fields){values[k]=r[src];quality[k]=r.quality!=="GOOD"?r.quality:r[src]===null?"NOT_AVAILABLE":"GOOD"}return {t:r.elapsed_s,values,quality}});
 let ids=["DATA_QUALITY","TRACKING","ANOMALY"],rules=ids.map((id,i)=>({id,label:bi("Calidad de datos / Data quality","Data quality").es,tag:"RPM_PV",op:"bad",limit:0}));rules[1].label="Seguimiento / Tracking";rules[2].label="Anomalía / Anomaly";
 const alarms=dAlarmState(),ev=[];for(let e of raw.events){if(!e||!ids.includes(e.code)||!["ACTIVE","CLEAR"].includes(e.state)||!Number.isFinite(e.elapsed_s)||e.elapsed_s<0||typeof e.quality!=="string"||!/^[A-Z_]{1,40}$/.test(e.quality))fail();ev.push({code:e.code,state:e.state,elapsed_s:e.elapsed_s,quality:e.quality});let r=rules.find(x=>x.id===e.code);dEvent(alarms,e.elapsed_s,r,e.state,null,e.quality);if(e.state==="ACTIVE")alarms.active[e.code]={since:e.elapsed_s,ack:false,value:null,quality:e.quality};else delete alarms.active[e.code]}
 let tags=Object.keys(meta),latest=records.at(-1)||{t:0,values:Object.fromEntries(tags.map(k=>[k,null])),quality:Object.fromEntries(tags.map(k=>[k,"MISSING"]))};
 return {version:25,kind:"edge",name:"EDGE "+raw.source.toUpperCase()+" · "+raw.asset_id,edgeSource:raw.source,edgeAsset:raw.asset_id,t:latest.t,meta,tags,records,latest,rules,alarms,flow:dFlowDefault("RPM_PV"),flowState:dFlowState(),model:null,scores:[],oee:null,period:raw.interval_s,raw:{version:25,format:"plcpedia-edge-history",source:raw.source,asset_id:raw.asset_id,session_id:raw.session_id,interval_s:raw.interval_s,samples:cleanRows,events:ev}};
}
