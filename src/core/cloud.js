// ══════════════════════════════════════════════
// ── BACKUP AUTOMATICO NEL CLOUD (Firebase: login Google + Firestore) ──
// ══════════════════════════════════════════════
// Ogni chiave "il_*" di localStorage diventa un documento in users/{uid}/keys/{chiave}.
// Si caricano solo le chiavi cambiate (hash). Le chiavi grandi sono spezzate in più documenti.
const CLOUD_CFG_KEY="il_cloud_cfg", CLOUD_LAST_KEY="il_cloud_last", CLOUD_HASH_KEY="il_cloud_hashes";
const CLOUD_SKIP=new Set([CLOUD_CFG_KEY,CLOUD_LAST_KEY,CLOUD_HASH_KEY,"il_workout_draft","il_log_mode"]);
const FB_VER="10.12.2";
const CHUNK=700000;
const cloud={ready:false,user:null,status:"off",error:"",listeners:new Set(),timer:null,syncing:false};

function cloudEmit(){cloud.listeners.forEach(fn=>{try{fn({...cloud});}catch(_){}});}
function cloudSet(patch){Object.assign(cloud,patch);cloudEmit();}
function cloudCfg(){try{const c=JSON.parse(localStorage.getItem(CLOUD_CFG_KEY)||"null");return c&&c.apiKey&&c.projectId?c:null;}catch(_){return null;}}
function cloudLast(){try{return JSON.parse(localStorage.getItem(CLOUD_LAST_KEY)||"null");}catch(_){return null;}}

// Accetta sia il JSON sia il blocco "const firebaseConfig = {...}" copiato dalla console Firebase
function parseFirebaseConfig(text){
  const m=String(text||"").match(/\{[\s\S]*\}/);
  if(!m)return null;
  let body=m[0];
  try{return JSON.parse(body);}catch(_){}
  body=body.replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g,'$1"$2":').replace(/'/g,'"').replace(/,\s*}/g,"}");
  try{const c=JSON.parse(body);return c.apiKey&&c.projectId?c:null;}catch(_){return null;}
}

function loadScript(src){
  return new Promise((res,rej)=>{
    if(document.querySelector(`script[src="${src}"]`)){res();return;}
    const s=document.createElement("script");s.src=src;s.onload=res;s.onerror=()=>rej(new Error("script"));document.head.appendChild(s);
  });
}
async function cloudInit(){
  const cfg=cloudCfg();
  if(!cfg){cloudSet({status:"off"});return false;}
  if(cloud.ready)return true;
  try{
    cloudSet({status:"loading",error:""});
    const base=`https://www.gstatic.com/firebasejs/${FB_VER}`;
    await loadScript(`${base}/firebase-app-compat.js`);
    await loadScript(`${base}/firebase-auth-compat.js`);
    await loadScript(`${base}/firebase-firestore-compat.js`);
    if(!firebase.apps.length)firebase.initializeApp(cfg);
    cloud.ready=true;
    try{await firebase.auth().getRedirectResult();}catch(_){}
    firebase.auth().onAuthStateChanged(u=>{
      cloudSet({user:u?{uid:u.uid,email:u.email,name:u.displayName}:null,status:u?"on":"signedout"});
      if(u)cloudScheduleSync(1500);
    });
    return true;
  }catch(e){cloudSet({status:"error",error:"Non riesco a caricare Firebase: controlla la connessione e la configurazione."});return false;}
}
async function cloudSignIn(){
  if(!(await cloudInit()))return;
  const prov=new firebase.auth.GoogleAuthProvider();
  const standalone=window.matchMedia?.("(display-mode: standalone)").matches||window.navigator.standalone;
  try{
    if(standalone)await firebase.auth().signInWithRedirect(prov);
    else await firebase.auth().signInWithPopup(prov);
  }catch(e){
    try{await firebase.auth().signInWithRedirect(prov);}catch(e2){cloudSet({error:`Accesso non riuscito: ${e2.message||e.message}`});}
  }
}
async function cloudSignOut(){try{await firebase.auth().signOut();}catch(_){}}

function hashStr(s){let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(36)+"_"+s.length;}
function cloudKeys(){const out=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith("il_")&&!CLOUD_SKIP.has(k))out.push(k);}return out;}
function keysCol(){return firebase.firestore().collection("users").doc(cloud.user.uid).collection("keys");}

async function cloudSyncNow(force=false){
  if(!cloud.ready||!cloud.user||cloud.syncing)return;
  cloudSet({syncing:true,error:""});
  try{
    const hashes=JSON.parse(localStorage.getItem(CLOUD_HASH_KEY)||"{}");
    const col=keysCol();
    let n=0;
    for(const k of cloudKeys()){
      const v=localStorage.getItem(k)||"";
      const h=hashStr(v);
      if(!force&&hashes[k]===h)continue;
      const parts=Math.max(1,Math.ceil(v.length/CHUNK));
      const batch=firebase.firestore().batch();
      for(let p=0;p<parts;p++)batch.set(col.doc(`${k}__p${p}`),{v:v.slice(p*CHUNK,(p+1)*CHUNK)});
      batch.set(col.doc(k),{parts,hash:h,updatedAt:Date.now()});
      await batch.commit();
      hashes[k]=h;n++;
    }
    localStorage.setItem(CLOUD_HASH_KEY,JSON.stringify(hashes));
    const last={at:Date.now(),date:todayISO(),changed:n};
    localStorage.setItem(CLOUD_LAST_KEY,JSON.stringify(last));
    cloudSet({syncing:false,status:"on"});
  }catch(e){cloudSet({syncing:false,error:`Backup non riuscito: ${e.code==="permission-denied"?"regole Firestore da impostare (vedi istruzioni)":e.message}`});}
}
function cloudScheduleSync(ms=20000){
  if(!cloud.user)return;
  clearTimeout(cloud.timer);
  cloud.timer=setTimeout(()=>cloudSyncNow(),ms);
}
async function cloudRestore(){
  if(!cloud.ready||!cloud.user)return false;
  const snap=await keysCol().get();
  const docs={};snap.forEach(d=>{docs[d.id]=d.data();});
  const restored={};
  Object.entries(docs).forEach(([id,meta])=>{
    if(id.includes("__p")||!meta.parts)return;
    let v="";for(let p=0;p<meta.parts;p++)v+=(docs[`${id}__p${p}`]?.v||"");
    restored[id]=v;
  });
  if(!Object.keys(restored).length)return false;
  Object.entries(restored).forEach(([k,v])=>localStorage.setItem(k,v));
  const hashes={};Object.entries(restored).forEach(([k,v])=>hashes[k]=hashStr(v));
  localStorage.setItem(CLOUD_HASH_KEY,JSON.stringify(hashes));
  return true;
}

// Avvio automatico e sync dopo ogni modifica
if(typeof window!=="undefined"){
  window.addEventListener("ironlog:datachange",e=>{const k=e?.detail?.key||"";if(!CLOUD_SKIP.has(k))cloudScheduleSync();});
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&cloud.user){clearTimeout(cloud.timer);cloudSyncNow();}});
  if(cloudCfg())setTimeout(()=>cloudInit(),800);
}
