// ══════════════════════════════════════════════
// ── PIANO: fasi, target del giorno, obiettivi ──
// ══════════════════════════════════════════════
const PLAN_KEY="il_plan", DAYINFO_KEY="il_dayinfo", DRAFT_KEY="il_workout_draft", MEALS_KEY="il_meals", LAST_BACKUP_KEY="il_last_backup";
const WEEKDAY_SHORT=["Dom","Lun","Mar","Mer","Gio","Ven","Sab"];

// Piano Bulk → Cut 2026-27. Le kcal sono "base" per tipo di giornata;
// nei giorni di università (circa 4 km a piedi) si aggiunge uniBonus.
const DEFAULT_PLAN={
  version:1,
  name:"Bulk → Cut 2026-27",
  goalDate:"2027-05-16",
  goalText:"Addominali visibili con buona luce (~12–13%)",
  phases:[
    {id:"bulk",name:"Bulk leggero",type:"surplus",start:"2026-12-09",end:"2027-01-31",rate:0.2,
      kcal:{rest:2250,gym:2450,sport:2600,gymSport:2750},uniBonus:150,protein:130,fat:[65,70],
      note:"+0,15–0,35 kg a settimana. Obiettivo: superare i carichi di giugno."},
    {id:"cut",name:"Cut",type:"deficit",start:"2027-02-01",end:"2027-05-16",rate:-0.3,
      kcal:{rest:1750,gym:1900,sport:2050,gymSport:2200},uniBonus:150,protein:140,fat:[55,60],
      note:"−0,2/0,45 kg a settimana mantenendo i carichi."}
  ],
  // Periodi speciali dentro le fasi
  windows:[
    {id:"deload",name:"Settimana di scarico",start:"2026-12-22",end:"2026-12-28",training:"Metà delle serie, stessi carichi"},
    {id:"feste",name:"Pausa feste",start:"2026-12-22",end:"2027-01-06",noUni:true,noSport:true},
    {id:"pausa",name:"Pausa dal deficit",start:"2027-03-22",end:"2027-03-28",
      kcal:{rest:2150,gym:2350,sport:2500,gymSport:2650},note:"7 giorni a mantenimento"}
  ],
  // Settimana tipo: 1=lun … 0=dom
  schedule:{gymDays:[1,3,5],uniDays:[1,2,3,4,5],sportDays:[2,4],sportName:"Tennis"},
  // Tappe del peso (media settimanale)
  weightCheckpoints:[
    {date:"2026-12-09",w:63.5,label:"Partenza"},
    {date:"2027-01-31",w:65.25,label:"Fine bulk"},
    {date:"2027-03-15",w:63.5,label:"Metà cut"},
    {date:"2027-05-16",w:61.25,label:"Obiettivo"}
  ],
  checks:["2026-12-23","2027-01-06","2027-01-20","2027-01-31","2027-03-15","2027-04-18","2027-05-16"],
  // Obiettivi di forza (carico × ripetizioni)
  strength:{
    "Panca inclinata con manubri":{start:[18,7],jan:[20,8],may:[20,7]},
    "Chest press":{start:[60,7],jan:[62.5,8],may:[60,9]},
    "Shoulder press":{start:[40,6],jan:[45,8],may:[42.5,8]},
    "Trazioni":{start:[0,7],jan:[0,10],may:[0,10]},
    "Rematore macchinario":{start:[50,10],jan:[55,10],may:[55,8]},
    "Lat machine":{start:[50,11],jan:[55,10],may:[55,8]},
    "Pulley":{start:[50,8],jan:[55,9],may:[55,8]},
    "Alzate laterali al cavo":{start:[7,12],jan:[8,12],may:[8,12]},
    "Alzate laterali":{start:[8.5,12],jan:[8.5,15],may:[8.5,12]},
    "Curl bayesian":{start:[9.5,10],jan:[11,10],may:[11,8]},
    "Curl al cavo":{start:[20,12],jan:[22.5,10],may:[22.5,8]},
    "Curl martello":{start:[16,11],jan:[18,10],may:[18,8]},
    "Estensioni tricipiti al cavo":{start:[14.5,9],jan:[16,12],may:[16,10]},
    "Push down":{start:[18,12],jan:[20,10],may:[20,8]},
    "Tricipiti cavo":{start:[17.5,11],jan:[20,10],may:[20,8]},
    "Hack squat":{start:[50,10],jan:[55,10],may:[55,8]},
    "Leg press":{start:[125,10],jan:[140,10],may:[135,10]},
    "Leg curl":{start:[55,10],jan:[60,10],may:[60,8]},
    "Leg extension":{start:[55,9],jan:[55,12],may:[55,10]}
  }
};

