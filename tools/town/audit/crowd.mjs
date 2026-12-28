// Forty players who do everything there is to do, and write down what went wrong.
import * as L from "/home/claude/steamvaluechecker/public/town/land.js"; import fs from "fs";
const P="/home/claude/steamvaluechecker/public/town/"; const im=n=>import(P+n+".js");
const [GE,PL,FA,U,W,MO,WE,CR,TL,MA,GU,GAR,OUT,MOD]=await Promise.all(["gear","plan","far","under","wild","modes","wear","craft","tablelist","market","guide","garage","outer","pieces"].map(n=>im(n).catch(e=>({err:String(e)}))));
const I=JSON.parse(fs.readFileSync(P+"world/island.json")),log=[],bad=(w,m)=>log.push([w,m]),zz=ms=>new Promise(r=>setTimeout(r,ms)); const N=Number(process.argv[2]??40),G="100000";
class Bot{constructor(i){this.i=i;this.got=[];this.x=0;this.y=16;this.z=-20;this.n=0}
 open(){return new Promise((ok,no)=>{const w=this.w=new WebSocket(`ws://localhost:4110/town/live?g=${G}`);w.onmessage=e=>{const m=JSON.parse(e.data);if(m.t==="hello"){this.H=m;this.id=m.you;[this.x,this.y,this.z]=[m.me.x,m.me.y,m.me.z];ok(this)}else if(m.t!=="s"){if(m.t==="warp"){this.x=m.x;this.y=m.y;this.z=m.z}this.got.push(m);if(this.got.length>4000)this.got.splice(0,2000)}};w.onerror=()=>no("socket");w.onclose=e=>{if(!this.bye)bad("closed",`bot ${this.i} ${e.code} ${e.reason}`)};setTimeout(()=>no("no hello"),15000)})}
 send(m){this.w.readyState===1&&this.w.send(JSON.stringify(m))}
 pos(){this.send({t:"in",x:this.x,y:this.y,z:this.z,yaw:0,p:0,a:0,g:0,h:"pick"})}
 async at(x,y,z){this.x=x;this.y=y;this.z=z;this.pos();await zz(150);this.pos();await zz(120)}
 async ask(m,want,ms=1500){const k=this.got.length;const mark=this.got[k-1];this.send(m);const t=Date.now();while(Date.now()-t<ms){const L=mark?this.got.slice(this.got.lastIndexOf(mark)+1):this.got;const h=L.find(want);if(h)return h;await zz(25)}this.why=(mark?this.got.slice(this.got.lastIndexOf(mark)+1):this.got).filter(m=>!["mobs","hp","slam","warn","join","leave"].includes(m.e??m.t)).map(m=>m.text??m.e??m.t).slice(0,8).join("|");return null}}
const bots=[];for(let i=0;i<N;i++){try{bots.push(await new Bot(i).open())}catch(e){bad("join",`bot ${i}: ${e}`)}await zz(40)}
console.log("in:",bots.length); const [a,b,c]=bots; console.log(Object.keys(a.H).join(" ").slice(0,500)); console.log("move msg?",JSON.stringify(a.H.me).slice(0,200));
const T0=Date.now();
globalThis.__={bots,bad,log,GE,PL,FA,U,W,MO,WE,CR,TL,MA,GU,GAR,OUT,I,zz};
await (await import("/tmp/town/crowdplan.mjs")).default(globalThis.__);
const by={};for(const [w,m] of log)(by[w]??=[]).push(m);for(const [w,m] of Object.entries(by))console.log("##",w,m.length,"\n  ",[...new Set(m)].slice(0,14).join("\n   "));console.log("done in",Math.round((Date.now()-T0)/1000),"s");for(const q of bots){q.bye=1;q.w.close()}setTimeout(()=>process.exit(),300)
