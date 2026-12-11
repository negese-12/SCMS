import { useState } from 'react';

const contactCards = [
  {
    label: 'CAFETERIA OFFICE',
    lines: ['MAU Student Cafeteria Administration', 'Mekdela Amba University'],
    color: 'bg-purple-50 border-purple-200 text-purple-700',
    icon: 'office',
  },
  {
    label: 'EMAIL',
    lines: ['cafeteria@mau.edu.et'],
    color: 'bg-sky-50 border-sky-200 text-sky-700',
    icon: 'mail',
  },
  {
    label: 'CAMPUSES',
    lines: ['Tulu Awuliya, Gimba & Mekane Selam'],
    color: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    icon: 'campus',
  },
  {
    label: 'LOCATION',
    lines: ['South Wollo, Amhara Region, Ethiopia'],
    color: 'bg-rose-50 border-rose-200 text-rose-700',
    icon: 'pin',
  },
  {
    label: 'SERVICE HOURS',
    lines: ['Mon – Sun (During Meal & Office Hours)'],
    color: 'bg-amber-50 border-amber-200 text-amber-700',
    icon: 'clock',
  },
];

const iconShapes = {
  office: <><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/><path d="M9 9v.01M9 12v.01M9 15v.01M9 18v.01M16 14v.01M16 17v.01"/></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></>,
  campus: <><path d="m3 9 9-5 9 5"/><path d="M5 10v9M9 10v9M15 10v9M19 10v9M3 21h18"/><path d="M12 4v17"/></>,
  pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  plane: <><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></>,
  map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"/><path d="M9 3v15M15 6v15"/></>,
  building: <><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 9h.01M15 9h.01M9 13h.01M15 13h.01M10 21v-4h4v4"/></>,
  arrow: <><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></>,
};

function Icon({ name, className = 'h-5 w-5' }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconShapes[name]}</svg>;
}

function HeaderIllustration() {
  return <div className="relative hidden h-36 w-52 shrink-0 items-center justify-center sm:flex" aria-hidden="true">
    <div className="absolute h-28 w-36 -rotate-6 rounded-2xl border border-sky-100 bg-white shadow-sm" />
    <div className="relative flex h-20 w-28 items-center justify-center rounded-xl bg-sky-50 text-[#0B7EC8]">
      <Icon name="mail" className="h-12 w-12" />
    </div>
    <span className="absolute right-2 top-1 flex h-12 w-12 rotate-6 items-center justify-center rounded-xl bg-[#0B7EC8] text-white shadow-md">
      <Icon name="plane" className="h-6 w-6" />
    </span>
    <span className="absolute bottom-1 left-4 h-3 w-3 rounded-full bg-sky-300" />
  </div>;
}

