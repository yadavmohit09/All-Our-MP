const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

function loadDataFiles() {
  const context = { window: {} };
  vm.createContext(context);
  [
    'languages.js',
    'districts.js',
    'mp-map-geometry.js',
    'cities.js',
    'indore.js',
    'places.js',
    'hospitals.js',
    'education.js',
    'stays-dining.js',
    'state-guide.js',
    'runtime-env.js',
    'supabase-config.js'
  ].forEach((file) => {
    const code = fs.readFileSync(path.join(ROOT, 'frontend', 'data', file), 'utf8');
    vm.runInContext(code, context, { filename: file });
  });
  return {
    D: context.window.MP_DATA,
    cfg: context.window.MP_SUPABASE_CONFIG
  };
}

function checkNoDevanagariInUiFiles() {
  const devanagariRegex = /[\u0900-\u097F]/;
  const files = [
    'backend/server.js',
    'frontend/index.html',
    'frontend/app.js',
    'frontend/data/cities.js',
    'frontend/data/indore.js',
    'frontend/data/places.js',
    'frontend/data/hospitals.js',
    'frontend/data/education.js',
    'frontend/data/stays-dining.js',
    'frontend/data/state-guide.js',
    'frontend/data/supabase-config.js'
  ];
  files.forEach((rel) => {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert(!devanagariRegex.test(content), `Expected pure English default without Devanagari characters in ${rel}`);
  });
}

