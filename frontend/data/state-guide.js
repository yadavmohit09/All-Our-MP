window.MP_DATA = window.MP_DATA || {};

window.MP_DATA.stateGuide = {
  lastUpdated: '10 December 2026',
  transparencyDisclaimer: 'This is a sourced overview of Madhya Pradesh and all 55 districts, including reliable state-level counts where available. A complete live directory of every school, college, hospital, hotel, and restaurant requires live district registers; missing counts or ratings are never invented.',

  overview: {
    name: 'Madhya Pradesh',
    tagline: 'Central India — Bhopal Capital, 55 Districts, Cultural Regions & Verified State Profile',
    capital: 'Bhopal',
    location: 'Central India (landlocked; borders Uttar Pradesh, Chhattisgarh, Maharashtra, Gujarat, and Rajasthan)',
    areaSqKm: '308,252 km² (per MP 2024–25 CAG audit report & Government of MP district portal)',
    population: '2025 audit estimate: 8.86 crore (CAG 2024–25 report); 2011 Census: 7.26 crore (72,626,809). Note: The 2025 estimate and 2011 Census count are not directly comparable census results.',
    languages: 'Hindi (principal official language), plus Bundeli, Bagheli, Malvi, Nimadi, Gondi, Bhili, and Urdu (also Braj and Korku across border belts)',
    districtCount: 55,
    divisionCount: 10,
    majorRegions: [
      { name: 'Malwa', hqCities: 'Indore, Ujjain, Ratlam, Dewas, Dhar', notes: 'Poha-jalebi, dal bafla, Malwa plateau agriculture, heritage & textile centres.' },
      { name: 'Bundelkhand', hqCities: 'Sagar, Chhatarpur, Tikamgarh, Niwari, Datia', notes: 'Chandela & Bundela architecture (Khajuraho, Orchha), hearty wheat and lentil cuisine.' },
      { name: 'Baghelkhand', hqCities: 'Rewa, Satna, Singrauli, Shahdol, Umaria', notes: 'Vindhya forests, Bandhavgarh tiger habitat, white tigers and mineral/power hubs.' },
      { name: 'Mahakoshal', hqCities: 'Jabalpur, Chhindwara, Mandla, Balaghat, Seoni', notes: 'Marble Rocks at Bhedaghat, Satpura hills, Kanha & Pench wildlife corridors.' },
      { name: 'Nimar', hqCities: 'Khargone, Khandwa, Barwani, Burhanpur', notes: 'Maheshwar & Omkareshwar on the Narmada, handloom sarees and regional vegetarian food.' },
      { name: 'Chambal & Central MP', hqCities: 'Gwalior, Morena, Bhind, Sheopur, Bhopal, Raisen, Vidisha', notes: 'Gwalior Fort, Kuno National Park, Bhopal lakes, Sanchi & Bhimbetka UNESCO heritage.' }
    ],
    climate: 'Tropical monsoon climate: very hot summers, main rainfall during the monsoon, and cooler winters. October to March is generally the most comfortable season for sightseeing; intense summer heat and heavy monsoon rain can affect roads, forest access, and outdoor trips.',
    transport: {
      rail: 'Key rail hubs connecting across India include Bhopal, Indore, Jabalpur, Gwalior, Ujjain, Satna, and Katni (verify live schedules on official Indian Railways portals).',
      air: 'Major commercial hubs at Indore (IDR), Bhopal (BHO), Jabalpur (JLR), Gwalior (GWL), and Khajuraho (HJR), plus regional UDAN connections such as Rewa (REW), Datia (DPP), and Satna (TNI) where flight frequencies vary.',
      road: 'Interstate corridors (NH-44, NH-46, NH-47, NH-52) link heritage and wildlife circuits; distances between parks, temples, and cities can be long — confirm local road conditions and transfer times.'
    },
    history: [
      { era: 'Ancient & Buddhist Heritage', detail: 'Ancient Avanti, Ashokan monuments at Sanchi (UNESCO), prehistoric Bhimbetka rock shelters (UNESCO), and classical sculptural traditions.' },
      { era: 'Medieval Kingdoms & Sultanate–Mughal Eras', detail: 'Chandela temples at Khajuraho (UNESCO), Paramara and Bundela centres, Mandu Sultanate monuments, and Mughal-era architecture in Burhanpur and Chanderi.' },
      { era: 'Princely States & 1956 Statehood', detail: 'Formed in 1956 by uniting Madhya Bharat, Vindhya Pradesh, Bhopal State, and Mahakoshal; later reorganized (including 2000 Chhattisgarh bifurcation and recent district additions up to 55 districts).' }
    ],
    principalDestinationsNote: 'Principal tourism experiences include Khajuraho, Sanchi, Bhimbetka, Gwalior, Orchha, Mandu, Maheshwar, Ujjain, Omkareshwar, Amarkantak, and Pachmarhi, plus wildlife parks Kanha, Bandhavgarh, Pench, Panna, Satpura, Sanjay-Dubri, and Kuno.',
    sources: [
      { label: 'CAG State Profile (2024–25 Audit Report)', url: 'https://www.digitalreports.cag.gov.in/sfar/madhyapradesh/chapter/1' },
      { label: 'Government of MP District Portal (mpdistricts.nic.in)', url: 'https://mpdistricts.nic.in/' },
      { label: 'MP Tourism Official Destination Guide', url: 'https://www.mptourism.co/destinations/' },
      { label: 'MP Government Official Portal (mp.gov.in)', url: 'https://mp.gov.in/' }
    ]
  },

  specialHqBySlug: {
    'singrauli': 'Waidhan',
    'agar-malwa': 'Agar'
  },

  districtBriefHighlights: {
    'agar-malwa': 'Malwa-region temples and rural heritage',
    'alirajpur': 'Bhil culture, tribal art and landscapes',
    'anuppur': 'Amarkantak, the Narmada’s source, is in the district',
    'ashoknagar': 'Chanderi handloom and historic town',
    'balaghat': 'Forests, lakes and Kanha-region wildlife access',
    'barwani': 'Narmada valley and tribal culture',
    'betul': 'Satpura landscapes and forested highlands',
    'bhind': 'Chambal region and ravine landscapes',
    'bhopal': 'State capital, lakes, museums and heritage',
    'burhanpur': 'Mughal-era monuments and historic textile trade',
    'chhatarpur': 'Khajuraho temples and Panna access',
    'chhindwara': 'Satpura foothills and tribal heritage',
    'damoh': 'Kundalpur Jain pilgrimage site and historic region',
    'datia': 'Datia Palace and Pitambara Peeth',
    'dewas': 'Chamunda Tekri and Malwa industrial centre',
    'dhar': 'Mandu, forts and medieval architecture',
    'dindori': 'Tribal communities and Narmada landscapes',
    'guna': 'Malwa–Chambal transition and road connections',
    'gwalior': 'Fort, palaces and classical music heritage',
    'harda': 'Narmada region and agricultural landscapes',
    'indore': 'Food, markets, Rajwada and nearby heritage sites',
    'jabalpur': 'Marble Rocks, Bhedaghat and regional transport hub',
    'jhabua': 'Bhil culture, crafts and Bhagoria festival',
    'katni': 'Rail junction and access toward wildlife destinations',
    'khandwa': 'Omkareshwar pilgrimage access and Narmada region',
    'khargone': 'Maheshwar, Narmada ghats and handloom',
    'maihar': 'Sharda Devi temple and music tradition',
    'mandla': 'Kanha National Park region and Narmada',
    'mandsaur': 'Pashupatinath temple and historic Malwa',
    'mauganj': 'Vindhya region; district formed from Rewa area',
    'morena': 'Chambal ravines and Bateshwar temple complex',
    'narmadapuram': 'Narmada ghats and Satpura access',
    'narsinghpur': 'Narmada valley and agricultural belt',
    'neemuch': 'Malwa heritage and agricultural trade',
    'niwari': 'Orchha temples, palaces and riverfront',
    'pandhurna': 'Satpura region and local tribal culture',
    'panna': 'Panna Tiger Reserve and diamond heritage',
    'raisen': 'Sanchi and Raisen Fort',
    'rajgarh': 'Malwa plateau and rural heritage',
    'ratlam': 'Malwa food and rail connections',
    'rewa': 'White tigers, forts and Vindhya landscapes',
    'sagar': 'University town and Bundelkhand heritage',
    'satna': 'Chitrakoot access and Vindhya religious sites',
    'sehore': 'Malwa farming region and nearby Bhopal',
    'seoni': 'Pench landscape and forest tourism',
    'shahdol': 'Forests, tribal heritage and eastern MP rail links',
    'shajapur': 'Malwa region and historic town',
    'sheopur': 'Kuno National Park and cheetah conservation landscape',
    'shivpuri': 'National park, lakes and Scindia-era heritage',
    'sidhi': 'Eastern Vindhya forests and waterfalls',
    'singrauli': 'Major coal and power region',
    'tikamgarh': 'Bundelkhand forts and temple heritage',
    'ujjain': 'Mahakaleshwar Jyotirlinga and historic riverfront',
    'umaria': 'Bandhavgarh National Park',
    'vidisha': 'Sanchi access and ancient Buddhist heritage'
  },

  systemsSummary: {
    lastUpdated: '10 December 2026',
    intro: 'Verified comparable state-level totals for Madhya Pradesh. Figures use different reporting years and statutory definitions, so they must not be added together as if they described one single-year inventory.',
    rows: [
      {
        category: 'Schools (All Management)',
        reportingYear: 'UDISE+ 2025–26 (prior 2023–24: 123,412)',
        totalState: '119,694',
        government: 'See Government schools row (2024–25 series: 92,250)',
        private: 'Not derived by subtraction (2025–26 total vs 2024–25 govt series use different reporting years)',
        definition: 'All recognized schools reported for Madhya Pradesh in UDISE+ 2025–26.',
        sourceName: 'PIB (UDISE+ 2025–26) & UDISE+ 2023–24',
        sourceUrl: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2291272&lang=2&reg=48'
      },
      {
        category: 'Government Schools',
        reportingYear: '2024–25',
        totalState: '92,250 (Government-managed)',
        government: '92,250 government-managed schools',
        private: 'Not included in this series (check UDISE+ live portal for private unaided/aided counts)',
        definition: 'Government-managed schools reported in the 2024–25 central school-education series.',
        sourceName: 'Dept. of School Education & Literacy (PDF)',
        sourceUrl: 'https://www.dsel-education.gov.in/static/uploads/2026/05/66aa6607c7f0c80bafcc41e1828f1829.pdf'
      },
      {
        category: 'Higher Education Institutions (AISHE)',
        reportingYear: 'AISHE 2021–22 (plus Parliamentary series)',
        totalState: '3,220 institutions',
        government: 'Not split cleanly across all 55 districts here — check live AISHE register',
        private: 'Not split cleanly across all 55 districts here — check live AISHE register',
        definition: 'All higher education institutions registered in AISHE 2021–22 (universities/university-level institutions + colleges + standalone institutions). Does NOT mean 3,220 colleges alone; separate parliamentary AISHE tables cite 2,610 university-level entries / 2,260 colleges for that series and are not interchangeable.',
        sourceName: 'Ministry of Education AISHE Annexure',
        sourceUrl: 'https://www.education.gov.in/sites/upload_files/mhrd/files/parliament_annexure_en/lsuq_4.pdf'
      },
      {
        category: 'Medical Colleges (MBBS)',
        reportingYear: '2026–27 NMC Seat Matrix (as at 18 September 2026)',
        totalState: '34 MBBS colleges (excluding Institutes of National Importance)',
        government: '20 government MBBS colleges',
        private: '14 private MBBS colleges',
        definition: 'NMC seat matrix college count for AY 2026–27, excluding INIs such as AIIMS Bhopal. Earlier Lok Sabha 2024–25 count was 31 (18 government, 13 private); check the live NMC register for later changes.',
        sourceName: 'National Medical Commission (NMC) Seat Matrix PDF',
        sourceUrl: 'https://nmc.org.in/whats-new/download/1870'
      },
      {
        category: 'Public Health Facilities',
        reportingYear: '2024–25 (MP Economic Survey)',
        totalState: '12,259 public facilities',
        government: '52 District Hospitals + 161 Civil Hospitals + 348 CHCs + 1,442 PHCs + 10,256 Sub-Health Centres',
        private: 'Not available (public survey excludes private hospitals, nursing homes, and clinics)',
        definition: 'Public Health & Family Welfare facilities only. Definitions vary by register: one list counts bedded inpatient hospitals while another includes outpatient clinics/dispensaries.',
        sourceName: 'MP Economic Survey 2024–25 Health Chapter',
        sourceUrl: 'https://www.scribd.com/document/872953525/Madhya-Pradesh-Economic-Survey-2024-25-English'
      },
      {
        category: 'District-Level Govt/Private & Engineering Totals',
        reportingYear: 'Live Statutory Registers',
        totalState: 'Not reliably available in one single static table',
        government: 'Check UDISE+, AISHE, AICTE & NMC',
        private: 'Check UDISE+, AISHE, AICTE & NMC',
        definition: 'No single current public source establishes comparable district-by-district Govt & Private totals across all 5 categories, nor a single complete current count of engineering colleges across MP.',
        sourceName: 'AICTE / NMC / AISHE / UDISE+ Live Portals',
        sourceUrl: 'https://www.aicte-india.org/'
      }
    ],
    primaryRegisters: [
      { label: 'UDISE+ School Portal', url: 'https://udiseplus.gov.in/' },
      { label: 'AISHE Higher Education Portal', url: 'https://aishe.gov.in/' },
      { label: 'AICTE Official Portal', url: 'https://www.aicte-india.org/' },
      { label: 'NMC Medical Register', url: 'https://www.nmc.org.in/' },
      { label: 'AISHE State-wise Table (RSUQ 671)', url: 'https://www.education.gov.in/sites/upload_files/mhrd/files/parliament_annexure_en/rsuq_671.pdf' },
      { label: 'UDISE+ 2023–24 Booklet PDF', url: 'https://dashboard.udiseplus.gov.in/report-new-v.5-demo2025/static/media/UDISE%2B2023_24_Booklet_nep.f2ab818294eb169c0adc.pdf' }
    ],
    notAvailableNote: 'I could not verify a single, current public source giving comparable district-by-district government and private totals for schools, colleges, universities, engineering colleges, and hospitals, nor does state summary data establish a complete current statewide count of engineering colleges. Always check live UDISE+, AISHE, AICTE, NMC, and state health registers alongside the reporting year and definition used.',
    whyCountsDiffer: [
      {
        title: '1. Different Reporting Years Cannot Be Subtracted',
        text: 'UDISE+ reports 119,694 total schools in 2025–26 (and 123,412 in 2023–24), while a separate central series reports 92,250 government schools in 2024–25 — subtracting across mismatched years would distort private school totals.'
      },
      {
        title: '2. AISHE Institutions ≠ Colleges',
        text: 'AISHE’s 3,220 figure (2021–22) combines universities, affiliated colleges, and standalone diploma/nursing institutes. Separate parliamentary tables citing 2,610 university-level entries vs 2,260 colleges track distinct reporting/response series.'
      },
      {
        title: '3. MBBS Colleges vs. All Health Training',
        text: 'The NMC seat matrix for AY 2026–27 (34 colleges: 20 government, 14 private) excludes Institutes of National Importance such as AIIMS Bhopal and covers MBBS only. The earlier 2024–25 Lok Sabha count was 31 (18 government, 13 private).'
      },
      {
        title: '4. Public Facilities vs. Private Healthcare Registers',
        text: 'The 2024–25 MP Economic Survey counts 12,259 public facilities (52 DH, 161 CH, 348 CHC, 1,442 PHC, 10,256 sub-health centres) but does not tally private hospitals or clinics; definitions of “hospital” also vary across registers.'
      }
    ]
  },

  districtMedicalDirectory: {
    reportingYear: 'NMC MBBS Seat Matrix AY 2026–27 (as at 18 September 2026; 34 colleges, excludes INIs)',
    sourceName: 'National Medical Commission Seat Matrix',
    sourceUrl: 'https://nmc.org.in/whats-new/download/1870',
    byDistrict: {
      'bhopal': { govt: 1, private: 6, govtNames: ['Gandhi Medical College (GMC), Bhopal'], privateNames: ['Chirayu Medical College', 'LN Medical College', 'People’s College of Medical Sciences', 'Mahaveer Institute of Medical Sciences', 'Ram Krishna Medical College', 'RKDF Medical College'] },
      'indore': { govt: 2, private: 3, govtNames: ['MGM Medical College, Indore', 'ESIC Medical College & Hospital, Indore'], privateNames: ['Sri Aurobindo Institute of Medical Sciences (SAIMS)', 'Index Medical College', 'LNCT Medical College'] },
      'jabalpur': { govt: 1, private: 1, govtNames: ['NSCB Medical College, Jabalpur'], privateNames: ['Sukh Sagar Medical College & Hospital'] },
      'gwalior': { govt: 1, private: 0, govtNames: ['Gajra Raja Medical College, Gwalior'], privateNames: [] },
      'rewa': { govt: 1, private: 0, govtNames: ['Shyam Shah Medical College, Rewa'], privateNames: [] },
      'sagar': { govt: 1, private: 0, govtNames: ['Bundelkhand Medical College, Sagar'], privateNames: [] },
      'ujjain': { govt: 0, private: 1, govtNames: [], privateNames: ['R.D. Gardi Medical College (RDGMC), Ujjain'] },
      'dewas': { govt: 0, private: 1, govtNames: [], privateNames: ['Amaltas Institute of Medical Sciences, Dewas'] },
      'sehore': { govt: 0, private: 2, govtNames: [], privateNames: ['Mansarovar Medical College and MGU Hospital', 'School of Medical Sciences, Sri Satya Sai University of Technology and Medical Sciences'] },
      'ratlam': { govt: 1, private: 0, govtNames: ['Dr. Laxminarayan Pandey Govt Medical College, Ratlam'], privateNames: [] },
      'khandwa': { govt: 1, private: 0, govtNames: ['Govt Medical College, Khandwa'], privateNames: [] },
      'shahdol': { govt: 1, private: 0, govtNames: ['Govt Medical College, Shahdol'], privateNames: [] },
      'shivpuri': { govt: 1, private: 0, govtNames: ['Govt Medical College, Shivpuri'], privateNames: [] },
      'datia': { govt: 1, private: 0, govtNames: ['Govt Medical College, Datia'], privateNames: [] },
      'vidisha': { govt: 1, private: 0, govtNames: ['Atal Bihari Vajpayee Govt Medical College, Vidisha'], privateNames: [] },
      'chhindwara': { govt: 1, private: 0, govtNames: ['Govt Medical College, Chhindwara'], privateNames: [] },
      'satna': { govt: 1, private: 0, govtNames: ['Govt Medical College, Satna'], privateNames: [] },
      'neemuch': { govt: 1, private: 0, govtNames: ['Virendra Kumar Sakhlecha Govt Medical College, Neemuch'], privateNames: [] },
      'mandsaur': { govt: 1, private: 0, govtNames: ['Sundarlal Patwa Govt Medical College, Mandsaur'], privateNames: [] },
      'seoni': { govt: 1, private: 0, govtNames: ['Govt Medical College, Seoni'], privateNames: [] },
      'sheopur': { govt: 1, private: 0, govtNames: ['Govt Medical College, Sheopur'], privateNames: [] },
      'singrauli': { govt: 1, private: 0, govtNames: ['Govt Medical College, Singrauli'], privateNames: [] }
    }
  },

  travelGuide: {
    lastUpdated: '10 December 2026',
    culinaryGuideUrl: 'https://www.mptourism.com/culinary-journey-through-madhya-pradesh.html',
    lodgingAndRatingAdvice: 'Do not rely on blanket “best”, “average”, or “low-rated” labels. Check the property’s live listing on Google Maps or your booking platform, note the platform, rating score, number of reviews, date checked, and recent written feedback. Near wildlife parks (Kanha, Bandhavgarh, Pench, Panna, Satpura), book based on exact entry gate and transfer time rather than “near the park” marketing.',
    localDishes: [
      { dish: 'Poha–Jalebi & Indori Sev', foundIn: 'Indore food markets, Ujjain, Bhopal, Malwa', notes: 'Signature morning breakfast highlighted in MP Tourism’s culinary guide, paired with jeeravan spice and crispy sev.' },
      { dish: 'Dal–Bafla & Laddu', foundIn: 'Malwa & Central MP (Indore, Ujjain, Bhopal, Dhar, Mandu)', notes: 'Boiled-then-roasted wheat dumplings served with ghee, spiced dal, and churma laddu.' },
      { dish: 'Bhutte ka Kees & Garadu', foundIn: 'Indore (Sarafa Bazaar, Chappan Dukan) & Malwa markets', notes: 'Grated spiced corn sautéed in milk/ghee (Bhutte ka Kees) and winter-favorite fried yam (Garadu).' },
      { dish: 'Narmada Valley Regional & Pilgrim Meals', foundIn: 'Maheshwar & Omkareshwar (Nimar region)', notes: 'Traditional regional vegetarian meals and temple-town thalis along the Narmada riverfront.' },
      { dish: 'Bundelkhandi Wheat & Lentil Meals', foundIn: 'Sagar, Orchha, Khajuraho, Tikamgarh, Chhatarpur', notes: 'Hearty rustic wheat, millet, and lentil preparations suited to Bundelkhand winters.' },
      { dish: 'Tribal Forest & Millet Preparations', foundIn: 'Alirajpur, Jhabua, Dindori, Mandla & Satpura belt', notes: 'Traditional maize, kodon-kutki millets, mahua recipes, and local seasonal forest ingredients.' }
    ],
    festivals: [
      { name: 'Khajuraho Dance Festival', where: 'Khajuraho (Chhatarpur)', when: 'February', details: 'Classical Indian dance performances set beside the UNESCO Western Group of Temples.', sourceUrl: 'https://www.mptourism.co/destinations/' },
      { name: 'Tansen Samaroh', where: 'Gwalior', when: 'December', details: 'Historic Hindustani classical music festival honoring Miyan Tansen.', sourceUrl: 'https://www.mptourism.co/destinations/' },
      { name: 'Bhagoria Haat Festival', where: 'Jhabua & Alirajpur', when: 'Pre-Holi (Feb–Mar)', details: 'Vibrant Bhil and Bhilala harvest markets featuring traditional music and attire.', sourceUrl: 'https://www.mptourism.co/destinations/' },
      { name: 'Lokrang Festival', where: 'Bhopal', when: 'January 26–30', details: 'State showcase of tribal & folk dances, crafts, and regional music.', sourceUrl: 'https://mptribalmuseum.com/' },
      { name: 'Mandu Utsav & Nimar Utsav', where: 'Mandu (Dhar) & Maheshwar (Khargone)', when: 'Winter Season', details: 'Heritage trails at Mandu and Narmada riverfront concerts & crafts at Maheshwar.', sourceUrl: 'https://www.mptourism.co/destinations/' },
      { name: 'Mahashivratri & Simhastha', where: 'Ujjain & Omkareshwar', when: 'Annual (Feb–Mar)', details: 'Major pilgrimage gatherings along the Shipra and Narmada rivers.', sourceUrl: 'https://www.shrimahakaleshwar.com/' }
    ],
    craftsAndShopping: [
      { craft: 'Chanderi Silk & Cotton Handloom', origin: 'Chanderi (Ashoknagar)', whereToBuy: 'Weaver cooperatives in Chanderi; Mrignayani Emporiums' },
      { craft: 'Maheshwari Handloom Sarees', origin: 'Maheshwar (Khargone)', whereToBuy: 'Rehwa Society & weaver clusters near Maheshwar ghats' },
      { craft: 'Bagh Hand-Block Prints', origin: 'Bagh (Dhar)', whereToBuy: 'Artisan workshops in Dhar & official state emporiums' },
      { craft: 'Gond Tribal Art & Bhil Pithora', origin: 'Dindori, Alirajpur & Bhopal', whereToBuy: 'MP Tribal Museum shop (Bhopal) & artisan cooperatives' },
      { craft: 'Bell Metal / Dhokra Craft', origin: 'Betul & Tikamgarh', whereToBuy: 'State craft fairs & Mrignayani Emporiums' },
      { craft: 'Food Bazaars & City Markets', origin: 'Indore & Bhopal', whereToBuy: 'Sarafa Bazaar & Chappan Dukan (Indore); Chowk Bazaar & New Market (Bhopal)' }
    ],
    safetyAndAccessibility: [
      'Emergency Contacts: Dial 112 (pan-India emergency response) and 108 for ambulance service where available; confirm local coverage in remote rural or forest belts.',
      'Wildlife Permits & Gate Proximity: Book Kanha, Bandhavgarh, Pench, Panna, Satpura & Sanjay-Dubri safaris through official portals (forest.mponline.gov.in), match accommodation to your exact entry gate, check seasonal opening dates, and follow guide rules — wildlife sightings are never guaranteed.',
      'Accessibility & Long Distances: Rail/road hubs like Bhopal, Indore, Jabalpur, Gwalior, Ujjain, Satna, and Katni streamline transit, though inter-park distances can be long. Confirm wheelchair ramps, meal plans, and cancellation policies directly with properties before arrival.',
      'Seasonal Safety: October–March is best for city and heritage travel. During April–June summer heat, plan outdoor tours early morning; during July–September monsoon, verify road access and waterfall/river flood advisories.'
    ],
    itineraries: [
      {
        title: 'Heritage Circuit (7–9 Days)',
        route: 'Bhopal & Sanchi → Bhimbetka → Ujjain → Indore & Mandu → Maheshwar',
        highlights: 'Combines Bhopal lakes & museums, Sanchi & Bhimbetka UNESCO heritage, Ujjain’s Mahakaleshwar riverfront, Indore’s food markets, Mandu medieval forts, and Maheshwar’s Narmada ghats.'
      },
      {
        title: 'Wildlife Circuit (7–10 Days)',
        route: 'Jabalpur & Bhedaghat → Kanha → Bandhavgarh (or separate Pench / Satpura / Panna trip)',
        highlights: 'Focuses on Bhedaghat Marble Rocks plus unhurried multi-safari stays near chosen park entry gates. Avoid cramming every reserve into one short trip.'
      },
      {
        title: 'Malwa & Nimar Short Loop (3–4 Days)',
        route: 'Indore → Ujjain → Mandu → Maheshwar',
        highlights: 'Compact western MP cultural, heritage, and culinary loop accessible from Indore rail/airport hub.'
      },
      {
        title: 'Bundelkhand Heritage Trail (4–5 Days)',
        route: 'Gwalior → Orchha (Niwari) → Khajuraho → Panna',
        highlights: 'Gwalior Fort and classical music heritage paired with Orchha riverfront temples, Khajuraho UNESCO monuments, and Panna landscape.'
      }
    ],
    seasonalAdvice: [
      { season: 'October to March (Winter / Peak)', advice: 'Most comfortable temperatures across MP for forts, UNESCO sites, cultural festivals, and open wildlife core zones.' },
      { season: 'April to June (Summer)', advice: 'Very hot plains; requires heat precautions, hydration, and flexible early-morning/evening outdoor itineraries.' },
      { season: 'July to September (Monsoon)', advice: 'Main rainfall period bringing lush greenery and full waterfalls, though heavy rain may disrupt roads and core tiger park zones.' }
    ]
  }
};
