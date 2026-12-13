// ══════════════════════════════════════════════
// ── LOG ALLENAMENTO: lista o focus, serie per serie ──
// ══════════════════════════════════════════════
// logData[nomeEsercizioScheda] = {
//   alt: nome alternativo (sostituzione) | undefined,
//   sets: [{w, r, rir, done}], skip, note, superset (abbinato al successivo), wu: [bool,bool]
// }
const r25=v=>Math.round(v/2.5)*2.5;
const numv=v=>{const x=parseFloat(String(v??"").replace(",","."));return isNaN(x)?0:x;};

function exEffective(ex,entry){return entry?.alt?{...ex,name:entry.alt}:ex;}

function lastPerformance(name,sessions){
  for(let j=(sessions||[]).length-1;j>=0;j--){
    const e=sessions[j].exercises?.find(x=>x.name===name);
    if(e&&e.reps>0){
      const n=e.sets||1;
      const sets=Array.from({length:n},(_,k)=>({
        w:Array.isArray(e.setWeights)?e.setWeights[k]??e.weight:e.weight,
        r:Array.isArray(e.setReps)?e.setReps[k]??e.reps:e.reps
      }));
      return{date:sessions[j].date,sets};
    }
  }
  return null;
}

function initExercise(ex,sessions,dayName){
  const sg=getSmartSuggestion(ex,sessions,dayName);
  const last=lastPerformance(ex.name,sessions);
  const w=sg?.nw??(last?.sets[0]?.w??"");
  const r=sg?.nr??ex.minReps;
  return{sets:Array.from({length:ex.sets},()=>({w:w===""?"":String(w),r:String(r),rir:null,done:false}))};
}

function initLogForDay(day,sessions){
  const out={};
  day.exercises.forEach(ex=>{out[ex.name]=initExercise(ex,sessions,day.name);});
  return out;
}

// Converte bozze del formato precedente
function normalizeLog(day,logData,sessions){
  const out={};
  day.exercises.forEach(ex=>{
    const d=(logData||{})[ex.name];
    if(d&&Array.isArray(d.sets)){out[ex.name]=d;return;}
    const base=initExercise(ex,sessions,day.name);
    if(d){
      const n=d.sets||ex.sets;
      base.sets=Array.from({length:n},(_,k)=>({w:String(d.weight??base.sets[0]?.w??""),r:String(d.setReps?.[k]??d.reps??base.sets[0]?.r??ex.minReps),rir:null,done:!!(d.setDone?.[k]||d._done)}));
      base.skip=!!d._skip;base.note=d.note||"";
    }
    out[ex.name]=base;
  });
  return out;
}

function exDone(entry){return !!entry&&(entry.skip||(entry.sets||[]).length>0&&entry.sets.every(s=>s.done));}

// Trasforma il log in esercizi da salvare nella sessione
function buildSessionExercises(day,logData){
  const anyDone=day.exercises.some(ex=>(logData[ex.name]?.sets||[]).some(s=>s.done));
  return day.exercises.map(ex=>{
    const d=logData[ex.name];
    if(!d||d.skip)return null;
    let sets=(d.sets||[]).filter(s=>anyDone?s.done:true).map(s=>({w:numv(s.w),r:parseInt(s.r)||0,rir:s.rir}));
    sets=sets.filter(s=>s.r>0);
    if(!sets.length)return null;
    const maxW=Math.max(...sets.map(s=>s.w));
    const top=sets.find(s=>s.w===maxW);
    const rirs=sets.map(s=>s.rir).filter(x=>x!=null);
    const score=!rirs.length?3:rirs.some(x=>x===0)?4:rirs.every(x=>x>=3)?2:3;
    const out={name:d.alt||ex.name,muscle:ex.muscle,sets:sets.length,weight:maxW,reps:top.r,score,note:d.note||""};
    if(new Set(sets.map(s=>s.r)).size>1)out.setReps=sets.map(s=>s.r);
    if(new Set(sets.map(s=>s.w)).size>1)out.setWeights=sets.map(s=>s.w);
    if(rirs.length)out.setRir=sets.map(s=>s.rir);
    if(d.alt)out.substitutedFor=ex.name;
    return out;
  }).filter(Boolean);
}

