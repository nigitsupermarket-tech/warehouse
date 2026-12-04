/** Static export for Cloudflare Pages (warehouse.nigittriple.com). */
const nextConfig = {
  output: "export",
  trailingSlash: true, // /purchase-orders/ → index.html, plays well with Pages
  images: { unoptimized: true },
};
export default nextConfig;
