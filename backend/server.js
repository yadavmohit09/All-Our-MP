const http = require('http');
const fs = require('fs');
const path = require('path');

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(__dirname, '.env'));
loadEnvFile(path.resolve(__dirname, '..', '.env'));

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
const DEFAULT_LANGUAGE = (process.env.DEFAULT_LANGUAGE || 'en').trim() || 'en';
const CORS_ORIGIN_RAW = (process.env.CORS_ORIGIN || '*').trim() || '*';
const ALLOWED_ORIGINS = CORS_ORIGIN_RAW.split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean);
const FRONTEND_DIR = path.resolve(__dirname, '..', 'frontend');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

function isOriginMatch(requestOrigin, allowedPattern) {
  if (!requestOrigin || !allowedPattern) return false;
  if (allowedPattern === '*') return true;
  let parsedReq;
  try {
    parsedReq = new URL(requestOrigin);
  } catch (e) {
    return false;
  }
  const normalizedReq = parsedReq.origin;
  if (normalizedReq === allowedPattern) return true;
  if (allowedPattern.includes('*.')) {
    const parts = allowedPattern.split('*.');
    if (parts.length === 2 && parts[0] && parts[1]) {
      let patternBase;
      try {
        patternBase = new URL(parts[0] + 'placeholder.' + parts[1]);
      } catch (e) {
        return false;
      }
      const expectedProto = patternBase.protocol;
      const expectedPort = patternBase.port;
      const suffix = '.' + parts[1].replace(/:\d+$/, '');
      if (
        parsedReq.protocol === expectedProto &&
        parsedReq.port === expectedPort &&
        parsedReq.hostname.endsWith(suffix) &&
        parsedReq.hostname.length > suffix.length
      ) {
        return true;
      }
    }
  }
  return false;
}

function getCorsHeaders(req) {
  const reqOrigin = req && req.headers ? req.headers.origin : '';
  const base = {
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept-Language, Authorization'
  };
  if (ALLOWED_ORIGINS.includes('*')) {
    base['Access-Control-Allow-Origin'] = '*';
    return base;
  }
  base.Vary = 'Origin';
  if (reqOrigin && ALLOWED_ORIGINS.some((pattern) => isOriginMatch(reqOrigin, pattern))) {
    base['Access-Control-Allow-Origin'] = reqOrigin;
  }
  return base;
}

function getSecurityHeaders(isHtml) {
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self)'
  };
  if (isHtml) {
    headers['Content-Security-Policy'] = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'self'",
      "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://unpkg.com https://translate.google.com https://translate.googleapis.com https://translate-pa.googleapis.com https://*.gstatic.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com https://translate.googleapis.com https://*.gstatic.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https://*.supabase.co https://api.open-meteo.com https://air-quality-api.open-meteo.com https://places.googleapis.com https://translate.googleapis.com https://*.onrender.com",
      "frame-src 'self' https://maps.google.com https://www.google.com https://translate.google.com"
    ].join('; ');
  }
  return headers;
}

function sendJson(req, res, statusCode, payload, extraHeaders) {
  res.writeHead(statusCode, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Language': DEFAULT_LANGUAGE
  }, getSecurityHeaders(false), getCorsHeaders(req), extraHeaders || {}));
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(JSON.stringify(payload));
}