function loadPlan(){
  const p=db(PLAN_KEY);
  if(p&&p.version===DEFAULT_PLAN.version&&Array.isArray(p.phases))return p;
  return DEFAULT_PLAN;
}
function savePlan(p){db(PLAN_KEY,p);}
function loadDayInfo(){return db(DAYINFO_KEY)||{};}
function setDayOverride(date,key,val){
  const all=loadDayInfo();
  const cur={...(all[date]||{})};
  if(val===null||val===undefined)delete cur[key];else cur[key]=val;
  if(Object.keys(cur).length)all[date]=cur;else delete all[date];
  db(DAYINFO_KEY,all);
}

function addDaysISO(iso,n){const d=dateFromISO(iso);d.setDate(d.getDate()+n);return localISO(d);}
function daysBetween(a,b){return Math.round((dateFromISO(b)-dateFromISO(a))/86400000);}
function fmtDateIT(iso){const d=dateFromISO(iso);return d.toLocaleDateString("it-IT",{day:"numeric",month:"short"});}
function mondayOf(iso){const d=dateFromISO(iso);const dow=d.getDay()||7;d.setDate(d.getDate()-dow+1);return localISO(d);}

function getPhase(plan,date){
  const ph=plan.phases.find(p=>date>=p.start&&date<=p.end);
  if(ph)return ph;
  if(date<plan.phases[0].start)return null;
  return null;
}
function getWindows(plan,date){return (plan.windows||[]).filter(w=>date>=w.start&&date<=w.end);}

const SPORT_TYPES=["Tennis","Calcetto","Padel","Corsa","Nuoto","Ciclismo","HIIT"];

// Ricava il tipo di giornata: palestra, uni, sport (logati > override > settimana tipo)
function getDayType(plan,date,sessions,actEntries){
  const dow=dateFromISO(date).getDay();
  const win=getWindows(plan,date);
  const ov=loadDayInfo()[date]||{};
  const sch=plan.schedule||{};
  const logGym=(sessions||[]).some(s=>s.date===date);
  const acts=(actEntries||{})[date]||[];
  const logSport=acts.some(a=>SPORT_TYPES.includes(a.type));
  const plannedGym=(sch.gymDays||[]).includes(dow);
  const plannedUni=(sch.uniDays||[]).includes(dow)&&!win.some(w=>w.noUni);
  const plannedSport=(sch.sportDays||[]).includes(dow)&&!win.some(w=>w.noSport);
  const isPast=date<todayISO();
  const gym=ov.gym!=null?ov.gym:(logGym||(!isPast&&plannedGym));
  const sport=ov.sport!=null?ov.sport:(logSport||(!isPast&&plannedSport));
  const uni=ov.uni!=null?ov.uni:plannedUni;
  return{gym,sport,uni,plannedGym,plannedSport,plannedUni,logGym,logSport,overrides:ov};
}

function dayTypeLabel(t){
  const parts=[];
  if(t.gym)parts.push("palestra");
  if(t.sport)parts.push("sport");
  if(!t.gym&&!t.sport)parts.push("riposo");
  if(t.uni)parts.push("uni");
  return parts.join(" + ");
}

