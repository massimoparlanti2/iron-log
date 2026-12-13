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
      <div style={{fontSize:10,fontWeight:800,letterSpacing:0.5}}>{label}</div>
      {sub&&<div style={{fontSize:8,color:on?col:C.text3,marginTop:2,opacity:0.85}}>{sub}</div>}
    </button>
  );
}

function TodayScreen({C,S,plan,program,sessions,nutrEntries,setNutrEntries,tdeeEntries,bwEntries,setBwEntries,actEntries,setActEntries,onStartWorkout,notify,weekNode}){
  const today=todayISO();
  const [date,setDate]=useState(today);
  const [,force]=useState(0);
  const refresh=()=>force(x=>x+1);
  const isToday=date===today;
  const n=nutrEntries[date]||null;
  const [kcal,setKcal]=useState(n?.kcal||"");
  const [prot,setProt]=useState(n?.prot||"");
  const [carb,setCarb]=useState(n?.carb||"");
  const [fat,setFat]=useState(n?.fat||"");
  const bwToday=bwEntries.find(e=>e.date===date);
  const [w,setW]=useState(bwToday?.w||"");
  const [reportMsg,setReportMsg]=useState("");
  const [showWeek,setShowWeek]=useState(false);

  useEffect(()=>{
    const x=nutrEntries[date];
    setKcal(x?.kcal||"");setProt(x?.prot||"");setCarb(x?.carb||"");setFat(x?.fat||"");
    setW(bwEntries.find(e=>e.date===date)?.w||"");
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

  // Peso
  const saveWeight=()=>{
    const v=parseFloat(String(w).replace(",","."));
    if(!v){notify("Inserisci il peso","#ef4444");return;}
    const h=parseInt(db("il_height"))||0;
    const prev=bwEntries.find(e=>e.date===date)||{};
    const e={...prev,date,w:v,bmi:h?bmi(v,h):prev.bmi||null};
    setBwEntries([...bwEntries.filter(x=>x.date!==date),e].sort((a,b)=>a.date.localeCompare(b.date)));
    notify("Peso salvato ✓");
  };
  const avg7=weightAvg(bwEntries,date,7);
  const avgPrev=weightAvg(bwEntries,addDaysISO(date,-7),7);
  const tw=targetWeightFor(plan,date);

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

  return(
    <div className="fade-up">
      {/* ── Fase ── */}
      {pp?(
        <div style={{...S.card,borderLeft:`3px solid ${phaseCol}`}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:6}}>
            <div>
              <p style={{margin:0,fontSize:8,letterSpacing:2,color:phaseCol}}>FASE ATTUALE</p>
              <p style={{margin:"2px 0 0",fontSize:17,fontWeight:900,color:C.text}}>{pp.phase.name}</p>
            </div>
            <div style={{textAlign:"right"}}>
              <p style={{margin:0,fontSize:13,fontWeight:900,color:C.text}}>sett. {pp.week}/{pp.weeks}</p>
              <p style={{margin:0,fontSize:9,color:C.text3}}>fino al {fmtDateIT(pp.phase.end)} · −{pp.daysLeft}g</p>
            </div>
          </div>
          <Bar value={pp.done} max={pp.total} color={phaseCol} C={C} h={6}/>
          <p style={{margin:"7px 0 0",fontSize:10,color:C.text2,lineHeight:1.4}}>{pp.phase.note}</p>
          {windows.length>0&&(
            <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:7}}>
              {windows.map(wn=><span key={wn.id} style={{fontSize:9,fontWeight:700,color:"#8b5cf6",background:"#8b5cf61a",border:"1px solid #8b5cf640",borderRadius:6,padding:"3px 8px"}}>{wn.name}{wn.training?` · ${wn.training}`:""}{wn.note?` · ${wn.note}`:""}</span>)}
            </div>
          )}
        </div>
      ):(
        <div style={{...S.card,borderLeft:`3px solid ${C.border2}`}}>
          <p style={{margin:0,fontSize:11,color:C.text2}}>{date<plan.phases[0].start?`Il piano parte il ${fmtDateIT(plan.phases[0].start)}.`:`Piano concluso il ${fmtDateIT(plan.goalDate)}. Confronta i risultati con la partenza.`}</p>
        </div>
      )}

      {/* ── Giorno ── */}
      <div style={S.card}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
          <button onClick={()=>shift(-1)} style={{background:"none",border:"none",color:C.text2,fontSize:22,cursor:"pointer",padding:"0 8px"}}>‹</button>
          <div style={{textAlign:"center"}}>
            <p style={{margin:0,fontSize:14,fontWeight:900,color:isToday?"#ef4444":C.text}}>{isToday?"OGGI":WEEKDAY_SHORT[dateFromISO(date).getDay()].toUpperCase()}</p>
            <p style={{margin:0,fontSize:9,color:C.text3}}>{fmtDateIT(date)}</p>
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
              <p style={{margin:0,fontSize:8,letterSpacing:2,color:C.text3}}>TARGET · {tg.label.toUpperCase()}</p>
              <p style={{margin:0,fontSize:30,fontWeight:900,color:C.text,lineHeight:1.05}}>{tg.kcal}<span style={{fontSize:12,color:C.text3,fontWeight:400}}> kcal</span></p>
            </div>
            <div style={{textAlign:"right"}}>
              <p style={{margin:0,fontSize:8,letterSpacing:2,color:C.text3}}>MANGIATE</p>
              <p style={{margin:0,fontSize:20,fontWeight:900,color:eaten?kcalCol:C.text4}}>{eaten||"—"}</p>
              {eaten>0&&<p style={{margin:0,fontSize:9,color:kcalCol}}>{eaten>=tg.kcal?`+${eaten-tg.kcal} oltre`:`${tg.kcal-eaten} mancanti`}</p>}
            </div>
          </div>
          <Bar value={eaten} max={tg.kcal} color={kcalCol} C={C}/>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,marginTop:10}}>
            {[["Proteine",eatenP,tg.protein,"g","#ef4444"],["Carbo",n?.carb||0,tg.carb,"g","#f59e0b"],["Grassi",n?.fat||0,tg.fatMid,"g","#3b82f6"]].map(([l,v,t,u,col])=>(
              <div key={l}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                  <span style={{fontSize:9,color:C.text3}}>{l}</span>
                  <span style={{fontSize:9,fontWeight:700,color:v>=t*0.95?col:C.text2}}>{v||0}/{t}{u}</span>
                </div>
                <Bar value={v||0} max={t} color={col} C={C} h={5}/>
              </div>
            ))}
          </div>
        </>):<p style={{margin:0,fontSize:11,color:C.text3}}>Nessuna fase attiva per questa data.</p>}
      </div>

      {/* ── Inserimento rapido ── */}
      <div style={S.card}>
        <p style={{margin:"0 0 8px",fontSize:8,letterSpacing:2,color:C.text3}}>🍽 TOTALE GIORNATA</p>
        <div style={{display:"grid",gridTemplateColumns:"1.3fr 1fr 1fr 1fr",gap:6,marginBottom:8}}>
          {[["Kcal",kcal,setKcal,macroKcal||tg?.kcal],["P",prot,setProt,tg?.protein],["C",carb,setCarb,tg?.carb],["G",fat,setFat,tg?.fatMid]].map(([l,v,set,ph])=>(
            <div key={l}>
              <label style={{...S.lbl,marginBottom:2}}>{l}</label>
              <input type="number" inputMode="numeric" value={v} placeholder={ph?String(ph):""} onChange={e=>set(e.target.value)}
                style={{...S.inp,padding:"10px 6px",textAlign:"center",fontWeight:800}}/>
            </div>
          ))}
        </div>
        {macroKcal>0&&!kcal&&<p style={{margin:"0 0 8px",fontSize:9,color:C.text3}}>Dai macro: {macroKcal} kcal (usate se lasci vuoto)</p>}
        <button style={{...S.btn("red"),width:"100%",padding:11}} onClick={saveNutr}>💾 SALVA NUTRIZIONE</button>

        <div style={{height:1,background:C.border,margin:"12px 0"}}/>
        <p style={{margin:"0 0 8px",fontSize:8,letterSpacing:2,color:C.text3}}>⚖ PESO DEL MATTINO</p>
        <div style={{display:"flex",gap:8,alignItems:"stretch"}}>
          <input type="number" inputMode="decimal" step="0.1" value={w} placeholder={avg7?String(avg7.avg.toFixed(1)):"kg"} onChange={e=>setW(e.target.value)}
            style={{...S.inp,flex:1,fontSize:20,fontWeight:900,textAlign:"center"}}/>
          <button style={{...S.btn("red"),padding:"0 18px"}} onClick={saveWeight}>💾</button>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",marginTop:8,gap:8}}>
          <span style={{fontSize:10,color:C.text2}}>Media 7 giorni: <b style={{color:C.text}}>{avg7?`${avg7.avg.toFixed(1)} kg`:"—"}</b>{avg7&&avgPrev?<span style={{color:avg7.avg-avgPrev.avg>=0?"#f59e0b":"#10b981"}}> ({avg7.avg-avgPrev.avg>=0?"+":""}{(avg7.avg-avgPrev.avg).toFixed(2)})</span>:null}</span>
          {tw&&<span style={{fontSize:10,color:C.text3}}>target {tw} kg</span>}
        </div>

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
              <p style={{margin:"0 0 4px",fontSize:8,letterSpacing:2,color:"#10b981"}}>✅ ALLENAMENTO FATTO</p>
              {doneToday.map(s=><p key={s.id} style={{margin:0,fontSize:14,fontWeight:800,color:C.text}}>{s.dayName} <span style={{fontSize:10,color:C.text3,fontWeight:400}}>{fmtDur(s.duration)}</span></p>)}
            </div>
          ):next&&(
            <div>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10,gap:8}}>
                <div style={{minWidth:0}}>
                  <p style={{margin:0,fontSize:8,letterSpacing:2,color:C.text3}}>{dt.gym?"ALLENAMENTO DI OGGI":"PROSSIMO ALLENAMENTO"}</p>
                  <p style={{margin:"2px 0 0",fontSize:16,fontWeight:900,color:C.text}}>{next.day.name}</p>
                  {windows.some(x=>x.training)&&<p style={{margin:"2px 0 0",fontSize:9,color:"#8b5cf6"}}>{windows.find(x=>x.training).training}</p>}
                </div>
                {isToday&&<button style={{...S.btn("red"),background:next.day.color||C.acc,padding:"12px 16px",fontSize:12}} onClick={()=>onStartWorkout(next.idx)}>▶ INIZIA</button>}
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr auto",rowGap:4,columnGap:10}}>
                {next.day.exercises.map(ex=>{
                  const sg=getSmartSuggestion(ex,sessions,next.day.name);
                  return(<React.Fragment key={ex.name}>
                    <span style={{fontSize:11,color:C.text2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{ex.name} <span style={{color:C.text4,fontSize:9}}>{ex.sets}×{ex.minReps}–{ex.maxReps}</span></span>
                    <span style={{fontSize:11,fontWeight:800,color:sg?sg.badge:C.text4,textAlign:"right"}}>{sg?`${sg.nw}kg × ${sg.nr}`:"nuovo"}</span>
                  </React.Fragment>);
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Andamento ── */}
      <div style={{...S.card,borderLeft:`3px solid ${adv?.status==="ok"?"#10b981":adv?.status==="su"||adv?.status==="giu"?"#f59e0b":C.border2}`}}>
        <p style={{margin:"0 0 6px",fontSize:8,letterSpacing:2,color:C.text3}}>📈 ANDAMENTO{adv?.rate!=null?` · ${adv.rate>=0?"+":""}${adv.rate.toFixed(2)} kg/sett`:""}</p>
        <p style={{margin:0,fontSize:11,color:C.text,lineHeight:1.45}}>{adv?.msg||"Nessun dato."}</p>
        {nextCheck&&<p style={{margin:"6px 0 0",fontSize:9,color:C.text3}}>Prossimo controllo: {fmtDateIT(nextCheck)}</p>}
      </div>

      {/* ── Report ── */}
      <div style={{...S.card}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
          <p style={{margin:0,fontSize:8,letterSpacing:2,color:C.text3}}>📤 REPORT PER IL CHECK-IN</p>
          {reportMsg&&<span style={{fontSize:9,fontWeight:800,color:reportMsg==="Non riuscito"?"#ef4444":"#10b981"}}>{reportMsg}</span>}
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
          <button style={{...S.btn("red"),padding:11,fontSize:10}} onClick={()=>report("day")}>📋 GIORNATA</button>
          <button style={{...S.btn("ghost"),padding:11,fontSize:10,color:C.text}} onClick={()=>report("week")}>📋 SETTIMANA</button>
        </div>
      </div>

      <button onClick={()=>setShowWeek(s=>!s)} style={{...S.btn("ghost"),width:"100%",padding:10,fontSize:10,marginBottom:10}}>{showWeek?"▲ Nascondi settimana":"▼ Riepilogo e modifica settimana"}</button>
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
        <p style={{margin:0,fontSize:8,letterSpacing:2,color:C.text3}}>🎯 OBIETTIVI DI FORZA · {rows[0].st.label}</p>
        <span style={{fontSize:11,fontWeight:900,color:"#f59e0b"}}>{reached}/{rows.length}</span>
      </div>
      {rows.map(({name,st})=>{
        const tgt=st.target[0]===0?`corpo libero × ${st.target[1]}`:`${st.target[0]} × ${st.target[1]}`;
        const cur=st.best?(st.best.weight===0||st.target[0]===0?`${st.best.weight?st.best.weight+" × ":"× "}${st.best.reps}`:`${st.best.weight} × ${st.best.reps}`):"—";
        const col=st.reached?"#10b981":st.pct>0.5?"#f59e0b":"#ef4444";
        return(
          <div key={name} style={{marginBottom:9}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:8,marginBottom:3}}>
              <span style={{fontSize:11,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{st.reached?"✅ ":""}{name}</span>
              <span style={{fontSize:10,color:C.text3,whiteSpace:"nowrap"}}><b style={{color:col}}>{cur}</b> → {tgt}</span>
            </div>
            <Bar value={st.pct} max={1} color={col} C={C} h={4}/>
          </div>
        );
      })}
      <p style={{margin:"4px 0 0",fontSize:9,color:C.text4}}>Migliore serie delle ultime 4 settimane, confrontata con 1RM stimato.</p>
    </div>
  );
}
