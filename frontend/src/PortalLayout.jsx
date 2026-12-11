import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import UniversityLogo from './UniversityLogo.jsx';

const roleNames={
  admin:'System Administrator',
  dean:'Student Dean',
  manager:'Cafeteria Manager',
  store_property:'Store & Property',
  team_leader:'Team Leader',
  server:'Server',
  checker:'Gate Checker',
  student:'Student'
};
const dashboards={
  admin:'/admin',
  dean:'/dean',
  manager:'/manager',
  store_property:'/store',
  team_leader:'/leader',
  server:'/checker',
  checker:'/checker',
  student:'/student'
};
const icons={
  globe:<><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></>,
  bell:<><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
  home:<><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></>,
  user:<><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
  dashboard:<><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/></>,
  users:<><circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5"/></>,
  workers:<><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12h18M10 12v2h4v-2"/></>,
  mail:<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></>,
  chart:<><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></>,
  key:<><circle cx="8" cy="15" r="5"/><path d="m11.5 11.5 9-9M17 6l3 3"/></>,
  settings:<><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.8 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.8-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.8-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.8 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" transform="translate(-1 -1) scale(1.08)"/></>,
  logout:<><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></>,
  chevron:<path d="m7 10 5 5 5-5"/>
};

function Icon({name,className='h-5 w-5',strokeWidth=1.8}){
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>;
}