// Target del giorno
function getDayTarget(plan,date,sessions,actEntries){
  const phase=getPhase(plan,date);
  if(!phase)return null;
  const t=getDayType(plan,date,sessions,actEntries);
  const win=getWindows(plan,date).find(w=>w.kcal);
  const table=win?.kcal||phase.kcal;
  const key=t.gym&&t.sport?"gymSport":t.gym?"gym":t.sport?"sport":"rest";
  const kcal=table[key]+(t.uni?(phase.uniBonus||0):0);
  const protein=phase.protein;
  const fatMid=Math.round((phase.fat[0]+phase.fat[1])/2);
  const carb=Math.max(0,Math.round((kcal-protein*4-fatMid*9)/4));
  return{kcal,protein,fat:phase.fat,fatMid,carb,phase,type:t,label:dayTypeLabel(t),window:win||null};
}

function phaseProgress(plan,date){
  const ph=getPhase(plan,date);
  if(!ph)return null;
  const total=daysBetween(ph.start,ph.end)+1;
  const done=Math.min(total,Math.max(0,daysBetween(ph.start,date)+1));
  const week=Math.floor((done-1)/7)+1, weeks=Math.ceil(total/7);
  return{phase:ph,total,done,pct:done/total,week,weeks,daysLeft:total-done};
}

// Peso obiettivo per una data (interpolazione lineare tra le tappe)
function targetWeightFor(plan,date){
  const cp=plan.weightCheckpoints||[];
  if(!cp.length)return null;
  if(date<=cp[0].date)return cp[0].w;
  for(let i=0;i<cp.length-1;i++){
    const a=cp[i],b=cp[i+1];
    if(date>=a.date&&date<=b.date){
      const f=daysBetween(a.date,date)/Math.max(1,daysBetween(a.date,b.date));
      return Math.round((a.w+(b.w-a.w)*f)*10)/10;
    }
  }
  return cp[cp.length-1].w;
}

// Medie di peso su finestre di 7 giorni
function weightAvg(bwEntries,endISO,days=7){
  const start=addDaysISO(endISO,-(days-1));
  const xs=(bwEntries||[]).filter(e=>e.date>=start&&e.date<=endISO&&e.w>0).map(e=>e.w);
  if(!xs.length)return null;
  return{avg:Math.round(xs.reduce((a,b)=>a+b,0)/xs.length*100)/100,n:xs.length};
}

// Consiglio di aggiustamento secondo le regole del piano
function getAdjustmentAdvice(plan,date,bwEntries){
  const ph=getPhase(plan,date);
  if(!ph)return null;
  const cur=weightAvg(bwEntries,date,7);
  const prev=weightAvg(bwEntries,addDaysISO(date,-7),7);
  const prev2=weightAvg(bwEntries,addDaysISO(date,-14),7);
  if(!cur)return{status:"dati",msg:"Nessuna pesata negli ultimi 7 giorni: pesati almeno 3 mattine a settimana.",cur,prev};
  if(!prev)return{status:"dati",msg:`Media di questa settimana: ${cur.avg.toFixed(1)} kg. Per il confronto serve anche la media della settimana prima (pesati almeno 3 mattine a settimana).`,cur,prev};
  const weekly=prev2?(cur.avg-prev2.avg)/2:(cur.avg-prev.avg);
  const w=Math.round(weekly*100)/100;
  let status="ok",msg;
  if(daysBetween(ph.start,date)<10){
    return{status:"presto",rate:w,cur,prev,msg:"Prime settimane: le variazioni sono soprattutto acqua e glicogeno. Il primo controllo vale dopo 2 settimane."};
  }
  if(ph.type==="surplus"){
    if(w<0.1){status="su";msg="Sali meno di 0,1 kg a settimana: +150 kcal su tutti i tipi di giornata.";}
    else if(w>0.35){status="giu";msg="Sali più di 0,35 kg a settimana: −150 kcal.";}
    else msg="Ritmo giusto (+0,15–0,35 kg/sett): non cambiare niente.";
  }else{
    if(w>-0.15){status="giu";msg="Scendi meno di 0,15 kg a settimana: −150 kcal (togli carboidrati nei giorni di riposo).";}
    else if(w<-0.5){status="su";msg="Scendi più di 0,5 kg a settimana: +150 kcal di carboidrati.";}
    else msg="Ritmo giusto (−0,2/0,45 kg/sett): non cambiare niente.";
  }
  return{status,rate:w,cur,prev,msg};
}

