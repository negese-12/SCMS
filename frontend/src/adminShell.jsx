import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import PortalLayout from './PortalLayout.jsx';
import { useLanguage } from './localization.jsx';
import FaceCapture from './FaceCapture.jsx';
import { descriptorFromFile } from './faceUtils.js';
const api=async(p,o={})=>{const h={...(o.headers||{})},t=localStorage.getItem('scms_token');if(t)h.Authorization='Bearer '+t;if(!(o.body instanceof FormData))h['Content-Type']='application/json';const r=await fetch(p,{...o,headers:h}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Request failed');return d};
const get=()=>JSON.parse(localStorage.getItem('scms_user')||'null');
const campuses=['Tulu Awuliya','Gimba','Mekane Selam'];
const todayInAddis=()=>{
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{
  timeZone:'Africa/Addis_Ababa',year:'numeric',month:'2-digit',day:'2-digit'
 }).formatToParts(new Date()).filter(part=>part.type!=='literal').map(part=>[part.type,part.value]));
 return `${parts.year}-${parts.month}-${parts.day}`;
};
const departments=['Computer Science','Information Technology','Software Engineering','Electrical & Computer Engineering','Civil Engineering','Mechanical Engineering','Accounting & Finance','Management','Economics','Biology','Chemistry','Physics','Mathematics','Law','Medicine / Health Sciences','Other'];
const workerRoles=[['cooker','Cooker'],['head_cooker','Head Cooker'],['bread_maker','Injera / Bread Maker'],['azegaj','Azegaj (Preparer)'],['server','Server'],['cleaner','Cleaner'],['asset_guard','Asset Guard']];
const workerTeams=[['cooker','Cooker Team'],['bread_maker','Bread Maker Team'],['azegaj','Azegaj Team'],['server','Server Team']];
const roleForTeam={cooker:'cooker',bread_maker:'bread_maker',azegaj:'azegaj',server:'server'};
const rolesForTeam={
 cooker:[['cooker','Cooker'],['head_cooker','Head Cooker']],
 bread_maker:[['bread_maker','Injera / Bread Maker']],
 azegaj:[['azegaj','Azegaj (Preparer)']],
 server:[['server','Server']]
};
function Guard({children}){const u=get();if(!u||u.role!=='admin')return <Navigate to="/login" replace/>;if(u.must_change_password)return <Navigate to="/change-password" replace/>;return children}
function Layout({children}){
 const links=[
  {to:'/admin',label:'System Overview',icon:'dashboard'},
  {to:'/admin/students',label:'Students',icon:'users'},
  {to:'/admin/workers',label:'Workers',icon:'workers',bold:true,children:[
   {to:'/admin/workers',label:'Register Worker'},
   {to:'/admin/workers/roles',label:'Change Worker Role'}
  ]},
  {to:'/admin/system-accounts',label:'System Accounts',icon:'user'},
  {to:'/admin/view-users',label:'View Users',icon:'users'},
  {to:'/admin/messages',label:'Contact Messages',icon:'mail'},
  {to:'/admin/reports',label:'Reports',icon:'chart'}
 ];
 return <PortalLayout base="/admin" title="System Administrator" links={links}>{children}</PortalLayout>;
}
function AccountIcon({name,className='h-5 w-5'}){
 const paths={
  user:<><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></>,
  users:<><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  userPlus:<><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M19 8v6m-3-3h6"/></>,
  check:<><path d="m5 12 4 4L19 6"/></>,
  graduationCap:<><path d="m2 10 10-5 10 5-10 5-10-5Z"/><path d="M6 12v5c3.5 2.7 8.5 2.7 12 0v-5m4-2v6"/></>,
  idCard:<><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M6 16c.7-1.4 1.5-2 2.5-2s1.8.6 2.5 2m3-5h4m-4 3h4"/></>,
  building:<><path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h.01M15 9h.01M9 13h.01M15 13h.01M10 21v-4h4v4"/></>,
  search:<><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  layers:<><path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5m-18 5 9 5 9-5"/></>,
  swap:<><path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/></>,
  star:<><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/></>,
  calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></>,
  key:<><circle cx="8" cy="15" r="5"/><path d="m11.5 11.5 9-9m-3 3 3 3"/></>,
  eye:<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></>,
  edit:<><path d="m16 4 4 4L9 19l-5 1 1-5L16 4Z"/><path d="m14 6 4 4"/></>,
  refresh:<><path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M5.5 9A7 7 0 0 1 18 6l2 1m-16 10 2 1a7 7 0 0 0 12.5-3"/></>,
  power:<><path d="M12 2v10"/><path d="M18.4 5.6a9 9 0 1 1-12.8 0"/></>,
  shield:<><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
  phone:<><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 3.2a2 2 0 0 1-.6 1.7L7.1 10.5a16 16 0 0 0 6 6l1.9-1.9a2 2 0 0 1 1.7-.6l3.2.5a2 2 0 0 1 1.7 2Z"/></>,
  camera:<><path d="M14 4h-4L8 7H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2-3Z"/><circle cx="12" cy="13" r="3"/></>,
  plus:<><path d="M12 5v14m-7-7h14"/></>
 };
 return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}
