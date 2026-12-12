import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useLanguage } from './localization.jsx';

const developers = [
  ['Addisu Demlew', 'MAU1600069'],
  ['Bekele Abebe', 'MAU1600238'],
  ['Gebiyanesh Mekuiaw', 'MAU1600569'],
  ['Getahun Geremew', 'MAU1600602'],
  ['Mekdes Wetetu', 'MAU1600847'],
  ['Negese Abwa', 'MAU1600994'],
];

const socialLinks = [
  { label: 'Facebook', href: 'https://www.facebook.com/', icon: <path d="M13.2 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.8-.1-1.7-.2-2.6-.2-2.6 0-4.3 1.6-4.3 4.5V10H7v3h2.6v8h3.6Z"/> },
  { label: 'X', href: 'https://x.com/', icon: <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.6 5.5 22H2.4l7.2-8.3L1.8 2h6.5l4.4 6.9L18.9 2Zm-1.1 18h1.7L7.3 3.9H5.5L17.8 20Z"/> },
  { label: 'Telegram', href: 'https://telegram.org/', icon: <path d="m21.7 3.3-3.3 17c-.2 1.2-.9 1.5-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.3L5.8 16.7.9 15.2c-1.1-.3-1.1-1.1.2-1.6L20.2 6c.9-.3 1.7.2 1.5 1.3Z"/> },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/', icon: <path d="M5.2 7.8a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM3.5 9.4h3.4V21H3.5V9.4Zm5.5 0h3.3V11h.1c.5-.9 1.6-1.9 3.4-1.9 3.6 0 4.2 2.3 4.2 5.2V21h-3.4v-5.9c0-1.4 0-3.1-1.9-3.1s-2.2 1.5-2.2 3V21H9V9.4Z"/> },
];

function ContactIcon({ children }) {
  return <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

export default function PublicFooter() {
  const [creditsOpen, setCreditsOpen] = useState(false);
  const location = useLocation();
  const { t } = useLanguage();

  const handleInquiryClick = event => {
    if (location.pathname !== '/contact') return;
    event.preventDefault();
    document.getElementById('inquiry-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    if (!creditsOpen) return undefined;
    const closeOnEscape = event => {
      if (event.key === 'Escape') setCreditsOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [creditsOpen]);

  return <footer className="w-full bg-[#2292D6] text-white">
    <div className="mx-auto grid max-w-6xl gap-10 px-6 py-10 md:grid-cols-2 md:items-center md:py-12">
      <section className="text-center">
        <h2 className="mb-5 text-2xl font-bold">{t('Follow Us')}</h2>
        <div className="flex justify-center gap-4">
          {socialLinks.map(link=><a key={link.label} href={link.href} target="_blank" rel="noreferrer" aria-label={link.label} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25">
            <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">{link.icon}</svg>
          </a>)}
        </div>
      </section>

      <section className="ml-auto w-full max-w-sm rounded-2xl bg-[#1778B8]/70 p-6">
        <h2 className="mb-5 text-center text-2xl font-bold">{t('Contact')}</h2>
        <div className="space-y-4">
          <a className="flex items-center gap-3 text-white no-underline hover:underline" href="mailto:cafeteria@mau.edu.et">
            <ContactIcon><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></ContactIcon>
            <span>cafeteria@mau.edu.et</span>
          </a>
          <div className="flex items-center gap-3">
            <ContactIcon><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></ContactIcon>
            <span>Tulu Awuliya &amp; Gimba / Mekane Selam</span>
          </div>
          <div className="flex items-center gap-3">
            <ContactIcon><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 2.8a2 2 0 0 1-.6 1.7L7.7 9.5a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 1.7-.6l2.8.5a2 2 0 0 1 1.5 2.8Z"/></ContactIcon>
            <a className="text-white no-underline hover:underline" href="tel:+251945286405">+251 945 286 405</a>
          </div>
          <Link className="flex items-center gap-3 font-semibold text-white underline underline-offset-2" to="/contact" onClick={handleInquiryClick}>
            <ContactIcon><path d="M4 4h16v12H7l-3 3V4Z"/><path d="m8 8 4 3 4-3"/></ContactIcon>
            <span>{t('Send Inquiry ->')}</span>
          </Link>
        </div>
      </section>
    </div>

    <div className="border-t border-white/20">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p>© 2026 Mekdela Amba University. {t('All Rights Reserved.')}</p>
        <button type="button" onClick={()=>setCreditsOpen(true)} className="self-start text-left text-white underline underline-offset-2 sm:self-auto">{t('Developed by Group 5 (IT Students)')}</button>
      </div>
    </div>

    {creditsOpen&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4" onClick={()=>setCreditsOpen(false)}>
      <section role="dialog" aria-modal="true" aria-labelledby="developer-credits-title" className="w-full max-w-md overflow-hidden rounded-2xl bg-white text-slate-800 shadow-2xl" onClick={event=>event.stopPropagation()}>
        <header className="flex items-center justify-between gap-3 bg-[#1E1B4B] px-5 py-3.5 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 font-mono text-lg" aria-hidden="true">&lt;/&gt;</span>
            <h2 id="developer-credits-title" className="text-sm font-bold sm:text-base">{t('Developed By Group 5 (IT Students)')}</h2>
          </div>
          <button type="button" onClick={()=>setCreditsOpen(false)} aria-label={t('Close developer credits')} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xl leading-none text-white/80 transition hover:bg-white/10 hover:text-white">✕</button>
        </header>
        <div className="bg-white p-5">
          <p className="text-center text-sm text-slate-600">{t('Designed and developed for Mekdela Amba University by:')}</p>
          <div className="my-4 grid grid-cols-2 gap-3">
            {developers.map(([name, id])=><div key={id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
              <p className="text-sm font-bold text-slate-800">{name}</p>
              <p className="mt-1 text-xs text-slate-500">{id}</p>
            </div>)}
          </div>
          <button type="button" onClick={()=>setCreditsOpen(false)} className="w-full rounded-xl bg-[#1E1B4B] py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-950">{t('Close')}</button>
        </div>
      </section>
    </div>}
  </footer>;
}
