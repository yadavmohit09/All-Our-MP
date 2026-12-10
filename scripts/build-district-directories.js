#!/usr/bin/env node
'use strict';

// Build the district-folder catalog from the public UDISE-derived school
// snapshot and the site's existing curated datasets. No Google Maps content is
// downloaded or stored by this script.
const fs = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');
const vm = require('node:vm');
const zlib = require('node:zlib');
const { StringDecoder } = require('node:string_decoder');

const projectRoot = path.resolve(__dirname, '..');
const inputFile = process.argv[2];
if (inputFile && !fs.existsSync(inputFile)) {
  console.error('Input file does not exist: ' + inputFile);
  process.exit(2);
}
const schoolDatasetUrl = 'https://github.com/learnram/ads-schools-data/releases/download/schools-v10/ads-schools-v10.csv.gz';

const dataDir = path.join(projectRoot, 'frontend', 'data');
const outRoot = path.join(dataDir, 'districts');
const mpData = {};
for (const file of ['districts.js', 'education.js', 'hospitals.js', 'stays-dining.js', 'places.js']) {
  const scope = { window: { MP_DATA: {} } };
  vm.runInNewContext(fs.readFileSync(path.join(dataDir, file), 'utf8'), scope, { filename: file });
  Object.assign(mpData, scope.window.MP_DATA);
}

const allDistricts = (mpData.divisions || []).flatMap((division) => (division.districts || []).map((district) => ({
  ...district,
  divisionEn: division.nameEn || division.nameHi,
  region: division.regionHi,
}))).sort((a, b) => a.en.localeCompare(b.en, 'en'));
const norm = (value) => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const districtByName = new Map();
for (const district of allDistricts) {
  districtByName.set(norm(district.en), district);
  districtByName.set(norm(district.slug), district);
}
for (const [alias, slug] of Object.entries({
  agarmalwa: 'agar-malwa', agarmalwadistrict: 'agar-malwa', hoshangabad: 'narmadapuram',
  narsimhapur: 'narsinghpur', narsinghpur: 'narsinghpur',
  narmadapuram: 'narmadapuram', khandwa: 'khandwa', eastnimar: 'khandwa', khargone: 'khargone',
  westnimar: 'khargone', ashaknagar: 'ashoknagar', singrauli: 'singrauli', singrouli: 'singrauli',
  maiher: 'maihar', mauganj: 'mauganj', pandhurna: 'pandhurna',
})) {
  const target = allDistricts.find((district) => district.slug === slug);
  if (target) districtByName.set(norm(alias), target);
}

const categories = new Map(allDistricts.map((d) => [d.slug, {
  district: {
    slug: d.slug, name: d.en, nameHi: d.hi, headquarters: d.en === 'Singrauli' ? 'Waidhan' : d.en,
    division: d.divisionEn, region: d.region, highlights: d.highlights,
    famousPlaces: d.famousPlaces || [], foodAndCulture: d.foodAndCulture || '',
    transport: { rail: d.train || '', road: d.road || '', airport: d.airport || '' },
    bestTime: d.bestTime || 'October to March', officialPortal: d.nicUrl || '',
  }, schools: [], colleges: [], medicalColleges: [], hospitals: [], hotels: [], restaurants: [], attractions: [],
}]));

function ownerLabel(item) {
  const text = [item.type, item.category, item.subType].filter(Boolean).join(' ').toLowerCase();
  if (/government|govt|public|state university|central university|institute of national importance|central medical/.test(text)) return 'Government';
  if (/private|trust|non-profit|charitable|deemed/.test(text)) return 'Private / Non-government';
  return 'Not stated in source';
}

