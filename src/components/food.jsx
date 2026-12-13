// ══════════════════════════════════════════════
// ── RICERCA ALIMENTI: base locale + Open Food Facts + codice a barre ──
// ══════════════════════════════════════════════
// Valori per 100 g (alimenti crudi dove non indicato)
const LOCAL_FOODS=[
  ["Pasta di semola (cruda)",353,12.5,71,1.5],["Riso bianco (crudo)",350,7,79,0.6],["Riso basmati (crudo)",355,8,78,0.9],
  ["Pane comune",270,8.5,55,1.5],["Pane integrale",245,9,45,2.5],["Gallette di riso",380,8,81,2.8],
  ["Fiocchi d'avena",372,13.5,59,7],["Cereali corn flakes",378,7,84,0.9],["Patate",77,2,17,0.1],
  ["Petto di pollo",110,23,0,1.5],["Petto di tacchino",107,24,0,1],["Manzo magro",130,21,0,5],
  ["Bresaola",151,32,0.5,2.6],["Prosciutto crudo sgrassato",160,28,0,5],["Tonno al naturale (sgocciolato)",103,25,0,0.5],
  ["Salmone",185,20,0,12],["Merluzzo",71,17,0,0.3],["Uova intere",128,12.5,0.5,8.5],["Albume",43,10.7,0.7,0],
  ["Latte parzialmente scremato",46,3.3,5,1.6],["Yogurt greco 0%",57,10,4,0.2],["Skyr",63,11,4,0.2],
  ["Fiocchi di latte",95,12,3,4],["Parmigiano",392,33,0,28],["Mozzarella light",160,19,1,9],
  ["Whey protein",380,78,7,5],["Ceci (cotti)",120,7,17,2.5],["Lenticchie (cotte)",116,9,17,0.4],
  ["Banana",89,1.1,23,0.3],["Mela",52,0.3,14,0.2],["Arancia",47,0.9,12,0.1],["Frutti di bosco",50,1,10,0.3],
  ["Olio extravergine d'oliva",899,0,0,99.9],["Burro di arachidi",588,25,20,50],["Cioccolato fondente 70%",580,8,34,42],
  ["Miele",304,0.3,82,0],["Marmellata",250,0.4,62,0.1],["Succo di frutta",45,0.3,11,0],
  ["Verdure miste",25,1.5,4,0.2],["Pizza margherita",250,11,33,8],["Piadina",315,8,50,9]
].map(([name,kcal,prot,carb,fat])=>({id:"loc_"+name,name,brand:"base Iron Log",kcal,prot,carb,fat,source:"local"}));

