import ActivityLog from '../models/ActivityLog.js';

function extractRequestMeta(req) {
  if (!req) return { ipAddress: '', userAgent: '' };
  const forwarded = req.headers?.['x-forwarded-for'];
  const ipAddress = typeof forwarded === 'string'
    ? forwarded.split(',')[0].trim()
    : (req.ip || req.socket?.remoteAddress || '');
  const userAgent = req.headers?.['user-agent'] || '';
  return { ipAddress, userAgent };
}

/**
 * Best-effort audit logger for auth, detection, social, chat, and moderation events.
 */
export async function logActivity({
  req = null,
  user = null,
  username = null,
  email = null,
  action,
  details = {},
}) {
  try {
    const resolvedUser = user || req?.user || null;
    const { ipAddress, userAgent } = extractRequestMeta(req);

    await ActivityLog.create({
      user: resolvedUser?._id || null,
      username: username || resolvedUser?.username || 'anonymous',
      email: email || resolvedUser?.email || '',
      action,
      details,
      ipAddress,
      userAgent,
    });
  } catch (err) {
    console.error('ActivityLog error:', err.message);
  }
}