function checkDatasets(D, cfg) {
  assert(D, 'MP_DATA must exist');
  assert(cfg, 'MP_SUPABASE_CONFIG must exist');
  assert.strictEqual(cfg.defaultLanguage, 'en', 'Supabase config defaultLanguage must be en');

  // Map geometry
  assert(D.mapGeometry && D.mapGeometry.outlinePath && D.mapGeometry.cells.length === 55, 'Map geometry must contain 55 district cells');
  D.mapGeometry.cells.forEach((cell) => {
    assert(typeof cell.labelDx === 'number' && typeof cell.labelDy === 'number' && cell.labelAnchor, `Missing label offsets on cell: ${cell.slug}`);
  });

  // Languages (23 Indian + 8 MP regional + 113 World = 144 unique)
  assert(D.languages.length >= 140, `Expected >= 140 languages, got ${D.languages.length}`);
  const defaultLang = D.languages.find((l) => l.isDefault);
  assert(defaultLang && defaultLang.code === 'en', 'Default language in MP_DATA.languages must be English (en)');
  assert(D.uiTranslations && D.uiTranslations.en && D.uiTranslations.en.heroTitle === 'Apna Madhya Pradesh', 'English UI translation defaults must exist');

  const langCodes = new Set();
  D.languages.forEach((l) => {
    assert(l.code && l.nativeName && l.nameEn && l.nameHi && l.region, `Incomplete language entry: ${JSON.stringify(l)}`);
    assert(!langCodes.has(l.code), `Duplicate language code: ${l.code}`);
    langCodes.add(l.code);
  });
  ['en', 'hi', 'as', 'bn', 'brx', 'doi', 'gu', 'kn', 'ks', 'kok', 'mai', 'ml', 'mni', 'mr', 'ne', 'or', 'pa', 'sa', 'sat', 'sd', 'ta', 'te', 'ur', 'malvi', 'bundeli', 'bagheli', 'nimadi', 'braj', 'bhili', 'gondi', 'korku', 'es', 'fr', 'de', 'ar', 'ja', 'zh-CN', 'ru', 'pt', 'ko'].forEach((code) => {
    assert(langCodes.has(code), `Missing expected language: ${code}`);
  });
  assert(Array.isArray(D.mpRegionalLanguages) && D.mpRegionalLanguages.length === 8, 'Expected 8 MP regional language guide entries');

  // Education
  assert(Array.isArray(D.educationCategories) && D.educationCategories.length === 5, 'Expected 5 education categories');
  assert(Array.isArray(D.educationInstitutions) && D.educationInstitutions.length >= 20, 'Expected >= 20 education institutions');
  assert(Array.isArray(D.educationPortals) && D.educationPortals.length >= 4, 'Expected >= 4 education portals');
  D.educationInstitutions.forEach((inst) => {
    assert(inst.nameHi && inst.officialUrl && inst.mapUrl && Array.isArray(inst.streams) && inst.streams.length >= 1, `Education institution missing fields: ${inst.id}`);
    if (typeof inst.rating === 'number') {
      assert(inst.rating > 0 && inst.rating <= 5 && inst.ratingSource, `Invalid rating on education: ${inst.id}`);
    }
  });

  // Hotels, Restaurants, Hospitals
  assert(Array.isArray(D.hotels) && D.hotels.length >= 20, 'Expected >= 20 hotels');
  assert(Array.isArray(D.restaurants) && D.restaurants.length >= 14, 'Expected >= 14 restaurants');
  assert(Array.isArray(D.hospitals) && D.hospitals.length >= 10, 'Expected >= 10 hospitals');
  [...D.hotels, ...D.restaurants, ...D.hospitals].forEach((item) => {
    assert(item.nameHi && item.districtSlug && item.mapUrl, `Directory item missing fields: ${item.id}`);
    if (typeof item.rating === 'number') {
      assert(item.rating > 0 && item.rating <= 5 && item.ratingSource, `Invalid rating/source on ${item.id}`);
    }
  });
  const indoreHotelsAll = D.hotels.filter((h) => h.districtSlug === 'indore');
  assert(indoreHotelsAll.length >= 5, 'Expected >= 5 curated Indore hotels');
  const indoreHospAll = D.hospitals.filter((h) => h.districtSlug === 'indore');
  assert(indoreHospAll.length >= 5, 'Expected >= 5 curated Indore hospitals');

  // Divisions & Districts
  assert.strictEqual(D.divisions.length, 10, 'Should have 10 divisions');
  const slugs = new Set();
  let totalDistricts = 0;
  D.divisions.forEach((div) => {
    assert(div.color, `Division ${div.id} must have a color`);
    div.districts.forEach((dist) => {
      totalDistricts += 1;
      assert(
        dist.slug &&
          dist.en &&
          dist.highlights &&
          dist.nicUrl &&
          dist.mapCoords &&
          typeof dist.mapCoords.x === 'number' &&
          typeof dist.mapCoords.y === 'number' &&
          typeof dist.mapCoords.lat === 'number' &&
          typeof dist.mapCoords.lng === 'number' &&
          Array.isArray(dist.famousPlaces) &&
          dist.famousPlaces.length >= 2 &&
          dist.train &&
          dist.road &&
          dist.airport &&
          dist.foodAndCulture &&
          dist.bestTime,
        `Incomplete district: ${dist.en || dist.slug}`
      );
      assert(!slugs.has(dist.slug), `Duplicate district slug: ${dist.slug}`);
      slugs.add(dist.slug);
    });
  });
  assert.strictEqual(totalDistricts, 55, `Expected 55 districts, got ${totalDistricts}`);

  // Major cities
  ['indore', 'bhopal', 'gwalior', 'jabalpur', 'ujjain', 'sagar', 'rewa'].forEach((id) => {
    const city = D.cities.find((c) => c.id === id);
    assert(city, `Missing city: ${id}`);
    assert(city.locationInMp && city.howToReach.train && city.howToReach.busRoad && city.howToReach.airport, `Missing city location/transport: ${id}`);
    assert(city.famousPlaces.length >= 4 && city.famousFood.length >= 3, `Insufficient places/foods for ${id}`);
  });

  // Indore details
  const ind = D.indoreSpecial;
  assert(ind && ind.distances.length >= 8 && ind.famousDishes.length >= 4, 'Incomplete Indore details');
  ['rajwada', 'lalbagh', 'sarafa', 'chappan'].forEach((slug) => {
    assert(ind.popularPlaces.some((p) => p.id.includes(slug)), `Missing Indore place: ${slug}`);
  });

  // Places & Hospitals details
  ['national_parks', 'heritage', 'temples', 'museums', 'waterfalls', 'nature', 'hidden_gems'].forEach((cat) => {
    assert(D.places.filter((p) => p.category === cat).length >= 3, `Category ${cat} should have at least 3 places`);
  });
  D.places.forEach((p) => {
    assert(p.locationHi && p.bestTime && p.travelDetails && p.officialUrl && p.mapUrl, `Incomplete place: ${p.id}`);
  });
  D.hospitals.forEach((h) => {
    assert(h.nameHi && h.address && h.phone && h.specialties.length >= 3 && h.mapUrl, `Incomplete hospital: ${h.id}`);
    assert(!/best|#1/i.test(h.nameHi), `Hospital ${h.id} must not claim #1/best`);
  });
  assert(D.essentialServices.some((s) => s.number === '108') && D.essentialServices.some((s) => s.number === '112'), 'Missing emergency numbers 108/112');

  // State Guide & verified ratings checks
  assert(D.stateGuide && D.stateGuide.overview, 'MP_DATA.stateGuide.overview must exist');
  assert.strictEqual(D.stateGuide.overview.districtCount, totalDistricts, 'State overview districtCount must match actual listed districts (55)');
  assert(D.stateGuide.systemsSummary && Array.isArray(D.stateGuide.systemsSummary.rows) && D.stateGuide.systemsSummary.rows.length === 6, 'systemsSummary must document Schools, Govt Schools, HEIs, Medical, Public Health & District Transparency');
  assert(D.stateGuide.systemsSummary.notAvailableNote && Array.isArray(D.stateGuide.systemsSummary.primaryRegisters) && D.stateGuide.systemsSummary.primaryRegisters.length >= 4, 'systemsSummary must include non-availability note and primary live register links');
  assert(Object.keys(D.stateGuide.districtBriefHighlights || {}).length === 55, 'districtBriefHighlights must cover all 55 districts');
  assert(D.stateGuide.travelGuide && Array.isArray(D.stateGuide.travelGuide.itineraries) && D.stateGuide.travelGuide.itineraries.length >= 4, 'travelGuide must include >= 4 itineraries');

  // Check static district folders (55 districts, 119,349 schools, 34 NMC 2026-27 MBBS colleges)
  const districtsDir = path.join(ROOT, 'frontend', 'data', 'districts');
  assert(fs.existsSync(path.join(districtsDir, 'README.md')), 'frontend/data/districts/README.md must exist');
  const categories = ['schools', 'colleges', 'medicalColleges', 'hospitals', 'hotels', 'restaurants', 'attractions'];
  let indexedSchoolsTotal = 0;
  let indexedMedicalTotal = 0;
  let indexedMedicalGovt = 0;
  let indexedMedicalPrivate = 0;
  slugs.forEach((slug) => {
    const distSummaryPath = path.join(districtsDir, slug, 'index.json');
    assert(fs.existsSync(distSummaryPath), `Missing district summary index.json for ${slug}`);
    categories.forEach((cat) => {
      const catPath = path.join(districtsDir, slug, cat, 'index.json');
      assert(fs.existsSync(catPath), `Missing ${cat}/index.json for ${slug}`);
      const payload = JSON.parse(fs.readFileSync(catPath, 'utf8'));
      assert(Array.isArray(payload.records), `Invalid records array in ${slug}/${cat}/index.json`);
      if (cat === 'schools') indexedSchoolsTotal += payload.records.length;
      if (cat === 'medicalColleges') {
        indexedMedicalTotal += payload.records.length;
        payload.records.forEach((r) => {
          if (r.ownership === 'Government') indexedMedicalGovt += 1;
          else indexedMedicalPrivate += 1;
        });
      }
    });
  });
  assert.strictEqual(indexedSchoolsTotal, 119349, `Expected 119349 indexed schools across 55 district folders, found ${indexedSchoolsTotal}`);
  assert.strictEqual(indexedMedicalTotal, 34, `Expected 34 indexed NMC 2026-27 MBBS colleges, found ${indexedMedicalTotal}`);
  assert.strictEqual(indexedMedicalGovt, 20, `Expected 20 Government MBBS colleges, found ${indexedMedicalGovt}`);
  assert.strictEqual(indexedMedicalPrivate, 14, `Expected 14 Private MBBS colleges, found ${indexedMedicalPrivate}`);
  D.hotels.forEach((h) => {
    assert(h.officialClassification && h.ratingType === 'guest_review', `Hotel ${h.id} must distinguish guest review vs official classification`);
    if (typeof h.rating === 'number') {
      assert(h.ratingUrl && h.ratingCheckedDate, `Rated hotel ${h.id} must include ratingUrl and ratingCheckedDate`);
    }
  });
  D.restaurants.forEach((r) => {
    assert(r.cuisine && r.officialClassification && r.ratingType === 'guest_review', `Restaurant ${r.id} must declare cuisine and ratingType`);
    if (typeof r.rating === 'number') {
      assert(r.ratingUrl && r.ratingCheckedDate, `Rated restaurant ${r.id} must include ratingUrl and ratingCheckedDate`);
    }
  });
  return { totalDistricts };
}

function checkDeploymentAndSchemaFiles() {
  const requiredFiles = [
    '.gitignore',
    '.env.example',
    'backend/.env.example',
    'frontend/.env.example',
    'render.yaml',
    'vercel.json',
    'package.json',
    '.github/workflows/ci.yml',
    '.github/PULL_REQUEST_TEMPLATE.md',
    'backend/supabase/schema.sql',
    'scripts/build-vercel-config.js',
    'scripts/build-district-directories.js',
    'frontend/data/runtime-env.js',
    'index.html'
  ];
  requiredFiles.forEach((rel) => {
    assert(fs.existsSync(path.join(ROOT, rel)), `Missing required deployment/config file: ${rel}`);
  });

  const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  assert(gitignore.includes('backend/.env') && gitignore.includes('!backend/.env.example') && gitignore.includes('!frontend/.env.example'), '.gitignore must exclude secrets and keep .env.example templates');

  const vercelJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  assert.strictEqual(vercelJson.outputDirectory, 'frontend', 'vercel.json outputDirectory should be frontend');
  assert.strictEqual(vercelJson.buildCommand, 'node scripts/build-vercel-config.js', 'vercel.json buildCommand should generate runtime-env.js');

  const { buildRuntimeConfig } = require(path.join(ROOT, 'scripts', 'build-vercel-config.js'));
  const sampleRuntime = buildRuntimeConfig({
    DEFAULT_LANGUAGE: 'en',
    SUPABASE_URL: 'https://demo.supabase.co/',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo',
    BACKEND_API_URL: 'https://api.example.com/'
  });
  assert.strictEqual(sampleRuntime.url, 'https://demo.supabase.co', 'buildRuntimeConfig must trim trailing slash on SUPABASE_URL');
  assert.strictEqual(sampleRuntime.backendApiUrl, 'https://api.example.com', 'buildRuntimeConfig must trim trailing slash on BACKEND_API_URL');
  assert.throws(() => buildRuntimeConfig({ SUPABASE_PUBLISHABLE_KEY: 'sb_secret_forbidden' }), /Refusing to embed a secret/, 'buildRuntimeConfig must reject secret keys');

  const renderYaml = fs.readFileSync(path.join(ROOT, 'render.yaml'), 'utf8');
  assert(renderYaml.includes('healthCheckPath: /api/health') && renderYaml.includes('DEFAULT_LANGUAGE') && renderYaml.includes('node --check backend/server.js'), 'render.yaml must define buildCommand, healthCheckPath, and DEFAULT_LANGUAGE');

  const schemaSql = fs.readFileSync(path.join(ROOT, 'backend', 'supabase', 'schema.sql'), 'utf8');
  assert(schemaSql.includes('public.road_reports'), 'schema.sql must define public.road_reports');
  assert(schemaSql.includes('public.feedback_entries'), 'schema.sql must define public.feedback_entries');
  assert(schemaSql.includes('public.user_favorites'), 'schema.sql must define public.user_favorites');
  assert(schemaSql.includes('auth.users(id)') && schemaSql.includes('auth.uid() = user_id'), 'schema.sql must enforce Supabase Auth user_id RLS');
  assert(schemaSql.includes('enable row level security'), 'schema.sql must enable RLS');
}

function checkFrontendRoutesInSimulatedDom() {
  function makeEl(id) {
    const elListeners = {};
    return {
      id: id || '',
      innerHTML: '',
      textContent: '',
      value: '',
      hidden: false,
      disabled: false,
      className: '',
      style: {},
      classList: {
        _set: new Set(),
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); },
        toggle(c, f) {
          if (f === undefined) {
            if (this._set.has(c)) this._set.delete(c);
            else this._set.add(c);
          } else if (f) this._set.add(c);
          else this._set.delete(c);
        },
        contains(c) { return this._set.has(c); }
      },
      setAttribute() {},
      getAttribute() { return ''; },
      addEventListener(ev, fn) {
        elListeners[ev] = elListeners[ev] || [];
        elListeners[ev].push(fn);
      },
      trigger(ev) {
        (elListeners[ev] || []).forEach((fn) => fn({ target: this }));
      },
      removeEventListener() {},
      querySelectorAll() { return []; },
      querySelector() { return null; },
      focus() {},
      scrollIntoView() {}
    };
  }

  const byId = new Map();
  const getEl = (id) => {
    if (!byId.has(id)) byId.set(id, makeEl(id));
    return byId.get(id);
  };

  const listeners = {};
  const store = {
    apna_mp_road_reports_v1: JSON.stringify([
      {
        id: 'road-poisoned-test',
        photoDataUrl: 'https://tracker.invalid/px.png',
        districtSlug: 'indore',
        districtName: 'Indore District',
        manualAddress: 'Test Street',
        pinLat: 'bad-lat',
        pinLng: 999,
        pinPlaced: true,
        issueType: 'Deep Potholes',
        description: 'Sanitization check entry',
        date: '10 Dec 2026'
      }
    ]),
    apna_mp_favorites_v1: JSON.stringify([
      {
        id: 'fav-poisoned-test',
        type: 'place',
        title: 'Sanitized Favorite',
        subtitle: 'Indore',
        route: 'javascript:alert(1)'
      }
    ])
  };
  const context = {
    console,
    setTimeout: () => 0,
    clearTimeout: () => {},
    encodeURIComponent,
    decodeURIComponent,
    URL,
    URLSearchParams,
    Number,
    String,
    Array,
    Object,
    Math,
    Date,
    Promise,
    Error,
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }),
    localStorage: {
      getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem(k, v) { store[k] = String(v); },
      removeItem(k) { delete store[k]; }
    },
    sessionStorage: {
      getItem() { return null; },
      setItem() {}
    },
    document: {
      documentElement: makeEl('html'),
      body: makeEl('body'),
      title: '',
      createElement(tag) { return makeEl(tag); },
      getElementById: getEl,
      querySelectorAll() { return []; },
      querySelector() { return null; },
      addEventListener(ev, fn) {
        listeners[ev] = listeners[ev] || [];
        listeners[ev].push(fn);
      },
      removeEventListener() {}
    },
    window: {
      location: { hash: '#home', href: 'http://127.0.0.1:3000/#home' },
      scrollY: 0,
      scrollTo() {},
      supabase: {
        createClient() {
          return {
            auth: {
              getSession: () => Promise.resolve({ data: { session: null } }),
              onAuthStateChange: () => {},
              signInWithPassword: () => Promise.resolve({ data: {}, error: null }),
              signUp: () => Promise.resolve({ data: {}, error: null }),
              signOut: () => Promise.resolve({ error: null })
            },
            from: () => ({
              select: () => ({
                order: () => ({
                  limit: () => Promise.resolve({ data: [], error: null }),
                  then: (resFn, rejFn) => Promise.resolve({ data: [], error: null }).then(resFn, rejFn)
                })
              }),
              insert: () => Promise.resolve({ error: null }),
              upsert: () => Promise.resolve({ error: null }),
              delete: () => ({ eq: () => Promise.resolve({ error: null }) })
            })
          };
        }
      },
      addEventListener(ev, fn) {
        listeners['win_' + ev] = listeners['win_' + ev] || [];
        listeners['win_' + ev].push(fn);
      }
    },
    navigator: {}
  };
  context.window.window = context.window;
  context.window.document = context.document;
  context.window.localStorage = context.localStorage;
  context.window.sessionStorage = context.sessionStorage;

  vm.createContext(context);

  [
    'languages.js',
    'districts.js',
    'mp-map-geometry.js',
    'cities.js',
    'indore.js',
    'places.js',
    'hospitals.js',
    'education.js',
    'stays-dining.js',
    'state-guide.js',
    'runtime-env.js',
    'supabase-config.js'
  ].forEach((f) => {
    const code = fs.readFileSync(path.join(ROOT, 'frontend', 'data', f), 'utf8');
    vm.runInContext(code, context, { filename: f });
  });

  context.MP_DATA = context.window.MP_DATA;
  context.MP_SUPABASE_CONFIG = context.window.MP_SUPABASE_CONFIG;

  const appCode = fs.readFileSync(path.join(ROOT, 'frontend', 'app.js'), 'utf8');
  vm.runInContext(appCode, context, { filename: 'app.js' });

  assert(Array.isArray(listeners.DOMContentLoaded) && listeners.DOMContentLoaded.length > 0, 'DOMContentLoaded listener must be registered');
  listeners.DOMContentLoaded.forEach((fn) => fn());

  assert.strictEqual(getEl('current-lang-label').textContent, 'English', 'Default header language label must be English');
  assert.strictEqual(getEl('auth-btn-label').textContent, 'Sign In', 'Default header auth label must be Sign In');

  const routes = [
    '#home',
    '#indore',
    '#places',
    '#hospitals',
    '#education',
    '#districts',
    '#district/indore',
    '#district/bhopal',
    '#district/sheopur',
    '#district/singrauli',
    '#district/agar-malwa',
    '#city/indore',
    '#city/bhopal',
    '#city/gwalior',
    '#city/jabalpur',
    '#city/ujjain',
    '#city/sagar',
    '#city/rewa',
    '#road-report',
    '#feedback',
    '#favorites'
  ];

  routes.forEach((r) => {
    context.window.location.hash = r;
    listeners.win_hashchange.forEach((fn) => fn());
    const mainHtml = getEl('main-content').innerHTML;
    assert(mainHtml && mainHtml.length > 200, `Route ${r} rendered empty or short content (${mainHtml ? mainHtml.length : 0})`);
    assert(!mainHtml.includes('src="undefined"'), `Route ${r} rendered undefined image src`);
    assert(!mainHtml.includes('>undefined<'), `Route ${r} rendered literal undefined`);
    assert(!/[\u0900-\u097F]/.test(mainHtml), `Route ${r} leaked Devanagari text in default English view`);
  });

  // Verify clicking #auth-open-btn renders English Supabase Auth form cleanly
  getEl('auth-open-btn').trigger('click');
  const authHtml = getEl('auth-modal-body').innerHTML;
  assert(authHtml.includes('Sign In') && authHtml.includes('Create Account'), 'Auth modal should render Sign In and Create Account forms');

  // Verify Home remains clean without State Overview, while Districts shows Weather/AQI/Humidity, State Overview & CSV/JSON downloads
  context.window.location.hash = '#home';
  listeners.win_hashchange.forEach((fn) => fn());
  const homeHtml = getEl('main-content').innerHTML;
  assert(!homeHtml.includes('id="state-overview"'), 'Home page should NOT display the full State Overview / alphabetical 55-district card');

  context.window.location.hash = '#districts';
  listeners.win_hashchange.forEach((fn) => fn());
  const distPageHtml = getEl('main-content').innerHTML;
  assert(distPageHtml.includes('id="district-daily-env-card"'), 'Districts page must display live Weather, Humidity & AQI card');
  assert(distPageHtml.includes('Commonly spoken languages in Indore'), 'Districts preview must display Commonly spoken languages in [District]');
  assert(distPageHtml.includes('id="district-compare-box"') && distPageHtml.includes('compare-dist-a') && distPageHtml.includes('compare-dist-b'), 'Districts page must include side-by-side district comparison widget');
  assert(distPageHtml.includes('id="state-overview"') && distPageHtml.includes('55 Stated = 55 Listed Districts'), 'Districts page must render State Overview and verify 55 = 55 district count');
  assert(distPageHtml.includes('id="district-institutional-table"') && distPageHtml.includes('download-dir-csv') && distPageHtml.includes('download-dir-json'), 'Districts page must include searchable table and CSV/JSON downloads');
  assert(distPageHtml.includes('Waidhan') && distPageHtml.includes('Agar'), 'District table must display exact HQs (Singrauli->Waidhan, Agar Malwa->Agar)');

  context.window.location.hash = '#city/bhopal';
  listeners.win_hashchange.forEach((fn) => fn());
  const bhopalHtml = getEl('main-content').innerHTML;
  assert(bhopalHtml.includes('id="district-daily-env-card"') && bhopalHtml.includes('id="district-inst-summary"'), 'Major city page must also display Weather/AQI and District Institutional Profile');
  assert(bhopalHtml.includes('What are you looking for in Bhopal?') && bhopalHtml.includes('Commonly spoken languages in Bhopal'), 'City page must show search prompt and spoken languages label');

  context.window.location.hash = '#district/singrauli';
  listeners.win_hashchange.forEach((fn) => fn());
  const singrauliHtml = getEl('main-content').innerHTML;
  assert(singrauliHtml.includes('District Headquarters: Waidhan'), 'Singrauli detail page must display HQ Waidhan');
  assert(singrauliHtml.includes('id="district-folder-directory"'), 'District detail page must render district folder directory');
  assert(singrauliHtml.includes('What are you looking for in Singrauli?'), 'District page must include What are you looking for in [District]? prompt');
  assert(singrauliHtml.includes('Commonly spoken languages in Singrauli') && singrauliHtml.includes('not a current district census ranking') && singrauliHtml.includes('censusindia.mha.gov.in/nada/index.php/catalog/10211') && singrauliHtml.includes('Unity_cultural.pdf'), 'District page must include language disclaimer and Census/NCERT citations');

  context.window.location.hash = '#places';
  listeners.win_hashchange.forEach((fn) => fn());
  const placesHtml = getEl('main-content').innerHTML;
  assert(placesHtml.includes('id="travel-culture-guide"') && placesHtml.includes('id="trip-planner-box"'), 'Places page must include Travel Guide and Smart Trip Planner');

  context.window.location.hash = '#hospitals';
  listeners.win_hashchange.forEach((fn) => fn());
  assert(getEl('main-content').innerHTML.includes('id="copy-sos-btn"'), 'Hospitals page must include Copy Emergency Card button');

  context.window.location.hash = '#education';
  listeners.win_hashchange.forEach((fn) => fn());
  assert(getEl('main-content').innerHTML.includes('id="education-health-systems"'), 'Education page must include Education & Healthcare Systems summary');

  context.window.location.hash = '#road-report';
  listeners.win_hashchange.forEach((fn) => fn());
  const roadHtml = getEl('main-content').innerHTML;
  assert(!roadHtml.includes('tracker.invalid/px.png'), 'Road report renderer must strip non-data:image URLs from photoDataUrl');
  assert(roadHtml.includes('22.71960,75.85770'), 'Road report renderer must sanitize invalid/out-of-range coordinates safely');

  context.window.location.hash = '#favorites';
  listeners.win_hashchange.forEach((fn) => fn());
  const favHtml = getEl('main-content').innerHTML;
  assert(!favHtml.includes('javascript:alert(1)'), 'Favorites page must reject javascript: routes');
  assert(favHtml.includes('href="#home"'), 'Invalid favorite routes must fall back cleanly to #home');

  const cssCode = fs.readFileSync(path.join(ROOT, 'frontend', 'styles.css'), 'utf8');
  assert(cssCode.includes('[data-theme="vindhya"]') && cssCode.includes('[data-theme="midnight"]') && cssCode.includes('.scroll-progress-fill'), 'styles.css must define Vindhya Peacock, Midnight dark mode, and scroll progress styles');

  return routes.length;
}

