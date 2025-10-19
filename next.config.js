/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Define global for client-side
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
      
      // Add global polyfill
      config.plugins.push(
        new (require('webpack')).DefinePlugin({
          global: 'globalThis',
        })
      );
    }
    
    return config;
  },
}

module.exports = nextConfig