import type { ComponentType } from 'react'
import { Facebook, Instagram, Youtube } from 'lucide-react'

type IconProps = { size?: number; className?: string }
const Svg = ({ d, size = 18, className }: IconProps & { d: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true"><path d={d} /></svg>
)
const TikTok = (p: IconProps) => <Svg {...p} d="M16.6 2h-3.2v13.1a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .8.1V9a6.1 6.1 0 1 0 5.3 6V8.6a7.4 7.4 0 0 0 4.3 1.4V6.8a4.3 4.3 0 0 1-4.3-4.8z" />
const X = (p: IconProps) => <Svg {...p} d="M18.2 2.3h3.3l-7.2 8.3 8.5 11.2h-6.7l-5.2-6.8-6 6.8H1.6l7.7-8.8L1.2 2.3H8l4.7 6.2 5.5-6.2zm-1.2 17.5h1.8L7 4.2H5.1l11.9 15.6z" />
const Threads = (p: IconProps) => <Svg {...p} d="M12.2 22c-3.5 0-6.2-1.2-8-3.5C2.8 16.7 2 14.4 2 12s.8-4.7 2.2-6.5C6 3.2 8.700 2 12.200 2c3.100 0 5.600 1 7.200 2.900 1.200 1.400 1.900 3.200 2.200 5.400l-2.100.5c-.5-3.100-2.300-5.700-7.300-5.700-2.800 0-4.900.9-6.200 2.700C5 9.300 4.400 10.600 4.200 12c.2 1.400.8 2.700 1.800 3.700 1.300 1.500 3.200 2.300 6 2.300 2.400 0 4.100-.6 5.100-1.700.8-.8 1-1.800.8-2.700-.3-1.200-1.400-2.100-3-2.400.1 1.400-.2 2.500-.9 3.200-.7.800-1.800 1.100-3.200 1-1.800-.1-3.100-1.200-3.100-2.800 0-1.900 1.600-3 3.900-3 .8 0 1.600.1 2.300.3-.2-1.500-1.100-2.200-2.700-2.200-1 0-1.800.3-2.300.9l-1.500-1.300C9.200 6.800 10.500 6.300 12 6.300c2.900 0 4.600 1.700 4.700 4.700 2.400.6 4 2.100 4.400 4.200.3 1.600-.1 3.200-1.300 4.400-1.500 1.600-3.800 2.400-7.600 2.400zm-.7-8.400c-.9 0-1.600.4-1.600 1 0 .6.600 1 1.400 1.100 1.400.1 2.200-.8 2.200-2.500-.6-.3-1.300-.4-2-.4z" />

export const SOCIAL_PLATFORMS: { key: string; label: string; placeholder: string; Icon: ComponentType<IconProps> }[] = [
  { key: 'facebook', label: 'Facebook', placeholder: 'https://www.facebook.com/yourpage', Icon: Facebook },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://www.instagram.com/yourhandle', Icon: Instagram },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://www.youtube.com/@yourchannel', Icon: Youtube },
  { key: 'tiktok', label: 'TikTok', placeholder: 'https://www.tiktok.com/@yourhandle', Icon: TikTok },
  { key: 'threads', label: 'Threads', placeholder: 'https://www.threads.net/@yourhandle', Icon: Threads },
  { key: 'x', label: 'X (Twitter)', placeholder: 'https://x.com/yourhandle', Icon: X },
]

export type SocialRow = { platform: string; url: string }
