'use client'

import { useEffect, useState } from 'react'

/** The looping 404 film. The still underneath covers loading and reduced motion. */
export default function NotFoundFilm() {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    const narrow = window.matchMedia('(max-width: 639px)')
    const pick = () => setSrc(still.matches ? null : `/videos/404-${narrow.matches ? 'tall' : 'wide'}.mp4`)
    pick()
    still.addEventListener('change', pick)
    narrow.addEventListener('change', pick)
    return () => {
      still.removeEventListener('change', pick)
      narrow.removeEventListener('change', pick)
    }
  }, [])

  return (
    // Sized to the film's own shape so the edge fade lands on the picture, not on empty space.
    <div
      aria-hidden="true"
      className="relative mx-auto aspect-[9/10] w-full max-w-[56vh] sm:aspect-video sm:max-w-[84vh] mix-blend-lighten [mask-image:radial-gradient(ellipse_at_center,#000_60%,transparent_100%)]"
    >
      <picture>
        <source media="(max-width: 639px)" srcSet="/videos/404-tall.jpg" />
        <img src="/videos/404-wide.jpg" alt="" className="h-full w-full object-cover" />
      </picture>
      {src && (
        <video key={src} src={src} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" />
      )}
    </div>
  )
}
