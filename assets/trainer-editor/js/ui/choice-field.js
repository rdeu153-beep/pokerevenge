/** One persistent picker: updating it keeps focus, scroll and colour inputs. */
export function createChoiceField({host,id,label,options,getValue,setValue,paint}){
 const card=document.createElement('section');card.className='choice-field';card.dataset.choice=id;
 const heading=document.createElement('div');heading.className='choice-heading';
 const title=document.createElement('h3');title.id='choice-title-'+id;title.textContent=label;
 const count=document.createElement('span');count.className='choice-count';count.setAttribute('aria-hidden','true');
 heading.append(title,count);
 const row=document.createElement('div');row.className='choice-stepper';row.setAttribute('role','group');row.setAttribute('aria-labelledby',title.id);
 const previous=document.createElement('button'),next=document.createElement('button');
 for(const [button,direction,glyph] of [[previous,'anterior','‹'],[next,'siguiente','›']]){
  button.type='button';button.className='choice-arrow';button.textContent=glyph;
  button.setAttribute('aria-label',label+' '+direction);button.setAttribute('aria-describedby','choice-value-'+id);
  button.disabled=options.length<2;
 }
 const current=document.createElement('div');current.className='choice-current';
 const icon=document.createElement('canvas');icon.width=icon.height=48;
 const raw=document.createElement('canvas');raw.width=raw.height=48;
 const empty=document.createElement('span');empty.className='choice-empty';empty.textContent='—';empty.setAttribute('aria-hidden','true');empty.hidden=true;
 const value=document.createElement('span');value.className='choice-name';value.id='choice-value-'+id;value.setAttribute('aria-live','polite');value.setAttribute('aria-atomic','true');
 current.append(icon,empty,value);row.append(previous,current,next);card.append(heading,row);host.append(card);
 function move(delta){
  if(!options.length)return;
  const index=options.findIndex(([v])=>v===getValue());
  const n=index<0?(delta>0?0:options.length-1):(index+delta+options.length)%options.length;
  setValue(options[n][0]);
 }
 previous.onclick=()=>move(-1);next.onclick=()=>move(1);
 row.onkeydown=e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1);}
  else if((e.key==='Home'||e.key==='End')&&options.length){e.preventDefault();setValue(options[e.key==='Home'?0:options.length-1][0]);}
 };
 return {
  element:card,
  refresh(){
   const index=options.findIndex(([v])=>v===getValue());
   previous.disabled=next.disabled=!options.length||(options.length===1&&index>=0);
   const name=index>=0?options[index][1]:String(getValue()||'Ninguno');
   if(value.textContent!==name)value.textContent=name;
   count.textContent=index>=0?`${index+1} / ${options.length}`:'—';
   icon.setAttribute('aria-label',label+': '+name);
   icon.hidden=getValue()==='';empty.hidden=!icon.hidden;
   paint(raw);
   const pixels=raw.getContext('2d').getImageData(0,0,48,48).data;
   let left=48,top=48,right=-1,bottom=-1;
   for(let y=0;y<48;y++)for(let x=0;x<48;x++)if(pixels[(y*48+x)*4+3]){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
   const ctx=icon.getContext('2d');ctx.clearRect(0,0,48,48);ctx.imageSmoothingEnabled=false;
   if(right>=left){const w=right-left+1,h=bottom-top+1,scale=Math.max(1,Math.min(4,Math.floor(44/Math.max(w,h))));ctx.drawImage(raw,left,top,w,h,Math.floor((48-w*scale)/2),Math.floor((48-h*scale)/2),w*scale,h*scale);}
  }
 };
}
