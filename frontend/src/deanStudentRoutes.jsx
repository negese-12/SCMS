import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AssetHandoverHistoryPage, FoodHandoverHistoryPage } from './SignedHandoverPages.jsx';
import PortalLayout from './PortalLayout.jsx';
const api=async(p,o={})=>{const h={...(o.headers||{})},t=localStorage.getItem('scms_token');if(t)h.Authorization='Bearer '+t;if(!(o.body instanceof FormData))h['Content-Type']='application/json';const r=await fetch(p,{...o,headers:h}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Request failed');return d};
const get=()=>JSON.parse(localStorage.getItem('scms_user')||'null');
function Guard({role,children}){const u=get();if(!u||!localStorage.getItem('scms_token'))return <Navigate to="/login" replace/>;if(u.must_change_password)return <Navigate to="/change-password" replace/>;if(role&&role!==u.role)return <Navigate to="/" replace/>;return children}
const Layout=PortalLayout;
const Kpi=({items})=><div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">{items.map((x,i)=><div className="card p-5" key={x.label}><div className={`text-2xl font-black ${i%2?'text-amber-600 dark:text-amber-300':'text-indigo-800 dark:text-indigo-300'}`}>{x.value??'—'}</div><div className="text-sm text-slate-600">{x.label}</div></div>)}</div>;
export function Dean(){const[d,setD]=useState({});useEffect(()=>{api('/api/reports/summary').then(setD).catch(()=>{})},[]);return <Guard role="dean"><Layout base="/dean" title="Student Dean" links={[{to:'/dean',label:'Executive Oversight'},{to:'/dean/replacements',label:'Replacement Queue'},{to:'/dean/asset-handovers',label:'Asset Handover History'},{to:'/dean/food-handovers',label:'Food Handover History'},{to:'/dean/reports',label:'Printable Reports'}]}><Routes><Route index element={<><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Executive Oversight</h1><Kpi items={[{label:'Stock IN',value:d.stockIn},{label:'Stock OUT',value:d.stockOut},{label:'Cafe Students',value:d.cafeStudents},{label:'Served Today',value:d.servedToday},{label:'Absent Today',value:d.absentToday},{label:'Daily Waste',value:d.wasteToday},{label:'Signed Handovers',value:d.signedHandovers},{label:'Pending Handovers',value:d.pendingHandovers},{label:'Escalated Replacements',value:d.escalatedReplacements}]}/></>}/><Route path="replacements" element={<DeanReplacements/>}/><Route path="asset-handovers" element={<AssetHandoverHistoryPage/>}/><Route path="food-handovers" element={<FoodHandoverHistoryPage/>}/><Route path="chain-of-custody" element={<Navigate to="/dean/asset-handovers" replace/>}/><Route path="reports" element={<><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Printable Reports</h1><Kpi items={Object.entries(d).map(([label,value])=>({label,value}))}/><button className="btn btn-primary" onClick={()=>window.print()}>Print Report</button></>}/></Routes></Layout></Guard>}
function DeanReplacements(){
 const[requests,setRequests]=useState([]),[tab,setTab]=useState('pending'),[remarks,setRemarks]=useState({}),[error,setError]=useState(''),[busyId,setBusyId]=useState(null);
 const load=useCallback(()=>api('/api/dean/replacements').then(setRequests).catch(error=>setError(error.message)),[]);
 useEffect(()=>{load()},[load]);
 const pending=requests.filter(request=>['escalated_to_dean','out_of_stock'].includes(request.status));
 const history=requests.filter(request=>['dean_approved','rejected','purchased'].includes(request.status));
 const visible=tab==='pending'?pending:history;
 const action=async(request,decision)=>{
  setError('');setBusyId(request.id);
  try{
   await api(`/api/replacements/${request.id}/action`,{method:'POST',body:JSON.stringify({action:decision,notes:remarks[request.id]||''})});
   await load();
  }catch(error){setError(error.message)}
  finally{setBusyId(null)}
 };
 return <>
  <h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Replacement Queue</h1>
  <div role="tablist" aria-label="Replacement requests" className="mb-5 flex flex-wrap gap-2 border-b border-slate-200">
   <button role="tab" aria-selected={tab==='pending'} className={`rounded-t-lg px-4 py-3 font-semibold ${tab==='pending'?'bg-white text-[#0b64a0] shadow-sm dark:bg-slate-700 dark:text-slate-100':'text-slate-600 hover:bg-white'}`} onClick={()=>setTab('pending')}>Pending Dean Approval <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-sm">{pending.length}</span></button>
   <button role="tab" aria-selected={tab==='history'} className={`rounded-t-lg px-4 py-3 font-semibold ${tab==='history'?'bg-white text-[#0b64a0] shadow-sm dark:bg-slate-700 dark:text-slate-100':'text-slate-600 hover:bg-white'}`} onClick={()=>setTab('history')}>Reviewed History <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-sm">{history.length}</span></button>
  </div>
  {error&&<p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">{error}</p>}
  {visible.length===0
   ?<div className="card bg-white p-8 text-center text-slate-600">{tab==='pending'?'No escalated purchase or replacement requests waiting for Dean approval.':'No reviewed requests yet.'}</div>
   :<div className="grid gap-4">{visible.map(request=><article className="card bg-white p-5" key={request.id}>
    <div className="flex flex-wrap items-start justify-between gap-3">
     <div><h2 className="leading-tight tracking-tight text-base sm:text-lg lg:text-xl font-semibold">{request.asset_name} · {request.serial_code}</h2><p className="text-sm text-slate-500">{request.asset_number||'Asset'}{request.team_group?` · ${request.team_group}`:''}</p></div>
     <span className={`rounded-full px-3 py-1 text-sm font-bold ${['escalated_to_dean','out_of_stock'].includes(request.status)?'bg-amber-100 text-amber-800':'bg-slate-100 text-slate-700'}`}>{request.status.replaceAll('_',' ')}</span>
    </div>
    {request.photo_path&&<img src={request.photo_path} className="my-4 max-h-72 w-full max-w-xl rounded-lg object-contain object-left" alt={`Evidence for ${request.asset_name}`}/>}
    <div className="grid gap-3 sm:grid-cols-2">
     <div><h3 className="text-slate-600 leading-snug tracking-tight text-sm sm:text-base lg:text-lg font-semibold">Reason</h3><p className="whitespace-pre-wrap">{request.reason||'No reason provided.'}</p></div>
     <div><h3 className="text-slate-600 leading-snug tracking-tight text-sm sm:text-base lg:text-lg font-semibold">Store Notes</h3><p className="whitespace-pre-wrap">{request.store_notes||'No store notes.'}</p></div>
    </div>
    {request.dean_remarks&&<div className="mt-3"><h3 className="text-slate-600 leading-snug tracking-tight text-sm sm:text-base lg:text-lg font-semibold">Dean Remarks</h3><p className="whitespace-pre-wrap">{request.dean_remarks}</p></div>}
    {tab==='pending'&&<div className="mt-4">
     <label className="mb-2 block text-sm font-semibold" htmlFor={`dean-remarks-${request.id}`}>Remarks</label>
     <textarea id={`dean-remarks-${request.id}`} className="field" rows="3" value={remarks[request.id]||''} onChange={event=>setRemarks(current=>({...current,[request.id]:event.target.value}))} placeholder="Add remarks for this decision (optional)"/>
     <div className="mt-3 flex flex-wrap gap-2">
      <button className="btn btn-primary" disabled={busyId===request.id} onClick={()=>action(request,'approve')}>{busyId===request.id?'Saving...':'Approve Purchase'}</button>
      <button className="btn text-red-600" disabled={busyId===request.id} onClick={()=>action(request,'reject')}>Reject</button>
     </div>
    </div>}
   </article>)}</div>}
 </>;
}
export function Student(){return <Guard role="student"><Layout base="/student" title="Student Portal" links={[{to:'/student',label:"Today's Menu"},{to:'/student/feedback',label:'Meal Feedback'}]}><Routes><Route index element={<Menu/>}/><Route path="feedback" element={<Feedback/>}/></Routes></Layout></Guard>}
function Menu(){const[r,setR]=useState([]);useEffect(()=>{api('/api/public/menu').then(setR).catch(()=>{})},[]);return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Today's Ethiopian Cafeteria Menu</h1><div className="grid gap-4 md:grid-cols-3">{r.map(x=><div className="card p-6" key={x.id}><div className="text-sm font-bold capitalize text-[#0b7ec8]">{x.meal_type}</div><h3 className="mt-3 leading-snug tracking-tight text-sm sm:text-base lg:text-lg font-semibold">{x.dish_name}</h3><p className="text-sm text-slate-600">{x.description}</p></div>)}</div></>}
function Feedback(){const[f,setF]=useState({meal_type:'lunch',food_quality:5,food_quantity:5,worker_service:5,comment:''}),[msg,setMsg]=useState('');return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Meal Feedback</h1><form className="card max-w-xl space-y-3 p-6" onSubmit={async e=>{e.preventDefault();try{await api('/api/feedback',{method:'POST',body:JSON.stringify(f)});setMsg('Feedback submitted')}catch(e){setMsg(e.message)}}}><select className="field" value={f.meal_type} onChange={e=>setF({...f,meal_type:e.target.value})}><option>breakfast</option><option>lunch</option><option>dinner</option></select>{[['food_quality','Food Quality'],['food_quantity','Food Quantity'],['worker_service','Worker Service']].map(([k,label])=><label className="block" key={k}>{label}<select className="field" value={f[k]} onChange={e=>setF({...f,[k]:Number(e.target.value)})}>{[1,2,3,4,5].map(x=><option key={x} value={x}>{x} Stars</option>)}</select></label>)}<textarea className="field" rows="4" placeholder="Comment" value={f.comment} onChange={e=>setF({...f,comment:e.target.value})}/><button className="btn btn-primary">Submit Feedback</button>{msg&&<p className="font-bold">{msg}</p>}</form></>}
