// ══════════════════════════════════════════════
// ── FOTO PROGRESSI (salvate sul telefono, in IndexedDB) ──
// ══════════════════════════════════════════════
const PHOTO_POSES=["Fronte","Lato","Schiena","Doppio bicipite"];

function photoDB(){
  return new Promise((res,rej)=>{
    const rq=indexedDB.open("ironlog-photos",1);
    rq.onupgradeneeded=()=>{const d=rq.result;if(!d.objectStoreNames.contains("photos"))d.createObjectStore("photos",{keyPath:"id"});};
    rq.onsuccess=()=>res(rq.result);rq.onerror=()=>rej(rq.error);
  });
}
async function photoTx(mode,fn){
  const d=await photoDB();
  return new Promise((res,rej)=>{
    const tx=d.transaction("photos",mode);const st=tx.objectStore("photos");
    const out=fn(st);
    tx.oncomplete=()=>res(out&&out.result!==undefined?out.result:out);
    tx.onerror=()=>rej(tx.error);
  });
}
const photoAll=()=>photoTx("readonly",st=>st.getAll());
const photoPut=(p)=>photoTx("readwrite",st=>st.put(p));
const photoDel=(id)=>photoTx("readwrite",st=>st.delete(id));

async function compressImage(file,maxSide=1280,q=0.82){
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url;});
    const k=Math.min(1,maxSide/Math.max(img.naturalWidth,img.naturalHeight));
    const c=document.createElement("canvas");c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);
    c.getContext("2d").drawImage(img,0,0,c.width,c.height);
    return await new Promise(res=>c.toBlob(b=>res(b),"image/jpeg",q));
  }finally{URL.revokeObjectURL(url);}
}