function districtSlugFor(item) {
  if (item.districtSlug && categories.has(item.districtSlug)) return item.districtSlug;
  const byCity = item.cityId && allDistricts.find((d) => d.cityId === item.cityId);
  if (byCity) return byCity.slug;
  const location = [item.cityHi, item.area, item.address, item.nameEn, item.nameHi].filter(Boolean).join(' ');
  const hits = allDistricts.filter((d) => new RegExp('(^|[^a-z])' + d.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)', 'i').test(location));
  return hits.length === 1 ? hits[0].slug : null;
}

function addExisting(array, category, kind) {
  for (const item of array || []) {
    const slug = districtSlugFor(item);
    if (!slug) continue;
    const display = {
      id: item.id || `${kind}-${norm(item.nameEn || item.nameHi)}`,
      name: item.nameEn || item.nameHi || 'Unnamed listing',
      localName: item.nameHi || '',
      category,
      ownership: ownerLabel(item),
      address: item.address || item.area || '',
      contact: item.contact || item.phone || '',
      officialUrl: item.officialUrl || '',
      mapUrl: item.mapUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((item.nameEn || item.nameHi || '') + ', ' + (item.cityHi || item.area || '') + ', Madhya Pradesh')}`,
      rating: null,
      ratingSource: 'No current platform-verified rating in the source data',
      photoSource: 'Google Maps photo link only; live Places photos require a user-configured API key and attribution.',
      sourceNote: item.verifiedSource || item.pendingNote || 'Existing site curated listing; verify current details with the official provider.',
    };
    categories.get(slug)[kind].push(display);
  }
}
addExisting(mpData.educationInstitutions, 'Education', 'colleges');
addExisting(mpData.hospitals, 'Healthcare', 'hospitals');
addExisting(mpData.hotels, 'Accommodation', 'hotels');
addExisting(mpData.restaurants, 'Dining', 'restaurants');
addExisting(mpData.places, 'Attractions', 'attractions');

const medicalCollegeRows = [
  ['Bundelkhand Medical College, Sagar','Sagar','Government'],['ESIC Medical College and Hospital, Indore','Indore','Government'],
  ['Gajra Raja Medical College, Gwalior','Gwalior','Government'],['Gandhi Medical College, Bhopal','Bhopal','Government'],
  ['Government Medical College, Sheopur','Sheopur','Government'],['Government Medical College, Singrauli','Singrauli','Government'],
  ['Government Medical College, Chhindwara','Chhindwara','Government'],['Government Medical College, Datia','Datia','Government'],
  ['Government Medical College, Khandwa','Khandwa','Government'],['Dr. Laxminarayan Pandey Government Medical College, Ratlam','Ratlam','Government'],
  ['Government Medical College, Satna','Satna','Government'],['Government Medical College, Seoni','Seoni','Government'],
  ['Government Medical College, Shahdol','Shahdol','Government'],['Government Medical College, Shivpuri','Shivpuri','Government'],
  ['Government Medical College, Vidisha','Vidisha','Government'],['M. G. M. Medical College, Indore','Indore','Government'],
  ['Netaji Subhash Chandra Bose Medical College, Jabalpur','Jabalpur','Government'],['Shyam Shah Medical College, Rewa','Rewa','Government'],
  ['Sundarlal Patwa Government Medical College, Mandsaur','Mandsaur','Government'],['Virendra Kumar Sakhlecha Government Medical College, Neemuch','Neemuch','Government'],
  ['Amaltas Institute of Medical Sciences, Dewas','Dewas','Private / Non-government'],['Chirayu Medical College and Hospital, Bhopal','Bhopal','Private / Non-government'],
  ['Index Medical College Hospital & Research Centre, Indore','Indore','Private / Non-government'],['L. N. Medical College and Research Centre, Bhopal','Bhopal','Private / Non-government'],
  ['LNCT Medical College & Sewakunj Hospital, Indore','Indore','Private / Non-government'],['Mahaveer Institute of Medical Sciences & Research, Bhopal','Bhopal','Private / Non-government'],
  ['Mansarovar Medical College and MGU Hospital','Sehore','Private / Non-government'],['Peoples College of Medical Sciences & Research Centre, Bhopal','Bhopal','Private / Non-government'],
  ['Ram Krishna College Hospital & Research Centre, Bhopal','Bhopal','Private / Non-government'],['RKDF Medical College Hospital & Research Centre, Bhopal','Bhopal','Private / Non-government'],
  ['Ruxmaniben Deepchand Gardi Medical College, Ujjain','Ujjain','Private / Non-government'],['School of Medical Sciences, Sri Satya Sai University of Technology and Medical Sciences','Sehore','Private / Non-government'],
  ['Sri Aurobindo Medical College and Post Graduate Institute, Indore','Indore','Private / Non-government'],['Sukh Sagar Medical College & Hospital, Jabalpur','Jabalpur','Private / Non-government'],
];
for (const [name, districtName, ownership] of medicalCollegeRows) {
  const district = districtByName.get(norm(districtName));
  if (!district) continue;
  categories.get(district.slug).medicalColleges.push({
    id: 'mp-mbbs-' + norm(name), name, category: 'MBBS Medical College', ownership,
    address: district.en + ', Madhya Pradesh', officialUrl: 'https://nmc.org.in/whats-new/download/1870',
    mapUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name + ', ' + district.en + ', Madhya Pradesh')}`,
    rating: null, ratingSource: 'No current platform-verified rating in the source data',
    sourceNote: 'National Medical Commission MBBS seat matrix for AY 2026–27, as at 18 September 2026; excludes Institutes of National Importance.',
  });
}

