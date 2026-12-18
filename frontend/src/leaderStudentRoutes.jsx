import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AssetHandoversPage, FoodHandoversPage, LeaderWasteLog } from './SignedHandoverPages.jsx';
import PortalLayout from './PortalLayout.jsx';
import { GateVerificationPage } from './operationalRoutes.jsx';
import AttendanceFaceScan from './AttendanceFaceScan.jsx';
import { useLanguage } from './localization.jsx';
const api=async(p,o={})=>{const h={...(o.headers||{})},t=localStorage.getItem('scms_token');if(t)h.Authorization='Bearer '+t;if(!(o.body instanceof FormData))h['Content-Type']='application/json';const r=await fetch(p,{...o,headers:h}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Request failed');return d};
const get=()=>JSON.parse(localStorage.getItem('scms_user')||'null');
function Guard({role,children}){const u=get();if(!u||!localStorage.getItem('scms_token'))return <Navigate to="/login" replace/>;if(u.must_change_password)return <Navigate to="/change-password" replace/>;if(role&&role!==u.role)return <Navigate to="/" replace/>;return children}
const Layout=PortalLayout;
const serverWorkstations=[
 ['gate_counter','Gate Counter (በር ላይ ተማሪ የሚቆጥሩ)',4],
 ['wot_server','Wot Server (ወጥ የሚያደርጉ)',4],
 ['injera_server','Injera Server (እንጀራ የሚያደርጉ)',4],
 ['serving_assistant','Serving Assistant (ወጥና እንጀራ የሚያደርጉትን የሚያግዙ)',8],
 ['plate_collector','Plate Collector (የተበላበትን ሳህን የሚመላልሱ)',4],
 ['dish_washer','Dish Washer (ሳህንና ዕቃ የሚያጥቡ)',8],
 ['clean_plate_presenter','Clean Plate Presenter (የታጠበውን ሳህን የሚያቀርቡ)',4],
];
const workstationLabel=value=>serverWorkstations.find(([key])=>key===value)?.[1]||value||'-';
const todayInAddis=()=>{
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{
  timeZone:'Africa/Addis_Ababa',year:'numeric',month:'2-digit',day:'2-digit'
 }).formatToParts(new Date()).filter(part=>part.type!=='literal').map(part=>[part.type,part.value]));
 return `${parts.year}-${parts.month}-${parts.day}`;
};

