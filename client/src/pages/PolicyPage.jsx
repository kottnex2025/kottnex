import { Link } from 'react-router-dom'
import { Mail, MapPin, Phone } from 'lucide-react'
import Seo from '../components/Seo'
import { business, cookieDefaults, cookieStorageKey, legalPolicies, policyMeta } from '../config/legalConfig'

function saveCookiePreferences(preferences) {
  localStorage.setItem(cookieStorageKey, JSON.stringify({ ...preferences, essential: true, updatedAt: new Date().toISOString() }))
  window.location.reload()
}

export default function PolicyPage({ type }) {
  const policy = type === 'contact'
    ? { title: 'Contact Us', description: 'Contact customer support for help with orders and products.', sections: [] }
    : legalPolicies[type]

  if (type === 'contact') {
    return <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8"><Seo title={`${policy.title} | ${business.brandName || 'Store'}`} description={policy.description} /><article className="panel p-7 sm:p-10"><h1 className="font-display text-4xl font-bold text-slate-950">Contact Us</h1><p className="mt-3 text-sm leading-7 text-slate-600">For order, delivery, return, cancellation or product assistance, contact our support team with your order ID where applicable.</p><div className="mt-8 grid gap-4 sm:grid-cols-2">{business.email && <a href={`mailto:${business.email}`} className="rounded-xl border border-sand-200 bg-white p-5"><Mail className="text-brand" size={22} /><h2 className="mt-3 font-bold">Email us</h2><p className="mt-1 break-all text-sm text-slate-600">{business.email}</p></a>}{business.primaryPhone && <a href={`tel:${business.primaryPhone.replace(/\s/g, '')}`} className="rounded-xl border border-sand-200 bg-white p-5"><Phone className="text-brand" size={22} /><h2 className="mt-3 font-bold">Call us</h2><p className="mt-1 text-sm text-slate-600">{business.primaryPhone}</p></a>}{business.address && <div className="rounded-xl border border-sand-200 bg-white p-5 sm:col-span-2"><MapPin className="text-brand" size={22} /><h2 className="mt-3 font-bold">Business address</h2><p className="mt-1 text-sm text-slate-600">{business.address}</p></div>}</div></article></div>
  }

  return <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8"><Seo title={`${policy.title} | ${business.brandName || 'Store'}`} description={policy.description} /><article className="panel p-7 sm:p-10"><p className="text-xs font-bold uppercase tracking-[0.3em] text-slate-500">{business.brandName || 'Store'} legal</p><h1 className="mt-3 font-display text-4xl font-bold text-slate-950">{policy.title}</h1>{policyMeta.lastUpdated && <p className="mt-3 text-sm text-slate-500">Version {policyMeta.version} · Last updated {policyMeta.lastUpdated}</p>}<div className="mt-8 space-y-7">{policy.sections.map(([heading, content]) => <section key={heading}><h2 className="text-xl font-bold text-slate-950">{heading}</h2><p className="mt-2 text-sm leading-7 text-slate-600">{content}</p></section>)}</div>{type === 'cookies' && <div className="mt-8 flex flex-wrap gap-3"><button onClick={() => saveCookiePreferences({ ...cookieDefaults, functional: true, analytics: true, marketing: true })} className="btn-primary">Accept all</button><button onClick={() => saveCookiePreferences(cookieDefaults)} className="btn-secondary">Reject non-essential</button></div>}<p className="mt-8 border-t border-sand-200 pt-6 text-sm text-slate-600">Questions? <Link to="/contact-us" className="font-bold text-brand hover:underline">Contact us</Link>.</p></article></div>
}
