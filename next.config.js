/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverComponentsExternalPackages: ['exceljs'],
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
}

module.exports = nextConfig