function ProgressPhotos({C,S,bwEntries}){
  const [photos,setPhotos]=useState([]);
  const [urls,setUrls]=useState({});
  const [pose,setPose]=useState(PHOTO_POSES[0]);
  const [date,setDate]=useState(todayISO());
  const [busy,setBusy]=useState(false);
  const [cmpPose,setCmpPose]=useState(PHOTO_POSES[0]);
  const [cmpA,setCmpA]=useState("");
  const [cmpB,setCmpB]=useState("");
  const [big,setBig]=useState(null);
  const [err,setErr]=useState("");
  const fileRef=useRef(null);

  const load=async()=>{
    try{
      const all=(await photoAll()).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
      Object.values(urls).forEach(u=>URL.revokeObjectURL(u));
      const u={};all.forEach(p=>{u[p.id]=URL.createObjectURL(p.blob);});
      setPhotos(all);setUrls(u);
    }catch(e){setErr("Il browser non permette di salvare le foto qui.");}
  };
  useEffect(()=>{load();return()=>Object.values(urls).forEach(u=>URL.revokeObjectURL(u));},[]);

  const onFile=async(ev)=>{
    const f=ev.target.files?.[0];ev.target.value="";
    if(!f)return;
    setBusy(true);
    try{
      const blob=await compressImage(f);
      await photoPut({id:`${date}_${Date.now()}`,date,pose,blob,createdAt:Date.now()});
      await load();
    }catch(e){setErr("Non sono riuscito a salvare la foto.");}
    setBusy(false);
  };
  const remove=async(id)=>{if(!window.confirm("Eliminare questa foto?"))return;await photoDel(id);await load();};

  const datesFor=(p)=>[...new Set(photos.filter(x=>x.pose===p).map(x=>x.date))].sort();
  const dts=datesFor(cmpPose);
  const A=cmpA||dts[0]||"", B=cmpB||dts[dts.length-1]||"";
  const pick=(d)=>photos.find(x=>x.pose===cmpPose&&x.date===d);
  const wAt=(d)=>{const e=getBodyWeightForDate(bwEntries,d);return e?`${e.w} kg${e.waist?` · vita ${e.waist}`:""}`:"";};
  const byDate={};photos.forEach(p=>{(byDate[p.date]=byDate[p.date]||[]).push(p);});

  if(big)return(
    <div onClick={()=>setBig(null)} style={{minHeight:"70vh",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:8}}>
      <img src={urls[big.id]} alt={`${big.pose} ${big.date}`} style={{maxWidth:"100%",maxHeight:"75vh",borderRadius:12}}/>
      <p style={{margin:0,color:C.text2,fontSize:13}}>{big.pose} · {fmtDateIT(big.date)} · tocca per chiudere</p>
    </div>
  );

  return(
    <div className="fade-up">
      {err&&<div style={{...S.card,borderLeft:"3px solid #ef4444"}}><p style={{margin:0,fontSize:13,color:C.text}}>{err}</p></div>}
      <div style={S.card}>
        <p style={{margin:"0 0 6px",fontSize:12,letterSpacing:0.6,color:C.text3}}>📸 NUOVA FOTO</p>
        <p style={{margin:"0 0 10px",fontSize:12,color:C.text3,lineHeight:1.5}}>Mattino, a digiuno, stessa luce e stessa posizione: telefono all'altezza dell'ombelico a circa 2,5 m, con il timer. Le foto restano solo su questo telefono.</p>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
          {PHOTO_POSES.map(p=><button key={p} onClick={()=>setPose(p)} style={{padding:"8px 12px",borderRadius:10,fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit",border:`1px solid ${pose===p?"#ef4444":C.border2}`,background:pose===p?"#ef444420":"transparent",color:pose===p?"#ef4444":C.text2}}>{p}</button>)}
        </div>
        <div style={{display:"flex",gap:8}}>
          <input type="date" value={date} max={todayISO()} onChange={e=>setDate(e.target.value)} style={{...S.inp,flex:1}}/>
          <button style={{...S.btn("red"),flex:1}} disabled={busy} onClick={()=>fileRef.current?.click()}>{busy?"Salvo…":"+ AGGIUNGI FOTO"}</button>
          <input ref={fileRef} type="file" accept="image/*" onChange={onFile} style={{display:"none"}}/>
        </div>
      </div>

      {photos.length>0&&(
        <div style={S.card}>
          <p style={{margin:"0 0 10px",fontSize:12,letterSpacing:0.6,color:C.text3}}>↔ CONFRONTO</p>
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
            {PHOTO_POSES.map(p=><button key={p} onClick={()=>{setCmpPose(p);setCmpA("");setCmpB("");}} style={{padding:"6px 10px",borderRadius:9,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit",border:`1px solid ${cmpPose===p?"#3b82f6":C.border2}`,background:cmpPose===p?"#3b82f620":"transparent",color:cmpPose===p?"#3b82f6":C.text3}}>{p} ({datesFor(p).length})</button>)}
          </div>
          {dts.length<2?<p style={{margin:0,fontSize:13,color:C.text3}}>Servono almeno due foto "{cmpPose}" in date diverse.</p>:(
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
              {[[A,setCmpA],[B,setCmpB]].map(([d,set],k)=>{const ph=pick(d);return(
                <div key={k}>
                  <select value={d} onChange={e=>set(e.target.value)} style={{...S.inp,padding:"8px",fontSize:13,marginBottom:6}}>
                    {dts.map(x=><option key={x} value={x}>{fmtDateIT(x)}</option>)}
                  </select>
                  {ph&&<img src={urls[ph.id]} alt={`${cmpPose} ${d}`} onClick={()=>setBig(ph)} style={{width:"100%",aspectRatio:"3/4",objectFit:"cover",borderRadius:10,display:"block"}}/>}
                  <p style={{margin:"4px 0 0",fontSize:12,color:C.text2,textAlign:"center"}}>{wAt(d)}</p>
                </div>
              );})}
            </div>
          )}
        </div>
      )}

      {Object.keys(byDate).sort().reverse().map(d=>(
        <div key={d} style={S.card}>
          <p style={{margin:"0 0 8px",fontSize:13,fontWeight:700,color:C.text}}>{fmtDateIT(d)} <span style={{fontWeight:400,color:C.text3,fontSize:12}}>{wAt(d)}</span></p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6}}>
            {byDate[d].map(p=>(
              <div key={p.id} style={{position:"relative"}}>
                <img src={urls[p.id]} alt={`${p.pose} ${p.date}`} onClick={()=>setBig(p)} style={{width:"100%",aspectRatio:"3/4",objectFit:"cover",borderRadius:8,display:"block",cursor:"pointer"}}/>
                <p style={{margin:"2px 0 0",fontSize:10,color:C.text3,textAlign:"center"}}>{p.pose}</p>
                <button onClick={()=>remove(p.id)} aria-label="Elimina foto" style={{position:"absolute",top:3,right:3,width:22,height:22,borderRadius:11,border:"none",background:"#000a",color:"#fff",fontSize:11,cursor:"pointer"}}>✕</button>
              </div>
            ))}
          </div>
        </div>
      ))}
      {!photos.length&&!err&&<p style={{fontSize:13,color:C.text3,textAlign:"center",padding:"10px 0"}}>Nessuna foto ancora. Fai le 4 pose oggi: a fine gennaio e il 16 maggio le confronti qui.</p>}
    </div>
  );
}
