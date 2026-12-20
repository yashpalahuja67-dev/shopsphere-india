import type { NextApiRequest, NextApiResponse } from 'next';
import path from 'path';
import fs from 'fs';

// Load our self-contained esbuild Express bundle at runtime without Webpack re-bundling it
function loadExpressApp() {
  const candidates = [
    path.join(process.cwd(), 'src', 'pages', 'api', '_backend.cjs'),
    path.join(process.cwd(), 'frontend', 'src', 'pages', 'api', '_backend.cjs'),
    path.join(__dirname, '_backend.cjs'),
  ];
  const bundlePath = candidates.find((p) => fs.existsSync(p));
  if (!bundlePath) {
    throw new Error(`Express bundle not found. Checked: ${candidates.join(', ')}`);
  }
  process.env.VERCEL = process.env.VERCEL || '1';
  const req = eval('require') as NodeRequire;
  const mod = req(bundlePath);
  return mod.default || mod;
}

const app = loadExpressApp();

export const config = {
  api: {
    bodyParser: false,
    externalResolver: true,
  },
};

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  return app(req, res);
}
