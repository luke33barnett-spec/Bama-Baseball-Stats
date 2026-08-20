import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf-parse (via pdfjs-dist) resolves its worker script as a real file on
  // disk at runtime; bundling it breaks that, so run it unbundled instead.
  serverExternalPackages: ["pdf-parse", "pdfjs-dist"],
  // pdfjs-dist loads its worker script (pdf.worker.mjs) via a dynamic path
  // Vercel's file-tracing step can't follow, so it doesn't get copied into
  // the deployed function's filesystem on its own ("Cannot find module
  // .../pdfjs-dist/legacy/build/pdf.worker.mjs") — this tells the tracer to
  // include the whole package explicitly for the one route that needs it.
  outputFileTracingIncludes: {
    "/api/upload": ["./node_modules/pdfjs-dist/**/*"],
  },
};

export default nextConfig;
