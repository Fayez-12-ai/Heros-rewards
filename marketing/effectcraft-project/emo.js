const {chromium}=require('playwright');
const [,,sprite,out]=process.argv;
const L={woman:"1F469",kid:"1F9D2",phone:"1F4F1",bear:"1F9F8",puzzle:"1F9E9",car:"1F697",sock:"1F9E6",zz:"1F4A4",worried:"1F61F",weary:"1F629",eyeroll:"1F644",star:"2B50",trophy:"1F3C6",gift:"1F381",game:"1F3AE",penguin:"1F427",check:"2705",noentry:"1F6AB",globe:"1F30D",glowstar:"1F31F",sparkles:"2728",heart:"2764-FE0F",party:"1F389",medal:"1F3C5"};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:512,height:512}});
for(const [n,id] of Object.entries(L)){await p.goto('file://'+sprite+'#'+id);await p.screenshot({path:out+'/'+n+'.png',omitBackground:true});}
await b.close();})();
