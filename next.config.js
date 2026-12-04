/** @type {import('next').NextConfig} */
const nextConfig = {
  // Par défaut les Server Actions plafonnent à 1 Mo ; les documents montent à 10 Mo.
  experimental: { serverActions: { bodySizeLimit: "11mb" } },
};
module.exports = nextConfig;
