// Calcoli del piano peso. Nessuna parte grafica qui: solo numeri, facili da ricontrollare.
// Consumo a riposo: Mifflin-St Jeor 1990. Attivita: livelli PAL EFSA 1,4 / 1,6 / 1,8.
// Minimi: 1200 kcal donne, 1500 uomini (linee guida AHA/ACC/TOS 2013).
const PIANO=(()=>{
  const KG=7700,CUT={l:300,m:500},UP=300,bmi=(w,h)=>w/((h/100)**2),r50=x=>Math.round(x/50)*50;
  const floor=P=>P.sex==='m'?1500:1200,age=P=>new Date().getFullYear()-P.by;
  const rest=(P,w)=>10*w+6.25*P.h-5*age(P)+(P.sex==='m'?5:-161);
  const spend=(P,w)=>rest(P,w)*P.act*(P.fix||1); // fix: correzione ricavata dai dati veri
  const mode=(w,t)=>Math.abs(w-t)<.5?'hold':t<w?'lose':'gain';
  const minKg=h=>Math.ceil(18.5*(h/100)**2*10)/10,maxKg=h=>Math.floor(25*(h/100)**2*10)/10;
  // controlli prima di accettare un piano: testo del problema oppure null
  const check=(P,w)=>{
    if(!(age(P)>=18))return'Questo piano è solo per adulti.';
    if(age(P)>=75)return'Dopo i 75 anni il piano va fatto con un medico.';
    if(bmi(w,P.h)<18.5)return'Il tuo peso è già sotto quello sano per la tua altezza: qui serve un medico, non un’app.';
    if(P.to<minKg(P.h))return`Obiettivo troppo basso: per la tua altezza il peso sano parte da ${String(minKg(P.h)).replace('.',',')} kg.`;
    if(P.to>w&&P.to>maxKg(P.h))return`Obiettivo troppo alto: per la tua altezza il peso sano arriva a ${String(maxKg(P.h)).replace('.',',')} kg.`;
    return null};
  const kcal=(P,w)=>{const s=spend(P,w),m=P.mode;return m==='hold'?r50(s):m==='gain'?r50(s+UP):Math.max(floor(P),r50(s-CUT[P.pace]))};
  // il consumo cala insieme al peso: per questo non e una linea retta
  const step=(P,w,k,e)=>w+(k-spend(P,w)*e)/KG;
  const err=P=>P.fix?.05:.1;
  const after=(P,w,k,days)=>[1+err(P),1-err(P)].map(e=>{let x=w;for(let i=0;i<days;i++)x=step(P,x,k,e);return x}).sort((a,b)=>a-b);
  const weeks=(P,w,k)=>[1+err(P),1-err(P)].map(e=>{let x=w;for(let i=1;i<=730;i++){x=step(P,x,k,e);if(P.mode==='lose'?x<=P.to:x>=P.to)return Math.ceil(i/7)}return null}).sort((a,b)=>(a??1e9)-(b??1e9));
  // confronto con i dati veri: kg=[{d giorno intero,v}], intake=[kcal dei giorni registrati], span=giorni coperti
  const real=(P,kg,intake,span)=>{
    if(kg.length<3||span<21||intake.length<span*.7)return null;
    const n=kg.length,mx=kg.reduce((a,x)=>a+x.d,0)/n,my=kg.reduce((a,x)=>a+x.v,0)/n;
    const sl=kg.reduce((a,x)=>a+(x.d-mx)*(x.v-my),0)/kg.reduce((a,x)=>a+(x.d-mx)**2,0),av=intake.reduce((a,b)=>a+b,0)/intake.length;
    const base=rest(P,my)*P.act,fix=(av-sl*KG)/base;return{av,perWeek:sl*7,fix,ok:fix>.75&&fix<1.25}};
  return{floor,spend,mode,check,kcal,after,weeks,real,minKg,CUT}})();
