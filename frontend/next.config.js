/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Lets the Insights page import benchmark results from ../docs/results.
  experimental: { externalDir: true },
};

module.exports = nextConfig;