// Prossimo giorno di scheda in rotazione (dopo l'ultimo fatto)
function getNextProgramDay(program,sessions){
  if(!program?.days?.length)return null;
  const own=(sessions||[]).filter(s=>s.programId===program.id||program.days.some(d=>d.name===s.dayName));
  const last=own.length?own[own.length-1]:null;
  let idx=0;
  if(last){const li=program.days.findIndex(d=>d.name===last.dayName);idx=li>=0?(li+1)%program.days.length:0;}
  return{idx,day:program.days[idx],lastDate:last?.date||null};
}

// Obiettivo di forza: stima 1RM attuale vs obiettivo della tappa
function strengthStatus(plan,exName,sessions,date){
  const g=(plan.strength||{})[exName];
  if(!g)return null;
  const hist=(sessions||[]).flatMap(s=>(s.exercises||[]).filter(e=>e.name===exName&&e.reps>0).map(e=>({...e,date:s.date})));
  const recent=hist.filter(e=>e.date>=addDaysISO(date,-28));
  const best=(recent.length?recent:hist).reduce((b,e)=>{const o=e.weight*(1+e.reps/30);return !b||o>b.o?{o,e}:b;},null);
  const tgt=date<="2027-01-31"?g.jan:g.may;
  const e1=(w,r)=>w*(1+r/30);
  const isBW=tgt[0]===0;
  const cur=best?(isBW?best.e.reps:best.o):null;
  const target=isBW?tgt[1]:e1(tgt[0],tgt[1]);
  const start=isBW?g.start[1]:e1(g.start[0],g.start[1]);
  const pct=cur==null?0:Math.max(0,Math.min(1,(cur-start)/Math.max(0.01,target-start)));
  return{goal:g,target:tgt,best:best?.e||null,pct:cur>=target?1:pct,reached:cur!=null&&cur>=target,label:date<="2027-01-31"?"31 gen":"16 mag"};
}

// ── PROGRESSIONE (doppia progressione) ──
// Usa l'ultima volta che hai fatto l'esercizio (preferendo lo stesso giorno di scheda).
function getSmartSuggestion(ex,sessions,dayName){
  const st=ex.step||2.5;
  const all=(sessions||[]).flatMap(s=>(s.exercises||[]).filter(e=>e.name===ex.name&&e.reps>0).map(e=>({...e,date:s.date,dayName:s.dayName})));
  if(!all.length)return null;
  const sameDay=all.filter(e=>e.dayName===dayName);
  const lastAny=all[all.length-1];
  const lastSame=sameDay[sameDay.length-1];
  const last=lastSame&&daysBetween(lastSame.date,lastAny.date)<=21?lastSame:lastAny;
  const src=last===lastSame?sameDay:all;
  const prev=src.length>1?src[src.length-2]:null;
  const lw=last.weight||0,lr=last.reps,ls=last.score||3;
  // con le serie registrate una per una, si aumenta il carico solo se TUTTE arrivano in cima al range
  const lrMin=Array.isArray(last.setReps)&&last.setReps.length?Math.min(...last.setReps):lr;
  const round=v=>Math.round(v*100)/100;
  let nw=lw,nr=lr,action,badge,detail;
  if(ls>=5){nw=round(Math.max(0,lw-st));nr=ex.minReps;action="RIDUCI PESO";badge="#ef4444";detail=`troppo pesante: ${lw}→${nw}kg`;}
  else if(lrMin>=ex.maxReps){nw=round(lw+st);nr=ex.minReps;action="AUMENTA PESO";badge="#22c55e";detail=`range completato: ${lw}→${nw}kg`;}
  else if(lr<ex.minReps){
    if(prev&&prev.weight===lw&&prev.reps<ex.minReps){nw=round(Math.max(0,lw-st));nr=ex.minReps;action="TORNA INDIETRO";badge="#f97316";detail=`2 volte sotto ${ex.minReps} rip: ${lw}→${nw}kg`;}
    else{nr=ex.minReps;action="RAGGIUNGI IL RANGE";badge="#f59e0b";detail=`stesso carico, punta a ${ex.minReps} rip`;}
  }
  else if(lr>=ex.maxReps){nr=ex.maxReps;action="COMPLETA LE SERIE";badge="#10b981";detail=`tutte le serie a ${ex.maxReps} rip, poi sali di carico`;}
  else{nr=Math.min(ex.maxReps,lr+1);action="+1 RIPETIZIONE";badge="#10b981";detail=`${lr}→${nr} rip`;}
  return{nw,nr,action,badge,detail,lw,lr,ls,lastDate:last.date};
}

