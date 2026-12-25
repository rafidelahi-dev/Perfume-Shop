import Header from '@/components/Header'
import credits from '@/lib/noteCredits.json'

export const metadata = {
  title: 'Image Credits | CloudPerfumeBD',
  description: 'Photographers and licences behind the perfume note pictures on CloudPerfumeBD.',
  robots: { index: false, follow: true },
}

export default function Page() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-4xl px-4 pb-10 pt-28 sm:px-6">
        <h1 className="text-3xl font-semibold text-[#111]">Image credits</h1>
        <p className="mt-3 text-sm leading-relaxed text-black/70 sm:text-base">
          These perfume note pictures come from Wikimedia Commons. We cropped them, resized them and removed
          backgrounds. Each picture keeps its original licence; the link opens the original and its licence terms.
        </p>
        <ul className="mt-6 grid gap-x-8 gap-y-2 text-sm text-black/70 sm:grid-cols-2">
          {credits.map((c) => (
            <li key={c.name} className="break-words">
              <a href={c.page} target="_blank" rel="noopener noreferrer" className="font-medium capitalize text-[#111] underline">{c.name}</a>
              {': '}{c.artist || 'author on the original page'}, {c.license}
            </li>
          ))}
        </ul>
      </main>
    </>
  )
}
