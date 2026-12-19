import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AssetHandoverHistoryPage, FoodHandoverHistoryPage } from './SignedHandoverPages.jsx';
import PortalLayout from './PortalLayout.jsx';
import { useLanguage } from './localization.jsx';
const api=async(p,o={})=>{const h={...(o.headers||{})},t=localStorage.getItem('scms_token');if(t)h.Authorization='Bearer '+t;if(!(o.body instanceof FormData))h['Content-Type']='application/json';const r=await fetch(p,{...o,headers:h}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Request failed');return d};
const get=()=>JSON.parse(localStorage.getItem('scms_user')||'null');
function Guard({role,children}){const u=get();if(!u||!localStorage.getItem('scms_token'))return <Navigate to="/login" replace/>;if(u.must_change_password)return <Navigate to="/change-password" replace/>;if(role&&role!==u.role)return <Navigate to="/" replace/>;return children}
const Layout=PortalLayout;
const Kpi=({items})=><div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">{items.map((x,i)=><div className="card p-5" key={x.label}><div className={`text-2xl font-black ${i%2?'text-amber-600 dark:text-amber-300':'text-indigo-800 dark:text-indigo-300'}`}>{x.value??'—'}</div><div className="text-sm text-slate-600">{x.label}</div></div>)}</div>;
export function Dean(){const[d,setD]=useState({});useEffect(()=>{api('/api/reports/summary').then(setD).catch(()=>{})},[]);return <Guard role="dean"><Layout base="/dean" title="Student Dean" links={[{to:'/dean',label:'Executive Oversight'},{to:'/dean/student-activity',label:'Student Activity'},{to:'/dean/worker-activity',label:'Worker Activity'},{to:'/dean/replacements',label:'Replacement Queue'},{to:'/dean/asset-handovers',label:'Asset Handover History'},{to:'/dean/food-handovers',label:'Food Handover History'},{to:'/dean/reports',label:'Printable Reports'}]}><Routes><Route index element={<><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Executive Oversight</h1><Kpi items={[{label:'Stock IN',value:d.stockIn},{label:'Stock OUT',value:d.stockOut},{label:'Cafe Students',value:d.cafeStudents},{label:'Served Today',value:d.servedToday},{label:'Absent Today',value:d.absentToday},{label:'Daily Waste',value:d.wasteToday},{label:'Signed Handovers',value:d.signedHandovers},{label:'Pending Handovers',value:d.pendingHandovers},{label:'Escalated Replacements',value:d.escalatedReplacements}]}/></>}/><Route path="student-activity" element={<StudentActivity/>}/><Route path="worker-activity" element={<WorkerActivity/>}/><Route path="replacements" element={<DeanReplacements/>}/><Route path="asset-handovers" element={<AssetHandoverHistoryPage/>}/><Route path="food-handovers" element={<FoodHandoverHistoryPage/>}/><Route path="chain-of-custody" element={<Navigate to="/dean/asset-handovers" replace/>}/><Route path="reports" element={<><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Printable Reports</h1><Kpi items={Object.entries(d).map(([label,value])=>({label,value}))}/><button className="btn btn-primary" onClick={()=>window.print()}>Print Report</button></>}/></Routes></Layout></Guard>}

function activityDate(value,language){
 if(!value)return '—';
 const text=String(value);
 const dateOnly=/^\d{4}-\d{2}-\d{2}$/.test(text);
 const parsed=new Date(dateOnly?`${text}T00:00:00.000Z`:value);
 if(Number.isNaN(parsed.getTime()))return '—';
 const locale=language==='am'?'am-ET':undefined;
 return new Intl.DateTimeFormat(locale,dateOnly
  ?{dateStyle:'medium',timeZone:'UTC'}
  :{dateStyle:'medium',timeStyle:'short'}).format(parsed);
}

function currentDateValue(){
 const now=new Date();
 return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
}

const foodStageLabels={
 store_to_azegaj:'Store → Azegaj',
 store_to_cooker:'Store → Cooker',
 store_to_bread:'Store → Bread Maker',
 azegaj_to_cooker:'Azegaj → Cooker',
 azegaj_to_bread:'Azegaj → Bread Maker',
 cooker_to_server:'Cooker → Server',
 bread_to_server:'Bread Maker → Server'
};
const teamLabels={store:'Store & Property',unassigned:'Unassigned',azegaj:'Azegaj',cooker:'Cooker',bread_maker:'Bread Maker',server:'Server'};
const roleLabels={head_cooker:'Head Cooker',cooker:'Cooker',server:'Server',bread_maker:'Bread Maker',azegaj:'Azegaj',cleaner:'Cleaner',asset_guard:'Asset Guard'};
const workstationLabels={gate_counter:'Gate Counter',wot_server:'WOT Server',injera_server:'Injera Server',serving_assistant:'Serving Assistant',plate_collector:'Plate Collector',dish_washer:'Dish Washer',clean_plate_presenter:'Clean Plate Presenter'};
const workerActionLabels={registered:'Worker Registered',role_team_changed:'Role / Team Change',leader_changed:'Team Leader Change',workstation_changed:'Workstation Change'};
const assetStageLabels={assignment:'Assignment',reassignment:'Reassignment',replacement_issue:'Replacement Issue'};
const mealLabels={breakfast:'Breakfast',lunch:'Lunch',dinner:'Dinner'};
const cardStyle='rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900';

function activityStatusStyle(status){
 if(['Served','present','accepted_signed','completed_forwarded','Registered','Updated'].includes(status))
  return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200';
 if(['late','pending_acceptance','pending_signature','pending_sign'].includes(status))
  return 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200';
 if(['Not Served','absent'].includes(status))
  return 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200';
 return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200';
}

function StudentActivity(){
 const {language,t}=useLanguage();
 const [date,setDate]=useState(currentDateValue);
 const [meal,setMeal]=useState('all');
 const [status,setStatus]=useState('all');
 const [search,setSearch]=useState('');
 const [rows,setRows]=useState([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [reload,setReload]=useState(0);

 useEffect(()=>{
  let cancelled=false;
  const mealTypes=meal==='all'?Object.keys(mealLabels):[meal];
  Promise.all(mealTypes.map(mealType=>api(`/api/manager/meal-attendance?date=${encodeURIComponent(date)}&meal_type=${mealType}`)))
   .then(mealAttendance=>{
   if(cancelled)return;
   setRows(mealAttendance.flat().sort((a,b)=>Date.parse(b.served_at||date)-Date.parse(a.served_at||date)));
  }).catch(reason=>{
   if(!cancelled)setError(reason.message||t('Unable to load activity.'));
  }).finally(()=>{
   if(!cancelled)setLoading(false);
  });
  return ()=>{cancelled=true};
 },[date,meal,reload,t]);
 const query=search.trim().toLowerCase();
 const visibleRows=rows.filter(row=>
  (meal==='all'||row.meal_type===meal)&&
  (status==='all'||(status==='served'?row.served:!row.served))&&
  (!query||[row.student_id,row.full_name,row.department,row.qr_code,row.meal_type].some(value=>String(value||'').toLowerCase().includes(query)))
 );
 const changeFilter=(setter,value)=>{
  setLoading(true);
  setError('');
  setRows([]);
  setter(value);
 };
 const retry=()=>{
  setLoading(true);
  setError('');
  setRows([]);
  setReload(value=>value+1);
 };

 return <div className="w-full min-w-0 p-4 sm:p-6">
  <h1 className="mb-4 text-xl font-bold leading-tight tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">{t('Student Activity')}</h1>
  <div className={`mb-4 grid min-w-0 grid-cols-1 gap-3 ${cardStyle} p-4 sm:grid-cols-2 xl:grid-cols-4`}>
   <label className="min-w-0 text-sm font-semibold text-slate-700 dark:text-slate-200">{t('Date')}
    <input className="field mt-1 w-full min-w-0" type="date" value={date} onChange={event=>changeFilter(setDate,event.target.value)}/>
   </label>
   <label className="min-w-0 text-sm font-semibold text-slate-700 dark:text-slate-200">{t('Meal Period / Activity')}
    <select className="field mt-1 w-full min-w-0" value={meal} onChange={event=>changeFilter(setMeal,event.target.value)}>
     <option value="all">{t('All Meal Periods')}</option>
     {Object.entries(mealLabels).map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}
    </select>
   </label>
   <label className="min-w-0 text-sm font-semibold text-slate-700 dark:text-slate-200">{t('Status')}
    <select className="field mt-1 w-full min-w-0" value={status} onChange={event=>setStatus(event.target.value)}>
     <option value="all">{t('All Statuses')}</option><option value="served">{t('Served')}</option><option value="not_served">{t('Not Served')}</option>
    </select>
   </label>
   <label className="min-w-0 text-sm font-semibold text-slate-700 dark:text-slate-200">{t('Search')}
    <input className="field mt-1 w-full min-w-0" type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder={t('Search student ID, name, department, or QR code')}/>
   </label>
  </div>
  {error&&<div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
   <span>{error}</span><button type="button" className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-semibold dark:border-red-700" onClick={retry}>{t('Retry')}</button>
  </div>}
  <div className={`w-full max-w-full overflow-x-auto ${cardStyle} p-4 sm:p-6`}>
   <table className="w-full min-w-[950px] text-left text-sm">
    <thead className="border-b border-slate-200 text-xs uppercase text-slate-600 dark:border-slate-700 dark:text-slate-300">
     <tr>{['Student ID','Full Name','Department','QR Code','Meal / Activity','Timestamp','Status'].map(label=><th className={`px-3 py-3 ${label==='Timestamp'?'whitespace-nowrap':''}`} key={label}>{t(label)}</th>)}</tr>
    </thead>
    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-100">
     {loading
      ?<tr><td colSpan="7" className="px-3 py-8 text-center text-slate-600 dark:text-slate-300">{t('Loading activity...')}</td></tr>
      :error
       ?<tr><td colSpan="7" className="px-3 py-8 text-center text-slate-600 dark:text-slate-300">{t('Unable to load activity.')}</td></tr>
       :visibleRows.length===0
        ?<tr><td colSpan="7" className="px-3 py-8 text-center text-slate-600 dark:text-slate-300">{t(rows.length?'No activity matches these filters.':'No activity records found for this date.')}</td></tr>
        :visibleRows.map(row=><tr key={`${row.student_id}-${row.meal_type}`} className="text-slate-800 dark:text-slate-100">
         <td className="whitespace-nowrap px-3 py-3 font-medium">{row.student_id}</td>
         <td className="px-3 py-3 font-semibold">{row.full_name}</td>
         <td className="px-3 py-3">{row.department||'—'}</td>
         <td className="whitespace-nowrap px-3 py-3 font-mono text-xs">{row.qr_code||'—'}</td>
         <td className="px-3 py-3">{t(mealLabels[row.meal_type]||row.meal_type)}</td>
         <td className="whitespace-nowrap px-3 py-3">{activityDate(row.served_at||date,language)}</td>
         <td className="px-3 py-3"><span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${activityStatusStyle(row.served?'Served':'Not Served')}`}>{t(row.served?'Served':'Not Served')}</span></td>
        </tr>)}
    </tbody>
   </table>
  </div>
 </div>;
}

function WorkerActivity(){
 const {language,t}=useLanguage();
 const [date,setDate]=useState(currentDateValue);
 const [teamRole,setTeamRole]=useState('all');
 const [stage,setStage]=useState('all');
 const [status,setStatus]=useState('all');
 const [search,setSearch]=useState('');
 const [events,setEvents]=useState([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [reload,setReload]=useState(0);

 useEffect(()=>{
  let cancelled=false;
  Promise.all([
   api('/api/attendance'),
   api('/api/signed-handovers'),
   api('/api/asset-handovers'),
   api('/api/dean/worker-activity')
  ]).then(([attendance,foodHandovers,assetHandovers,workerActions])=>{
   if(cancelled)return;
   const attendanceEvents=attendance.map(row=>({
    id:`attendance-${row.id}`,
    workerName:row.full_name,
    teamRoleKey:`${row.team_group||''}|${row.worker_role||''}`,
    teamRoleLabel:[row.team_group&&t(teamLabels[row.team_group]||row.team_group),row.worker_role&&t(roleLabels[row.worker_role]||row.worker_role)].filter(Boolean).join(' · '),
    activityType:'Worker Attendance',
    stage:row.shift||'',
    stageLabel:row.shift?t(row.shift):'—',
    senderReceiver:'—',
    timestamp:row.work_date,
    status:row.status
   }));
   const foodEvents=foodHandovers.map(row=>({
    id:`food-handover-${row.id}`,
    workerName:row.sent_by_name||row.accepted_by_name||t('Pending'),
    teamRoleKey:`${row.from_group||''}→${row.to_group||''}`,
    teamRoleLabel:`${t(teamLabels[row.from_group]||row.from_group)} → ${t(teamLabels[row.to_group]||row.to_group)}`,
    activityType:'Food Handover',
    stage:row.stage||'',
    stageLabel:`#${row.chain_root_id||row.id} · ${t(foodStageLabels[row.stage]||row.stage)}`,
    senderReceiver:`${row.sent_by_name||'—'} → ${row.accepted_by_name||t('Pending')}`,
    timestamp:row.sent_signed_at||row.created_at,
    status:row.status
   }));
   const assetEvents=assetHandovers.filter(row=>row.status==='accepted_signed'&&row.signed_by_name).map(row=>({
    id:`asset-handover-${row.id}`,
    workerName:row.signed_by_name||'—',
    teamRoleKey:`${row.from_team||''}→${row.assigned_team||''}`,
    teamRoleLabel:`${t(teamLabels[row.from_team]||row.from_team)} → ${t(teamLabels[row.assigned_team]||row.assigned_team)}`,
    activityType:'Asset Handover',
    stage:row.assignment_type||'Asset Handover',
    stageLabel:t(assetStageLabels[row.assignment_type]||row.assignment_type||'Asset Handover'),
    senderReceiver:`${row.assigned_by_name||`#${row.assigned_by_user_id||'—'}`} → ${row.signed_by_name}`,
    timestamp:row.signed_at||row.created_at,
    status:row.status
   }));
   const actionEvents=workerActions.map(row=>{
    const oldTeamRole=[row.old_team_group&&t(teamLabels[row.old_team_group]||row.old_team_group),row.old_worker_role&&t(roleLabels[row.old_worker_role]||row.old_worker_role),row.old_workstation&&t(workstationLabels[row.old_workstation]||row.old_workstation),row.action_type==='leader_changed'&&row.old_is_leader&&t('Team Leader')].filter(Boolean).join(' · ');
    const newTeamRole=[row.new_team_group&&t(teamLabels[row.new_team_group]||row.new_team_group),row.new_worker_role&&t(roleLabels[row.new_worker_role]||row.new_worker_role),row.new_workstation&&t(workstationLabels[row.new_workstation]||row.new_workstation),row.action_type==='leader_changed'&&row.new_is_leader&&t('Team Leader')].filter(Boolean).join(' · ');
    const action=workerActionLabels[row.action_type]||'Role / Team Change';
    return {
     id:`worker-action-${row.id}`,
     workerName:row.worker_name,
     teamRoleKey:`${row.old_team_group||''}|${row.old_worker_role||''}|${row.old_workstation||''}→${row.new_team_group||''}|${row.new_worker_role||''}|${row.new_workstation||''}`,
     teamRoleLabel:[oldTeamRole,newTeamRole].filter(Boolean).join(' → '),
     activityType:action,
     stage:action,
     stageLabel:t(action),
     senderReceiver:`${row.actor_name} → ${row.worker_name}`,
     timestamp:row.created_at,
     status:row.action_type==='registered'?'Registered':'Updated'
    };
   });
   setEvents([...attendanceEvents,...foodEvents,...assetEvents,...actionEvents]   .sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp)));
  }).catch(reason=>{
   if(!cancelled)setError(reason.message||t('Unable to load activity.'));
  }).finally(()=>{
   if(!cancelled)setLoading(false);
  });
  return ()=>{cancelled=true};
 },[reload,t]);

 const teamRoleOptions=Array.from(new Map(events.filter(event=>event.teamRoleKey).map(event=>[event.teamRoleKey,event.teamRoleLabel])).entries());
 const stageOptions=[...new Set(events.map(event=>event.stage).filter(Boolean))].sort();
 const statusOptions=[...new Set(events.map(event=>event.status).filter(Boolean))].sort();
 const query=search.trim().toLowerCase();
 const dateEvents=events.filter(event=>String(event.timestamp||'').slice(0,10)===date);
 const visibleEvents=dateEvents.filter(event=>
  (teamRole==='all'||event.teamRoleKey===teamRole)&&
  (stage==='all'||event.stage===stage)&&
  (status==='all'||event.status===status)&&
  (!query||[event.workerName,event.teamRoleLabel,event.activityType,event.stageLabel,event.senderReceiver,event.status].some(value=>String(value||'').toLowerCase().includes(query)))
 );
 const changeDate=event=>{
  setDate(event.target.value);
 };
 const retry=()=>{
  setLoading(true);
  setError('');
  setEvents([]);
  setReload(value=>value+1);
 };
 return <div className="w-full min-w-0 p-4 sm:p-6">
  <h1 className="mb-4 text-xl font-bold leading-tight tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">{t('Worker Activity')}</h1>
  <div className={`mb-4 grid min-w-0 grid-cols-1 gap-3 ${cardStyle} p-4 sm:grid-cols-2 2xl:grid-cols-5`}>
   <label className="min-w-0 text-sm font-semibold text-slate-700 dark:text-slate-200">{t('Team / Role')}
    <select className="field mt-1 w-full min-w-0" value={teamRole} onChange={event=>setTeamRole(event.target.value)}>
     <option value="all">{t('All')}</option>{teamRoleOptions.map(([value,label])=><option key={value} value={value}>{label||t('Unknown')}</option>)}
    </select>
   </label>
   <label className="min-w-0 text-sm font-semibold text-slate-700 dark:text-slate-200">{t('Stage')}
    <select className="field mt-1 w-full min-w-0" value={stage} onChange={event=>setStage(event.target.value)}>
     <option value="all">{t('All Stages')}</option>{stageOptions.map(value=><option key={value} value={value}>{t(foodStageLabels[value]||workerActionLabels[value]||assetStageLabels[value]||value)}</option>)}
    </select>
   </label>
   <label className="min-w-0 text-sm font-semibold text-slate-700 dark:text-slate-200">{t('Status')}
    <select className="field mt-1 w-full min-w-0" value={status} onChange={event=>setStatus(event.target.value)}>
     <option value="all">{t('All Statuses')}</option>{statusOptions.map(value=><option key={value} value={value}>{t(value)}</option>)}
    </select>
   </label>
   <label className="min-w-0 text-sm font-semibold text-slate-700 dark:text-slate-200">{t('Date')}
    <input className="field mt-1 w-full min-w-0" type="date" value={date} onChange={changeDate}/>
   </label>
   <label className="min-w-0 text-sm font-semibold text-slate-700 dark:text-slate-200">{t('Search')}
    <input className="field mt-1 w-full min-w-0" type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder={t('Search worker, team, role, stage, or signer')}/>
   </label>
  </div>
  {error&&<div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
   <span>{error}</span><button type="button" className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-semibold dark:border-red-700" onClick={retry}>{t('Retry')}</button>
  </div>}
  <div className={`w-full max-w-full overflow-x-auto ${cardStyle} p-4 sm:p-6`}>
   <table className="w-full min-w-[1100px] text-left text-sm">
    <thead className="border-b border-slate-200 text-xs uppercase text-slate-600 dark:border-slate-700 dark:text-slate-300">
     <tr>{['Worker Name','Team / Role','Activity Type','Chain / Stage','Sender / Receiver','Timestamp','Status'].map(label=><th className={`px-3 py-3 ${label==='Timestamp'?'whitespace-nowrap':''}`} key={label}>{t(label)}</th>)}</tr>
    </thead>
    <tbody className="divide-y divide-slate-100 text-slate-800 dark:divide-slate-800 dark:text-slate-100">
     {loading
      ?<tr><td colSpan="7" className="px-3 py-8 text-center text-slate-600 dark:text-slate-300">{t('Loading activity...')}</td></tr>
      :error
       ?<tr><td colSpan="7" className="px-3 py-8 text-center text-slate-600 dark:text-slate-300">{t('Unable to load activity.')}</td></tr>
       :visibleEvents.length===0
        ?<tr><td colSpan="7" className="px-3 py-8 text-center text-slate-600 dark:text-slate-300">{t(dateEvents.length?'No activity matches these filters.':'No activity records found for this date.')}</td></tr>
        :visibleEvents.map(event=><tr key={event.id}>
         <td className="px-3 py-3 font-semibold">{event.workerName||'—'}</td>
         <td className="px-3 py-3">{event.teamRoleLabel||'—'}</td>
         <td className="px-3 py-3 font-medium">{t(event.activityType)}</td>
         <td className="px-3 py-3">{event.stageLabel||'—'}</td>
         <td className="px-3 py-3">{event.senderReceiver||'—'}</td>
         <td className="whitespace-nowrap px-3 py-3">{activityDate(event.timestamp,language)}</td>
         <td className="px-3 py-3"><span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${activityStatusStyle(event.status)}`}>{t(event.status)}</span></td>
        </tr>)}
    </tbody>
   </table>
  </div>
 </div>;
}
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