// ── REPORT ──
function buildPlanLines(plan,date,sessions,nutrEntries,actEntries){
  const tg=getDayTarget(plan,date,sessions,actEntries);
  if(!tg)return[];
  const n=(nutrEntries||{})[date];
  const lines=[`Fase: ${tg.phase.name} · giornata ${tg.label}`];
  let l=`Target: ${tg.kcal} kcal · P ${tg.protein}g`;
  if(n?.kcal){const d=n.kcal-tg.kcal;l+=` → fatto ${n.kcal} (${d>0?"+":""}${d})`;}
  lines.push(l);
  return lines;
}

function formatWeeklyReport(plan,endISO,sessions,nutrEntries,actEntries,bwEntries){
  const mon=mondayOf(endISO);
  const days=Array.from({length:7},(_,i)=>addDaysISO(mon,i)).filter(d=>d<=endISO);
  const L=[`Iron Log - Settimana ${fmtDateIT(mon)} → ${fmtDateIT(days[days.length-1])}`];
  const pp=phaseProgress(plan,endISO);
  if(pp)L.push(`Fase: ${pp.phase.name} · settimana ${pp.week}/${pp.weeks} · ${pp.daysLeft} giorni alla fine`);
  // Peso
  const cur=weightAvg(bwEntries,endISO,7),prev=weightAvg(bwEntries,addDaysISO(endISO,-7),7);
  const tw=targetWeightFor(plan,endISO);
  L.push("");
  if(cur)L.push(`Peso medio: ${cur.avg.toFixed(1)} kg (${cur.n} pesate)${prev?` · vs sett. prima ${cur.avg-prev.avg>=0?"+":""}${(cur.avg-prev.avg).toFixed(2)} kg`:""}${tw?` · target ${tw} kg`:""}`);
  else L.push("Peso medio: nessuna pesata");
  const ws=waistStatus(plan,bwEntries,endISO);
  if(ws.last)L.push(`Vita: ${ws.last.waist} cm (${fmtDateIT(ws.last.date)})${ws.first&&ws.first.date!==ws.last.date?` · ${ws.last.waist-ws.first.waist>=0?"+":""}${(ws.last.waist-ws.first.waist).toFixed(1)} cm dalla partenza`:""}`);
  // Calorie
  let inSum=0,tgSum=0,pSum=0,nDays=0;
  days.forEach(d=>{const n=(nutrEntries||{})[d];const t=getDayTarget(plan,d,sessions,actEntries);if(n?.kcal&&t){inSum+=n.kcal;tgSum+=t.kcal;pSum+=n.prot||0;nDays++;}});
  if(nDays){
    const avgIn=Math.round(inSum/nDays),avgT=Math.round(tgSum/nDays);
    L.push(`Calorie medie: ${avgIn} kcal vs target ${avgT} (${avgIn-avgT>=0?"+":""}${avgIn-avgT}) · ${nDays}/${days.length} giorni tracciati`);
    L.push(`Proteine medie: ${Math.round(pSum/nDays)} g`);
  }
  // Allenamenti
  const wk=(sessions||[]).filter(s=>s.date>=mon&&s.date<=endISO);
  const planned=days.filter(d=>(plan.schedule?.gymDays||[]).includes(dateFromISO(d).getDay())).length;
  L.push("");
  L.push(`Allenamenti: ${wk.length}/${planned||wk.length} (${wk.map(s=>s.dayName.replace(/[^\p{L}\p{N}+ ]/gu,"").trim()).join(", ")||"nessuno"})`);
  const sports=days.flatMap(d=>((actEntries||{})[d]||[]).map(a=>a.type));
  if(sports.length)L.push(`Attività extra: ${sports.join(", ")}`);
  // Progressi carichi
  const prog=[];
  wk.forEach(s=>(s.exercises||[]).forEach(e=>{
    const before=(sessions||[]).filter(x=>x.date<s.date).flatMap(x=>x.exercises.filter(y=>y.name===e.name));
    const p=before[before.length-1];
    if(p&&(e.weight>p.weight||(e.weight===p.weight&&e.reps>p.reps)))prog.push(`${e.name} ${p.weight}×${p.reps} → ${e.weight}×${e.reps}`);
  }));
  if(prog.length){L.push("Progressi:");prog.slice(0,8).forEach(x=>L.push(`- ${x}`));}
  try{
    const prog0=(typeof db==="function")?(db("il_programs")||[]).find(p=>p.id===db("il_active_program")):null;
    if(prog0){const rows=muscleVolumeRows(prog0,sessions,endISO).filter(r=>r.planned>0);L.push(`Serie per muscolo (7 gg): ${rows.map(r=>`${r.muscle} ${r.done}/${r.planned}`).join(" · ")}`);}
  }catch(_){}
  const adv=getAdjustmentAdvice(plan,endISO,bwEntries);
  if(adv?.msg){L.push("");L.push(`Indicazione: ${adv.msg}`);}
  L.push("");L.push("#IronLog");
  return L.join("\n");
}

