// Los valores del entrenador son los mismos de la versión HTML.
// Si cambias un nombre de aquí, revisa antes los JSON que ya guarda la gente.
export const pDefaults=()=>({name:'Entrenador',body:'average-body',head:'oval-head',eyes:'soft',hair:'mop',hat:'',top:'vest',bottom:'slacks',shoes:'simple',outfit:'gi',full:false,dir:0,motion:'idle',skin:'#ffd4ab',hairColor:'#9e6543',iris:'#3578b6',eyeWhite:'#e8e8f8',topPrimary:'#3e66aa',topAccent:'#f1f4f7',bottomPrimary:'#171d31',shoeColor:'#171d31',outfitPrimary:'#3e66aa',outfitAccent:'#f1f4f7',outfitThird:'#171d31',hatPrimary:'#171d31',hatAccent:'#f1f4f7'});

const qp = new URLSearchParams(location.search).get('profile');
const profileKey = qp && /^[a-zA-Z0-9_-]{1,150}$/.test(qp) ? 'psh-trainer-profile-'+qp : null;

export function recuperarGuardado(state) {
  try {
    const migrated = profileKey && profileKey.startsWith('psh-trainer-profile-user-') ? null : (localStorage.getItem('ps-gen4-trainer-lab-v2') || localStorage.getItem('ps-overworld-lab-v1'));
    const prev=JSON.parse((profileKey && localStorage.getItem(profileKey)) || migrated || 'null');
    if(prev){const data=prev.p||prev;Object.assign(state.p,data);}
  } catch(error) {
    // cagoendeu, como venga un JSON viejo reventado que al menos no tire la página.
    const cagoendeu='el guardado local no se pudo leer';
    console.warn('[PokeSurvDesign]',cagoendeu,error);
  }
}

export function guardarEstado(state) {
  try {
    localStorage.setItem(profileKey || 'ps-gen4-trainer-lab-v2', JSON.stringify({p: state.p}));
  } catch (error) {
    console.warn('[PokeSurvDesign] cagoendeu, no quedó guardado', error);
  }
  // El menú padre se entera al instante. Abierto solo, el editor sigue igual.
  if (window.parent !== window) {
    window.parent.postMessage({type: 'psd:avatar', profile: qp, avatar: state.p}, window.location.origin);
  }
}
