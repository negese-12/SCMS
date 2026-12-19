import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Html5QrcodeScanner } from 'html5-qrcode';
import PortalLayout from './PortalLayout.jsx';
import FaceScan from './FaceScan.jsx';
import { useLanguage } from './localization.jsx';
const api=async(p,o={})=>{const h={...(o.headers||{})},t=localStorage.getItem('scms_token');if(t)h.Authorization='Bearer '+t;if(!(o.body instanceof FormData))h['Content-Type']='application/json';const r=await fetch(p,{...o,headers:h}),d=await r.json().catch(()=>({}));if(!r.ok){const error=new Error(d.message||d.error||'Request failed');error.data=d;throw error}return d};
const withoutStudentCampus=student=>{if(!student)return student;const result={...student};delete result.campus;return result};
const get=()=>JSON.parse(localStorage.getItem('scms_user')||'null');
function Guard({role,children}){const u=get();if(!u||!localStorage.getItem('scms_token'))return <Navigate to="/login" replace/>;if(u.must_change_password)return <Navigate to="/change-password" replace/>;if(role&&role!==u.role&&u.role!=='checker'&&!(role==='server'&&u.role==='team_leader'&&u.team_group==='server'))return <Navigate to="/" replace/>;return children}
const Layout=PortalLayout;
const Kpi=({items})=><div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">{items.map((x,i)=><div className="card p-5" key={x.label}><div className={`text-2xl font-black ${i%2?'text-amber-600 dark:text-amber-300':'text-indigo-800 dark:text-indigo-300'}`}>{x.value??'—'}</div><div className="text-sm text-slate-600">{x.label}</div></div>)}</div>;

