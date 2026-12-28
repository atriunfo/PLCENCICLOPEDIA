"""Read-only, loopback-only local gateway. Start demo without optional dependencies."""
import argparse,csv,json,math,random,sys,threading,time,uuid,webbrowser
from collections import deque
from datetime import datetime,timezone
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit
from core import DEFAULT,FIELDS,LAYOUT,DecodeError,Monitor,blank,check_model,config_validate,decode,pack,utc

ROOT=Path(__file__).resolve().parent
STATIC={"/":("index.html","text/html; charset=utf-8"),"/index.html":("index.html","text/html; charset=utf-8"),"/edge.css":("edge.css","text/css; charset=utf-8"),"/edge.js":("edge.js","text/javascript; charset=utf-8"),"/logo.svg":("logo.svg","image/svg+xml"),"/README.md":("README.md","text/plain; charset=utf-8"),"/DB150_layout.csv":("DB150_layout.csv","text/csv; charset=utf-8"),"/OB1_telemetria_ejemplo.scl":("OB1_telemetria_ejemplo.scl","text/plain; charset=utf-8"),"/PLCpedia_Edge_NodeRED.json":("PLCpedia_Edge_NodeRED.json","application/json"),"/config.example.json":("config.example.json","application/json")}

class DemoReader:
    def __init__(self,interval=1.,fault_after=None):
        self.start=time.monotonic();self.seq=0;self.rng=random.Random(25);self.pv=0.;self.last=self.start;self.fault_after=fault_after
    def read(self):
        now=time.monotonic();t=now-self.start;dt=max(.01,now-self.last);self.last=now
        sp=[600,900,1200,1500][int(t//22)%4];self.seq=(self.seq+1)%1_000_000_001
        self.pv+=(sp*.985-self.pv)*(1-math.exp(-dt/1.6));rpm=max(0,self.pv+self.rng.gauss(0,3))
        if self.fault_after is not None and t>=self.fault_after:rpm=0
        # Demo encoder only: 60 effective counts/rev; Hz equals RPM numerically.
        return pack(self.seq,sp,rpm,rpm,round(sp/1800*27648))
    def close(self):pass

class PLCReader:
    """Exactly one configured DB read; no write, force, download, PLC RUN/STOP or scanning."""
    def __init__(self,cfg,client_factory=None):
        self.cfg=config_validate(cfg,True)
        if client_factory is None:
            from s7 import Client
            client_factory=Client
        self.client=client_factory();self.opened=False
    def read(self):
        if not self.opened:
            self.client.connect(self.cfg["plc_ip"],self.cfg["rack"],self.cfg["slot"])
            self.opened=True
        return self.client.db_read(self.cfg["db_number"],0,LAYOUT.size)
    def close(self):
        try:
            if self.opened:self.client.disconnect()
        except Exception:pass
        self.opened=False

class Mqtt:
    """Optional outbound-only MQTT telemetry to an explicitly requested local broker."""
    def __init__(self,source,asset,port):
        import paho.mqtt.client as mqtt
        self.topic=f"plcpedia/edge/{source}/{asset}/telemetry"
        self.online=threading.Event();self.client=mqtt.Client(mqtt.CallbackAPIVersion.VERSION2,client_id="plcpedia-edge-"+uuid.uuid4().hex[:12],protocol=mqtt.MQTTv311)
        self.client.on_connect=lambda c,u,f,rc,p:self.online.set() if not rc.is_failure else self.online.clear()
        self.client.on_disconnect=lambda *args:self.online.clear()
        self.client.reconnect_delay_set(min_delay=2,max_delay=20)
        self.client.connect_async("127.0.0.1",port,keepalive=30);self.client.loop_start()
        self.sent=0;self.skipped=0
    def publish(self,row):
        if not self.online.is_set():self.skipped+=1;return
        try:
            info=self.client.publish(self.topic,json.dumps(row,allow_nan=False),qos=0,retain=False)
            if info.rc==0:self.sent+=1
            else:self.skipped+=1
        except Exception:self.skipped+=1
    def status(self):
        return {"enabled":True,"online":self.online.is_set(),"topic":self.topic,"queued":self.sent,"skipped":self.skipped,"qos":0,"retain":False}
    def close(self):
        try:self.client.disconnect();self.client.loop_stop()
        except Exception:pass

class Service:
    def __init__(self,cfg,mode,label,model,path_root,mqtt=None,reader_factory=None,fault_after=None):
        self.cfg=cfg;self.mode=mode;self.asset="DEMO-MM440" if mode=="demo" else cfg["asset_id"];self.label=label;self.model=model;self.mqtt=mqtt
        self.monitor=Monitor(cfg,model);self.lock=threading.RLock();self.stop=threading.Event();self.rows=deque(maxlen=1800);self.latest=None;self.last_arrival=None;self.state="STARTING";self.events=deque(maxlen=250);self.last_alarm={};self.error=None;self.cached_trend=None
        self.begin=time.monotonic();self.seq=0;self.session_id=uuid.uuid4().hex[:16];self.path=Path(path_root)/f"{mode}_{self.asset}_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{self.session_id}.csv";self.path.parent.mkdir(parents=True,exist_ok=True)
        self.reader_factory=reader_factory or ((lambda:DemoReader(cfg["interval_s"],fault_after)) if mode=="demo" else (lambda:PLCReader(cfg)))
    def base(self,now):
        self.seq+=1
        return dict(timestamp=utc(),session_id=self.session_id,sequence=self.seq,elapsed_s=round(now-self.begin,3),source=self.mode,asset_id=self.asset,label=self.label,error=None)
    def update(self,row,writer,fh,now):
        # Save quality even when polling fails. No previous values are imputed.
        with self.lock:
            writer.writerow(row);fh.flush();self.rows.append(row);self.latest=row;self.last_arrival=now;self.state=row["quality"];self.error=row["error"];self.cached_trend=self.monitor.trend() if row["model_state"]=="inference" else None
            for key,active in (("DATA_QUALITY",row["quality"]!="GOOD"),("TRACKING",row["tracking_alarm"]),("ANOMALY",row["anomaly"])):
                prev=self.last_alarm.get(key,False)
                # Unknown alarm state on invalid data is not a return to normal.
                if active is None:continue
                if active!=prev:
                    self.events.append({"timestamp":row["timestamp"],"elapsed_s":row["elapsed_s"],"code":key,"state":"ACTIVE" if active else "CLEAR","quality":row["quality"]})
                    self.last_alarm[key]=active
        if self.mqtt:self.mqtt.publish(row)
    def run(self):
        reader=None;retry=2.
        try:
            with self.path.open("x",encoding="utf-8",newline="") as fh:
                w=csv.DictWriter(fh,fieldnames=FIELDS,extrasaction="ignore");w.writeheader();fh.flush()
                while not self.stop.is_set() and self.seq<self.cfg["max_samples"]:
                    start=time.monotonic();delay=self.cfg["interval_s"]
                    try:
                        if reader is None:reader=self.reader_factory()
                        data=decode(reader.read(),self.cfg["max_rpm"]);now=time.monotonic()
                        row={**self.base(now),**self.monitor.observe(data,now)};retry=2.
                    except Exception as exc:
                        now=time.monotonic();row={**self.base(now),**blank(),"quality":exc.code if isinstance(exc,DecodeError) else "DISCONNECTED","error":str(exc)[:220]}
                        if reader:reader.close();reader=None
                        self.monitor.reset();delay=max(delay,retry);retry=min(15.,retry*2)
                    self.update(row,w,fh,now)
                    self.stop.wait(max(.05,delay-(time.monotonic()-start)))
                if self.seq>=self.cfg["max_samples"]:
                    with self.lock:self.state="CAPTURE_LIMIT";self.error="Limite de captura alcanzado; reinicie una nueva sesion."
        except Exception as exc:
            with self.lock:self.state="CAPTURE_ERROR";self.error=str(exc)[:220]
        finally:
            if reader:reader.close()
    def snapshot(self):
        with self.lock:
            age=None if self.last_arrival is None else max(0.,time.monotonic()-self.last_arrival)
            fresh=bool(self.latest and self.state=="GOOD" and age<max(3.,3*self.cfg["interval_s"]))
            state=self.state if self.state!="GOOD" or fresh else "STALE"
            latest=None if self.latest is None else dict(self.latest)
            if latest and not fresh:
                q=latest["quality"] if self.state=="GOOD" and state=="GOOD" else state
                latest={**latest,**blank(),"quality":q}
            return {"version":25,"source":self.mode,"asset_id":self.asset,"label":self.label,"quality":state,"fresh":fresh,"age_s":age,"latest":latest,"interval_s":self.cfg["interval_s"],"settling_s":self.cfg["settling_s"],"max_rpm":self.cfg["max_rpm"],"tracking_limit_rpm":self.cfg["tracking_limit_rpm"],"encoder_ppr":self.cfg["encoder_ppr"],"capture":self.path.name,"count":self.seq,"model":self.model,"trend":self.cached_trend if fresh else None,"error":self.error,"mqtt":self.mqtt.status() if self.mqtt else {"enabled":False,"online":False},"active_alarms":[k for k,v in self.last_alarm.items() if v]}
    def history(self):
        with self.lock:return {"version":25,"format":"plcpedia-edge-history","source":self.mode,"asset_id":self.asset,"interval_s":self.cfg["interval_s"],"session_id":self.session_id,"samples":list(self.rows),"events":list(self.events)}
    def csv_bytes(self):
        with self.lock:return self.path.read_bytes()

def handler_for(svc,port):
    allowed={f"127.0.0.1:{port}",f"localhost:{port}"}
    origins={"http://"+h for h in allowed}
    class Handler(BaseHTTPRequestHandler):
        def respond(self,status,data,content_type,filename=None):
            self.send_response(status);self.send_header("Content-Type",content_type);self.send_header("Content-Length",str(len(data)));self.send_header("Cache-Control","no-store")
            self.send_header("X-Content-Type-Options","nosniff");self.send_header("X-Frame-Options","DENY");self.send_header("Referrer-Policy","no-referrer")
            self.send_header("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
            if filename:self.send_header("Content-Disposition",f'attachment; filename="{filename}"')
            self.end_headers()
            try:self.wfile.write(data)
            except (BrokenPipeError,ConnectionResetError):pass
        def js(self,obj):self.respond(200,json.dumps(obj,ensure_ascii=False,allow_nan=False).encode("utf-8"),"application/json; charset=utf-8")
        def do_GET(self):
            if self.headers.get("Host") not in allowed or self.headers.get("Origin") not in (None,*origins) or self.headers.get("Sec-Fetch-Site")=="cross-site":
                self.respond(403,b"Forbidden","text/plain");return
            path=urlsplit(self.path).path
            if path=="/api/latest":return self.js(svc.snapshot())
            if path=="/api/history":return self.js(svc.history())
            if path=="/api/csv":
                try:return self.respond(200,svc.csv_bytes(),"text/csv; charset=utf-8",svc.path.name)
                except OSError:return self.respond(503,b"Capture not ready","text/plain")
            if path=="/api/edge-history":
                return self.respond(200,json.dumps(svc.history(),ensure_ascii=False,allow_nan=False).encode("utf-8"),"application/json; charset=utf-8","PLCpedia_Edge_Historico.json")
            if path in STATIC:
                name,typ=STATIC[path]
                try:return self.respond(200,(ROOT/name).read_bytes(),typ)
                except OSError:pass
            self.respond(404,b"Not found","text/plain")
        def do_POST(self):self.respond(405,b"Read only","text/plain")
        do_PUT=do_DELETE=do_PATCH=do_POST
        def log_message(self,*args):pass
    return Handler

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--mode",choices=("demo","real"),default="demo");p.add_argument("--config",type=Path);p.add_argument("--authorize-local-read",action="store_true",help="Confirmacion de red de laboratorio autorizada y DB verificado.")
    p.add_argument("--label",choices=("unlabeled","normal"),default="unlabeled");p.add_argument("--confirm-normal",action="store_true")
    p.add_argument("--model",type=Path);p.add_argument("--demo-fault-after",type=float);p.add_argument("--port",type=int,default=8765);p.add_argument("--mqtt",action="store_true");p.add_argument("--mqtt-port",type=int,default=1883);p.add_argument("--open",action="store_true")
    p.add_argument("--data-dir",type=Path,default=ROOT/"datos")
    a=p.parse_args()
    if not 1024<=a.port<=65535 or not 1<=a.mqtt_port<=65535:p.error("Puerto fuera de rango.")
    if a.mode=="real":
        if not a.authorize_local_read or not a.config:p.error("Modo real requiere config.local.json y --authorize-local-read. No se reduce seguridad del PLC.")
        if a.demo_fault_after is not None:p.error("Fallas artificiales solo en demo.")
    if a.label=="normal" and (not a.confirm_normal or a.demo_fault_after is not None):p.error("Etiqueta normal requiere confirmacion explicitamente verificada y sin falla artificial.")
    if a.demo_fault_after is not None and not 0<=a.demo_fault_after<=86400:p.error("Tiempo de prueba demo invalido.")
    try:
        cfg=config_validate(json.loads(a.config.read_text(encoding="utf-8-sig")) if a.config else {},a.mode=="real")
        if a.mode=="demo":
            cfg={**cfg,"max_rpm":1800,"encoder_ppr":60,"asset_id":"DEMO-MM440"}
        else:
            from s7 import Client  # Verify documented classic S7 client is installed before starting.
        asset=cfg["asset_id"];model=None
        model_path=a.model or (ROOT/"modelo_demo.json" if a.mode=="demo" else None)
        if model_path:
            model=check_model(json.loads(model_path.read_text(encoding="utf-8-sig")),a.mode,asset)
        svc=Service(cfg,a.mode,a.label,model,a.data_dir,fault_after=a.demo_fault_after)
        http=ThreadingHTTPServer(("127.0.0.1",a.port),handler_for(svc,a.port))
        try:
            if a.mqtt:svc.mqtt=Mqtt(a.mode,asset,a.mqtt_port)
        except Exception:
            http.server_close();raise
    except (OSError,ValueError,ImportError) as exc:p.error(str(exc))
    worker=threading.Thread(target=svc.run,daemon=True);worker.start()
    url=f"http://127.0.0.1:{a.port}/";print(f"PLCpedia Edge {a.mode.upper()} | SOLO LECTURA | {url}\nCaptura: {svc.path}\nCtrl+C para terminar. No exponga el puerto.",flush=True)
    if a.open:webbrowser.open(url)
    try:http.serve_forever(poll_interval=.2)
    except KeyboardInterrupt:pass
    finally:
        svc.stop.set();http.server_close();worker.join(8)
        if svc.mqtt:svc.mqtt.close()
if __name__=="__main__":main()
