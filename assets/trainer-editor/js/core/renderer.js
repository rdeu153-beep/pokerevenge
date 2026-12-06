// Motor de dibujo Gen IV: 48x48 y cabeza de 32x32.
// Ojo con los offsets: el sprite pequeño y las animaciones usan otros saltos.
// Gorras frontales ajustadas junto a sus máscaras para dejar los ojos visibles.
import { getSpriteImage } from "../data/sprites.js?v=trainer-assets-4";

export function createPainter({assets, state, onAssetLoad}) {
 const ASSETS=assets;
 const imgCache={},tintCache=new Map();
function load(path){if(!path||!ASSETS[path])return null;if(imgCache[path])return imgCache[path];const cached=getSpriteImage(path);if(cached){imgCache[path]=cached;return cached;}const i=new Image();imgCache[path]=i;i.onload=()=>onAssetLoad();i.onerror=()=>{};i.src=ASSETS[path];return i}
function imgReady(path){let i=load(path);return i&&i.complete&&i.naturalWidth>0?i:null}
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,Number(n)||0));
function rgb(h){h=String(h||'#000000').replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)||0)}
function rgbhex(r){return '#'+r.map(x=>clamp(Math.round(x),0,255).toString(16).padStart(2,'0')).join('')}
function blend(a,b,p){return a.map((v,i)=>Math.round(v*(1-p)+b[i]*p))}
function ramp(h){const c=rgb(h);return [blend(c,[255,255,255],.24),c,blend(c,[0,0,0],.24),blend(c,[0,0,0],.55)]}
function colorMap(group){const s=state.p, m={}, add=(sources,outs)=>sources.forEach((v,i)=>m[v.slice(1).toLowerCase()]=outs[i]||outs[0]);let skin=rgb(s.skin),hair=rgb(s.hairColor),iris=rgb(s.iris),eye=rgb(s.eyeWhite);
add(['#b8f8b8','#98e898','#70d870','#557840','#364030'],[skin,blend(skin,[0,0,0],.12),blend(skin,[0,0,0],.27),blend(skin,[0,0,0],.57),blend(skin,[0,0,0],.71)]);
add(['#b0b0f8','#8080f0','#4848c8','#303070'],[blend(hair,[255,255,255],.26),hair,blend(hair,[0,0,0],.22),blend(hair,[0,0,0],.53)]);
add(['#ff0000','#884848'],[iris,blend(iris,[0,0,0],.39)]);add(['#00ffff','#a8d8d8'],[eye,blend(eye,[0,0,0],.16)]);
const lookup={top:[s.topPrimary,s.topAccent,s.topPrimary,s.topAccent],bottom:[s.bottomPrimary],shoes:[s.shoeColor],outfit:[s.outfitPrimary,s.outfitAccent,s.outfitThird,s.outfitAccent],hat:[s.hatPrimary,s.hatAccent,s.hatPrimary,s.hatAccent],hair:[s.hairColor,s.hatAccent,s.topAccent,s.topPrimary]};
const swatches=[['#f8b0b0','#f08080','#c84848','#703030'],['#f8d4b0','#f0b880','#c88848','#705030'],['#f8f8b0','#f0f080','#c8c848','#707030'],['#d4f8b0','#b8f080','#88c848','#507030']];(lookup[group]||[]).forEach((c,i)=>{const tones=ramp(c);swatches[i]?.forEach((val,j)=>m[val.slice(1).toLowerCase()]=tones[j])});return m;}
function tinted(path,group){let im=imgReady(path);if(!im)return null;let key=path+'|'+group+'|'+JSON.stringify(state.p);if(tintCache.has(key))return tintCache.get(key);let m=colorMap(group);const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);let d=x.getImageData(0,0,c.width,c.height),p=d.data;for(let j=0;j<p.length;j+=4){if(!p[j+3])continue;let h=[p[j],p[j+1],p[j+2]].map(v=>v.toString(16).padStart(2,'0')).join('');let v=m[h];if(v){p[j]=v[0];p[j+1]=v[1];p[j+2]=v[2]}}x.putImageData(d,0,0);if(tintCache.size>180)tintCache.clear();tintCache.set(key,c);return c}
// Eight movement directions map to the four body rows: down, left, right, up.
const worldDirectionRows=[0,2,2,2,3,1,1,1];
function drawP(c,s,dir,frameN,motion,only=null,worldEightWay=false){const direction=worldEightWay?worldDirectionRows[((Math.trunc(Number(dir)||0)%8)+8)%8]:Math.max(0,Math.min(3,Math.trunc(Number(dir)||0)));const ctx=c.getContext('2d');ctx.clearRect(0,0,48,48);ctx.imageSmoothingEnabled=false;const run=motion==='run',walk=motion==='walk';const col=walk?[1,0,2][frameN%3]:run?[3,4,5][frameN%3]:0;const small=s.body==='small-body',kind=small?'sm':'av';let hdY=small?1:0,hdX=0;if(run){hdY=direction===0?6:2;if(frameN%3===1)hdY+=direction===0?-1:1;if(direction===1)hdX=-3;else if(direction===2)hdX=3}else hdY+=(motion==='idle'?1:frameN%3===1?1:0);
const ox=8+hdX,oy=8+hdY;
// These cap brims cover the complete upper-row eye styles at their atlas origin.
// Fit them one pixel higher in front, including the bowed running pose and masks.
const hatY=direction===0&&['.TODO','classic-cap','fitted-front','fitted-back'].includes(s.hat)?-1:0;
// Some legacy accessories contain only four directions, without the fifth
// bowed-head view used by front-facing running. Reuse their front view.
function headColumn(im,wanted){const columns=Math.floor(im.width/32);return wanted<columns?wanted:(direction<columns?direction:0);}
function head(part,id,headCol,group,back=false){if(!id||only&&!only.has(part))return;const path='p/'+part+'/'+id+'.png',im=tinted(path,group);if(!im)return;const sx=headColumn(im,headCol)*32;if(sx+32>im.width)return;ctx.drawImage(im,sx,0,32,32,ox,oy+(group==='hat'?hatY:0),32,32)}
function clippedHair(part,id,headCol,maskPart){if(!id||only&&!only.has(part))return;const im=tinted('p/'+part+'/'+id+'.png','hair');if(!im)return;const sourceCol=headColumn(im,headCol);const cv=document.createElement('canvas');cv.width=cv.height=32;const k=cv.getContext('2d');k.drawImage(im,sourceCol*32,0,32,32,0,0,32,32);if(s.hat&&!only){const mask=imgReady('p/'+maskPart+'/'+s.hat+'.png');if(mask&&mask.width>=32){k.globalCompositeOperation='destination-out';k.drawImage(mask,headColumn(mask,headCol)*32,0,32,32,0,hatY,32,32);k.globalCompositeOperation='source-over';}}ctx.drawImage(cv,ox,oy)}
function body(part,id,group){if(!id||only&&!only.has(part))return;const im=tinted('p/'+part+'/'+id+'.png',group);if(!im)return;ctx.drawImage(im,col*48,direction*48,48,48,0,0,48,48)}
const hCol=run&&direction===0?4:direction;head('hat-back',s.hat,hCol,'hat');clippedHair('hair-back',s.hair,hCol,'hat-back-mask');body('body',s.body,'body');if(s.full)body(kind+'-outfit',s.outfit,'outfit');else{body(kind+'-top',s.top,'top');body(kind+'-bottom',s.bottom,'bottom');body(kind+'-shoes',s.shoes,'shoes')}
head('head',s.head,hCol,'head');head('eyes',s.eyes,direction,'eyes');clippedHair('hair',s.hair,hCol,'hat-mask');head('hat',s.hat,hCol,'hat');head('hair-front',s.hair,hCol,'hair');}

function paint(c,s,dir=0,frameN=0,motion='idle',worldEightWay=false){if(c.width!==48)c.width=48;if(c.height!==48)c.height=48;drawP(c,s,dir,frameN,motion,null,worldEightWay)}
// Choice thumbnails use the same atlas cuts, palettes and placement as the hero.
function paintPart(c,s,part){
 const kind=s.body==='small-body'?'sm':'av';
 const parts={hair:['hair-back','hair','hair-front'],body:['body'],head:['head'],eyes:['head','eyes'],hat:['hat-back','hat'],outfit:[kind+'-outfit'],top:[kind+'-top'],bottom:[kind+'-bottom'],shoes:[kind+'-shoes']};
 if(c.width!==48)c.width=48;if(c.height!==48)c.height=48;
 // A garment remains visible in its picker when the other clothing mode is active.
 const view=part==='outfit'?{...s,full:true}:['top','bottom','shoes'].includes(part)?{...s,full:false}:s;
 drawP(c,view,0,0,'idle',new Set(parts[part]||[]));
}

 return {
   paint,
   paintPart,
   limpiarTintas:()=>tintCache.clear()
 };
}
