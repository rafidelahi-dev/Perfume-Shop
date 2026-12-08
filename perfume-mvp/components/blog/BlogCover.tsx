// Branded stand-in when a post has no cover photo: dark card, gold glow, the post title set large.
const TINTS = ['#d4af37', '#c9a27e', '#9fb38a', '#d9a6a0', '#a9b8cf', '#c7a0c9']

export default function BlogCover({ title, category, seed, className = '' }: {
  title: string; category?: string | null; seed: string; className?: string
}) {
  const n = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
  const tint = TINTS[n % TINTS.length]
  return (
    <div aria-hidden className={`relative flex flex-col justify-between overflow-hidden bg-[#161513] p-5 ${className}`}>
      <div className="absolute -right-12 -top-12 h-52 w-52 rounded-full blur-3xl" style={{ background: `${tint}40` }} />
      <div className="absolute -bottom-20 -left-10 h-44 w-44 rounded-full blur-3xl" style={{ background: `${tint}22` }} />
      <div className="relative flex items-center justify-between text-[10px] font-medium uppercase tracking-[0.3em]">
        <span style={{ color: tint }}>{category || 'Journal'}</span>
        <span className="font-serif text-base leading-none" style={{ color: tint }}>✦</span>
      </div>
      <p className="relative line-clamp-3 font-serif text-[1.6rem] italic leading-[1.15] text-[#fdfbf7]">{title}</p>
    </div>
  )
}
