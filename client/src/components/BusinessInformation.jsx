import { Mail, MapPin, Phone } from 'lucide-react'

export const business = {
  legalName: 'KOTTNEX Apparels Private Limited',
  brandName: 'KOTTNEX',
  address: '18, Dent Mission Road, Khiddirpore, Kolkata, West Bengal - 700023',
  gstin: '19AAMCK9235A1ZE',
  email: 'kottnexapparelspvt.ltd@gmail.com',
  primaryPhone: '+91 62915 03732',
  secondaryPhone: '+91 87776 27393',
}

export default function BusinessInformation({ compact = false }) {
  return <section className={compact ? 'text-sm leading-6 text-slate-600' : 'rounded-xl border border-sand-200 bg-sand-50 p-5'} aria-labelledby="business-information">
    {!compact && <h2 id="business-information" className="text-xl font-bold text-slate-950">Legal Business Information</h2>}
    <div className={compact ? 'space-y-1' : 'mt-4 grid gap-3 sm:grid-cols-2'}>
      <p><b className="text-slate-950">Legal entity:</b> {business.legalName}</p><p><b className="text-slate-950">Brand:</b> {business.brandName}</p>
      <p className="sm:col-span-2"><MapPin className="mr-2 inline text-brand" size={16} /><b className="text-slate-950">Address:</b> {business.address}</p>
      <p><b className="text-slate-950">GSTIN:</b> {business.gstin}</p>
      <p><Mail className="mr-2 inline text-brand" size={16} /><a className="font-semibold text-brand hover:underline" href={`mailto:${business.email}`}>{business.email}</a></p>
      <p><Phone className="mr-2 inline text-brand" size={16} /><a className="font-semibold text-brand hover:underline" href="tel:+916291503732">{business.primaryPhone}</a> · {business.secondaryPhone}</p>
    </div>
  </section>
}