function Accounts(){
 const {t}=useLanguage();
 const[f,setF]=useState({username:'',first_name:'',last_name:'',email:'',phone:'',role:'dean'});
 const[created,setCreated]=useState(false),[photo,setPhoto]=useState(null),[photoPreview,setPhotoPreview]=useState('');
 const[photoError,setPhotoError]=useState(''),[cameraOpen,setCameraOpen]=useState(false),[captureKey,setCaptureKey]=useState(0),[busy,setBusy]=useState(false);
 useEffect(()=>()=>{if(photoPreview.startsWith('blob:'))URL.revokeObjectURL(photoPreview)},[photoPreview]);
 const selectPhoto=file=>{
  setPhotoError('');
  if(file&&(!file.type.startsWith('image/')||file.size>5*1024*1024)){
   setPhoto(null);setPhotoPreview('');
   setPhotoError(t(file.type.startsWith('image/')?'Profile photo must be 5 MB or smaller.':'Profile photo must be an image.'));
   return;
  }
  setPhoto(file||null);setPhotoPreview(file?URL.createObjectURL(file):'');
 };
 const submit=async e=>{
  e.preventDefault();setCreated(false);setPhotoError('');
  if(!f.username.trim()||!f.first_name.trim()||!f.last_name.trim()||!f.phone.trim()){
   setPhotoError(t('Complete all required fields.'));
   return;
  }
  if(f.role==='admin'&&!f.email.trim()){
   setPhotoError(t('An email address is required for administrator accounts'));
   return;
  }
  if(!photo){setPhotoError(t('Profile photo is required.'));return}
  setBusy(true);
  try{
   const data=new FormData();
   for(const key of ['username','first_name','last_name','role','phone'])data.append(key,f[key].trim());
   if(f.role==='admin')data.append('email',f.email.trim());
   data.append('photo',photo);
   await api('/api/admin/users',{method:'POST',body:data});
   setF({username:'',first_name:'',last_name:'',email:'',phone:'',role:'dean'});
   setPhoto(null);setPhotoPreview('');setCameraOpen(false);setCaptureKey(value=>value+1);
   setCreated(true);
  }catch(error){setPhotoError(error.message)}
  finally{setBusy(false)}
 };
 return <>
  <form className="mb-5 w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900" onSubmit={submit}>
   <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-4 text-slate-900 dark:border-slate-700 dark:text-white">
    <AccountIcon name="userPlus" className="h-6 w-6 shrink-0"/>
    <h1 className="text-lg font-bold leading-tight tracking-tight sm:text-xl">{t('Create System Account')}</h1>
   </div>
   <div className="grid grid-cols-1 gap-4 p-4 sm:gap-5 sm:p-6 md:grid-cols-2">
    <label className="flex flex-col gap-1"><span>{t('Username')} <span className="text-red-600">*</span></span><span className="relative"><AccountIcon name="user" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><input className="field pl-10" autoComplete="off" maxLength="100" placeholder={t('Enter username')} required value={f.username} onChange={e=>setF({...f,username:e.target.value})}/></span></label>
    <label className="flex flex-col gap-1"><span>{t('First Name')} <span className="text-red-600">*</span></span><span className="relative"><AccountIcon name="user" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><input className="field pl-10" maxLength="75" placeholder={t('Enter first name')} required value={f.first_name} onChange={e=>setF({...f,first_name:e.target.value})}/></span></label>
    <label className="flex flex-col gap-1"><span>{t('Last Name')} <span className="text-red-600">*</span></span><span className="relative"><AccountIcon name="user" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><input className="field pl-10" maxLength="75" placeholder={t('Enter last name')} required value={f.last_name} onChange={e=>setF({...f,last_name:e.target.value})}/></span></label>
    <label className="flex flex-col gap-1"><span>{t('Role')} <span className="text-red-600">*</span></span><span className="relative"><AccountIcon name="shield" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><select className="field pl-10" required value={f.role} onChange={e=>setF({...f,role:e.target.value,email:''})}>{['admin','dean','manager','store_property'].map(role=><option key={role} value={role}>{t(role)}</option>)}</select></span></label>
    <label className="flex flex-col gap-1"><span>{t('Phone Number')} <span className="text-red-600">*</span></span><span className="relative"><AccountIcon name="phone" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><input className="field pl-10" type="tel" maxLength="30" placeholder="+251 9XX XXX XXX" required value={f.phone} onChange={e=>setF({...f,phone:e.target.value})}/></span></label>
    {f.role==='admin'&&<label className="flex flex-col gap-1"><span>{t('Admin Email')} <span className="text-red-600">*</span></span><input className="field" type="email" maxLength="255" autoComplete="email" required value={f.email} onChange={e=>setF({...f,email:e.target.value})}/></label>}
    <div className="grid gap-3 md:col-span-2">
     <label className="flex flex-col gap-1"><span>{t('Profile Photo')} <span className="text-red-600">*</span></span><span className="flex min-w-0 items-center gap-2"><input className="field min-w-0 flex-1 file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:font-semibold file:text-blue-700 dark:file:bg-slate-700 dark:file:text-blue-200" type="file" accept="image/*" aria-required="true" onChange={e=>selectPhoto(e.target.files?.[0]||null)}/><button type="button" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600" onClick={()=>setCameraOpen(value=>!value)} aria-label={t(cameraOpen?'Close Camera':'Open Camera / Capture Face')} title={t(cameraOpen?'Close Camera':'Open Camera / Capture Face')}><AccountIcon name="camera" className="h-5 w-5"/></button></span></label>
    </div>
    {photoError&&<p role="alert" className="text-sm font-semibold text-red-600 md:col-span-2">{t(photoError)}</p>}
    <div className="flex flex-wrap items-center gap-3 pt-2 md:col-span-2">
     <button className="btn bg-green-600 text-white hover:bg-green-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600" disabled={busy}><AccountIcon name="plus" className="mr-2 h-5 w-5"/>{busy?t('Creating...'):t('Create System Account')}</button>
    </div>
    <div className="md:col-span-2">
    <FaceCapture key={captureKey} open={cameraOpen} onOpenChange={setCameraOpen} photoPreview={photoPreview} photoLabel="Profile Photo" compactPreview hideToggle t={t}
     onCapture={(file,_descriptor,preview)=>{setPhoto(file);setPhotoPreview(preview);setPhotoError('')}}
     onClear={()=>{setPhoto(null);setPhotoPreview('')}}/>
    </div>
   </div>
  </form>
  {created&&<div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800" role="status"><span>{t('Account created successfully.')}</span><Link className="font-bold underline" to="/admin/view-users?tab=accounts">{t('View Accounts in View Users')} -&gt;</Link></div>}
 </>;
}
function SystemAccountsDirectory(){
 const {t}=useLanguage();
 const[r,setR]=useState([]),[q,setQ]=useState(''),[roleFilter,setRoleFilter]=useState('all'),[statusFilter,setStatusFilter]=useState('all'),[page,setPage]=useState(1);
 const[modal,setModal]=useState(null),[selected,setSelected]=useState(null),[edit,setEdit]=useState({first_name:'',last_name:'',email:'',role:'',team_group:''});
 const currentUser=get();
 const cannotDeactivate=user=>user.status==='active'
  &&((user.username||'').toLowerCase()==='admin'||String(user.id)===String(currentUser?.id));
 const roles=['admin','dean','manager','store_property','team_leader','server','checker','student'];
 const teams=['cooker','server','bread_maker','azegaj'];
 const load=useCallback(()=>api('/api/users').then(setR).catch(error=>alert(error.message)),[]);
 useEffect(()=>{load()},[load]);
 const filtered=r.filter(user=>{
  const search=q.trim().toLowerCase();
  return (!search||[user.full_name,user.username,user.email,user.student_id].some(value=>String(value||'').toLowerCase().includes(search)))
   &&(roleFilter==='all'||user.role===roleFilter)
   &&(statusFilter==='all'||user.status===statusFilter);
 });
 const pageSize=10;
 const pageCount=Math.max(1,Math.ceil(filtered.length/pageSize));
 const currentPage=Math.min(page,pageCount);
 const pageUsers=filtered.slice((currentPage-1)*pageSize,currentPage*pageSize);
 const openView=user=>{setSelected(user);setModal('view')};
 const openEdit=user=>{setSelected(user);setEdit({first_name:user.first_name||'',last_name:user.last_name||'',email:user.email||'',role:user.role,team_group:user.team_group||''});setModal('edit')};
 const saveEdit=async e=>{
  e.preventDefault();
  try{
   const payload={first_name:edit.first_name,last_name:edit.last_name,email:edit.role==='admin'?edit.email:null,role:edit.role,team_group:edit.role==='team_leader'?edit.team_group:null};
   await api(`/api/users/${selected.id}`,{method:'PUT',body:JSON.stringify(payload)});
   setModal(null);load();
  }catch(error){alert(error.message)}
 };
 const resetPassword=async user=>{
  if(!window.confirm(`Reset ${user.full_name}'s password to 12345678?`))return;
  try{await api(`/api/users/${user.id}/reset-password`,{method:'POST'});alert('Password reset to 12345678');load()}
  catch(error){alert(error.message)}
 };
 const toggleStatus=async user=>{
  try{await api(`/api/users/${user.id}/status`,{method:'PATCH',body:JSON.stringify({status:user.status==='active'?'inactive':'active'})});load()}
  catch(error){alert(error.message)}
 };
 const dateText=value=>{if(!value)return '-';const date=new Date(value);return Number.isNaN(date.getTime())?'-':date.toLocaleDateString()};
 const roleBadgeClasses={
  admin:'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200',
  dean:'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-200',
  manager:'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-200',
  store_property:'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  team_leader:'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-200',
  server:'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-200',
  checker:'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-200',
  student:'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
 };
 return <>
  <div className="grid grid-cols-1 gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:px-6 md:grid-cols-[1fr_180px_140px_auto]">
   <label className="relative block"><AccountIcon name="search" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><input className="field pl-10" placeholder={t('Search name, username, or student ID...')} aria-label={t('Search name, username, or student ID...')} value={q} onChange={event=>{setQ(event.target.value);setPage(1)}}/></label>
   <label className="relative block"><AccountIcon name="shield" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><select className="field pl-10" aria-label={t('Filter by role')} value={roleFilter} onChange={event=>{setRoleFilter(event.target.value);setPage(1)}}><option value="all">{t('All Roles')}</option>{roles.map(role=><option key={role} value={role}>{t(role)}</option>)}</select></label>
   <select className="field" aria-label={t('Filter by status')} value={statusFilter} onChange={event=>{setStatusFilter(event.target.value);setPage(1)}}><option value="all">{t('All')}</option><option value="active">{t('Active')}</option><option value="inactive">{t('Inactive')}</option></select>
   <button type="button" className="btn bg-blue-600 px-3 text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600" onClick={()=>{setPage(1);load()}}><AccountIcon name="refresh" className="mr-2 h-4 w-4"/>{t('Refresh')}</button>
  </div>
  <div className="w-full max-w-full overflow-x-auto">
   <table className="table min-w-[1100px]">
    <thead className="bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><tr>
     <th><span className="inline-flex items-center gap-2"><AccountIcon name="user" className="h-4 w-4"/>{t('Full Name')}</span></th>
     <th><span className="inline-flex items-center gap-2"><AccountIcon name="idCard" className="h-4 w-4"/>{t('Username')}</span></th>
     <th><span className="inline-flex items-center gap-2"><AccountIcon name="shield" className="h-4 w-4"/>{t('Role / Team')}</span></th>
     <th><span className="inline-flex items-center gap-2"><AccountIcon name="key" className="h-4 w-4"/>{t('Password Status')}</span></th>
     <th><span className="inline-flex items-center gap-2"><AccountIcon name="check" className="h-4 w-4"/>{t('Status')}</span></th>
     <th><span className="inline-flex items-center gap-2"><AccountIcon name="calendar" className="h-4 w-4"/>{t('Created Date')}</span></th>
     <th><span className="inline-flex items-center gap-2"><AccountIcon name="swap" className="h-4 w-4"/>{t('Actions')}</span></th>
    </tr></thead>
    <tbody>{pageUsers.map(user=><tr key={user.id}>
     <td><div className="flex items-center gap-3 whitespace-nowrap">{(user.avatar_url||user.photo_path)?<img src={user.avatar_url||user.photo_path} alt="" className="h-9 w-9 rounded-full object-cover"/>:<span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300"><AccountIcon name="user" className="h-5 w-5"/></span>}<span className="font-semibold text-slate-800 dark:text-slate-100">{user.full_name}</span></div></td>
     <td className="whitespace-nowrap">@{user.username}</td>
     <td><span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${roleBadgeClasses[user.role]||'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}`}><AccountIcon name="shield" className="h-4 w-4"/>{t(user.role)}</span>{user.team_group&&<div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t(user.team_group)}</div>}</td>
     <td><span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${user.must_change_password?'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200':'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-200'}`}>{t(user.must_change_password?'Must Change':'Updated')}</span></td>
     <td><span className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${user.status==='active'?'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-200':'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'}`}><span className={`h-2 w-2 rounded-full ${user.status==='active'?'bg-green-500':'bg-slate-400'}`}/>{t(user.status==='active'?'Active':'Inactive')}</span></td>
     <td className="whitespace-nowrap"><span className="inline-flex items-center gap-2"><AccountIcon name="calendar" className="h-4 w-4 text-slate-400"/>{dateText(user.created_at)}</span></td>
     <td className="whitespace-nowrap"><div className="flex items-center gap-1.5">
      <button className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-700 dark:bg-blue-950/40 dark:text-blue-200 dark:hover:bg-blue-900/60" onClick={()=>openView(user)}><AccountIcon name="eye" className="h-3.5 w-3.5"/>{t('View')}</button>
      <button className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-700 dark:bg-blue-950/40 dark:text-blue-200 dark:hover:bg-blue-900/60" onClick={()=>openEdit(user)}><AccountIcon name="edit" className="h-3.5 w-3.5"/>{t('Edit')}</button>
      <button className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-700 dark:bg-blue-950/40 dark:text-blue-200 dark:hover:bg-blue-900/60" onClick={()=>openEdit(user)}><AccountIcon name="swap" className="h-3.5 w-3.5"/>{t('Change Role')}</button>
      <button className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700" onClick={()=>resetPassword(user)}><AccountIcon name="key" className="h-3.5 w-3.5"/>{t('Reset')}</button>
      <button className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700" disabled={cannotDeactivate(user)} title={cannotDeactivate(user)?'You cannot deactivate the main admin account or your own active session.':''} onClick={()=>toggleStatus(user)}><AccountIcon name="power" className="h-3.5 w-3.5"/>{t(user.status==='active'?'Deactivate':'Activate')}</button>
     </div></td>
    </tr>)}</tbody>
   </table>
   {filtered.length===0&&<p className="p-5 text-slate-600 dark:text-slate-300">{t('No users match these filters.')}</p>}
  </div>
  <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5 dark:border-slate-700 dark:bg-slate-800/60">
   <p className="text-sm text-slate-600 dark:text-slate-300">{t('Total Users')}: <span className="font-bold text-slate-900 dark:text-white">{r.length}</span></p>
   <div className="flex items-center gap-2">
    <button type="button" className="btn border border-slate-300 bg-white px-3 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600" aria-label={t('Previous page')} disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)}>{'<'}</button>
    <span aria-current="page" className="inline-flex h-10 min-w-10 items-center justify-center rounded-lg bg-blue-600 px-3 font-bold text-white">{currentPage}</span>
    <button type="button" className="btn border border-slate-300 bg-white px-3 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600" aria-label={t('Next page')} disabled={currentPage>=pageCount} onClick={()=>setPage(currentPage+1)}>{'>'}</button>
   </div>
  </footer>
  {modal&&selected&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={()=>setModal(null)}>
   <div className="card max-h-[90vh] w-full max-w-xl overflow-auto p-6" onClick={e=>e.stopPropagation()}>
    {modal==='view'?<>
     <h2 className="mb-4 leading-tight tracking-tight text-base sm:text-lg lg:text-xl font-semibold">User Profile</h2>
     <dl className="grid gap-3 sm:grid-cols-2">{[['ID',selected.id],['Full Name',selected.full_name],['Username',selected.username],...(selected.role==='admin'?[['Email',selected.email||'-']]:[]),['Role',selected.role],['Team Group',selected.team_group||'-'],['Student ID',selected.student_id||'-'],['Status',selected.status],['Password Status',selected.must_change_password?'Must Change':'Updated'],['Created Date',selected.created_at?new Date(selected.created_at).toLocaleString():'-']].map(([label,value])=><div key={label}><dt className="text-sm text-slate-500">{label}</dt><dd className="font-semibold">{String(value)}</dd></div>)}</dl>
     <button className="btn btn-primary mt-5" onClick={()=>setModal(null)}>Close</button>
    </>:<>
     <h2 className="mb-4 leading-tight tracking-tight text-base sm:text-lg lg:text-xl font-semibold">Edit User</h2>
     <form className="grid gap-4" onSubmit={saveEdit}>
      <label className="flex flex-col gap-1"><span>First Name</span><input className="field" required value={edit.first_name} onChange={e=>setEdit({...edit,first_name:e.target.value})}/></label>
      <label className="flex flex-col gap-1"><span>Last Name</span><input className="field" required value={edit.last_name} onChange={e=>setEdit({...edit,last_name:e.target.value})}/></label>
       {edit.role==='admin'&&<label className="flex flex-col gap-1"><span>{t('Admin Email')} *</span><input className="field" type="email" required value={edit.email} onChange={e=>setEdit({...edit,email:e.target.value})}/><span className="text-xs text-slate-500">{t('Required for administrator password recovery.')}</span></label>}
      <label className="flex flex-col gap-1"><span>Role</span><select className="field" value={edit.role} onChange={e=>setEdit({...edit,role:e.target.value,team_group:e.target.value==='team_leader'?edit.team_group:''})}>{roles.map(role=><option key={role} value={role}>{role}</option>)}</select></label>
      {edit.role==='team_leader'&&<label className="flex flex-col gap-1"><span>Team Group</span><select className="field" required value={edit.team_group} onChange={e=>setEdit({...edit,team_group:e.target.value})}><option value="">Select Team Group</option>{teams.map(team=><option key={team} value={team}>{team}</option>)}</select></label>}
      <div className="flex gap-2"><button className="btn btn-primary">Save Changes</button><button type="button" className="btn" onClick={()=>setModal(null)}>Cancel</button></div>
     </form>
    </>}
   </div>
  </div>}
 </>;
}

