import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: { "/api/practice/[asset]": ["./src/lib/offline/*"] },
  async rewrites() {
    return [
      { source: "/offline", destination: "/api/practice/index.html" },
      { source: "/mindtrace-sw.js", destination: "/api/practice/worker.js" },
    ];
  },
  experimental: { workerThreads: true, useTypeScriptCli: false },
};
export default config;
