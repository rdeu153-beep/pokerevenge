import {ASSETS,preloadSpriteAssets} from './data/sprites.js?v=trainer-assets-4';
import {META,COLORS} from './data/catalog.js?v=hatfix1';
import {pDefaults,recuperarGuardado,guardarEstado} from './core/state.js?v=trainer-profile-1';
import {createPainter} from './core/renderer.js?v=trainer-assets-5';
import {createChoiceField} from './ui/choice-field.js?v=designer3';

const spriteAssetsReady=preloadSpriteAssets();
window.trainerEditorAssetsReady=spriteAssetsReady;

(function(){'use strict';
document.documentElement.classList.toggle('embedded',window.parent!==window);
const $=id=>document.getElementById(id),$$=s=>Array.from(document.querySelectorAll(s));
const state={p:pDefaults(),tab:'look',playing:true,assetsReady:false,assetsError:null};
recuperarGuardado(state);
if(!['idle','walk','run'].includes(state.p.motion))state.p.motion='idle';
let frame=0,clock=0,toastTimer,visualQueued=false;
const canvas=$('hero'),choiceViews=[],colorViews=[];
const basicLabel=t=>t==='.TODO'?'Gorro clásico':String(t||'').replace(/-/g,' ').replace(/\s+/g,' ').trim().replace(/\b\w/g,m=>m.toUpperCase());
const allOpts=cat=>META.p[cat]||[];
const active=()=>state.p;
const save=()=>guardarEstado(state);
function showToast(t){const el=$('toast');el.textContent=t;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2400);}
const {paint,paintPart,limpiarTintas}=createPainter({assets:ASSETS,state,onAssetLoad:scheduleVisuals});
function refreshVisual(){const s=active();paint(canvas,s,s.dir,frame,s.motion);}
function refreshChoices(){choiceViews.forEach(v=>v.refresh());colorViews.forEach(v=>v());}
function scheduleVisuals(){
 if(visualQueued)return;visualQueued=true;
 requestAnimationFrame(()=>{visualQueued=false;refreshVisual();refreshChoices();});
}
function tick(t){if(state.playing&&t-clock>(active().motion==='run'?125:190)){frame=(frame+1)%3;clock=t;refreshVisual();}requestAnimationFrame(tick);}

function fieldP(host,label,key,cat,none=false){
 const options=allOpts(cat).map(v=>[v,basicLabel(v)]);
 if(none)options.unshift(['','Ninguno']);
 const view=createChoiceField({host,id:key,label,options,getValue:()=>active()[key],
  setValue:value=>{active()[key]=value;changed();},paint:c=>paintPart(c,active(),key)});
 choiceViews.push(view);return view.element;
}
// Colour inputs stay mounted while dragging; only their value and thumbnail update.
function colorsField(container,label,key,palette,context,visible=()=>true){
 const box=document.createElement('div');box.className='color-field';
 box.setAttribute('role','group');box.setAttribute('aria-label','Paleta: '+label.toLowerCase()+' de '+context);
 const title=document.createElement('div');title.className='color-label';title.textContent=label;
 const row=document.createElement('div');row.className='colors';
 const buttons=[],inp=document.createElement('input');inp.className='custom-color';inp.type='color';
 inp.setAttribute('aria-label',label+' de '+context);inp.title='Elegir un color personalizado';
 const value=document.createElement('span');value.className='color-value';
 const update=()=>{
  const hex=String(active()[key]).toLowerCase();box.hidden=!visible();
  buttons.forEach(b=>{const selected=b.dataset.hex===hex;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});
  if(inp.value!==hex)inp.value=hex;
  value.textContent=hex.toUpperCase();
 };
 const liveUpdate=hex=>{active()[key]=hex;changed();};
 for(const hex of palette){
  const b=document.createElement('button');b.type='button';b.className='swatch';b.dataset.hex=hex.toLowerCase();b.style.setProperty('--color',hex);
  b.title=hex;b.setAttribute('aria-label',context+': '+hex);b.onclick=()=>liveUpdate(hex);buttons.push(b);row.append(b);
 }
 inp.addEventListener('input',()=>liveUpdate(inp.value));
 inp.addEventListener('change',()=>save());
 row.append(inp,value);box.append(title,row);container.append(box);colorViews.push(update);update();
}
function renderFields(){
 const scroll=$('sidebar-scroll'),savedScroll=scroll.scrollTop;
 choiceViews.length=0;colorViews.length=0;
 const look=$('lookFields'),wear=$('wearFields'),extra=$('extraFields');
 look.replaceChildren();wear.replaceChildren();extra.replaceChildren();
 let box=fieldP(look,'Pelo','hair','hair');colorsField(box,'Color','hairColor',COLORS.hair,'pelo');
 box=fieldP(look,'Cuerpo','body','body');colorsField(box,'Tono de piel','skin',COLORS.skin,'cuerpo');
 fieldP(look,'Cabeza','head','head');
 box=fieldP(look,'Ojos','eyes','eyes');colorsField(box,'Color','iris',COLORS.iris,'ojos');
 if(active().full){
  box=fieldP(wear,'Conjunto','outfit','av-outfit');
  colorsField(box,'Principal','outfitPrimary',COLORS.clothes,'conjunto');
  colorsField(box,'Secundario','outfitAccent',COLORS.clothes,'conjunto');
  colorsField(box,'Detalles','outfitThird',COLORS.clothes,'conjunto');
 }else{
  box=fieldP(wear,'Parte superior','top','av-top');
  colorsField(box,'Principal','topPrimary',COLORS.clothes,'parte superior');
  colorsField(box,'Detalles','topAccent',COLORS.clothes,'parte superior');
  box=fieldP(wear,'Pantalones','bottom','av-bottom');colorsField(box,'Color','bottomPrimary',COLORS.clothes,'pantalones');
  box=fieldP(wear,'Calzado','shoes','av-shoes');colorsField(box,'Color','shoeColor',COLORS.clothes,'calzado');
 }
 box=fieldP(extra,'Sombrero','hat','hat',true);
 colorsField(box,'Principal','hatPrimary',COLORS.clothes,'sombrero',()=>!!active().hat);
 colorsField(box,'Detalles','hatAccent',COLORS.clothes,'sombrero',()=>!!active().hat);
 $('familyNote').textContent='Tu diseño se guarda automáticamente en este navegador.';
 scroll.scrollTop=savedScroll;
}
function syncButtons(){
 const pressed=(x,on)=>{x.classList.toggle('active',on);x.setAttribute('aria-pressed',String(on));};
 $$('[data-tab]').forEach(x=>pressed(x,x.dataset.tab===state.tab));
 $$('.category').forEach(x=>x.classList.toggle('active',x.id==='tab-'+state.tab));
 const s=active();
 $$('[data-dir]').forEach(x=>pressed(x,Number(x.dataset.dir)===s.dir));
 $$('[data-motion]').forEach(x=>pressed(x,x.dataset.motion===s.motion));
 $$('[data-clothing]').forEach(x=>pressed(x,(x.dataset.clothing==='full')===!!s.full));
 $('ready').textContent=state.assetsError?'Error al cargar accesorios':state.assetsReady?(state.playing?'En directo':'Pausado'):'Cargando accesorios...';
 if(state.assetsError)$('ready').title=state.assetsError.message;
 else $('ready').removeAttribute('title');
 $('pause').textContent=state.playing?'Pausar':'Reanudar';
}
function changed(rebuild=false){
 limpiarTintas();save();if(rebuild)renderFields();syncButtons();refreshVisual();refreshChoices();
}
function sizeHero(){
 const stage=$('preview-stage'),compact=matchMedia('(max-width:720px)').matches;
 const room=Math.min(stage.clientWidth-12,stage.clientHeight-(compact?8:36));
 const size=48*Math.max(1,Math.min(6,Math.floor(room/48)));
 canvas.style.width=size+'px';canvas.style.height=size+'px';
}
new ResizeObserver(sizeHero).observe($('preview-stage'));

// Existing import/export formats and rendering sizes are preserved.
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(url)},1500);}
function exportedName(){return 'entrenador';}
function exportPNG(sheet){const s=active(),size=48,cols=3,cv=document.createElement('canvas');cv.width=sheet?size*cols:size;cv.height=sheet?size*4:size;const ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;const tmp=document.createElement('canvas');tmp.width=tmp.height=size;const motion=s.motion==='idle'?'walk':s.motion;if(sheet){for(let dir=0;dir<4;dir++)for(let fi=0;fi<cols;fi++){paint(tmp,s,dir,fi,motion);ctx.drawImage(tmp,fi*size,dir*size);}}else{paint(tmp,s,s.dir,0,s.motion);}cv.toBlob(blob=>{if(blob){download(blob,`trainer-${exportedName()}-gen4-${sheet?'sheet':'sprite'}.png`);showToast('PNG exportado sin fondo');}},'image/png');}
function exportDesign(){const blob=new Blob([JSON.stringify({format:'pokesurvivor-gen4-v2',p:state.p},null,2)],{type:'application/json'});download(blob,`trainer-${exportedName()}.json`);showToast('Diseño guardado');}
function importDesign(file){file.text().then(t=>{const data=JSON.parse(t);if(!data||!['pokesurvivor-gen4-v2','pokesurvivor-overworld-lab-v1'].includes(data.format)||!data.p)throw Error('Formato no compatible');state.p={...pDefaults(),...data.p};if(!['idle','walk','run'].includes(state.p.motion))state.p.motion='idle';frame=0;changed(true);showToast('Diseño recuperado');}).catch(()=>showToast('No se pudo importar el diseño'));}

