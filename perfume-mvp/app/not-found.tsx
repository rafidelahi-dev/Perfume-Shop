import Link from 'next/link'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import NotFoundFilm from '@/components/NotFoundFilm'

const pyramid = [
  ['Top', 'Mild confusion'],
  ['Heart', 'A broken link'],
  ['Base', 'Quiet regret'],
]

const rise = 'motion-safe:animate-[authRise_.9s_ease_both]'

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="flex flex-col items-center overflow-hidden mt-20 bg-[#0c0a09] px-6 pb-20 text-center text-[#f5efe2]">
        <NotFoundFilm />

        <p className={`mt-3 text-[11px] font-semibold uppercase tracking-[0.35em] text-[#d4af37] ${rise}`}>
          Error 404 · Limited edition
        </p>
        <h1 className={`mt-4 max-w-2xl font-serif text-3xl sm:text-5xl ${rise} [animation-delay:.1s]`}>
          This page has completely evaporated
        </h1>
        <p className={`mt-4 max-w-md text-sm leading-relaxed text-[#f5efe2]/60 sm:text-base ${rise} [animation-delay:.2s]`}>
          Top notes fade in fifteen minutes. This page did not last even that long.
        </p>

        <dl className={`mt-7 grid w-full max-w-lg grid-cols-3 divide-x divide-[#d4af37]/20 border-y border-[#d4af37]/20 py-5 ${rise} [animation-delay:.3s]`}>
          {pyramid.map(([layer, note]) => (
            <div key={layer} className="px-2">
              <dt className="text-[10px] uppercase tracking-[0.25em] text-[#d4af37]/80">{layer}</dt>
              <dd className="mt-2 font-serif text-sm sm:text-base">{note}</dd>
            </div>
          ))}
        </dl>

        <div className={`mt-7 flex w-full max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center ${rise} [animation-delay:.4s]`}>
          <Link
            href="/"
            className="rounded-full bg-[#d4af37] px-8 py-3 text-sm font-semibold text-[#0c0a09] transition-colors hover:bg-[#e6c65a]"
          >
            Back to Home
          </Link>
          <Link
            href="/perfumes"
            className="rounded-full border border-[#f5efe2]/25 px-8 py-3 text-sm font-medium transition-colors hover:bg-white/10"
          >
            Find a scent that lasts
          </Link>
        </div>
      </main>
      <Footer />
    </>
  )
}
