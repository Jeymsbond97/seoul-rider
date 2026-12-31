import fs from 'fs'; import {createGeo} from '../site/js/geo.js'; import {createBike,autopilot} from '../site/js/bike.js';
const geo=createGeo(JSON.parse(fs.readFileSync(new URL('../site/data/corridor.json', import.meta.url)))); console.log('houses',geo.houses.length,'path',geo.path.length.toFixed(0),'viaduct',geo.viaduct);
// whole commute
let b=createBike(geo); b.place(2); let t=0,last=0,lastT=0,stuck=0,hits=0,maxoff=0,cover=0,minHead=99;
while(t<4000){ const n=geo.path.near(b.x,b.z); if(!n){console.log('left path',b.x,b.z);break} if(n.s>geo.path.length-4)break; b.step(1/120,autopilot(geo,b),false); if(b.hit){hits++;if(hits<9)console.log('hit s',n.s.toFixed(0),b.x|0,b.z|0,'y',b.y.toFixed(2));b.hit=0} t+=1/120; maxoff=Math.max(maxoff,Math.abs(n.d)); if(geo.covered(b.x,b.z,b.y))cover+=1/120; if(!isFinite(b.x+b.y+b.v))throw 'nan'; if(t-lastT>6){ if(n.s-last<3){stuck++; if(stuck<12)console.log('stuck s',n.s.toFixed(1),b.x|0,b.z|0,'y',b.y.toFixed(2),'street',geo.street(b.x,b.z).toFixed(2)); b.place(n.s+14)} last=n.s;lastT=t}}
console.log('time min',(t/60).toFixed(1),'km',(b.dist/1000).toFixed(2),'stuck',stuck,'hits',hits,'max off',maxoff.toFixed(2),'covered share',(cover/t).toFixed(2));
if(process.argv[2])process.exit();
// random riders
let seed=5; const rnd=()=>(seed=seed*16807%2147483647)/2147483647; let sum={}, km=0;
for(let r=0;r<250;r++){ b=createBike(geo); b.place(rnd()*geo.path.length); const s0=b.y; let turn=0,still=0; for(let i=0;i<120*60;i++){ if(i%90==0)turn=rnd()<.5?0:rnd()*2-1; const py=b.y; b.step(1/120,{go:1,brake:0,turn,sprint:rnd()<.3,hop:rnd()<.002},false); if(!isFinite(b.x+b.y+b.v)){sum.nan=(sum.nan||0)+1;break} if(b.y<geo.terrain(b.x,b.z)-.3)sum.under=(sum.under||0)+1; const p={x:b.x,z:b.z}; if(geo.pushOut(p,.2))sum.inside=(sum.inside||0)+1; } km+=b.dist/1000 }
console.log('random',km.toFixed(0),'km',sum);
