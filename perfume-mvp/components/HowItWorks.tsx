import Reveal from "./motion/Reveal";

const TRUST = [
  { t: "Phone-verified sellers", d: "Sellers confirm their number before posting, so you know who you're dealing with." },
  { t: "Real prices, side by side", d: "Every post shows its own price. Compare decants, partials and full bottles in one place." },
  { t: "Talk directly", d: "Message the seller on your own terms. No middleman, no hidden fees." },
];

export default function HowItWorks() {
  return (
    <section className="bg-[#1a1a1a] px-4 py-14 sm:px-8 sm:py-20">
      <Reveal className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
        <div data-reveal className="overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
          <video
            className="aspect-video w-full object-cover"
            autoPlay
            muted
            loop
            playsInline
            preload="none"
            aria-label="How Cloud PerfumeBD works: browse real sell posts, compare real prices, message the seller"
          >
            <source src="/videos/how-it-works.mp4" type="video/mp4" />
          </video>
        </div>
        <div>
          <p data-reveal className="text-xs font-semibold uppercase tracking-[0.25em] text-[#d4af37]">New to perfumes?</p>
          <h2 data-reveal className="mt-3 font-serif text-3xl text-white sm:text-4xl">Buy with confidence, from people you can check</h2>
          <ul className="mt-8 space-y-6">
            {TRUST.map((x) => (
              <li data-reveal key={x.t} className="flex gap-4">
                <span className="mt-1 text-[#d4af37]">✦</span>
                <div>
                  <h3 className="font-medium text-white">{x.t}</h3>
                  <p className="mt-1 text-sm font-light leading-relaxed text-white/60">{x.d}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Reveal>
    </section>
  );
}
