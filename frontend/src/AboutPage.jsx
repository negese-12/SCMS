const coreValues = [
  {
    title: 'Transparency',
    description: 'Open tracking of daily meals, store stock issues, and asset damage evidence across campuses.',
    icon: 'transparency',
  },
  {
    title: 'Accountability',
    description: 'Signed chain-of-custody from Store to Azegaj, Cooker, Bread Maker, and Server teams.',
    icon: 'accountability',
  },
  {
    title: 'Efficiency',
    description: 'Fast One-Card / QR gate verification eliminating long cafeteria queues.',
    icon: 'efficiency',
  },
  {
    title: 'Service Quality',
    description: 'Using daily student feedback to continuously improve food quality and cafeteria service.',
    icon: 'quality',
  },
];

const stakeholders = [
  {
    title: 'For Students',
    icon: 'students',
    benefits: [
      'Fast One-Card/QR entry at the turnstile gate',
      'Daily Breakfast, Lunch & Dinner menu access',
      'Structured feedback on food quality & quantity',
      'Fair meal access',
    ],
  },
  {
    title: 'For Student Dean & Manager',
    icon: 'management',
    benefits: [
      'Real-time student attendance & food waste analytics',
      'Signed material handover tracking',
      'Photo-backed asset replacement approvals',
      'Printable PDF reports',
    ],
  },
  {
    title: 'For Store & Cafeteria Teams',
    icon: 'team',
    benefits: [
      'Organized shift & daily attendance tracking',
      'Clear signed handovers between Store, Azegaj, Cooker, Bread Maker & Server',
      'Automatic low-stock alerts',
    ],
  },
];

const objectives = [
  'Replace manual cafeteria verification and paper ledgers with a unified digital solution.',
  'Verify student eligibility rapidly at the gate via One-Card/QR scanning and block duplicate meals.',
  'Provide real-time store inventory tracking, signed kitchen handovers, and low-stock alerts.',
  'Collect daily student feedback and track food waste to support data-driven decisions by the Student Dean.',
  'Ensure transparent, photo-backed asset damage reporting and replacement approval across Tulu Awuliya, Gimba, and Mekane Selam campuses.',
];

const iconShapes = {
  transparency: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></>,
  accountability: <><path d="M9 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4"/><path d="M9 3h6v4H9z"/><path d="m8 14 2.5 2.5L16 11"/></>,
  efficiency: <path d="m13 2-3 8h7l-6 12 1-9H6l7-11Z"/>,
  quality: <><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/><path d="m8 12 2.5 2.5L16 9"/></>,
  students: <><path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11v5c3.5 3 8.5 3 12 0v-5"/><path d="M22 9v6"/></>,
  management: <><path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 6-7"/><path d="M16 6h4v4"/></>,
  team: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/></>,
};

function Icon({ name, className = 'h-6 w-6' }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconShapes[name]}</svg>;
}

export default function AboutPage() {
  return <div className="text-slate-800">
    <section className="bg-slate-50 py-14">
      <div className="mx-auto max-w-7xl px-6">
        <h1 className="mb-10 text-center text-3xl font-bold text-slate-900">Core Values</h1>
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {coreValues.map(value => <article key={value.title} className="h-full rounded-xl border border-slate-100 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-[#0B7EC8] text-white">
              <Icon name={value.icon} />
            </div>
            <h2 className="mb-3 text-lg font-bold text-indigo-900">{value.title}</h2>
            <p className="text-sm leading-6 text-slate-600">{value.description}</p>
          </article>)}
        </div>
      </div>
    </section>

    <section className="bg-white py-14">
      <div className="mx-auto max-w-7xl px-6">
        <h2 className="mb-10 text-center text-3xl font-bold text-slate-900">Key Benefits for Stakeholders</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {stakeholders.map(stakeholder => <article key={stakeholder.title} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <header className="flex items-center gap-3 bg-[#1E3A8A] p-4 text-white">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/15">
                <Icon name={stakeholder.icon} />
              </span>
              <h3 className="font-bold">{stakeholder.title}</h3>
            </header>
            <ul className="space-y-4 p-5">
              {stakeholder.benefits.map(benefit => <li key={benefit} className="flex items-start gap-3 text-sm leading-6 text-slate-700">
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#0B7EC8]" aria-hidden="true" />
                <span>{benefit}</span>
              </li>)}
            </ul>
          </article>)}
        </div>
      </div>
    </section>

    <section className="bg-slate-50 py-14">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mb-8 flex items-center gap-3">
          <span className="h-0.5 w-6 bg-[#0B7EC8]" aria-hidden="true" />
          <h2 className="text-3xl font-bold text-slate-900">Key Objectives</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {objectives.map((objective, index) => <article key={objective} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0B7EC8] text-sm font-bold text-white">{index + 1}</span>
            <p className="text-sm leading-6 text-slate-700">{objective}</p>
          </article>)}
        </div>
      </div>
    </section>

  </div>;
}
