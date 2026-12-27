// next.config.mjs
/** @type {import('next').NextConfig} */

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseHostname = supabaseUrl ? new URL(supabaseUrl).hostname : undefined;

// Build remotePatterns array
const remotePatterns = [];

if (supabaseHostname) {
  remotePatterns.push({
    protocol: "https",
    hostname: supabaseHostname,
    pathname: "/storage/v1/object/public/**",
  });
}

// Add Google avatar host
remotePatterns.push({
  protocol: "https",
  hostname: "lh3.googleusercontent.com",
  pathname: "/**",
});

// Add Facebook avatar host
remotePatterns.push({
  protocol: "https",
  hostname: "platform-lookaside.fbsbx.com",
  pathname: "/**",
});

const nextConfig = {
  // dev only: lets a phone on the same Wi-Fi load the dev server; ignored in production builds
  allowedDevOrigins: ['192.168.68.110', '192.168.*.*'],
  images: {
    remotePatterns,
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days — reduces repeated fetches to Supabase storage
  },
  // One canonical host: the apex served 200 alongside www, splitting what Google indexes.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "cloudperfumebd.com" }],
        destination: "https://www.cloudperfumebd.com/:path*",
        permanent: true,
      },
      // Same perfume listed twice; the duplicate row is hidden.
      {
        source: "/fragrance/maison-alhambra-the-tuxedo",
        destination: "/fragrance/maison-alhambra-the-tux",
        permanent: true,
      },
    ];
  },
  experimental: {
    optimizePackageImports: ["@supabase/supabase-js"],
  },
};

export default nextConfig;
