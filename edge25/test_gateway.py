"""Tests use synthetic bytes and a fake client, never a PLC or broker."""
import csv,json,tempfile,time,threading,unittest,urllib.request,urllib.error
from pathlib import Path
from datetime import datetime,timezone,timedelta
from http.server import ThreadingHTTPServer
from core import *
from gateway import Service,PLCReader,handler_for

class FakeS7:
    def __init__(self):self.calls=[]
    def connect(self,*a):self.calls.append(("connect",*a))
    def db_read(self,*a):self.calls.append(("db_read",*a));return pack(1,900,890,890,13824)
    def disconnect(self):self.calls.append(("disconnect",))

class Tests(unittest.TestCase):
    def test_decode(self):
        d=decode(pack(99,1200,1188,792,18000,15),1800);self.assertEqual(d["rpm_real"],1188);self.assertTrue(d["reverse"])
        for data in (b"bad",struct.pack(">iifffhH",2,1,600,580,580,5000,7),pack(1,900,float("nan"),1,100),pack(1,9999,0,0,0)):
            with self.assertRaises(DecodeError):decode(data,1800)
    def test_real_contract_fake(self):
        with self.assertRaises(ValueError):config_validate(DEFAULT,True)
        with self.assertRaises(ValueError):config_validate({**DEFAULT,"plc_ip":"8.8.8.8"},True)
        f=FakeS7();p=PLCReader({**DEFAULT,"plc_ip":"192.168.1.10"},lambda:f);p.read();p.read();p.close()
        self.assertEqual(f.calls,[("connect","192.168.1.10",0,1),("db_read",150,0,24),("db_read",150,0,24),("disconnect",)])
    def test_monitor(self):
        c=config_validate({},False);m=check_model(json.loads((Path(__file__).parent/"modelo_demo.json").read_text()),"demo","DEMO-MM440")
        mon=Monitor(c,m)
        def row(t,pv=885,sp=900,hb=None):return mon.observe(decode(pack(t if hb is None else hb,sp,pv,pv,12000),1800),float(t))
        self.assertEqual(row(1)["quality"],"HEARTBEAT_PENDING");self.assertEqual(row(2)["quality"],"GOOD")
        for i in range(3,9):r=row(i)
        self.assertTrue(r["stable"]);self.assertFalse(r["anomaly"])
        for i in range(9,12):r=row(i,pv=0)
        self.assertTrue(r["tracking_alarm"]);self.assertTrue(r["anomaly"])
        r=row(12,sp=1600);self.assertFalse(r["stable"])
        for i in range(13,19):r=row(i,sp=1600)
        self.assertEqual(r["model_state"],"outside_range")
        r=row(21,sp=1600,hb=18);self.assertEqual(r["quality"],"HEARTBEAT_STALE");self.assertIsNone(r["rpm_real"])
        with self.assertRaises(ValueError):check_model(m,"real","MM440-LAB")
    def test_train(self):
        ts=datetime(2026,1,1,tzinfo=timezone.utc)
        valid=[dict(timestamp=(ts+timedelta(seconds=i)).isoformat(),session_id="test",sequence=i,source="real",asset_id="TEST-BENCH",label="normal",quality="GOOD",stable=True,run_cmd=True,ready=True,rpm_set=(sp:=[600,900,1200,1500][(i//10)%4]),rpm_real=.985*sp+(i%5-2)) for i in range(200)]
        model=train(valid+valid+[dict(x,source="demo") for x in valid],"real","TEST-BENCH")
        self.assertEqual(model["n_train"],160);self.assertEqual(model["n_validation"],40);self.assertGreaterEqual(model["validation_covered"],20)
        self.assertLess(model["validation_mae_rpm"],3)
        with self.assertRaises(ValueError):train(valid[:100],"real","TEST-BENCH")
        with self.assertRaises(ValueError):train([dict(x,label="unlabeled") for x in valid],"real","TEST-BENCH")
    def test_http_readonly_and_capture(self):
        with tempfile.TemporaryDirectory() as tmp:
            cfg=config_validate({"interval_s":.5},False);s=Service(cfg,"demo","unlabeled",None,tmp)
            http=ThreadingHTTPServer(("127.0.0.1",0),handler_for(s,0));http.RequestHandlerClass=handler_for(s,http.server_port)
            worker=threading.Thread(target=s.run,daemon=True);worker.start();server=threading.Thread(target=http.serve_forever,daemon=True);server.start()
            base=f"http://127.0.0.1:{http.server_port}"
            try:
                time.sleep(1.2)
                with urllib.request.urlopen(base+"/api/latest") as f:d=json.load(f)
                self.assertEqual(d["source"],"demo");self.assertTrue(d["fresh"])
                with urllib.request.urlopen(base+"/api/history") as f:h=json.load(f)
                self.assertGreaterEqual(len(h["samples"]),2);self.assertEqual(h["format"],"plcpedia-edge-history")
                with urllib.request.urlopen(base+"/api/csv") as f:self.assertIn(b"rpm_real",f.read())
                for path,head,status in [("/config.local.json",{},404),("/../gateway.py",{},404),("/api/latest",{"Host":"evil.example"},403),("/api/latest",{"Origin":"https://evil.example"},403),("/api/latest",{"Sec-Fetch-Site":"cross-site"},403)]:
                    with self.assertRaises(urllib.error.HTTPError) as exc:urllib.request.urlopen(urllib.request.Request(base+path,headers=head))
                    self.assertEqual(exc.exception.code,status)
                with self.assertRaises(urllib.error.HTTPError) as exc:urllib.request.urlopen(urllib.request.Request(base+"/api/latest",data=b"{}"))
                self.assertEqual(exc.exception.code,405)
            finally:s.stop.set();http.shutdown();http.server_close();worker.join(2)
if __name__=="__main__":unittest.main(verbosity=2)
