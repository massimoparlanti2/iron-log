// ══════════════════════════════════════════════
// ── EDITOR DEL PIANO ──
// ══════════════════════════════════════════════
function PlanEditor({plan,onSave,onClose,C,S}){
  const [p,setP]=useState(()=>JSON.parse(JSON.stringify(plan)));
  const setPhase=(i,patch)=>setP(x=>({...x,phases:x.phases.map((ph,j)=>j===i?{...ph,...patch}:ph)}));
  const setPhaseKcal=(i,k,v)=>setP(x=>({...x,phases:x.phases.map((ph,j)=>j===i?{...ph,kcal:{...ph.kcal,[k]:parseInt(v)||0}}:ph)}));
  const setWin=(i,patch)=>setP(x=>({...x,windows:x.windows.map((w,j)=>j===i?{...w,...patch}:w)}));
  const toggleDay=(key,d)=>setP(x=>{const cur=x.schedule[key]||[];return{...x,schedule:{...x.schedule,[key]:cur.includes(d)?cur.filter(y=>y!==d):[...cur,d].sort()}};});
  const setCp=(i,patch)=>setP(x=>({...x,weightCheckpoints:x.weightCheckpoints.map((c,j)=>j===i?{...c,...patch}:c)}));
  const days=[1,2,3,4,5,6,0];
  const lbl={...S.lbl,marginBottom:3};
  const inp={...S.inp,padding:"9px 8px",fontSize:14};
  const save=()=>{
    const bad=p.phases.find(ph=>!ph.start||!ph.end||ph.end<ph.start);
    if(bad){alert(`Controlla le date della fase "${bad.name}".`);return;}
    onSave({...p,goalDate:p.phases[p.phases.length-1].end});
  };
  const DayChips=({k,col})=>(
    <div style={{display:"flex",gap:4,marginBottom:10}}>
      {days.map(d=>{const on=(p.schedule[k]||[]).includes(d);return(
        <button key={d} onClick={()=>toggleDay(k,d)} style={{flex:1,padding:"8px 0",borderRadius:7,fontSize:12,fontWeight:800,cursor:"pointer",fontFamily:"inherit",border:`1px solid ${on?col:C.border2}`,background:on?col+"22":"transparent",color:on?col:C.text3}}>{WEEKDAY_SHORT[d]}</button>
      );})}
    </div>
  );
  return(
    <div className="fade-up">
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
        <h2 style={{...S.h2,marginBottom:0}}>MODIFICA PIANO</h2>
        <button style={S.btn("ghost")} onClick={onClose}>✕</button>
      </div>

      <div style={S.card}>
        <p style={{margin:"0 0 10px",fontSize:11,letterSpacing:0.6,color:C.text3}}>📅 SETTIMANA TIPO</p>
        <label style={lbl}>Palestra</label><DayChips k="gymDays" col="#ef4444"/>
        <label style={lbl}>Università (+kcal per i ~4 km a piedi)</label><DayChips k="uniDays" col="#3b82f6"/>
        <label style={lbl}>Sport</label><DayChips k="sportDays" col="#10b981"/>
        <label style={lbl}>Quale sport</label>
        <select style={inp} value={p.schedule.sportName} onChange={e=>setP(x=>({...x,schedule:{...x.schedule,sportName:e.target.value}}))}>
          {SPORT_TYPES.map(t=><option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {p.phases.map((ph,i)=>(
        <div key={ph.id} style={{...S.card,borderLeft:`3px solid ${ph.type==="surplus"?"#f59e0b":"#10b981"}`}}>
          <p style={{margin:"0 0 10px",fontSize:11,letterSpacing:0.6,color:ph.type==="surplus"?"#f59e0b":"#10b981"}}>FASE {i+1} · {ph.type==="surplus"?"SURPLUS":"DEFICIT"}</p>
          <label style={lbl}>Nome</label>
          <input style={{...inp,marginBottom:8}} value={ph.name} onChange={e=>setPhase(i,{name:e.target.value})}/>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
            <div><label style={lbl}>Inizio</label><input type="date" style={inp} value={ph.start} onChange={e=>setPhase(i,{start:e.target.value})}/></div>
            <div><label style={lbl}>Fine</label><input type="date" style={inp} value={ph.end} onChange={e=>setPhase(i,{end:e.target.value})}/></div>
          </div>
          <label style={lbl}>Kcal per tipo di giornata (senza uni)</label>
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6,marginBottom:8}}>
            {[["rest","Riposo"],["gym","Palestra"],["sport","Sport"],["gymSport","Entrambi"]].map(([k,l])=>(
              <div key={k}><label style={{...lbl,fontSize:11}}>{l}</label><input type="number" inputMode="numeric" style={{...inp,textAlign:"center",padding:"9px 2px"}} value={ph.kcal[k]} onChange={e=>setPhaseKcal(i,k,e.target.value)}/></div>
            ))}
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6}}>
            <div><label style={{...lbl,fontSize:11}}>+ Uni</label><input type="number" inputMode="numeric" style={{...inp,textAlign:"center",padding:"9px 2px"}} value={ph.uniBonus} onChange={e=>setPhase(i,{uniBonus:parseInt(e.target.value)||0})}/></div>
            <div><label style={{...lbl,fontSize:11}}>Proteine g</label><input type="number" inputMode="numeric" style={{...inp,textAlign:"center",padding:"9px 2px"}} value={ph.protein} onChange={e=>setPhase(i,{protein:parseInt(e.target.value)||0})}/></div>
            <div><label style={{...lbl,fontSize:11}}>Grassi min</label><input type="number" inputMode="numeric" style={{...inp,textAlign:"center",padding:"9px 2px"}} value={ph.fat[0]} onChange={e=>setPhase(i,{fat:[parseInt(e.target.value)||0,ph.fat[1]]})}/></div>
            <div><label style={{...lbl,fontSize:11}}>Grassi max</label><input type="number" inputMode="numeric" style={{...inp,textAlign:"center",padding:"9px 2px"}} value={ph.fat[1]} onChange={e=>setPhase(i,{fat:[ph.fat[0],parseInt(e.target.value)||0]})}/></div>
          </div>
        </div>
      ))}

      <div style={S.card}>
        <p style={{margin:"0 0 10px",fontSize:11,letterSpacing:0.6,color:C.text3}}>⏸ PERIODI SPECIALI</p>
        {(p.windows||[]).map((w,i)=>(
          <div key={w.id} style={{borderBottom:`1px solid ${C.border}`,paddingBottom:10,marginBottom:10}}>
            <div style={{display:"flex",gap:6,marginBottom:6}}>
              <input style={{...inp,flex:1}} value={w.name} onChange={e=>setWin(i,{name:e.target.value})}/>
              <button style={{...S.btn("ghost"),padding:"0 12px"}} onClick={()=>setP(x=>({...x,windows:x.windows.filter((_,j)=>j!==i)}))}>🗑</button>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6,marginBottom:6}}>
              <input type="date" style={inp} value={w.start} onChange={e=>setWin(i,{start:e.target.value})}/>
              <input type="date" style={inp} value={w.end} onChange={e=>setWin(i,{end:e.target.value})}/>
            </div>
            <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
              {[["noUni","Niente uni"],["noSport","Niente sport"]].map(([k,l])=>(
                <button key={k} onClick={()=>setWin(i,{[k]:!w[k]})} style={{padding:"6px 10px",borderRadius:7,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit",border:`1px solid ${w[k]?"#8b5cf6":C.border2}`,background:w[k]?"#8b5cf622":"transparent",color:w[k]?"#8b5cf6":C.text3}}>{l}</button>
              ))}
              {w.kcal&&<span style={{fontSize:12,color:C.text3,alignSelf:"center"}}>kcal di mantenimento: {w.kcal.rest}–{w.kcal.gymSport}</span>}
              {w.training&&<span style={{fontSize:12,color:C.text3,alignSelf:"center"}}>{w.training}</span>}
            </div>
          </div>
        ))}
        <button style={{...S.btn("ghost"),width:"100%",padding:10,fontSize:12}} onClick={()=>{const t=todayISO();setP(x=>({...x,windows:[...(x.windows||[]),{id:"w"+Date.now(),name:"Sessione esami",start:t,end:addDaysISO(t,14),noUni:true,noSport:false}]}));}}>+ AGGIUNGI PERIODO (esami, vacanza, infortunio…)</button>
      </div>

      <div style={S.card}>
        <p style={{margin:"0 0 10px",fontSize:11,letterSpacing:0.6,color:C.text3}}>⚖ TAPPE DEL PESO</p>
        {p.weightCheckpoints.map((c,i)=>(
          <div key={i} style={{display:"grid",gridTemplateColumns:"1.2fr 1.4fr 1fr",gap:6,marginBottom:6,alignItems:"center"}}>
            <span style={{fontSize:13,color:C.text2}}>{c.label}</span>
            <input type="date" style={inp} value={c.date} onChange={e=>setCp(i,{date:e.target.value})}/>
            <input type="number" inputMode="decimal" step="0.1" style={{...inp,textAlign:"center"}} value={c.w} onChange={e=>setCp(i,{w:parseFloat(e.target.value)||0})}/>
          </div>
        ))}
      </div>

      <button style={{...S.btn("red"),width:"100%",padding:14,fontSize:12,marginBottom:8}} onClick={save}>💾 SALVA PIANO</button>
      <button style={{...S.btn("ghost"),width:"100%",padding:10,fontSize:12,marginBottom:20}} onClick={()=>{if(window.confirm("Ripristinare il piano originale? Le modifiche e gli aggiustamenti di kcal andranno persi."))onSave(JSON.parse(JSON.stringify(DEFAULT_PLAN)));}}>Ripristina piano originale</button>
    </div>
  );
}
