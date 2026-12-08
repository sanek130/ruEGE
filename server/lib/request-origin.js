const writes = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const publicOrigin = process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL;

export function sameOriginWrite(req, res, next) {
  if (!writes.has(req.method)) return next();
  if (req.get('Sec-Fetch-Site') === 'cross-site') return res.status(403).json({ error: 'Запрос с другого сайта отклонён' });
  const origin = req.get('Origin');
  if (origin) {
    const incoming = req.protocol + '://' + req.get('host');
    const allowed = [incoming, ...(publicOrigin ? [new URL(publicOrigin).origin] : [])];
    if (!allowed.includes(origin)) return res.status(403).json({ error: 'Запрос с другого сайта отклонён' });
  }
  return next();
}
