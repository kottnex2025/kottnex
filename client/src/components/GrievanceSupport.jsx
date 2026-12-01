import { Clock3, Mail, ShieldCheck } from 'lucide-react'
import { business } from './BusinessInformation'

const concerns = ['Order issues', 'Delivery delays', 'Returns & refunds', 'Payment issues', 'Privacy concerns', 'General complaints']

export default function GrievanceSupport() {
  return <section className="mt-8 rounded-xl border border-sand-200 bg-sand-50 p-5 sm:p-6" aria-labelledby="grievance-support">
    <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 shrink-0 text-brand" size={22} aria-hidden="true" /><div><p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-500">Customer care</p><h2 id="grievance-support" className="mt-1 text-xl font-bold text-slate-950">Grievance &amp; Customer Support Department</h2><p className="mt-1 text-sm font-semibold text-slate-700">KOTTNEX Apparels</p></div></div>
    <p className="mt-4 text-sm leading-7 text-slate-600">For order, delivery, return, payment, privacy or general concerns, email <a className="font-bold text-brand hover:underline" href={`mailto:${business.email}`}>{business.email}</a>. Please include your order ID where applicable.</p>
    <ul className="mt-4 grid gap-2 text-sm text-slate-700 sm:grid-cols-2" aria-label="Issues we handle">{concerns.map((concern) => <li key={concern} className="rounded-lg border border-sand-200 bg-white px-3 py-2">{concern}</li>)}</ul>
    <div className="mt-4 flex flex-col gap-2 border-t border-sand-200 pt-4 text-sm font-semibold text-slate-700 sm:flex-row sm:gap-6"><span className="flex items-center gap-2"><Clock3 size={16} className="text-brand" aria-hidden="true" />Acknowledgement within 48 hours</span><span className="flex items-center gap-2"><Mail size={16} className="text-brand" aria-hidden="true" />Resolution within 30 days</span></div>
  </section>
}