function fetchUrl(url, method = 'GET', customHeaders) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method, headers: customHeaders || {} }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function runHttpChecks(D) {
  const serverPath = path.join(ROOT, 'backend', 'server.js');
  const srv = spawn(process.execPath, [serverPath], {
    env: Object.assign({}, process.env, {
      PORT: '3456',
      HOST: '127.0.0.1',
      DEFAULT_LANGUAGE: 'en',
      CORS_ORIGIN: 'https://apna-mp.vercel.app,https://*.vercel.app,http://localhost:3000',
      SUPABASE_URL: 'https://owvjicncfbquxwodyrcy.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_KvKAsxdp_59p0sA05TrYOA_aDI4_pPf'
    })
  });

  await new Promise((resolve) => {
    let resolved = false;
    srv.stdout.on('data', (chunk) => {
      if (!resolved && String(chunk).includes('running at')) {
        resolved = true;
        resolve();
      }
    });
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve();
      }
    }, 2000);
  });

  try {
    const r1 = await fetchUrl('http://127.0.0.1:3456/');
    assert.strictEqual(r1.status, 200, 'index.html should return 200');
    assert.strictEqual(r1.headers['content-language'], 'en', 'Root document should serve Content-Language: en');
    assert.strictEqual(r1.headers['x-content-type-options'], 'nosniff', 'Root document must send X-Content-Type-Options: nosniff');
    assert.strictEqual(r1.headers['x-frame-options'], 'SAMEORIGIN', 'Root document must send X-Frame-Options: SAMEORIGIN');
    assert.strictEqual(r1.headers['referrer-policy'], 'strict-origin-when-cross-origin', 'Root document must send Referrer-Policy');
    assert(r1.headers['content-security-policy'] && r1.headers['content-security-policy'].includes("default-src 'self'"), 'Root document must send Content-Security-Policy');
    assert(r1.body.includes('<html lang="en">'), 'index.html should declare lang="en"');
    assert(r1.body.includes('integrity="sha384-'), 'External CDN assets in index.html must include SRI hashes');
    assert(r1.body.includes('@supabase/supabase-js@2.49.4/dist/umd/supabase.js'), 'Supabase CDN script must be version-pinned');
    assert(r1.body.includes('Apna Madhya Pradesh'), 'index.html should contain English title');
    assert(r1.body.includes('lang-picker-btn') && r1.body.includes('auth-open-btn') && r1.body.includes('auth-modal-backdrop'), 'index.html should contain language picker and auth modal');
    assert(!r1.body.includes('Indore Special'), 'index.html should use Indore instead of Indore Special');

    const headRoot = await fetchUrl('http://127.0.0.1:3456/', 'HEAD');
    assert.strictEqual(headRoot.status, 200, 'HEAD / should return 200');
    assert.strictEqual(headRoot.body, '', 'HEAD / must not send a response body');

    const r2 = await fetchUrl('http://127.0.0.1:3456/styles.css');
    assert.strictEqual(r2.status, 200, 'styles.css should return 200');

    const r3 = await fetchUrl('http://127.0.0.1:3456/app.js');
    assert.strictEqual(r3.status, 200, 'app.js should return 200');
    assert(r3.body.includes('bootstrapBackendConfig') && r3.body.includes('initSupabaseAuth'), 'app.js should include backend config bootstrap and Supabase Auth');

    const health = await fetchUrl('http://127.0.0.1:3456/api/health', 'GET', { Origin: 'https://preview-branch.vercel.app' });
    assert.strictEqual(health.status, 200, '/api/health should return 200');
    assert.strictEqual(health.headers['access-control-allow-origin'], 'https://preview-branch.vercel.app', '/api/health should match wildcard Vercel preview CORS origin');

    const badOriginHealth = await fetchUrl('http://127.0.0.1:3456/api/health', 'GET', { Origin: 'https://evil.example' });
    assert.strictEqual(badOriginHealth.status, 200, '/api/health still answers GET');
    assert.strictEqual(badOriginHealth.headers['access-control-allow-origin'], undefined, 'Disallowed CORS origin must NOT receive Access-Control-Allow-Origin');

    const badMethod = await fetchUrl('http://127.0.0.1:3456/api/health', 'POST');
    assert.strictEqual(badMethod.status, 405, 'Unsupported HTTP methods must return 405');

    const dotfileProbe = await fetchUrl('http://127.0.0.1:3456/.env.example');
    assert.strictEqual(dotfileProbe.status, 403, 'Dotfile paths must return 403 Forbidden');
    const healthJson = JSON.parse(health.body);
    assert.strictEqual(healthJson.status, 'ok', '/api/health should return status ok');
    assert.strictEqual(healthJson.defaultLanguage, 'en', '/api/health should confirm defaultLanguage: en');
    assert.strictEqual(healthJson.supabaseConfigured, true, '/api/health should confirm supabaseConfigured: true');

    const apiCfg = await fetchUrl('http://127.0.0.1:3456/api/config');
    assert.strictEqual(apiCfg.status, 200, '/api/config should return 200');
    const cfgJson = JSON.parse(apiCfg.body);
    assert.strictEqual(cfgJson.defaultLanguage, 'en', '/api/config should expose defaultLanguage: en');
    assert.strictEqual(cfgJson.hasPublishableKey, true, '/api/config should report hasPublishableKey: true');

    const opt = await fetchUrl('http://127.0.0.1:3456/api/config', 'OPTIONS');
    assert.strictEqual(opt.status, 204, 'OPTIONS preflight should return 204');

    const guideSummary = await fetchUrl('http://127.0.0.1:3456/api/guide-summary');
    assert.strictEqual(guideSummary.status, 200, '/api/guide-summary should return 200');
    const summaryJson = JSON.parse(guideSummary.body);
    assert.strictEqual(summaryJson.districtCount, 55, '/api/guide-summary should report 55 districts');
    assert(summaryJson.verifiedStateStats && summaryJson.verifiedStateStats.schools2025_26 === 119694 && summaryJson.verifiedStateStats.publicHealthFacilities2024_25.total === 12259, '/api/guide-summary must include verified state totals');
    assert(summaryJson.verifiedStateStats.medicalColleges2026_27 && summaryJson.verifiedStateStats.medicalColleges2026_27.total === 34 && summaryJson.verifiedStateStats.medicalColleges2026_27.government === 20 && summaryJson.verifiedStateStats.medicalColleges2026_27.private === 14, '/api/guide-summary must include NMC 2026-27 medical colleges breakdown');

    const distSchools = await fetchUrl('http://127.0.0.1:3456/data/districts/indore/schools/index.json');
    assert.strictEqual(distSchools.status, 200, 'District folder schools index.json should return 200');
    const distMed = await fetchUrl('http://127.0.0.1:3456/data/districts/bhopal/medicalColleges/index.json');
    assert.strictEqual(distMed.status, 200, 'District folder medicalColleges index.json should return 200');

    const notFound = await fetchUrl('http://127.0.0.1:3456/api/unknown-endpoint');
    assert.strictEqual(notFound.status, 404, 'Unknown route should return 404');

    const photoFiles = fs.readdirSync(path.join(ROOT, 'frontend', 'assets', 'photos')).filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f));
    assert(photoFiles.length >= 45, `Expected >= 45 photo assets, found ${photoFiles.length}`);
    for (const pf of photoFiles) {
      const rp = await fetchUrl(`http://127.0.0.1:3456/assets/photos/${pf}`);
      assert.strictEqual(rp.status, 200, `Photo assets/photos/${pf} should return 200`);
    }

    return { photoCount: photoFiles.length, languages: D.languages.length };
  } finally {
    srv.kill();
  }
}

async function main() {
  checkNoDevanagariInUiFiles();
  checkDeploymentAndSchemaFiles();
  const { D, cfg } = loadDataFiles();
  const { totalDistricts } = checkDatasets(D, cfg);
  const routeCount = checkFrontendRoutesInSimulatedDom();
  const httpStats = await runHttpChecks(D);

  console.log('ALL VERIFICATION CHECKS PASSED:', {
    defaultLanguage: 'en',
    districts: totalDistricts,
    divisions: D.divisions.length,
    routesVerified: routeCount,
    languages: httpStats.languages,
    photoAssets: httpStats.photoCount
  });
}

main().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
