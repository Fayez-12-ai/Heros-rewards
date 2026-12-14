import json,subprocess,sys
U="https://elevenlabsusercontent.com/database/workspace/ef33eab737b74ded8b4e6df957682f0d/content_generation/"
Q="/content.mp3?Expires=1797264000&KeyName=assets-cdn-key-1&Signature="
L={
"v01":("cSAHMwCCQWOfL2qtM3PS/wYP4ohyKcuBdP9mhufsA","ovpAMTrmGWHtSjiNJ0n_5ItmLgw=","كل يوم نفس السالفة: رتّب غرفتك، صلّ بوقتك، فكّ الجوال! نعيد ونزيد ونتعب، والعيال يطفشون من الأوامر.",
 [0,.24,.4,.56,.68,.8,.88,1.68,1.76,2.08,2.16,2.88,3,3.2,3.24,4,4.12,4.32,4.36,5.36,5.44,5.92,6.04,6.56,6.64,7.28,7.4,7.76,7.84,8.32,8.4,8.48,8.56,9.28]),
"v02":("u611zTlAVYqoqTZMZyTC/YilcpNzhaqBXTfW6rHaz","oRN6sh2qZEia-2L_Qw3iRX26ZKw=","عشان كذا سوّينا «مكافآت الأبطال»: تطبيق يخلّي العادات الحلوة مغامرة ممتعة.",
 [0,.32,.4,.64,.88,1.28,1.48,1.84,1.92,2.64,2.92,3.2,3.28,3.653,3.68,4.08,4.16,4.72,4.8,5.36,5.44,6.16]),
"v03":("Lj7onFb5pMbZfnxjZvT4/4NejGERIZ63E9X0F3IWp","ka0jbNF9lpl9ia9CgIbNp4vOYKI=","سوّ حسابك، واختر رمز سرّي خاص بالوالدين.",
 [0,.32,.56,1.12,1.2,1.6,1.76,1.92,2.04,2.32,2.4,2.72,2.8,3.68]),
"v04":("x57Zg9EIs8mjturvwd7a/CNC5CIK7UQijayvpDyOn","jyYlJeysk228h_oDuNf1_d2hT-w=","أضف طفلك وعمره، وعلى طول تطلع له مهام يومية تناسب عمره.",
 [0,.32,.4,.8,.88,1.44,1.52,1.84,2,2.16,2.32,2.64,2.68,2.72,2.84,3.12,3.28,3.6,3.68,4.08,4.16,4.72]),
"v05":("1x9voEx1cf1JD7VRasqm/vxDwCtUqRJNeaWTsbQcN","Nuxcz2G5maMWwaNssurAUdHphCk=","الطفل يسوّي مهمته، ويضغط: أنجزتها!",
 [0,.48,.6,.88,.96,1.76,1.88,2.64,2.76,3.68]),
"v06":("GNmJDTqOdY8qnjBvjJjU/wg1nkS7kjBSmd2DLp583","ta-WKaQuNzaH_qFeLvQPwQqVGxg=","وأنت توافق بضغطة وحدة من قسم الوالدين، ويكسب نجوم.",
 [0,.32,.4,.8,.88,1.28,1.44,1.6,1.68,1.76,1.88,2,2.08,2.88,3,3.36,3.48,4.08]),
"v07":("EOUMR4S23e1IsSEXaAuX/ik3TuIRbTOQxZyd9yvb9","j6h8NdQV0XZGovAhuVDoZMJh2Qs=","يطلع مستواه في رحلة فيها مية مستوى، ويبدّل نجومه بمكافآت يحبها.",
 [0,.32,.48,.88,.96,1.12,1.2,1.52,1.6,1.84,1.92,2.16,2.24,2.96,3.04,3.4,3.44,3.92,4,4.72,4.76,5.44]),
"v08":("cfQmLUXJhxGML2cNpGOu/zBhOrg5KORoGdIgdjWKQ","V-4Sv7PeSEGT_kwzpSYm0LyR4Zg=","وفي ركن الألعاب، يتعلم الأرقام والأخلاق وهو مستانس، ويكسب نجوم زيادة.",
 [0,.24,.28,.48,.56,1.2,1.24,1.68,1.76,2.24,2.32,2.88,2.92,3.12,3.24,3.92,4,4.32,4.4,4.64,4.72,5.28]),
"v09":("j2ovg2NUhAVyWAz2VXtC/SWrxEcvBXe7Ud3pN6RnI","UWWBDQ0wXiajdZVG3KB3OtLEiEE=","وتتابع تقدّمه كل أسبوع، وتكافئه على طول إذا شفته يسوّي شي زين.",
 [0,.48,.56,1.12,1.2,1.44,1.48,2.08,2.16,2.64,2.72,2.88,2.96,3.2,3.28,3.44,3.56,3.76,3.84,4.08,4.2,4.32,4.44,4.88]),
"v10":("z9Rbae6tLczr3HzgUYYr/VstEQE4n6C0wVmgQEDAU","-igPwrUxtS7v4DVsV2peVgiDG_0=","مكافآت الأبطال... نزرع العادات الحلوة، نجمة ورا نجمة. جرّبه الحين ببلاش!",
 [0,.64,.72,1.6,1.68,2,2.04,2.4,2.48,3.2,3.28,3.76,3.84,4.08,4.16,4.8,4.88,5.2,5.28,5.6,5.76,6.64]),
}
vo=[]; dur=[]
for k,(p,sig,text,se) in L.items():
    ws=text.replace("«","").replace("»","").split()
    assert len(ws)*2==len(se),(k,len(ws),len(se))
    subprocess.run(["curl","-sSfL","-o",k+".mp3",U+p+Q+sig],check=True)
    json.dump([{"t":se[2*i],"d":round(se[2*i+1]-se[2*i],3),"w":w} for i,w in enumerate(ws)],open(k+".json","w"),ensure_ascii=False)
    d=float(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",k+".mp3"],capture_output=True,text=True).stdout)
    dur.append(f"{k} {d:.6f}"); vo.append(f"{k}|{text}")
open("vo.txt","w").write("\n".join(vo)+"\n"); open("durations.txt","w").write("\n".join(dur)+"\n")
print(open("durations.txt").read())