function ViewUsers(){
 const {t}=useLanguage();
 const[searchParams,setSearchParams]=useSearchParams();
 const requestedTab=searchParams.get('tab');
 const activeTab=['accounts','students','workers'].includes(requestedTab)?requestedTab:'accounts';
 const tabs=[['accounts','System Accounts'],['students','Students'],['workers','Workers']];
 return <section className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
  <header className="flex items-center gap-3 border-b border-slate-200 px-6 py-4 text-slate-900 dark:border-slate-700 dark:text-white">
   <AccountIcon name="users" className="h-6 w-6 shrink-0"/>
   <h1 className="text-lg font-bold leading-tight tracking-tight sm:text-xl">{t('View Users')}</h1>
  </header>
  <div role="tablist" aria-label={t('User directory')} className="flex flex-wrap gap-2 px-4 pt-4 sm:px-6">
   {tabs.map(([value,label])=><button key={value} type="button" role="tab" aria-selected={activeTab===value} className={`rounded-lg px-4 py-2.5 text-sm font-bold transition-colors ${activeTab===value?'bg-blue-600 text-white shadow-sm':'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}`} onClick={()=>setSearchParams({tab:value})}>{t(label)}</button>)}
  </div>
  {activeTab==='accounts'&&<SystemAccountsDirectory/>}
  {activeTab==='students'&&<StudentsDirectory/>}
  {activeTab==='workers'&&<WorkersDirectory/>}
 </section>;
}