export function Leader(){const u=get();const links=[{to:'/leader',label:'Team Workers'},{to:'/leader/attendance',label:'Attendance'},{to:'/leader/asset-handovers',label:'Asset Handovers',children:[{to:'/leader/asset-handovers/assigned',label:'Assigned Assets'},{to:'/leader/asset-handovers/incoming',label:'Incoming Assets'},{to:'/leader/asset-handovers/history',label:'Asset History'}]},{to:'/leader/food-handovers',label:'Food Handovers',children:[{to:'/leader/food-handovers/incoming',label:'Incoming Food'},{to:'/leader/food-handovers/forward',label:'Forward Food'},{to:'/leader/food-handovers/history',label:'Food History'}]},{to:'/leader/damage',label:'Damage Reports'}];if(u.team_group==='server')links.push({to:'/leader/gate-verification',label:'One-Card Gate Verification'},{to:'/leader/waste',label:'Food Waste'});return <Guard role="team_leader"><Layout base="/leader" title={`Team Leader · ${u.team_group}`} links={links}><Routes><Route index element={<SimpleTeam/>}/><Route path="attendance" element={<Attendance/>}/><Route path="asset-handovers" element={<Navigate to="/leader/asset-handovers/assigned" replace/>}/><Route path="asset-handovers/assigned" element={<AssetHandoversPage view="assigned"/>}/><Route path="asset-handovers/incoming" element={<AssetHandoversPage view="incoming"/>}/><Route path="asset-handovers/history" element={<AssetHandoversPage view="history"/>}/><Route path="food-handovers" element={<Navigate to="/leader/food-handovers/incoming" replace/>}/><Route path="food-handovers/incoming" element={<FoodHandoversPage view="incoming"/>}/><Route path="food-handovers/forward" element={<FoodHandoversPage view="forward"/>}/><Route path="food-handovers/history" element={<FoodHandoversPage view="history"/>}/><Route path="handovers" element={<Navigate to="/leader/asset-handovers/assigned" replace/>}/><Route path="damage" element={<Damage/>}/><Route path="gate-verification" element={<GateVerificationPage/>}/><Route path="waste" element={<LeaderWasteLog/>}/></Routes></Layout></Guard>}
function CapacitySummary({workers,attendance=[]}) {
 const currentUser=get();
 if(currentUser.team_group!=='server')return null;
 const today=todayInAddis();
 const presentIds=new Set(attendance.filter(row=>row.work_date?.slice(0,10)===today&&['present','late'].includes(row.status)).map(row=>String(row.worker_id)));
 return <section className="card mb-5 p-5"><h2 className="mb-3 leading-tight tracking-tight text-base sm:text-lg lg:text-xl font-semibold">Server Team Capacity — 36 Workers</h2><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{serverWorkstations.map(([key,label,target])=>{
  const assigned=workers.filter(worker=>worker.workstation===key).length;
  const present=workers.filter(worker=>worker.workstation===key&&presentIds.has(String(worker.id))).length;
  const status=assigned>=target?'On target':`${target-assigned} needed`;
  return <div key={key} className={`rounded-xl border p-3 ${assigned>=target?'border-green-200 bg-green-50':'border-amber-200 bg-amber-50'}`}><p className="text-sm font-bold">{label}</p><p className="mt-2 text-lg font-black">{assigned} / {target} assigned</p><p className="text-sm">{present} present today · {status}</p></div>;
 })}</div></section>;
}
function SimpleTeam(){
 const[r,setR]=useState([]),[savingWorkerId,setSavingWorkerId]=useState(null);
 const currentUser=get();
 const roles={head_cooker:'Head Cooker',cooker:'Cooker',bread_maker:'Injera / Bread Maker',azegaj:'Azegaj (Preparer)',server:'Server',cleaner:'Cleaner',asset_guard:'Asset Guard'};
 useEffect(()=>{api('/api/workers').then(setR).catch(error=>alert(error.message))},[]);
 const updateWorkstation=async(worker,workstation)=>{
  setSavingWorkerId(worker.id);
  try{
   const updated=await api(`/api/leader/workers/${worker.id}/workstation`,{method:'PATCH',body:JSON.stringify({workstation:workstation||null})});
   setR(current=>current.map(row=>row.id===updated.id?updated:row));
  }catch(error){alert(error.message)}
  finally{setSavingWorkerId(null)}
 };
 const isServerTeam=currentUser.team_group==='server';
 return <>
  <h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">My Team</h1>
  <CapacitySummary workers={r}/>
  {isServerTeam&&<p className="mb-4 text-sm text-slate-600">Assign or rotate stations by selecting a workstation. Changes save immediately.</p>}
  <div className="card overflow-auto"><table className="table"><thead><tr><th>Name</th><th>Role</th><th>{isServerTeam?'Server Workstation':'Workstation / Sub-Role'}</th><th>Phone</th></tr></thead><tbody>
   {r.map(worker=><tr key={worker.id}>
    <td>{worker.full_name}</td>
    <td>{roles[worker.worker_role]||worker.worker_role}{worker.is_leader&&<span className="ml-2 rounded-full bg-blue-100 px-2 py-1 text-xs font-bold text-blue-700">Team Leader</span>}</td>
    <td>{isServerTeam
     ?<select className="field min-w-56" aria-label={`Server workstation for ${worker.full_name}`} value={worker.workstation||''} disabled={savingWorkerId===worker.id} onChange={event=>updateWorkstation(worker,event.target.value)}>
       <option value="">Unassigned</option>{serverWorkstations.map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select>
     :worker.team_group==='server'?workstationLabel(worker.workstation):'-'}
    </td>
    <td>{worker.phone||'-'}</td>
   </tr>)}
  </tbody></table></div>
 </>;
}
function Attendance(){
 const {t}=useLanguage();
 const[r,setR]=useState([]),[w,setW]=useState([]),[f,setF]=useState({worker_id:'',shift:'morning',status:'present'});
 const[faceOpen,setFaceOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const load=useCallback(async()=>{
  const [attendance,workers]=await Promise.all([api('/api/attendance'),api('/api/workers')]);
  setR(attendance);setW(workers);
 },[]);
 useEffect(()=>{load().catch(loadError=>setError(loadError.message))},[load]);
 const loadWorkers=useCallback(()=>api('/api/workers'),[]);
 const recordFaceAttendance=useCallback(async worker=>{
  setError('');setNotice('');
  const result=await api('/api/attendance',{method:'POST',body:JSON.stringify({
   worker_id:worker.id,shift:f.shift,attendance_mode:'face_scan'
  })});
  await load();
  setNotice(result.duplicate
   ?`${worker.full_name}: ${t('Attendance already recorded for this shift.')}`
   :`${worker.full_name}: ${t('Attendance recorded as')} ${t(result.status)}.`);
 },[f.shift,load,t]);
 const markAttendance=async event=>{
  event.preventDefault();setError('');setNotice('');setBusy(true);
  try{
   await api('/api/attendance',{method:'POST',body:JSON.stringify(f)});
   await load();
   setNotice(t('Attendance recorded.'));
  }catch(markError){setError(markError.message)}
  finally{setBusy(false)}
 };
 return <>
  <h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">{t('Daily Attendance')}</h1>
  <CapacitySummary workers={w} attendance={r}/>
  <form className="card mb-3 grid gap-3 p-5 md:grid-cols-5" onSubmit={markAttendance}>
   <select className="field" aria-label={t('Worker')} value={f.worker_id} onChange={event=>setF({...f,worker_id:event.target.value})}>
    <option value="">{t('Worker')}</option>{w.map(worker=><option value={worker.id} key={worker.id}>{worker.full_name}{worker.workstation?` · ${workstationLabel(worker.workstation)}`:''}</option>)}
   </select>
   <select className="field" aria-label={t('Shift')} value={f.shift} onChange={event=>setF({...f,shift:event.target.value})}>
    <option value="morning">{t('morning')}</option><option value="afternoon">{t('afternoon')}</option><option value="evening">{t('evening')}</option>
   </select>
   <select className="field" aria-label={t('Status')} value={f.status} onChange={event=>setF({...f,status:event.target.value})}>
    <option value="present">{t('present')}</option><option value="late">{t('late')}</option><option value="absent">{t('absent')}</option>
   </select>
   <button className="btn btn-primary" disabled={busy}>{busy?t('Saving...'):t('Mark Attendance')}</button>
   <button type="button" className="btn" aria-expanded={faceOpen} onClick={()=>setFaceOpen(open=>!open)}>
    {faceOpen?t('Close Face Scan'):t('Scan Face (Camera)')}
   </button>
  </form>
  {error&&<p role="alert" className="mb-3 text-sm font-semibold text-red-600">{t(error)}</p>}
  {notice&&<p role="status" className="mb-3 text-sm font-semibold text-green-700 dark:text-green-300">{notice}</p>}
  {faceOpen&&<AttendanceFaceScan loadWorkers={loadWorkers} onMatch={recordFaceAttendance} onClose={()=>setFaceOpen(false)} t={t}/>}
  <div className="card overflow-auto"><table className="table"><thead><tr><th>{t('Worker')}</th><th>{t('Workstation / Sub-Role')}</th><th>{t('Date')}</th><th>{t('Shift')}</th><th>{t('Status')}</th></tr></thead><tbody>
   {r.map(row=><tr key={row.id}><td>{row.full_name}</td><td>{row.team_group==='server'?workstationLabel(row.workstation):'-'}</td><td>{row.work_date?.slice(0,10)}</td><td>{t(row.shift)}</td><td>{t(row.status)}</td></tr>)}
  </tbody></table></div>
 </>;
}
function Handovers(){const[r,setR]=useState([]),[f,setF]=useState({item_name:'',quantity:'',unit:'kg',source_type:'azegaj',target_group:'cooker',handed_by:'',received_by:''});const load=()=>api('/api/handovers').then(setR);useEffect(()=>{load()},[]);return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Material Handovers</h1><form className="card mb-5 grid gap-3 p-5 md:grid-cols-3" onSubmit={async e=>{e.preventDefault();await api('/api/handovers',{method:'POST',body:JSON.stringify(f)});load()}}><input className="field" placeholder="Item" value={f.item_name} onChange={e=>setF({...f,item_name:e.target.value})}/><input type="number" className="field" placeholder="Quantity" value={f.quantity} onChange={e=>setF({...f,quantity:e.target.value})}/><select className="field" value={f.source_type} onChange={e=>setF({...f,source_type:e.target.value})}><option>azegaj</option><option>store</option></select><select className="field" value={f.target_group} onChange={e=>setF({...f,target_group:e.target.value})}><option>cooker</option><option>bread_maker</option><option>server</option></select><input className="field" placeholder="Handed by" value={f.handed_by} onChange={e=>setF({...f,handed_by:e.target.value})}/><input className="field" placeholder="Received by" value={f.received_by} onChange={e=>setF({...f,received_by:e.target.value})}/><button className="btn btn-primary">Log Handover</button></form><div className="card"><table className="table"><thead><tr><th>Item</th><th>Quantity</th><th>Source</th><th>Target</th></tr></thead><tbody>{r.map(x=><tr key={x.id}><td>{x.item_name}</td><td>{x.quantity} {x.unit}</td><td>{x.source_type}</td><td>{x.target_group}</td></tr>)}</tbody></table></div></>}
function Damage(){
 const[a,setA]=useState([]),[f,setF]=useState({asset_id:'',reason:'',notes:''}),[message,setMessage]=useState('');
 useEffect(()=>{api('/api/assets').then(setA).catch(e=>setMessage(e.message))},[]);
 const submit=async e=>{
  e.preventDefault();setMessage('');
  try{
   const d=new FormData();d.append('asset_id',f.asset_id);d.append('reason',f.reason);d.append('notes',f.notes);
   const p=document.querySelector('#damagePhoto')?.files[0];
   if(!p){setMessage('Photo evidence is required');return;}
   d.append('photo',p);await api('/api/damage-reports',{method:'POST',body:d});
   setMessage('Damage report submitted to the Manager.');setF({asset_id:'',reason:'',notes:''});
  }catch(e){setMessage(e.message)}
 };
 return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Submit Asset Damage Report</h1>
  <form className="card grid gap-3 p-5 md:grid-cols-2" onSubmit={submit}>
   <select required className="field" value={f.asset_id} onChange={e=>setF({...f,asset_id:e.target.value})}><option value="">Select Asset</option>{a.map(x=><option value={x.id} key={x.id}>{x.asset_name} · {x.serial_code} · {x.assigned_team||'unassigned'}</option>)}</select>
   <input id="damagePhoto" required className="field" type="file" accept="image/*"/>
   <textarea required className="field" placeholder="Damage reason" value={f.reason} onChange={e=>setF({...f,reason:e.target.value})}/>
   <textarea className="field" placeholder="Additional notes (optional)" value={f.notes} onChange={e=>setF({...f,notes:e.target.value})}/>
   <button className="btn btn-primary md:col-span-2">Submit Evidence</button>
  </form>{message&&<p className="mt-3 font-semibold">{message}</p>}</>;
}
function WasteLeader(){return <div className="card p-5">Use the server waste log workflow; team server leaders can submit through the <b>/checker/waste</b> access in an operational server session.</div>}
