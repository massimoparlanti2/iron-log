// ══════════════════════════════════════════════
// ── OGGI: la schermata che guida la giornata ──
// ══════════════════════════════════════════════
async function copyOrShare(text,title){
  try{
    if(navigator.share){await navigator.share({title,text});return"Condiviso ✓";}
  }catch(err){if(err?.name==="AbortError")return"";}
  try{
    if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return"Copiato ✓";}
  }catch(_){}
  const el=document.createElement("textarea");
  el.value=text;el.setAttribute("readonly","");el.style.position="fixed";el.style.left="-9999px";
  document.body.appendChild(el);el.select();
  const ok=document.execCommand("copy");document.body.removeChild(el);
  return ok?"Copiato ✓":"Non riuscito";
}

function Bar({value,max,color,C,h=8}){
  const pct=max>0?Math.min(1,value/max):0;
  return(
    <div style={{height:h,borderRadius:h,background:C.bg4,overflow:"hidden"}}>
      <div style={{height:"100%",width:`${pct*100}%`,background:color,borderRadius:h,transition:"width 0.4s"}}/>
    </div>
  );
}

function Chip({on,icon,label,sub,onClick,C,col="#ef4444"}){
  return(
    <button onClick={onClick} style={{flex:1,minWidth:0,padding:"9px 6px",borderRadius:10,cursor:"pointer",fontFamily:"inherit",
      border:`1.5px solid ${on?col:C.border2}`,background:on?col+"1f":C.bg3,color:on?col:C.text3,textAlign:"center"}}>
      <div style={{fontSize:16,lineHeight:1,marginBottom:3,opacity:on?1:0.5}}>{icon}</div>
      <div style={{fontSize:12,fontWeight:800,letterSpacing:0.3}}>{label}</div>
      {sub&&<div style={{fontSize:11,color:on?col:C.text3,marginTop:2,opacity:0.85}}>{sub}</div>}
    </button>
  );
}