function altCandidates(ex,sessions){
  const fromHist=[...new Set((sessions||[]).flatMap(s=>(s.exercises||[]).filter(e=>e.muscle===ex.muscle).map(e=>e.name)))];
  const fromDefault=DEFAULT_EX[ex.muscle]||[];
  return [...new Set([...fromHist,...fromDefault])].filter(n=>n!==ex.name).slice(0,14);
}

function WorkoutLogScreen({C,S,day,dayCol,logData,setLogData,sessions,prevRec,workoutStart,onExit,onFinish,setRestTrigger,restTrigger,Toast,PRBanner,TabBarEl}){
  const [mode,setMode]=useState(()=>db("il_log_mode")||"lista");
  const [focus,setFocus]=useState(()=>Math.max(0,day.exercises.findIndex(ex=>!exDone(logData[ex.name]))));
  const [subFor,setSubFor]=useState(null);
  const [subText,setSubText]=useState("");
  const [openEx,setOpenEx]=useState({});
  const total=day.exercises.length;
  const doneCount=day.exercises.filter(ex=>exDone(logData[ex.name])&&!logData[ex.name]?.skip).length;
  const skipCount=day.exercises.filter(ex=>logData[ex.name]?.skip).length;
  const setMode2=m=>{setMode(m);db("il_log_mode",m);if(m==="focus"){const f=day.exercises.findIndex(ex=>!exDone(logData[ex.name]));if(f>=0)setFocus(f);}};
  const upd=(name,fn)=>setLogData(d=>({...d,[name]:fn(d[name]||{sets:[]})}));
  const setSet=(name,i,patch)=>upd(name,e=>({...e,sets:e.sets.map((s,k)=>k===i?{...s,...patch}:s)}));
  const setAll=(name,key,val)=>upd(name,e=>({...e,sets:e.sets.map(s=>s.done?s:{...s,[key]:val})}));

  const nextUndone=(from)=>{for(let k=1;k<=total;k++){const j=(from+k)%total;if(!exDone(logData[day.exercises[j].name]))return j;}return -1;};

  const checkSet=(i,si)=>{
    const ex=day.exercises[i];const e=logData[ex.name];
    const wasDone=e.sets[si].done;
    const sets=e.sets.map((s,k)=>k===si?{...s,done:!wasDone}:s);
    setLogData(d=>({...d,[ex.name]:{...e,sets}}));
    if(wasDone)return;
    const allDone=sets.every(s=>s.done);
    const prev=i>0?day.exercises[i-1]:null;
    const isFirstOfPair=!!e.superset&&i<total-1;
    const isSecondOfPair=!!(prev&&logData[prev.name]?.superset);
    const eff=exEffective(ex,e);
    const restSecs=isCompound(eff)?150:90;
    const others=day.exercises.filter((x,k)=>k!==i&&!exDone(logData[x.name])).length;
    if(isFirstOfPair){
      // superserie: passa subito al secondo esercizio, niente recupero
      if(mode==="focus")setFocus(i+1);
    }else{
      if(!allDone||others>0)setRestTrigger({secs:restSecs,id:Date.now()});
      if(mode==="focus"){
        if(isSecondOfPair&&!exDone({...logData[prev.name]}))setFocus(i-1);
        else if(allDone){const n=nextUndone(i);if(n>=0)setFocus(n);}
      }
    }
    if(allDone&&mode==="lista")setOpenEx(o=>({...o,[ex.name]:false}));
  };

  const addSet=(name)=>upd(name,e=>{const l=e.sets[e.sets.length-1]||{w:"",r:""};return{...e,sets:[...e.sets,{w:l.w,r:l.r,rir:null,done:false}]};});
  const removeSet=(name)=>upd(name,e=>e.sets.length>1?{...e,sets:e.sets.slice(0,-1)}:e);

  const substitute=(ex,alt)=>{
    const eff={...ex,name:alt};
    const base=initExercise(eff,sessions,day.name);
    upd(ex.name,e=>({...e,alt,sets:Array.from({length:Math.max(1,e.sets.length)},(_,k)=>base.sets[k]||base.sets[0])}));
    setSubFor(null);setSubText("");
  };
  const resetOriginal=(ex)=>{const base=initExercise(ex,sessions,day.name);upd(ex.name,e=>({...e,alt:undefined,sets:base.sets}));setSubFor(null);};

  const btnSm={background:"none",border:`1px solid ${C.border2}`,borderRadius:8,color:C.text2,fontSize:12,padding:"6px 10px",cursor:"pointer",fontFamily:"inherit"};
  const rirCol=r=>r==null?C.text3:r===0?"#ef4444":r===1?"#f97316":r===2?"#10b981":"#3b82f6";

  const ExerciseCard=({ex,i,big})=>{
    const e=logData[ex.name]||{sets:[]};
    const eff=exEffective(ex,e);
    const sg=getSmartSuggestion(eff,sessions,day.name);
    const last=lastPerformance(eff.name,sessions);
    const pr=prevRec[eff.name];
    const maxW=Math.max(0,...e.sets.map(s=>numv(s.w)));
    const isNewPR=maxW>0&&pr&&maxW>pr.weight&&e.sets.some(s=>s.done&&numv(s.w)===maxW);
    const isFirstOfMuscle=i===day.exercises.findIndex(x=>x.muscle===ex.muscle);
    const workW=numv(e.sets[0]?.w);
    const warm=isFirstOfMuscle&&workW>=20?[[0.5,10],[0.7,5]].map(([p,r])=>({w:r25(workW*p),r})):[];
    const prev=i>0?day.exercises[i-1]:null;
    const pairedWithPrev=!!(prev&&logData[prev.name]?.superset);
    const collapsed=mode==="lista"&&exDone(e)&&!openEx[ex.name];
    const fs=big?1.15:1;
    if(collapsed){
      const doneSets=e.sets.filter(s=>s.done);
      return(
        <div onClick={()=>setOpenEx(o=>({...o,[ex.name]:true}))} style={{...S.card,padding:"12px 14px",display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,cursor:"pointer",opacity:e.skip?0.55:1,borderLeft:`3px solid ${e.skip?C.border2:"#10b981"}`}}>
          <span style={{fontSize:14,fontWeight:700,color:C.text,minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{e.skip?"⏭":"✓"} {eff.name}</span>
          <span style={{fontSize:13,fontWeight:800,color:e.skip?C.text3:"#10b981",whiteSpace:"nowrap"}}>{e.skip?"saltato":doneSets.map(s=>`${numv(s.w)}×${s.r}`).join(" · ")}{isNewPR?" 🏆":""}</span>
        </div>
      );
    }
    return(
      <div style={{...S.card,borderLeft:`3px solid ${MUSCLE_COLORS[ex.muscle]||dayCol}`,...(pairedWithPrev?{marginTop:-6,borderTopLeftRadius:0,borderTopRightRadius:0}:{}),...(e.superset?{marginBottom:0,borderBottomLeftRadius:0,borderBottomRightRadius:0,borderBottom:`1px dashed ${C.border2}`}:{})}}>
        {/* Intestazione */}
        <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"flex-start",marginBottom:8}}>
          <div style={{minWidth:0}}>
            {(e.superset||pairedWithPrev)&&<p style={{margin:"0 0 2px",fontSize:11,fontWeight:800,color:"#8b5cf6"}}>⇅ SUPERSERIE {e.superset?"A":"B"}</p>}
            <p style={{margin:0,fontSize:17*fs,fontWeight:800,color:C.text,lineHeight:1.2}}>{eff.name}{isNewPR&&<span style={{fontSize:11,background:"#f59e0b",color:"#000",borderRadius:5,padding:"1px 6px",marginLeft:6}}>🏆 PR</span>}</p>
            <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap",marginTop:4}}>
              <span style={S.tag(ex.muscle)}>{ex.muscle}</span>
              <span style={{fontSize:12,color:C.text3}}>range {ex.minReps}–{ex.maxReps}</span>
              {pr&&<span style={{fontSize:12,color:C.text3}}>record {pr.weight}kg×{pr.reps}</span>}
              {e.alt&&<span style={{fontSize:11,color:"#8b5cf6"}}>al posto di {ex.name}</span>}
            </div>
          </div>
        </div>
        {sg&&(
          <div style={{background:sg.badge+"14",border:`1px solid ${sg.badge}33`,borderRadius:10,padding:"7px 10px",marginBottom:10,display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
            <div style={{minWidth:0}}>
              <p style={{margin:0,fontSize:11,fontWeight:800,color:sg.badge}}>{sg.action}</p>
              <p style={{margin:0,fontSize:12,color:C.text2}}>{sg.detail}</p>
            </div>
            <span style={{fontSize:16,fontWeight:900,color:sg.badge,whiteSpace:"nowrap"}}>{sg.nw}×{sg.nr}</span>
          </div>
        )}
        {!sg&&<p style={{margin:"0 0 10px",fontSize:12,color:C.text3}}>Prima volta: scegli un carico con cui arrivi a {ex.minReps}–{ex.maxReps} ripetizioni.</p>}

        {/* Riscaldamento */}
        {warm.length>0&&(
          <div style={{marginBottom:8}}>
            {warm.map((w,k)=>{const on=!!e.wu?.[k];return(
              <div key={k} style={{display:"flex",alignItems:"center",gap:8,padding:"4px 2px"}}>
                <span style={{fontSize:12,color:"#f59e0b",width:34}}>R{k+1}</span>
                <span style={{fontSize:13,color:on?C.text3:C.text2,flex:1,textDecoration:on?"line-through":"none"}}>Riscaldamento {w.w} kg × {w.r}</span>
                <button onClick={()=>upd(ex.name,x=>{const wu=[...(x.wu||[false,false])];wu[k]=!wu[k];return{...x,wu};})} style={{width:34,height:30,borderRadius:8,border:`1.5px solid ${on?"#f59e0b":C.border2}`,background:on?"#f59e0b":"transparent",color:on?"#000":C.text3,fontWeight:900,cursor:"pointer"}}>✓</button>
              </div>
            );})}
          </div>
        )}

        {/* Serie di lavoro */}
        <div style={{display:"grid",gridTemplateColumns:"30px 1fr 1fr 44px 40px",gap:6,alignItems:"center",fontSize:11,color:C.text3,padding:"0 2px 4px"}}>
          <span>Serie</span><span style={{textAlign:"center"}}>kg</span><span style={{textAlign:"center"}}>rip</span><span style={{textAlign:"center"}}>RIR</span><span/>
        </div>
        {e.sets.map((s,si)=>{
          const ls=last?.sets[si]||last?.sets[last.sets.length-1];
          const better=ls&&(numv(s.w)>ls.w||(numv(s.w)===ls.w&&parseInt(s.r)>ls.r));
          return(
            <div key={si} style={{marginBottom:6}}>
              <div style={{display:"grid",gridTemplateColumns:"30px 1fr 1fr 44px 40px",gap:6,alignItems:"center"}}>
                <span style={{fontSize:14,fontWeight:800,color:s.done?"#10b981":C.text2}}>{si+1}</span>
                <input type="number" inputMode="decimal" value={s.w} onChange={ev=>setSet(ex.name,si,{w:ev.target.value})}
                  style={{...S.inp,padding:"9px 2px",fontSize:17*fs,fontWeight:800,textAlign:"center",background:s.done?"#10b98114":C.bg3,borderColor:s.done?"#10b98155":C.border2}}/>
                <input type="number" inputMode="numeric" value={s.r} onChange={ev=>setSet(ex.name,si,{r:ev.target.value})}
                  style={{...S.inp,padding:"9px 2px",fontSize:17*fs,fontWeight:800,textAlign:"center",background:s.done?"#10b98114":C.bg3,borderColor:s.done?"#10b98155":C.border2}}/>
                <button onClick={()=>setSet(ex.name,si,{rir:s.rir==null?2:s.rir===0?null:s.rir-1})} title="Ripetizioni che avevi ancora in serbatoio"
                  style={{height:40,borderRadius:8,border:`1px solid ${s.rir==null?C.border2:rirCol(s.rir)}`,background:s.rir==null?"transparent":rirCol(s.rir)+"22",color:rirCol(s.rir),fontSize:13,fontWeight:800,cursor:"pointer",fontFamily:"inherit"}}>{s.rir==null?"–":s.rir>=3?"3+":s.rir}</button>
                <button aria-label={`Serie ${si+1} fatta`} onClick={()=>checkSet(i,si)}
                  style={{height:40,borderRadius:10,border:`1.5px solid ${s.done?"#10b981":C.border2}`,background:s.done?"#10b981":"transparent",color:s.done?"#fff":C.text3,fontSize:17,fontWeight:900,cursor:"pointer"}}>✓</button>
              </div>
              {ls&&<p style={{margin:"2px 0 0 36px",fontSize:11,color:better?"#10b981":C.text3}}>ultima volta: {ls.w}kg × {ls.r}{better?" · stai migliorando":""}</p>}
            </div>
          );
        })}
        <div style={{display:"flex",gap:6,flexWrap:"wrap",margin:"8px 0 10px"}}>
          <button style={btnSm} onClick={()=>addSet(ex.name)}>+ serie</button>
          <button style={btnSm} onClick={()=>removeSet(ex.name)}>− serie</button>
          <button style={btnSm} onClick={()=>{const w=prompt("Carico per tutte le serie non fatte (kg)",e.sets.find(s=>!s.done)?.w||"");if(w!=null)setAll(ex.name,"w",w);}}>kg a tutte</button>
          <button style={btnSm} onClick={()=>setSubFor(subFor===ex.name?null:ex.name)}>⇄ Cambia</button>
          {i<total-1&&!pairedWithPrev&&<button style={{...btnSm,color:e.superset?"#8b5cf6":C.text2,borderColor:e.superset?"#8b5cf6":C.border2}} onClick={()=>upd(ex.name,x=>({...x,superset:!x.superset}))}>⇅ Superserie</button>}
          <button style={btnSm} onClick={()=>upd(ex.name,x=>({...x,_note:!x._note}))}>📝</button>
        </div>
        {subFor===ex.name&&(
          <div style={{background:C.bg3,borderRadius:10,padding:10,marginBottom:10}}>
            <p style={{margin:"0 0 8px",fontSize:12,color:C.text2}}>Macchina occupata? Scegli un'alternativa: lo storico resta separato.</p>
            <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:8}}>
              {altCandidates(ex,sessions).map(n=><button key={n} style={{...btnSm,fontSize:12}} onClick={()=>substitute(ex,n)}>{n}</button>)}
            </div>
            <div style={{display:"flex",gap:6}}>
              <input style={{...S.inp,flex:1,padding:"9px 10px",fontSize:14}} placeholder="Altro esercizio…" value={subText} onChange={ev=>setSubText(ev.target.value)}/>
              <button style={{...S.btn("red"),padding:"0 14px"}} onClick={()=>subText.trim()&&substitute(ex,subText.trim())}>OK</button>
            </div>
            {e.alt&&<button style={{...btnSm,marginTop:8}} onClick={()=>resetOriginal(ex)}>↺ Torna a {ex.name}</button>}
          </div>
        )}
        {(e._note||e.note)&&<input style={{...S.inp,fontSize:14,padding:"9px 10px",marginBottom:10}} placeholder="Note esercizio…" value={e.note||""} onChange={ev=>upd(ex.name,x=>({...x,note:ev.target.value}))}/>}
        <div style={{display:"grid",gridTemplateColumns:"1fr 2fr",gap:8}}>
          <button style={{...S.btn("ghost"),padding:12,fontSize:12}} onClick={()=>{upd(ex.name,x=>({...x,skip:!x.skip}));if(mode==="focus"){const n=nextUndone(i);if(n>=0)setFocus(n);}}}>{e.skip?"RIPRENDI":"SALTA"}</button>
          <button style={{...S.btn("red"),padding:12,fontSize:13,background:"#10b981"}} onClick={()=>{
            upd(ex.name,x=>({...x,skip:false,sets:x.sets.map(s=>({...s,done:true}))}));
            setOpenEx(o=>({...o,[ex.name]:false}));
            if(mode==="focus"){const n=nextUndone(i);if(n>=0)setFocus(n);}
          }}>✓ TUTTE FATTE</button>
        </div>
      </div>
    );
  };

  const fEx=day.exercises[focus]||day.exercises[0];
  return(
    <div style={S.app}>{Toast}{PRBanner}
      <header style={{...S.hdr,borderBottomColor:dayCol}}>
        <div style={{minWidth:0}}><h1 style={{...S.logo,color:dayCol,fontSize:18,letterSpacing:1}}>{day.name}</h1><p style={{margin:0,fontSize:12,color:C.text3}}>{doneCount}/{total} esercizi{skipCount?` · ${skipCount} saltati`:""}</p></div>
        <div style={{display:"flex",gap:10,alignItems:"center"}}>
          {workoutStart&&<WorkoutClock startTime={workoutStart} C={C}/>}
          <button style={S.btn("ghost")} onClick={onExit}>✕</button>
        </div>
      </header>
      <div style={{height:4,background:C.bg4}}><div style={{height:"100%",width:`${total?((doneCount+skipCount)/total)*100:0}%`,background:dayCol,transition:"width 0.4s"}}/></div>
      <RestTimer C={C} S={S} sticky={true} trigger={restTrigger}/>
      <div style={S.wrap}>
        <div style={{display:"flex",gap:4,marginBottom:12,background:C.bg3,borderRadius:12,padding:4}}>
          {[["lista","☰ Lista"],["focus","◉ Focus"]].map(([k,l])=>(
            <button key={k} onClick={()=>setMode2(k)} style={{flex:1,padding:"9px 4px",borderRadius:9,border:"none",background:mode===k?C.bg2:"transparent",color:mode===k?C.text:C.text3,fontSize:14,fontWeight:mode===k?800:500,cursor:"pointer",fontFamily:"inherit"}}>{l}</button>
          ))}
        </div>
        {mode==="lista"?day.exercises.map((ex,i)=><React.Fragment key={ex.name}>{ExerciseCard({ex,i,big:false})}</React.Fragment>):(
          <div>
            <div style={{display:"flex",gap:5,justifyContent:"center",marginBottom:10,flexWrap:"wrap"}}>
              {day.exercises.map((ex,i)=>{const e=logData[ex.name];const st=e?.skip?C.text4:exDone(e)?"#10b981":i===focus?dayCol:C.border2;return(
                <button key={ex.name} aria-label={ex.name} onClick={()=>setFocus(i)} style={{width:i===focus?26:12,height:12,borderRadius:6,border:"none",background:st,cursor:"pointer",transition:"all 0.2s"}}/>
              );})}
            </div>
            {ExerciseCard({ex:fEx,i:focus,big:true})}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:10}}>
              <button style={{...S.btn("ghost"),padding:14,fontSize:13}} disabled={focus===0} onClick={()=>setFocus(f=>Math.max(0,f-1))}>‹ Precedente</button>
              <button style={{...S.btn("ghost"),padding:14,fontSize:13}} disabled={focus===total-1} onClick={()=>setFocus(f=>Math.min(total-1,f+1))}>Successivo ›</button>
            </div>
            {focus<total-1&&<p style={{margin:"0 0 10px",fontSize:12,color:C.text3,textAlign:"center"}}>Dopo: {exEffective(day.exercises[focus+1],logData[day.exercises[focus+1].name]).name}</p>}
          </div>
        )}
        <button style={{...S.btn("red"),width:"100%",padding:16,fontSize:14,marginTop:4,background:doneCount+skipCount>=total?"linear-gradient(135deg,#ef4444,#dc2626)":C.acc}} onClick={onFinish}>
          🏁 TERMINA ALLENAMENTO
        </button>
        <p style={{margin:"8px 0 0",fontSize:12,color:C.text3,textAlign:"center",lineHeight:1.5}}>Spunta ogni serie: il recupero parte da solo. RIR = ripetizioni che avevi ancora (tocca per cambiarlo), facoltativo.</p>
      </div>
      {TabBarEl}
    </div>
  );
}
