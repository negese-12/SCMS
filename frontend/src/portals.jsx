import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import UniversityLogo from './UniversityLogo.jsx';

const api=async(path,options={})=>{
  const token=localStorage.getItem('scms_token');
  const headers={...(options.headers||{})};if(token)headers.Authorization=`Bearer ${token}`;
  if(!(options.body instanceof FormData))headers['Content-Type']='application/json';
  const r=await fetch(path,{...options,headers});const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.error||'Request failed');return d;
};
const getUser=()=>{try{return JSON.parse(localStorage.getItem('scms_user'))}catch{return null}};
const Logo=()=> <UniversityLogo />;

function Protected({role,children}){const u=getUser();if(!u||!localStorage.getItem('scms_token'))return <Navigate to="/login" replace/>;if(u.must_change_password)return <Navigate to="/change-password" replace/>;if(role&&!role.includes(u.role))return <Navigate to="/" replace/>;return children}
function Layout({base,title,links,children}){const u=getUser(),nav=useNavigate(),[open,setOpen]=useState(false);const sign=()=>{localStorage.clear();nav('/login')};
 return <div className="min-h-screen bg-[#eef4f8]"><header className="fixed left-0 right-0 top-0 z-40 flex h-[76px] items-center justify-between bg-[#0e7cc2] px-5 text-white"><div className="flex items-center gap-3"><Logo/><div><div className="text-sm font-bold md:text-lg">Mekdela Amba University</div><div className="hidden text-xs opacity-90 md:block">{title}</div></div></div><div className="flex items-center gap-3"><button className="text-white">GB English / ET አማርኛ</button><button className="rounded-full border border-white/30 px-3 py-2">🔔</button><div className="relative"><button onClick={()=>setOpen(!open)} className="rounded-full border border-white/30 bg-white/10 px-3 py-2 text-left text-white"><b>{u.full_name}</b><div className="text-xs">@{u.username} · {u.role}</div></button>{open&&<div className="absolute right-0 mt-2 w-56 rounded-xl border bg-white p-2 text-slate-800 shadow-xl"><NavLink className="block rounded px-3 py-2 no-underline text-slate-800" to={base}>My Dashboard</NavLink><NavLink className="block rounded px-3 py-2 no-underline text-slate-800" to="/">Public Home</NavLink><NavLink className="block rounded px-3 py-2 no-underline text-slate-800" to="/change-password">Change Password</NavLink><button onClick={sign} className="mt-1 w-full rounded px-3 py-2 text-left font-bold text-red-600">Sign Out</button></div>}</div></div></header>
 <aside className="fixed bottom-0 left-0 top-[76px] w-[230px] overflow-y-auto bg-[linear-gradient(180deg,#1685c9,#0b64a0)] px-3 py-5 text-white"><nav className="space-y-1">{links.map(x=><NavLink key={x.to} to={x.to} end={x.to===base} className={({isActive})=>`block rounded-lg px-3 py-2 no-underline ${isActive?'bg-white text-[#0b64a0]':'text-white'}`}>{x.label}</NavLink>)}</nav><div className="absolute bottom-5 left-4 right-4 text-center text-xs opacity-80">“Better Dining, Better Service, Stronger Campus”</div></aside><main className="ml-[230px] pt-[76px]"><div className="p-6">{children}</div></main></div>}
const KPIs=({items})=><div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">{items.map((x,i)=><div className="card p-5" key={x.label}><div className={`text-2xl font-black ${i%2?'text-amber-600 dark:text-amber-300':'text-indigo-800 dark:text-indigo-300'}`}>{x.value}</div><div className="mt-1 text-sm text-slate-600">{x.label}</div></div>)}</div>;

