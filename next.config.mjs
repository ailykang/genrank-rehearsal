/** @type {import('next').NextConfig} */
const config = {
  ...(process.env.VERCEL ? {} : { distDir: ".showcase", experimental: { cpus: 2 } }),
  poweredByHeader: false,
  devIndicators: false,
};
export default config;