// ── SCHEDA "PUNTI CARENTI" (aggiunta una sola volta) ──
const SCHEDA_V2_FLAG="il_mig_scheda_puntideboli_v1";
function buildWeakPointProgram(oldProgram){
  const old=oldProgram?.days||[];
  const stepOf=(name,def)=>{for(const d of old){const e=d.exercises.find(x=>x.name===name);if(e?.step)return e.step;}return def;};
  const dayMeta=(i,fallbackName,fallbackColor)=>({name:old[i]?.name||fallbackName,color:old[i]?.color||fallbackColor});
  const E=(muscle,name,sets,minReps,maxReps,defStep)=>({muscle,name,sets,minReps,maxReps,step:stepOf(name,defStep)});
  const now=todayISO();
  return{
    id:`scheda_${Date.now().toString(36)}_pd`,
    name:"BULK 26-27 · Punti carenti",
    createdAt:now,updatedAt:now,startedAt:now,endedAt:null,status:"active",
    days:[
      {...dayMeta(0,"UPPER","#f97316"),exercises:[
        E("Petto","Panca inclinata con manubri",3,6,10,2),
        E("Petto","Chest press",3,8,12,2.5),
        E("Schiena","Trazioni",3,6,10,0.5),
        E("Schiena","Rematore macchinario",3,8,12,2.5),
        E("Spalle","Alzate laterali al cavo",4,10,15,1),
        E("Schiena","Pullover al cavo",2,10,15,2.5),
        E("Bicipiti","Curl bayesian",3,8,12,1),
        E("Tricipiti","Estensioni tricipiti al cavo",3,8,12,1)
      ]},
      {...dayMeta(1,"FULL BODY","#3b82f6"),exercises:[
        E("Spalle","Alzate laterali",3,12,15,1),
        E("Gambe","Hack squat",3,6,10,2.5),
        E("Gambe","Leg curl",3,8,12,2.5),
        E("Petto","Panca inclinata bilanciere",2,6,10,2.5),
        E("Schiena","Lat machine",3,8,12,2),
        E("Spalle","Shoulder press",2,8,12,2.5),
        E("Bicipiti","Curl al cavo",2,10,12,2),
        E("Tricipiti","Push down",2,10,12,2)
      ]},
      {...dayMeta(2,"UPPER + LOWER","#10b981"),exercises:[
        E("Petto","Panca inclinata con manubri",4,8,12,2),
        E("Schiena","Pulley",3,8,12,2),
        E("Spalle","Alzate laterali",3,12,15,1),
        E("Bicipiti","Curl martello",2,10,12,2),
        E("Tricipiti","Tricipiti cavo",2,10,12,2),
        E("Gambe","Leg press",3,8,12,5),
        E("Gambe","Hack squat",2,8,12,2.5),
        E("Gambe","Leg curl",2,8,12,2.5),
        E("Gambe","Leg extension",2,10,15,2.5)
      ]}
    ]
  };
}

