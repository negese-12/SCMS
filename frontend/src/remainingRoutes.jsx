import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { IssuedMaterialsPage, StoreDashboard, StoreMenuPlan, StockInPage } from './SignedHandoverPages.jsx';
import PortalLayout from './PortalLayout.jsx';
import { useLanguage } from './localization.jsx';
const api=async(p,o={})=>{const h={...(o.headers||{})},t=localStorage.getItem('scms_token');if(t)h.Authorization='Bearer '+t;if(!(o.body instanceof FormData))h['Content-Type']='application/json';const r=await fetch(p,{...o,headers:h}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Request failed');return d};
const get=()=>JSON.parse(localStorage.getItem('scms_user')||'null');
function Guard({role,children}){const u=get();if(!u||!localStorage.getItem('scms_token'))return <Navigate to="/login" replace/>;if(u.must_change_password)return <Navigate to="/change-password" replace/>;if(role&&role!==u.role)return <Navigate to="/" replace/>;return children}
const Layout=PortalLayout;
const Kpi=({items})=><div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">{items.map((x,i)=><div className="card p-5" key={x.label}><div className={`text-2xl font-black ${i%2?'text-amber-600 dark:text-amber-300':'text-indigo-800 dark:text-indigo-300'}`}>{x.value??'—'}</div><div className="text-sm text-slate-600">{x.label}</div></div>)}</div>;

export function Store(){return <Guard role="store_property"><Layout base="/store" title="Store & Property Office" links={[{to:'/store',label:'Stock & Issue',title:'Inventory & Issue Plan',children:[{to:'/store/stock-in',label:'Stock In',title:'Receive food and supplies into store'},{to:'/store/current-inventory',label:'Current Inventory',title:'Current stock balances'},{to:'/store/issue-material',label:'Issue Stock',title:'Issue Material from Store (Stock OUT & Send)'},{to:'/store/issued-materials',label:'Issued / Signed',title:'Issued Materials & Signatures'},{to:'/store/stock-history',label:'Movements',title:'Stock Movement History'}]},{to:'/store/menu-plan',label:'Menu Plan',title:'Weekly / Daily Menu Plan'},{to:'/store/assets',label:'Assets',title:'Assets'},{to:'/store/replacement-requests',label:'Replacements',title:'Replacement Requests'}]}><Routes><Route index element={<Navigate to="/store/stock-in" replace/>}/><Route path="stock-in" element={<StockInPage/>}/><Route path="stock-history" element={<StoreDashboard section="stockHistory"/>}/><Route path="issue-material" element={<StoreDashboard section="issue"/>}/><Route path="current-inventory" element={<StoreDashboard section="inventory"/>}/><Route path="issued-materials" element={<IssuedMaterialsPage/>}/><Route path="menu-plan" element={<StoreMenuPlan/>}/><Route path="assets" element={<AssetPage/>}/><Route path="replacement-requests" element={<StoreReplacements/>}/><Route path="replacements" element={<StoreReplacements/>}/></Routes></Layout></Guard>}
function AssetPage(){
 const {t}=useLanguage();
 const[r,setR]=useState([]),[f,setF]=useState({serial_code:'',asset_name:'',brand:'',asset_type:'',condition_status:'good',quantity:1}),[teamSelection,setTeamSelection]=useState({}),[editing,setEditing]=useState({}),[error,setError]=useState('');
 const load=()=>api('/api/assets').then(setR).catch(e=>setError(e.message));
 useEffect(()=>{load()},[]);
 const register=async e=>{
  e.preventDefault();setError('');
  try{await api('/api/assets',{method:'POST',body:JSON.stringify(f)});setF({serial_code:'',asset_name:'',brand:'',asset_type:'',condition_status:'good',quantity:1});await load();}
  catch(e){setError(e.message)}
 };
 const assign=async(asset)=>{
  setError('');
  try{
   await api(`/api/assets/${asset.id}/assignment`,{method:'PATCH',body:JSON.stringify({assigned_team:teamSelection[asset.id]||'',notes:'Team assignment updated by Storekeeper'})});
   setEditing(current=>({...current,[asset.id]:false}));
   await load();
  }
  catch(e){setError(e.message)}
 };
 const cancelAssignment=asset=>{
  setEditing(current=>({...current,[asset.id]:false}));
  setTeamSelection(current=>{const next={...current};delete next[asset.id];return next});
 };
 return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">{t('Cafeteria Assets')}</h1>
  <form className="card mb-5 grid gap-3 p-5 md:grid-cols-3" onSubmit={register}>
   <label className="flex flex-col gap-1 text-sm font-semibold">{t('Serial Code')}
    <input className="field" placeholder={t('Optional serial code')} value={f.serial_code} onChange={e=>setF({...f,serial_code:e.target.value})}/>
   </label>
   <label className="flex flex-col gap-1 text-sm font-semibold">{t('Asset Name')}
    <input required className="field" value={f.asset_name} onChange={e=>setF({...f,asset_name:e.target.value})}/>
   </label>
   <label className="flex flex-col gap-1 text-sm font-semibold">{t('Brand')}
    <input className="field" value={f.brand} onChange={e=>setF({...f,brand:e.target.value})}/>
   </label>
   <label className="flex flex-col gap-1 text-sm font-semibold">{t('Asset Type')}
    <input className="field" value={f.asset_type} onChange={e=>setF({...f,asset_type:e.target.value})}/>
   </label>
   <label className="flex flex-col gap-1 text-sm font-semibold">{t('Condition')}
    <select className="field" value={f.condition_status} onChange={e=>setF({...f,condition_status:e.target.value})}><option value="good">{t('Good')}</option><option value="fair">{t('Fair')}</option><option value="damaged">{t('Damaged')}</option><option value="replaced">{t('Replaced')}</option></select>
   </label>
   <label className="flex flex-col gap-1 text-sm font-semibold">{t('Quantity')}
    <input required className="field" type="number" min="0" value={f.quantity} onChange={e=>setF({...f,quantity:Number(e.target.value)})}/>
   </label>
   <button className="btn btn-primary self-end">{t('Register Asset')}</button>
  </form>
  {error&&<p className="mb-4 font-semibold text-red-600">{error}</p>}
  <div className="card w-full max-w-full overflow-x-auto"><table className="table"><thead><tr><th>Serial</th><th>Name</th><th>Condition</th><th>Quantity</th><th>{t('Assigned Team')}</th></tr></thead>
   <tbody>{r.map(x=>{
    const assigned=Boolean(x.assigned_team&&x.assigned_team!=='unassigned');
    const isEditing=!assigned||editing[x.id]===true;
    return <tr key={x.id}><td>{x.serial_code}</td><td>{x.asset_name}</td><td>{x.condition_status}</td><td>{x.quantity}</td><td>
     {isEditing?<div className="flex items-center gap-2 whitespace-nowrap">
      <select className="field min-w-0" value={teamSelection[x.id]??(assigned?x.assigned_team:'')} onChange={e=>setTeamSelection(current=>({...current,[x.id]:e.target.value}))}>
       <option value="">{t('Assign to Team')}</option><option value="azegaj">{t('Azegaj')}</option><option value="cooker">{t('Cooker')}</option><option value="bread_maker">{t('Bread Maker')}</option><option value="server">{t('Server')}</option>
      </select>
      <button type="button" className="btn btn-primary px-3 py-2 text-sm" disabled={!(teamSelection[x.id]??(assigned?x.assigned_team:''))} onClick={()=>assign(x)}>{t('Assign')}</button>
      {assigned&&<button type="button" className="btn px-3 py-2 text-sm" onClick={()=>cancelAssignment(x)}>{t('Cancel')}</button>}
     </div>:<div className="flex items-center gap-2 whitespace-nowrap">
      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{t('Assigned')} · {t(x.assigned_team==='bread_maker'?'Bread Maker':x.assigned_team)}</span>
      <button type="button" className="btn px-3 py-2 text-sm" onClick={()=>{setTeamSelection(current=>({...current,[x.id]:x.assigned_team}));setEditing(current=>({...current,[x.id]:true}))}}>{t('Reassign')}</button>
     </div>}
    </td></tr>
   })}</tbody>
  </table></div></>;
}
function StoreReplacements(){
 const[r,setR]=useState([]),[assets,setAssets]=useState([]),[selection,setSelection]=useState({}),[notes,setNotes]=useState({}),[error,setError]=useState('');
 const load=async()=>{try{const [requests,allAssets]=await Promise.all([api('/api/replacements'),api('/api/assets')]);setR(requests);setAssets(allAssets);}catch(e){setError(e.message)}};
 useEffect(()=>{load()},[]);
 const act=async(request,action)=>{
  setError('');
  try{
   await api(`/api/replacements/${request.id}/action`,{method:'POST',body:JSON.stringify({action,replacement_asset_id:selection[request.id],notes:notes[request.id]||''})});
   await load();
  }catch(e){setError(e.message)}
 };
 const available=assets.filter(asset=>asset.condition_status==='good'&&asset.assigned_team==='unassigned'&&Number(asset.quantity)>0);
 return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Replacement Requests</h1>
  {error&&<p className="mb-4 font-semibold text-red-600">{error}</p>}
  {r.length===0?<div className="card p-6 text-center text-slate-600">No replacement requests are waiting for Storekeeper review.</div>:r.map(x=><article className="card mb-4 p-5" key={x.id}>
   <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="leading-tight tracking-tight text-base sm:text-lg lg:text-xl font-semibold">{x.asset_name} · {x.serial_code}</h2><p className="text-sm text-slate-500">{x.team_group||'Unassigned team'} · {x.status.replaceAll('_',' ')}</p></div><span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-800">{x.status.replaceAll('_',' ')}</span></div>
   {x.photo_path&&<img src={x.photo_path} className="my-4 max-h-72 w-full max-w-xl rounded-lg object-contain object-left" alt={`Evidence for ${x.asset_name}`}/>}
   <div className="grid gap-3 sm:grid-cols-2"><div><b>Damage reason:</b><p>{x.reason||'No reason provided.'}</p></div><div><b>Notes:</b><p>{x.notes||'No extra notes.'}</p></div></div>
   <label className="mt-4 block text-sm font-semibold">Storekeeper notes<textarea className="field mt-1" rows="2" value={notes[x.id]||''} onChange={e=>setNotes({...notes,[x.id]:e.target.value})}/></label>
   <div className="mt-4 grid gap-3 md:grid-cols-2">
    <label className="text-sm font-semibold">Available replacement asset<select className="field mt-1" value={selection[x.id]||''} onChange={e=>setSelection({...selection,[x.id]:e.target.value})}><option value="">Select available asset</option>{available.map(asset=><option key={asset.id} value={asset.id}>{asset.asset_name} · {asset.serial_code} · Qty {asset.quantity}</option>)}</select></label>
    <div className="flex items-end gap-2"><button className="btn btn-primary" disabled={!selection[x.id]} onClick={()=>act(x,'issue')}>Issue Replacement from Store</button><button className="btn text-red-600" onClick={()=>act(x,'out_of_stock')}>Mark Out of Stock &amp; Send to Dean</button></div>
   </div>
  </article>)}</>;
}