export default function ContactPage({ onSubmit }) {
  const [form, setForm] = useState({
    sender_name: '',
    student_id: '',
    campus: 'Tulu Awuliya',
    subject: '',
    message: '',
  });
  const [notice, setNotice] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const updateForm = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));

  const handleSubmit = async event => {
    event.preventDefault();
    setNotice(null);
    setSubmitting(true);
    try {
      await onSubmit(form);
      setNotice({ type: 'success', text: 'Message sent successfully.' });
      setForm({ sender_name: '', student_id: '', campus: 'Tulu Awuliya', subject: '', message: '' });
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'Unable to send your message. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return <div>
    <section className="border-b border-slate-100 bg-gradient-to-b from-sky-50 to-white py-8">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-6 px-6">
        <div>
          <span className="inline-flex rounded-full bg-sky-100 px-3 py-1 text-xs font-bold tracking-wider text-[#0B7EC8]">GET IN TOUCH</span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Contact Us</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">We&apos;d love to hear from you. Reach out with any questions or feedback about our Student Cafeteria Management System.</p>
        </div>
        <HeaderIllustration />
      </div>
    </section>

    <section className="mx-auto grid max-w-5xl grid-cols-1 gap-6 px-6 py-10 lg:grid-cols-12">
      <div className="space-y-3 lg:col-span-5">
        {contactCards.map(card => <article key={card.label} className={`flex items-center gap-4 rounded-xl border p-4 ${card.color}`}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/80">
            <Icon name={card.icon} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[11px] font-bold tracking-[0.12em]">{card.label}</h2>
            {card.lines.map(line => <p key={line} className="mt-1 text-sm font-medium leading-5 text-slate-700">{line}</p>)}
          </div>
        </article>)}

        <article className="relative isolate flex h-40 overflow-hidden rounded-xl bg-slate-800 p-5 text-white">
          <div className="absolute inset-0 -z-10 bg-cover bg-center" style={{ backgroundImage: "linear-gradient(to top, rgba(15,23,42,0.9), rgba(15,23,42,0.05)), url('/campus1.jpg'), linear-gradient(135deg, #0B7EC8, #1E3A8A)" }} />
          <div className="mt-auto">
            <p className="text-xs font-bold tracking-[0.16em] text-sky-200">INSTITUTION</p>
            <h2 className="mt-1 text-lg font-bold">Mekdela Amba University</h2>
          </div>
        </article>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
        <div className="mb-6 flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-[#0B7EC8]">
            <Icon name="plane" />
          </span>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Send a Message</h2>
            <p className="mt-1 text-sm leading-5 text-slate-500">Fill out the form below and we&apos;ll get back to you as soon as possible.</p>
          </div>
        </div>

        <form id="inquiry-form" className="space-y-4 scroll-mt-24" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="contact-name" className="mb-1.5 block text-sm font-semibold text-slate-700">Your Name <span className="text-rose-600">*</span></label>
            <input id="contact-name" name="sender_name" value={form.sender_name} onChange={updateForm} required autoComplete="name" className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0B7EC8] focus:ring-2 focus:ring-sky-100" placeholder="Enter your name" />
          </div>
          <div>
            <label htmlFor="contact-student-id" className="mb-1.5 block text-sm font-semibold text-slate-700">Student ID / Email</label>
            <input id="contact-student-id" name="student_id" value={form.student_id} onChange={updateForm} autoComplete="email" className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0B7EC8] focus:ring-2 focus:ring-sky-100" placeholder="Enter your student ID or email" />
          </div>
          <div>
            <label htmlFor="contact-campus" className="mb-1.5 block text-sm font-semibold text-slate-700">Campus</label>
            <select id="contact-campus" name="campus" value={form.campus} onChange={updateForm} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#0B7EC8] focus:ring-2 focus:ring-sky-100">
              <option>Tulu Awuliya</option>
              <option>Gimba</option>
              <option>Mekane Selam</option>
            </select>
          </div>
          <div>
            <label htmlFor="contact-subject" className="mb-1.5 block text-sm font-semibold text-slate-700">Subject <span className="font-normal text-slate-400">(optional)</span></label>
            <input id="contact-subject" name="subject" value={form.subject} onChange={updateForm} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0B7EC8] focus:ring-2 focus:ring-sky-100" placeholder="What is your message about?" />
          </div>
          <div>
            <label htmlFor="contact-message" className="mb-1.5 block text-sm font-semibold text-slate-700">Message <span className="text-rose-600">*</span></label>
            <textarea id="contact-message" name="message" value={form.message} onChange={updateForm} required rows="5" className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0B7EC8] focus:ring-2 focus:ring-sky-100" placeholder="Write your message..." />
            <p className="mt-1 text-right text-xs text-slate-400">{form.message.length} characters</p>
          </div>
          {notice&&<p role={notice.type==='error'?'alert':'status'} className={`rounded-lg px-3 py-2 text-sm ${notice.type==='error'?'bg-rose-50 text-rose-700':'bg-emerald-50 text-emerald-700'}`}>{notice.text}</p>}
          <button type="submit" disabled={submitting} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0B7EC8] px-4 py-3 text-sm font-bold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60">
            <span>{submitting?'Sending...':'Send Message'}</span>
            {!submitting&&<Icon name="plane" className="h-4 w-4" />}
          </button>
        </form>
      </section>
    </section>

    <section className="mx-auto mb-12 max-w-5xl px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div className="flex gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-[#0B7EC8]">
              <Icon name="pin" />
            </span>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Our Location</h2>
              <p className="mt-1 text-sm leading-5 text-slate-500">Find us easily at Mekdela Amba University Main Campus (Tulu Awuliya / Gimba)</p>
            </div>
          </div>
          <span className="hidden text-sky-200 sm:block"><Icon name="campus" className="h-10 w-10" /></span>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-3">
            {[
              ['INSTITUTION', 'Mekdela Amba University (Main Campus - Tulu Awuliya / Gimba / Mekane Selam)'],
              ['REGION', 'Amhara Region, South Wollo, Ethiopia'],
              ['LANDMARK', 'MAU Student Cafeteria Dining Hall'],
            ].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-3.5">
              <p className="text-[10px] font-bold tracking-[0.12em] text-slate-400">{label}</p>
              <p className="mt-1 text-sm font-medium leading-5 text-slate-700">{value}</p>
            </div>)}
            <a href="https://www.google.com/maps/search/?api=1&query=Mekdela+Amba+University" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-[#0B7EC8] px-4 py-2 text-sm font-semibold text-white no-underline transition hover:bg-sky-700">
              <span>Open in Google Maps</span>
              <span aria-hidden="true">-&gt;</span>
            </a>
          </div>
          <iframe
            title="Map showing Mekdela Amba University"
            src="https://www.google.com/maps?q=Mekdela+Amba+University&output=embed"
            className="h-64 w-full rounded-xl border border-slate-200"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>
    </section>
  </div>;
}