function offToFood(p){
  const n=p.nutriments||{};
  const kcal=n["energy-kcal_100g"]??(n["energy_100g"]?n["energy_100g"]/4.184:null);
  if(kcal==null)return null;
  return{id:"off_"+(p.code||p._id||p.product_name),name:p.product_name||p.product_name_it||"Prodotto",brand:p.brands||"",
    kcal:Math.round(kcal),prot:+(n.proteins_100g||0).toFixed(1),carb:+(n.carbohydrates_100g||0).toFixed(1),fat:+(n.fat_100g||0).toFixed(1),
    serving:p.serving_quantity?parseFloat(p.serving_quantity):null,source:"off"};
}
async function offSearch(q){
  const url=`https://it.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&fields=code,product_name,product_name_it,brands,nutriments,serving_quantity`;
  const r=await fetch(url);if(!r.ok)throw new Error("rete");
  const j=await r.json();
  return (j.products||[]).map(offToFood).filter(Boolean);
}
async function offBarcode(code){
  const r=await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=code,product_name,product_name_it,brands,nutriments,serving_quantity`);
  if(!r.ok)throw new Error("rete");
  const j=await r.json();
  return j.status===1?offToFood(j.product):null;
}
const FOOD_RECENT_KEY="il_food_recent";

function FoodSearch({C,S,onAdd,onClose}){
  const [q,setQ]=useState("");
  const [res,setRes]=useState([]);
  const [loading,setLoading]=useState(false);
  const [msg,setMsg]=useState("");
  const [sel,setSel]=useState(null);
  const [grams,setGrams]=useState("100");
  const [scan,setScan]=useState(false);
  const [code,setCode]=useState("");
  const videoRef=useRef(null);const streamRef=useRef(null);
  const recent=db(FOOD_RECENT_KEY)||[];
  const canScan=typeof window!=="undefined"&&"BarcodeDetector" in window&&navigator.mediaDevices?.getUserMedia;

  const localMatch=(t)=>{const w=t.toLowerCase().split(/\s+/).filter(Boolean);return LOCAL_FOODS.filter(f=>w.every(x=>f.name.toLowerCase().includes(x)));};
  const search=async()=>{
    const t=q.trim();if(!t)return;
    const loc=localMatch(t);setRes(loc);setMsg("");setLoading(true);
    try{const off=await offSearch(t);setRes([...loc,...off]);if(!loc.length&&!off.length)setMsg("Nessun risultato.");}
    catch(_){setMsg(loc.length?"Open Food Facts non raggiungibile: mostro solo la base locale.":"Nessuna connessione: prova un alimento base (es. pollo, riso).");}
    setLoading(false);
  };
  const byCode=async(c)=>{
    setLoading(true);setMsg("");
    try{const f=await offBarcode(c);if(f){setSel(f);setGrams(String(f.serving||100));}else setMsg(`Codice ${c} non trovato su Open Food Facts.`);}
    catch(_){setMsg("Nessuna connessione.");}
    setLoading(false);
  };
  const stopScan=()=>{try{streamRef.current?.getTracks().forEach(t=>t.stop());}catch(_){}streamRef.current=null;setScan(false);};
  const startScan=async()=>{
    setMsg("");setScan(true);
    try{
      const st=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});
      streamRef.current=st;
      const v=videoRef.current;v.srcObject=st;await v.play();
      const det=new window.BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e"]});
      const loop=async()=>{
        if(!streamRef.current)return;
        try{const codes=await det.detect(v);if(codes.length){const c=codes[0].rawValue;stopScan();setCode(c);byCode(c);return;}}catch(_){}
        requestAnimationFrame(loop);
      };
      loop();
    }catch(_){stopScan();setMsg("Fotocamera non disponibile: scrivi il codice a mano.");}
  };
  useEffect(()=>()=>stopScan(),[]);

  const g=parseFloat(grams)||0;
  const calc=sel?{kcal:Math.round(sel.kcal*g/100),prot:Math.round(sel.prot*g/100),carb:Math.round(sel.carb*g/100),fat:Math.round(sel.fat*g/100)}:null;
  const add=()=>{
    if(!calc)return;
    onAdd(calc,`${sel.name} ${g}g`);
    const r=[{...sel,lastGrams:g},...recent.filter(x=>x.id!==sel.id)].slice(0,12);
    db(FOOD_RECENT_KEY,r);
    setSel(null);
  };
  const Row=({f})=>(
    <button onClick={()=>{setSel(f);setGrams(String(f.lastGrams||f.serving||100));}} style={{display:"flex",justifyContent:"space-between",gap:8,width:"100%",textAlign:"left",padding:"10px 4px",background:"none",border:"none",borderBottom:`1px solid ${C.border}`,cursor:"pointer",fontFamily:"inherit"}}>
      <span style={{minWidth:0}}>
        <span style={{display:"block",fontSize:14,color:C.text,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{f.name}</span>
        <span style={{fontSize:11,color:C.text3}}>{f.brand||""}</span>
      </span>
      <span style={{fontSize:12,color:C.text2,whiteSpace:"nowrap",textAlign:"right"}}>{f.kcal} kcal<br/><span style={{color:C.text3}}>P{f.prot} C{f.carb} G{f.fat}</span></span>
    </button>
  );
  return(
    <div style={{background:C.bg3,borderRadius:14,padding:12,marginBottom:10,border:`1px solid ${C.border2}`}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
        <p style={{margin:0,fontSize:13,fontWeight:800,color:C.text}}>🔍 Cerca alimento</p>
        <button onClick={()=>{stopScan();onClose();}} style={{background:"none",border:"none",color:C.text3,fontSize:18,cursor:"pointer"}}>✕</button>
      </div>
      {sel?(
        <div>
          <p style={{margin:"0 0 2px",fontSize:15,fontWeight:800,color:C.text}}>{sel.name}</p>
          <p style={{margin:"0 0 10px",fontSize:12,color:C.text3}}>{sel.brand} · per 100 g: {sel.kcal} kcal · P {sel.prot} · C {sel.carb} · G {sel.fat}</p>
          <div style={{display:"flex",gap:6,alignItems:"center",marginBottom:10}}>
            {[50,100,150,200].map(v=><button key={v} onClick={()=>setGrams(String(v))} style={{padding:"8px 10px",borderRadius:9,fontSize:13,cursor:"pointer",fontFamily:"inherit",border:`1px solid ${g===v?"#ef4444":C.border2}`,background:g===v?"#ef444420":"transparent",color:g===v?"#ef4444":C.text2}}>{v}g</button>)}
            <input type="number" inputMode="decimal" value={grams} onChange={e=>setGrams(e.target.value)} style={{...S.inp,width:80,padding:"8px",textAlign:"center",fontWeight:800}}/>
          </div>
          {calc&&<p style={{margin:"0 0 10px",fontSize:14,color:C.text}}><b>{calc.kcal} kcal</b> · P {calc.prot}g · C {calc.carb}g · G {calc.fat}g</p>}
          <div style={{display:"grid",gridTemplateColumns:"1fr 2fr",gap:8}}>
            <button style={{...S.btn("ghost"),padding:11}} onClick={()=>setSel(null)}>‹ Indietro</button>
            <button style={{...S.btn("red"),padding:11}} onClick={add}>+ AGGIUNGI AL PASTO</button>
          </div>
        </div>
      ):(
        <div>
          <div style={{display:"flex",gap:6,marginBottom:8}}>
            <input value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>e.key==="Enter"&&search()} placeholder="pollo, riso, yogurt greco…" style={{...S.inp,flex:1,padding:"10px 12px",fontSize:15}}/>
            <button style={{...S.btn("red"),padding:"0 14px"}} onClick={search}>{loading?"…":"Cerca"}</button>
          </div>
          <div style={{display:"flex",gap:6,marginBottom:8}}>
            {canScan&&<button style={{...S.btn("ghost"),padding:"9px 12px",fontSize:12}} onClick={scan?stopScan:startScan}>{scan?"■ Stop":"📷 Codice a barre"}</button>}
            <input value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))} inputMode="numeric" placeholder="o scrivi il codice a barre" style={{...S.inp,flex:1,padding:"9px 10px",fontSize:13}}/>
            {code&&<button style={{...S.btn("ghost"),padding:"0 12px",fontSize:12}} onClick={()=>byCode(code)}>Vai</button>}
          </div>
          {scan&&<video ref={videoRef} playsInline muted style={{width:"100%",borderRadius:10,marginBottom:8,background:"#000"}}/>}
          {msg&&<p style={{margin:"0 0 6px",fontSize:12,color:"#f59e0b"}}>{msg}</p>}
          {!res.length&&!q&&recent.length>0&&(<>
            <p style={{margin:"4px 0 2px",fontSize:11,letterSpacing:0.6,color:C.text3}}>RECENTI</p>
            {recent.map(f=><Row key={f.id} f={f}/>)}
          </>)}
          <div style={{maxHeight:320,overflowY:"auto"}}>{res.map(f=><Row key={f.id} f={f}/>)}</div>
          <p style={{margin:"8px 0 0",fontSize:11,color:C.text3}}>Dati: base Iron Log e Open Food Facts (valori per 100 g, controlla l'etichetta).</p>
        </div>
      )}
    </div>
  );
}