// Multiarticolari → recupero più lungo
function isCompound(ex){
  return ex.muscle==="Gambe"||/panca|press|trazioni|rematore|lat machine|pulley|squat|stacco|dip/i.test(ex.name);
}

// Applica ±kcal a tutta la fase che contiene la data (e lo registra)
function applyKcalAdjustment(plan,date,delta){
  const ph=getPhase(plan,date);
  if(!ph)return plan;
  const kcal={};Object.entries(ph.kcal).forEach(([k,v])=>kcal[k]=v+delta);
  return{...plan,phases:plan.phases.map(p=>p.id===ph.id?{...p,kcal}:p),
    adjustments:[...(plan.adjustments||[]),{date,phase:ph.id,delta}]};
}
function lastAdjustment(plan,phaseId){return (plan.adjustments||[]).filter(a=>a.phase===phaseId).slice(-1)[0]||null;}

const DEFAULT_MEALS=[
  {id:"shake",name:"Shake bulk",kcal:555,prot:46,carb:74,fat:10},
  {id:"whey",name:"Whey + latte",kcal:260,prot:39,carb:17,fat:6}
];
function loadMeals(){const m=db(MEALS_KEY);return Array.isArray(m)?m:DEFAULT_MEALS;}
function saveMeals(m){db(MEALS_KEY,m);}

// ── Volume per muscolo: serie fatte negli ultimi 7 giorni vs serie previste dalla scheda ──
const PRIORITY_MUSCLES=["Spalle","Petto","Bicipiti","Tricipiti","Schiena"];
function plannedSetsByMuscle(program){
  const out={};
  (program?.days||[]).forEach(d=>d.exercises.forEach(e=>{out[e.muscle]=(out[e.muscle]||0)+(e.sets||0);}));
  return out;
}
function doneSetsByMuscle(sessions,endISO,days=7){
  const start=addDaysISO(endISO,-(days-1));
  const out={};
  (sessions||[]).filter(s=>s.date>=start&&s.date<=endISO).forEach(s=>(s.exercises||[]).forEach(e=>{
    if(!(e.reps>0))return;
    out[e.muscle]=(out[e.muscle]||0)+(e.sets||1);
  }));
  return out;
}
function muscleVolumeRows(program,sessions,endISO){
  const plan=plannedSetsByMuscle(program),done=doneSetsByMuscle(sessions,endISO);
  const muscles=[...new Set([...Object.keys(plan),...Object.keys(done)])];
  return muscles.map(m=>({muscle:m,planned:plan[m]||0,done:done[m]||0,priority:PRIORITY_MUSCLES.includes(m)}))
    .sort((a,b)=>(b.priority-a.priority)||(b.planned-a.planned));
}

// ── Circonferenza vita ──
function waistStatus(plan,bwEntries,date){
  const xs=(bwEntries||[]).filter(e=>e.waist>0&&e.date<=date).sort((a,b)=>a.date.localeCompare(b.date));
  const start=plan.weightCheckpoints?.[0]?.date||"0000";
  const sincePlan=xs.filter(e=>e.date>=addDaysISO(start,-14));
  const first=sincePlan[0]||null, last=xs[xs.length-1]||null;
  const due=!last||daysBetween(last.date,date)>=14;
  return{first,last,due};
}