$$('[data-tab]').forEach(b=>b.onclick=()=>{state.tab=b.dataset.tab;syncButtons();$('sidebar-scroll').scrollTop=0;});
$$('[data-clothing]').forEach(b=>b.onclick=()=>{active().full=b.dataset.clothing==='full';changed(true);});
$$('[data-dir]').forEach(b=>b.onclick=()=>{active().dir=Number(b.dataset.dir);changed();});
$$('[data-motion]').forEach(b=>b.onclick=()=>{active().motion=b.dataset.motion;frame=0;changed();});
$('pause').onclick=()=>{state.playing=!state.playing;syncButtons();};
$('reset').onclick=()=>{state.p=pDefaults();frame=0;changed(true);showToast('Personaje restablecido');};
$('random').onclick=()=>{const pick=arr=>arr[Math.floor(Math.random()*arr.length)],s=active();for(const [key,cat] of [['body','body'],['head','head'],['eyes','eyes'],['hair','hair'],['top','av-top'],['bottom','av-bottom'],['shoes','av-shoes'],['outfit','av-outfit']])s[key]=pick(allOpts(cat));s.hat=pick(['',...allOpts('hat')]);s.full=Math.random()<.4;s.skin=pick(COLORS.skin);s.hairColor=pick(COLORS.hair);for(const k of ['topPrimary','topAccent','bottomPrimary','shoeColor','outfitPrimary','outfitAccent','outfitThird','hatPrimary','hatAccent'])s[k]=pick(COLORS.clothes);changed(true);showToast('Entrenador aleatorio creado');};
$('exportJson').onclick=exportDesign;$('exportPng').onclick=()=>exportPNG(false);$('exportSheet').onclick=()=>exportPNG(true);
$('importJson').onclick=()=>$('importFile').click();$('importFile').onchange=e=>{if(e.target.files?.[0])importDesign(e.target.files[0]);e.target.value='';};
const tools=$('design-tools');
function fitTools(){if(tools.open){const menu=tools.querySelector('.tools-menu');menu.style.maxHeight=Math.max(60,innerHeight-menu.getBoundingClientRect().top-10)+'px';}}
tools.addEventListener('toggle',fitTools);window.addEventListener('resize',fitTools);
document.addEventListener('click',e=>{if(tools.open&&!tools.contains(e.target))tools.open=false;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&tools.open){tools.open=false;tools.querySelector('summary').focus();e.preventDefault();}});
spriteAssetsReady.then(()=>{state.assetsReady=true;scheduleVisuals();syncButtons();},error=>{state.assetsError=error;syncButtons();console.error('No se pudieron cargar todos los sprites del entrenador.',error);});
changed(true);sizeHero();requestAnimationFrame(tick);
})();
