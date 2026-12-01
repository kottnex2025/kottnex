import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

const sizes = [
  ['S', '38–40', '17–17.5', '27–28', '8–8.5'],
  ['M', '40–42', '17.5–18', '28–29', '8.5–9'],
  ['L', '42–44', '18–18.5', '29–30', '9–9.5'],
  ['XL', '44–46', '18.5–19', '30–31', '9.5–10'],
  ['XXL', '46–48', '19–19.5', '31–32', '10–10.5'],
]

export default function SizeGuideModal({ open, onClose }) {
  const closeButtonRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[70] flex items-end bg-slate-950/45 p-0 sm:items-center sm:justify-center sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="size-guide-title" className="max-h-[88vh] w-full overflow-y-auto rounded-t-[2rem] bg-white p-6 shadow-2xl sm:max-w-2xl sm:rounded-[2rem] sm:p-8">
        <div className="flex items-start justify-between gap-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.28em] text-slate-500">Fit reference</p>
            <h2 id="size-guide-title" className="mt-2 font-display text-3xl font-bold text-slate-950">Size guide</h2>
          </div>
          <button ref={closeButtonRef} type="button" onClick={onClose} aria-label="Close size guide" className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-sand-300 text-slate-700 transition hover:bg-sand-50"><X size={20} /></button>
        </div>
        <p className="mt-4 text-sm leading-6 text-slate-600">All measurements are in inches and are garment measurements. For the best fit, compare with a similar garment you already own.</p>
        <div className="mt-6 overflow-x-auto rounded-2xl border border-sand-200">
          <table className="min-w-[580px] w-full text-left text-sm">
            <caption className="sr-only">KOTTNEX clothing measurements in inches</caption>
            <thead className="bg-sand-50 text-xs uppercase tracking-wide text-slate-600"><tr>{['Size', 'Chest', 'Shoulder', 'Length', 'Sleeve'].map((label) => <th key={label} scope="col" className="px-4 py-3 font-bold">{label}</th>)}</tr></thead>
            <tbody>{sizes.map((row) => <tr key={row[0]} className="border-t border-sand-200 text-slate-700">{row.map((cell, index) => <td key={cell} className={`px-4 py-3 ${index === 0 ? 'font-bold text-slate-950' : ''}`}>{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p className="mt-5 text-xs leading-5 text-slate-500">Measurements can vary by up to 0.5 inch due to the fabric and manufacturing process.</p>
      </section>
    </div>
  )
}
