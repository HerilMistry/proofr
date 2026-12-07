/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: {
    root: process.cwd()
  },
  serverExternalPackages: ["pdf-parse", "mammoth"]
};

export default nextConfig;
