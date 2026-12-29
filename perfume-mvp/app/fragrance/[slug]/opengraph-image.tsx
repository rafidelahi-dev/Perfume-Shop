import { ImageResponse } from 'next/og';
import { fetchPerfumeBySlug } from '@/lib/queries/perfumes';
import { ogBottle } from '@/lib/ogBottle';

export const alt = 'Cloud PerfumeBD';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

type Props = { params: Promise<{ slug: string }> };

// Only the bottle, centred: chat and comment previews crop this to a small square.
export default async function Image({ params }: Props) {
  const { slug } = await params;
  const perfume = await fetchPerfumeBySlug(slug);
  const photo = perfume?.images?.[0] ? await ogBottle(perfume.images[0], 560, 590) : null;

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', fontSize: 56 }}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" width={560} height={590} style={{ objectFit: 'contain' }} />
        ) : (
          perfume?.name ?? 'Cloud PerfumeBD'
        )}
      </div>
    ),
    { ...size }
  );
}
