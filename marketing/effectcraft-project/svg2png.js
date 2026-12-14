const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
(async()=>{const dir=process.argv[2];const b=await chromium.launch();const p=await b.newPage({viewport:{width:512,height:512}});
for(const f of fs.readdirSync(dir+'/svg')){const svg=fs.readFileSync(dir+'/svg/'+f,'utf8');
await p.setContent(`<html><body style="margin:0;background:transparent"><div style="width:512px;height:512px">${svg.replace('<svg','<svg width="512" height="512"')}</div></body></html>`);
await p.screenshot({path:dir+'/'+f.replace('.svg','.png'),omitBackground:true,clip:{x:0,y:0,width:512,height:512}});}
await b.close();})();
