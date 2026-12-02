// Vercel serverless entry: mounts the full AWAS Express app for every
// /api/* and webhook request. The app itself lives in backend/src/server.js;
// it skips app.listen() when VERCEL=1.

import app from '../backend/src/server.js';

export default app;