function Students(){
 const {t}=useLanguage();
 const[f,setF]=useState({student_id:'',first_name:'',last_name:'',department:''});
 const[message,setMessage]=useState('');
 const[photoFile,setPhotoFile]=useState(null),[photoDescriptor,setPhotoDescriptor]=useState(null),[photoPreview,setPhotoPreview]=useState(''),[cameraOpen,setCameraOpen]=useState(false),[photoError,setPhotoError]=useState('');
 const clearForm=()=>{setF({student_id:'',first_name:'',last_name:'',department:''});setPhotoFile(null);setPhotoDescriptor(null);setPhotoPreview('');setCameraOpen(false);setPhotoError('');const photo=document.querySelector('#studentPhoto');if(photo)photo.value=''};
 const selectPhoto=async event=>{
  const file=event.target.files?.[0];if(!file)return;
  setPhotoError('');
  try{
   const descriptor=await descriptorFromFile(file);
   if(!descriptor)throw new Error(t('No face detected. Position a clear face in the photo and try again.'));
   setPhotoFile(file);setPhotoDescriptor(descriptor);setPhotoPreview(URL.createObjectURL(file));
  }catch(error){setPhotoError(t(error.message));event.target.value=''}
 };
 const submit=async e=>{
  e.preventDefault();setMessage('');
  const data=new FormData();
  Object.entries(f).forEach(([key,value])=>data.append(key,value));
  if(photoFile)data.append('photo',photoFile);
  if(photoDescriptor)data.append('face_descriptor',JSON.stringify(photoDescriptor));
  setCameraOpen(false);
  try{await api('/api/students',{method:'POST',body:data});clearForm();setMessage('Student registered successfully.')}
  catch(error){alert(error.message)}
 };
 return <>
  <form className="mb-5 w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900" onSubmit={submit}>
   <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-4 text-slate-900 dark:border-slate-700 dark:text-white">
    <AccountIcon name="graduationCap" className="h-6 w-6 shrink-0"/>
    <h1 className="text-lg font-bold leading-tight tracking-tight sm:text-xl">{t('Student Registration')}</h1>
   </div>
   <div className="grid grid-cols-1 gap-4 p-4 sm:gap-5 sm:p-6 md:grid-cols-2">
    <label className="flex flex-col gap-1"><span>{t('Student ID')} <span className="text-red-600">*</span></span><span className="relative"><AccountIcon name="idCard" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><input className="field pl-10" required value={f.student_id} onChange={e=>setF({...f,student_id:e.target.value})}/></span></label>
    <label className="flex flex-col gap-1"><span>{t('First Name')} <span className="text-red-600">*</span></span><span className="relative"><AccountIcon name="user" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><input className="field pl-10" placeholder={t('Enter first name')} required value={f.first_name} onChange={e=>setF({...f,first_name:e.target.value})}/></span></label>
    <label className="flex flex-col gap-1"><span>{t('Last Name')} <span className="text-red-600">*</span></span><span className="relative"><AccountIcon name="user" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><input className="field pl-10" placeholder={t('Enter last name')} required value={f.last_name} onChange={e=>setF({...f,last_name:e.target.value})}/></span></label>
    <label className="flex flex-col gap-1"><span>{t('Department')} <span className="text-red-600">*</span></span><span className="relative"><AccountIcon name="building" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><select className="field pl-10" required value={f.department} onChange={e=>setF({...f,department:e.target.value})}><option value="" disabled>{t('Select department')}</option>{departments.map(department=><option key={department} value={department}>{t(department)}</option>)}</select></span></label>
    <div className="grid gap-3 md:col-span-2">
     <label className="flex flex-col gap-1"><span>{t('Student Photo')}</span><span className="flex min-w-0 items-center gap-2"><button type="button" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600" onClick={()=>setCameraOpen(value=>!value)} aria-label={t(cameraOpen?'Close Camera':'Open Camera / Capture Face')} title={t(cameraOpen?'Close Camera':'Open Camera / Capture Face')}><AccountIcon name="camera" className="h-5 w-5"/></button><input id="studentPhoto" className="field min-w-0 flex-1 file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:font-semibold file:text-blue-700 dark:file:bg-slate-700 dark:file:text-blue-200" type="file" accept="image/*" onChange={selectPhoto}/></span></label>
     {photoError&&<p role="alert" className="text-sm font-semibold text-red-600">{photoError}</p>}
     <FaceCapture open={cameraOpen} onOpenChange={setCameraOpen} photoPreview={photoPreview} compactPreview hideToggle plain t={t}
      onCapture={(file,descriptor,preview)=>{setPhotoFile(file);setPhotoDescriptor(descriptor);setPhotoPreview(preview)}}
      onClear={()=>{setPhotoFile(null);setPhotoDescriptor(null);setPhotoPreview('')}}/>
    </div>
    <div className="flex flex-wrap items-center gap-3 pt-2 md:col-span-2">
     <button className="btn bg-green-600 text-white hover:bg-green-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"><AccountIcon name="check" className="mr-2 h-5 w-5"/>{t('Register Student')}</button>
    </div>
   </div>
  </form>
  {message&&<div role="status" className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800"><span>{message}</span><Link className="font-bold underline" to="/admin/view-users?tab=students">View Students in View Users -&gt;</Link></div>}
 </>;
}

function Workers(){
 const[f,setF]=useState({first_name:'',last_name:'',team_group:'cooker',phone:''});
 const[message,setMessage]=useState(''),[photo,setPhoto]=useState(null),[photoDescriptor,setPhotoDescriptor]=useState(null);
 const[photoPreview,setPhotoPreview]=useState(''),[cameraOpen,setCameraOpen]=useState(false),[photoError,setPhotoError]=useState(''),[captureKey,setCaptureKey]=useState(0);
 const {t}=useLanguage();
 useEffect(()=>()=>{if(photoPreview.startsWith('blob:'))URL.revokeObjectURL(photoPreview)},[photoPreview]);
 const submit=async e=>{
  e.preventDefault();setMessage('');setPhotoError('');
  try{
   const data=new FormData();
   Object.entries(f).forEach(([key,value])=>data.append(key,value));
   if(photo)data.append('photo',photo);
   if(photoDescriptor)data.append('face_descriptor',JSON.stringify(photoDescriptor));
   await api('/api/workers',{method:'POST',body:data});
   setF({first_name:'',last_name:'',team_group:'cooker',phone:''});
   setPhoto(null);setPhotoDescriptor(null);setPhotoPreview('');setCameraOpen(false);setCaptureKey(value=>value+1);
   setMessage('Worker registered successfully.');
  }catch(error){setPhotoError(error.message)}
 };
 const selectPhoto=async file=>{
  setPhotoError('');
  setPhoto(file||null);setPhotoDescriptor(null);setPhotoPreview(file?URL.createObjectURL(file):'');
  if(!file)return;
  try{
   const descriptor=await descriptorFromFile(file);
   if(!descriptor)throw new Error(t('No face detected. Position a clear face in the photo and try again.'));
   setPhotoDescriptor(descriptor);
  }catch(error){setPhotoError(error.message);setPhoto(null);setPhotoPreview('')}
 };
 return <>
  <form className="mb-5 w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900" onSubmit={submit}>
   <div className="flex items-center gap-3 border-b border-slate-200 px-6 py-4 text-slate-900 dark:border-slate-700 dark:text-white">
    <AccountIcon name="users" className="h-6 w-6 shrink-0"/>
    <h1 className="text-lg font-bold leading-tight tracking-tight sm:text-xl">{t('Register Worker')}</h1>
   </div>
   <div className="grid grid-cols-1 gap-4 p-4 sm:gap-5 sm:p-6 md:grid-cols-2">
    <label className="flex flex-col gap-1"><span>{t('First Name')} <span className="text-red-600">*</span></span><span className="relative"><AccountIcon name="user" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><input className="field pl-10" placeholder={t('Enter first name')} required value={f.first_name} onChange={e=>setF({...f,first_name:e.target.value})}/></span></label>
    <label className="flex flex-col gap-1"><span>{t('Last Name')} <span className="text-red-600">*</span></span><span className="relative"><AccountIcon name="user" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><input className="field pl-10" placeholder={t('Enter last name')} required value={f.last_name} onChange={e=>setF({...f,last_name:e.target.value})}/></span></label>
    <label className="flex flex-col gap-1"><span>{t('Assigned Team')}</span><span className="relative"><AccountIcon name="users" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><select className="field pl-10" required value={f.team_group} onChange={e=>setF({...f,team_group:e.target.value})}>{workerTeams.map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}</select></span></label>
    <label className="flex flex-col gap-1"><span>{t('Phone Number')}</span><span className="relative"><AccountIcon name="phone" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><input className="field pl-10" type="tel" placeholder="+251 9XX XXX XXX" value={f.phone} onChange={e=>setF({...f,phone:e.target.value})}/></span></label>
    <div className="grid gap-3 md:col-span-2">
     <label className="flex flex-col gap-1"><span>{t('Worker Photo')} ({t('optional')})</span><span className="flex min-w-0 items-center gap-2"><button type="button" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600" onClick={()=>setCameraOpen(value=>!value)} aria-label={t(cameraOpen?'Close Camera':'Open Camera / Capture Face')} title={t(cameraOpen?'Close Camera':'Open Camera / Capture Face')}><AccountIcon name="camera" className="h-5 w-5"/></button><input className="field min-w-0 flex-1 file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:font-semibold file:text-blue-700 dark:file:bg-slate-700 dark:file:text-blue-200" type="file" accept="image/*" onChange={event=>selectPhoto(event.target.files?.[0]||null)}/></span></label>
     <FaceCapture key={captureKey} open={cameraOpen} onOpenChange={setCameraOpen} photoPreview={photoPreview} compactPreview hideToggle t={t}
      onCapture={(file,descriptor,preview)=>{setPhoto(file);setPhotoDescriptor(descriptor);setPhotoPreview(preview);setPhotoError('')}}
      onClear={()=>{setPhoto(null);setPhotoDescriptor(null);setPhotoPreview('')}}/>
     {photoError&&<p role="alert" className="text-sm font-semibold text-red-600">{t(photoError)}</p>}
    </div>
    <div className="flex flex-wrap items-center gap-3 pt-2 md:col-span-2">
     <button className="btn bg-green-600 text-white hover:bg-green-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"><AccountIcon name="check" className="mr-2 h-5 w-5"/>{t('Register Worker')}</button>
    </div>
   </div>
  </form>
  {message&&<div role="status" className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800"><span>{message}</span><Link className="font-bold underline" to="/admin/view-users?tab=workers">View Workers in View Users -&gt;</Link></div>}
 </>;
}
function WorkerFaceEnrollment({worker,onClose,onSaved}){
 const {t}=useLanguage();
 const[photo,setPhoto]=useState(null),[descriptor,setDescriptor]=useState(null),[preview,setPreview]=useState(worker.photo_path||'');
 const[cameraOpen,setCameraOpen]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>()=>{if(preview.startsWith('blob:'))URL.revokeObjectURL(preview)},[preview]);
 const selectPhoto=async file=>{
  setError('');setPhoto(file||null);setDescriptor(null);setPreview(file?URL.createObjectURL(file):(worker.photo_path||''));
  if(!file)return;
  try{
   const nextDescriptor=await descriptorFromFile(file);
   if(!nextDescriptor)throw new Error(t('No face detected. Position a clear face in the photo and try again.'));
   setDescriptor(nextDescriptor);
  }catch(photoError){setError(photoError.message);setPhoto(null);setPreview(worker.photo_path||'')}
 };
 const save=async event=>{
  event.preventDefault();setError('');
  if(!photo||!descriptor){setError(t('Select a worker photo with a clear face.'));return}
  setBusy(true);
  try{
   const data=new FormData();
   data.append('photo',photo);data.append('face_descriptor',JSON.stringify(descriptor));
   const updated=await api(`/api/workers/${worker.id}/face`,{method:'PATCH',body:data});
   onSaved(updated);
  }catch(saveError){setError(saveError.message)}
  finally{setBusy(false)}
 };
 return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
  <section className="card w-full max-w-xl p-5" role="dialog" aria-modal="true" aria-labelledby="worker-face-title" onClick={event=>event.stopPropagation()}>
   <h2 id="worker-face-title" className="mb-1 leading-tight tracking-tight text-base sm:text-lg lg:text-xl font-semibold">{t('Register Worker Face')}</h2>
   <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">{worker.full_name}</p>
   <form className="grid gap-3" onSubmit={save}>
    <label className="flex flex-col gap-1"><span>{t('Worker Photo')}</span><input className="field" type="file" accept="image/*" onChange={event=>selectPhoto(event.target.files?.[0]||null)}/></label>
    {preview&&<img src={preview} alt={t('Worker Photo')} className="h-40 w-full rounded-xl object-cover"/>}
    <FaceCapture open={cameraOpen} onOpenChange={setCameraOpen} photoPreview={preview} t={t}
     onCapture={(file,nextDescriptor,nextPreview)=>{setPhoto(file);setDescriptor(nextDescriptor);setPreview(nextPreview);setError('')}}
     onClear={()=>{setPhoto(null);setDescriptor(null);setPreview(worker.photo_path||'')}}/>
    {error&&<p role="alert" className="text-sm font-semibold text-red-600">{t(error)}</p>}
    <div className="flex flex-wrap gap-2"><button className="btn btn-primary" disabled={busy}>{busy?t('Saving...'):t('Save Face Photo')}</button><button type="button" className="btn" onClick={onClose}>{t('Cancel')}</button></div>
   </form>
  </section>
 </div>;
}
function StudentsDirectory(){
 const {t}=useLanguage();
 const[students,setStudents]=useState([]);
 const load=useCallback(()=>api('/api/students').then(setStudents).catch(error=>alert(error.message)),[]);
 useEffect(()=>{load()},[load]);
  const[q,setQ]=useState(''),[campus,setCampus]=useState('all'),[status,setStatus]=useState('all'),[qr,setQr]=useState(null);
  const[editingStudent,setEditingStudent]=useState(null),[editStudent,setEditStudent]=useState({first_name:'',last_name:'',student_id:'',department:'',card_uid:''}),[studentEditError,setStudentEditError]=useState('');
  const[studentPhoto,setStudentPhoto]=useState(null),[studentPhotoPreview,setStudentPhotoPreview]=useState('');
  const[studentPhotoDescriptor,setStudentPhotoDescriptor]=useState(null),[studentCameraOpen,setStudentCameraOpen]=useState(false);
  const[statusDialog,setStatusDialog]=useState(null),[statusReason,setStatusReason]=useState(''),[statusNote,setStatusNote]=useState(''),[statusError,setStatusError]=useState('');
  const[statusSchedule,setStatusSchedule]=useState('every_morning'),[statusFromDate,setStatusFromDate]=useState(todayInAddis()),[statusToDate,setStatusToDate]=useState(todayInAddis()),[statusStartTime,setStatusStartTime]=useState('06:00'),[statusEndTime,setStatusEndTime]=useState('10:30');
  const filtered=students.filter(student=>{
   const search=q.trim().toLowerCase();
   return (!search||[student.student_id,student.full_name,student.department].some(value=>String(value||'').toLowerCase().includes(search)))
    &&(campus==='all'||student.campus===campus)&&(status==='all'||student.status===status);
  });
  const openStatusDialog=student=>{
    setStatusDialog(student);setStatusReason('');setStatusNote('');setStatusError('');
    setStatusSchedule('every_morning');setStatusFromDate(todayInAddis());setStatusToDate(todayInAddis());
    setStatusStartTime('06:00');setStatusEndTime('10:30');
  };
  const saveStatus=async event=>{
    event.preventDefault();setStatusError('');
    const deactivating=statusDialog.configured_status==='active';
    if(deactivating&&!statusReason){setStatusError(t('Select a deactivation reason.'));return;}
    if(statusReason==='Other'&&!statusNote.trim()){setStatusError(t('Enter a custom deactivation reason.'));return;}
    if(deactivating&&(!statusFromDate||!statusToDate||statusFromDate>statusToDate)){setStatusError(t('Select a valid date range.'));return;}
    if(deactivating&&statusSchedule!=='all_day'&&(!statusStartTime||!statusEndTime)){setStatusError(t('Enter valid start and end times.'));return;}
   try{
    await api(`/api/students/${encodeURIComponent(statusDialog.student_id)}/status`,{method:'PATCH',body:JSON.stringify({
     status:deactivating?'inactive':'active',reason:statusReason,note:statusNote,
     fromDate:statusFromDate,toDate:statusToDate,startTime:statusSchedule==='all_day'?null:statusStartTime,
     endTime:statusSchedule==='all_day'?null:statusEndTime,schedule:statusSchedule
    })});
    setStatusDialog(null);await load();
   }catch(error){setStatusError(t(error.message))}
  };
  const scheduleText=student=>{
   const from=typeof student.status_from_date==='string'?student.status_from_date.slice(0,10):'';
   const to=typeof student.status_to_date==='string'?student.status_to_date.slice(0,10):'';
   if(!from||!to)return '';
   const range=`${from} – ${to}`;
   if(student.status_schedule==='all_day')return `${t('All Day')} · ${range}`;
   const times=`${String(student.status_start_time||'').slice(0,5)}–${String(student.status_end_time||'').slice(0,5)}`;
   if(student.status_schedule==='every_morning')return `${t('Every Morning (Breakfast window)')} · ${times} · ${range}`;
   return `${t('Specific Time Window')} · ${times} · ${range}`;
  };
  const openStudentEdit=student=>{
   const [legacyFirst,...legacyLast]=(student.full_name||'').trim().split(/\s+/);
   setEditingStudent(student);
   setEditStudent({
    first_name:student.first_name||legacyFirst||'',
    last_name:student.last_name||legacyLast.join(' '),
    student_id:student.student_id||'',
    department:student.department||'',
    card_uid:student.card_uid||''
   });
   setStudentPhoto(null);setStudentPhotoDescriptor(null);setStudentPhotoPreview(student.photo_path||'');setStudentCameraOpen(false);
   setStudentEditError('');
  };
  const selectStudentPhoto=event=>{
   const file=event.target.files?.[0];
   if(!file)return;
   setStudentEditError('');
   descriptorFromFile(file).then(descriptor=>{
    if(!descriptor)throw new Error(t('No face detected. Position a clear face in the photo and try again.'));
    setStudentPhoto(file);setStudentPhotoDescriptor(descriptor);setStudentPhotoPreview(URL.createObjectURL(file));
   }).catch(error=>{setStudentEditError(t(error.message));event.target.value=''});
  };
  const saveStudent=async event=>{
   event.preventDefault();setStudentEditError('');
   try{
    const data=new FormData();
    data.append('first_name',editStudent.first_name.trim());
    data.append('last_name',editStudent.last_name.trim());
    data.append('student_id',editStudent.student_id.trim());
    data.append('department',editStudent.department.trim());
    data.append('card_uid',editStudent.card_uid.trim()||'');
    if(studentPhoto)data.append('photo',studentPhoto);
    if(studentPhotoDescriptor)data.append('face_descriptor',JSON.stringify(studentPhotoDescriptor));
    setStudentCameraOpen(false);
    await api(`/api/students/${encodeURIComponent(editingStudent.student_id)}`,{
     method:'PATCH',
     body:data
    });
    setEditingStudent(null);await load();
   }catch(error){setStudentEditError(t(error.message))}
  };
  return <>
   <h2 className="mb-4 leading-tight tracking-tight text-base sm:text-lg lg:text-xl font-semibold">Students</h2>
   <div className="card mb-5 grid gap-3 p-4 md:grid-cols-3">
    <input className="field" placeholder="Search ID, name, or department" aria-label="Search students" value={q} onChange={e=>setQ(e.target.value)}/>
    <select className="field" aria-label="Filter students by campus" value={campus} onChange={e=>setCampus(e.target.value)}><option value="all">All Campuses</option>{campuses.map(value=><option key={value} value={value}>{value}</option>)}</select>
    <select className="field" aria-label="Filter students by status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All Statuses</option><option value="active">active</option><option value="inactive">inactive</option></select>
   </div>
   <div className="card overflow-auto"><table className="table">
    <thead><tr><th>Photo</th><th>ID</th><th>Name</th><th>Department</th><th>Campus</th><th>Card UID</th><th>Status / Reason</th><th>QR</th><th>Action</th></tr></thead>
    <tbody>{filtered.map(student=><tr key={student.student_id}>
     <td>{student.photo_path?<img src={student.photo_path} alt={`${student.full_name} student photo`} className="h-12 w-12 rounded-full object-cover"/>:'-'}</td>
     <td>{student.student_id}</td><td>{student.full_name}</td><td>{student.department||'-'}</td><td>{student.campus}</td><td>{student.card_uid||'-'}</td>
     <td><span className={`rounded-full px-3 py-1 text-sm font-bold ${student.status==='active'?'bg-green-100 text-green-700':'bg-red-100 text-red-700'}`}>{t(student.status)}</span>{student.configured_status==='inactive'&&<div className="mt-1 max-w-52 text-xs text-slate-600" title={student.status_note||student.status_reason}><div className="font-semibold">{t(student.status_reason||'No reason')}</div>{student.status_note&&<div>{t(student.status_note)}</div>}<div>{scheduleText(student)}</div></div>}</td>
     <td><button className="btn" onClick={()=>setQr(student)}>Print QR</button></td>
     <td className="whitespace-nowrap"><button className="btn mr-2" onClick={()=>openStudentEdit(student)}>{t('Edit Student')}</button><button className="btn" onClick={()=>openStatusDialog(student)}>{t(student.configured_status==='active'?'Deactivate':'Reactivate')}</button></td>
    </tr>)}</tbody>
   </table>{filtered.length===0&&<p className="p-5 text-slate-600">No students match these filters.</p>}</div>
   {statusDialog&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={()=>setStatusDialog(null)}><div className="w-full max-w-md mx-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8" onClick={event=>event.stopPropagation()}>
    <h3 className="mb-1 leading-snug tracking-tight text-sm sm:text-base lg:text-lg font-semibold">{t(statusDialog.configured_status==='active'?'Deactivate Student':'Reactivate Student')}</h3>
    <p className="mb-4 text-sm text-slate-600">{statusDialog.full_name} · {statusDialog.student_id}</p>
    <form className="grid gap-4" onSubmit={saveStatus}>
     <label className="flex flex-col gap-1"><span>{t(statusDialog.configured_status==='active'?'Deactivation Reason':'Reactivation Note (optional)')}</span><select className="field" required={statusDialog.configured_status==='active'} value={statusReason} onChange={event=>setStatusReason(event.target.value)}><option value="">{t('Select a reason')}</option>{statusDialog.configured_status==='active'?<>
      <option value="Fasting">{t('Fasting')}</option><option value="Medical / Leave">{t('Medical / Leave')}</option><option value="Card Issue">{t('Card Issue')}</option><option value="Other">{t('Other')}</option>
     </>:<><option value="Returned to campus">{t('Returned to campus')}</option><option value="Card restored / replaced">{t('Card restored / replaced')}</option><option value="Other">{t('Other')}</option></>}</select></label>
     {statusDialog.configured_status==='active'&&<>
      <label className="flex flex-col gap-1"><span>{t('Schedule / Time Window')}</span><select className="field" value={statusSchedule} onChange={event=>{
       const value=event.target.value;setStatusSchedule(value);
       if(value==='every_morning'){setStatusStartTime('06:00');setStatusEndTime('10:30');}
       else if(value==='specific'){setStatusStartTime(statusStartTime||'06:00');setStatusEndTime(statusEndTime||'10:30');}
       else{setStatusStartTime('');setStatusEndTime('');}
      }}><option value="every_morning">{t('Every Morning (Breakfast window)')}</option><option value="specific">{t('Specific Time Window')}</option><option value="all_day">{t('All Day')}</option></select></label>
      <div className="grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-1"><span>{t('From Date')}</span><input className="field" type="date" required value={statusFromDate} onChange={event=>setStatusFromDate(event.target.value)}/></label><label className="flex flex-col gap-1"><span>{t('To Date')}</span><input className="field" type="date" required min={statusFromDate} value={statusToDate} onChange={event=>setStatusToDate(event.target.value)}/></label></div>
      {statusSchedule!=='all_day'&&<div className="grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-1"><span>{t('Start Time')}</span><input className="field" type="time" required value={statusStartTime} onChange={event=>setStatusStartTime(event.target.value)}/></label><label className="flex flex-col gap-1"><span>{t('End Time')}</span><input className="field" type="time" required value={statusEndTime} onChange={event=>setStatusEndTime(event.target.value)}/></label></div>}
     </>}
     {(statusReason==='Other'||statusDialog.configured_status==='inactive')&&<label className="flex flex-col gap-1"><span>{t(statusReason==='Other'?'Custom Reason':'Optional Note')}</span><textarea className="field" required={statusReason==='Other'} rows="3" value={statusNote} onChange={event=>setStatusNote(event.target.value)} placeholder={t(statusReason==='Other'?'Explain the deactivation reason':'Add a reactivation note')}/></label>}
     {statusError&&<p role="alert" className="text-sm font-semibold text-red-700">{statusError}</p>}
     <div className="flex flex-wrap gap-2"><button className="btn btn-primary">{t(statusDialog.configured_status==='active'?'Deactivate Student':'Reactivate Student')}</button><button type="button" className="btn" onClick={()=>setStatusDialog(null)}>{t('Cancel')}</button></div>
    </form>
   </div></div>}
   {editingStudent&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={()=>setEditingStudent(null)}><div className="w-full max-w-lg mx-auto max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8" onClick={event=>event.stopPropagation()}>
    <h3 className="mb-1 leading-snug tracking-tight text-sm sm:text-base lg:text-lg font-semibold">{t('Edit Student')}</h3><p className="mb-4 text-sm text-slate-600">{editingStudent.full_name} · {editingStudent.student_id}</p>
    <form className="grid gap-4" onSubmit={saveStudent}>
     <label className="flex flex-col gap-1"><span>{t('First Name')}</span><input className="field" required value={editStudent.first_name} onChange={event=>setEditStudent({...editStudent,first_name:event.target.value})}/></label>
     <label className="flex flex-col gap-1"><span>{t('Last Name')}</span><input className="field" required value={editStudent.last_name} onChange={event=>setEditStudent({...editStudent,last_name:event.target.value})}/></label>
     <label className="flex flex-col gap-1"><span>{t('Student ID')}</span><input className="field" required value={editStudent.student_id} onChange={event=>setEditStudent({...editStudent,student_id:event.target.value})}/></label>
     <label className="flex flex-col gap-1"><span>{t('Department')}</span><select className="field" required value={editStudent.department} onChange={event=>setEditStudent({...editStudent,department:event.target.value})}><option value="" disabled>{t('Select department')}</option>{editStudent.department&&!departments.includes(editStudent.department)&&<option value={editStudent.department}>{t(editStudent.department)}</option>}{departments.map(department=><option key={department} value={department}>{t(department)}</option>)}</select></label>
     <label className="flex flex-col gap-1"><span>{t('Card UID (optional)')}</span><input className="field" autoFocus value={editStudent.card_uid} onChange={event=>setEditStudent({...editStudent,card_uid:event.target.value})} placeholder={t("Tap or enter the student's RFID UID")}/></label>
     <div className="grid items-center gap-4 sm:grid-cols-[96px_1fr]">
      <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
       {studentPhotoPreview?<img src={studentPhotoPreview} alt={t('Student Photo')} className="h-full w-full object-cover"/>:<span className="text-sm text-slate-500">{t('No photo')}</span>}
      </div>
      <label className="flex flex-col gap-1"><span>{t('Student Photo')}</span><input className="field" type="file" accept="image/*" onChange={selectStudentPhoto}/></label>
     </div>
     <FaceCapture open={studentCameraOpen} onOpenChange={setStudentCameraOpen} photoPreview={studentPhotoPreview} t={t}
      onCapture={(file,descriptor,preview)=>{setStudentPhoto(file);setStudentPhotoDescriptor(descriptor);setStudentPhotoPreview(preview)}}
      onClear={()=>{setStudentPhoto(null);setStudentPhotoDescriptor(null);setStudentPhotoPreview(editingStudent.photo_path||'')}}/>
     {studentEditError&&<p role="alert" className="text-sm text-red-700">{studentEditError}</p>}
     <div className="flex flex-wrap gap-2"><button className="btn btn-primary">{t('Save Changes')}</button><button type="button" className="btn" onClick={()=>setEditingStudent(null)}>{t('Cancel')}</button></div>
    </form>
   </div></div>}
   {qr&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={()=>setQr(null)}><div className="card p-6 text-center" onClick={e=>e.stopPropagation()}><h3 className="leading-snug tracking-tight text-sm sm:text-base lg:text-lg font-semibold">{qr.full_name}</h3><p className="mb-4">{qr.student_id}</p><QRCodeSVG value={qr.qr_code||`MAU-${qr.student_id}`} size={180}/><div><button className="btn btn-primary mr-2 mt-4" onClick={()=>window.print()}>Print</button><button className="btn mt-4" onClick={()=>setQr(null)}>Close</button></div></div></div>}
  </>;
}
function WorkerRoleChanges(){
 const {t}=useLanguage();
  const[workers,setWorkers]=useState([]);
  const[q,setQ]=useState(''),[team,setTeam]=useState('all'),[page,setPage]=useState(1),[selected,setSelected]=useState(null),[edit,setEdit]=useState(null);
  const[notice,setNotice]=useState('');
  const load=useCallback(()=>api('/api/workers').then(setWorkers).catch(error=>alert(error.message)),[]);
  useEffect(()=>{load()},[load]);
  const filtered=workers.filter(worker=>{
   const search=q.trim().toLowerCase();
   return (!search||[worker.full_name,worker.phone,worker.worker_role].some(value=>String(value||'').toLowerCase().includes(search)))
    &&(team==='all'||worker.team_group===team);
  });
  const pageSize=10;
  const pageCount=Math.max(1,Math.ceil(filtered.length/pageSize));
  const currentPage=Math.min(page,pageCount);
  const pageWorkers=filtered.slice((currentPage-1)*pageSize,currentPage*pageSize);
  const openEdit=worker=>{
   setNotice('');
   setSelected(worker);
   setEdit({worker_role:worker.worker_role||roleForTeam[worker.team_group]||'',is_leader:Boolean(worker.is_leader)});
  };
  const save=async e=>{
   e.preventDefault();
   const previousLeader=workers.find(worker=>worker.team_group===selected.team_group&&worker.is_leader&&worker.id!==selected.id);
   if(edit.is_leader&&previousLeader&&!window.confirm(`${previousLeader.full_name} will be replaced as Team Leader and returned to a regular team-member role. Continue?`))return;
   try{
    const result=await api(`/api/workers/${selected.id}`,{method:'PATCH',body:JSON.stringify(edit)});
    setNotice(result.replaced_leader
     ?`${result.replaced_leader.full_name} was replaced as Team Leader and is now a regular team member. ${selected.full_name} is now the Team Leader.`
     :edit.is_leader?`${selected.full_name} is now the Team Leader.`:'Worker role and Team Leader assignment updated.');
    setSelected(null);setEdit(null);await load();
   }catch(error){alert(error.message)}
  };
  const roleLabel=value=>workerRoles.find(([key])=>key===value)?.[1]||value||'-';
  const teamLabel=value=>workerTeams.find(([key])=>key===value)?.[1]||value||'-';
  const editRoles=selected?(rolesForTeam[selected.team_group]||[]).some(([value])=>value===edit?.worker_role)
   ?rolesForTeam[selected.team_group]
   :[...(rolesForTeam[selected.team_group]||[]),[edit?.worker_role,roleLabel(edit?.worker_role)]]
   :[];
  const teamBadgeClasses={
   cooker:'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200',
   bread_maker:'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-200',
   azegaj:'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-200',
   server:'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
  };
  const roleBadgeClasses={
   cooker:'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200',
   head_cooker:'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200',
   bread_maker:'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-200',
   azegaj:'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-200',
   server:'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
  };
  return <>
   <section className="mb-5 w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
    <header className="flex items-center gap-3 border-b border-slate-200 px-6 py-4 text-slate-900 dark:border-slate-700 dark:text-white">
     <AccountIcon name="swap" className="h-6 w-6 shrink-0"/>
     <h1 className="text-lg font-bold leading-tight tracking-tight sm:text-xl">{t('Change Worker Role')}</h1>
    </header>
    <div className="grid grid-cols-1 gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:px-6 md:grid-cols-[1fr_260px]">
     <label className="relative block"><AccountIcon name="search" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><input className="field pl-10" placeholder={t('Search by name, phone, or role...')} aria-label={t('Search by name, phone, or role...')} value={q} onChange={event=>{setQ(event.target.value);setPage(1)}}/></label>
     <label className="relative block"><AccountIcon name="layers" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"/><select className="field pl-10" aria-label={t('Filter workers by team')} value={team} onChange={event=>{setTeam(event.target.value);setPage(1)}}><option value="all">{t('All Teams')}</option>{workerTeams.map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}</select></label>
    </div>
    {notice&&<p role="status" className="mx-4 mt-4 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800 dark:border-green-800 dark:bg-green-950 dark:text-green-200 sm:mx-6">{t(notice)}</p>}
    <div className="w-full max-w-full overflow-x-auto">
     <table className="table min-w-[880px]">
      <thead className="bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><tr>
       <th><span className="inline-flex items-center gap-2"><AccountIcon name="user" className="h-4 w-4"/>{t('Name')}</span></th>
       <th><span className="inline-flex items-center gap-2"><AccountIcon name="users" className="h-4 w-4"/>{t('Team')}</span></th>
       <th><span className="inline-flex items-center gap-2"><AccountIcon name="shield" className="h-4 w-4"/>{t('Role')}</span></th>
       <th><span className="inline-flex items-center gap-2"><AccountIcon name="star" className="h-4 w-4"/>{t('Team Leader')}</span></th>
       <th><span className="inline-flex items-center gap-2"><AccountIcon name="phone" className="h-4 w-4"/>{t('Phone')}</span></th>
       <th><span className="inline-flex items-center gap-2"><AccountIcon name="swap" className="h-4 w-4"/>{t('Actions')}</span></th>
      </tr></thead>
      <tbody>{pageWorkers.map(worker=><tr key={worker.id}>
       <td><div className="flex items-center gap-3 whitespace-nowrap">{worker.photo_path?<img src={worker.photo_path} alt="" className="h-9 w-9 rounded-full object-cover"/>:<span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300"><AccountIcon name="user" className="h-5 w-5"/></span>}<span className="font-semibold text-slate-800 dark:text-slate-100">{worker.full_name}</span></div></td>
       <td><span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${teamBadgeClasses[worker.team_group]||'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}`}><AccountIcon name="users" className="h-4 w-4"/>{t(teamLabel(worker.team_group))}</span></td>
       <td><span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${roleBadgeClasses[worker.worker_role]||'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}`}><AccountIcon name="shield" className="h-4 w-4"/>{t(roleLabel(worker.worker_role))}</span></td>
       <td>{worker.is_leader?<span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-700 dark:bg-blue-900/40 dark:text-blue-200"><AccountIcon name="star" className="h-4 w-4"/>{t('Team Leader')}</span>:<span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-700 dark:bg-green-900/40 dark:text-green-200"><AccountIcon name="check" className="h-4 w-4"/>{t('Member')}</span>}</td>
       <td className="whitespace-nowrap"><span className="inline-flex items-center gap-2"><AccountIcon name="phone" className="h-4 w-4 text-slate-400"/>{worker.phone||'-'}</span></td>
       <td className="whitespace-nowrap"><button className="btn border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-blue-700 dark:bg-blue-950/40 dark:text-blue-200 dark:hover:bg-blue-900/60" onClick={()=>openEdit(worker)}><AccountIcon name="swap" className="mr-2 h-4 w-4"/>{t('Change Role')}</button></td>
      </tr>)}</tbody>
     </table>
     {filtered.length===0&&<p className="p-5 text-slate-600 dark:text-slate-300">{t('No workers match these filters.')}</p>}
    </div>
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5 dark:border-slate-700 dark:bg-slate-800/60">
     <p className="text-sm text-slate-600 dark:text-slate-300">{t('Total Workers')}: <span className="font-bold text-slate-900 dark:text-white">{workers.length}</span></p>
     <div className="flex items-center gap-2">
      <button type="button" className="btn border border-slate-300 bg-white px-3 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600" aria-label={t('Previous page')} disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)}>{'<'}</button>
      <span aria-current="page" className="inline-flex h-10 min-w-10 items-center justify-center rounded-lg bg-blue-600 px-3 font-bold text-white">{currentPage}</span>
      <button type="button" className="btn border border-slate-300 bg-white px-3 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600" aria-label={t('Next page')} disabled={currentPage>=pageCount} onClick={()=>setPage(currentPage+1)}>{'>'}</button>
     </div>
    </footer>
   </section>
   {selected&&edit&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={()=>{setSelected(null);setEdit(null)}}><div className="card w-full max-w-lg p-6" onClick={e=>e.stopPropagation()}>
    <h2 className="mb-1 leading-tight tracking-tight text-base sm:text-lg lg:text-xl font-semibold">Change Worker Role</h2><p className="mb-4 text-sm text-slate-600">{selected.full_name} · {teamLabel(selected.team_group)}</p>
    <form className="grid gap-4" onSubmit={save}>
     <label className="flex flex-col gap-1"><span>Worker Role</span><select className="field" required value={edit.worker_role} onChange={e=>setEdit({...edit,worker_role:e.target.value})}>{editRoles.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
     <label className="flex items-center gap-2"><input type="checkbox" checked={edit.is_leader} onChange={e=>setEdit({...edit,is_leader:e.target.checked})}/>Team Leader</label>
     <div className="flex gap-2"><button className="btn btn-primary">Save Changes</button><button type="button" className="btn" onClick={()=>{setSelected(null);setEdit(null)}}>Cancel</button></div>
    </form>
   </div></div>}
  </>;
}
function WorkersDirectory(){
 const[workers,setWorkers]=useState([]),[q,setQ]=useState('');
 const[faceWorker,setFaceWorker]=useState(null);
 const {t}=useLanguage();
 const load=useCallback(()=>api('/api/workers').then(setWorkers).catch(error=>alert(error.message)),[]);
 useEffect(()=>{load()},[load]);
 const filtered=workers.filter(worker=>[worker.full_name,worker.phone,worker.worker_role,worker.team_group]
  .some(value=>String(value||'').toLowerCase().includes(q.trim().toLowerCase())));
 const remove=async worker=>{
  if(!window.confirm(`Delete ${worker.full_name}?`))return;
  try{await api(`/api/workers/${worker.id}`,{method:'DELETE'});await load()}
  catch(error){alert(error.message)}
 };
 const roleLabel=value=>workerRoles.find(([key])=>key===value)?.[1]||value||'-';
 const teamLabel=value=>workerTeams.find(([key])=>key===value)?.[1]||value||'-';
 return <><h2 className="mb-4 leading-tight tracking-tight text-base sm:text-lg lg:text-xl font-semibold">Workers</h2>
  <input className="field mb-4 max-w-md" placeholder="Search workers" aria-label="Search workers" value={q} onChange={e=>setQ(e.target.value)}/>
  <div className="card overflow-auto"><table className="table"><thead><tr><th>Name</th><th>Role</th><th>Team</th><th>Team Leader</th><th>Phone</th><th>{t('Face Photo')}</th><th>Actions</th></tr></thead><tbody>
   {filtered.map(worker=><tr key={worker.id}><td>{worker.full_name}</td><td>{roleLabel(worker.worker_role)}</td><td>{teamLabel(worker.team_group)}</td><td>{worker.is_leader?'Team Leader':'Member'}</td><td>{worker.phone||'-'}</td><td>{worker.photo_path?t('Registered'):'-'}</td><td><button className="btn mr-2" onClick={()=>setFaceWorker(worker)}>{worker.photo_path?t('Update Face Photo'):t('Register Face Photo')}</button><button className="btn text-red-600" onClick={()=>remove(worker)}>Delete</button></td></tr>)}
  </tbody></table>{filtered.length===0&&<p className="p-5 text-slate-600">No workers found.</p>}</div>
  {faceWorker&&<WorkerFaceEnrollment worker={faceWorker} onClose={()=>setFaceWorker(null)} onSaved={updated=>{setWorkers(current=>current.map(worker=>worker.id===updated.id?updated:worker));setFaceWorker(null)}}/>}
 </>;
}
function Messages(){const[r,setR]=useState([]);useEffect(()=>{api('/api/admin/contact-messages').then(setR).catch(()=>{})},[]);return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">Contact Messages</h1><div className="card overflow-auto"><table className="table"><thead><tr><th>Sender</th><th>Campus</th><th>Subject</th><th>Message</th></tr></thead><tbody>{r.map(x=><tr key={x.id}><td>{x.sender_name}</td><td>{x.campus}</td><td>{x.subject}</td><td>{x.message}</td></tr>)}</tbody></table></div></>}
function Reports(){const[d,setD]=useState({});useEffect(()=>{api('/api/reports/summary').then(setD).catch(()=>{})},[]);return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">System Reports</h1><Kpi items={Object.entries(d).map(([k,v])=>({label:k,value:v}))}/><button className="btn btn-primary" onClick={()=>window.print()}>Print PDF Report</button></>}
export default function AdminShell(){return <Guard><Layout><Routes><Route index element={<Overview/>}/><Route path="students" element={<Students/>}/><Route path="workers" element={<Workers/>}/><Route path="workers/roles" element={<WorkerRoleChanges/>}/><Route path="system-accounts" element={<Accounts/>}/><Route path="users" element={<Accounts/>}/><Route path="view-users" element={<ViewUsers/>}/><Route path="messages" element={<Messages/>}/><Route path="reports" element={<Reports/>}/></Routes></Layout></Guard>}
function Kpi({items}){return <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">{items.map((x,i)=><div className="card p-5" key={x.label}><b className={`text-2xl ${i%2?'text-amber-600 dark:text-amber-300':'text-indigo-800 dark:text-indigo-300'}`}>{x.value}</b><div className="text-sm text-slate-600">{x.label}</div></div>)}</div>}
function Overview(){const[d,setD]=useState({roles:[],contactMessages:0,database:'Offline'});useEffect(()=>{api('/api/admin/overview').then(setD).catch(()=>{})},[]);return <><h1 className="mb-5 leading-tight tracking-tight text-lg sm:text-xl lg:text-2xl font-bold">System Overview</h1><Kpi items={[...d.roles.map(r=>({label:r.role,value:r.c})),{label:'Contact Messages',value:d.contactMessages},{label:'Neon Database',value:d.database}]}/></>}
