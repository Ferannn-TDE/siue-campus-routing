/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Lets the Insights page import benchmark results from ../docs/results.
  experimental: { externalDir: true },
  // `make e2e-prod` builds into its own folder so it can run beside `make dev`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
};

module.exports = nextConfig;
