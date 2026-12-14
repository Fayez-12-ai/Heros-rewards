import json,sys,re
p=sys.argv[1]; d=json.load(open(p)); AR=re.compile('[؀-ۿ]'); n=[0,0]
def walk(o,txt=None):
    if isinstance(o,dict):
        t=o.get("text") if isinstance(o.get("text"),str) else txt
        if "direction" in o and "composer" in o:
            if t and AR.search(t): o["direction"]="Rtl"; n[0]+=1
            else: n[1]+=1; print("LTR kept:",repr(t)[:40])
        for v in o.values(): walk(v,t)
    elif isinstance(o,list):
        for v in o: walk(v,txt)
walk(d); json.dump(d,open(p,"w"),ensure_ascii=False,indent=1); print("rtl",n[0],"ltr",n[1])
