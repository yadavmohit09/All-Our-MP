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
  const normalizedReq = requestOrigin.trim().replace(/\/+$/, '');
  if (normalizedReq === allowedPattern) return true;
  if (allowedPattern.includes('*.')) {
    const parts = allowedPattern.split('*.');
    if (parts.length === 2 && parts[0] && parts[1]) {
      const prefix = parts[0];
      const suffix = '.' + parts[1];
      if (normalizedReq.startsWith(prefix) && normalizedReq.endsWith(suffix) && normalizedReq.length > prefix.length + suffix.length) {
        return true;
      }
    }
  }
  return false;
}

function getCorsHeaders(req) {
  const reqOrigin = req && req.headers ? req.headers.origin : '';
  const base = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept-Language, Authorization'
  };
  if (ALLOWED_ORIGINS.includes('*')) {
    base['Access-Control-Allow-Origin'] = '*';
    return base;
  }
  const matched = reqOrigin && ALLOWED_ORIGINS.some((pattern) => isOriginMatch(reqOrigin, pattern));
  if (matched) {
    base['Access-Control-Allow-Origin'] = reqOrigin;
    base.Vary = 'Origin';
  } else if (ALLOWED_ORIGINS.length > 0 && !ALLOWED_ORIGINS[0].includes('*')) {
    base['Access-Control-Allow-Origin'] = ALLOWED_ORIGINS[0];
    base.Vary = 'Origin';
  }
  return base;
}

function sendJson(req, res, statusCode, payload, extraHeaders) {
  res.writeHead(statusCode, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Language': DEFAULT_LANGUAGE
  }, getCorsHeaders(req), extraHeaders || {}));
  res.end(JSON.stringify(payload));
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, getCorsHeaders(req));
    res.end();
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
        res.writeHead(204, getCorsHeaders(req));
        res.end();
        return;
      }
      res.writeHead(404, Object.assign({
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Language': DEFAULT_LANGUAGE
      }, getCorsHeaders(req)));
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, Object.assign({
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Content-Language': DEFAULT_LANGUAGE
    }, getCorsHeaders(req)));
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Apna Madhya Pradesh server (${DEFAULT_LANGUAGE}) running at http://${HOST}:${PORT}`);
});
