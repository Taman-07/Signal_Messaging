/** @type {import('next').NextConfig} */
const nextConfig = {
  // The app is also opened through 127.0.0.1 during local development.
  allowedDevOrigins: ["127.0.0.1", "192.168.1.6"],
  // Hide the Next.js development badge in the corner of the app.
  devIndicators: false,
};

module.exports = nextConfig;