function hasDotSegment(relPath) {
  return relPath.split(/[\\/]+/).some((seg) => seg.startsWith('.'));
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, Object.assign({}, getSecurityHeaders(false), getCorsHeaders(req)));
    res.end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(req, res, 405, {
      error: 'Method Not Allowed',
      message: 'Only GET, HEAD, and OPTIONS requests are supported.',
      language: DEFAULT_LANGUAGE
    }, { Allow: 'GET, HEAD, OPTIONS' });
    return;
  }

  const rawUrlPath = (req.url || '/').split('?')[0];
  let urlPath;
  try {
    urlPath = decodeURIComponent(rawUrlPath);
  } catch (e) {
    sendJson(req, res, 400, {
      error: 'Bad Request',
      message: 'Malformed URL path.',
      language: DEFAULT_LANGUAGE
    });
    return;
  }

  if (urlPath === '/api/health') {
    sendJson(req, res, 200, {
      status: 'ok',
      service: 'apna-madhya-pradesh-backend',
      defaultLanguage: DEFAULT_LANGUAGE,
      supabaseConfigured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY),
      corsConfigured: ALLOWED_ORIGINS.length > 0,
      frontendDir: 'frontend',
      timestamp: new Date().toISOString()
    }, { 'Cache-Control': 'no-store' });
    return;
  }

  if (urlPath === '/api/config') {
    sendJson(req, res, 200, {
      defaultLanguage: DEFAULT_LANGUAGE,
      supabaseUrl: (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, ''),
      publishableKey: (process.env.SUPABASE_PUBLISHABLE_KEY || '').trim(),
      hasPublishableKey: Boolean(process.env.SUPABASE_PUBLISHABLE_KEY)
    }, { 'Cache-Control': 'no-store' });
    return;
  }

  if (urlPath === '/api/guide-summary') {
    sendJson(req, res, 200, {
      state: 'Madhya Pradesh',
      capital: 'Bhopal',
      areaSqKm: 308252,
      population2011Census: 72626809,
      population2025EstimateAudit: 88600000,
      districtCount: 55,
      divisionCount: 10,
      verifiedStateStats: {
        schools2025_26: 119694,
        governmentSchools2024_25: 92250,
        higherEducationInstitutions2021_22: 3220,
        medicalColleges2024_25: { total: 31, government: 18, private: 13 },
        medicalColleges2026_27: { total: 34, government: 20, private: 14, excludesInstitutesOfNationalImportance: true },
        publicHealthFacilities2024_25: { total: 12259, districtHospitals: 52, civilHospitals: 161, chcs: 348, phcs: 1442, subHealthCentres: 10256 }
      },
      lastUpdated: '10 December 2026',
      defaultLanguage: DEFAULT_LANGUAGE,
      primarySources: {
        cagStateProfile: 'https://www.digitalreports.cag.gov.in/sfar/madhyapradesh/chapter/1',
        districtsPortal: 'https://mpdistricts.nic.in/',
        schools: 'https://udiseplus.gov.in/',
        higherEducation: 'https://aishe.gov.in/',
        technicalEducation: 'https://www.aicte-india.org/',
        medicalEducation: 'https://www.nmc.org.in/',
        tourismDestinations: 'https://www.mptourism.co/destinations/'
      }
    }, { 'Cache-Control': 'no-store' });
    return;
  }

  const relativePath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  if (hasDotSegment(relativePath)) {
    sendJson(req, res, 403, {
      error: 'Forbidden',
      message: 'Access to hidden files is not permitted.',
      language: DEFAULT_LANGUAGE
    });
    return;
  }

  const filePath = path.resolve(FRONTEND_DIR, relativePath);
  if (filePath !== FRONTEND_DIR && !filePath.startsWith(FRONTEND_DIR + path.sep)) {
    sendJson(req, res, 403, {
      error: 'Forbidden',
      message: 'Access outside the frontend directory is not permitted.',
      language: DEFAULT_LANGUAGE
    });
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      if (urlPath === '/favicon.ico') {
        res.writeHead(204, Object.assign({}, getSecurityHeaders(false), getCorsHeaders(req)));
        res.end();
        return;
      }
      res.writeHead(404, Object.assign({
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Language': DEFAULT_LANGUAGE
      }, getSecurityHeaders(false), getCorsHeaders(req)));
      res.end(req.method === 'HEAD' ? '' : 'Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const isHtml = ext === '.html';
    res.writeHead(200, Object.assign({
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Content-Language': DEFAULT_LANGUAGE
    }, getSecurityHeaders(isHtml), getCorsHeaders(req)));
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        sendJson(req, res, 500, { error: 'Internal Server Error', message: 'Unable to read requested file.', language: DEFAULT_LANGUAGE });
      } else {
        res.destroy();
      }
    });
    stream.pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Apna Madhya Pradesh server (${DEFAULT_LANGUAGE}) running at http://${HOST}:${PORT}`);
});
