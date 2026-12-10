window.MP_DATA = window.MP_DATA || {};

window.MP_DATA.stateGuide = {
  lastUpdated: 'December 10, 2026',

  overview: {
    name: 'Madhya Pradesh',
    tagline: 'The Heart of India — Central India’s Largest Crossroads of Heritage, Forests & Education',
    capital: 'Bhopal',
    location: 'Central India (landlocked; borders Uttar Pradesh, Chhattisgarh, Maharashtra, Gujarat, and Rajasthan)',
    areaSqKm: '308,252 sq km (2nd largest state in India by area)',
    population: '72,626,809 (Census of India 2011; Literacy: 69.3%; post-2011 district-split population for newly created districts is not separately published by Census)',
    languages: 'Hindi (official language), alongside 8 major regional languages & dialects: Malvi, Bundeli, Bagheli, Nimadi, Braj, Bhili, Gondi, and Korku',
    districtCount: 55,
    divisionCount: 10,
    majorRegions: [
      { name: 'Malwa (Western MP)', hqCities: 'Indore, Ujjain, Ratlam, Dewas, Dhar', notes: 'Black-cotton plateau, textile & pharma hubs, Poha-Jalebi & Dal-Bafla culture.' },
      { name: 'Nimar (South-Western MP)', hqCities: 'Khargone, Khandwa, Barwani, Burhanpur', notes: 'Narmada & Tapti river plains, Maheshwari handloom, Omkareshwar & Asirgarh heritage.' },
      { name: 'Central / Bhopal Plateau', hqCities: 'Bhopal, Raisen, Sehore, Vidisha', notes: 'Lakes & Vindhya hills, Sanchi Stupa & Bhimbetka UNESCO sites.' },
      { name: 'Bundelkhand (Northern & North-Central)', hqCities: 'Sagar, Chhatarpur, Tikamgarh, Niwari, Datia', notes: 'Chandela & Bundela architecture — Khajuraho UNESCO temples, Orchha & Panna.' },
      { name: 'Gwalior–Chambal (Northern MP)', hqCities: 'Gwalior, Morena, Bhind, Sheopur, Shivpuri', notes: 'Hill forts, ravines, Kuno National Park, Gwalior Gharana classical music.' },
      { name: 'Mahakoshal (Central-Eastern MP)', hqCities: 'Jabalpur, Chhindwara, Mandla, Balaghat, Seoni', notes: 'Satpura ranges, Bhedaghat marble gorge, Kanha & Pench Tiger Reserves.' },
      { name: 'Baghelkhand / Vindhya (Eastern MP)', hqCities: 'Rewa, Satna, Singrauli, Shahdol, Umaria', notes: 'White tigers of Mukundpur, Bandhavgarh, Amarkantak (Narmada source) & coal/power belt.' }
    ],
    climate: 'Subtropical & tropical monsoon with three main seasons: Winter (October–March, pleasant 8°C–28°C, best for travel), Summer (April–June, dry heat often 40°C–46°C in plains; cooler in Pachmarhi/Amarkantak), and Monsoon (July–September, lush waterfalls and greenery; core tiger park zones close July–September).',
    transport: {
      rail: 'Major West Central, Western & Central Railway corridors; key junctions include Bhopal, Rani Kamalapati, Itarsi, Jabalpur, Katni, Bina, Gwalior, Ujjain, Ratlam, and Indore.',
      air: 'International/major domestic hub at Indore (IDR), plus Bhopal (BHO), Jabalpur (JLR), Gwalior (GWL), and Khajuraho (HJR); newer regional UDAN airports operate at Rewa (REW), Datia (DPP), and Satna (TNI) where flight frequencies vary seasonally.',
      road: 'Connected across India via NH-44 (North–South Corridor through Gwalior–Sagar–Seoni), NH-46, NH-47, NH-52, and state highways (MPSRTC services discontinued; intercity buses run via private & city SPV operators like AICTSL & BCLL).'
    },
    history: [
      { era: 'Ancient (c. 600 BCE – 600 CE)', detail: 'Home to Avanti (Ujjayini), Chedi, Ashoka’s Mauryan monuments at Sanchi, Heliodorus Pillar (Vidisha), Gupta-era Udayagiri & Bagh Caves, and Bhimbetka’s prehistoric rock shelters.' },
      { era: 'Early Medieval (9th – 14th Century)', detail: 'Paramaras of Malwa (Raja Bhoj at Bhopal/Dhar) and Chandelas of Bundelkhand (Khajuraho temple complex).' },
      { era: 'Sultanate, Mughal & Maratha Eras (15th – 18th Century)', detail: 'Mandu fortress capital, Gond kingdoms under Rani Durgavati (Garha-Mandla), Bundela rule at Orchha, Holkars of Indore, Scindias of Gwalior, and the Begums of Bhopal.' },
      { era: 'Modern Statehood (1956 – Present)', detail: 'Formed on 1 November 1956 by merging Madhya Bharat, Vindhya Pradesh, Bhopal State, and Mahakoshal; eastern Chhattisgarh became a separate state on 1 November 2000; subsequent reorganizations added districts up to Mauganj, Pandhurna, and Maihar (2023), making 55 districts today.' }
    ],
    sources: [
      { label: 'MP Government Official Portal (mp.gov.in)', url: 'https://mp.gov.in' },
      { label: 'MP District Administration Portal (mpdistricts.nic.in)', url: 'https://mpdistricts.nic.in' },
      { label: 'Census of India (censusindia.gov.in)', url: 'https://censusindia.gov.in' },
      { label: 'MP Tourism Official Portal (mptourism.com)', url: 'https://www.mptourism.com' }
    ]
  },

  specialHqBySlug: {
    'singrauli': 'Waidhan',
    'agar-malwa': 'Agar'
  },

  systemsSummary: {
    lastUpdated: 'December 10, 2026',
    intro: 'State totals below come from India’s primary statutory registries (UDISE+, AISHE, AICTE, NMC, and MoHFW Health Dynamics / Rural Health Statistics). Categories are defined to prevent double-counting institutions across tiers.',
    rows: [
      {
        category: 'Schools (K–12)',
        reportingYear: '2024–25 (with 2025–26 Govt note)',
        totalState: '122,120 recognized schools',
        government: '92,250 Govt schools (2024–25); 91,199 reported in UDISE+ 2025–26 after school rationalization',
        private: 'Combined Non-Govt / Private Unaided / Govt-Aided share (~29,870 schools difference; ~40.6% total enrolment in Private Unaided vs ~58.5% Govt, ~0.6% Govt-Aided). Exact unit-level Aided vs Unaided split: Not published as a single consolidated table in retrieved extract',
        definition: 'All recognized schools teaching any classes from Pre-Primary / Class 1 to Class 12 (60,377 Primary; 43,163 Upper Primary; 8,198 Secondary; 10,382 Higher Secondary in UDISE+ 2024–25).',
        sourceName: 'UDISE+ (Ministry of Education)',
        sourceUrl: 'https://udiseplus.gov.in'
      },
      {
        category: 'Universities & INIs',
        reportingYear: 'AISHE 2022–23 (prior cycle 2021–22)',
        totalState: '78 Universities (2022–23); 77 in 2021–22',
        government: 'Includes Central Universities (e.g., Dr. Harisingh Gour Sagar), State Public Universities (DAVV, BU, RGPV, Jiwaji, RDVV, APSU, Vikram), State Open (MP Bhoj), and Institutes of National Importance (IIT Indore, IIM Indore, AIIMS Bhopal, IISER Bhopal, MANIT Bhopal)',
        private: 'State Private Universities (regulated by MPPURC) & Private Deemed Universities — exact public/private sub-count fluctuates across AISHE & UGC updates; verify current list on AISHE / MPPURC',
        definition: 'Degree-awarding universities & INIs only. Affiliated degree colleges are counted separately under Colleges so universities and affiliated colleges are never double-counted.',
        sourceName: 'AISHE / UGC / MP Higher Education',
        sourceUrl: 'https://aishe.gov.in'
      },
      {
        category: 'Higher Education Colleges',
        reportingYear: 'AISHE 2021–22 & 2022–23',
        totalState: '2,742 colleges (2021–22); ~2,582–2,744 registered/responding in 2022–23 (+ 401 Standalone Institutions in 2021–22)',
        government: 'Not available as a uniform pre-verified statewide split here (includes State Govt & University Constituent Colleges — verify unit breakdown on AISHE Dashboard)',
        private: 'Not available as a uniform pre-verified statewide split here (includes Private-Aided & Private-Unaided colleges — verify unit breakdown on AISHE Dashboard)',
        definition: 'Degree-offering affiliated/constituent colleges excluding parent Universities and Standalone Diploma/Polytechnic institutions.',
        sourceName: 'AISHE (Ministry of Education)',
        sourceUrl: 'https://aishe.gov.in'
      },
      {
        category: 'Engineering / Technical Institutes',
        reportingYear: 'AICTE 2025–26 (prior 2024–25)',
        totalState: '~170 AICTE-approved institutes (~77,568 seats in 2025–26; ~76,540 seats in 2024–25; ~140+ in DTE MP B.Tech counseling)',
        government: 'Includes State Govt engineering colleges (e.g., SGSITS Indore, JEC Jabalpur, UEC Ujjain, MITS Gwalior), university engineering departments (RGPV/DAVV), and Central INIs (IIT Indore, MANIT Bhopal, IIITM Gwalior, IIITDM Jabalpur — Central INIs fall under Ministry of Education acts rather than state DTE)',
        private: 'Private Unaided technical colleges approved by AICTE — exact Govt vs Private split changes annually with AICTE Extension of Approval (EoA)',
        definition: 'Institutes holding AICTE approval for Engineering & Technology programs. Note: Technical colleges may also appear inside AISHE’s overall college count; keep Engineering separate here for planning clarity.',
        sourceName: 'AICTE & DTE Madhya Pradesh',
        sourceUrl: 'https://www.aicte-india.org'
      },
      {
        category: 'Medical Colleges (MBBS)',
        reportingYear: 'NMC / MP DME 2025–26',
        totalState: '~34–35 Medical Colleges (~6,120 MBBS seats)',
        government: '21 Government colleges across 19 districts (~3,020–3,025 MBBS seats, including AIIMS Bhopal, ESIC Indore, and recent GMCs in Neemuch, Mandsaur, Seoni, Sheopur & Singrauli)',
        private: '~14 Private medical colleges (~3,100 MBBS seats, including Bhopal [6], Indore [3], Ujjain [1], Dewas [1], Jabalpur [1], Sehore [1])',
        definition: 'Undergraduate MBBS institutions recognized/permitted by the National Medical Commission (NMC). Counted exclusively as Medical Colleges (separate from general colleges & teaching hospitals).',
        sourceName: 'National Medical Commission (NMC) & DME MP',
        sourceUrl: 'https://www.nmc.org.in'
      },
      {
        category: 'Hospitals & Public Health Facilities',
        reportingYear: 'MoHFW RHS / Health Dynamics 2022–23 (as on March 31, 2023)',
        totalState: 'Govt tier: 52 District Hospitals + 119 Sub-Divisional Hospitals + 332 rural CHCs + 1,266 rural PHCs + 10,287 rural Sub Centres (+ 277 Urban PHCs in 2021–22). Statewide Private total: Not available',
        government: '52 District Hospitals, 119 Sub-Divisional/Sub-District Hospitals, 332 rural CHCs (30-bed referral tier), 1,266 rural PHCs, 10,287 rural Sub Centres',
        private: 'Not available (no single statutory registry consolidates every private hospital, trust facility, and nursing home statewide)',
        definition: 'MoHFW separates Primary care (Sub Centres, PHCs), First Referral CHCs (30-bed), and Secondary Hospitals (SDHs & District Hospitals). Teaching medical-college hospitals overlap with tertiary Govt/Private hospitals.',
        sourceName: 'MoHFW HMIS / Rural Health Statistics',
        sourceUrl: 'https://hmis.mohfw.gov.in'
      }
    ],
    whyCountsDiffer: [
      {
        title: '1. Reporting Cut-Off Years & Live Approvals',
        text: 'UDISE+ publishes 2024–25 / 2025–26 snapshots, AISHE lags slightly (2021–22 / 2022–23), while NMC and AICTE update seat approvals annually — so comparing two portals from different years produces different totals.'
      },
      {
        title: '2. Registered vs. Responding Survey Counts',
        text: 'In AISHE, “registered institutions” often exceed “responding institutions” (e.g., 2,744 vs 2,582 colleges) because some new or inactive colleges miss the annual data upload deadline.'
      },
      {
        title: '3. University Campuses vs. Affiliated Colleges (Double-Counting Risk)',
        text: 'A private university’s engineering or medical faculty may appear once under State Private Universities (AISHE/UGC) and again under AICTE or NMC specialty listings. Always separate parent universities from standalone affiliated colleges.'
      },
      {
        title: '4. Statutory Approval vs. Counseling Participation',
        text: 'AICTE lists ~170 approved engineering/technical institutions in MP, whereas DTE MP counseling lists ~140+ because Central INIs (IIT, NIT, IIITs), Deemed, and some autonomous institutions run separate admissions.'
      },
      {
        title: '5. Accreditation Registries vs. Operating Facilities',
        text: 'NAAC, NIRF, and NABH directories only list institutions that voluntarily applied for accreditation or ranking — leaving thousands of operating schools, unaccredited private colleges, and local clinics out of ranking lists.'
      }
    ]
  },

  districtMedicalDirectory: {
    reportingYear: '2025–26 (NMC / MP DME)',
    sourceName: 'National Medical Commission (NMC) & DME MP',
    sourceUrl: 'https://www.nmc.org.in',
    byDistrict: {
      'bhopal': { govt: 2, private: 6, govtNames: ['AIIMS Bhopal', 'Gandhi Medical College (GMC), Bhopal'], privateNames: ['Chirayu Medical College', 'LN Medical College', 'People’s College of Medical Sciences', 'Mahaveer Institute of Medical Sciences', 'Ram Krishna Medical College', 'RKDF Medical College'] },
      'indore': { govt: 2, private: 3, govtNames: ['MGM Medical College, Indore', 'ESIC Medical College & Hospital, Indore'], privateNames: ['Sri Aurobindo Institute of Medical Sciences (SAIMS)', 'Index Medical College', 'LNCT Medical College'] },
      'jabalpur': { govt: 1, private: 1, govtNames: ['NSCB Medical College, Jabalpur'], privateNames: ['Sukh Sagar Medical College & Hospital'] },
      'gwalior': { govt: 1, private: null, govtNames: ['Gajra Raja Medical College, Gwalior'], privateNames: [] },
      'rewa': { govt: 1, private: null, govtNames: ['Shyam Shah Medical College, Rewa'], privateNames: [] },
      'sagar': { govt: 1, private: null, govtNames: ['Bundelkhand Medical College, Sagar'], privateNames: [] },
      'ujjain': { govt: 0, private: 1, govtNames: [], privateNames: ['R.D. Gardi Medical College (RDGMC), Ujjain'] },
      'dewas': { govt: 0, private: 1, govtNames: [], privateNames: ['Amaltas Institute of Medical Sciences, Dewas'] },
      'sehore': { govt: 0, private: 1, govtNames: [], privateNames: ['Mansarovar / SSSUTMS Medical School, Sehore'] },
      'ratlam': { govt: 1, private: null, govtNames: ['Dr. Laxminarayan Pandey Govt Medical College, Ratlam'], privateNames: [] },
      'khandwa': { govt: 1, private: null, govtNames: ['Govt Medical College, Khandwa'], privateNames: [] },
      'shahdol': { govt: 1, private: null, govtNames: ['Govt Medical College, Shahdol'], privateNames: [] },
      'shivpuri': { govt: 1, private: null, govtNames: ['Govt Medical College, Shivpuri'], privateNames: [] },
      'datia': { govt: 1, private: null, govtNames: ['Govt Medical College, Datia'], privateNames: [] },
      'vidisha': { govt: 1, private: null, govtNames: ['Atal Bihari Vajpayee Govt Medical College, Vidisha'], privateNames: [] },
      'chhindwara': { govt: 1, private: null, govtNames: ['Govt Medical College, Chhindwara'], privateNames: [] },
      'satna': { govt: 1, private: null, govtNames: ['Govt Medical College, Satna'], privateNames: [] },
      'neemuch': { govt: 1, private: null, govtNames: ['Virendra Kumar Sakhlecha Govt Medical College, Neemuch'], privateNames: [] },
      'mandsaur': { govt: 1, private: null, govtNames: ['Sundarlal Patwa Govt Medical College, Mandsaur'], privateNames: [] },
      'seoni': { govt: 1, private: null, govtNames: ['Govt Medical College, Seoni'], privateNames: [] },
      'sheopur': { govt: 1, private: null, govtNames: ['Govt Medical College, Sheopur'], privateNames: [] },
      'singrauli': { govt: 1, private: null, govtNames: ['Govt Medical College, Singrauli'], privateNames: [] }
    }
  },

  travelGuide: {
    lastUpdated: 'December 10, 2026',
    localDishes: [
      { dish: 'Poha–Jalebi & Indori Sev', foundIn: 'Indore (Sarafa Bazaar, Chappan Dukan), Ujjain, Bhopal, Dewas', notes: 'Steamed flattened rice topped with ratlami/ujjaini sev, fennel, onion, jeeravan masala, served with crisp jalebi.' },
      { dish: 'Dal–Bafla & Laddu', foundIn: 'Malwa & Nimar (Indore, Ujjain, Maheshwar, Mandu, Dhar)', notes: 'Boiled-then-roasted wheat dumplings dipped in ghee with spiced toor dal, chutney, and churma laddu.' },
      { dish: 'Bhopali Sulemani Chai, Kebabs & Paya Soup', foundIn: 'Bhopal (Old City / Chatori Gali, Chowk Bazaar, Jehan Numa Palace)', notes: 'Nawabi Mughlai culinary heritage alongside street-side sweet/salted tea.' },
      { dish: 'Bhutte ka Kees & Garadu', foundIn: 'Indore & Malwa street markets (especially winter evenings)', notes: 'Grated spiced sweet corn sautéed in ghee/milk (Bhutte ka Kees) and crisp-fried spiced yam (Garadu).' },
      { dish: 'Gajak & Morena Till Patti', foundIn: 'Gwalior, Morena, Chambal belt (winter specialty)', notes: 'Crisp sesame and jaggery confectionery famed across Northern MP.' },
      { dish: 'Khoye ki Jalebi / Mawa Bati & Indori Khopra Patties', foundIn: 'Jabalpur, Burhanpur, Bhopal, Indore', notes: 'Dense milk-solid sweets (Khoye ki Jalebi in Jabalpur & Burhanpur) and coconut-stuffed potato cutlets.' },
      { dish: 'Indrahar, Bagheli Korma & Mahua Recipes', foundIn: 'Rewa, Satna, Sidhi & tribal belts (Dindori, Mandla, Alirajpur)', notes: 'Lentil cakes simmered in spiced curry (Baghelkhand) and traditional millet/maize & forest cuisine.' }
    ],
    festivals: [
      { name: 'Khajuraho Dance Festival', where: 'Khajuraho (Chhatarpur)', when: 'February (usually 7 days)', details: 'Classical Indian dance performances set against the floodlit UNESCO Western Group of Temples.', sourceUrl: 'https://www.mptourism.com' },
      { name: 'Tansen Samaroh', where: 'Behat & Gwalior (Tansen Tomb)', when: 'December', details: 'Historic Hindustani classical music festival honoring Sangeet Samrat Miyan Tansen.', sourceUrl: 'https://www.mptourism.com' },
      { name: 'Bhagoria Haat Festival', where: 'Jhabua & Alirajpur districts', when: 'Week preceding Holi (Feb–Mar)', details: 'Vibrant Bhil and Bhilala harvest markets featuring folk music, dance, and traditional attire.', sourceUrl: 'https://www.mptourism.com' },
      { name: 'Lokrang Festival', where: 'Bhopal (Ravindra Bhavan / Tribal Museum)', when: 'January 26–30', details: 'Showcase of Madhya Pradesh’s tribal and folk arts, dance, and handlooms.', sourceUrl: 'https://mptribalmuseum.com' },
      { name: 'Mandu Utsav & Nimar Utsav', where: 'Mandu (Dhar) & Maheshwar (Khargone)', when: 'Winter season (Dec–Jan / Kartik Purnima)', details: 'Heritage walks, hot-air/adventure activities at Mandu and Narmada aarti & cultural nights at Ahilya Ghat.', sourceUrl: 'https://www.mptourism.com' },
      { name: 'Mahashivratri & Simhastha Kumbh', where: 'Ujjain (Mahakaleshwar) & Omkareshwar', when: 'Annual (Feb–Mar) • Simhastha every 12 years (next 2028)', details: 'Major Shaivite pilgrimages along the Shipra and Narmada rivers.', sourceUrl: 'https://www.shrimahakaleshwar.com' }
    ],
    craftsAndShopping: [
      { craft: 'Chanderi Silk & Cotton Handloom (GI Tag)', origin: 'Chanderi, Ashoknagar District', whereToBuy: 'Bunkar handloom cooperatives in Chanderi; Mrignayani Emporiums (Bhopal, Indore, Gwalior)' },
      { craft: 'Maheshwari Sarees (GI Tag)', origin: 'Maheshwar, Khargone District', whereToBuy: 'Rehwa Society & weaver clusters near Ahilya Fort, Maheshwar' },
      { craft: 'Bagh Hand-Block Prints (GI Tag)', origin: 'Bagh village, Dhar District', whereToBuy: 'Artisan workshops along Bagh river; Mrignayani & Gauhar Mahal Bhopal' },
      { craft: 'Gond Tribal Painting (GI Tag)', origin: 'Patangarh (Dindori) & Bhopal artists', whereToBuy: 'MP Tribal Museum shop (Bhopal), Bharat Bhavan, artisan cooperatives' },
      { craft: 'Bell Metal / Dhokra Craft', origin: 'Betul, Tikamgarh & Dindori', whereToBuy: 'Craft haats in Bhopal (Gauhar Mahal), Mrignayani Emporiums' },
      { craft: 'Zari-Zardozi, Leather Toys & Markets', origin: 'Bhopal (Zardozi) & Indore (Leather Toys GI)', whereToBuy: 'Chowk Bazaar & New Market (Bhopal); Sarafa Bazaar, Sitlamata Bazaar & Chappan Dukan (Indore)' }
    ],
    safetyAndAccessibility: [
      'Emergency Numbers: Dial 112 (Police / All-in-One Emergency), 108 (Ambulance), 104 (Health Helpline), 1090 (Women Helpline), 1098 (Childline), and 1800-233-7777 (MP Tourism Support).',
      'Wildlife Safari Permits: Book Kanha, Bandhavgarh, Pench, Panna, Satpura & Sanjay-Dubri permits exclusively through the official portal forest.mponline.gov.in; carry original photo ID matching your permit.',
      'Accessibility Notes: Major railway stations (Rani Kamalapati, Bhopal, Indore) and airports (IDR, BHO, JLR, GWL, HJR) offer ramps and wheelchair assistance on prior request. Paved pathways exist at Sanchi Stupa and Khajuraho Western Group, while historic hill forts (Gwalior Fort, Mandu pavilions, Bandhavgarh Fort) involve steep steps/uneven terrain.',
      'Health & Water Safety: Drink sealed bottled or filtered water during summer travel, use mosquito protection near forest lodges, and confirm live weather/flood alerts before visiting waterfalls (Patalpani, Dhuandhar, Chachai, Raneh) during heavy monsoon rains.'
    ],
    itineraries: [
      {
        title: 'Malwa & Nimar Heritage & Food Trail (3–4 Days)',
        route: 'Indore → Ujjain → Mandu → Maheshwar / Omkareshwar',
        highlights: 'Day 1: Indore Rajwada, Lal Bagh & evening food trail at Chappan/Sarafa. Day 2: Ujjain Mahakaleshwar & Ram Ghat. Day 3: Mandu Jahaz Mahal & Roopmati Pavilion. Day 4: Maheshwar Narmada ghats, weavers & Omkareshwar Jyotirlinga.'
      },
      {
        title: 'Bhopal Lakes, UNESCO Heritage & Hill Station (4 Days)',
        route: 'Bhopal → Sanchi → Bhimbetka → Pachmarhi',
        highlights: 'Day 1: Bhojtal, Van Vihar & MP Tribal Museum. Day 2: Sanchi Stupa (morning) & Bhimbetka Rock Shelters (afternoon). Days 3–4: Satpura hills, Bee Falls, Pandav Caves & Dhoopgarh sunset at Pachmarhi.'
      },
      {
        title: 'Bundelkhand Temples, Forts & Waterfall Circuit (4–5 Days)',
        route: 'Gwalior → Orchha (Niwari) → Khajuraho → Panna',
        highlights: 'Day 1: Gwalior Fort, Jai Vilas Palace & Tansen Tomb. Day 2: Orchha Fort & Betwa Chhatris. Days 3–4: Khajuraho UNESCO temples, Raneh Falls & Panna Tiger Reserve safari.'
      },
      {
        title: 'Mahakoshal & Tiger Heartland Circuit (4–5 Days)',
        route: 'Jabalpur (Bhedaghat) → Kanha OR Bandhavgarh → Amarkantak',
        highlights: 'Day 1: Dhuandhar Falls & Marble Rocks boat ride at Bhedaghat. Days 2–3: Morning & afternoon wildlife safaris in Kanha or Bandhavgarh. Day 4: Amarkantak Narmada Udgam & Kapildhara waterfall.'
      }
    ],
    seasonalAdvice: [
      { season: 'Winter (October – March)', advice: 'Peak travel season across all 55 districts. Ideal for heritage circuits, Khajuraho/Mandu/Tansen festivals, and tiger reserve safaris (mornings can dip to 4°C–10°C in Kanha/Bandhavgarh/Gwalior — pack warm layers).' },
      { season: 'Summer (April – June)', advice: 'Hot plains (40°C–46°C in Gwalior, Chambal, Bundelkhand, Malwa). Plan outdoor sightseeing before 10:30 AM, stay hydrated, or head to hill stations Pachmarhi & Amarkantak. Core jungle zones remain open with higher wildlife sighting near waterholes.' },
      { season: 'Monsoon (July – September)', advice: 'Core zones of tiger reserves (Kanha, Bandhavgarh, Pench, Satpura, Panna) close July 1 – Sept 30 (buffer zones may run select safaris — check forest.mponline.gov.in). Best months for greenery at Mandu, Pachmarhi, and waterfalls, with extra caution near slippery gorges.' }
    ]
  }
};
