import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { AssetHandoverHistoryPage, FoodHandoverHistoryPage } from './SignedHandoverPages.jsx';
import PortalLayout from './PortalLayout.jsx';
import { useLanguage } from './localization.jsx';
const api=async(p,o={})=>{const h={...(o.headers||{})},t=localStorage.getItem('scms_token');if(t)h.Authorization='Bearer '+t;if(!(o.body instanceof FormData))h['Content-Type']='application/json';const r=await fetch(p,{...o,headers:h}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Request failed');return d};
const get=()=>JSON.parse(localStorage.getItem('scms_user')||'null');
function Guard({role,children}){const u=get();if(!u||!localStorage.getItem('scms_token'))return <Navigate to="/login" replace/>;if(u.must_change_password)return <Navigate to="/change-password" replace/>;if(role&&role!==u.role)return <Navigate to="/" replace/>;return children}
const Layout=PortalLayout;
const Kpi=({items})=><div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">{items.map((x,i)=><div className="card p-5" key={x.label}><div className={`text-2xl font-black ${i%2?'text-amber-600 dark:text-amber-300':'text-indigo-800 dark:text-indigo-300'}`}>{x.value??'—'}</div><div className="text-sm text-slate-600">{x.label}</div></div>)}</div>;
const weekdays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const mealPeriods=['breakfast','lunch','dinner'];
const emptyMenuForm=()=>({day_of_week:'Monday',meal_type:'breakfast',dish_name:''});
const todayInAddis=()=>{
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Africa/Addis_Ababa',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(part=>[part.type,part.value]));
 return `${parts.year}-${parts.month}-${parts.day}`;
};

export function Manager(){const[d,setD]=useState({});useEffect(()=>{api('/api/reports/summary').then(setD).catch(()=>{})},[]);return <Guard role="manager"><Layout base="/manager" title="Cafeteria Manager" links={[{to:'/manager',label:'Overview'},{to:'/manager/menu',label:'Weekly Menu'},{to:'/manager/meal-attendance',label:'Meal Attendance'},{to:'/manager/students',label:'Students'},{to:'/manager/damage-reports',label:'Asset Damage Reports'},{to:'/manager/asset-handovers',label:'Asset Sign-offs'},{to:'/manager/food-handovers',label:'Food Sign-offs'},{to:'/manager/conversions',label:'Food Conversion Factors'},{to:'/manager/reports',label:'Reports'}]}><Routes><Route index element={<><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Manager Overview</h1><Kpi items={[{label:'Stock IN',value:d.stockIn},{label:'Stock OUT',value:d.stockOut},{label:'Cafe Students',value:d.cafeStudents},{label:'Served Today',value:d.servedToday},{label:'Absent Today',value:d.absentToday},{label:'Waste',value:d.wasteToday},{label:'Signed Handovers',value:d.signedHandovers},{label:'Pending Handovers',value:d.pendingHandovers},{label:'Escalated Replacements',value:d.escalatedReplacements},{label:'Work Records',value:d.workSummary}]}/></>}/><Route path="menu" element={<Menus/>}/><Route path="meal-attendance" element={<MealAttendance/>}/><Route path="students" element={<ManagerStudents/>}/><Route path="damage-reports" element={<ReplacementActions/>}/><Route path="replacements" element={<ReplacementActions/>}/><Route path="asset-handovers" element={<AssetHandoverHistoryPage title="Asset Sign-offs"/>}/><Route path="food-handovers" element={<FoodHandoverHistoryPage title="Food Sign-offs"/>}/><Route path="conversions" element={<FoodConversions/>}/><Route path="chain-of-custody" element={<Navigate to="/manager/asset-handovers" replace/>}/><Route path="reports" element={<Report/>}/></Routes></Layout></Guard>}
function Menus(){
 const[r,setR]=useState([]),[f,setF]=useState(emptyMenuForm),[editingId,setEditingId]=useState(null),[editOpen,setEditOpen]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const {t}=useLanguage();
 const load=()=>api('/api/menus').then(setR).catch(e=>setError(e.message));
 useEffect(()=>{load()},[]);
 const cancelEdit=()=>{setEditingId(null);setF(emptyMenuForm());setEditOpen(false);setError('')};
 const submit=async e=>{
  e.preventDefault();setError('');setNotice('');
  try{
   const saved=editingId
    ?await api(`/api/manager/menu/${editingId}`,{method:'PUT',body:JSON.stringify(f)})
    :await api('/api/menus',{method:'PUT',body:JSON.stringify(f)});
    setNotice(`${t('Recurring weekly menu saved for')} ${t(saved.day_of_week)} ${t(saved.meal_type[0].toUpperCase()+saved.meal_type.slice(1))}.`);
   cancelEdit();await load();
  }catch(e){setError(e.message)}
 };
 const menuFor=(day,meal)=>r.find(row=>row.day_of_week===day&&row.meal_type===meal);
 const selectMenu=(day,meal)=>{
  const menu=menuFor(day,meal);
  setEditingId(menu?.id||null);
  setF({day_of_week:day,meal_type:meal,dish_name:menu?.dish_name||''});
  setError('');setNotice('');setEditOpen(true);
 };
 const deleteMenu=async(day,meal,menu)=>{
  if(!menu||!window.confirm(`${t('Delete this recurring menu entry?')}\n${t(day)} · ${t(meal[0].toUpperCase()+meal.slice(1))} · ${menu.dish_name}`))return;
  setError('');setNotice('');
  try{
   await api(`/api/manager/menu/${menu.id}`,{method:'DELETE'});
   setNotice(t('Recurring menu entry deleted.'));
   if(editingId===menu.id)cancelEdit();
   await load();
  }catch(e){setError(e.message)}
 };
 return <div className="w-full min-w-0 p-4 sm:p-6">
  <h1 className="mb-5 leading-tight tracking-tight text-lg font-bold text-slate-900 dark:text-slate-100 sm:text-xl lg:text-2xl">{t('Recurring Weekly Menu')}</h1>
  {error&&!editOpen&&<p role="alert" className="mb-3 break-words font-semibold text-red-700 dark:text-red-300">{t(error)}</p>}
  {notice&&<p role="status" className="mb-3 font-semibold text-green-700 dark:text-green-300">{notice}</p>}
  <div className="min-w-0 space-y-4">{weekdays.map(day=><section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900" key={day}>
   <header className="mb-3"><h2 className="leading-tight tracking-tight text-base font-semibold text-slate-900 dark:text-slate-100 sm:text-lg lg:text-xl">{t(day)}</h2></header>
   <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-3">{mealPeriods.map(meal=>{
    const menu=menuFor(day,meal);
    return <article className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800" key={meal}>
     <h3 className="leading-snug tracking-tight text-sm font-semibold text-slate-900 dark:text-slate-100 sm:text-base lg:text-lg">{t(meal[0].toUpperCase()+meal.slice(1))}</h3>
     <p className="my-2 min-h-6 min-w-0 break-words text-slate-700 dark:text-slate-200">{menu?.dish_name||t('Not scheduled')}</p>
     <div className="mt-auto flex items-center justify-between gap-2 pt-2">
      <button type="button" className="btn min-w-0" onClick={()=>selectMenu(day,meal)}>{t('Edit')}</button>
      <button type="button" className="inline-flex min-w-0 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950" disabled={!menu} onClick={()=>deleteMenu(day,meal,menu)} aria-label={`${t('Delete')} ${t(day)} ${t(meal[0].toUpperCase()+meal.slice(1))}`}>
       <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></svg>
       <span>{t('Delete')}</span>
      </button>
     </div>
    </article>;
   })}</div>
  </section>)}</div>
  {editOpen&&<div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4" onClick={cancelEdit}>
   <section role="dialog" aria-modal="true" aria-labelledby="weekly-menu-edit-title" className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:p-6" onClick={event=>event.stopPropagation()}>
    <h2 id="weekly-menu-edit-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">{t('Edit')} {t(f.meal_type[0].toUpperCase()+f.meal_type.slice(1))}</h2>
    <p className="mb-5 mt-1 text-sm text-slate-600 dark:text-slate-300">{t(f.day_of_week)} · {t(f.meal_type[0].toUpperCase()+f.meal_type.slice(1))}</p>
    {error&&<p role="alert" className="mb-3 break-words font-semibold text-red-700 dark:text-red-300">{t(error)}</p>}
    <form className="grid min-w-0 gap-4" onSubmit={submit}>
     <label className="min-w-0">{t('Dish')}<input required autoFocus className="field mt-1 w-full min-w-0" placeholder={t('Dish')} value={f.dish_name} onChange={event=>setF({...f,dish_name:event.target.value})}/></label>
     <div className="flex flex-wrap justify-end gap-2">
      <button type="button" className="btn" onClick={cancelEdit}>{t('Cancel')}</button>
      <button className="btn btn-primary">{t(editingId?'Update Menu':'Save Menu')}</button>
     </div>
    </form>
   </section>
  </div>}
 </div>;
}
function ManagerStudents(){
 const {t}=useLanguage();
 const[students,setStudents]=useState([]),[error,setError]=useState('');
 useEffect(()=>{
  api('/api/students')
   .then(rows=>setStudents(rows.map(({student_id,full_name,department,cafe_status,qr_code})=>({student_id,full_name,department,cafe_status,qr_code}))))
   .catch(loadError=>setError(loadError.message));
 },[]);
 return <>
  <h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">{t('Students')}</h1>
  {error&&<p role="alert" className="mb-4 text-red-700 dark:text-red-300">{t(error)}</p>}
  <div className="card w-full overflow-x-auto p-4 sm:p-6">
   <table className="table min-w-[720px]">
    <thead><tr><th>{t('Student ID')}</th><th>{t('Full Name')}</th><th>{t('Department')}</th><th>{t('Cafe Status')}</th><th>{t('QR Code')}</th></tr></thead>
    <tbody>{students.map(student=><tr key={student.student_id}>
     <td>{student.student_id}</td><td>{student.full_name}</td><td>{student.department||'—'}</td>
     <td>{t(student.cafe_status==='cafe'?'Cafe':'Non-Cafe')}</td><td>{student.qr_code||'—'}</td>
    </tr>)}</tbody>
   </table>
   {students.length===0&&!error&&<p className="p-4 text-slate-600 dark:text-slate-300">{t('No students found.')}</p>}
  </div>
 </>;
}
function MealAttendance(){
 const {t}=useLanguage();
 const[date,setDate]=useState(todayInAddis),[meal,setMeal]=useState('breakfast'),[status,setStatus]=useState('all'),[search,setSearch]=useState('');
 const[students,setStudents]=useState([]),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const latestRequest=useRef(0);
 const load=useCallback(async()=>{
  const requestId=++latestRequest.current;
  if(!date){setStudents([]);setError('');setLoading(false);return}
  setLoading(true);setError('');setStudents([]);
  try{
   const rows=await api(`/api/manager/meal-attendance?date=${encodeURIComponent(date)}&meal_type=${encodeURIComponent(meal)}`);
   if(requestId===latestRequest.current)setStudents(rows);
  }catch(loadError){if(requestId===latestRequest.current){setError(loadError.message);setStudents([])}}
  finally{if(requestId===latestRequest.current)setLoading(false)}
 },[date,meal]);
 useEffect(()=>{load()},[load]);
 const servedCount=students.filter(student=>student.served).length;
 const query=search.trim().toLowerCase();
 const visibleStudents=students.filter(student=>{
  const matchesStatus=status==='all'||(status==='served'?student.served:!student.served);
  const matchesSearch=!query||[student.student_id,student.full_name].some(value=>String(value||'').toLowerCase().includes(query));
  return matchesStatus&&matchesSearch;
 });
 return <>
  <h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold text-slate-900 dark:text-slate-100">{t('Meal Attendance')}</h1>
  <div className="mb-5 grid min-w-0 grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-4">
   <label className="min-w-0">{t('Date')}<input className="field mt-1 w-full min-w-0" type="date" required value={date} onChange={event=>setDate(event.target.value)}/></label>
   <label className="min-w-0">{t('Meal Period')}<select className="field mt-1 w-full min-w-0" value={meal} onChange={event=>setMeal(event.target.value)}>{mealPeriods.map(value=><option key={value} value={value}>{t(value[0].toUpperCase()+value.slice(1))}</option>)}</select></label>
   <label className="min-w-0">{t('Status')}<select className="field mt-1 w-full min-w-0" value={status} onChange={event=>setStatus(event.target.value)}><option value="all">{t('All')}</option><option value="served">{t('Served')}</option><option value="not_served">{t('Not Served')}</option></select></label>
   <label className="min-w-0">{t('Search')}<input className="field mt-1 w-full min-w-0" type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder={t('Search by student ID or full name')}/></label>
  </div>
  <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
   {[{label:'Total',value:students.length,style:'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'},{label:'Served',value:servedCount,style:'border-green-200 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200'},{label:'Not Served',value:students.length-servedCount,style:'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200'}].map(item=><div key={item.label} className={`flex items-center justify-between gap-3 rounded-full border px-5 py-3 ${item.style}`}><span className="font-semibold">{t(item.label)}</span><span className="text-xl font-black tabular-nums">{item.value}</span></div>)}
  </div>
  {error&&<p role="alert" className="mb-4 break-words font-semibold text-red-700 dark:text-red-300">{t(error)}</p>}
  <div className="card w-full overflow-x-auto p-4 sm:p-6">
   <table className="table min-w-[900px]">
    <thead><tr><th>{t('Student ID')}</th><th>{t('Full Name')}</th><th>{t('Department')}</th><th>{t('Cafe Status')}</th><th>{t('QR Code')}</th><th>{t('Attendance Status')}</th></tr></thead>
    <tbody>{visibleStudents.map(student=><tr key={student.student_id}>
     <td>{student.student_id}</td><td>{student.full_name}</td><td>{student.department||'—'}</td>
     <td>{t(student.cafe_status==='cafe'?'Cafe':'Non-Cafe')}</td><td>{student.qr_code||'—'}</td>
     <td><span className={`inline-flex rounded-full px-3 py-1 text-sm font-bold ${student.served?'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200':'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'}`}>{t(student.served?'Served':'Not Served')}</span></td>
    </tr>)}</tbody>
   </table>
   {loading&&<p className="p-4 text-slate-600 dark:text-slate-300">{t('Loading...')}</p>}
   {!loading&&visibleStudents.length===0&&<p className="p-4 text-slate-600 dark:text-slate-300">{t('No students found for these filters.')}</p>}
  </div>
 </>;
}
function FoodConversions(){
 const[rows,setRows]=useState([]),[values,setValues]=useState({}),[message,setMessage]=useState('');
 const load=()=>api('/api/food-conversions').then(setRows).catch(e=>setMessage(e.message));
 useEffect(()=>{load()},[]);
 const save=async row=>{
  setMessage('');
  try{await api(`/api/food-conversions/${row.item_key}`,{method:'PUT',body:JSON.stringify({conversion_factor:values[row.item_key]??row.conversion_factor})});setMessage(`${row.item_label} conversion factor updated.`);await load();}
  catch(e){setMessage(e.message)}
 };
 return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Food Conversion Factors</h1>
  <p className="mb-4 text-sm text-slate-600">Factors define expected output per 1 kg of input. Teff uses 1 quintal = 100 kg.</p>
  {message&&<p className="mb-4 font-semibold">{message}</p>}
  <div className="card overflow-auto"><table className="table"><thead><tr><th>Item</th><th>Output Unit</th><th>Factor per kg</th><th>Action</th></tr></thead><tbody>{rows.map(row=><tr key={row.item_key}><td>{row.item_label}</td><td>{row.output_unit.replaceAll('_',' ')}</td><td><input className="field max-w-40" type="number" min="0.01" step="0.01" value={values[row.item_key]??row.conversion_factor} onChange={e=>setValues({...values,[row.item_key]:e.target.value})}/></td><td><button className="btn btn-primary" onClick={()=>save(row)}>Save Factor</button></td></tr>)}</tbody></table></div></>;
}
function ReplacementActions(){
 const[r,setR]=useState([]),[notes,setNotes]=useState({}),[error,setError]=useState('');
 const load=()=>api('/api/replacements').then(setR).catch(e=>setError(e.message));
 useEffect(()=>{load()},[]);
 const forward=async request=>{
  setError('');
  try{await api(`/api/replacements/${request.id}/action`,{method:'POST',body:JSON.stringify({action:'forward',notes:notes[request.id]||''})});await load();}
  catch(e){setError(e.message)}
 };
 return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Asset Damage Reports</h1>
  {error&&<p className="mb-4 font-semibold text-red-600">{error}</p>}
  {r.length===0?<div className="card p-6 text-center text-slate-600">No damage reports are waiting for Manager forwarding.</div>:r.map(x=><article className="card mb-4 p-5" key={x.id}>
   <h2 className="leading-tight tracking-tight text-base sm:text-lg lg:text-xl font-semibold">{x.asset_name} · {x.serial_code}</h2><p className="text-sm text-slate-500">{x.team_group||'Team'} · {x.status.replaceAll('_',' ')}</p>
   {x.photo_path&&<img src={x.photo_path} className="my-4 max-h-72 w-full max-w-xl rounded-lg object-contain object-left" alt={`Evidence for ${x.asset_name}`}/>}
   <p><b>Damage reason:</b> {x.reason||'No reason provided.'}</p><p className="mt-2"><b>Notes:</b> {x.notes||'No extra notes.'}</p>
   <label className="mt-4 block text-sm font-semibold">Manager notes<textarea className="field mt-1" rows="3" value={notes[x.id]||''} onChange={e=>setNotes({...notes,[x.id]:e.target.value})}/></label>
   <button className="btn btn-primary mt-3" onClick={()=>forward(x)}>Forward to Storekeeper</button>
  </article>)}</>;
}
function Report(){const[d,setD]=useState({});useEffect(()=>{api('/api/reports/summary').then(setD).catch(()=>{})},[]);return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Printable Reports</h1><Kpi items={Object.entries(d).map(([k,v])=>({label:k,value:v}))}/><button className="btn btn-primary" onClick={()=>window.print()}>Print</button></>}