function parseCsvLine(state, emit) {
  const fields = [];
  let field = '';
  let quoted = false;
  const line = state.line;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field.length === 0) quoted = true;
    else if (c === ',') { fields.push(field); field = ''; }
    else field += c;
  }
  fields.push(field);
  emit(fields);
}

function createDistrictFiles() {
  fs.rmSync(outRoot, { recursive: true, force: true });
  const commonSources = {
    schools: { source: 'UDISE+ school records via ADS Initiative reference extract', version: 'schools-v10 (released 22 October 2026)', url: 'https://github.com/learnram/ads-schools-data/releases/tag/schools-v10', license: 'Apache-2.0', definition: 'Operational school records; the Madhya Pradesh extract contains 119,349 rows compared with the official 2025–26 statewide total of 119,694. This is a 345-record difference; district names and district reorganizations may also affect joins. The extract omits management/ownership, so ownership is marked not stated. It is not independently verified against each school.' },
    medicalColleges: { source: 'National Medical Commission', version: 'MBBS seat matrix AY 2026–27 as at 18 September 2026', url: 'https://nmc.org.in/whats-new/download/1870', definition: '34 colleges in the MP state row: 20 Government and 14 Private. This matrix excludes Institutes of National Importance such as AIIMS Bhopal; verify approval/recognition status before admissions.' },
    curated: { source: 'Existing Apna Madhya Pradesh curated dataset', version: '10 December 2026', definition: 'Curated entries currently indexed by this site, not a complete census or exhaustive directory. Confirm details with the official institution.' },
    places: { source: 'Madhya Pradesh Tourism Board', url: 'https://www.mptourism.com/', definition: 'District highlights and attractions from the existing guide.' },
  };
  let records = 0;
  for (const d of allDistricts) {
    const data = categories.get(d.slug);
    const dir = path.join(outRoot, d.slug);
    for (const group of ['schools', 'colleges', 'medicalColleges', 'hospitals', 'hotels', 'restaurants', 'attractions']) {
      const subdir = path.join(dir, group);
      fs.mkdirSync(subdir, { recursive: true });
      const rows = group === 'schools' ? data.schools : data[group];
      rows.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'en'));
      records += rows.length;
      const complete = false;
      const source = group === 'schools' ? commonSources.schools : group === 'medicalColleges' ? commonSources.medicalColleges : group === 'attractions' ? commonSources.places : commonSources.curated;
      fs.writeFileSync(path.join(subdir, 'index.json'), JSON.stringify({
        district: { slug: d.slug, name: d.en }, category: group, recordCount: rows.length,
        coverage: complete ? 'complete' : group === 'schools' ? 'large public snapshot; not independently complete' : 'partial curated listing', lastBuilt: '2026-12-10', source,
        records: rows,
      }) + '\n');
    }
    const counts = Object.fromEntries(['schools', 'colleges', 'medicalColleges', 'hospitals', 'hotels', 'restaurants', 'attractions'].map((key) => [key, data[key].length]));
    fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify({
      district: data.district,
      lastBuilt: '2026-12-10',
      coverage: { schools: 'partial snapshot; school names indexed, ownership omitted by source', colleges: 'partial curated listings', hospitals: 'partial curated listings', hotels: 'partial curated listings', restaurants: 'partial curated listings', attractions: 'curated highlights' },
      counts,
      sourceLinks: {
        schools: commonSources.schools.url,
        colleges: 'https://aishe.gov.in/',
        engineering: 'https://www.aicte-india.org/',
        medical: commonSources.medicalColleges.url,
        hospitals: 'https://ayushmanbharat.mp.gov.in/',
        hotelsAndRestaurants: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Hotels and restaurants in ' + d.en + ', Madhya Pradesh')}`,
      },
    }, null, 2) + '\n');
  }
  fs.writeFileSync(path.join(outRoot, 'index.json'), JSON.stringify({
    state: 'Madhya Pradesh', builtAt: '2026-12-10', districtCount: allDistricts.length,
    districts: allDistricts.map((d) => ({ slug: d.slug, name: d.en, headquarters: categories.get(d.slug).district.headquarters, counts: Object.fromEntries(['schools', 'colleges', 'medicalColleges', 'hospitals', 'hotels', 'restaurants', 'attractions'].map((key) => [key, categories.get(d.slug)[key].length])) })),
    dataNotice: 'Directory counts are the number of records in each folder, not the total number of all institutions or businesses in the district. See each category index for source and coverage notes.',
  }, null, 2) + '\n');
  return records;
}

