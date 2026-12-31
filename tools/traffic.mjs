import fs from 'fs'; import * as THREE from 'three'; import {createGeo} from '../site/js/geo.js';
const {createCars}=await import(process.argv[2]||'../site/js/cars.js');
const geo=createGeo(JSON.parse(fs.readFileSync('site/data/corridor.json')));
const touch=(c,o)=>{const dx=o.x-c.x,dz=o.z-c.z,H=o.heading-c.heading,cs=Math.abs(Math.cos(H)),sn=Math.abs(Math.sin(H)),a=c.W/2,b=c.L/2,p=o.W/2,q=o.L/2,f=(k)=>[Math.abs(dx*Math.cos(k)-dz*Math.sin(k)),Math.abs(dx*Math.sin(k)+dz*Math.cos(k))],[u,w]=f(c.heading),[x,y]=f(o.heading),m=.12;return u<a+p*cs+q*sn-m&&w<b+q*cs+p*sn-m&&x<p+a*cs+b*sn-m&&y<q+b*cs+a*sn-m};
for(const [name,s] of [['Sillim',20],['Sindorim',5700],['Yangpyeong',8400]]){
 const C=createCars(geo,new THREE.Scene(),[],{count:46}),e=geo.path.at(s),me={mode:'bike',x:e.x,y:-99,z:e.z,v:0,heading:0},ev=[]; let over=0,pairs=new Set(),pop=0,vs=0,n=0,still=0; const was=new Map(); let jump=0;
 for(let i=0;i<30*600;i++){ if(i===3000){const c=C.cars.find(c=>c.on&&c.kind==='bus'&&Math.hypot(c.x-e.x,c.z-e.z)<300)||C.cars[4]; if(c.on){c.mode='parked';c.v=0}} 
  C.update(1/30,me,[],{x:e.x,z:e.z},ev); ev.length=0; const on=C.cars.filter(c=>c.on);
  if(i>60) for(let a=0;a<on.length;a++){const c=on[a];vs+=c.v;n++;if(c.v<.2)still++;const w=was.get(c);if(w&&w.on&&Math.hypot(w.x-c.x,w.z-c.z)>1.6&&Math.hypot(w.x-c.x,w.z-c.z)<100)jump++;for(let b=a+1;b<on.length;b++)if(Math.abs(c.y-on[b].y)<2&&touch(c,on[b])){over++;pairs.add(c.m.id+'-'+on[b].m.id+'-'+(i/300|0))}}
  for(const c of C.cars){const w=was.get(c);if(w?.on&&!c.on&&Math.hypot(w.x-e.x,w.z-e.z)<90)pop++;was.set(c,{on:c.on,x:c.x,z:c.z})}}
 console.log(name,{overlapFrames:over,encounters:pairs.size,vanishNear:pop,jump,meanV:(vs/n).toFixed(1),stillShare:(still/n).toFixed(2)});
}
