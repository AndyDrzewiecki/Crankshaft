import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Security headers applied to all non-game routes.
  // Game iframes are served from separate Vercel deploys and manage their own headers.
  async headers() {
    return [
      {
        source: "/((?!api/webhooks).*)",
        headers: [
          // Prevent this app from being embedded in iframes on other origins
          // (game iframes are on separate domains so this doesn't affect them)
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          // Prevent MIME-type sniffing
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          // Control referrer information
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          // Permissions policy — restrict sensitive browser APIs
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },

  images: {
    remotePatterns: [
      // Add CDN/storage domains here as needed, e.g.:
      // { protocol: "https", hostname: "your-project.supabase.co" },
    ],
  },
};

export default nextConfig;
