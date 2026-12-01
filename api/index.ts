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

  await new Promise<void>((resolve) => {
    res.on('finish', resolve);
    res.on('close', resolve);
    app(req, res);
  });

  await flushRemoteDb();
}
