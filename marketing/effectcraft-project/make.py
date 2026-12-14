import json,sys
B=sys.argv[1]; V=sys.argv[2]; A=sys.argv[3]
tl=json.load(open(V+"/timeline.json")); S={s["id"]:s for s in tl["scenes"]}
APP=[s for s in tl["scenes"] if s.get("app")][0]["start"]; ID=round(APP+0.3,3); OFF=round(S["end"]["start"]-0.35,3); OD=round(tl["total"]-OFF+0.05,3)
open(B+"/times.json","w").write(json.dumps({"app":APP,"intro_d":ID,"off":OFF,"outro_d":OD,"total":tl["total"]}))
si=[{"a":round(s["a"],3),"b":round(min(s["b"],ID),3),"text":s["text"].rstrip("،:.")} for s in tl["subs"] if s["a"]<ID]
so=[{"a":round(s["a"]-OFF,3),"b":round(s["b"]-OFF,3),"text":s["text"].rstrip("،:.")} for s in tl["subs"] if s["a"]>=OFF]
head=("var INTRO_D=%s;\nvar OUTRO_D=%s;\n"%(ID,OD))+"var ASSETS=%s;\nvar SUBS_INTRO=%s;\nvar SUBS_OUTRO=%s;\n"%(json.dumps(A),json.dumps(si,ensure_ascii=False),json.dumps(so,ensure_ascii=False))
body="".join(open(B+"/"+f).read() for f in ["lib.jsx","intro.jsx","outro.jsx"])
tail='\napp.project.save(new File(%s));\nwriteLn("saved");\n'%json.dumps(B+"/heros-intro-outro.ecproj")
open(B+"/all.jsx","w").write(head+body+tail)
print(len(si),len(so)); print(so)
