import logo from '../assets/logo.jpg?url'

export default function BrandLogo({ className = '', compact = false, dark = false }) {
  const imageClassName = compact
    ? `h-12 w-auto object-contain sm:h-14 ${dark ? 'brightness-[1.04]' : ''} ${className}`.trim()
    : `h-16 w-auto object-contain sm:h-20 ${dark ? 'brightness-[1.06]' : ''} ${className}`.trim()

  return (
    <span className="inline-flex items-center gap-3">
      <img
        src={logo}
        alt="KOTTNEX logo"
        width="320"
        height="320"
        className={imageClassName}
      />
      <span className="flex flex-col items-center justify-center leading-none">
        <span className={`font-display font-bold uppercase tracking-[0.16em] ${compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'} ${dark ? 'text-white' : 'text-slate-950'}`}>
          KOTTNEX
        </span>
        <span className={`mt-1 text-center text-[10px] font-semibold uppercase tracking-[0.34em] ${dark ? 'text-slate-200' : 'text-slate-600'}`}>
          apparels
        </span>
      </span>
    </span>
  )
}
