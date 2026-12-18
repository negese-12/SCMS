import { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { LanguageProvider, useLanguage } from './localization.jsx';
import AdminShell from './adminShell.jsx';
import { Manager } from './finalRoutes.jsx';
import { Store } from './remainingRoutes.jsx';
import { Checker } from './operationalRoutes.jsx';
import { Leader } from './leaderStudentRoutes.jsx';
import { Dean, Student } from './deanStudentRoutes.jsx';
import PublicFooter from './PublicFooter.jsx';
import AboutPage from './AboutPage.jsx';
import ContactPage from './ContactPage.jsx';
import UniversityLogo from './UniversityLogo.jsx';

// Set this at build time for the Render static site; local development uses the Vite proxy.
const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

const api=async(path,options={})=>{
  if(import.meta.env.PROD&&!API_BASE_URL)
    throw new Error('The production API URL is not configured. Set VITE_API_URL to the backend service URL in the frontend deployment settings, then rebuild.');
  const token=localStorage.getItem('scms_token');
  const headers={...(options.headers||{})};
  if(token)headers.Authorization=`Bearer ${token}`;
  if(!(options.body instanceof FormData))headers['Content-Type']='application/json';
  const r=await fetch(path,{...options,headers});
  if(!r.headers.get('content-type')?.includes('application/json'))
    throw new Error(`The API returned a non-JSON response (${r.status}). Check that VITE_API_URL points to the backend service.`);
  const d=await r.json();
  if(!r.ok)throw new Error(d.error||`Request failed (${r.status})`);
  return d;
};
const getUser=()=>{try{return JSON.parse(localStorage.getItem('scms_user'))}catch{return null}};
const Logo=()=> <UniversityLogo className="h-10 w-10 shrink-0 sm:h-12 sm:w-12 md:h-20 md:w-20"/>;

const browserFetch = window.fetch.bind(window);

window.fetch = async (...args) => {
  const [input, options] = args;
  let fetchArgs = args;

  // All SCMS API calls use paths beginning with /api/.
  // Prefix only those requests; leave assets and other URLs unchanged.
  if (typeof input === 'string' && input.startsWith('/api/')) {
    fetchArgs = [`${API_BASE_URL}${input}`, options];
  } else if (input instanceof URL && input.pathname.startsWith('/api/')) {
    fetchArgs = [
      `${API_BASE_URL}${input.pathname}${input.search}${input.hash}`,
      options
    ];
  }

  const response = await browserFetch(...fetchArgs);

  if (response.status === 401) {
    const data = await response.clone().json().catch(() => ({}));
    const invalidSessionCodes=['SESSION_REPLACED','SESSION_REVOKED','SESSION_INVALID'];
    const legacySessionErrors=['Session has been revoked','Invalid or expired session','Account inactive or unavailable'];
    if (localStorage.getItem('scms_token')
      && (invalidSessionCodes.includes(data.code)||legacySessionErrors.includes(data.error))) {
      const code=data.code||(
        data.error==='Session has been revoked'?'SESSION_REPLACED':
          data.error==='Account inactive or unavailable'?'SESSION_REVOKED':'SESSION_INVALID'
      );
      window.dispatchEvent(new CustomEvent('scms:session-revoked',{detail:{code}}));
    }
  }

  return response;
};

function PublicNav(){
  const {language,setLanguage,t}=useLanguage();
  return <header className="sticky top-0 z-40 flex h-[76px] items-center justify-between gap-2 bg-[#0b7ec8] px-3 text-white sm:px-5 md:px-10">
    <NavLink to="/" className="flex min-w-0 items-center gap-2 no-underline text-white sm:gap-3"><Logo/><div className="min-w-0"><div className="break-words text-xs font-bold leading-tight sm:text-sm md:text-lg">Student Cafeteria Management System</div><div className="hidden text-xs opacity-90 sm:block">Mekdela Amba University</div></div></NavLink>
    <nav className="hidden items-center gap-2 md:flex">{['Home','About','Contact'].map(x=><NavLink key={x} to={x==='Home'?'/':`/${x.toLowerCase()}`} className={({isActive})=>`rounded-full px-5 py-2 no-underline ${isActive?'bg-white text-[#0b7ec8] dark:bg-slate-100 dark:text-sky-800':'text-white'}`}>{t(x)}</NavLink>)}</nav>
    <div className="flex shrink-0 items-center gap-1 sm:gap-3"><select value={language} onChange={e=>setLanguage(e.target.value)} aria-label={t('Language')} className="rounded border-0 bg-white/10 px-2 py-2 text-white"><option className="text-black" value="en">EN</option><option className="text-black" value="am">አማ</option></select><NavLink to="/login" className="whitespace-nowrap rounded-full bg-[#facc15] px-3 py-2 text-sm font-bold no-underline text-[#172033] sm:px-4 md:text-base">{t('Login')} →</NavLink></div>
  </header>
}

function SessionRevocationGuard(){
  const navigate=useNavigate();
  useEffect(()=>{
    const handleRevocation=event=>{
      localStorage.removeItem('scms_token');
      localStorage.removeItem('scms_user');
      localStorage.removeItem('scms_session_id');
      navigate('/login',{replace:true,state:{sessionRevoked:true,sessionRevokedCode:event.detail?.code||'SESSION_REPLACED'}});
    };
    window.addEventListener('scms:session-revoked',handleRevocation);
    return ()=>window.removeEventListener('scms:session-revoked',handleRevocation);
  },[navigate]);
  return null;
}
const Public=({children,withFooter=false})=><><PublicNav/><main>{children}</main>{withFooter&&<PublicFooter/>}</>;

function Home(){
  const {t}=useLanguage();
  const [o,setO]=useState({});const [slide,setSlide]=useState(0);
  const [overviewError,setOverviewError]=useState('');
  useEffect(()=>{api('/api/public/overview').then(setO).catch(error=>setOverviewError(error.message))},[]);
  useEffect(()=>{const t=setInterval(()=>setSlide(s=>(s+1)%3),5000);return()=>clearInterval(t)},[]);
  const slides=[
    'Student Cafeteria Management System',
    'Fast One-Card & QR Meal Verification',
    'Daily Breakfast, Lunch & Dinner Menus',
    'Transparent Store & Cafeteria Operations',
    'Student Feedback for Better Campus Meals',
    'Serving Tulu Awuliya, Gimba & Mekane Selam',
  ];
  return <Public withFooter><div className="relative h-[420px] overflow-hidden bg-[linear-gradient(120deg,#092f50,#0b7ec8)] text-white"><div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_30%,#facc15_0,transparent_25%),linear-gradient(135deg,#15354a,#0b7ec8)] opacity-25"/><div className="relative mx-auto flex h-full max-w-6xl items-center px-6"><div className="min-w-0"><div className="mb-3 text-sm font-bold tracking-widest text-[#facc15]">{t('MEKDELA AMBA UNIVERSITY')}</div><h1 className="max-w-3xl break-words text-3xl font-black leading-tight sm:text-4xl md:text-6xl">{t(slides[slide])}</h1><NavLink to="/login" className="mt-7 inline-block rounded-full bg-[#facc15] px-6 py-3 font-bold no-underline text-[#172033]">{t('Open Cafeteria Portal')}</NavLink></div></div></div>
  <section className="mx-auto max-w-6xl px-6 py-12"><div className="mb-6 text-sm font-bold tracking-widest text-[#0b7ec8]">{t('AT A GLANCE / SCMS QUICK OVERVIEW')}</div>{overviewError&&<p role="alert" className="mb-4 text-sm font-semibold text-red-600">{overviewError}</p>}<div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[['Students',o.students],['Cafe Students',o.cafe],['Meals Today',o.mealsToday],['Active Users',o.activeUsers]].map((x,i)=><div key={x[0]} className={`rounded-xl p-6 text-white ${i%2?'bg-amber-500':'bg-indigo-800'}`}><div className="text-3xl font-black">{x[1]??'—'}</div><div className="mt-2 text-sm opacity-90">{t(x[0])}</div></div>)}</div></section>
  <section className="bg-white py-12"><div className="mx-auto max-w-6xl px-6"><div className="mb-6 text-sm font-bold tracking-widest text-[#f59e0b]">{t('BUILT FOR CAMPUS LIFE / SCMS PLATFORM MODULES')}</div><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">{[['01','Student One-Card','Fast, secure QR meal verification'],['02','Cafeteria Operations','Menus, workers, waste and feedback'],['03','Store & Assets','Inventory and replacement workflows'],['04','Reports & Oversight','Clear operational decisions']].map(c=><div className="card p-5" key={c[0]}><div className="text-3xl font-black text-[#0b7ec8]">{c[0]}</div><h3 className="mt-4">{t(c[1])}</h3><p className="text-sm text-slate-600">{t(c[2])}</p><NavLink to="/login" className="mt-4 inline-block text-sm font-bold no-underline text-[#0b7ec8]">{t('Explore module →')}</NavLink></div>)}</div></div></section></Public>
}
function About(){return <Public withFooter><AboutPage/></Public>}
function Contact(){
  const submitContact=form=>api('/api/public/contact',{method:'POST',body:JSON.stringify(form)});
  return <Public withFooter><ContactPage onSubmit={submitContact}/></Public>;
}
function Login(){
  const {t}=useLanguage();
  const [u,setU]=useState('');
  const [p,setP]=useState('');
  const [e,setE]=useState('');
  const [notice,setNotice]=useState('');
  const [resetOpen,setResetOpen]=useState(false);
  const [resetStage,setResetStage]=useState('username');
  const [resetUsername,setResetUsername]=useState('');
  const [adminEmail,setAdminEmail]=useState('');
  const [otp,setOtp]=useState('');
  const [resetToken,setResetToken]=useState('');
  const [newPassword,setNewPassword]=useState('');
  const [confirmPassword,setConfirmPassword]=useState('');
  const [resetError,setResetError]=useState('');
  const [resetNotice,setResetNotice]=useState('');
  const [resetLoading,setResetLoading]=useState(false);
  const [theme]=useState(()=>localStorage.getItem('scms_theme')||'bright');
  const location=useLocation();
  const sessionRevoked=location.state?.sessionRevoked;
  const sessionRevokedCode=location.state?.sessionRevokedCode;
  const [showPassword,setShowPassword]=useState(false);
  const [loading,setLoading]=useState(false);
  const nav=useNavigate();
  const resetInputClass='w-full rounded-xl border border-[#dfe5ef] bg-[#eaf0ff] px-4 py-3 text-sm text-[#182033] outline-none transition focus:border-[#393478] focus:ring-2 focus:ring-[#393478]/15';
  const closePasswordReset=()=>{
    setResetOpen(false);
    setResetStage('username');
    setResetUsername('');
    setAdminEmail('');
    setOtp('');
    setResetToken('');
    setNewPassword('');
    setConfirmPassword('');
    setResetError('');
    setResetNotice('');
  };
  const openPasswordReset=()=>{
    setE('');
    setNotice('');
    setResetUsername('');
    setAdminEmail('');
    setResetError('');
    setResetNotice('');
    setResetOpen(true);
  };
  const checkResetUsername=async event=>{
    event.preventDefault();
    setResetError('');
    setResetNotice('');
    setResetLoading(true);
    try{
      await api('/api/auth/admin-password-reset/check-username',{
        method:'POST',
        body:JSON.stringify({username:resetUsername})
      });
      setResetStage('email');
    }catch(error){setResetError(t(error.message))}
    finally{setResetLoading(false)}
  };
  const requestOtp=async event=>{
    event.preventDefault();
    setResetError('');
    setResetNotice('');
    setResetLoading(true);
    try{
      const result=await api('/api/auth/admin-password-reset/request',{
        method:'POST',
        body:JSON.stringify({username:resetUsername,email:adminEmail})
      });
      setOtp('');
      setResetStage('otp');
      setResetNotice(t(result.message));
    }catch(error){setResetError(t(error.message))}
    finally{setResetLoading(false)}
  };
  const verifyOtp=async event=>{
    event.preventDefault();
    setResetError('');
    setResetNotice('');
    setResetLoading(true);
    try{
      const result=await api('/api/auth/admin-password-reset/verify',{
        method:'POST',
        body:JSON.stringify({username:resetUsername,email:adminEmail,otp})
      });
      setResetToken(result.resetToken);
      setResetStage('password');
    }catch(error){setResetError(t(error.message))}
    finally{setResetLoading(false)}
  };
  const completePasswordReset=async event=>{
    event.preventDefault();
    setResetError('');
    setResetNotice('');
    if(newPassword!==confirmPassword){
      setResetError(t('New password and confirmation do not match.'));
      return;
    }
    setResetLoading(true);
    try{
      const result=await api('/api/auth/admin-password-reset/complete',{
        method:'POST',
        body:JSON.stringify({resetToken,password:newPassword})
      });
      closePasswordReset();
      setNotice(t(result.message));
    }catch(error){setResetError(t(error.message))}
    finally{setResetLoading(false)}
  };
  const submit=async event=>{
    event.preventDefault();
    setE('');
    setNotice('');
    setLoading(true);
    try{
      const d=await api('/api/auth/login',{method:'POST',body:JSON.stringify({username:u,password:p})});
      if(!d?.token||!d.user||typeof d.user.role!=='string')
        throw new Error('The login API response is incomplete. Check that VITE_API_URL points to the backend service.');
      localStorage.setItem('scms_token',d.token);
      localStorage.setItem('scms_session_id',d.session_id||'');
      localStorage.setItem('scms_user',JSON.stringify(d.user));
      nav(d.user.must_change_password?'/change-password':({admin:'/admin',dean:'/dean',manager:'/manager',team_leader:'/leader',server:'/checker',checker:'/checker',store_property:'/store',student:'/student'}[d.user.role]));
    }catch(error){setE(error.message)}
    finally{setLoading(false)}
  };
  return <><PublicNav/><main data-theme={theme} className={`relative flex min-h-[calc(100vh-76px)] items-center justify-center px-4 py-8 ${theme==='dark'?'bg-slate-950':'bg-[#f7f9fc]'}`}>
    {sessionRevoked&&<div role="alert" className="fixed left-1/2 top-[92px] z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-center text-sm font-semibold text-amber-900 shadow-lg">{t(sessionRevokedCode==='SESSION_REPLACED'?'You were logged out because your account signed in on another device/session.':'Your session is invalid or inactive. Please log in again.')}</div>}
    {!resetOpen&&<form onSubmit={submit} className="mx-auto w-full max-w-md rounded-2xl border border-[#dce4ef] bg-white p-8 shadow-xl">
      <div className="flex flex-col items-center text-center">
        <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-[#dce4f4]">
          <UniversityLogo className="h-full w-full"/>
        </div>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#252363]">{t('WELCOME BACK TO SCMS')}</h1>
        <p className="mt-1 text-sm text-[#68758d]">{t('Access the Student Cafeteria Management System')}</p>
      </div>

      <div className="mt-8 space-y-4">
        <label className="block text-sm font-medium text-[#22283a]" htmlFor="login-username">{t('Username')}</label>
        <div className="relative -mt-3">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#98a2b3]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M3 5h18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm9 7 9-5H3l9 5Zm0 2.3L3 9.4V17h18V9.4l-9 4.9Z"/>
          </svg>
          <input id="login-username" className="w-full rounded-xl border border-[#dfe5ef] bg-[#eaf0ff] py-3 pl-10 pr-4 text-sm text-[#182033] outline-none transition focus:border-[#393478] focus:ring-2 focus:ring-[#393478]/15" autoComplete="username" required value={u} onChange={event=>setU(event.target.value)}/>
        </div>

        <label className="block text-sm font-medium text-[#22283a]" htmlFor="login-password">{t('Password')}</label>
        <div className="relative -mt-3">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#98a2b3]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M17 8h-1V6a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2ZM10 6a2 2 0 0 1 4 0v2h-4V6Zm2 11a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z"/>
          </svg>
          <input id="login-password" className="w-full rounded-xl border border-[#dfe5ef] bg-[#eaf0ff] py-3 pl-10 pr-12 text-sm text-[#182033] outline-none transition focus:border-[#393478] focus:ring-2 focus:ring-[#393478]/15" type={showPassword?'text':'password'} autoComplete="current-password" required value={p} onChange={event=>setP(event.target.value)}/>
          <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8994a6] hover:text-[#393478]" aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(value=>!value)}>
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              {showPassword?<path d="M2.4 3.8 3.8 2.4l18 18-1.4 1.4-3.1-3.1a12.7 12.7 0 0 1-5.3 1.2C6 19.9 2 12 2 12a18.7 18.7 0 0 1 4.4-5.4L2.4 3.8ZM12 6.1c6 0 10 5.9 10 5.9a18.5 18.5 0 0 1-3.2 4.2l-2.3-2.3a4.5 4.5 0 0 0-6.3-6.3L8.7 6.1c1-.1 2.1 0 3.3 0Z"/>:<path d="M12 4.5c6.7 0 10 7.5 10 7.5s-3.3 7.5-10 7.5S2 12 2 12s3.3-7.5 10-7.5Zm0 2C8 6.5 5.4 10 4.3 12c1.1 2 3.7 5.5 7.7 5.5s6.6-3.5 7.7-5.5C18.6 10 16 6.5 12 6.5Zm0 1.8a3.7 3.7 0 1 1 0 7.4 3.7 3.7 0 0 1 0-7.4Z"/>}
            </svg>
          </button>
        </div>
      </div>

      {e&&<p className="mt-3 text-sm text-red-600" role="alert">{e}</p>}
      {notice&&<p className="mt-3 text-sm text-[#555d75]" role="status">{notice}</p>}
      <button className="mt-4 w-full rounded-xl bg-[#29266d] py-3 font-semibold text-white shadow-lg shadow-[#29266d]/15 transition hover:bg-[#211e5b] disabled:cursor-wait disabled:opacity-70" disabled={loading}>{t(loading?'Signing in…':'Login')}</button>
      <div className="mt-4 text-center">
        <button type="button" className="text-sm font-semibold text-[#252363] hover:underline dark:text-sky-300" onClick={openPasswordReset}>{t('Forgot your password?')}</button>
      </div>
    </form>}
    {resetOpen&&<section aria-labelledby="admin-reset-title" className="mx-auto w-full max-w-md rounded-2xl border border-[#dce4ef] bg-white p-8 shadow-xl">
      <div className="flex flex-col items-center text-center">
        <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-[#dce4f4]">
          <UniversityLogo className="h-full w-full"/>
        </div>
        <h1 id="admin-reset-title" className="mt-4 text-2xl font-extrabold tracking-tight text-[#252363]">{t('Forgot Password')}</h1>
        <p className="mt-1 text-sm text-[#68758d]">{t('Enter your username to check administrator password recovery.')}</p>
      </div>

      {resetStage==='username'&&<form className="mt-8 space-y-4" onSubmit={checkResetUsername}>
        <label className="block text-sm font-medium text-[#22283a]" htmlFor="admin-reset-username">{t('Username')}</label>
        <input id="admin-reset-username" className={resetInputClass} autoComplete="username" required value={resetUsername} onChange={event=>setResetUsername(event.target.value)}/>
        <button className="w-full rounded-xl bg-[#29266d] py-3 font-semibold text-white shadow-lg shadow-[#29266d]/15 transition hover:bg-[#211e5b] disabled:cursor-wait disabled:opacity-70" disabled={resetLoading}>{t(resetLoading?'Checking...':'Continue')}</button>
      </form>}

      {resetStage==='email'&&<form className="mt-8 space-y-4" onSubmit={requestOtp}>
        <label className="block text-sm font-medium text-[#22283a]" htmlFor="admin-reset-email">{t('Admin Email')}</label>
        <input id="admin-reset-email" className={resetInputClass} type="email" autoComplete="email" required value={adminEmail} onChange={event=>setAdminEmail(event.target.value)}/>
        <button className="w-full rounded-xl bg-[#29266d] py-3 font-semibold text-white shadow-lg shadow-[#29266d]/15 transition hover:bg-[#211e5b] disabled:cursor-wait disabled:opacity-70" disabled={resetLoading}>{t(resetLoading?'Sending OTP...':'Send OTP')}</button>
      </form>}

      {resetStage==='otp'&&<form className="mt-8 space-y-4" onSubmit={verifyOtp}>
        <label className="block text-sm font-medium text-[#22283a]" htmlFor="admin-reset-otp">{t('Enter 6-digit OTP')}</label>
        <input id="admin-reset-otp" className={`${resetInputClass} text-center tracking-[0.4em]`} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={otp} onChange={event=>setOtp(event.target.value.replace(/\D/g,'').slice(0,6))}/>
        <button className="w-full rounded-xl bg-[#29266d] py-3 font-semibold text-white shadow-lg shadow-[#29266d]/15 transition hover:bg-[#211e5b] disabled:cursor-wait disabled:opacity-70" disabled={resetLoading}>{t(resetLoading?'Verifying OTP...':'Verify OTP')}</button>
        <button type="button" className="w-full text-sm font-semibold text-[#252363] hover:underline" disabled={resetLoading} onClick={requestOtp}>{t('Resend OTP')}</button>
      </form>}

      {resetStage==='password'&&<form className="mt-8 space-y-4" onSubmit={completePasswordReset}>
        <label className="block text-sm font-medium text-[#22283a]" htmlFor="admin-reset-new-password">{t('New Password')}</label>
        <input id="admin-reset-new-password" className={resetInputClass} type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={newPassword} onChange={event=>setNewPassword(event.target.value)}/>
        <label className="block text-sm font-medium text-[#22283a]" htmlFor="admin-reset-confirm-password">{t('Confirm New Password')}</label>
        <input id="admin-reset-confirm-password" className={resetInputClass} type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={confirmPassword} onChange={event=>setConfirmPassword(event.target.value)}/>
        <button className="w-full rounded-xl bg-[#29266d] py-3 font-semibold text-white shadow-lg shadow-[#29266d]/15 transition hover:bg-[#211e5b] disabled:cursor-wait disabled:opacity-70" disabled={resetLoading}>{t(resetLoading?'Resetting Password...':'Reset Password')}</button>
      </form>}

      {resetError&&<p role="alert" className="mt-4 text-center text-sm font-semibold text-red-600">{resetError}</p>}
      {resetNotice&&<p role="status" className="mt-4 text-center text-sm font-semibold text-green-700">{resetNotice}</p>}
      <button type="button" className="mt-5 w-full text-sm font-semibold text-[#252363] hover:underline" onClick={closePasswordReset}>{t('Back to Login')}</button>
    </section>}
  </main></>
}
function PasswordField({id,label,value,onChange,visible,onToggle,autoComplete}){
 const {t}=useLanguage();
 return <div className="mb-4">
  <label htmlFor={id} className="mb-1 block text-sm font-semibold">{t(label)}</label>
  <div className="relative">
   <input id={id} type={visible?'text':'password'} required minLength={id==='current-password'?undefined:'8'} autoComplete={autoComplete} className="field pr-12" value={value} onChange={onChange}/>
   <button type="button" onClick={onToggle} aria-label={t(visible?'Hide password':'Show password')} title={t(visible?'Hide password':'Show password')} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-500 hover:text-[#0b7ec8]">
    {visible?<svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.7 10.7a3 3 0 0 0 4.2 4.2"/><path d="M9.8 5.2A10.8 10.8 0 0 1 12 5c5.5 0 9 7 9 7a15.7 15.7 0 0 1-2.1 3.2M6.6 6.6C4 8.2 3 12 3 12s3.5 7 9 7a9.8 9.8 0 0 0 4.1-.9"/></svg>:<svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 12s3.5-7 9-7 9 7 9 7-3.5 7-9 7-9-7-9-7Z"/><circle cx="12" cy="12" r="3"/></svg>}
   </button>
  </div>
 </div>;
}

function ChangePassword(){
 const {t}=useLanguage();
 const [current,setCurrent]=useState(''),[p,setP]=useState(''),[confirm,setConfirm]=useState(''),[e,setE]=useState(''),[success,setSuccess]=useState(''),[loading,setLoading]=useState(false);
 const [showCurrent,setShowCurrent]=useState(false),[showNew,setShowNew]=useState(false),[showConfirm,setShowConfirm]=useState(false);
 const [theme]=useState(()=>localStorage.getItem('scms_theme')||'bright');
 const nav=useNavigate(),location=useLocation();
 const dashboardRoutes={admin:'/admin',dean:'/dean',manager:'/manager',team_leader:'/leader',server:'/checker',checker:'/checker',store_property:'/store',student:'/student'};
 const submit=async event=>{
  event.preventDefault();setE('');setSuccess('');
  if(!current){setE(t('Current password is required.'));return;}
  if(p.length<8){setE(t('New password must be at least 8 characters.'));return;}
  if(p==='12345678'){setE(t('New password cannot remain 12345678.'));return;}
  if(p!==confirm){setE(t('New password and confirm password must match.'));return;}
  setLoading(true);
  try{
   const d=await api('/api/auth/change-password',{method:'POST',body:JSON.stringify({current_password:current,password:p})});
   localStorage.setItem('scms_token',d.token);
    localStorage.setItem('scms_session_id',d.session_id||'');
   const u=getUser();u.must_change_password=false;localStorage.setItem('scms_user',JSON.stringify(u));
   setSuccess(t('Password changed successfully.'));
   window.setTimeout(()=>nav(dashboardRoutes[u.role]||'/login'),700);
  }catch(error){setE(t(error.message));}
  finally{setLoading(false);}
 };
 const goBack=()=>{
  const fallback=dashboardRoutes[getUser()?.role]||'/login';
  if(location.key==='default')nav(fallback,{replace:true});else nav(-1);
 };
 return <><PublicNav/><main data-theme={theme} className={`flex min-h-[calc(100vh-76px)] items-center justify-center px-4 py-8 ${theme==='dark'?'bg-slate-950':'bg-[#f7f9fc]'}`}>
  <form onSubmit={submit} className="mx-auto w-full max-w-md rounded-2xl border border-[#dce4ef] bg-white p-8 shadow-xl">
   <div className="flex flex-col items-center text-center">
    <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-[#dce4f4]">
     <UniversityLogo className="h-full w-full"/>
    </div>
    <h1 className={`mt-4 text-2xl font-extrabold tracking-tight ${theme==='dark'?'text-slate-100':'text-[#252363]'}`}>{t('Change Your Password')}</h1>
    <p className={`mt-1 text-sm ${theme==='dark'?'text-slate-300':'text-[#68758d]'}`}>{t('Minimum 8 characters; cannot remain 12345678.')}</p>
   </div>
   <div className="mt-8">
    <PasswordField id="current-password" label="Current Password" value={current} onChange={event=>setCurrent(event.target.value)} visible={showCurrent} onToggle={()=>setShowCurrent(value=>!value)} autoComplete="current-password"/>
    <PasswordField id="new-password" label="New Password" value={p} onChange={event=>setP(event.target.value)} visible={showNew} onToggle={()=>setShowNew(value=>!value)} autoComplete="new-password"/>
    <PasswordField id="confirm-password" label="Confirm New Password" value={confirm} onChange={event=>setConfirm(event.target.value)} visible={showConfirm} onToggle={()=>setShowConfirm(value=>!value)} autoComplete="new-password"/>
   </div>
   {e&&<p className={`mt-3 text-sm font-semibold ${theme==='dark'?'text-red-300':'text-red-600'}`} role="alert">{e}</p>}
   {success&&<p className={`mt-3 text-sm font-semibold ${theme==='dark'?'text-green-300':'text-green-700'}`} role="status">{success}</p>}
   <button className="mt-4 w-full rounded-xl bg-[#29266d] py-3 font-semibold text-white shadow-lg shadow-[#29266d]/15 transition hover:bg-[#211e5b] disabled:cursor-wait disabled:opacity-70" disabled={loading}>{t(loading?'Updating...':'Set New Password')}</button>
   <div className="mt-4 text-center">
    <button type="button" onClick={goBack} className={`text-sm font-semibold hover:underline ${theme==='dark'?'text-sky-300':'text-[#0b7ec8]'}`}>&lt;- {t('Back')}</button>
   </div>
  </form>
 </main></>;
}

export default function App(){
  return <LanguageProvider><BrowserRouter><SessionRevocationGuard/><Routes>
    <Route path="/" element={<Home/>}/>
    <Route path="/about" element={<About/>}/>
    <Route path="/contact" element={<Contact/>}/>
    <Route path="/login" element={<Login/>}/>
    <Route path="/change-password" element={<ChangePassword/>}/>
    <Route path="/admin/*" element={<AdminShell/>}/>
    <Route path="/manager/*" element={<Manager/>}/>
    <Route path="/dean/*" element={<Dean/>}/>
    <Route path="/store/*" element={<Store/>}/>
    <Route path="/checker/*" element={<Checker/>}/>
    <Route path="/leader/*" element={<Leader/>}/>
    <Route path="/student/*" element={<Student/>}/>
  </Routes></BrowserRouter></LanguageProvider>
}
