"""Train offline using explicitly labelled, stable and good-quality captured sessions."""
import argparse,json,sys
from pathlib import Path
from core import train,csv_rows

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("csv",nargs="+",help="CSV de captura; use varias sesiones cuando sea posible")
    p.add_argument("--source",choices=["real","demo"],required=True)
    p.add_argument("--asset",required=True)
    p.add_argument("--output",required=True)
    p.add_argument("--replace",action="store_true")
    a=p.parse_args()
    out=Path(a.output)
    if out.exists() and not a.replace:p.error("El archivo existe: use otro nombre o confirme --replace.")
    try:
        m=train(csv_rows(a.csv),a.source,a.asset)
        out.parent.mkdir(parents=True,exist_ok=True)
        out.write_text(json.dumps(m,indent=2,allow_nan=False)+"\n",encoding="utf-8")
        print(json.dumps(m,indent=2,ensure_ascii=False))
        print("Modelo guardado. Revise cobertura y error de validacion antes de aplicarlo; no es diagnostico de seguridad.")
    except (ValueError,OSError) as exc: p.error(str(exc))
if __name__=="__main__":main()
