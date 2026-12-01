import { BadgeIndianRupee, RefreshCcw, Truck } from 'lucide-react'

const benefits = [
  {
    icon: BadgeIndianRupee,
    title: '10% Cashback',
    description: 'on all orders',
  },
  {
    icon: RefreshCcw,
    title: '10 days Easy Returns',
    description: '& Exchanges',
  },
  {
    icon: Truck,
    title: 'Free & Fast Shipping',
    description: 'on every order',
  },
]

export default function HeroSection() {
  return (
    <section className="mt-14 bg-[#edf7f8]">
      <div className="mx-auto grid max-w-[1600px] gap-5 px-5 py-5 sm:grid-cols-3 sm:px-8 lg:px-12">
        {benefits.map(({ icon: Icon, title, description }) => (
          <div key={title} className="flex items-center justify-start gap-4 text-left sm:justify-center">
            <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center text-slate-950">
              <Icon size={44} strokeWidth={2.4} />
            </span>
            <span className="leading-tight">
              <span className="block text-lg font-extrabold text-slate-950 sm:text-xl">{title}</span>
              <span className="block text-base font-bold text-slate-950 sm:text-lg">{description}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}