function TodayScreen({C,S,plan,program,sessions,nutrEntries,setNutrEntries,tdeeEntries,bwEntries,setBwEntries,actEntries,setActEntries,onStartWorkout,notify,weekNode,draft,onResume,onDiscard,onExport,onPlanChange}){
  const today=todayISO();
  const [date,setDate]=useState(today);
  const [,force]=useState(0);
  const refresh=()=>force(x=>x+1);
  const isToday=date===today;
  const n=nutrEntries[date]||null;
  const [kcal,setKcal]=useState("");
  const [prot,setProt]=useState("");
  const [carb,setCarb]=useState("");
  const [fat,setFat]=useState("");
  const nutrModeRef=useRef("pasto");
  const bwToday=bwEntries.find(e=>e.date===date);
  const [w,setW]=useState(bwToday?.w||"");
  const [waist,setWaist]=useState(bwToday?.waist||"");
  const [reportMsg,setReportMsg]=useState("");
  const [showWeek,setShowWeek]=useState(false);
  const [nMode,setNMode]=useState("pasto");
  const [editPlan,setEditPlan]=useState(false);
  const [foodOpen,setFoodOpen]=useState(false);
  const [meals,setMeals]=useState(()=>loadMeals());

  useEffect(()=>{
    const x=nutrModeRef.current==="totale"?nutrEntries[date]:null;
    setKcal(x?.kcal||"");setProt(x?.prot||"");setCarb(x?.carb||"");setFat(x?.fat||"");
    setW(bwEntries.find(e=>e.date===date)?.w||"");
    setWaist(bwEntries.find(e=>e.date===date)?.waist||"");
  },[date]);

  const shift=(d)=>{const nd=addDaysISO(date,d);if(nd<=today)setDate(nd);};
  const tg=getDayTarget(plan,date,sessions,actEntries);
  const pp=phaseProgress(plan,date);
  const dt=getDayType(plan,date,sessions,actEntries);
  const sportName=plan.schedule?.sportName||"Tennis";

  const toggle=(key)=>{
    const cur=dt[key];
    const planned=key==="gym"?(dt.logGym||dt.plannedGym):key==="sport"?(dt.logSport||dt.plannedSport):dt.plannedUni;
    const next=!cur;
    setDayOverride(date,key,next===planned?null:next);
    refresh();
  };

  // Nutrizione
  const p=parseInt(prot)||0,c=parseInt(carb)||0,f=parseInt(fat)||0;
  const macroKcal=p*4+c*4+f*9;
  const saveNutr=()=>{
    const finalKcal=parseInt(kcal)||macroKcal;
    if(!finalKcal){notify("Inserisci almeno le kcal","#ef4444");return;}
    setNutrEntries({...nutrEntries,[date]:{kcal:finalKcal,prot:p,carb:c,fat:f}});
    setKcal(finalKcal);
    notify("Nutrizione salvata ✓");
  };
  const eaten=n?.kcal||0, eatenP=n?.prot||0;
  const addToDay=(m,label)=>{
    const base=nutrEntries[date]||{kcal:0,prot:0,carb:0,fat:0};
    const next={kcal:(base.kcal||0)+(m.kcal||0),prot:(base.prot||0)+(m.prot||0),carb:(base.carb||0)+(m.carb||0),fat:(base.fat||0)+(m.fat||0)};
    setNutrEntries({...nutrEntries,[date]:next});
    notify(`+${m.kcal} kcal${label?` · ${label}`:""} ✓`);
  };
  const addMealFromInputs=()=>{
    const k=parseInt(kcal)||macroKcal;
    if(!k){notify("Inserisci le kcal del pasto","#ef4444");return;}
    addToDay({kcal:k,prot:p,carb:c,fat:f});
    setKcal("");setProt("");setCarb("");setFat("");
  };
  const saveAsMeal=()=>{
    const k=parseInt(kcal)||macroKcal;
    if(!k){notify("Inserisci prima kcal e macro","#ef4444");return;}
    const name=window.prompt("Nome del pasto da salvare","Pasto");
    if(!name)return;
    const next=[...meals,{id:String(Date.now()),name:name.trim(),kcal:k,prot:p,carb:c,fat:f}];
    setMeals(next);saveMeals(next);notify(`"${name}" salvato ✓`);
  };
  const removeMeal=(id)=>{const m=meals.find(x=>x.id===id);if(!m||!window.confirm(`Eliminare "${m.name}" dai pasti salvati?`))return;const next=meals.filter(x=>x.id!==id);setMeals(next);saveMeals(next);};
  const switchMode=(m)=>{
    setNMode(m);nutrModeRef.current=m;
    if(m==="totale"){const x=nutrEntries[date];setKcal(x?.kcal||"");setProt(x?.prot||"");setCarb(x?.carb||"");setFat(x?.fat||"");}
    else{setKcal("");setProt("");setCarb("");setFat("");}
  };

  // Peso
  const saveWeight=()=>{
    const prev=bwEntries.find(e=>e.date===date)||{};
    const v=parseFloat(String(w).replace(",","."))||prev.w||null;
    const vw=parseFloat(String(waist).replace(",","."))||null;
    if(!v){notify("Inserisci anche il peso: la vita si salva insieme","#ef4444");return;}
    const h=parseInt(db("il_height"))||0;
    const e={...prev,date,w:v,bmi:h?bmi(v,h):prev.bmi||null};
    if(vw)e.waist=vw;else delete e.waist;
    setBwEntries([...bwEntries.filter(x=>x.date!==date),e].sort((a,b)=>a.date.localeCompare(b.date)));
    notify("Peso salvato ✓");
  };
  const avg7=weightAvg(bwEntries,date,7);
  const avgPrev=weightAvg(bwEntries,addDaysISO(date,-7),7);
  const tw=targetWeightFor(plan,date);
  const waistInfo=waistStatus(plan,bwEntries,date);

  // Sport rapido
  const lastSport=Object.entries(actEntries).sort((a,b)=>b[0].localeCompare(a[0])).flatMap(([,a])=>a).find(a=>a.type===sportName);
  const sportLogged=(actEntries[date]||[]).some(a=>SPORT_TYPES.includes(a.type));
  const addSport=()=>{
    const min=lastSport?.min||60;
    const kc=lastSport?.kcal&&lastSport?.min?Math.round(lastSport.kcal/lastSport.min*min):0;
    const day=actEntries[date]||[];
    setActEntries({...actEntries,[date]:[...day,{type:sportName,kcal:kc,min,id:Date.now()}]});
    notify(`${sportName} registrato ✓`);
  };

  // Allenamento
  const doneToday=sessions.filter(s=>s.date===date);
  const next=getNextProgramDay(program,sessions);
  const adv=getAdjustmentAdvice(plan,date,bwEntries);
  const nextCheck=(plan.checks||[]).find(d=>d>=date);
  const windows=getWindows(plan,date);

  const report=async(kind)=>{
    const text=kind==="week"
      ?formatWeeklyReport(plan,date,sessions,nutrEntries,actEntries,bwEntries)
      :formatDailyShareText(buildDailyShareStats(date,sessions,nutrEntries,tdeeEntries||{},actEntries,bwEntries));
    const r=await copyOrShare(text,"Iron Log");
    setReportMsg(r);setTimeout(()=>setReportMsg(""),2200);
  };

  const phaseCol=pp?.phase.type==="surplus"?"#f59e0b":"#10b981";
  const kcalCol=!tg?C.text:eaten>tg.kcal+150?"#ef4444":eaten>=tg.kcal-150?"#10b981":"#f97316";

  if(editPlan)return <PlanEditor plan={plan} C={C} S={S} onClose={()=>setEditPlan(false)} onSave={(np)=>{onPlanChange(np);setEditPlan(false);notify("Piano aggiornato ✓");}}/>;

  return(
    <div className="fade-up">
      {draft&&(
        <div style={{...S.card,borderLeft:"3px solid #f59e0b",background:"#f59e0b12"}}>
          <p style={{margin:"0 0 2px",fontSize:11,letterSpacing:0.6,color:"#f59e0b"}}>⏸ ALLENAMENTO IN CORSO</p>
          <p style={{margin:"0 0 8px",fontSize:14,fontWeight:800,color:C.text}}>{draft.dayName} <span style={{fontSize:12,fontWeight:400,color:C.text3}}>{Object.values(draft.logData||{}).filter(x=>x?._done).length} esercizi fatti · {fmtDateIT(draft.date)}</span></p>
          <div style={{display:"grid",gridTemplateColumns:"3fr 1fr",gap:8}}>
            <button style={{...S.btn("red"),padding:11,background:"#f59e0b"}} onClick={()=>onResume(draft)}>▶ RIPRENDI</button>
            <button style={{...S.btn("ghost"),padding:11,fontSize:12}} onClick={()=>{if(window.confirm("Eliminare l'allenamento in corso?"))onDiscard();}}>ELIMINA</button>
          </div>
        </div>
      )}
      {(()=>{
        const last=db(LAST_BACKUP_KEY);
        const days=last?daysBetween(last,today):null;
        const cl=cloudLast();
        if(cl&&Date.now()-cl.at<3*86400000)return null;
        if(days!==null&&days<7)return null;
        return(
          <div style={{...S.card,display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,padding:"10px 14px",borderLeft:"3px solid #3b82f6"}}>
            <p style={{margin:0,fontSize:12,color:C.text2,lineHeight:1.4}}>💾 {last?`Ultimo backup ${days} giorni fa.`:"Nessun backup registrato."} I dati stanno solo su questo telefono.</p>
            <button style={{...S.btn("ghost"),padding:"8px 12px",fontSize:12,color:"#3b82f6",outline:"1px solid #3b82f655",whiteSpace:"nowrap"}} onClick={()=>{onExport();refresh();}}>ESPORTA</button>
          </div>
        );
      })()}
      {/* ── Fase ── */}
      {pp?(
        <div style={{...S.card,borderLeft:`3px solid ${phaseCol}`}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:6}}>
            <div>
              <p style={{margin:0,fontSize:11,letterSpacing:0.6,color:phaseCol}}>FASE ATTUALE</p>
              <p style={{margin:"2px 0 0",fontSize:17,fontWeight:900,color:C.text}}>{pp.phase.name}</p>
            </div>
            <div style={{textAlign:"right"}}>
              <p style={{margin:0,fontSize:13,fontWeight:900,color:C.text}}>sett. {pp.week}/{pp.weeks}</p>
              <p style={{margin:0,fontSize:12,color:C.text3}}>fino al {fmtDateIT(pp.phase.end)} · −{pp.daysLeft}g</p>
            </div>
          </div>
          <Bar value={pp.done} max={pp.total} color={phaseCol} C={C} h={6}/>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8,marginTop:7}}>
            <p style={{margin:0,fontSize:12,color:C.text2,lineHeight:1.4}}>{pp.phase.note}</p>
            <button onClick={()=>setEditPlan(true)} style={{background:"none",border:`1px solid ${C.border2}`,borderRadius:7,color:C.text3,fontSize:12,padding:"4px 8px",cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap"}}>⚙ Modifica piano</button>
          </div>
          {windows.length>0&&(
            <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:7}}>
              {windows.map(wn=><span key={wn.id} style={{fontSize:12,fontWeight:700,color:"#8b5cf6",background:"#8b5cf61a",border:"1px solid #8b5cf640",borderRadius:6,padding:"3px 8px"}}>{wn.name}{wn.training?` · ${wn.training}`:""}{wn.note?` · ${wn.note}`:""}</span>)}
            </div>
          )}
        </div>
      ):(
        <div style={{...S.card,borderLeft:`3px solid ${C.border2}`}}>
          <button onClick={()=>setEditPlan(true)} style={{float:"right",background:"none",border:`1px solid ${C.border2}`,borderRadius:7,color:C.text3,fontSize:12,padding:"4px 8px",cursor:"pointer",fontFamily:"inherit"}}>⚙ Modifica piano</button>
          <p style={{margin:0,fontSize:13,color:C.text2}}>{date<plan.phases[0].start?`Il piano parte il ${fmtDateIT(plan.phases[0].start)}.`:`Piano concluso il ${fmtDateIT(plan.goalDate)}. Confronta i risultati con la partenza.`}</p>
        </div>
      )}

      {/* ── Giorno ── */}
      <div style={S.card}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
          <button onClick={()=>shift(-1)} style={{background:"none",border:"none",color:C.text2,fontSize:22,cursor:"pointer",padding:"0 8px"}}>‹</button>
          <div style={{textAlign:"center"}}>
            <p style={{margin:0,fontSize:14,fontWeight:900,color:isToday?"#ef4444":C.text}}>{isToday?"OGGI":WEEKDAY_SHORT[dateFromISO(date).getDay()].toUpperCase()}</p>
            <p style={{margin:0,fontSize:12,color:C.text3}}>{fmtDateIT(date)}</p>
          </div>
          <button onClick={()=>shift(1)} style={{background:"none",border:"none",color:isToday?C.text4:C.text2,fontSize:22,cursor:"pointer",padding:"0 8px"}}>›</button>
        </div>
        <div style={{display:"flex",gap:6,marginBottom:12}}>
          <Chip on={dt.gym} icon="🏋" label="Palestra" sub={dt.logGym?"fatta":dt.plannedGym?"prevista":""} onClick={()=>toggle("gym")} C={C} col="#ef4444"/>
          <Chip on={dt.sport} icon="🎾" label={sportName} sub={dt.logSport?"registrato":dt.plannedSport?"previsto":""} onClick={()=>toggle("sport")} C={C} col="#10b981"/>
          <Chip on={dt.uni} icon="🎓" label="Uni" sub={dt.uni?"+150 kcal":""} onClick={()=>toggle("uni")} C={C} col="#3b82f6"/>
        </div>
        {tg?(<>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end",marginBottom:6}}>
            <div>
              <p style={{margin:0,fontSize:11,letterSpacing:0.6,color:C.text3}}>TARGET · {tg.label.toUpperCase()}</p>
              <p style={{margin:0,fontSize:30,fontWeight:900,color:C.text,lineHeight:1.05}}>{tg.kcal}<span style={{fontSize:12,color:C.text3,fontWeight:400}}> kcal</span></p>
            </div>
            <div style={{textAlign:"right"}}>
              <p style={{margin:0,fontSize:11,letterSpacing:0.6,color:C.text3}}>MANGIATE</p>
              <p style={{margin:0,fontSize:20,fontWeight:900,color:eaten?kcalCol:C.text4}}>{eaten||"—"}</p>
              {eaten>0&&<p style={{margin:0,fontSize:12,color:kcalCol}}>{eaten>=tg.kcal?`+${eaten-tg.kcal} oltre`:`${tg.kcal-eaten} mancanti`}</p>}
            </div>
          </div>
          <Bar value={eaten} max={tg.kcal} color={kcalCol} C={C}/>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,marginTop:10}}>
            {[["Proteine",eatenP,tg.protein,"g","#ef4444"],["Carbo",n?.carb||0,tg.carb,"g","#f59e0b"],["Grassi",n?.fat||0,tg.fatMid,"g","#3b82f6"]].map(([l,v,t,u,col])=>(
              <div key={l}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                  <span style={{fontSize:12,color:C.text3}}>{l}</span>
                  <span style={{fontSize:12,fontWeight:700,color:v>=t*0.95?col:C.text2}}>{v||0}/{t}{u}</span>
                </div>
                <Bar value={v||0} max={t} color={col} C={C} h={5}/>
              </div>
            ))}
          </div>
        </>):<p style={{margin:0,fontSize:13,color:C.text3}}>Nessuna fase attiva per questa data.</p>}
      </div>

      {/* ── Inserimento rapido ── */}
      <div style={S.card}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
          <p style={{margin:0,fontSize:11,letterSpacing:0.6,color:C.text3}}>🍽 ALIMENTAZIONE</p>
          <div style={{display:"flex",gap:2,background:C.bg3,borderRadius:8,padding:2}}>
            {[["pasto","+ Pasto"],["totale","Totale"]].map(([k,l])=>(
              <button key={k} onClick={()=>switchMode(k)} style={{padding:"5px 10px",borderRadius:6,border:"none",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit",background:nMode===k?C.bg2:"transparent",color:nMode===k?C.text:C.text3}}>{l}</button>
            ))}
          </div>
        </div>
        {nMode==="pasto"&&(foodOpen?(
          <FoodSearch C={C} S={S} onClose={()=>setFoodOpen(false)} onAdd={(m,label)=>{
            const plus=(v,x)=>String((parseInt(v)||0)+x);
            setKcal(k=>plus(k,m.kcal));setProt(x=>plus(x,m.prot));setCarb(x=>plus(x,m.carb));setFat(x=>plus(x,m.fat));
            notify(`${label} aggiunto al pasto`);
          }}/>
        ):(
          <button onClick={()=>setFoodOpen(true)} style={{...S.btn("ghost"),width:"100%",padding:11,marginBottom:10,fontSize:13,color:C.text}}>🔍 Cerca alimento o codice a barre</button>
        ))}
        {nMode==="pasto"&&meals.length>0&&(
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
            {meals.map(m=>(
              <div key={m.id} style={{display:"flex",alignItems:"center",borderRadius:8,border:`1px solid ${C.border2}`,background:C.bg3,overflow:"hidden"}}>
                <button onClick={()=>addToDay(m,m.name)} style={{background:"none",border:"none",color:C.text,padding:"7px 8px 7px 10px",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>+ {m.name} <span style={{color:C.text3,fontWeight:400}}>{m.kcal}</span></button>
                <button onClick={()=>removeMeal(m.id)} aria-label="Elimina pasto" style={{background:"none",border:"none",borderLeft:`1px solid ${C.border2}`,color:C.text4,padding:"7px 8px",fontSize:12,cursor:"pointer"}}>✕</button>
              </div>
            ))}
          </div>
        )}
        <div style={{display:"grid",gridTemplateColumns:"1.3fr 1fr 1fr 1fr",gap:6,marginBottom:8}}>
          {[["Kcal",kcal,setKcal,nMode==="totale"?(macroKcal||tg?.kcal):macroKcal||""],["P",prot,setProt,nMode==="totale"?tg?.protein:""],["C",carb,setCarb,nMode==="totale"?tg?.carb:""],["G",fat,setFat,nMode==="totale"?tg?.fatMid:""]].map(([l,v,set,ph])=>(
            <div key={l}>
              <label style={{...S.lbl,marginBottom:2}}>{l}</label>
              <input type="number" inputMode="numeric" value={v} placeholder={ph?String(ph):""} onChange={e=>set(e.target.value)}
                style={{...S.inp,padding:"10px 6px",textAlign:"center",fontWeight:800}}/>
            </div>
          ))}
        </div>
        {macroKcal>0&&!kcal&&<p style={{margin:"0 0 8px",fontSize:12,color:C.text3}}>Dai macro: {macroKcal} kcal (usate se lasci vuoto)</p>}
        {nMode==="pasto"?(
          <div style={{display:"grid",gridTemplateColumns:"3fr 1fr",gap:8}}>
            <button style={{...S.btn("red"),padding:11}} onClick={addMealFromInputs}>+ AGGIUNGI AL GIORNO</button>
            <button style={{...S.btn("ghost"),padding:11,fontSize:12}} onClick={saveAsMeal}>⭐ SALVA</button>
          </div>
        ):(
          <button style={{...S.btn("red"),width:"100%",padding:11}} onClick={saveNutr}>💾 SALVA TOTALE</button>
        )}
        {nMode==="pasto"&&<p style={{margin:"6px 0 0",fontSize:12,color:C.text4}}>Ogni pasto si somma al totale del giorno. "Totale" serve per correggere o incollare i numeri da un'altra app.</p>}

        <div style={{height:1,background:C.border,margin:"12px 0"}}/>
        <p style={{margin:"0 0 8px",fontSize:11,letterSpacing:0.6,color:C.text3}}>⚖ PESO DEL MATTINO</p>
        <div style={{display:"flex",gap:8,alignItems:"stretch"}}>
          <div style={{flex:2}}>
            <label style={{...S.lbl,marginBottom:2}}>Peso kg</label>
            <input type="number" inputMode="decimal" step="0.1" value={w} placeholder={avg7?String(avg7.avg.toFixed(1)):"kg"} onChange={e=>setW(e.target.value)}
              style={{...S.inp,fontSize:20,fontWeight:900,textAlign:"center"}}/>
          </div>
          <div style={{flex:1.3}}>
            <label style={{...S.lbl,marginBottom:2}}>Vita cm</label>
            <input type="number" inputMode="decimal" step="0.5" value={waist} placeholder={waistInfo.last?String(waistInfo.last.waist):"opz."} onChange={e=>setWaist(e.target.value)}
              style={{...S.inp,fontSize:16,fontWeight:800,textAlign:"center",padding:"13px 4px"}}/>
          </div>
          <button style={{...S.btn("red"),padding:"0 16px",alignSelf:"flex-end",height:52}} onClick={saveWeight}>💾</button>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",marginTop:8,gap:8}}>
          <span style={{fontSize:12,color:C.text2}}>Media 7 giorni: <b style={{color:C.text}}>{avg7?`${avg7.avg.toFixed(1)} kg`:"—"}</b>{avg7&&avgPrev?<span style={{color:avg7.avg-avgPrev.avg>=0?"#f59e0b":"#10b981"}}> ({avg7.avg-avgPrev.avg>=0?"+":""}{(avg7.avg-avgPrev.avg).toFixed(2)})</span>:null}</span>
          {tw&&<span style={{fontSize:12,color:C.text3}}>target {tw} kg</span>}
        </div>
        {(waistInfo.last||waistInfo.due)&&(
          <p style={{margin:"6px 0 0",fontSize:12,color:waistInfo.due?"#f59e0b":C.text2}}>
            📏 {waistInfo.last?`Vita ${waistInfo.last.waist} cm (${fmtDateIT(waistInfo.last.date)})`:"Vita mai misurata"}
            {waistInfo.first&&waistInfo.last&&waistInfo.first.date!==waistInfo.last.date?` · ${waistInfo.last.waist-waistInfo.first.waist>=0?"+":""}${(waistInfo.last.waist-waistInfo.first.waist).toFixed(1)} cm dalla partenza`:""}
            {waistInfo.due?" · da misurare (ogni 2 settimane, all'ombelico, a digiuno)":""}
          </p>
        )}

        {dt.sport&&!sportLogged&&(<>
          <div style={{height:1,background:C.border,margin:"12px 0"}}/>
          <button style={{...S.btn("ghost"),width:"100%",padding:10,color:"#10b981",outline:"1px solid #10b98155"}} onClick={addSport}>
            + Registra {sportName} {lastSport?.min||60} min
          </button>
        </>)}
      </div>

      {/* ── Allenamento ── */}
      {program&&(
        <div style={{...S.card,borderTop:`3px solid ${doneToday.length?"#10b981":next?.day?.color||"#ef4444"}`}}>
          {doneToday.length?(
            <div>
              <p style={{margin:"0 0 4px",fontSize:11,letterSpacing:0.6,color:"#10b981"}}>✅ ALLENAMENTO FATTO</p>
              {doneToday.map(s=><p key={s.id} style={{margin:0,fontSize:14,fontWeight:800,color:C.text}}>{s.dayName} <span style={{fontSize:12,color:C.text3,fontWeight:400}}>{fmtDur(s.duration)}</span></p>)}
            </div>
          ):next&&(
            <div>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10,gap:8}}>
                <div style={{minWidth:0}}>
                  <p style={{margin:0,fontSize:11,letterSpacing:0.6,color:C.text3}}>{dt.gym?"ALLENAMENTO DI OGGI":"PROSSIMO ALLENAMENTO"}</p>
                  <p style={{margin:"2px 0 0",fontSize:16,fontWeight:900,color:C.text}}>{next.day.name}</p>
                  {windows.some(x=>x.training)&&<p style={{margin:"2px 0 0",fontSize:12,color:"#8b5cf6"}}>{windows.find(x=>x.training).training}</p>}
                </div>
                {isToday&&<button style={{...S.btn("red"),background:next.day.color||C.acc,padding:"12px 16px",fontSize:12}} onClick={()=>onStartWorkout(next.idx)}>▶ INIZIA</button>}
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr auto",rowGap:4,columnGap:10}}>
                {next.day.exercises.map(ex=>{
                  const sg=getSmartSuggestion(ex,sessions,next.day.name);
                  return(<React.Fragment key={ex.name}>
                    <span style={{fontSize:13,color:C.text2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{ex.name} <span style={{color:C.text4,fontSize:12}}>{ex.sets}×{ex.minReps}–{ex.maxReps}</span></span>
                    <span style={{fontSize:13,fontWeight:800,color:sg?sg.badge:C.text4,textAlign:"right"}}>{sg?`${sg.nw}kg × ${sg.nr}`:"nuovo"}</span>
                  </React.Fragment>);
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Andamento ── */}
      <div style={{...S.card,borderLeft:`3px solid ${adv?.status==="ok"?"#10b981":adv?.status==="su"||adv?.status==="giu"?"#f59e0b":C.border2}`}}>
        <p style={{margin:"0 0 6px",fontSize:11,letterSpacing:0.6,color:C.text3}}>📈 ANDAMENTO{adv?.rate!=null?` · ${adv.rate>=0?"+":""}${adv.rate.toFixed(2)} kg/sett`:""}</p>
        <p style={{margin:0,fontSize:13,color:C.text,lineHeight:1.45}}>{adv?.msg||"Nessun dato."}</p>
        {(()=>{
          if(!pp||!(adv?.status==="su"||adv?.status==="giu"))return null;
          const la=lastAdjustment(plan,pp.phase.id);
          if(la&&daysBetween(la.date,date)<12)return <p style={{margin:"6px 0 0",fontSize:12,color:C.text3}}>Ultimo aggiustamento {la.delta>0?"+":""}{la.delta} kcal il {fmtDateIT(la.date)}: aspetta 2 settimane prima di cambiare ancora.</p>;
          const delta=adv.status==="su"?150:-150;
          return <button style={{...S.btn("red"),width:"100%",padding:10,marginTop:8,fontSize:12,background:delta>0?"#f59e0b":"#10b981"}} onClick={()=>{
            if(!window.confirm(`Applicare ${delta>0?"+":""}${delta} kcal a tutti i tipi di giornata della fase ${pp.phase.name}?`))return;
            onPlanChange(applyKcalAdjustment(plan,date,delta));notify(`Target aggiornati: ${delta>0?"+":""}${delta} kcal ✓`);
          }}>APPLICA {delta>0?"+":""}{delta} KCAL</button>;
        })()}
        <WeightTrendChart plan={plan} bwEntries={bwEntries} date={date} C={C}/>
        {nextCheck&&<p style={{margin:"6px 0 0",fontSize:12,color:C.text3}}>Prossimo controllo: {fmtDateIT(nextCheck)}</p>}
      </div>

      {/* ── Report ── */}
      <div style={{...S.card}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
          <p style={{margin:0,fontSize:11,letterSpacing:0.6,color:C.text3}}>📤 REPORT PER IL CHECK-IN</p>
          {reportMsg&&<span style={{fontSize:12,fontWeight:800,color:reportMsg==="Non riuscito"?"#ef4444":"#10b981"}}>{reportMsg}</span>}
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
          <button style={{...S.btn("red"),padding:11,fontSize:12}} onClick={()=>report("day")}>📋 GIORNATA</button>
          <button style={{...S.btn("ghost"),padding:11,fontSize:12,color:C.text}} onClick={()=>report("week")}>📋 SETTIMANA</button>
        </div>
      </div>

      <button onClick={()=>setShowWeek(s=>!s)} style={{...S.btn("ghost"),width:"100%",padding:10,fontSize:12,marginBottom:10}}>{showWeek?"▲ Nascondi settimana":"▼ Riepilogo e modifica settimana"}</button>
      {showWeek&&weekNode}
    </div>
  );
}

// ── Obiettivi di forza (Storico → Progressi) ──
function StrengthGoalsCard({plan,sessions,C,S}){
  const date=todayISO();
  const rows=Object.keys(plan.strength||{}).map(name=>({name,st:strengthStatus(plan,name,sessions,date)})).filter(r=>r.st);
  if(!rows.length)return null;
  const reached=rows.filter(r=>r.st.reached).length;
  return(
    <div style={S.card}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:10}}>
        <p style={{margin:0,fontSize:11,letterSpacing:0.6,color:C.text3}}>🎯 OBIETTIVI DI FORZA · {rows[0].st.label}</p>
        <span style={{fontSize:13,fontWeight:900,color:"#f59e0b"}}>{reached}/{rows.length}</span>
      </div>
      {rows.map(({name,st})=>{
        const tgt=st.target[0]===0?`corpo libero × ${st.target[1]}`:`${st.target[0]} × ${st.target[1]}`;
        const cur=st.best?(st.best.weight===0||st.target[0]===0?`${st.best.weight?st.best.weight+" × ":"× "}${st.best.reps}`:`${st.best.weight} × ${st.best.reps}`):"—";
        const col=st.reached?"#10b981":st.pct>0.5?"#f59e0b":"#ef4444";
        return(
          <div key={name} style={{marginBottom:9}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:8,marginBottom:3}}>
              <span style={{fontSize:13,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{st.reached?"✅ ":""}{name}</span>
              <span style={{fontSize:12,color:C.text3,whiteSpace:"nowrap"}}><b style={{color:col}}>{cur}</b> → {tgt}</span>
            </div>
            <Bar value={st.pct} max={1} color={col} C={C} h={4}/>
          </div>
        );
      })}
      <p style={{margin:"4px 0 0",fontSize:12,color:C.text4}}>Migliore serie delle ultime 4 settimane, confrontata con 1RM stimato.</p>
    </div>
  );
}

// ── Peso: pesate, media mobile 7 giorni e percorso target ──
function WeightTrendChart({plan,bwEntries,date,C}){
  const from=addDaysISO(date,-42), to=addDaysISO(date,21);
  const pts=(bwEntries||[]).filter(e=>e.date>=from&&e.date<=date&&e.w>0);
  if(pts.length<2)return null;
  const W=340,H=130,PL=30,PR=8,PT=10,PB=18;
  const span=daysBetween(from,to);
  const x=d=>PL+daysBetween(from,d)/span*(W-PL-PR);
  const tgt=[];for(let i=0;i<=span;i+=3){const d=addDaysISO(from,i);const t=targetWeightFor(plan,d);if(t&&d>=plan.weightCheckpoints[0].date)tgt.push([d,t]);}
  const avg=[];for(let i=0;i<=daysBetween(from,date);i++){const d=addDaysISO(from,i);if(!pts.some(p=>p.date===d))continue;const a=weightAvg(bwEntries,d,7);if(a)avg.push([d,a.avg]);}
  const vals=[...pts.map(p=>p.w),...tgt.map(t=>t[1])];
  const lo=Math.floor(Math.min(...vals)-0.3),hi=Math.ceil(Math.max(...vals)+0.3);
  const y=v=>PT+(hi-v)/(hi-lo)*(H-PT-PB);
  const path=a=>a.map(([d,v],i)=>`${i?"L":"M"}${x(d).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const ticks=[lo,(lo+hi)/2,hi];
  return(
    <div style={{marginTop:10}}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{width:"100%",display:"block"}} role="img" aria-label="Peso: media 7 giorni rispetto al target">
        {ticks.map(t=><g key={t}><line x1={PL} x2={W-PR} y1={y(t)} y2={y(t)} stroke={C.border}/><text x={PL-4} y={y(t)+3} fontSize="9" textAnchor="end" fill={C.text3}>{t.toFixed(1)}</text></g>)}
        <line x1={x(date)} x2={x(date)} y1={PT} y2={H-PB} stroke={C.border2} strokeDasharray="2 3"/>
        <text x={x(date)} y={H-5} fontSize="8" textAnchor="middle" fill={C.text3}>oggi</text>
        {tgt.length>1&&<path d={path(tgt)} fill="none" stroke="#10b981" strokeWidth="1.5" strokeDasharray="4 3"/>}
        {pts.map(p=><circle key={p.date} cx={x(p.date)} cy={y(p.w)} r="2" fill={C.text3}/>)}
        {avg.length>1&&<path d={path(avg)} fill="none" stroke="#ef4444" strokeWidth="2"/>}
      </svg>
      <div style={{display:"flex",gap:12,justifyContent:"center",fontSize:12,color:C.text3}}>
        <span><span style={{color:"#ef4444"}}>━</span> media 7 giorni</span>
        <span><span style={{color:"#10b981"}}>┅</span> percorso target</span>
        <span>● pesate</span>
      </div>
    </div>
  );
}

// ── Volume per muscolo (Storico → Progressi) ──
function MuscleVolumeCard({program,sessions,C,S}){
  const date=todayISO();
  const rows=muscleVolumeRows(program,sessions,date);
  if(!rows.length)return null;
  return(
    <div style={S.card}>
      <p style={{margin:"0 0 4px",fontSize:11,letterSpacing:0.6,color:C.text3}}>💪 SERIE PER MUSCOLO · ULTIMI 7 GIORNI</p>
      <p style={{margin:"0 0 10px",fontSize:12,color:C.text4}}>Confronto con le serie previste dalla scheda attiva. ★ = punto carente.</p>
      {rows.map(r=>{
        const pct=r.planned?r.done/r.planned:0;
        const col=r.planned===0?C.text3:pct>=0.95?"#10b981":pct>=0.6?"#f59e0b":"#ef4444";
        return(
          <div key={r.muscle} style={{marginBottom:8}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
              <span style={{fontSize:13,color:C.text}}>{r.priority?"★ ":""}{r.muscle}</span>
              <span style={{fontSize:12,color:C.text3}}><b style={{color:col}}>{r.done}</b> / {r.planned} serie</span>
            </div>
            <Bar value={r.done} max={Math.max(r.planned,1)} color={MUSCLE_COLORS[r.muscle]||col} C={C} h={5}/>
          </div>
        );
      })}
    </div>
  );
}
