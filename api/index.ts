/**
 * Vercel Serverless Function Entry Point
 * 
 * Handles all /api/* requests deployed to Vercel.
 */

import { getExpressApp } from '../server/app.js';
import { flushRemoteDb, syncRemoteDbIfStale } from '../server/db/database.js';

export default async function handler(req: any, res: any) {
  const app = await getExpressApp();
  await syncRemoteDbIfStale();

  const isMutation =
    req.method && !['GET', 'HEAD', 'OPTIONS'].includes(String(req.method).toUpperCase());

  if (isMutation) {
    const origEnd = res.end.bind(res);
    let flushed = false;
    res.end = (...args: any[]) => {
      if (flushed) return origEnd(...args);
      flushed = true;
      flushRemoteDb()
        .catch(err => console.error('Remote DB flush error:', err))
        .finally(() => origEnd(...args));
      return res;
    };
  }

  await new Promise<void>((resolve) => {
    res.on('finish', resolve);
    res.on('close', resolve);
    app(req, res);
  });
}
