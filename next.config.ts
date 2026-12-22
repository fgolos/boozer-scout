import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  experimental: { agentUpgrade: 'security' },
  // Lets the dev server be reached from other devices on the LAN (e.g. a phone) for live testing —
  // Next.js 16 otherwise blocks cross-origin dev asset/HMR requests from anything but localhost.
  // Set LAN_DEV_IP in .env.local (gitignored) to your machine's current LAN IP; it changes with DHCP.
  allowedDevOrigins: process.env.LAN_DEV_IP ? [process.env.LAN_DEV_IP] : [],
  // Basket was retired (#20); send old bookmarks to search. Temporary so browsers don't cache it forever.
  redirects: async () => [{ source: '/basket', destination: '/', permanent: false }],
}

export default nextConfig