function UserAvatar({user}){
  const [failedPhoto,setFailedPhoto]=useState(null);
  const photo=user.photo_url||user.photo_path||user.avatar_url;
  const failed=failedPhoto===photo;
  const initials=(user.full_name||user.username||'?').trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase();
  return <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-xs font-bold text-[#0E7CC2]">
    {photo&&!failed?<img src={photo} alt={`${user.full_name||user.username} profile photo`} className="h-full w-full object-cover" onError={()=>setFailedPhoto(photo)}/>:initials}
  </span>;
}

function RoleName({role}){return roleNames[role]||role||'User'}
const profileNameParts=user=>{
  const [legacyFirst,...legacyLast]=(user.full_name||'').trim().split(/\s+/);
  return {first_name:user.first_name||legacyFirst||'',last_name:user.last_name||legacyLast.join(' ')};
};

export default function PortalLayout({base,title,links,children}){
  const [user,setUser]=useState(()=>JSON.parse(localStorage.getItem('scms_user')||'null'));
  const navigate=useNavigate();
  const location=useLocation();
  const [popover,setPopover]=useState(null);
  const [modal,setModal]=useState(null);
  const [language,setLanguage]=useState(()=>localStorage.getItem('scms_language')||'en');
  const [theme,setTheme]=useState(()=>localStorage.getItem('scms_theme')||user.theme_preference||'bright');
  const [sessions,setSessions]=useState([]);
  const [newLoginAlert,setNewLoginAlert]=useState(false);
  const [settingsError,setSettingsError]=useState('');
  const [profileEditing,setProfileEditing]=useState(false);
  const [profileDraft,setProfileDraft]=useState(()=>profileNameParts(user));
  const [profileFile,setProfileFile]=useState(null);
  const [profilePreview,setProfilePreview]=useState('');
  const [profileSaving,setProfileSaving]=useState(false);
  const [profileError,setProfileError]=useState('');
  const [expandedMenus,setExpandedMenus]=useState(()=>new Set(
    links.filter(link=>link.children?.some(child=>location.pathname===child.to)).map(link=>link.to)
  ));
  const menuLinks=links.map(link=>Array.isArray(link)?{to:link[0],label:link[1]}:link);
  const toggleMenu=to=>setExpandedMenus(current=>{
    const next=new Set(current);
    if(next.has(to))next.delete(to);else next.add(to);
    return next;
  });
  const dashboard=dashboards[user.role]||base;
  const updateLanguage=value=>{setLanguage(value);localStorage.setItem('scms_language',value);setPopover(null)};
  useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('scms_theme',theme)},[theme]);
  const loadSessions=async()=>{
    try{
      const token=localStorage.getItem('scms_token');
      const response=await fetch('/api/auth/sessions',{headers:{Authorization:`Bearer ${token}`}});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Unable to load sessions');
      setSessions(data.sessions||[]);setNewLoginAlert(Boolean(data.new_login_alert));
    }catch(error){setSettingsError(error.message);}
  };
  useEffect(()=>{
    loadSessions();
    const interval=window.setInterval(loadSessions,30000);
    return ()=>window.clearInterval(interval);
  },[]);
  const updateTheme=async value=>{
    setTheme(value);setSettingsError('');
    try{
      const token=localStorage.getItem('scms_token');
      const response=await fetch('/api/auth/preferences',{method:'PUT',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({theme:value})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Unable to save theme');
      const updated={...user,...data.user};localStorage.setItem('scms_user',JSON.stringify(updated));setUser(updated);
    }catch(error){setSettingsError(error.message);}
  };
  const signOut=()=>{
    const preferredLanguage=localStorage.getItem('scms_language');
    const preferredTheme=localStorage.getItem('scms_theme');
    localStorage.clear();
    if(preferredLanguage)localStorage.setItem('scms_language',preferredLanguage);
    if(preferredTheme)localStorage.setItem('scms_theme',preferredTheme);
    navigate('/login');
  };
  const revokeSession=async sessionId=>{
    setSettingsError('');
    try{
      const token=localStorage.getItem('scms_token');
      const response=await fetch(`/api/auth/sessions/${sessionId}`,{method:'DELETE',headers:{Authorization:`Bearer ${token}`}});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Unable to revoke session');
      if(data.current_session){signOut();return;}
      setSessions(rows=>rows.filter(row=>row.session_id!==sessionId));
    }catch(error){setSettingsError(error.message);}
  };
  const revokeOtherSessions=async()=>{
    setSettingsError('');
    try{
      const token=localStorage.getItem('scms_token');
      const response=await fetch('/api/auth/sessions',{method:'DELETE',headers:{Authorization:`Bearer ${token}`}});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Unable to revoke sessions');
      setSessions(rows=>rows.filter(row=>row.session_id===localStorage.getItem('scms_session_id')));
    }catch(error){setSettingsError(error.message);}
  };
  const openProfile=()=>{
    setProfileDraft(profileNameParts(user));setProfileFile(null);setProfilePreview('');setProfileError('');setProfileEditing(false);setPopover(null);setModal('profile');
  };
  const cancelProfile=()=>{
    setProfileDraft(profileNameParts(user));setProfileFile(null);setProfilePreview('');setProfileError('');setProfileEditing(false);
  };
  const selectProfilePhoto=event=>{
    const file=event.target.files?.[0];
    if(!file)return;
    setProfileFile(file);setProfileError('');
    const reader=new FileReader();
    reader.onload=()=>setProfilePreview(String(reader.result||''));
    reader.readAsDataURL(file);
  };
  const saveProfile=async event=>{
    event.preventDefault();setProfileSaving(true);setProfileError('');
    try{
      const form=new FormData();
      form.append('first_name',profileDraft.first_name.trim());
      form.append('last_name',profileDraft.last_name.trim());
      if(profileFile)form.append('photo',profileFile);
      const token=localStorage.getItem('scms_token');
      const response=await fetch('/api/auth/profile',{method:'PUT',headers:{Authorization:`Bearer ${token}`},body:form});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Unable to update profile');
      const updated={...user,...data.user};
      localStorage.setItem('scms_user',JSON.stringify(updated));setUser(updated);setProfileEditing(false);setProfileFile(null);setProfilePreview('');
    }catch(error){setProfileError(error.message);}
    finally{setProfileSaving(false);}
  };

  return <div className="min-h-screen bg-[#eef4f8]" data-theme={theme}>
    <header className="fixed left-0 right-0 top-0 z-40 flex h-[76px] items-center justify-between bg-[#0E7CC2] px-5 text-white">
      <div className="flex items-center gap-3">
        <UniversityLogo/>
        <div><div className="font-bold md:text-lg">Mekdela Amba University</div><div className="text-xs opacity-90">{title}</div></div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="relative">
          <button type="button" onClick={()=>setPopover(popover==='language'?null:'language')} aria-expanded={popover==='language'} className="flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-2 text-sm hover:bg-white/20">
            <Icon name="globe" className="h-4 w-4"/><span>{language==='am'?'ET አማርኛ':'GB English'}</span><Icon name="chevron" className="h-4 w-4" strokeWidth={3}/>
          </button>
          {popover==='language'&&<div className="absolute right-0 z-50 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-2 text-slate-800 shadow-xl">
            <button type="button" onClick={()=>updateLanguage('en')} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-slate-100">🇬🇧 English</button>
            <button type="button" onClick={()=>updateLanguage('am')} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-slate-100">🇪🇹 አማርኛ</button>
          </div>}
        </div>
        <div className="relative">
          <button type="button" aria-label="Notifications" aria-expanded={popover==='notifications'} onClick={()=>setPopover(popover==='notifications'?null:'notifications')} className="flex h-10 w-10 items-center justify-center rounded-full text-white hover:bg-white/15">
            <Icon name="bell" className="h-5 w-5"/>
          </button>
          {popover==='notifications'&&<div className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-4 text-slate-800 shadow-xl">
            <h2 className="font-bold">Notifications</h2>
            {newLoginAlert?<p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-800">በሌላ Chrome / መሳሪያ ሲገባ ማሳወቂያ — Your account was accessed from another session.</p>:<p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">You're all caught up.</p>}
          </div>}
        </div>
        <div className="relative">
          <button type="button" aria-label="Open profile menu" aria-expanded={popover==='profile'} onClick={()=>setPopover(popover==='profile'?null:'profile')} className="flex max-w-[190px] items-center gap-2 rounded-full border border-white/40 bg-white/15 py-1 pl-1.5 pr-4 text-sm hover:bg-white/25">
            <UserAvatar user={user}/>
            <span className="min-w-0 truncate">@{user.username}</span>
            <Icon name="chevron" className={`h-4 w-4 shrink-0 transition-transform ${popover==='profile'?'rotate-180':''}`} strokeWidth={3}/>
          </button>
          {popover==='profile'&&<div className="absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 text-slate-800 shadow-xl">
            <div className="px-3 py-3">
              <p className="truncate font-bold">{user.full_name}</p><p className="truncate text-sm text-slate-500">@{user.username}</p>
              <span className="mt-2 inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700"><RoleName role={user.role}/></span>
            </div>
            <div className="my-1 border-t border-slate-200"/>
            <NavLink to={dashboard} onClick={()=>setPopover(null)} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-slate-100"><Icon name="home" className="h-4 w-4"/>My Dashboard</NavLink>
            <button type="button" onClick={openProfile} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100"><Icon name="user" className="h-4 w-4"/>View Profile</button>
            <NavLink to="/change-password" onClick={()=>setPopover(null)} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-slate-100"><Icon name="key" className="h-4 w-4"/>Change Password</NavLink>
            <button type="button" onClick={()=>{setPopover(null);setModal('settings');setSettingsError('');loadSessions()}} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100"><Icon name="settings" className="h-4 w-4"/>Dashboard Settings</button>
            <div className="my-1 border-t border-slate-200"/>
            <button type="button" onClick={signOut} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-semibold text-red-600 hover:bg-red-50"><Icon name="logout" className="h-4 w-4"/>Logout</button>
          </div>}
        </div>
      </div>
    </header>
    <aside className="fixed bottom-0 left-0 top-[76px] w-[230px] overflow-y-auto bg-[linear-gradient(180deg,#1685c9,#0b64a0)] px-3 py-5 text-white">
      <nav className="space-y-1">{menuLinks.map(link=>{
        if(link.children){
          const expanded=expandedMenus.has(link.to)||link.children.some(child=>location.pathname===child.to);
          return <div key={link.to}>
            <button type="button" title={link.title||link.label} aria-expanded={expanded} onClick={()=>toggleMenu(link.to)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left font-extrabold whitespace-nowrap ${location.pathname.startsWith(link.to)?'bg-white/15 text-white':'text-white hover:bg-white/10'}`}>
              {link.icon&&<Icon name={link.icon} className="h-4 w-4 shrink-0"/>}<span className="flex-1">{link.label}</span><Icon name="chevron" className={`h-5 w-5 shrink-0 text-white transition-transform ${expanded?'rotate-180':''}`} strokeWidth={3}/>
            </button>
            {expanded&&<div className="ml-4 mt-1 space-y-1 overflow-x-auto border-l border-white/25 pl-2">{link.children.map(child=><NavLink key={child.to} end to={child.to} title={child.title||child.label} className={({isActive})=>`block whitespace-nowrap rounded-lg px-3 py-2 text-sm font-extrabold no-underline ${isActive?'bg-white text-[#0b64a0]':'text-white hover:bg-white/10'}`}>{child.label}</NavLink>)}</div>}
          </div>;
        }
        return <NavLink key={link.to} end={link.to===base} to={link.to} title={link.title||link.label} className={({isActive})=>`flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 font-extrabold no-underline ${isActive?'bg-white text-[#0b64a0]':'text-white'}`}>{link.icon&&<Icon name={link.icon} className="h-4 w-4 shrink-0"/>}<span>{link.label}</span></NavLink>;
      })}</nav>
      <div className="absolute bottom-5 left-4 right-4 text-center text-xs opacity-80">“Better Dining, Better Service, Stronger Campus”</div>
    </aside>
    <main className="ml-[230px] pt-[76px]"><div className="p-6">{children}</div></main>
    {modal&&<div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4" onClick={()=>setModal(null)}>
      <section role="dialog" aria-modal="true" className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-800 shadow-2xl" onClick={event=>event.stopPropagation()}>
        {modal==='profile'?<>
          <h2 className="text-xl font-bold">Profile Details</h2>
          <div className="mt-5 flex items-center gap-4">
            <span className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-2xl font-bold text-[#0E7CC2]">
              {(profilePreview||user.avatar_url||user.photo_url||user.photo_path)?<img src={profilePreview||user.avatar_url||user.photo_url||user.photo_path} alt={`${user.full_name||user.username} profile photo`} className="h-full w-full object-cover"/>:<span>{(user.full_name||user.username||'?').trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</span>}
            </span>
            {profileEditing&&<label className="btn btn-primary cursor-pointer">Change Photo<input type="file" accept="image/*" className="hidden" onChange={selectProfilePhoto}/></label>}
          </div>
          {profileEditing?<form className="mt-5 space-y-4" onSubmit={saveProfile}>
            <label className="block text-sm font-semibold">First Name<input required className="field mt-1" value={profileDraft.first_name} onChange={event=>setProfileDraft({...profileDraft,first_name:event.target.value})}/></label>
            <label className="block text-sm font-semibold">Last Name<input required className="field mt-1" value={profileDraft.last_name} onChange={event=>setProfileDraft({...profileDraft,last_name:event.target.value})}/></label>
            <div className="grid gap-3 sm:grid-cols-2"><div><p className="text-sm text-slate-500">Username</p><p className="font-semibold">@{user.username}</p></div><div><p className="text-sm text-slate-500">Role</p><p className="font-semibold"><RoleName role={user.role}/></p></div>{user.team_group&&<div><p className="text-sm text-slate-500">Team Group</p><p className="font-semibold">{user.team_group}</p></div>}<div><p className="text-sm text-slate-500">Account Status</p><p className="font-semibold capitalize">{user.status||'active'}</p></div></div>
            {profileError&&<p className="text-sm font-semibold text-red-600">{profileError}</p>}
            <div className="flex gap-2"><button className="btn btn-primary" disabled={profileSaving}>{profileSaving?'Saving...':'Save Changes'}</button><button type="button" className="btn" onClick={cancelProfile}>Cancel</button></div>
          </form>:<>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <div><dt className="text-sm text-slate-500">Full Name</dt><dd className="font-semibold">{user.full_name}</dd></div>
            <div><dt className="text-sm text-slate-500">Username</dt><dd className="font-semibold">@{user.username}</dd></div>
            <div><dt className="text-sm text-slate-500">Role</dt><dd className="font-semibold"><RoleName role={user.role}/></dd></div>
            {user.team_group&&<div><dt className="text-sm text-slate-500">Team Group</dt><dd className="font-semibold">{user.team_group}</dd></div>}
            <div><dt className="text-sm text-slate-500">Account Status</dt><dd className="font-semibold capitalize">{user.status||'active'}</dd></div>
          </dl>
          </>}
          <button type="button" className="btn btn-primary mt-5" onClick={()=>setProfileEditing(true)}>Edit Profile</button>
        </>:<>
          <h2 className="text-xl font-bold">Dashboard Settings</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2"><span className="text-sm font-semibold">Language</span><select className="field" value={language} onChange={event=>updateLanguage(event.target.value)}><option value="en">English</option><option value="am">አማርኛ</option></select></label>
            <label className="flex flex-col gap-2"><span className="text-sm font-semibold">Theme</span><select className="field" value={theme} onChange={event=>updateTheme(event.target.value)}><option value="bright">Light / Bright</option><option value="dark">Dark</option></select></label>
          </div>
          <div className="mt-5 rounded-xl bg-slate-50 p-4">
            <h3 className="mb-3 font-semibold">Quick account preferences</h3>
            <dl className="space-y-2 text-sm"><div className="flex justify-between gap-4"><dt className="text-slate-500">Role</dt><dd className="text-right font-medium"><RoleName role={user.role}/></dd></div><div className="flex justify-between gap-4"><dt className="text-slate-500">Team Group</dt><dd className="font-medium">{user.team_group||'Not assigned'}</dd></div><div className="flex justify-between gap-4"><dt className="text-slate-500">Account Status</dt><dd className="font-medium capitalize">{user.status||'active'}</dd></div><div className="flex justify-between gap-4"><dt className="text-slate-500">Password</dt><dd className="font-medium">{user.must_change_password?'Change required':'Up to date'}</dd></div></dl>
          </div>
          <section className="mt-5 rounded-xl border border-slate-200 bg-white p-4" aria-labelledby="active-sessions-title">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 id="active-sessions-title" className="font-semibold">Active Sessions</h3>
              {sessions.length>1&&<button type="button" onClick={revokeOtherSessions} className="text-sm font-semibold text-red-600 hover:underline">Logout Other Sessions</button>}
            </div>
            <p className="mt-1 text-xs text-slate-500">New login from another Chrome/device is shown as a security alert.</p>
            {newLoginAlert&&<p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-800">በሌላ Chrome / መሳሪያ ሲገባ ማሳወቂያ</p>}
            <div className="mt-3 space-y-3">
              {sessions.length===0?<p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">No active sessions found.</p>:sessions.map(session=>{
                const current=session.session_id===localStorage.getItem('scms_session_id');
                return <div key={session.session_id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{session.device_label}</p>
                      <p className="mt-1 text-xs text-slate-500">{session.ip_address||'IP unavailable'} · {new Date(session.last_active_at).toLocaleString()}</p>
                    </div>
                    {current?<span className="rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-700">Current Session</span>:<button type="button" onClick={()=>revokeSession(session.session_id)} className="text-xs font-semibold text-red-600 hover:underline">Logout / Revoke</button>}
                  </div>
                </div>;
              })}
            </div>
            {settingsError&&<p className="mt-3 text-sm font-semibold text-red-600" role="alert">{settingsError}</p>}
          </section>
        </>}
        <button type="button" onClick={()=>setModal(null)} className="btn btn-primary mt-6">Close</button>
      </section>
    </div>}
  </div>;
}
