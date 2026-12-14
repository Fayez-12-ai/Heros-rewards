import json,sys
B=sys.argv[1]; V=sys.argv[2]; A=sys.argv[3]
tl=json.load(open(V+"/timeline.json")); OFF=75.988
si=[{"a":round(s["a"],3),"b":round(min(s["b"],22.2),3),"text":s["text"].rstrip("،:.")} for s in tl["subs"] if s["a"]<22.2]
so=[{"a":round(s["a"]-OFF,3),"b":round(s["b"]-OFF,3),"text":s["text"].rstrip("،:.")} for s in tl["subs"] if s["a"]>=OFF]
head="var ASSETS=%s;\nvar SUBS_INTRO=%s;\nvar SUBS_OUTRO=%s;\n"%(json.dumps(A),json.dumps(si,ensure_ascii=False),json.dumps(so,ensure_ascii=False))
body="".join(open(B+"/"+f).read() for f in ["lib.jsx","intro.jsx","outro.jsx"])
tail='\napp.project.save(new File(%s));\nwriteLn("saved");\n'%json.dumps(B+"/heros-intro-outro.ecproj")
open(B+"/all.jsx","w").write(head+body+tail)
print(len(si),len(so)); print(so)
