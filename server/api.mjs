// STUB — owned by the AI slice. Shared by the Vite dev plugin and the production server.
export async function handleApi(req, res, env) {
  if (!req.url.startsWith('/api/')) return false;
  res.setHeader('content-type', 'application/json');
  res.statusCode = 503;
  res.end(JSON.stringify({ error: 'no-key' }));
  return true;
}
