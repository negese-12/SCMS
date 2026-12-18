import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { AssetHandoverHistoryPage, FoodHandoverHistoryPage } from './SignedHandoverPages.jsx';
import PortalLayout from './PortalLayout.jsx';
const api=async(p,o={})=>{const h={...(o.headers||{})},t=localStorage.getItem('scms_token');if(t)h.Authorization='Bearer '+t;if(!(o.body instanceof FormData))h['Content-Type']='application/json';const r=await fetch(p,{...o,headers:h}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Request failed');return d};
const get=()=>JSON.parse(localStorage.getItem('scms_user')||'null');
function Guard({role,children}){const u=get();if(!u||!localStorage.getItem('scms_token'))return <Navigate to="/login" replace/>;if(u.must_change_password)return <Navigate to="/change-password" replace/>;if(role&&role!==u.role)return <Navigate to="/" replace/>;return children}
const Layout=PortalLayout;
const Kpi=({items})=><div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">{items.map((x,i)=><div className="card p-5" key={x.label}><div className={`text-2xl font-black ${i%2?'text-amber-600 dark:text-amber-300':'text-indigo-800 dark:text-indigo-300'}`}>{x.value??'—'}</div><div className="text-sm text-slate-600">{x.label}</div></div>)}</div>;
const weekdays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const mealPeriods=['breakfast','lunch','dinner'];
const emptyMenuForm=()=>({day_of_week:'Monday',meal_type:'breakfast',dish_name:''});

export function Manager(){const[d,setD]=useState({});useEffect(()=>{api('/api/reports/summary').then(setD).catch(()=>{})},[]);return <Guard role="manager"><Layout base="/manager" title="Cafeteria Manager" links={[{to:'/manager',label:'Overview'},{to:'/manager/menu',label:'Weekly Menu'},{to:'/manager/students',label:'Students'},{to:'/manager/damage-reports',label:'Asset Damage Reports'},{to:'/manager/asset-handovers',label:'Asset Sign-offs'},{to:'/manager/food-handovers',label:'Food Sign-offs'},{to:'/manager/conversions',label:'Food Conversion Factors'},{to:'/manager/reports',label:'Reports'}]}><Routes><Route index element={<><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Manager Overview</h1><Kpi items={[{label:'Stock IN',value:d.stockIn},{label:'Stock OUT',value:d.stockOut},{label:'Cafe Students',value:d.cafeStudents},{label:'Served Today',value:d.servedToday},{label:'Absent Today',value:d.absentToday},{label:'Waste',value:d.wasteToday},{label:'Signed Handovers',value:d.signedHandovers},{label:'Pending Handovers',value:d.pendingHandovers},{label:'Escalated Replacements',value:d.escalatedReplacements},{label:'Work Records',value:d.workSummary}]}/></>}/><Route path="menu" element={<Menus/>}/><Route path="students" element={<SimpleList title="Students" path="/api/students"/>}/><Route path="damage-reports" element={<ReplacementActions/>}/><Route path="replacements" element={<ReplacementActions/>}/><Route path="asset-handovers" element={<AssetHandoverHistoryPage title="Asset Sign-offs"/>}/><Route path="food-handovers" element={<FoodHandoverHistoryPage title="Food Sign-offs"/>}/><Route path="conversions" element={<FoodConversions/>}/><Route path="chain-of-custody" element={<Navigate to="/manager/asset-handovers" replace/>}/><Route path="reports" element={<Report/>}/></Routes></Layout></Guard>}
function Menus(){
 const[r,setR]=useState([]),[f,setF]=useState(emptyMenuForm),[editingId,setEditingId]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const load=()=>api('/api/menus').then(setR).catch(e=>setError(e.message));
 useEffect(()=>{load()},[]);
 const cancelEdit=()=>{setEditingId(null);setF(emptyMenuForm());setError('')};
 const submit=async e=>{
  e.preventDefault();setError('');setNotice('');
  try{
   const saved=editingId
    ?await api(`/api/manager/menu/${editingId}`,{method:'PUT',body:JSON.stringify(f)})
    :await api('/api/menus',{method:'PUT',body:JSON.stringify(f)});
   setNotice(`${saved.day_of_week} ${saved.meal_type} menu saved for the recurring weekly schedule.`);
   cancelEdit();await load();
  }catch(e){setError(e.message)}
 };
 const menuFor=(day,meal)=>r.find(row=>row.day_of_week===day&&row.meal_type===meal);
 const selectMenu=(day,meal)=>{
  const menu=menuFor(day,meal);
  setEditingId(menu?.id||null);
  setF({day_of_week:day,meal_type:meal,dish_name:menu?.dish_name||''});
  setError('');setNotice('');
 };
 return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Recurring Weekly Menu</h1>
  <form className="card mb-5 grid gap-3 p-4 md:grid-cols-4" onSubmit={submit}>
   <select className="field" required value={f.day_of_week} onChange={e=>setF({...f,day_of_week:e.target.value})}>{weekdays.map(day=><option key={day}>{day}</option>)}</select>
   <select className="field" value={f.meal_type} onChange={e=>setF({...f,meal_type:e.target.value})}>{mealPeriods.map(meal=><option key={meal} value={meal}>{meal[0].toUpperCase()+meal.slice(1)}</option>)}</select>
   <input required className="field" placeholder="Dish" value={f.dish_name} onChange={e=>setF({...f,dish_name:e.target.value})}/>
   <div className="flex gap-2"><button className="btn btn-primary">{editingId?'Update Recurring Menu':'Save Recurring Menu'}</button>{editingId&&<button type="button" className="btn" onClick={cancelEdit}>Cancel</button>}</div>
  </form>
  {error&&<p className="mb-3 font-semibold text-red-600">{error}</p>}
  {notice&&<p className="mb-3 font-semibold text-green-700">{notice}</p>}
  <div className="space-y-4">{weekdays.map(day=><section className="card p-4" key={day}>
   <header className="mb-3"><h2 className="leading-tight tracking-tight text-base sm:text-lg lg:text-xl font-semibold">{day}</h2></header>
   <div className="grid gap-3 sm:grid-cols-3">{mealPeriods.map(meal=>{
    const menu=menuFor(day,meal);
    return <article className="rounded-xl border border-slate-200 p-3 dark:border-slate-700" key={meal}>
     <h3 className="capitalize leading-snug tracking-tight text-sm sm:text-base lg:text-lg font-semibold">{meal}</h3>
     <p className="my-2 min-h-6">{menu?.dish_name||'Not scheduled'}</p>
     <button type="button" className="btn" onClick={()=>selectMenu(day,meal)}>{menu?'Edit':'Add'} Menu</button>
    </article>;
   })}</div>
  </section>)}</div></>;
}
function SimpleList({title,path}){const[r,setR]=useState([]);useEffect(()=>{api(path).then(setR).catch(()=>{})},[path]);const keys=r[0]?Object.keys(r[0]).slice(0,6):[];return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">{title}</h1><div className="card overflow-auto"><table className="table"><thead><tr>{keys.map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{r.map((x,i)=><tr key={i}>{keys.map(k=><td key={k}>{String(x[k]??'-')}</td>)}</tr>)}</tbody></table></div></>}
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
