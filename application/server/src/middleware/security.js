const { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } = require('../../../shared/constants');
const { forbidden } = require('../utils/httpError');

const ALLOWED_LOCAL_ORIGINS = new Set([
  'http://127.0.0.1:4321',
  'http://localhost:4321',
  'http://127.0.0.1:5173',
  'http://localhost:5173',
]);

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // Restrict CSP to self for the SPA (allow inline styles only if needed by Radix positioning).
  if (!req.path.startsWith('/api/files/')) {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'self';"
    );
  }
  next();
}

function localhostCors(port) {
  const allowed = new Set(ALLOWED_LOCAL_ORIGINS);
  allowed.add(`http://127.0.0.1:${port}`);
  allowed.add(`http://localhost:${port}`);

  return (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      if (!allowed.has(origin)) {
        if (req.path.startsWith('/api/')) {
          return next(forbidden('Cross-origin requests are not allowed.'));
        }
      } else {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        res.setHeader(
          'Access-Control-Allow-Headers',
          `Content-Type, ${CSRF_HEADER_NAME}`
        );
      }
    }
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    return next();
  };
}

function csrfProtection(req, res, next) {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return next();
  }
  if (!req.path.startsWith('/api/')) {
    return next();
  }
  const headerVal = req.headers[CSRF_HEADER_NAME];
  if (headerVal === CSRF_HEADER_VALUE) {
    return next();
  }
  return next(forbidden('Missing required local request verification header.'));
}

module.exports = {
  securityHeaders,
  localhostCors,
  csrfProtection,
};
