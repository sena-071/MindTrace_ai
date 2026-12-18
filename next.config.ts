import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  experimental: { workerThreads: true, useTypeScriptCli: false },
};
export default config;