function AdminOverview(){const[d,setD]=useState({roles:[],contactMessages:0,database:'Offline'});useEffect(()=>api('/api/admin/overview').then(setD).catch(()=>{}),[]);return <><h1 className="mb-5 text-2xl font-black">System Overview</h1><KPIs items={[...d.roles.map(r=>({label:r.role,value:r.c})),{label:'Contact Messages',value:d.contactMessages},{label:'Neon Database',value:d.database}]}/></>}
function AdminUsers(){const[r,setR]=useState([]),[f,setF]=useState({username:'',full_name:'',role:'dean',team_group:'',student_id:''});const load=()=>api('/api/admin/users').then(setR);useEffect(()=>{load()},[]);const submit=async e=>{e.preventDefault();try{await api('/api/admin/users',{method:'POST',body:JSON.stringify(f)});setF({username:'',full_name:'',role:'dean',team_group:'',student_id:''});load()}catch(e){alert(e.message)}};return <><h1 className="mb-5 text-2xl font-black">System Accounts</h1><form className="card mb-5 grid gap-3 p-5 md:grid-cols-3" onSubmit={submit}><input className="field" placeholder="Username" value={f.username} onChange={e=>setF({...f,username:e.target.value})}/><input className="field" placeholder="Full name" value={f.full_name} onChange={e=>setF({...f,full_name:e.target.value})}/><select className="field" value={f.role} onChange={e=>setF({...f,role:e.target.value})}>{['admin','dean','manager','store_property','team_leader','server','student'].map(x=><option key={x}>{x}</option>)}</select>{f.role==='team_leader'&&<select className="field" value={f.team_group} onChange={e=>setF({...f,team_group:e.target.value})}><option value="">Team</option>{['cooker','server','bread_maker','azegaj'].map(x=><option key={x}>{x}</option>)}</select>}<input className="field" placeholder="Student ID" value={f.student_id} onChange={e=>setF({...f,student_id:e.target.value})}/><button className="btn btn-primary">Create Account</button></form><div className="card overflow-auto"><table className="table"><thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Team</th><th>Status</th><th>Actions</th></tr></thead><tbody>{r.map(x=><tr key={x.id}><td>{x.full_name}</td><td>@{x.username}</td><td>{x.role}</td><td>{x.team_group||'-'}</td><td>{x.status}</td><td><button className="btn mr-2" onClick={async()=>{await api(`/api/admin/users/${x.id}/reset-password`,{method:'POST'});alert('Reset to 12345678')}}>Reset</button><button className="btn" onClick={async()=>{await api(`/api/admin/users/${x.id}`,{method:'PATCH',body:JSON.stringify({status:x.status==='active'?'inactive':'active'})});load()}}>{x.status==='active'?'Deactivate':'Activate'}</button></td></tr>)}</tbody></table></div></>}
function AdminStudents(){
 const[r,setR]=useState([]),[q,setQ]=useState(''),[qr,setQr]=useState(null);
 const[f,setF]=useState({student_id:'',full_name:'',department:'',cafe_status:'cafe'});
 const load=()=>api('/api/students?search='+encodeURIComponent(q)).then(rows=>setR(rows.map(({student_id,full_name,department,cafe_status,qr_code})=>({student_id,full_name,department,cafe_status,qr_code}))));
 useEffect(()=>{load()},[]);
 const submit=async e=>{
  e.preventDefault();
  const data=new FormData();Object.entries(f).forEach(([key,value])=>data.append(key,value));
  const file=document.querySelector('#photo')?.files[0];if(file)data.append('photo',file);
  try{await api('/api/students',{method:'POST',body:data});load()}catch(error){alert(error.message)}
 };
 const imp=async e=>{
  const data=new FormData();data.append('file',e.target.files[0]);
  try{const result=await api('/api/students/import',{method:'POST',body:data});alert(`Imported ${result.imported}`);load()}catch(error){alert(error.message)}
 };
 return <>
  <h1 className="mb-5 text-2xl font-black">Student Registration</h1>
  <form className="card mb-5 grid min-w-0 grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-3" onSubmit={submit}>
   <input className="field" placeholder="Student ID" value={f.student_id} onChange={e=>setF({...f,student_id:e.target.value})}/>
   <input className="field" placeholder="Full name" value={f.full_name} onChange={e=>setF({...f,full_name:e.target.value})}/>
   <input className="field" placeholder="Department" value={f.department} onChange={e=>setF({...f,department:e.target.value})}/>
   <select className="field" value={f.cafe_status} onChange={e=>setF({...f,cafe_status:e.target.value})}><option value="cafe">Cafe</option><option value="non_cafe">Non-Cafe</option></select>
   <input id="photo" className="field" type="file" accept="image/*"/>
   <button className="btn btn-primary">Register</button>
   <label className="btn btn-yellow text-center">CSV Import<input type="file" accept=".csv" className="hidden" onChange={imp}/></label>
  </form>
  <div className="mb-3 flex min-w-0 flex-wrap gap-2"><input className="field min-w-0 max-w-sm" placeholder="Search" value={q} onChange={e=>setQ(e.target.value)}/><button className="btn btn-primary" onClick={load}>Search</button></div>
  <div className="card w-full overflow-x-auto p-4 sm:p-6"><table className="table min-w-[760px]">
   <thead><tr><th>Student ID</th><th>Full Name</th><th>Department</th><th>Cafe Status</th><th>QR Code</th><th>Action</th></tr></thead>
   <tbody>{r.map(student=><tr key={student.student_id}><td>{student.student_id}</td><td>{student.full_name}</td><td>{student.department||'—'}</td><td>{student.cafe_status}</td><td>{student.qr_code||'—'}</td><td><button className="btn" onClick={()=>setQr(student)}>Print QR ID</button></td></tr>)}</tbody>
  </table></div>
  {qr&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={()=>setQr(null)}><div className="card p-6 text-center" onClick={e=>e.stopPropagation()}><h3>{qr.full_name}</h3><p>{qr.student_id}</p><QRCodeSVG value={qr.qr_code||`MAU-${qr.student_id}`} size={180}/><button className="btn btn-primary mt-4" onClick={()=>window.print()}>Print</button></div></div>}
 </>;
}
function Workers(){const[r,setR]=useState([]),[f,setF]=useState({full_name:'',worker_role:'cooker',team_group:'cooker',is_leader:false,phone:''});const load=()=>api('/api/workers').then(setR);useEffect(()=>{load()},[]);const submit=async e=>{e.preventDefault();try{await api('/api/workers',{method:'POST',body:JSON.stringify(f)});load()}catch(e){alert(e.message)}};return <><h1 className="mb-5 text-2xl font-black">Cafeteria Workers</h1><form className="card mb-5 grid gap-3 p-5 md:grid-cols-3" onSubmit={submit}><input className="field" placeholder="Full name" value={f.full_name} onChange={e=>setF({...f,full_name:e.target.value})}/><select className="field" value={f.worker_role} onChange={e=>setF({...f,worker_role:e.target.value})}>{['cooker','server','bread_maker','azegaj','cleaner','asset_guard'].map(x=><option key={x}>{x}</option>)}</select><select className="field" value={f.team_group} onChange={e=>setF({...f,team_group:e.target.value})}>{['cooker','server','bread_maker','azegaj'].map(x=><option key={x}>{x}</option>)}</select><label className="flex items-center gap-2"><input type="checkbox" checked={f.is_leader} onChange={e=>setF({...f,is_leader:e.target.checked})}/> Team Leader</label><input className="field" placeholder="Phone" value={f.phone} onChange={e=>setF({...f,phone:e.target.value})}/><button className="btn btn-primary">Register Worker</button></form><div className="card overflow-auto"><table className="table"><thead><tr><th>Name</th><th>Role</th><th>Team</th><th>Leader</th><th>Phone</th><th></th></tr></thead><tbody>{r.map(x=><tr key={x.id}><td>{x.full_name}</td><td>{x.worker_role}</td><td>{x.team_group||'-'}</td><td>{x.is_leader?'Yes':'No'}</td><td>{x.phone||'-'}</td><td><button className="btn text-red-600" onClick={async()=>{await api(`/api/workers/${x.id}`,{method:'DELETE'});load()}}>Delete</button></td></tr>)}</tbody></table></div></>}
