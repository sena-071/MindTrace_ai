import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: { "/api/practice/[asset]": ["./src/lib/offline/*"] },
  async headers() {
    return [{
      source: "/mindtrace-sw.js",
      headers: [{ key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" }],
    }];
  },
  async rewrites() {
    return [
      { source: "/offline", destination: "/api/practice/index.html" },
    ];
  },
  experimental: { workerThreads: true, useTypeScriptCli: false },
};
export default config;
