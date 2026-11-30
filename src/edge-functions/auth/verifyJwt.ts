import { verifyAuth } from '@supabase/server/core';
import type { VercelRequest, VercelResponse } from '@vercel/node';

/**
 * JWT Gateway — verifies a Supabase user access token against the project's
 * JWKS (signature + expiry) and then checks for the 'admin' role claim via
 * app_metadata. Protects all /api/* privileged routes.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const rawHeader = req.headers['authorization'];
  const authorization = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

  if (!authorization || !authorization.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'UNAUTHORIZED: Missing Bearer token.' });
  }

  const origin = `https://${req.headers.host || 'localhost'}`;
  const verified = await verifyAuth(
    new Request(`${origin}/api/auth/verify-jwt`, {
      headers: { authorization },
    }),
    { auth: 'user' }
  );

  if (verified.error || !verified.data?.userClaims) {
    return res.status(401).json({ error: 'UNAUTHORIZED: Invalid or expired token.' });
  }

  const { userClaims } = verified.data;
  const role = (userClaims.appMetadata?.role as string | undefined) ?? 'user';

  if (role !== 'admin') {
    return res.status(403).json({
      error: 'FORBIDDEN: Institutional clearance required.',
      requiredRole: 'admin',
      detectedRole: role,
    });
  }

  // Pass the verified identity downstream via custom headers
  res.setHeader('x-verified-role', role);
  res.setHeader('x-user-id', userClaims.id);


  return res.status(200).json({ authorized: true, role });
}
