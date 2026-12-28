"""PLCpedia Edge 2.5: DB150 decoding, data quality, read-only analytics.
No hardware writes, network discovery, or safety functions.
"""
import csv, json, math, statistics, struct, time, re, ipaddress
from collections import deque
from datetime import datetime, timezone
from pathlib import Path

SCHEMA=1501
LAYOUT=struct.Struct(">iifffhH")
FIELDS=["timestamp","session_id","sequence","elapsed_s","source","asset_id","label","quality","error","heartbeat","rpm_set","rpm_real","encoder_hz","ao_raw","run_cmd","ready","auto","reverse","stable","rpm_from_hz","tracking_error_rpm","tracking_alarm","prediction_rpm","residual_rpm","score","anomaly","model_state"]
TELEM=("heartbeat","rpm_set","rpm_real","encoder_hz","ao_raw","run_cmd","ready","auto","reverse")
DEFAULT={"plc_ip":"","rack":0,"slot":1,"db_number":150,"asset_id":"MM440-LAB","interval_s":1.0,"settling_s":5.0,"max_rpm":1800,"encoder_ppr":None,"tracking_limit_rpm":120,"max_samples":86400}
PRIVATE=[ipaddress.ip_network(n) for n in ("10.0.0.0/8","172.16.0.0/12","192.168.0.0/16")]
def utc():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")
def finite(x):
    return type(x) in (int,float) and math.isfinite(x)
def config_validate(raw,real=False):
    if not isinstance(raw,dict): raise ValueError("config.json debe contener un objeto.")
    unknown=set(raw)-set(DEFAULT)
    if unknown: raise ValueError("Campos de configuración desconocidos: "+", ".join(sorted(unknown)))
    c={**DEFAULT,**raw}
    for k,lo,hi in (("interval_s",.5,5),("settling_s",3,60),("max_rpm",100,12000),("tracking_limit_rpm",10,5000)):
        if not finite(c[k]) or not lo<=c[k]<=hi: raise ValueError(f"{k}: rango {lo}–{hi}")
    for k,lo,hi in (("rack",0,7),("slot",0,31),("db_number",1,65535),("max_samples",10,172800)):
        if type(c[k]) is not int or not lo<=c[k]<=hi: raise ValueError(f"{k}: entero {lo}–{hi}")
    if c["encoder_ppr"] is not None and (not finite(c["encoder_ppr"]) or not 1<=c["encoder_ppr"]<=1000000): raise ValueError("encoder_ppr debe ser null o pulsos/vuelta efectivos verificados.")
    if not isinstance(c["asset_id"],str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,47}",c["asset_id"]): raise ValueError("asset_id: identificador alfanumérico sin espacios.")
    if real:
        if c["asset_id"].upper().startswith("DEMO"): raise ValueError("Identificador DEMO no permitido en adquisición real.")
        try: ip=ipaddress.IPv4Address(c["plc_ip"])
        except Exception as exc: raise ValueError("Configure la IP real verificada del PLC en config.local.json.") from exc
        if not any(ip in net for net in PRIVATE): raise ValueError("Solo direcciones privadas RFC1918 de la red de laboratorio autorizada.")
    return c

class DecodeError(ValueError):
    def __init__(self,code,msg):
        self.code=code
        super().__init__(msg)

def decode(raw,max_rpm):
    if len(raw)!=LAYOUT.size: raise DecodeError("SCHEMA_ERROR","DB debe contener exactamente 24 bytes.")
    schema,hb,sp,pv,hz,ao,flags=LAYOUT.unpack(raw)
    if schema!=SCHEMA: raise DecodeError("SCHEMA_ERROR","Firma DB150 distinta de 1501; verificar bloque y offsets compilados.")
    if not 0<=hb<=1_000_000_000 or not all(math.isfinite(x) for x in (sp,pv,hz)): raise DecodeError("DATA_ERROR","Heartbeat o REAL inválido.")
    if not (0<=sp<=max_rpm and 0<=pv<=max_rpm*1.5 and 0<=hz<=1_000_000 and 0<=ao<=27648):
        raise DecodeError("RANGE_ERROR","Valores fuera del contrato; verificar tipos, escalas y offsets.")
    return dict(heartbeat=hb,rpm_set=sp,rpm_real=pv,encoder_hz=hz,ao_raw=ao,run_cmd=bool(flags&1),ready=bool(flags&2),auto=bool(flags&4),reverse=bool(flags&8))

