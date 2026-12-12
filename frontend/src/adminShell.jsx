import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import PortalLayout from './PortalLayout.jsx';
import { useLanguage } from './localization.jsx';
const api=async(p,o={})=>{const h={...(o.headers||{})},t=localStorage.getItem('scms_token');if(t)h.Authorization='Bearer '+t;if(!(o.body instanceof FormData))h['Content-Type']='application/json';const r=await fetch(p,{...o,headers:h}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Request failed');return d};
const get=()=>JSON.parse(localStorage.getItem('scms_user')||'null');
const campuses=['Tulu Awuliya','Gimba','Mekane Selam'];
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
  {to:'/admin/users',label:'System Accounts',icon:'user'},
  {to:'/admin/view-users',label:'View Users',icon:'users'},
  {to:'/admin/messages',label:'Contact Messages',icon:'mail'},
  {to:'/admin/reports',label:'Reports',icon:'chart'}
 ];
 return <PortalLayout base="/admin" title="System Administrator" links={links}>{children}</PortalLayout>;
}
function Accounts(){
 const {t}=useLanguage();
 const[f,setF]=useState({username:'',first_name:'',last_name:'',email:'',role:'dean',team_group:'',student_id:''});
 const[created,setCreated]=useState(false);
 const submit=async e=>{
  e.preventDefault();setCreated(false);
  try{
   await api('/api/admin/users',{method:'POST',body:JSON.stringify(f)});
   setF({username:'',first_name:'',last_name:'',email:'',role:'dean',team_group:'',student_id:''});
   setCreated(true);
  }catch(error){alert(error.message)}
 };
 return <>
  <h1 className="mb-5 text-2xl font-black">Create System Account</h1>
  <form className="card grid max-w-3xl gap-4 p-5 md:grid-cols-2" onSubmit={submit}>
   <label className="flex flex-col gap-1"><span>Username</span><input className="field" required value={f.username} onChange={e=>setF({...f,username:e.target.value})}/></label>
   <label className="flex flex-col gap-1"><span>First Name</span><input className="field" required value={f.first_name} onChange={e=>setF({...f,first_name:e.target.value})}/></label>
   <label className="flex flex-col gap-1"><span>Last Name</span><input className="field" required value={f.last_name} onChange={e=>setF({...f,last_name:e.target.value})}/></label>
   <label className="flex flex-col gap-1"><span>{t(f.role==='admin'?'Admin Email':'Email')}{f.role==='admin'?' *':''}</span><input className="field" type="email" required={f.role==='admin'} value={f.email} onChange={e=>setF({...f,email:e.target.value})}/></label>
   <label className="flex flex-col gap-1"><span>Role</span><select className="field" value={f.role} onChange={e=>setF({...f,role:e.target.value,team_group:'',student_id:''})}>{['admin','dean','manager','store_property','team_leader','server','checker','student'].map(role=><option key={role} value={role}>{role}</option>)}</select></label>
   {f.role==='team_leader'&&<label className="flex flex-col gap-1"><span>Team Group</span><select className="field" required value={f.team_group} onChange={e=>setF({...f,team_group:e.target.value})}><option value="">Select Team Group</option>{['cooker','server','bread_maker','azegaj'].map(team=><option key={team} value={team}>{team}</option>)}</select></label>}
   {f.role==='student'&&<label className="flex flex-col gap-1"><span>Student ID</span><input className="field" required value={f.student_id} onChange={e=>setF({...f,student_id:e.target.value})}/></label>}
   <p className="text-sm text-slate-600 md:col-span-2">New accounts are created with default password 12345678 and must change password on first login.</p>
   <button className="btn btn-primary justify-self-start">Create System Account</button>
  </form>
  {created&&<div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800" role="status"><span>Account created successfully.</span><Link className="font-bold underline" to="/admin/view-users?tab=accounts">View Accounts in View Users -&gt;</Link></div>}
 </>;
}
function SystemAccountsDirectory(){
 const {t}=useLanguage();
 const[r,setR]=useState([]),[q,setQ]=useState(''),[roleFilter,setRoleFilter]=useState('all'),[statusFilter,setStatusFilter]=useState('all');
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
 const openView=user=>{setSelected(user);setModal('view')};
 const openEdit=user=>{setSelected(user);setEdit({first_name:user.first_name||'',last_name:user.last_name||'',email:user.email||'',role:user.role,team_group:user.team_group||''});setModal('edit')};
 const saveEdit=async e=>{
  e.preventDefault();
  try{
   const payload={first_name:edit.first_name,last_name:edit.last_name,email:edit.email,role:edit.role,team_group:edit.role==='team_leader'?edit.team_group:null};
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
 return <>
  <h2 className="mb-4 text-xl font-black">System Accounts</h2>
  <div className="mb-5 flex flex-wrap gap-2">{roles.map(role=><span key={role} className="rounded-full bg-white px-4 py-2 text-sm font-semibold shadow-sm">{role}: {r.filter(user=>user.role===role).length}</span>)}</div>
  <div className="card mb-5 grid gap-3 p-4 md:grid-cols-3">
   <input className="field" placeholder="Search name, username, or student ID" value={q} onChange={e=>setQ(e.target.value)}/>
   <select className="field" aria-label="Filter by role" value={roleFilter} onChange={e=>setRoleFilter(e.target.value)}><option value="all">All Roles</option>{roles.map(role=><option key={role} value={role}>{role}</option>)}</select>
   <select className="field" aria-label="Filter by status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">All</option><option value="active">active</option><option value="inactive">inactive</option></select>
  </div>
  <div className="card overflow-auto"><table className="table">
   <thead><tr><th>Full Name</th><th>Email</th><th>Username</th><th>Role / Team</th><th>Password Status</th><th>Status</th><th>Created Date</th><th>Actions</th></tr></thead>
   <tbody>{filtered.map(user=><tr key={user.id}>
    <td>{user.full_name}</td><td>{user.email||'—'}</td><td>{user.username}</td>
    <td><span>{user.role}</span>{user.team_group&&<div className="text-sm text-slate-500">{user.team_group}</div>}</td>
    <td><span className={`rounded-full px-3 py-1 text-sm font-bold ${user.must_change_password?'bg-amber-100 text-amber-800':'bg-green-100 text-green-700'}`}>{user.must_change_password?'Must Change':'Updated'}</span></td>
    <td><span className={`rounded-full px-3 py-1 text-sm font-bold ${user.status==='active'?'bg-green-100 text-green-700':'bg-red-100 text-red-700'}`}>{user.status}</span></td>
    <td>{dateText(user.created_at)}</td>
    <td className="whitespace-nowrap"><button className="btn mr-1" onClick={()=>openView(user)}>View</button><button className="btn mr-1" onClick={()=>openEdit(user)}>Edit / Change Role</button><button className="btn mr-1" onClick={()=>resetPassword(user)}>Reset Password (12345678)</button><button className="btn" disabled={cannotDeactivate(user)} title={cannotDeactivate(user)?'You cannot deactivate the main admin account or your own active session.':''} onClick={()=>toggleStatus(user)}>{user.status==='active'?'Deactivate':'Activate'}</button></td>
   </tr>)}</tbody>
  </table>{filtered.length===0&&<p className="p-5 text-slate-600">No users match these filters.</p>}</div>
  {modal&&selected&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={()=>setModal(null)}>
   <div className="card max-h-[90vh] w-full max-w-xl overflow-auto p-6" onClick={e=>e.stopPropagation()}>
    {modal==='view'?<>
     <h2 className="mb-4 text-xl font-black">User Profile</h2>
     <dl className="grid gap-3 sm:grid-cols-2">{[['ID',selected.id],['Full Name',selected.full_name],['Username',selected.username],['Email',selected.email||'-'],['Role',selected.role],['Team Group',selected.team_group||'-'],['Student ID',selected.student_id||'-'],['Status',selected.status],['Password Status',selected.must_change_password?'Must Change':'Updated'],['Created Date',selected.created_at?new Date(selected.created_at).toLocaleString():'-']].map(([label,value])=><div key={label}><dt className="text-sm text-slate-500">{label}</dt><dd className="font-semibold">{String(value)}</dd></div>)}</dl>
     <button className="btn btn-primary mt-5" onClick={()=>setModal(null)}>Close</button>
    </>:<>
     <h2 className="mb-4 text-xl font-black">Edit User</h2>
     <form className="grid gap-4" onSubmit={saveEdit}>
      <label className="flex flex-col gap-1"><span>First Name</span><input className="field" required value={edit.first_name} onChange={e=>setEdit({...edit,first_name:e.target.value})}/></label>
      <label className="flex flex-col gap-1"><span>Last Name</span><input className="field" required value={edit.last_name} onChange={e=>setEdit({...edit,last_name:e.target.value})}/></label>
       <label className="flex flex-col gap-1"><span>{t(edit.role==='admin'?'Admin Email':'Email')}{edit.role==='admin'?' *':''}</span><input className="field" type="email" required={edit.role==='admin'} value={edit.email} onChange={e=>setEdit({...edit,email:e.target.value})}/><span className="text-xs text-slate-500">{t('Required for administrator password recovery.')}</span></label>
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
 const[searchParams,setSearchParams]=useSearchParams();
 const requestedTab=searchParams.get('tab');
 const activeTab=['accounts','students','workers'].includes(requestedTab)?requestedTab:'accounts';
 const tabs=[['accounts','System Accounts'],['students','Students'],['workers','Workers']];
 return <>
  <h1 className="mb-5 text-2xl font-black">View Users</h1>
  <div role="tablist" aria-label="User directory" className="mb-5 flex flex-wrap gap-2 border-b border-slate-200">
   {tabs.map(([value,label])=><button key={value} role="tab" aria-selected={activeTab===value} className={`rounded-t-lg px-4 py-3 font-semibold ${activeTab===value?'bg-white text-[#0b64a0] shadow-sm':'text-slate-600 hover:bg-white/70'}`} onClick={()=>setSearchParams({tab:value})}>{label}</button>)}
  </div>
  {activeTab==='accounts'&&<SystemAccountsDirectory/>}
  {activeTab==='students'&&<StudentsDirectory/>}
  {activeTab==='workers'&&<WorkersDirectory/>}
 </>;
}

function Students(){
 const[f,setF]=useState({student_id:'',first_name:'',last_name:'',department:''});
 const[message,setMessage]=useState('');
 const clearForm=()=>{setF({student_id:'',first_name:'',last_name:'',department:''});const photo=document.querySelector('#studentPhoto');if(photo)photo.value=''};
 const submit=async e=>{
  e.preventDefault();setMessage('');
  const data=new FormData();
  Object.entries(f).forEach(([key,value])=>data.append(key,value));
  const photo=document.querySelector('#studentPhoto')?.files[0];
  if(photo)data.append('photo',photo);
  try{await api('/api/students',{method:'POST',body:data});clearForm();setMessage('Student registered successfully.')}
  catch(error){alert(error.message)}
 };
 const imp=async e=>{
  const file=e.target.files[0];if(!file)return;
  const data=new FormData();data.append('file',file);setMessage('');
  try{const result=await api('/api/students/import',{method:'POST',body:data});setMessage(`Imported ${result.imported} students successfully.`)}
  catch(error){alert(error.message)}
  finally{e.target.value=''}
 };
 return <>
  <h1 className="mb-5 text-2xl font-black">Student Registration</h1>
  <form className="card grid max-w-4xl gap-4 p-5 md:grid-cols-2" onSubmit={submit}>
   <label className="flex flex-col gap-1"><span>Student ID</span><input className="field" required value={f.student_id} onChange={e=>setF({...f,student_id:e.target.value})}/></label>
   <label className="flex flex-col gap-1"><span>First Name</span><input className="field" required value={f.first_name} onChange={e=>setF({...f,first_name:e.target.value})}/></label>
   <label className="flex flex-col gap-1"><span>Last Name</span><input className="field" required value={f.last_name} onChange={e=>setF({...f,last_name:e.target.value})}/></label>
   <label className="flex flex-col gap-1"><span>Department</span><select className="field" required value={f.department} onChange={e=>setF({...f,department:e.target.value})}><option value="" disabled>Select department</option>{departments.map(department=><option key={department} value={department}>{department}</option>)}</select></label>
   <label className="flex flex-col gap-1"><span>Student Photo</span><input id="studentPhoto" className="field" type="file" accept="image/*"/></label>
   <div className="flex flex-wrap items-end gap-3">
    <button className="btn btn-primary">Register Student</button>
    <label className="btn btn-yellow cursor-pointer text-center">Bulk CSV Import<input type="file" accept=".csv,text/csv" className="hidden" onChange={imp}/></label>
   </div>
   <p className="text-sm text-slate-600 md:col-span-2">CSV headers: student_id, first_name, last_name, department. Older files with full_name are supported; campus remains optional for legacy CSVs.</p>
  </form>
  {message&&<div role="status" className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800"><span>{message}</span><Link className="font-bold underline" to="/admin/view-users?tab=students">View Students in View Users -&gt;</Link></div>}
 </>;
}

function Workers(){
 const[f,setF]=useState({first_name:'',last_name:'',team_group:'cooker',phone:''});
 const[message,setMessage]=useState('');
 const submit=async e=>{
  e.preventDefault();setMessage('');
  try{
   await api('/api/workers',{method:'POST',body:JSON.stringify(f)});
   setF({first_name:'',last_name:'',team_group:'cooker',phone:''});
   setMessage('Worker registered successfully.');
  }catch(error){alert(error.message)}
 };
 return <>
  <h1 className="mb-5 text-2xl font-black">Register Worker</h1>
  <form className="card grid max-w-4xl gap-4 p-5 md:grid-cols-2" onSubmit={submit}>
   <label className="flex flex-col gap-1"><span>First Name</span><input className="field" required value={f.first_name} onChange={e=>setF({...f,first_name:e.target.value})}/></label>
   <label className="flex flex-col gap-1"><span>Last Name</span><input className="field" required value={f.last_name} onChange={e=>setF({...f,last_name:e.target.value})}/></label>
   <label className="flex flex-col gap-1"><span>Assigned Team</span><select className="field" required value={f.team_group} onChange={e=>setF({...f,team_group:e.target.value})}>{workerTeams.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
   <label className="flex flex-col gap-1"><span>Phone Number</span><input className="field" type="tel" value={f.phone} onChange={e=>setF({...f,phone:e.target.value})}/></label>
   <button className="btn btn-primary self-end">Register Worker</button>
  </form>
  {message&&<div role="status" className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800"><span>{message}</span><Link className="font-bold underline" to="/admin/view-users?tab=workers">View Workers in View Users -&gt;</Link></div>}
 </>;
}
function StudentsDirectory(){
 const[students,setStudents]=useState([]);
 const load=useCallback(()=>api('/api/students').then(setStudents).catch(error=>alert(error.message)),[]);
 useEffect(()=>{load()},[load]);
  const[q,setQ]=useState(''),[campus,setCampus]=useState('all'),[status,setStatus]=useState('all'),[qr,setQr]=useState(null);
  const[editingCardUid,setEditingCardUid]=useState(null),[cardUid,setCardUid]=useState(''),[cardUidError,setCardUidError]=useState('');
  const[statusDialog,setStatusDialog]=useState(null),[statusReason,setStatusReason]=useState(''),[statusNote,setStatusNote]=useState(''),[statusError,setStatusError]=useState('');
  const filtered=students.filter(student=>{
   const search=q.trim().toLowerCase();
   return (!search||[student.student_id,student.full_name,student.department].some(value=>String(value||'').toLowerCase().includes(search)))
    &&(campus==='all'||student.campus===campus)&&(status==='all'||student.status===status);
  });
  const openStatusDialog=student=>{
    setStatusDialog(student);setStatusReason('');setStatusNote('');setStatusError('');
  };
  const saveStatus=async event=>{
    event.preventDefault();setStatusError('');
    if(statusDialog.status==='active'&&!statusReason){setStatusError('Select a deactivation reason.');return;}
    if(statusReason==='Other'&&!statusNote.trim()){setStatusError('Enter a custom deactivation reason.');return;}
   try{
    await api(`/api/students/${encodeURIComponent(statusDialog.student_id)}/status`,{method:'PATCH',body:JSON.stringify({status:statusDialog.status==='active'?'inactive':'active',reason:statusReason,note:statusNote})});
    setStatusDialog(null);await load();
   }catch(error){setStatusError(error.message)}
  };
  const openCardUid=student=>{setEditingCardUid(student);setCardUid(student.card_uid||'');setCardUidError('')};
  const saveCardUid=async event=>{
   event.preventDefault();setCardUidError('');
   try{
    await api(`/api/students/${encodeURIComponent(editingCardUid.student_id)}`,{method:'PATCH',body:JSON.stringify({card_uid:cardUid.trim()||null})});
    setEditingCardUid(null);await load();
   }catch(error){setCardUidError(error.message)}
  };
  return <>
   <h2 className="mb-4 text-xl font-black">Students</h2>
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
     <td><span className={`rounded-full px-3 py-1 text-sm font-bold ${student.status==='active'?'bg-green-100 text-green-700':'bg-red-100 text-red-700'}`}>{student.status}</span>{student.status==='inactive'&&<div className="mt-1 max-w-44 text-xs text-slate-600" title={student.status_note||student.status_reason}>{student.status_reason||'No reason'}{student.status_note?` — ${student.status_note}`:''}</div>}</td>
     <td><button className="btn" onClick={()=>setQr(student)}>Print QR</button></td>
     <td className="whitespace-nowrap"><button className="btn mr-2" onClick={()=>openCardUid(student)}>Edit Card UID</button><button className="btn" onClick={()=>openStatusDialog(student)}>{student.status==='active'?'Deactivate':'Reactivate'}</button></td>
    </tr>)}</tbody>
   </table>{filtered.length===0&&<p className="p-5 text-slate-600">No students match these filters.</p>}</div>
   {statusDialog&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={()=>setStatusDialog(null)}><div className="card w-full max-w-lg p-6" onClick={event=>event.stopPropagation()}>
    <h3 className="mb-1 text-xl font-black">{statusDialog.status==='active'?'Deactivate Student':'Reactivate Student'}</h3>
    <p className="mb-4 text-sm text-slate-600">{statusDialog.full_name} · {statusDialog.student_id}</p>
    <form className="grid gap-4" onSubmit={saveStatus}>
     <label className="flex flex-col gap-1"><span>{statusDialog.status==='active'?'Deactivation Reason':'Reactivation Note (optional)'}</span><select className="field" required={statusDialog.status==='active'} value={statusReason} onChange={event=>setStatusReason(event.target.value)}><option value="">Select a reason</option>{statusDialog.status==='active'?<>
      <option>Non-Cafe (Not using cafeteria)</option><option>Graduated / Completed</option><option>Withdrawal / Dropped Out</option><option>Campus Transfer</option><option>Card Lost / Damaged</option><option>Other</option>
     </>:<><option>Returned to campus</option><option>Card restored / replaced</option><option>Other</option></>}</select></label>
     {(statusReason==='Other'||statusDialog.status==='inactive')&&<label className="flex flex-col gap-1"><span>{statusReason==='Other'?'Custom Reason':'Optional Note'}</span><textarea className="field" required={statusReason==='Other'} rows="3" value={statusNote} onChange={event=>setStatusNote(event.target.value)} placeholder={statusReason==='Other'?'Explain the deactivation reason':'Add a reactivation note'}/></label>}
     {statusError&&<p role="alert" className="text-sm font-semibold text-red-700">{statusError}</p>}
     <div className="flex gap-2"><button className="btn btn-primary">{statusDialog.status==='active'?'Deactivate Student':'Reactivate Student'}</button><button type="button" className="btn" onClick={()=>setStatusDialog(null)}>Cancel</button></div>
    </form>
   </div></div>}
   {editingCardUid&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={()=>setEditingCardUid(null)}><div className="card w-full max-w-lg p-6" onClick={event=>event.stopPropagation()}>
    <h3 className="mb-1 text-xl font-black">Edit One-Card UID</h3><p className="mb-4 text-sm text-slate-600">{editingCardUid.full_name} · {editingCardUid.student_id}</p>
    <form className="grid gap-4" onSubmit={saveCardUid}>
     <label className="flex flex-col gap-1"><span>Card UID (optional)</span><input className="field" autoFocus value={cardUid} onChange={event=>setCardUid(event.target.value)} placeholder="Tap or enter the student's RFID UID"/></label>
     {cardUidError&&<p role="alert" className="text-sm text-red-700">{cardUidError}</p>}
     <div className="flex gap-2"><button className="btn btn-primary">Save Card UID</button><button type="button" className="btn" onClick={()=>setEditingCardUid(null)}>Cancel</button></div>
    </form>
   </div></div>}
   {qr&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={()=>setQr(null)}><div className="card p-6 text-center" onClick={e=>e.stopPropagation()}><h3 className="font-bold">{qr.full_name}</h3><p className="mb-4">{qr.student_id}</p><QRCodeSVG value={qr.qr_code||`MAU-${qr.student_id}`} size={180}/><div><button className="btn btn-primary mr-2 mt-4" onClick={()=>window.print()}>Print</button><button className="btn mt-4" onClick={()=>setQr(null)}>Close</button></div></div></div>}
  </>;
}
function WorkerRoleChanges(){
  const[workers,setWorkers]=useState([]);
  const[q,setQ]=useState(''),[team,setTeam]=useState('all'),[selected,setSelected]=useState(null),[edit,setEdit]=useState(null);
  const[notice,setNotice]=useState('');
  const load=useCallback(()=>api('/api/workers').then(setWorkers).catch(error=>alert(error.message)),[]);
  useEffect(()=>{load()},[load]);
  const filtered=workers.filter(worker=>{
   const search=q.trim().toLowerCase();
   return (!search||[worker.full_name,worker.phone,worker.worker_role].some(value=>String(value||'').toLowerCase().includes(search)))
    &&(team==='all'||worker.team_group===team);
  });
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
  return <>
   <h1 className="mb-4 text-2xl font-black">Change Worker Role</h1>
   {notice&&<p role="status" className="mb-4 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">{notice}</p>}
   <div className="card mb-5 grid gap-3 p-4 md:grid-cols-2">
    <input className="field" placeholder="Search name, phone, or role" aria-label="Search workers" value={q} onChange={e=>setQ(e.target.value)}/>
    <select className="field" aria-label="Filter workers by team" value={team} onChange={e=>setTeam(e.target.value)}><option value="all">All Teams</option>{workerTeams.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>
   </div>
   <div className="card overflow-auto"><table className="table">
    <thead><tr><th>Name</th><th>Team</th><th>Role</th><th>Team Leader</th><th>Phone</th><th>Actions</th></tr></thead>
    <tbody>{filtered.map(worker=><tr key={worker.id}>
     <td>{worker.full_name}</td><td>{teamLabel(worker.team_group)}</td><td>{roleLabel(worker.worker_role)}</td>
     <td>{worker.is_leader?<span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-bold text-blue-700">Team Leader</span>:'Member'}</td>
     <td>{worker.phone||'-'}</td><td><button className="btn" onClick={()=>openEdit(worker)}>Change Role</button></td>
    </tr>)}</tbody>
   </table>{filtered.length===0&&<p className="p-5 text-slate-600">No workers match these filters.</p>}</div>
   {selected&&edit&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={()=>{setSelected(null);setEdit(null)}}><div className="card w-full max-w-lg p-6" onClick={e=>e.stopPropagation()}>
    <h2 className="mb-1 text-xl font-black">Change Worker Role</h2><p className="mb-4 text-sm text-slate-600">{selected.full_name} · {teamLabel(selected.team_group)}</p>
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
 return <><h2 className="mb-4 text-xl font-black">Workers</h2>
  <input className="field mb-4 max-w-md" placeholder="Search workers" aria-label="Search workers" value={q} onChange={e=>setQ(e.target.value)}/>
  <div className="card overflow-auto"><table className="table"><thead><tr><th>Name</th><th>Role</th><th>Team</th><th>Team Leader</th><th>Phone</th><th>Actions</th></tr></thead><tbody>
   {filtered.map(worker=><tr key={worker.id}><td>{worker.full_name}</td><td>{roleLabel(worker.worker_role)}</td><td>{teamLabel(worker.team_group)}</td><td>{worker.is_leader?'Team Leader':'Member'}</td><td>{worker.phone||'-'}</td><td><button className="btn text-red-600" onClick={()=>remove(worker)}>Delete</button></td></tr>)}
  </tbody></table>{filtered.length===0&&<p className="p-5 text-slate-600">No workers found.</p>}</div>
 </>;
}
function Messages(){const[r,setR]=useState([]);useEffect(()=>{api('/api/admin/contact-messages').then(setR).catch(()=>{})},[]);return <><h1 className="mb-5 text-2xl font-black">Contact Messages</h1><div className="card overflow-auto"><table className="table"><thead><tr><th>Sender</th><th>Campus</th><th>Subject</th><th>Message</th></tr></thead><tbody>{r.map(x=><tr key={x.id}><td>{x.sender_name}</td><td>{x.campus}</td><td>{x.subject}</td><td>{x.message}</td></tr>)}</tbody></table></div></>}
function Reports(){const[d,setD]=useState({});useEffect(()=>{api('/api/reports/summary').then(setD).catch(()=>{})},[]);return <><h1 className="mb-5 text-2xl font-black">System Reports</h1><Kpi items={Object.entries(d).map(([k,v])=>({label:k,value:v}))}/><button className="btn btn-primary" onClick={()=>window.print()}>Print PDF Report</button></>}
export default function AdminShell(){return <Guard><Layout><Routes><Route index element={<Overview/>}/><Route path="students" element={<Students/>}/><Route path="workers" element={<Workers/>}/><Route path="workers/roles" element={<WorkerRoleChanges/>}/><Route path="users" element={<Accounts/>}/><Route path="view-users" element={<ViewUsers/>}/><Route path="messages" element={<Messages/>}/><Route path="reports" element={<Reports/>}/></Routes></Layout></Guard>}
function Kpi({items}){return <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">{items.map((x,i)=><div className="card p-5" key={x.label}><b className="text-2xl" style={{color:i%2?'#f59e0b':'#3b28a8'}}>{x.value}</b><div className="text-sm text-slate-600">{x.label}</div></div>)}</div>}
function Overview(){const[d,setD]=useState({roles:[],contactMessages:0,database:'Offline'});useEffect(()=>{api('/api/admin/overview').then(setD).catch(()=>{})},[]);return <><h1 className="mb-5 text-2xl font-black">System Overview</h1><Kpi items={[...d.roles.map(r=>({label:r.role,value:r.c})),{label:'Contact Messages',value:d.contactMessages},{label:'Neon Database',value:d.database}]}/></>}
