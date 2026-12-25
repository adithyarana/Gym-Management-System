const api = process.env.API_URL ?? "http://127.0.0.1:5000";
export default {
  devIndicators: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: api + "/api/:path*" }];
  },
};