def pack(hb,sp,pv,hz,ao,flags=7):
    return LAYOUT.pack(SCHEMA,hb,sp,pv,hz,ao,flags)
def blank():
    return {**dict.fromkeys(TELEM), "stable":False,"rpm_from_hz":None,"tracking_error_rpm":None,"tracking_alarm":None,"prediction_rpm":None,"residual_rpm":None,"score":None,"anomaly":None,"model_state":"unavailable"}
def truth(x): return x is True or str(x).lower() in ("1","true")
def eligible(r,source,asset):
    return r.get("source")==source and r.get("asset_id")==asset and r.get("label")=="normal" and r.get("quality")=="GOOD" and truth(r.get("stable")) and truth(r.get("run_cmd")) and truth(r.get("ready"))

def train(rows,source,asset):
    if source not in ("real","demo") or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,47}",asset): raise ValueError("Fuente/activo inválido.")
    if source=="real" and asset.upper().startswith("DEMO"): raise ValueError("Modelo real no admite activo DEMO.")
    clean=[];seen=set()
    for r in rows:
        if not eligible(r,source,asset): continue
        try:
            ts=datetime.fromisoformat(str(r["timestamp"]).replace("Z","+00:00"))
            if ts.tzinfo is None: continue
            key=(str(r["session_id"]),int(r["sequence"]))
            x,y=float(r["rpm_set"]),float(r["rpm_real"])
            if not key[0] or not all(math.isfinite(a) and 0<=a<=18000 for a in (x,y)) or key in seen: continue
            seen.add(key);clean.append((ts,key,x,y))
        except (KeyError,TypeError,ValueError,OverflowError): continue
    clean.sort(key=lambda a:(a[0],a[1]))
    if len(clean)<150: raise ValueError(f"Solo {len(clean)} muestras elegibles. Se requieren 150 (120 entrenamiento + 30 validación, mínimo).")
    n=int(.8*len(clean));a,b=clean[:n],clean[n:]
    xs=[r[2] for r in a];ys=[r[3] for r in a]
    if max(xs)-min(xs)<200: raise ValueError("El rango de consigna del entrenamiento debe cubrir al menos 200 RPM.")
    xm,ym=statistics.mean(xs),statistics.mean(ys)
    slope=sum((x-xm)*(y-ym) for x,y in zip(xs,ys))/sum((x-xm)**2 for x in xs)
    intercept=ym-slope*xm
    residual=[y-(intercept+slope*x) for x,y in zip(xs,ys)]
    sigma=max(10.,statistics.stdev(residual))
    lo,hi=min(xs),max(xs)
    errors=[abs(y-(intercept+slope*x)) for _,_,x,y in b if lo<=x<=hi]
    if len(errors)<20 or len(errors)/len(b)<.5: raise ValueError("La validación tiene cobertura insuficiente del rango aprendido; repita mediciones a consignas variadas.")
    return {"schema":25,"algorithm":"linear_residual_z","source":source,"asset_id":asset,"created":utc(),"slope":slope,"intercept":intercept,"sigma":sigma,"threshold":3.5,"min_rpm":lo,"max_rpm":hi,"n_train":len(a),"n_validation":len(b),"validation_covered":len(errors),"validation_mae_rpm":statistics.mean(errors),"validation_above_threshold_rate":sum(e/sigma>3.5 for e in errors)/len(errors),"sessions":len({k[0] for _,k,_,_ in clean}),"limitation":"Statistical prototype; no safety function or RUL."}

