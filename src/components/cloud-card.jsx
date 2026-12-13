// ══════════════════════════════════════════════
// ── SCHEDA BACKUP CLOUD ──
// ══════════════════════════════════════════════
function useCloud(){
  const [st,setSt]=useState(()=>({...cloud}));
  useEffect(()=>{const fn=s=>setSt(s);cloud.listeners.add(fn);return()=>cloud.listeners.delete(fn);},[]);
  return st;
}
const FIRESTORE_RULES=`rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}`;

function CloudBackupCard({C,S,notify}){
  const st=useCloud();
  const [cfgText,setCfgText]=useState("");
  const [showHelp,setShowHelp]=useState(false);
  const cfg=cloudCfg();
  const last=cloudLast();
  const host=typeof location!=="undefined"?location.hostname:"";
  const saveCfg=()=>{
    const c=parseFirebaseConfig(cfgText);
    if(!c){notify("Configurazione non valida: incolla il blocco firebaseConfig","#ef4444");return;}
    localStorage.setItem(CLOUD_CFG_KEY,JSON.stringify(c));
    setCfgText("");cloudInit();notify("Configurazione salvata ✓");
  };
  const step=(n,t)=><li style={{marginBottom:6}}><b style={{color:C.text}}>{n}.</b> {t}</li>;
  return(
    <div style={{...S.card,borderLeft:`3px solid ${st.user?"#10b981":"#3b82f6"}`}}>
      <p style={{margin:"0 0 6px",fontSize:12,letterSpacing:0.6,color:C.text3}}>☁️ BACKUP AUTOMATICO NEL CLOUD</p>
      {st.user?(
        <div>
          <p style={{margin:"0 0 4px",fontSize:14,color:C.text}}>✓ Attivo · {st.user.email}</p>
          <p style={{margin:"0 0 10px",fontSize:12,color:C.text3}}>{st.syncing?"Backup in corso…":last?`Ultimo backup: ${new Date(last.at).toLocaleString("it-IT",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}`:"Nessun backup ancora"}. Ogni modifica viene salvata da sola entro 20 secondi.</p>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            <button style={{...S.btn("red"),padding:10,fontSize:12}} onClick={()=>cloudSyncNow(true)}>⬆ Backup adesso</button>
            <button style={{...S.btn("ghost"),padding:10,fontSize:12,color:C.text}} onClick={async()=>{
              if(!window.confirm("Ripristinare i dati dal cloud? Sostituiscono quelli su questo telefono."))return;
              const ok=await cloudRestore();
              if(ok){notify("Dati ripristinati ✓");setTimeout(()=>location.reload(),600);}else notify("Nessun backup trovato nel cloud","#ef4444");
            }}>⬇ Ripristina</button>
          </div>
          <button style={{...S.btn("ghost"),width:"100%",padding:8,fontSize:11,marginTop:8}} onClick={cloudSignOut}>Esci dall'account</button>
        </div>
      ):cfg?(
        <div>
          <p style={{margin:"0 0 10px",fontSize:13,color:C.text2}}>{st.status==="loading"?"Collegamento a Firebase…":"Configurazione pronta: accedi con Google per attivare il backup."}</p>
          <button style={{...S.btn("red"),width:"100%",padding:12}} onClick={cloudSignIn}>Accedi con Google</button>
          <button style={{...S.btn("ghost"),width:"100%",padding:8,fontSize:11,marginTop:8}} onClick={()=>{if(window.confirm("Rimuovere la configurazione Firebase?")){localStorage.removeItem(CLOUD_CFG_KEY);location.reload();}}}>Rimuovi configurazione</button>
        </div>
      ):(
        <div>
          <p style={{margin:"0 0 8px",fontSize:13,color:C.text2,lineHeight:1.5}}>I dati salvati in Iron Log restano solo su questo telefono. Con Firebase (gratis) si salvano da soli nel tuo account Google e li ritrovi anche su un altro telefono. Serve una configurazione di 5 minuti, da fare una volta sola.</p>
          <button style={{...S.btn("ghost"),width:"100%",padding:10,fontSize:12,marginBottom:8,color:C.text}} onClick={()=>setShowHelp(h=>!h)}>{showHelp?"▲ Nascondi istruzioni":"▼ Come si attiva"}</button>
          {showHelp&&(
            <ol style={{margin:"0 0 10px",paddingLeft:18,fontSize:12,color:C.text2,lineHeight:1.5}}>
              {step(1,<>Apri <a href="https://console.firebase.google.com" target="_blank" rel="noreferrer" style={{color:"#3b82f6"}}>console.firebase.google.com</a> e crea un progetto (es. "iron-log"), senza Analytics.</>)}
              {step(2,<>In <b>Authentication → Metodo di accesso</b> attiva <b>Google</b>. In <b>Impostazioni → Domini autorizzati</b> aggiungi <b>{host||"il dominio dell'app"}</b>.</>)}
              {step(3,<>In <b>Firestore Database</b> crea il database (località europea). Nella scheda <b>Regole</b> incolla queste e pubblica:</>)}
              <pre style={{background:C.bg,padding:8,borderRadius:8,fontSize:10,overflowX:"auto",color:C.text2,margin:"0 0 8px"}}>{FIRESTORE_RULES}</pre>
              {step(4,<>In <b>Impostazioni progetto → Le tue app</b> aggiungi un'app Web (&lt;/&gt;) e copia il blocco <b>firebaseConfig</b>.</>)}
              {step(5,<>Incollalo qui sotto, salva e accedi con Google.</>)}
            </ol>
          )}
          <textarea value={cfgText} onChange={e=>setCfgText(e.target.value)} placeholder={'const firebaseConfig = {\n  apiKey: "…",\n  authDomain: "…",\n  projectId: "…",\n  appId: "…"\n};'} style={{...S.inp,minHeight:110,fontFamily:"ui-monospace,Menlo,monospace",fontSize:12,marginBottom:8}}/>
          <button style={{...S.btn("red"),width:"100%",padding:11}} onClick={saveCfg}>💾 SALVA CONFIGURAZIONE</button>
        </div>
      )}
      {st.error&&<p style={{margin:"8px 0 0",fontSize:12,color:"#ef4444"}}>{st.error}</p>}
    </div>
  );
}