fs.mkdirSync(outRoot, { recursive: true });
// Stream the large compressed CSV and retain only Madhya Pradesh records.
const gunzip = zlib.createGunzip();
let buffer = '';
const decoder = new StringDecoder('utf8');
let header = null;
let totalMp = 0;
let unmapped = new Map();
const recordState = { line: '' };
const inputStreamPromise = inputFile
  ? Promise.resolve(fs.createReadStream(inputFile))
  : fetch(schoolDatasetUrl).then((response) => {
    if (!response.ok || !response.body) throw new Error('Could not download the public school dataset: HTTP ' + response.status);
    console.log('Downloading public UDISE+ snapshot schools-v10…');
    return Readable.fromWeb(response.body);
  });
inputStreamPromise.then((inputStream) => inputStream.pipe(gunzip)).catch((error) => { console.error(error); process.exitCode = 1; });
const stream = gunzip;
stream.on('data', (chunk) => {
  buffer += decoder.write(chunk);
  let start = 0; let quoted = false;
  for (let i = 0; i < buffer.length; i++) {
    if (buffer[i] === '"') {
      if (quoted && buffer[i + 1] === '"') { i++; continue; }
      quoted = !quoted;
    }
    if (!quoted && (buffer[i] === '\n' || buffer[i] === '\r')) {
      const line = buffer.slice(start, i);
      if (line.length) {
        recordState.line = line;
        parseCsvLine(recordState, (fields) => {
          if (!header) { header = fields; return; }
          if (fields[8] !== 'Madhya Pradesh') return;
          totalMp++;
          const canonical = fields[7];
          const d = districtByName.get(norm(canonical)) || districtByName.get(norm(fields[5]));
          if (!d) { unmapped.set(canonical, (unmapped.get(canonical) || 0) + 1); return; }
          const entry = categories.get(d.slug).schools;
          entry.push({
            id: fields[0], name: String(fields[2] || '').trim(), udiseCode: fields[1] || '',
            gradeFrom: fields[3] || null, gradeTo: fields[4] || null,
            pinCode: fields[9] || '', ownership: 'Not stated in source', source: fields[10] || 'UDISE',
          });
        });
      }
      if (buffer[i] === '\r' && buffer[i + 1] === '\n') i++;
      start = i + 1;
    }
  }
  buffer = buffer.slice(start);
});
stream.on('error', (error) => { console.error(error); process.exitCode = 1; });
stream.on('end', () => {
  buffer += decoder.end();
  if (buffer.trim()) {
    recordState.line = buffer;
    parseCsvLine(recordState, (fields) => {
      if (!header) return;
      if (fields[8] !== 'Madhya Pradesh') return;
      totalMp++;
      const d = districtByName.get(norm(fields[7])) || districtByName.get(norm(fields[5]));
      if (!d) { unmapped.set(fields[7], (unmapped.get(fields[7]) || 0) + 1); return; }
      categories.get(d.slug).schools.push({ id: fields[0], name: String(fields[2] || '').trim(), udiseCode: fields[1] || '', gradeFrom: fields[3] || null, gradeTo: fields[4] || null, pinCode: fields[9] || '', ownership: 'Not stated in source', source: fields[10] || 'UDISE' });
    });
  }
  const generated = createDistrictFiles();
  console.log(JSON.stringify({ districts: allDistricts.length, madhyaPradeshSourceRows: totalMp, writtenRecords: generated, districtSchoolCounts: Object.fromEntries(allDistricts.map((d) => [d.slug, categories.get(d.slug).schools.length])), unmappedDistrictNames: Object.fromEntries(unmapped) }, null, 2));
});