export function GateVerificationPage(){
 const {t}=useLanguage();
 const[summary,setSummary]=useState({}),[studentId,setStudentId]=useState(''),[meal,setMeal]=useState('breakfast');
 const[scannerOpen,setScannerOpen]=useState(false),[faceOpen,setFaceOpen]=useState(false),[result,setResult]=useState(null),[busy,setBusy]=useState(false);
 const inputRef=useRef(null),busyRef=useRef(false);
 const loadSummary=useCallback(()=>api('/api/meal-summary').then(setSummary).catch(()=>{}),[]);
 const loadStudents=useCallback(()=>api('/api/students').then(students=>students.map(withoutStudentCampus)),[]);
 useEffect(()=>{loadSummary()},[loadSummary]);
 const verify=useCallback(async rawValue=>{
  const identifier=String(rawValue??studentId).trim();
  if(!identifier||busyRef.current)return;
  busyRef.current=true;setBusy(true);setResult(null);
  try{
   const response=await api('/api/checker/verify',{method:'POST',body:JSON.stringify({identifier,meal_type:meal})});
   setResult({allowed:true,message:response.message,student:withoutStudentCampus(response.student),todayDish:response.today_dish});
   await loadSummary();
  }catch(error){
   const data=error.data||{};
   setResult({allowed:false,message:data.message||error.message,student:withoutStudentCampus(data.student||null),todayDish:data.today_dish,inactiveReason:data.inactive_reason,inactiveNote:data.inactive_note});
  }finally{
   setStudentId('');setBusy(false);busyRef.current=false;
   window.requestAnimationFrame(()=>inputRef.current?.focus());
  }
 },[studentId,meal,loadSummary]);
 useEffect(()=>{
  if(!scannerOpen)return undefined;
  const scanner=new Html5QrcodeScanner('qr-reader',{fps:10,qrbox:250});
  scanner.render(text=>{
   setScannerOpen(false);
   verify(text);
  });
  return ()=>{scanner.clear().catch(()=>{})};
 },[scannerOpen,verify]);
 return <>
   <h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Gate Verification</h1>
   <Kpi items={[{label:'Total meals today',value:summary.total},{label:'Breakfast',value:summary.breakfast},{label:'Lunch',value:summary.lunch},{label:'Dinner',value:summary.dinner}]}/>
   <form className="card mb-5 grid gap-4 p-5" onSubmit={event=>{event.preventDefault();verify()}}>
    <label htmlFor="gate-identifier" className="font-bold">Tap One-Card (RFID) / Scan QR / Enter Student ID</label>
    <div className="flex flex-col gap-3 sm:flex-row">
     <input ref={inputRef} id="gate-identifier" className="field min-w-0 flex-1" autoFocus autoComplete="off" placeholder="Tap card, scan QR, or enter student ID" value={studentId} onChange={event=>setStudentId(event.target.value)}/>
     <button className="btn btn-primary" disabled={busy}>{busy?'Verifying...':'Verify / Enter'}</button>
     <button type="button" className="btn" aria-expanded={scannerOpen} onClick={()=>{setFaceOpen(false);setScannerOpen(open=>!open)}}>{scannerOpen?t('Close QR Scanner'):t('Webcam QR Scanner')}</button>
     <button type="button" className="btn" aria-expanded={faceOpen} onClick={()=>{setScannerOpen(false);setFaceOpen(open=>!open)}}>{faceOpen?t('Close Face Scan'):t('Face Scan')}</button>
    </div>
    <div className="flex flex-wrap items-center gap-3">
     <label htmlFor="gate-meal-period" className="text-sm font-semibold">Meal period</label>
     <select id="gate-meal-period" className="field max-w-xs" value={meal} onChange={event=>setMeal(event.target.value)}><option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option></select>
     <p className="text-sm text-slate-500">Card and barcode readers submit automatically when they send Enter.</p>
    </div>
   </form>
   {scannerOpen&&<div className="card mb-5 max-w-xl p-5"><div id="qr-reader"/></div>}
    {faceOpen&&<FaceScan loadStudents={loadStudents} onMatch={verify} busy={busy} t={t}/>}
   {result&&<section className={`overflow-hidden rounded-xl border-2 bg-white shadow-sm ${result.allowed?'border-green-600':'border-red-600'}`} aria-live="polite">
    <div className={`px-5 py-4 text-center text-xl font-black tracking-wide text-white ${result.allowed?'bg-green-600':'bg-red-600'}`}>{result.allowed?'GATE OPEN — ALLOWED':'GATE LOCKED — DENIED'}</div>
    <div className="p-5">
     <p className={`mb-4 text-center font-bold ${result.allowed?'text-green-800':'text-red-800'}`}>{result.message}</p>
     {!result.allowed&&result.inactiveReason!==undefined&&<p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-center font-semibold text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-100">Reason: {result.inactiveReason||'Not specified'}{result.inactiveNote?` — ${result.inactiveNote}`:''}</p>}
     {result.student?<div className="flex flex-wrap items-center gap-4">
      {result.student.photo_path?<img src={result.student.photo_path} alt={`${result.student.full_name} student photo`} className="h-24 w-24 rounded-full object-cover"/>:<div className="flex h-24 w-24 items-center justify-center rounded-full bg-slate-100 text-center text-xs text-slate-500">No photo</div>}
      <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
       <div><dt className="text-sm text-slate-500">Name</dt><dd className="font-bold">{result.student.full_name}</dd></div>
       <div><dt className="text-sm text-slate-500">Student ID</dt><dd className="font-bold">{result.student.student_id}</dd></div>
       <div><dt className="text-sm text-slate-500">Department</dt><dd className="font-bold">{result.student.department||'-'}</dd></div>
       {result.allowed&&<>
        <div><dt className="text-sm text-slate-500">Card / QR ID</dt><dd className="font-bold">{result.student.card_uid||result.student.qr_code||'-'}</dd></div>
        <div><dt className="text-sm text-slate-500">Meal</dt><dd className="font-bold capitalize">{meal}</dd></div>
        <div><dt className="text-sm text-slate-500">Today&apos;s dish</dt><dd className="font-bold">{result.todayDish||'No menu scheduled'}</dd></div>
       </>}
      </dl>
     </div>:<p className="text-center text-slate-600">No matching student record was found.</p>}
    </div>
   </section>}
  </>;
}

export function Checker(){
 return <Guard role="server"><Layout base="/checker" title="Gate One-Card Verification" links={[{to:'/checker',label:'Meal Verification'},{to:'/checker/waste',label:'Food Waste'}]}><Routes>
  <Route index element={<GateVerificationPage/>}/>
  <Route path="waste" element={<Waste/>}/>
 </Routes></Layout></Guard>;
}
function Waste(){const[r,setR]=useState([]),[f,setF]=useState({meal_type:'lunch',prepared_portions:0,served_portions:0,wasted_kg:0,notes:''});const load=()=>api('/api/waste').then(setR);useEffect(()=>{load()},[]);return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Food Waste</h1><form className="card mb-5 grid gap-3 p-5 md:grid-cols-5" onSubmit={async e=>{e.preventDefault();await api('/api/waste',{method:'POST',body:JSON.stringify(f)});load()}}><select className="field" value={f.meal_type} onChange={e=>setF({...f,meal_type:e.target.value})}><option>breakfast</option><option>lunch</option><option>dinner</option></select><input type="number" className="field" placeholder="Prepared" value={f.prepared_portions} onChange={e=>setF({...f,prepared_portions:e.target.value})}/><input type="number" className="field" placeholder="Served" value={f.served_portions} onChange={e=>setF({...f,served_portions:e.target.value})}/><input type="number" className="field" placeholder="Wasted kg" value={f.wasted_kg} onChange={e=>setF({...f,wasted_kg:e.target.value})}/><button className="btn btn-primary">Log Waste</button></form><div className="card"><table className="table"><thead><tr><th>Date</th><th>Meal</th><th>Prepared</th><th>Served</th><th>Wasted kg</th></tr></thead><tbody>{r.map(x=><tr key={x.id}><td>{x.log_date?.slice(0,10)}</td><td>{x.meal_type}</td><td>{x.prepared_portions}</td><td>{x.served_portions}</td><td>{x.wasted_kg}</td></tr>)}</tbody></table></div></>}