def check_model(m,source,asset):
    if not isinstance(m,dict) or m.get("schema")!=25 or m.get("algorithm")!="linear_residual_z" or m.get("source")!=source or m.get("asset_id")!=asset: raise ValueError("Modelo de otra versión, fuente o activo; no se aplicará.")
    if not all(finite(m.get(k)) for k in ("slope","intercept","sigma","threshold","min_rpm","max_rpm")) or m["sigma"]<10 or m["threshold"]!=3.5 or not 0<=m["min_rpm"]<m["max_rpm"]<=18000: raise ValueError("Parámetros de modelo inválidos.")
    if not all(type(m.get(k)) is int and m[k]>=20 for k in ("n_train","n_validation","validation_covered")) or m["validation_covered"]>m["n_validation"]: raise ValueError("Validación del modelo inválida.")
    if not finite(m.get("validation_mae_rpm")) or not finite(m.get("validation_above_threshold_rate")) or not 0<=m["validation_above_threshold_rate"]<=1: raise ValueError("Métricas de modelo inválidas.")
    return m

class Monitor:
    """Source identity, current data quality, settling and consecutive alarms."""
    def __init__(self,cfg,model=None):
        self.cfg=cfg;self.model=model;self.reset()
    def reset(self):
        self.last_hb=None;self.hb_at=None;self.changed=False;self.key=None;self.since=0;self.n_track=0;self.n_model=0;self.residuals=deque(maxlen=180)
    def observe(self,d,t):
        if d["heartbeat"]!=self.last_hb:
            self.changed=self.changed or self.last_hb is not None;self.last_hb=d["heartbeat"];self.hb_at=t
        freshness=max(3.,self.cfg["interval_s"]*3)
        quality="HEARTBEAT_PENDING" if not self.changed else "HEARTBEAT_STALE" if t-self.hb_at>=freshness else "GOOD"
        r=blank()
        if quality!="GOOD":
            self.key=None;self.n_track=self.n_model=0;self.residuals.clear()
            # A non-fresh stream is withheld, not displayed as a new physical measurement.
            r["heartbeat"]=d["heartbeat"];return {**r,"quality":quality}
        r.update(d,quality="GOOD")
        key=(d["run_cmd"],d["ready"],d["reverse"],d["auto"],d["rpm_set"])
        if self.key is None or key[:4]!=self.key[:4] or abs(key[4]-self.key[4])>1:
            self.key=key;self.since=t;self.n_track=self.n_model=0;self.residuals.clear()
        stable=bool(d["run_cmd"] and d["ready"] and d["rpm_set"]>=100 and t-self.since>=self.cfg["settling_s"])
        r["stable"]=stable
        if self.cfg["encoder_ppr"]:r["rpm_from_hz"]=60*d["encoder_hz"]/self.cfg["encoder_ppr"]
        r["model_state"]="untrained" if self.model is None else "waiting_stable"
        if not stable:
            self.n_track=self.n_model=0;self.residuals.clear();return r
        track=d["rpm_real"]-d["rpm_set"];self.n_track=self.n_track+1 if abs(track)>self.cfg["tracking_limit_rpm"] else 0
        r.update(tracking_error_rpm=track,tracking_alarm=self.n_track>=3)
        if self.model is None:return r
        m=self.model
        if not m["min_rpm"]<=d["rpm_set"]<=m["max_rpm"]:
            self.n_model=0;self.residuals.clear();r["model_state"]="outside_range";return r
        pred=m["intercept"]+m["slope"]*d["rpm_set"];res=d["rpm_real"]-pred;z=abs(res)/m["sigma"]
        self.n_model=self.n_model+1 if z>m["threshold"] else 0
        self.residuals.append((t,abs(res)))
        r.update(model_state="inference",prediction_rpm=pred,residual_rpm=res,score=z,anomaly=self.n_model>=3)
        return r
    def trend(self):
        a=list(self.residuals)
        if len(a)<12 or a[-1][0]-a[0][0]<20:return None
        x=[v[0]-a[0][0] for v in a];y=[v[1] for v in a];xm=statistics.mean(x);ym=statistics.mean(y);den=sum((v-xm)**2 for v in x)
        slope=sum((v-xm)*(w-ym) for v,w in zip(x,y))/den if den else 0
        return {"slope_rpm_min":slope*60,"mean_abs_residual_rpm":ym,"window_s":x[-1],"samples":len(a)}

def csv_rows(paths):
    for p in paths:
        with Path(p).open(encoding="utf-8-sig",newline="") as f:
            yield from csv.DictReader(f)
