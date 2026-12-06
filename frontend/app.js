(function () {
  'use strict';

  const DATA = window.MP_DATA || {};
  const LAST_UPDATED_GLOBAL = '6 दिसंबर 2026';
  const FAV_STORAGE_KEY = 'apna_mp_favorites_v1';
  const LANG_STORAGE_KEY = 'apna_mp_lang_v1';
  const THEME_STORAGE_KEY = 'apna_mp_theme_v1';
  const FEEDBACK_STORAGE_KEY = 'apna_mp_feedback_v1';
  const ROAD_REPORTS_STORAGE_KEY = 'apna_mp_road_reports_v1';
  const GMAPS_KEY_STORAGE_KEY = 'apna_mp_gmaps_key_v1';
  const SUPABASE_URL_STORAGE_KEY = 'apna_mp_supabase_url_v1';

  const THEMES = [
    { id: 'malwa', label: 'मालवा केसरिया' },
    { id: 'chanderi', label: 'चंदेरी नील' },
    { id: 'mahakal', label: 'महाकाल संध्या' }
  ];

  function loadGmapsKey() {
    try {
      return localStorage.getItem(GMAPS_KEY_STORAGE_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function loadSupabaseUrlOverride() {
    try {
      return localStorage.getItem(SUPABASE_URL_STORAGE_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  // Application state
  const state = {
    theme: loadTheme(),
    lang: loadLang(),
    langModalGroup: 'all',
    gmapsApiKey: loadGmapsKey(),
    gmapsKeyPanelOpen: false,
    gmapsPhotoCache: {},
    supabaseUrlOverride: loadSupabaseUrlOverride(),
    supabaseStatus: 'idle',
    supabaseError: '',
    favorites: loadFavorites(),
    feedbackHistory: loadFeedbackHistory(),
    roadReports: loadRoadReports(),
    roadDraft: {
      photoDataUrl: '',
      photoName: '',
      districtSlug: 'indore',
      manualAddress: '',
      locationMode: 'both', // 'manual' | 'pin' | 'both'
      pinLat: 22.7196,
      pinLng: 75.8577,
      pinPlaced: false,
      issueType: 'बड़े गड्ढे (Potholes)',
      description: '',
      reporterName: '',
      step: 'form' // 'form' | 'submitted'
    },
    feedbackDraft: {
      rating: 0,
      category: '',
      liked: [],
      improve: [],
      comments: '',
      visitorName: '',
      step: 'edit' // 'edit' | 'review' | 'submitted'
    },
    selectedMapCityId: 'indore',
    selectedMapDistrictSlug: 'indore',
    googleMapQuery: 'Madhya Pradesh, India',
    mapZoom: 1,
    homeDistrictDivision: 'all',
    homeDistrictQuery: '',
    indoreFoodTab: 'all', // 'all' | 'morning' | 'afternoon' | 'evening'
    districtPlaceFinder: {
      slug: '',
      category: 'all',
      subFilter: 'all',
      query: '',
      sort: 'rating_desc'
    },
    dailyEnvCache: {},
    placesFilter: {
      category: 'all',
      city: 'all',
      query: '',
      sort: 'rating_desc'
    },
    hospitalsFilter: {
      city: 'all',
      type: 'all',
      query: '',
      sort: 'rating_desc'
    },
    educationFilter: {
      category: 'all',
      city: 'all',
      query: '',
      sort: 'rating_desc'
    },
    districtsFilter: {
      division: 'all',
      query: ''
    }
  };

  function loadFeedbackHistory() {
    try {
      const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveFeedbackHistory() {
    try {
      localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(state.feedbackHistory));
    } catch (e) {
      // ignore
    }
  }

  function loadRoadReports() {
    try {
      const raw = localStorage.getItem(ROAD_REPORTS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveRoadReports() {
    try {
      localStorage.setItem(ROAD_REPORTS_STORAGE_KEY, JSON.stringify(state.roadReports));
    } catch (e) {
      // ignore storage quota errors
    }
  }

  let cachedSupabaseClient = null;
  let cachedSupabaseKeySignature = '';

  function getSupabaseConfig() {
    const fileCfg = window.MP_SUPABASE_CONFIG || {};
    const rawUrl = (fileCfg.url || state.supabaseUrlOverride || '').trim().replace(/\/+$/, '');
    const key = (fileCfg.publishableKey || '').trim();
    return { url: rawUrl, publishableKey: key, fromFileConfig: Boolean((fileCfg.url || '').trim()) };
  }

  function getSupabaseClient() {
    const cfg = getSupabaseConfig();
    if (!cfg.url || !cfg.publishableKey) return null;
    const sig = cfg.url + '|' + cfg.publishableKey;
    if (cachedSupabaseClient && cachedSupabaseKeySignature === sig) {
      return cachedSupabaseClient;
    }
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      cachedSupabaseClient = window.supabase.createClient(cfg.url, cfg.publishableKey, {
        auth: { persistSession: false, autoRefreshToken: false }
      });
      cachedSupabaseKeySignature = sig;
      return cachedSupabaseClient;
    }
    return null;
  }

  function sbRestFetch(table, method, payload, queryString) {
    const cfg = getSupabaseConfig();
    if (!cfg.url || !cfg.publishableKey) {
      return Promise.reject(new Error('Supabase Project URL not configured'));
    }
    const endpoint = cfg.url + '/rest/v1/' + table + (queryString ? '?' + queryString : '');
    const headers = {
      apikey: cfg.publishableKey,
      'Content-Type': 'application/json'
    };
    if (method === 'POST') {
      headers.Prefer = 'return=representation';
    }
    return fetch(endpoint, {
      method: method || 'GET',
      headers: headers,
      body: payload ? JSON.stringify(payload) : undefined
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (t) {
          throw new Error(t || ('HTTP ' + res.status));
        });
      }
      return res.json();
    });
  }

  function syncFromSupabase() {
    const cfg = getSupabaseConfig();
    if (!cfg.url || !cfg.publishableKey) {
      state.supabaseStatus = 'needs_url';
      state.supabaseError = '';
      return Promise.resolve(false);
    }
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cfg.url)) {
      state.supabaseStatus = 'error';
      state.supabaseError = 'सही Project URL दर्ज करें (जैसे https://xyzcompany.supabase.co)';
      return Promise.resolve(false);
    }
    state.supabaseStatus = 'connecting';
    state.supabaseError = '';
    const client = getSupabaseClient();
    const roadPromise = client
      ? client.from('road_reports').select('*').order('created_at', { ascending: false }).limit(30).then(function (r) {
          if (r.error) throw r.error;
          return r.data || [];
        })
      : sbRestFetch('road_reports', 'GET', null, 'select=*&order=created_at.desc&limit=30');
    const fbPromise = client
      ? client.from('feedback_entries').select('*').order('created_at', { ascending: false }).limit(30).then(function (r) {
          if (r.error) throw r.error;
          return r.data || [];
        })
      : sbRestFetch('feedback_entries', 'GET', null, 'select=*&order=created_at.desc&limit=30');

    return Promise.all([roadPromise, fbPromise])
      .then(function (results) {
        const roadRows = results[0] || [];
        const fbRows = results[1] || [];
        state.roadReports = roadRows.map(function (row) {
          return {
            id: row.id,
            photoDataUrl: row.photo_data_url || '',
            districtSlug: row.district_slug,
            districtName: row.district_name,
            manualAddress: row.manual_address || '',
            pinLat: typeof row.pin_lat === 'number' ? row.pin_lat : 22.7196,
            pinLng: typeof row.pin_lng === 'number' ? row.pin_lng : 75.8577,
            pinPlaced: Boolean(row.pin_placed),
            issueType: row.issue_type,
            description: row.description,
            reporterName: row.reporter_name || '',
            date: row.date_label || ''
          };
        });
        saveRoadReports();
        state.feedbackHistory = fbRows.map(function (row) {
          return {
            id: row.id,
            rating: row.rating,
            category: row.category || '',
            liked: Array.isArray(row.liked) ? row.liked : [],
            improve: Array.isArray(row.improve) ? row.improve : [],
            comments: row.comments || '',
            visitorName: row.visitor_name || '',
            date: row.date_label || ''
          };
        });
        saveFeedbackHistory();
        state.supabaseStatus = 'connected';
        const route = getCurrentRoute().page;
        if (route === 'road-report' || route === 'feedback') {
          render(false);
        }
        return true;
      })
      .catch(function (err) {
        state.supabaseStatus = 'error';
        state.supabaseError = (err && err.message) ? err.message : 'Supabase कनेक्शन विफल';
        const route = getCurrentRoute().page;
        if (route === 'road-report' || route === 'feedback') {
          render(false);
        }
        return false;
      });
  }

  function pushRoadReportToSupabase(entry) {
    const cfg = getSupabaseConfig();
    if (!cfg.url || !cfg.publishableKey) return Promise.resolve(false);
    const row = {
      id: entry.id,
      photo_data_url: entry.photoDataUrl || '',
      district_slug: entry.districtSlug,
      district_name: entry.districtName,
      manual_address: entry.manualAddress || '',
      pin_lat: entry.pinLat,
      pin_lng: entry.pinLng,
      pin_placed: Boolean(entry.pinPlaced),
      issue_type: entry.issueType,
      description: entry.description,
      reporter_name: entry.reporterName || '',
      date_label: entry.date
    };
    const client = getSupabaseClient();
    const req = client
      ? client.from('road_reports').insert([row]).then(function (r) {
          if (r.error) throw r.error;
          return r.data;
        })
      : sbRestFetch('road_reports', 'POST', row);
    return req
      .then(function () {
        state.supabaseStatus = 'connected';
        showToast('सड़क रिपोर्ट Supabase क्लाउड पर भी सेव हुई ☁️');
        return true;
      })
      .catch(function (err) {
        state.supabaseStatus = 'error';
        state.supabaseError = (err && err.message) ? err.message : 'सेव करने में त्रुटि';
        return false;
      });
  }

  function pushFeedbackToSupabase(entry) {
    const cfg = getSupabaseConfig();
    if (!cfg.url || !cfg.publishableKey) return Promise.resolve(false);
    const row = {
      rating: entry.rating,
      category: entry.category || '',
      liked: Array.isArray(entry.liked) ? entry.liked : [],
      improve: Array.isArray(entry.improve) ? entry.improve : [],
      comments: entry.comments || '',
      visitor_name: entry.visitorName || '',
      date_label: entry.date
    };
    const client = getSupabaseClient();
    const req = client
      ? client.from('feedback_entries').insert([row]).then(function (r) {
          if (r.error) throw r.error;
          return r.data;
        })
      : sbRestFetch('feedback_entries', 'POST', row);
    return req
      .then(function () {
        state.supabaseStatus = 'connected';
        showToast('फ़ीडबैक Supabase क्लाउड पर भी सेव हुआ ☁️');
        return true;
      })
      .catch(function (err) {
        state.supabaseStatus = 'error';
        state.supabaseError = (err && err.message) ? err.message : 'सेव करने में त्रुटि';
        return false;
      });
  }

  function renderSupabaseStatusBanner() {
    const cfg = getSupabaseConfig();
    const keyHint = cfg.publishableKey
      ? cfg.publishableKey.slice(0, 22) + '…'
      : 'सेट नहीं है';
    if (state.supabaseStatus === 'connected') {
      return (
        '<div class="notice-box" style="background:var(--emerald-light);border-color:#9CD6C8;margin-bottom:14px;">' +
        '<span>☁️</span>' +
        '<div><strong>Supabase क्लाउड सिंक सक्रिय:</strong> सभी सड़क रिपोर्ट्स व सुझाव आपके Supabase प्रोजेक्ट से लाइव जुड़े हैं (' +
        escapeHtml(cfg.url) +
        ')।</div>' +
        '</div>'
      );
    }
    if (state.supabaseStatus === 'error') {
      return (
        '<div class="notice-box notice-warn" style="margin-bottom:14px;">' +
        '<span>⚠️</span>' +
        '<div style="flex:1;"><strong>Supabase सिंक नोट:</strong> ' +
        escapeHtml(state.supabaseError || 'डेटाबेस से जुड़ नहीं सका') +
        ' (सुनिश्चित करें कि <code>backend/supabase/schema.sql</code> चलाया गया है)। अभी डेटा स्थानीय ब्राउज़र में सुरक्षित है। ' +
        '<button type="button" class="btn btn-outline btn-sm" id="supabase-retry-btn" style="margin-left:6px;">पुनः प्रयास</button></div>' +
        '</div>'
      );
    }
    if (!cfg.fromFileConfig) {
      return (
        '<div class="notice-box notice-guide" style="margin-bottom:14px;flex-direction:column;align-items:stretch;">' +
        '<div style="display:flex;gap:8px;align-items:flex-start;">' +
        '<span>🔌</span>' +
        '<div><strong>Supabase क्लाउड कनेक्शन तैयार:</strong> Publishable Key (<code>' +
        escapeHtml(keyHint) +
        '</code>) जुड़ चुकी है। लाइव डेटाबेस सिंक के लिए अपना <strong>Supabase Project URL</strong> (Dashboard → Settings → Data API) नीचे टेस्ट करें या <code>data/supabase-config.js</code> में सेव करके डिप्लॉय करें:</div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">' +
        '<input type="url" id="supabase-url-input" class="input-control" style="flex:1 1 260px;" placeholder="https://your-project-ref.supabase.co" value="' +
        escapeHtml(state.supabaseUrlOverride || '') +
        '" />' +
        '<button type="button" id="supabase-url-save-btn" class="btn btn-primary btn-sm">☁️ URL सेव व कनेक्ट करें</button>' +
        '</div>' +
        '</div>'
      );
    }
    return '';
  }

  function loadTheme() {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) || 'malwa';
    } catch (e) {
      return 'malwa';
    }
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme || 'malwa');
    const tObj = THEMES.find(function (t) { return t.id === state.theme; }) || THEMES[0];
    const lbl = document.getElementById('current-theme-label');
    if (lbl) lbl.textContent = tObj.label;
  }

  function cycleTheme() {
    const idx = THEMES.findIndex(function (t) { return t.id === state.theme; });
    const next = THEMES[(idx + 1) % THEMES.length];
    state.theme = next.id;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, state.theme);
    } catch (e) {
      // ignore
    }
    applyTheme();
    showToast('रंग थीम बदली गई: ' + next.label + ' 🎨');
  }

  function loadLang() {
    try {
      return localStorage.getItem(LANG_STORAGE_KEY) || 'hi';
    } catch (e) {
      return 'hi';
    }
  }

  function getUiText(key) {
    const dict = DATA.uiTranslations || {};
    const active = dict[state.lang] || dict.en || dict.hi || {};
    const fallback = dict.hi || {};
    return active[key] || fallback[key] || '';
  }

  function getLangMeta(code) {
    const list = DATA.languages || [];
    return list.find(function (l) { return l.code === code; }) || list[0] || { code: 'hi', nativeName: 'हिन्दी', nameEn: 'Hindi' };
  }

  function applyHeaderTranslations() {
    const meta = getLangMeta(state.lang);
    document.documentElement.lang = meta.code;

    const currentLangLabel = document.getElementById('current-lang-label');
    if (currentLangLabel) {
      currentLangLabel.textContent = meta.nativeName;
    }

    const brandTitle = document.querySelector('.brand-title');
    if (brandTitle && getUiText('brandTitle')) {
      brandTitle.textContent = getUiText('brandTitle');
    }

    const navMap = {
      home: 'navHome',
      indore: 'navIndore',
      places: 'navPlaces',
      hospitals: 'navHospitals',
      education: 'navEducation',
      districts: 'navDistricts',
      'road-report': 'navRoadReport',
      feedback: 'navFeedback'
    };
    document.querySelectorAll('.main-nav .nav-link[data-route]').forEach(function (el) {
      const key = navMap[el.getAttribute('data-route')];
      if (key && getUiText(key)) {
        el.textContent = getUiText(key);
      }
    });

    const favLabel = document.getElementById('nav-fav-label');
    if (favLabel && getUiText('favLabel')) {
      favLabel.textContent = getUiText('favLabel');
    }
  }

  // ==========================================================
  // Favorites Management (localStorage)
  // ==========================================================
  function loadFavorites() {
    try {
      const raw = localStorage.getItem(FAV_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveFavorites() {
    try {
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(state.favorites));
    } catch (e) {
      // Ignore storage quota issues
    }
    updateFavBadge();
  }

  function isFavorite(id) {
    return state.favorites.some(function (item) {
      return item.id === id;
    });
  }

  function toggleFavorite(item) {
    const idx = state.favorites.findIndex(function (f) {
      return f.id === item.id;
    });
    if (idx >= 0) {
      state.favorites.splice(idx, 1);
      showToast('पसंदीदा सूची से हटाया गया');
    } else {
      state.favorites.push(item);
      showToast('पसंदीदा सूची में सेव किया गया ❤️');
    }
    saveFavorites();
    // Refresh current view buttons cleanly
    updateAllFavButtons();
    if (getCurrentRoute().page === 'favorites') {
      render();
    }
  }

  function updateFavBadge() {
    const badge = document.getElementById('fav-count-badge');
    if (badge) {
      badge.textContent = String(state.favorites.length);
    }
  }

  function updateAllFavButtons() {
    document.querySelectorAll('[data-fav-id]').forEach(function (btn) {
      const id = btn.getAttribute('data-fav-id');
      const saved = isFavorite(id);
      btn.classList.toggle('is-saved', saved);
      btn.innerHTML = saved ? '♥ सेव्ड' : '♡ सेव करें';
      btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
    });
  }

  // ==========================================================
  // Helpers
  // ==========================================================
  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () {
      el.hidden = true;
    }, 2400);
  }

  function favButtonHtml(item) {
    const saved = isFavorite(item.id);
    const payload = escapeHtml(JSON.stringify(item));
    return (
      '<button type="button" class="fav-btn ' +
      (saved ? 'is-saved' : '') +
      '" data-fav-id="' +
      escapeHtml(item.id) +
      '" data-fav-payload="' +
      payload +
      '" aria-pressed="' +
      (saved ? 'true' : 'false') +
      '">' +
      (saved ? '♥ सेव्ड' : '♡ सेव करें') +
      '</button>'
    );
  }

  function renderSourcesBox(sources, lastUpdated, extraVerifyNote) {
    const listHtml = (sources || [])
      .map(function (s) {
        return (
          '<li><a href="' +
          escapeHtml(s.url) +
          '" target="_blank" rel="noopener noreferrer">' +
          escapeHtml(s.label) +
          '</a></li>'
        );
      })
      .join('');

    return (
      '<section class="sources-box" aria-label="स्रोत और अपडेट जानकारी">' +
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center;">' +
      '<h3>📚 आधिकारिक स्रोत व जानकारी अपडेट (Sources & Last Updated)</h3>' +
      '<span class="badge badge-indigo">अंतिम अपडेट: ' +
      escapeHtml(lastUpdated || LAST_UPDATED_GLOBAL) +
      '</span>' +
      '</div>' +
      (extraVerifyNote
        ? '<div class="notice-box notice-verify mt-2" style="margin-bottom:10px;">' +
        '<span>⚠️</span><div><strong>पारदर्शिता सूचना:</strong> ' +
        escapeHtml(extraVerifyNote) +
        '</div></div>'
        : '') +
      '<ul class="sources-list">' +
      listHtml +
      '</ul>' +
      '</section>'
    );
  }

  // ==========================================================
  // Router
  // ==========================================================
  function getCurrentRoute() {
    const raw = (window.location.hash || '#home').replace(/^#/, '');
    const parts = raw.split('?');
    const path = parts[0] || 'home';
    const query = new URLSearchParams(parts[1] || '');

    if (path.startsWith('city/')) {
      return { page: 'city', cityId: path.slice(5), query: query };
    }
    if (path.startsWith('district/')) {
      return { page: 'district', slug: path.slice(9), query: query };
    }
    return { page: path, query: query };
  }

  function navigateTo(hash) {
    window.location.hash = hash;
  }

  function syncNavActive(page, cityId) {
    let activeKey = page;
    if (page === 'city' && cityId === 'indore') {
      activeKey = 'indore';
    } else if (page === 'district') {
      activeKey = 'districts';
    }
    document.querySelectorAll('[data-route]').forEach(function (el) {
      const r = el.getAttribute('data-route');
      el.classList.toggle('active', r === activeKey);
    });
  }

  // ==========================================================
  // Global Search Index ("Kisi shehar ke baare mein jaanein")
  // ==========================================================
  function buildSearchIndex() {
    const index = [];

    (DATA.cities || []).forEach(function (c) {
      index.push({
        type: 'शहर (City)',
        title: c.nameHi + ' (' + c.nameEn + ')',
        subtitle: c.tagline,
        searchText: (c.nameHi + ' ' + c.nameEn + ' ' + c.region + ' ' + c.famousPlaces.join(' ') + ' ' + c.famousFood.join(' ')).toLowerCase(),
        route: c.id === 'indore' ? '#city/indore' : '#city/' + c.id
      });
    });

    (DATA.divisions || []).forEach(function (div) {
      div.districts.forEach(function (d) {
        index.push({
          type: 'ज़िला (District)',
          title: d.hi + ' (' + d.en + ')',
          subtitle: div.nameHi + ' • ' + div.regionHi,
          searchText: (d.hi + ' ' + d.en + ' ' + (d.highlights || '') + ' ' + div.nameHi + ' ' + div.nameEn).toLowerCase(),
          route: d.cityId ? '#city/' + d.cityId : '#district/' + d.slug
        });
      });
    });

    (DATA.places || []).forEach(function (p) {
      index.push({
        type: 'पर्यटन (Place)',
        title: p.nameHi + ' (' + p.nameEn + ')',
        subtitle: p.locationHi,
        searchText: (p.nameHi + ' ' + p.nameEn + ' ' + p.locationHi + ' ' + p.description).toLowerCase(),
        route: '#places'
      });
    });

    (DATA.hospitals || []).forEach(function (h) {
      index.push({
        type: 'अस्पताल (Hospital)',
        title: h.nameHi,
        subtitle: h.cityHi + ' • ' + h.address,
        searchText: (h.nameHi + ' ' + h.nameEn + ' ' + h.cityHi + ' ' + h.specialties.join(' ')).toLowerCase(),
        route: '#hospitals?city=' + h.cityId
      });
    });

    (DATA.educationInstitutions || []).forEach(function (e) {
      index.push({
        type: 'शिक्षा (Education)',
        title: e.nameHi,
        subtitle: e.cityHi + ' • ' + e.type + (typeof e.rating === 'number' ? ' • ⭐ ' + e.rating.toFixed(1) : ''),
        searchText: (e.nameHi + ' ' + e.nameEn + ' ' + e.cityHi + ' ' + e.type + ' ' + e.streams.join(' ')).toLowerCase(),
        route: e.cityId && e.cityId !== 'other'
          ? '#city/' + e.cityId + '?placecat=education&placeq=' + encodeURIComponent(e.nameEn)
          : '#education'
      });
    });

    (DATA.hotels || []).forEach(function (h) {
      index.push({
        type: 'होटल (Hotel)',
        title: h.nameHi,
        subtitle: h.cityHi + ' • ' + h.subType + (typeof h.rating === 'number' ? ' • ⭐ ' + h.rating.toFixed(1) : ''),
        searchText: (h.nameHi + ' ' + h.nameEn + ' ' + h.cityHi + ' ' + h.area + ' ' + h.subType + ' ' + (h.amenities || []).join(' ')).toLowerCase(),
        route: (h.cityId ? '#city/' + h.cityId : '#district/' + h.districtSlug) +
          '?placecat=hotels&placeq=' + encodeURIComponent(h.nameEn)
      });
    });

    (DATA.restaurants || []).forEach(function (r) {
      index.push({
        type: 'रेस्टोरेंट (Restaurant)',
        title: r.nameHi,
        subtitle: r.cityHi + ' • ' + r.subType + (typeof r.rating === 'number' ? ' • ⭐ ' + r.rating.toFixed(1) : ''),
        searchText: (r.nameHi + ' ' + r.nameEn + ' ' + r.cityHi + ' ' + r.area + ' ' + r.subType + ' ' + (r.specialties || []).join(' ')).toLowerCase(),
        route: (r.cityId ? '#city/' + r.cityId : '#district/' + r.districtSlug) +
          '?placecat=restaurants&placeq=' + encodeURIComponent(r.nameEn)
      });
    });

    (DATA.mpRegionalLanguages || []).forEach(function (lang) {
      index.push({
        type: 'क्षेत्रीय भाषा (Language)',
        title: lang.nameHi + ' (' + lang.nameEn + ')',
        subtitle: lang.districts,
        searchText: (lang.nameHi + ' ' + lang.nameEn + ' ' + lang.districts + ' ' + lang.family).toLowerCase(),
        route: '#education'
      });
    });

    if (DATA.indoreSpecial) {
      ['morning', 'afternoon', 'evening'].forEach(function (slot) {
        (DATA.indoreSpecial.foodPlanner[slot].spots || []).forEach(function (f) {
          index.push({
            type: 'इंदौर फूड (Food)',
            title: f.nameHi + ' (' + f.nameEn + ')',
            subtitle: f.area,
            searchText: (f.nameHi + ' ' + f.nameEn + ' ' + f.area + ' ' + f.specialties.join(' ')).toLowerCase(),
            route: '#indore'
          });
        });
      });
    }

    return index;
  }

  // ==========================================================
  // Interactive MP 55-Districts SVG Map + Map Photo Component
  // ==========================================================
  function getAllDistrictsFlat() {
    const out = [];
    (DATA.divisions || []).forEach(function (div) {
      div.districts.forEach(function (dist) {
        out.push(
          Object.assign({}, dist, {
            divisionId: div.id,
            divisionHi: div.nameHi,
            divisionEn: div.nameEn,
            hq: div.hq,
            regionHi: div.regionHi,
            color: div.color || '#E85D26',
            cityPageId: div.cityPageId
          })
        );
      });
    });
    return out;
  }

  function getDistrictMetaBySlugOrCity(slugOrCityId) {
    let foundDiv = null;
    let foundDist = null;
    (DATA.divisions || []).forEach(function (div) {
      div.districts.forEach(function (dist) {
        if (dist.slug === slugOrCityId || (dist.cityId && dist.cityId === slugOrCityId)) {
          foundDiv = div;
          foundDist = dist;
        }
      });
    });
    return { div: foundDiv, dist: foundDist };
  }

  function getRegionalClimateProfile(divId) {
    const map = {
      indore: {
        zoneHi: 'मालवा एवं निमाड़ जलवायु क्षेत्र (पश्चिमी म.प्र.)',
        summerHi: 'अप्रैल–जून: गर्म व शुष्क दिन (~36–43°C); मालवा पठार पर शामें अपेक्षाकृत सुहावनी (निमाड़ में अधिक गर्मी)।',
        monsoonHi: 'जुलाई–सितंबर: दक्षिण-पश्चिम मानसून से मध्यम से अच्छी वर्षा (~750–1000 मिमी क्षेत्रवार)।',
        winterHi: 'नवंबर–फरवरी: सुहावना और हल्का ठंडा मौसम (~9–27°C); पर्यटन व स्ट्रीट फूड के लिए श्रेष्ठ।',
        tipsHi: 'इंदौर/उज्जैन में शाम के लिए हल्की शॉल (सर्दियों में) और मांडू-ओंकारेश्वर में मानसून फिसलन सावधानी रखें।'
      },
      ujjain: {
        zoneHi: 'मालवा पठार समशीतोष्ण जलवायु',
        summerHi: 'अप्रैल–जून: गर्म दिन (~37–43°C); सुबह-शाम मंदिर दर्शन हेतु अनुकूल।',
        monsoonHi: 'जुलाई–सितंबर: मानसूनी फुहारें व शिप्रा-चंबल क्षेत्र में हरियाली।',
        winterHi: 'नवंबर–फरवरी: सुखद ठंड व साफ़ मौसम; यात्रा के लिए सर्वोत्तम अवधि।',
        tipsHi: 'महाकाल दर्शन हेतु ऑनलाइन स्लॉट/भस्म आरती नियम पहले जांचें व गर्मियों में धूप से बचाव रखें।'
      },
      bhopal: {
        zoneHi: 'मध्य विंध्य-मालवा पठारी जलवायु',
        summerHi: 'अप्रैल–जून: शुष्क ग्रीष्म (~36–42°C), झीलों के कारण शाम की हवा हल्की ठंडी।',
        monsoonHi: 'जुलाई–सितंबर: अच्छी मानसूनी वर्षा (~1000–1200 मिमी); झीलें व भीमबेटका-सांची हरे-भरे।',
        winterHi: 'नवंबर–फरवरी: सुहावनी सर्दी (~8–26°C); सुबह हल्का कोहरा संभव।',
        tipsHi: 'झीलों व वन विहार में सुबह-शाम जाना बेहतर है; रायसेन-सांची के ऐतिहासिक स्थलों पर पानी साथ रखें।'
      },
      narmadapuram: {
        zoneHi: 'नर्मदा घाटी एवं सतपुड़ा पर्वतीय जलवायु',
        summerHi: 'अप्रैल–जून: नर्मदा मैदानी भाग गर्म, पर पचमढ़ी हिल स्टेशन अपेक्षाकृत शीतल।',
        monsoonHi: 'जुलाई–सितंबर: सतपुड़ा पहाड़ियों में भारी मानसूनी वर्षा व अनगिनत झरने।',
        winterHi: 'नवंबर–फरवरी: पचमढ़ी व मढ़ई में ठंडी हवा व साफ़ आसमान (~5–24°C)।',
        tipsHi: 'मानसून में सतपुड़ा के गहरे झरनों में फिसलन से बचें और जिप्सी/सफारी परमिट पहले बुक करें।'
      },
      gwalior: {
        zoneHi: 'उत्तरी मैदान / गिर्द जलवायु (ग्वालियर क्षेत्र)',
        summerHi: 'अप्रैल–जून: तीव्र ग्रीष्म व लू (~40–46°C तक); दोपहर में धूप तेज़।',
        monsoonHi: 'जुलाई–सितंबर: मानसून वर्षा (~700–900 मिमी); किलों व अभयारण्यों में हरियाली।',
        winterHi: 'नवंबर–फरवरी: कड़ाके की सुबह की ठंड व हल्का कोहरा (~5–23°C)।',
        tipsHi: 'किला व खुले स्मारक देखने के लिए सुबह का समय चुनें; दिसंबर-जनवरी में गर्म कपड़े अवश्य रखें।'
      },
      chambal: {
        zoneHi: 'चंबल अर्ध-शुष्क मैदानी जलवायु',
        summerHi: 'अप्रैल–जून: अत्यधिक गर्मी (~40–46°C); सुबह जल्दी यात्रा करें।',
        monsoonHi: 'जुलाई–सितंबर: मध्यम वर्षा व चंबल-क्वारी नदियों में जलस्तर वृद्धि।',
        winterHi: 'नवंबर–फरवरी: ठंडी सुबह व सुहावनी धूप; कूनो व बटेश्वर-मितावली घूमने का श्रेष्ठ समय।',
        tipsHi: 'चंबल सफारी व कूनो प्रवेश समय वन विभाग के पोर्टल पर पहले जांचकर निकलें।'
      },
      jabalpur: {
        zoneHi: 'महाकोशल व नर्मदा-सतपुड़ा वन जलवायु',
        summerHi: 'अप्रैल–जून: गर्म दिन (~38–44°C), वन क्षेत्रों में शाम सुखद।',
        monsoonHi: 'जुलाई–सितंबर: भरपूर वर्षा (~1100–1350 मिमी); धुआंधार जलप्रपात पूरे वेग पर।',
        winterHi: 'नवंबर–फरवरी: सुहावनी सर्दी (~8–26°C); कान्हा, पेंच व भेड़ाघाट हेतु श्रेष्ठ।',
        tipsHi: 'बरसात में भेड़ाघाट व नर्मदा घाटों पर सुरक्षा बैरिकेड के भीतर रहें।'
      },
      sagar: {
        zoneHi: 'बुंदेलखंड पठारी जलवायु',
        summerHi: 'अप्रैल–जून: गर्म व शुष्क ग्रीष्म (~38–45°C)।',
        monsoonHi: 'जुलाई–सितंबर: मानसूनी वर्षा (~900–1150 मिमी); रनेह व पांडव प्रपात सक्रिय।',
        winterHi: 'नवंबर–फरवरी: सुहावनी ठंड (~7–25°C); खजुराहो व ओरछा यात्रा का सर्वोत्तम समय।',
        tipsHi: 'पन्ना व नौरादेही सफारी के लिए मौसम व कोर ज़ोन खुलने की तिथियाँ पहले जांच लें।'
      },
      rewa: {
        zoneHi: 'विंध्य-बघेलखंड पठारी जलवायु',
        summerHi: 'अप्रैल–जून: गर्म व शुष्क (~39–45°C)।',
        monsoonHi: 'जुलाई–सितंबर: अच्छी वर्षा (~1000–1250 मिमी); बहुती, केवटी व चचाई जलप्रपात जीवंत।',
        winterHi: 'नवंबर–फरवरी: ठंडी रातें व सुहावने दिन (~7–25°C)।',
        tipsHi: 'रीवा-सतना जलप्रपातों पर बरसात के दिनों में फिसलन भरी चट्टानों से दूरी बनाए रखें।'
      },
      shahdol: {
        zoneHi: 'पूर्वी मैकल पर्वत एवं वन जलवायु',
        summerHi: 'अप्रैल–जून: मैदानी भाग गर्म, पर अमरकंटक पठार अपेक्षाकृत ठंडा व हरा।',
        monsoonHi: 'जुलाई–सितंबर: उच्च वर्षा (~1200–1450 मिमी); घने जंगल व जलधाराएं।',
        winterHi: 'नवंबर–फरवरी: अच्छी ठंड व सुबह की धुंध (~5–23°C); बांधवगढ़ व अमरकंटक हेतु श्रेष्ठ।',
        tipsHi: 'अमरकंटक व बांधवगढ़ जाते समय सर्दियों में पर्याप्त गर्म ऊनी कपड़े साथ रखें।'
      }
    };
    return map[divId] || map.bhopal;
  }

  function decodeWeatherCodeHi(code) {
    const c = Number(code);
    if (c === 0) return 'साफ़ आकाश ☀️';
    if (c === 1 || c === 2) return 'आंशिक बादल ⛅';
    if (c === 3) return 'बादल छाए हैं ☁️';
    if (c === 45 || c === 48) return 'कोहरा / धुंध 🌫️';
    if (c >= 51 && c <= 57) return 'हल्की फुहारें 🌦️';
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return 'वर्षा / बौछारें 🌧️';
    if (c >= 71 && c <= 77) return 'ओले / हिमपात 🌨️';
    if (c >= 95) return 'गरज-चमक व आंधी ⛈️';
    return 'स्थानीय मौसम सक्रिय 🌤️';
  }

  function classifyUsAqi(aqi) {
    if (typeof aqi !== 'number' || isNaN(aqi)) {
      return { labelHi: 'उपलब्ध नहीं', cls: 'aqi-moderate' };
    }
    if (aqi <= 50) return { labelHi: 'अच्छा (Good)', cls: 'aqi-good' };
    if (aqi <= 100) return { labelHi: 'मध्यम (Moderate)', cls: 'aqi-moderate' };
    if (aqi <= 150) return { labelHi: 'संवेदनशील हेतु अस्वास्थ्यकर', cls: 'aqi-sensitive' };
    if (aqi <= 200) return { labelHi: 'अस्वास्थ्यकर (Unhealthy)', cls: 'aqi-unhealthy' };
    if (aqi <= 300) return { labelHi: 'अत्यधिक अस्वास्थ्यकर', cls: 'aqi-very-unhealthy' };
    return { labelHi: 'गंभीर (Hazardous)', cls: 'aqi-very-unhealthy' };
  }

  function renderDistrictSwitcherBar(activeSlug) {
    const allDistricts = getAllDistrictsFlat().sort(function (a, b) {
      return a.en.localeCompare(b.en);
    });
    const optionsHtml = allDistricts
      .map(function (d) {
        const target = d.cityId ? '#city/' + d.cityId : '#district/' + d.slug;
        return (
          '<option value="' +
          escapeHtml(target) +
          '" ' +
          (d.slug === activeSlug ? 'selected' : '') +
          '>' +
          (d.cityId ? '★ ' : '') +
          escapeHtml(d.hi) +
          ' (' +
          escapeHtml(d.en) +
          ') — ' +
          escapeHtml(d.divisionHi.replace(' संभाग', '')) +
          '</option>'
        );
      })
      .join('');

    return (
      '<div class="district-switcher-bar">' +
      '<div class="district-switcher-controls">' +
      '<label for="district-quick-switcher" style="font-weight:700;font-size:0.9rem;color:var(--indigo);white-space:nowrap;">📍 ज़िला बदलें (55 ज़िले):</label>' +
      '<select id="district-quick-switcher" class="select-control" aria-label="मध्य प्रदेश के किसी भी ज़िले पर जाएं">' +
      optionsHtml +
      '</select>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      '<a href="#districts" class="btn btn-outline btn-sm">🗺️ सभी 55 ज़िले व नक्शा</a>' +
      '<a href="#road-report" class="btn btn-secondary btn-sm">🚧 सड़क रिपोर्ट</a>' +
      '</div>' +
      '</div>'
    );
  }

  function getCachedEnv(slug) {
    if (state.dailyEnvCache[slug]) return state.dailyEnvCache[slug];
    try {
      const raw = sessionStorage.getItem('apna_mp_env_' + slug);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.ts && Date.now() - parsed.ts < 15 * 60 * 1000) {
          state.dailyEnvCache[slug] = parsed;
          return parsed;
        }
      }
    } catch (e) {
      // ignore storage errors
    }
    return null;
  }

  function renderDistrictDailyEnvInner(dist, div) {
    const slug = dist ? dist.slug : '';
    const divId = div ? div.id : 'bhopal';
    const climate = getRegionalClimateProfile(divId);
    const cached = slug ? getCachedEnv(slug) : null;

    let metricsHtml = '';
    let updateBadge = '<span class="badge badge-verify-pending">⏳ लाइव अपडेट जाँच जारी...</span>';
    let lastUpdatedLabel = 'लाइव डेटा जांचा जा रहा है...';

    if (!cached || cached.status === 'loading') {
      metricsHtml =
        '<div class="notice-box notice-guide">' +
        '<span>🌤️</span>' +
        '<div><strong>दैनिक मौसम व वायु गुणवत्ता (AQI) लोड हो रहा है...</strong> ' +
        escapeHtml(dist ? dist.hi : '') +
        ' के अक्षांश/देशांतर के आधार पर Open-Meteo से ताज़ा तापमान, वर्षा और प्रदूषण स्तर प्राप्त किया जा रहा है।</div>' +
        '</div>';
    } else if (cached.status === 'error' || (!cached.weather && !cached.aqi)) {
      updateBadge = '<span class="badge badge-verify-pending">⚠️ लाइव डेटा अनुपलब्ध</span>';
      lastUpdatedLabel = 'अभी उपलब्ध नहीं (नेटवर्क अनुपलब्ध या ऑफ़लाइन)';
      metricsHtml =
        '<div class="notice-box notice-verify">' +
        '<span>⚠️</span>' +
        '<div><strong>लाइव दैनिक मौसम / वायु गुणवत्ता (AQI) डेटा अभी उपलब्ध नहीं है:</strong> वर्तमान में ऑफ़लाइन या नेटवर्क सीमा के कारण लाइव आँकड़े प्राप्त नहीं हो सके — वेबसाइट कोई भी काल्पनिक आँकड़ा नहीं दिखाती। कृपया नीचे दिए आधिकारिक <strong>IMD मौसम</strong> व <strong>CPCB AQI</strong> पोर्टल पर देखें या पुनः प्रयास करें।</div>' +
        '</div>';
    } else {
      const w = cached.weather;
      const a = cached.aqi;
      const aqiInfo = a && typeof a.aqi === 'number' ? classifyUsAqi(a.aqi) : null;
      const hasBoth = Boolean(w && a);
      updateBadge = hasBoth
        ? '<span class="badge badge-verified">● लाइव दैनिक अपडेट</span>'
        : '<span class="badge badge-verify-pending">आंशिक लाइव डेटा</span>';
      lastUpdatedLabel = cached.fetchedAtLabel || LAST_UPDATED_GLOBAL;

      metricsHtml =
        '<div class="env-metrics-grid">' +
        '<div class="env-metric-tile">' +
        '<span class="env-metric-label">🌡️ तापमान व मौसम (Weather)</span>' +
        (w && typeof w.temp === 'number'
          ? '<span class="env-metric-value">' + w.temp.toFixed(1) + '°C</span>' +
            '<span class="env-metric-sub">' + escapeHtml(decodeWeatherCodeHi(w.weatherCode)) + '</span>' +
            '<span class="env-metric-sub text-muted">महसूस: ' +
            (typeof w.feelsLike === 'number' ? w.feelsLike.toFixed(1) + '°C' : 'उपलब्ध नहीं') +
            (typeof w.minTemp === 'number' && typeof w.maxTemp === 'number'
              ? ' • आज: ' + w.minTemp.toFixed(0) + '°–' + w.maxTemp.toFixed(0) + '°C'
              : '') +
            '</span>'
          : '<span class="env-metric-value" style="font-size:1rem;">उपलब्ध नहीं</span><span class="env-metric-sub text-muted">IMD पोर्टल पर देखें</span>') +
        '</div>' +

        '<div class="env-metric-tile">' +
        '<span class="env-metric-label">🌧️ वर्षा, नमी व हवा (Rainfall & Wind)</span>' +
        (w
          ? '<span class="env-metric-value">' +
            (typeof w.dailyRain === 'number' ? w.dailyRain.toFixed(1) + ' mm' : 'उपलब्ध नहीं') +
            '</span>' +
            '<span class="env-metric-sub">आज की कुल वर्षा' +
            (typeof w.currentRain === 'number' ? ' (अभी: ' + w.currentRain.toFixed(1) + ' mm)' : '') +
            '</span>' +
            '<span class="env-metric-sub text-muted">नमी: ' +
            (typeof w.humidity === 'number' ? w.humidity + '%' : 'N/A') +
            ' • हवा: ' +
            (typeof w.windSpeed === 'number' ? w.windSpeed.toFixed(0) + ' km/h' : 'N/A') +
            '</span>'
          : '<span class="env-metric-value" style="font-size:1rem;">उपलब्ध नहीं</span>') +
        '</div>' +

        '<div class="env-metric-tile">' +
        '<span class="env-metric-label">💨 वायु गुणवत्ता (Air Quality — US AQI)</span>' +
        (a && typeof a.aqi === 'number'
          ? '<span class="env-metric-value">' + Math.round(a.aqi) + ' AQI</span>' +
            '<span class="aqi-pill ' + escapeHtml(aqiInfo.cls) + '">' + escapeHtml(aqiInfo.labelHi) + '</span>' +
            '<span class="env-metric-sub text-muted">PM2.5: ' +
            (typeof a.pm25 === 'number' ? a.pm25.toFixed(1) : 'N/A') +
            ' • PM10: ' +
            (typeof a.pm10 === 'number' ? a.pm10.toFixed(1) : 'N/A') +
            ' µg/m³</span>'
          : '<span class="env-metric-value" style="font-size:1rem;">उपलब्ध नहीं</span><span class="env-metric-sub text-muted">CPCB पोर्टल पर देखें</span>') +
        '</div>' +

        '<div class="env-metric-tile">' +
        '<span class="env-metric-label">🧪 प्रदूषण गैसें (Pollution Detail)</span>' +
        (a
          ? '<span class="env-metric-value" style="font-size:1.02rem;">NO₂ / O₃ स्तर</span>' +
            '<span class="env-metric-sub">NO₂: ' +
            (typeof a.no2 === 'number' ? a.no2.toFixed(1) + ' µg/m³' : 'उपलब्ध नहीं') +
            '</span>' +
            '<span class="env-metric-sub">ओज़ोन (O₃): ' +
            (typeof a.o3 === 'number' ? a.o3.toFixed(1) + ' µg/m³' : 'उपलब्ध नहीं') +
            '</span>'
          : '<span class="env-metric-value" style="font-size:1rem;">उपलब्ध नहीं</span><span class="env-metric-sub text-muted">लाइव स्टेशन विवरण अनुपलब्ध</span>') +
        '</div>' +
        '</div>';
    }

    return (
      '<div class="district-env-head">' +
      '<div>' +
      '<h2>🌤️ दैनिक मौसम, वर्षा, वायु गुणवत्ता (AQI) व स्थानीय जलवायु</h2>' +
      '<p class="text-muted" style="margin:0;font-size:0.88rem;">' +
      escapeHtml(climate.zoneHi) +
      (dist && dist.mapCoords ? ' • निर्देशांक: ' + dist.mapCoords.lat.toFixed(2) + '°N, ' + dist.mapCoords.lng.toFixed(2) + '°E' : '') +
      '</p>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
      updateBadge +
      '<button type="button" id="env-refresh-btn" class="btn btn-outline btn-sm" data-env-slug="' +
      escapeHtml(slug) +
      '">🔄 ताज़ा करें</button>' +
      '</div>' +
      '</div>' +

      metricsHtml +

      '<div class="climate-strip">' +
      '<div><strong>☀️ ग्रीष्म ऋतु:</strong> ' + escapeHtml(climate.summerHi) + '</div>' +
      '<div><strong>🌧️ मानसून व वर्षा:</strong> ' + escapeHtml(climate.monsoonHi) + '</div>' +
      '<div><strong>❄️ शीत ऋतु व सलाह:</strong> ' + escapeHtml(climate.winterHi) + '</div>' +
      '</div>' +

      '<div class="env-footer-bar">' +
      '<span>🕒 <strong>अंतिम दैनिक अपडेट:</strong> ' + escapeHtml(lastUpdatedLabel) + ' (स्रोत: Open-Meteo लाइव मौसम/वायु मॉडल)</span>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      '<a href="https://mausam.imd.gov.in" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🌡️ IMD मौसम पोर्टल</a>' +
      '<a href="https://airquality.cpcb.gov.in" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">💨 CPCB AQI पोर्टल</a>' +
      '</div>' +
      '</div>'
    );
  }

  function renderDistrictDailyEnvCard(dist, div) {
    return (
      '<section class="district-env-card" id="district-daily-env-card">' +
      renderDistrictDailyEnvInner(dist, div) +
      '</section>'
    );
  }

  function fetchDistrictDailyEnv(dist, div, forceRefresh) {
    if (!dist || !dist.mapCoords || typeof dist.mapCoords.lat !== 'number') return;
    const slug = dist.slug;
    if (!forceRefresh) {
      const existing = getCachedEnv(slug);
      if (existing && (existing.status === 'ready' || existing.status === 'loading')) {
        return;
      }
    }

    state.dailyEnvCache[slug] = { status: 'loading', ts: Date.now() };
    const lat = dist.mapCoords.lat;
    const lng = dist.mapCoords.lng;

    const weatherUrl =
      'https://api.open-meteo.com/v1/forecast?latitude=' +
      lat +
      '&longitude=' +
      lng +
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=Asia%2FKolkata&forecast_days=1';
    const aqiUrl =
      'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' +
      lat +
      '&longitude=' +
      lng +
      '&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone&timezone=Asia%2FKolkata';

    function safeFetchJson(url) {
      if (typeof fetch !== 'function') return Promise.reject(new Error('no fetch'));
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(function () { controller.abort(); }, 8000) : null;
      return fetch(url, controller ? { signal: controller.signal } : {})
        .then(function (resp) {
          if (timer) clearTimeout(timer);
          if (!resp.ok) throw new Error('HTTP ' + resp.status);
          return resp.json();
        })
        .catch(function (err) {
          if (timer) clearTimeout(timer);
          throw err;
        });
    }

    Promise.allSettled([safeFetchJson(weatherUrl), safeFetchJson(aqiUrl)]).then(function (results) {
      const wRes = results[0];
      const aRes = results[1];
      let weather = null;
      let aqi = null;

      if (wRes.status === 'fulfilled' && wRes.value && wRes.value.current) {
        const cur = wRes.value.current;
        const dly = wRes.value.daily || {};
        weather = {
          temp: cur.temperature_2m,
          feelsLike: cur.apparent_temperature,
          humidity: cur.relative_humidity_2m,
          currentRain: cur.precipitation,
          windSpeed: cur.wind_speed_10m,
          weatherCode: cur.weather_code,
          maxTemp: Array.isArray(dly.temperature_2m_max) ? dly.temperature_2m_max[0] : null,
          minTemp: Array.isArray(dly.temperature_2m_min) ? dly.temperature_2m_min[0] : null,
          dailyRain: Array.isArray(dly.precipitation_sum) ? dly.precipitation_sum[0] : cur.precipitation
        };
      }
      if (aRes.status === 'fulfilled' && aRes.value && aRes.value.current) {
        const ac = aRes.value.current;
        aqi = {
          aqi: ac.us_aqi,
          pm25: ac.pm2_5,
          pm10: ac.pm10,
          no2: ac.nitrogen_dioxide,
          o3: ac.ozone
        };
      }

      const nowLabel = new Date().toLocaleString('hi-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      const record = {
        status: weather || aqi ? 'ready' : 'error',
        weather: weather,
        aqi: aqi,
        ts: Date.now(),
        fetchedAtLabel: nowLabel
      };
      state.dailyEnvCache[slug] = record;
      try {
        sessionStorage.setItem('apna_mp_env_' + slug, JSON.stringify(record));
      } catch (e) {
        // ignore
      }

      const card = document.getElementById('district-daily-env-card');
      if (card) {
        card.innerHTML = renderDistrictDailyEnvInner(dist, div);
        const btn = document.getElementById('env-refresh-btn');
        if (btn) {
          btn.addEventListener('click', function () {
            fetchDistrictDailyEnv(dist, div, true);
          });
        }
      }
    });
  }

  const PLACE_SPECIFIC_PHOTOS = {
    'indore-rajwada': { src: 'assets/photos/rajwada-indore.jpg', caption: 'Wikimedia: राजवाड़ा पैलेस, इंदौर', isExact: true },
    'indore-lalbagh': { src: 'assets/photos/lalbagh-indore.jpg', caption: 'Wikimedia: लाल बाग पैलेस, इंदौर', isExact: true },
    'place-gwalior-fort': { src: 'assets/photos/gwalior-fort.jpg', caption: 'Wikimedia: ग्वालियर किला', isExact: true },
    'place-sanchi': { src: 'assets/photos/sanchi-stupa.jpg', caption: 'Wikimedia: सांची स्तूप', isExact: true },
    'place-khajuraho': { src: 'assets/photos/khajuraho-temples.jpg', caption: 'Wikimedia: खजुराहो मंदिर समूह', isExact: true },
    'place-mandu': { src: 'assets/photos/jahaz-mahal-mandu.jpg', caption: 'Wikimedia: जहाज़ महल, मांडू', isExact: true },
    'place-orchha': { src: 'assets/photos/orchha-palace.jpg', caption: 'Wikimedia: ओरछा महल व मंदिर', isExact: true },
    'place-mahakal': { src: 'assets/photos/mahakaleshwar-ujjain.jpg', caption: 'Wikimedia: श्री महाकालेश्वर मंदिर', isExact: true },
    'place-omkareshwar': { src: 'assets/photos/temple-mp.jpg', caption: 'Wikimedia: ओंकारेश्वर मंदिर, खंडवा', isExact: true },
    'place-chanderi': { src: 'assets/photos/chanderi-fort.jpg', caption: 'Wikimedia: चंदेरी किला', isExact: true },
    'place-bandhavgarh': { src: 'assets/photos/bandhavgarh-park.jpg', caption: 'Wikimedia: बांधवगढ़ नेशनल पार्क', isExact: true },
    'place-kanha': { src: 'assets/photos/wildlife-mp.jpg', caption: 'Wikimedia: कान्हा राष्ट्रीय उद्यान', isExact: true },
    'place-dhuandhar': { src: 'assets/photos/nature-mp.jpg', caption: 'Wikimedia: धुआंधार जलप्रपात, भेड़ाघाट', isExact: true },
    'place-mitawali-bateshwar': { src: 'assets/photos/hidden-gem-mp.jpg', caption: 'Wikimedia: मितावली चौसठ योगिनी मंदिर', isExact: true },
    'place-pachmarhi': { src: 'assets/photos/hotel-resort-mp.jpg', caption: 'Wikimedia: पचमढ़ी सतपुड़ा घाटी', isExact: true },
    'place-bhojtal': { src: 'assets/photos/upper-lake-bhopal.jpg', caption: 'Wikimedia: बड़ा तालाब (भोजताल), भोपाल', isExact: true },
    'place-tribal-museum': { src: 'assets/photos/tribal-museum-bhopal.jpg', caption: 'Wikimedia: जनजातीय संग्रहालय, भोपाल', isExact: true },
    'indore-kanchmandir': { src: 'assets/photos/kanch-mandir-indore.jpg', caption: 'Wikimedia: कांच मंदिर, इंदौर', isExact: true },
    'indore-sarafa': { src: 'assets/photos/sarafa-indore.jpg', caption: 'Wikimedia: सराफा बाज़ार, इंदौर', isExact: true },
    'rest-sarafa-indore': { src: 'assets/photos/sarafa-indore.jpg', caption: 'Wikimedia: सराफा बाज़ार, इंदौर', isExact: true },
    'indore-chappan': { src: 'assets/photos/chappan-dukan-indore.jpg', caption: 'Wikimedia: छप्पन दुकान, इंदौर', isExact: true },
    'rest-chappan-indore': { src: 'assets/photos/chappan-dukan-indore.jpg', caption: 'Wikimedia: छप्पन दुकान, इंदौर', isExact: true },
    'dish-poha-jalebi': { src: 'assets/photos/food-street-mp.jpg', caption: 'Wikimedia: इंदौरी पोहा-जलेबी', isExact: true },
    'place-bhimbetka': { src: 'assets/photos/bhimbetka.jpg', caption: 'Wikimedia: भीमबेटका शैलाश्रय', isExact: true },
    'place-maheshwar': { src: 'assets/photos/maheshwar.jpg', caption: 'Wikimedia: महेश्वर किला व नर्मदा घाट', isExact: true },
    'place-bhojpur': { src: 'assets/photos/bhojpur-temple.jpg', caption: 'Wikimedia: भोजेश्वर मंदिर, भोजपुर', isExact: true },
    'place-patalpani': { src: 'assets/photos/patalpani.jpg', caption: 'Wikimedia: पातालपानी जलप्रपात', isExact: true },
    'place-patalkot': { src: 'assets/photos/patalkot.jpg', caption: 'Wikimedia: पातालकोट घाटी, छिंदवाड़ा', isExact: true },
    'place-kakanmath': { src: 'assets/photos/kakanmath.jpg', caption: 'Wikimedia: ककनमठ मंदिर, मुरैना', isExact: true },
    'place-pench': { src: 'assets/photos/pench.jpg', caption: 'Wikimedia: पेंच राष्ट्रीय उद्यान', isExact: true },
    'place-panna': { src: 'assets/photos/panna.jpg', caption: 'Wikimedia: पन्ना राष्ट्रीय उद्यान व केन घाटी', isExact: true },
    'place-kuno': { src: 'assets/photos/kuno.jpg', caption: 'Wikimedia: कूनो राष्ट्रीय उद्यान', isExact: true },
    'place-chitrakoot': { src: 'assets/photos/chitrakoot.jpg', caption: 'Wikimedia: चित्रकूट रामघाट', isExact: true },
    'place-amarkantak': { src: 'assets/photos/amarkantak.jpg', caption: 'Wikimedia: अमरकंटक नर्मदा उद्गम क्षेत्र', isExact: true },
    'place-gujari-mahal': { src: 'assets/photos/gujari-mahal.jpg', caption: 'Wikimedia: गुजरी महल संग्रहालय, ग्वालियर', isExact: true },
    'edu-iit-indore': { src: 'assets/photos/iit-indore.jpg', caption: 'Wikimedia: IIT इंदौर परिसर', isExact: true },
    'edu-iim-indore': { src: 'assets/photos/iim-indore.jpg', caption: 'Wikimedia: IIM इंदौर परिसर', isExact: true },
    'edu-daly-indore': { src: 'assets/photos/daly-college.jpg', caption: 'Wikimedia: डेली कॉलेज, इंदौर', isExact: true },
    'edu-manit-bhopal': { src: 'assets/photos/manit-bhopal.jpg', caption: 'Wikimedia: MANIT भोपाल भवन', isExact: true },
    'edu-aiims-bhopal-edu': { src: 'assets/photos/aiims-bhopal.jpg', caption: 'Wikimedia: AIIMS भोपाल', isExact: true },
    'hosp-aiims-bhopal': { src: 'assets/photos/aiims-bhopal.jpg', caption: 'Wikimedia: AIIMS भोपाल', isExact: true },
    'edu-dhsgsu-sagar': { src: 'assets/photos/dhsgsu-sagar.jpg', caption: 'Wikimedia: डॉ. हरीसिंह गौर वि.वि., सागर', isExact: true },
    'edu-iiitm-gwalior': { src: 'assets/photos/iiitm-gwalior.jpg', caption: 'Wikimedia: ABV-IIITM ग्वालियर', isExact: true },
    'edu-iiitdm-jabalpur': { src: 'assets/photos/iiitdm-jabalpur.jpg', caption: 'Wikimedia: PDPM IIITDM जबलपुर', isExact: true },
    'edu-mits-gwalior': { src: 'assets/photos/mits-gwalior.jpg', caption: 'Wikimedia: MITS ग्वालियर', isExact: true },
    'edu-rgpv-bhopal': { src: 'assets/photos/rgpv-bhopal.jpg', caption: 'Wikimedia: RGPV भोपाल', isExact: true },
    'edu-iiser-bhopal': { src: 'assets/photos/iiser-bhopal.jpg', caption: 'Wikimedia: IISER भोपाल परिसर', isExact: true },
    'edu-jec-jabalpur': { src: 'assets/photos/jec-jabalpur.jpg', caption: 'Wikimedia: जबलपुर इंजीनियरिंग कॉलेज (JEC)', isExact: true },
    'hotel-taj-usha-kiran-gwalior': { src: 'assets/photos/hotel-heritage-mp.jpg', caption: 'Wikimedia: ताज उषा किरण पैलेस, ग्वालियर', isExact: true }
  };

  function getCachedGmapsPhoto(id) {
    if (state.gmapsPhotoCache[id]) return state.gmapsPhotoCache[id];
    try {
      const raw = sessionStorage.getItem('apna_mp_gphoto_' + id);
      if (raw) {
        state.gmapsPhotoCache[id] = raw;
        return raw;
      }
    } catch (e) {
      // ignore
    }
    return null;
  }

  function getPhotoForItem(kind, subCatOrKind, itemId) {
    if (itemId) {
      const gmUrl = getCachedGmapsPhoto(itemId);
      if (gmUrl) {
        return { src: gmUrl, caption: '📸 Google Maps लाइव फ़ोटो', isGoogleMaps: true };
      }
      if (PLACE_SPECIFIC_PHOTOS[itemId]) {
        return PLACE_SPECIFIC_PHOTOS[itemId];
      }
    }
    if (kind === 'places') {
      const iconMap = {
        hidden_gems: '🗺️',
        national_parks: '🐅',
        waterfalls: '🌊',
        nature: '🌿',
        temples: '🛕',
        heritage: '🏛️'
      };
      return {
        isPlaceholder: true,
        icon: iconMap[subCatOrKind] || '🏞️',
        caption: 'सत्यापित फ़ोटो हेतु Google Maps देखें या API कुंजी जोड़ें'
      };
    }
    if (kind === 'restaurants') {
      return {
        isPlaceholder: true,
        icon: subCatOrKind === 'street_food' ? '🍢' : '🍽️',
        caption: 'व्यंजन व स्थान की वास्तविक फ़ोटो Google Maps पर देखें'
      };
    }
    if (kind === 'hotels') {
      return {
        isPlaceholder: true,
        icon: subCatOrKind === 'resort' ? '🏕️' : subCatOrKind === 'guesthouse' ? '🛏️' : '🏨',
        caption: 'कमरे व संपत्ति की वास्तविक फ़ोटो Google Maps पर देखें'
      };
    }
    if (kind === 'education') {
      return { isPlaceholder: true, icon: '🎓', caption: 'परिसर की वास्तविक फ़ोटो Google Maps पर देखें (या API कुंजी जोड़ें)' };
    }
    if (kind === 'hospitals') {
      return null;
    }
    return null;
  }

  function renderSidePhotoHtml(photoInfo, item, fallbackHref) {
    if (!photoInfo) return '';
    if (photoInfo.isPlaceholder) {
      return (
        '<div class="card-media-side" style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px;text-align:center;gap:6px;">' +
        '<span style="font-size:2rem;" aria-hidden="true">' + escapeHtml(photoInfo.icon || '📸') + '</span>' +
        '<span style="font-size:0.78rem;color:var(--text-muted);line-height:1.35;">' + escapeHtml(photoInfo.caption) + '</span>' +
        '<a href="' + escapeHtml(fallbackHref || item.mapUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="font-size:0.74rem;padding:4px 8px;">📸 Maps पर देखें ↗</a>' +
        '</div>'
      );
    }
    return (
      '<div class="card-media-side">' +
      '<img data-gmaps-photo-id="' + escapeHtml(item.id) + '" src="' + escapeHtml(photoInfo.src) + '" alt="' + escapeHtml(item.nameHi) + '" class="card-photo" loading="lazy" />' +
      '<span class="card-photo-caption" data-gmaps-cap-id="' + escapeHtml(item.id) + '">' + escapeHtml(photoInfo.caption) + '</span>' +
      '</div>'
    );
  }

  function renderGmapsPhotoBarHtml() {
    const hasKey = Boolean(state.gmapsApiKey && state.gmapsApiKey.trim());
    return (
      '<div class="gmaps-photo-bar">' +
      '<div>' +
      (hasKey
        ? '<span>📸 <strong>Google Maps Places API सक्रिय:</strong> होटल, कॉलेज व पर्यटन स्थलों के लाइव Google Maps फ़ोटो लोड किए जा रहे हैं।</span>'
        : '<span>📸 <strong>Google Maps फ़ोटो स्थिति:</strong> बिना Google Places API कुंजी के Google Maps से सीधे लाइव फ़ोटो स्वचालित लोड नहीं हो सकते — अभी प्रमुख स्थानों के सत्यापित <strong>Wikimedia Commons</strong> वास्तविक फ़ोटो और सीधे Google Maps फ़ोटो लिंक दिखाए जा रहे हैं।</span>') +
      '</div>' +
      '<button type="button" id="toggle-gmaps-key-btn" class="btn btn-outline btn-sm">' +
      (hasKey ? '🔑 Google Maps API कुंजी बदलें' : '🗝️ Google Maps API कुंजी जोड़ें') +
      '</button>' +
      '</div>' +
      (state.gmapsKeyPanelOpen
        ? '<div class="gmaps-key-box" id="gmaps-key-panel">' +
          '<label for="gmaps-key-input" style="font-weight:700;font-size:0.86rem;color:var(--indigo);">Google Cloud Places API (New) Key (केवल आपके ब्राउज़र में सुरक्षित रहेगी):</label>' +
          '<div class="gmaps-key-row">' +
          '<input id="gmaps-key-input" type="password" class="input-control" placeholder="AIza... Google Places API (New) Key दर्ज करें" value="' + escapeHtml(state.gmapsApiKey) + '" autocomplete="off" />' +
          '<button type="button" id="gmaps-key-save-btn" class="btn btn-primary btn-sm">सेव करें व फ़ोटो लाएं</button>' +
          (hasKey ? '<button type="button" id="gmaps-key-clear-btn" class="btn btn-outline btn-sm">हटाएं</button>' : '') +
          '</div>' +
          '<small class="text-muted">नोट: Google Cloud Console में “Places API (New)” सक्षम होना आवश्यक है।</small>' +
          '</div>'
        : '')
    );
  }

  function fetchGoogleMapsPhotosForItems(items) {
    const apiKey = (state.gmapsApiKey || '').trim();
    if (!apiKey || typeof fetch !== 'function' || !Array.isArray(items)) return;

    const candidates = items.filter(function (it) {
      return (
        it &&
        it.id &&
        (it.kind === 'hotels' || it.kind === 'education' || it.kind === 'places' || it.category) &&
        !getCachedGmapsPhoto(it.id)
      );
    }).slice(0, 12);

    candidates.forEach(function (it) {
      const queryText = (it.nameEn || it.nameHi) + ', ' + (it.cityHi || it.area || 'Madhya Pradesh') + ', India';
      fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'places.id,places.displayName,places.photos'
        },
        body: JSON.stringify({ textQuery: queryText, maxResultCount: 1 })
      })
        .then(function (resp) {
          if (!resp.ok) throw new Error('Places API ' + resp.status);
          return resp.json();
        })
        .then(function (data) {
          const place = data && data.places && data.places[0];
          const photo = place && place.photos && place.photos[0];
          if (!photo || !photo.name) return;
          const mediaUrl =
            'https://places.googleapis.com/v1/' +
            photo.name +
            '/media?maxWidthPx=700&key=' +
            encodeURIComponent(apiKey);
          state.gmapsPhotoCache[it.id] = mediaUrl;
          try {
            sessionStorage.setItem('apna_mp_gphoto_' + it.id, mediaUrl);
          } catch (e) {
            // ignore
          }
          const img = document.querySelector('[data-gmaps-photo-id="' + it.id + '"]');
          const cap = document.querySelector('[data-gmaps-cap-id="' + it.id + '"]');
          if (img) img.src = mediaUrl;
          if (cap) cap.textContent = '📸 Google Maps लाइव फ़ोटो';
        })
        .catch(function () {
          // keep fallback silently on individual lookup miss or invalid key
        });
    });
  }

  function renderRatingPillHtml(item) {
    if (item && typeof item.rating === 'number' && !isNaN(item.rating)) {
      const topCls = item.rating >= 4.4 ? ' is-top' : '';
      return (
        '<span class="rating-pill' +
        topCls +
        '" title="' +
        escapeHtml(item.ratingSource || 'अनुमानित सार्वजनिक रेटिंग') +
        '">⭐ ' +
        item.rating.toFixed(1) +
        ' / 5</span>'
      );
    }
    return '<span class="rating-pill is-unrated">⭐ रेटिंग वेरिफाई करना बाकी</span>';
  }

  function sortItemsByRating(list, sortMode) {
    const mode = sortMode || 'rating_desc';
    const arr = (list || []).slice();
    arr.sort(function (a, b) {
      if (mode === 'name_asc') {
        return (a.nameHi || '').localeCompare(b.nameHi || '', 'hi');
      }
      const ra = typeof a.rating === 'number' && !isNaN(a.rating) ? a.rating : null;
      const rb = typeof b.rating === 'number' && !isNaN(b.rating) ? b.rating : null;
      if (ra !== null && rb === null) return -1;
      if (ra === null && rb !== null) return 1;
      if (ra !== null && rb !== null && ra !== rb) {
        return mode === 'rating_asc' ? ra - rb : rb - ra;
      }
      return (a.nameHi || '').localeCompare(b.nameHi || '', 'hi');
    });
    return arr;
  }

  function getDistrictDirectoryItems(districtSlug, cityId) {
    const items = [];

    (DATA.hospitals || []).forEach(function (h) {
      const match =
        h.districtSlug === districtSlug ||
        (!h.districtSlug && cityId && h.cityId === cityId);
      if (!match) return;
      items.push({
        id: h.id,
        kind: 'hospitals',
        kindLabel: '🏥 अस्पताल',
        subLabel: h.category,
        nameHi: h.nameHi,
        nameEn: h.nameEn,
        area: h.address,
        tags: h.specialties || [],
        extraInfo: h.phone ? '📞 ' + h.phone : '',
        rating: typeof h.rating === 'number' ? h.rating : null,
        ratingSource: h.ratingSource || '',
        officialUrl: h.officialUrl,
        mapUrl: h.mapUrl,
        pendingNote: h.pendingNote,
        favType: 'hospital',
        routeBase: cityId ? '#city/' + cityId : '#district/' + districtSlug
      });
    });

    (DATA.educationInstitutions || []).forEach(function (e) {
      if (e.districtSlug !== districtSlug) return;
      items.push({
        id: e.id,
        kind: 'education',
        kindLabel: '🎓 कॉलेज / स्कूल',
        subLabel: e.type,
        nameHi: e.nameHi,
        nameEn: e.nameEn,
        area: e.cityHi,
        openingHours: e.openingHours || 'प्रवेश व कार्यालय समय आधिकारिक पोर्टल पर देखें',
        priceRange: e.priceRange || 'शुल्क संरचना आधिकारिक पोर्टल पर वेरिफाई करना बाकी है',
        contact: e.contact || 'सीधा संपर्क वेबसाइट पर देखें',
        tags: e.streams || [],
        extraInfo: '',
        photoInfo: getPhotoForItem('education', e.category, e.id),
        rating: typeof e.rating === 'number' ? e.rating : null,
        ratingSource: e.ratingSource || '',
        officialUrl: e.officialUrl,
        mapUrl: e.mapUrl,
        pendingNote: e.pendingNote,
        favType: 'education',
        routeBase: '#education'
      });
    });

    (DATA.hotels || []).forEach(function (h) {
      if (h.districtSlug !== districtSlug) return;
      const inferredStayKind =
        h.stayKind ||
        ((h.subType || '').includes('रिसॉर्ट') || (h.subType || '').includes('लॉज')
          ? 'resort'
          : (h.subType || '').includes('गेस्टहाउस')
            ? 'guesthouse'
            : 'hotel');
      const isMptUnit = (h.subType || '').includes('MPSTDC') || (h.nameEn || '').includes('MPT');
      items.push({
        id: h.id,
        kind: 'hotels',
        subKind: inferredStayKind,
        kindLabel: inferredStayKind === 'resort' ? '🏕️ रिसॉर्ट / लॉज' : inferredStayKind === 'guesthouse' ? '🛏️ गेस्टहाउस / आवास' : '🏨 होटल',
        subLabel: h.subType,
        nameHi: h.nameHi,
        nameEn: h.nameEn,
        area: h.area,
        openingHours: h.openingHours || '24 घंटे रिसेप्शन (चेक-इन नियम पोर्टल पर देखें)',
        priceRange: h.priceRange || (isMptUnit ? 'मध्यम / सरकारी मानक दरें (mpstdc.mponline.gov.in पर देखें)' : 'ताज़ा किराया उपलब्ध नहीं — वेबसाइट पर वेरिफाई करें'),
        contact: h.contact || (isMptUnit ? 'MP पर्यटन हेल्पलाइन: 1800-233-7777' : 'सीधा फोन नंबर उपलब्ध नहीं (वेबसाइट पर देखें)'),
        tags: h.amenities || [],
        extraInfo: '',
        photoInfo: getPhotoForItem('hotels', inferredStayKind, h.id),
        rating: typeof h.rating === 'number' ? h.rating : null,
        ratingSource: h.ratingSource || '',
        officialUrl: h.officialUrl,
        mapUrl: h.mapUrl,
        pendingNote: h.pendingNote,
        favType: 'hotel',
        routeBase: cityId ? '#city/' + cityId : '#district/' + districtSlug
      });
    });

    (DATA.restaurants || []).forEach(function (r) {
      if (r.districtSlug !== districtSlug) return;
      const inferredFoodKind =
        r.foodKind ||
        ((r.subType || '').includes('स्ट्रीट') || (r.subType || '').includes('चाट')
          ? 'street_food'
          : 'restaurant');
      items.push({
        id: r.id,
        kind: 'restaurants',
        subKind: inferredFoodKind,
        kindLabel: inferredFoodKind === 'street_food' ? '🍢 स्ट्रीट फूड' : '🍽️ रेस्टोरेंट / भोजन',
        subLabel: r.subType,
        nameHi: r.nameHi,
        nameEn: r.nameEn,
        area: r.area,
        openingHours: r.openingHours || 'दैनिक समय उपलब्ध नहीं (वेरिफाई करना बाकी है)',
        priceRange: r.priceRange || 'ताज़ा मेन्यू दरें उपलब्ध नहीं (वेरिफाई करना बाकी है)',
        contact: r.contact || 'सीधा फोन नंबर उपलब्ध नहीं (मैप/वेबसाइट पर देखें)',
        tags: r.specialties || [],
        extraInfo: '',
        photoInfo: getPhotoForItem('restaurants', inferredFoodKind, r.id),
        rating: typeof r.rating === 'number' ? r.rating : null,
        ratingSource: r.ratingSource || '',
        officialUrl: r.officialUrl,
        mapUrl: r.mapUrl,
        pendingNote: r.pendingNote,
        favType: 'restaurant',
        routeBase: cityId ? '#city/' + cityId : '#district/' + districtSlug
      });
    });

    (DATA.places || []).forEach(function (p) {
      const match =
        Array.isArray(p.districtSlugs) && p.districtSlugs.indexOf(districtSlug) !== -1;
      if (!match) return;
      const placeSubKind =
        p.category === 'hidden_gems'
          ? 'hidden_gems'
          : p.category === 'temples'
            ? 'temples'
            : p.category === 'national_parks' || p.category === 'waterfalls' || p.category === 'nature'
              ? 'nature'
              : 'heritage';
      items.push({
        id: p.id,
        kind: 'places',
        subKind: placeSubKind,
        kindLabel: p.category === 'hidden_gems' ? '🗺️ कम चर्चित स्थल' : '🏞️ पर्यटन स्थल',
        subLabel: p.bestTime || 'दर्शनीय स्थल',
        nameHi: p.nameHi,
        nameEn: p.nameEn,
        area: p.locationHi,
        openingHours: p.openingHours || p.bestTime || 'प्रवेश समय वेरिफाई करना बाकी है',
        priceRange: p.priceRange || 'प्रवेश शुल्क विवरण वेरिफाई करना बाकी है',
        contact: p.contact || 'MP पर्यटन सहायता: 1800-233-7777',
        tags: [p.category === 'heritage' ? 'धरोहर' : p.category === 'temples' ? 'मंदिर' : p.category === 'national_parks' ? 'नेशनल पार्क' : p.category === 'hidden_gems' ? 'कम चर्चित स्थल' : 'पर्यटन'],
        extraInfo: p.description,
        photoInfo: getPhotoForItem('places', p.category, p.id),
        rating: typeof p.rating === 'number' ? p.rating : null,
        ratingSource: p.ratingSource || '',
        officialUrl: p.officialUrl,
        mapUrl: p.mapUrl,
        pendingNote: '',
        favType: 'place',
        routeBase: '#places'
      });
    });

    if (districtSlug === 'indore' && DATA.indoreSpecial && DATA.indoreSpecial.popularPlaces) {
      DATA.indoreSpecial.popularPlaces.forEach(function (pp) {
        if (pp.id === 'indore-sarafa' || pp.id === 'indore-chappan' || pp.id === 'indore-museum') {
          return;
        }
        const isTemple = pp.id === 'indore-kanchmandir';
        items.push({
          id: pp.id,
          kind: 'places',
          subKind: isTemple ? 'temples' : 'heritage',
          kindLabel: '🏞️ पर्यटन स्थल',
          subLabel: pp.type,
          nameHi: pp.nameHi,
          nameEn: pp.nameEn,
          area: pp.location,
          openingHours: pp.timings || 'समय वेरिफाई करना बाकी है',
          priceRange: pp.entryFee || 'प्रवेश शुल्क वेरिफाई करना बाकी है',
          contact: 'ज़िला पोर्टल indore.nic.in / 1800-233-7777',
          tags: [pp.timings ? 'समय: ' + pp.timings.split('.')[0] : 'इंदौर दर्शन'],
          extraInfo: pp.description,
          photoInfo: getPhotoForItem('places', isTemple ? 'temples' : 'heritage', pp.id),
          rating: typeof pp.rating === 'number' ? pp.rating : null,
          ratingSource: pp.ratingSource || '',
          officialUrl: pp.officialUrl,
          mapUrl: pp.mapUrl,
          pendingNote: pp.entryFee || '',
          favType: 'place',
          routeBase: '#indore'
        });
      });
    }

    return items;
  }

  function renderDistrictPlaceFinder(districtSlug, cityId, distHi, distEn, routeBase, routeQuery) {
    if (state.districtPlaceFinder.slug !== districtSlug) {
      state.districtPlaceFinder = {
        slug: districtSlug,
        category: 'all',
        subFilter: 'all',
        query: '',
        sort: state.districtPlaceFinder.sort || 'rating_desc'
      };
    }
    if (routeQuery) {
      const qCat = routeQuery.get('placecat');
      const qTxt = routeQuery.get('placeq');
      if (qCat) {
        state.districtPlaceFinder.category = qCat;
        state.districtPlaceFinder.subFilter = 'all';
      }
      if (qTxt !== null && qTxt !== undefined) state.districtPlaceFinder.query = qTxt;
    }

    const allItems = getDistrictDirectoryItems(districtSlug, cityId);
    const counts = {
      all: allItems.length,
      hospitals: 0,
      education: 0,
      hotels: 0,
      restaurants: 0,
      places: 0
    };
    allItems.forEach(function (it) {
      if (counts[it.kind] !== undefined) counts[it.kind] += 1;
    });

    const catDefs = [
      { id: 'all', label: '✨ सभी (' + counts.all + ')' },
      { id: 'places', label: '🏞️ आकर्षण व स्थल (' + counts.places + ')' },
      { id: 'restaurants', label: '🍽️ भोजन व रेस्टोरेंट (' + counts.restaurants + ')' },
      { id: 'hotels', label: '🏨 होटल व आवास (' + counts.hotels + ')' },
      { id: 'hospitals', label: '🏥 अस्पताल (' + counts.hospitals + ')' },
      { id: 'education', label: '🎓 कॉलेज व स्कूल (' + counts.education + ')' }
    ];

    const subDefsMap = {
      places: [
        { id: 'all', label: 'सभी आकर्षण' },
        { id: 'heritage', label: '🏛️ ऐतिहासिक व सांस्कृतिक' },
        { id: 'temples', label: '🛕 मंदिर व आध्यात्म' },
        { id: 'nature', label: '🌿 प्रकृति, पार्क व झरने' },
        { id: 'hidden_gems', label: '🗺️ कम चर्चित स्थल' }
      ],
      restaurants: [
        { id: 'all', label: 'सभी भोजन व रेस्टोरेंट' },
        { id: 'restaurant', label: '🥘 रेस्टोरेंट व थाली' },
        { id: 'street_food', label: '🍢 स्ट्रीट फूड व विशेष स्वाद' }
      ],
      hotels: [
        { id: 'all', label: 'सभी आवास विकल्प' },
        { id: 'hotel', label: '🏨 होटल व हेरिटेज स्टे' },
        { id: 'resort', label: '🏕️ रिसॉर्ट व जंगल लॉज' },
        { id: 'guesthouse', label: '🛏️ गेस्टहाउस व बजट आवास' }
      ]
    };
    const activeSubs = subDefsMap[state.districtPlaceFinder.category] || null;
    if (!activeSubs) state.districtPlaceFinder.subFilter = 'all';

    const q = (state.districtPlaceFinder.query || '').trim().toLowerCase();
    const filtered = allItems.filter(function (it) {
      const catOk =
        state.districtPlaceFinder.category === 'all' ||
        it.kind === state.districtPlaceFinder.category;
      const subOk =
        !activeSubs ||
        state.districtPlaceFinder.subFilter === 'all' ||
        it.subKind === state.districtPlaceFinder.subFilter;
      const haystack = (
        it.nameHi +
        ' ' +
        it.nameEn +
        ' ' +
        it.kindLabel +
        ' ' +
        it.subLabel +
        ' ' +
        it.area +
        ' ' +
        it.tags.join(' ') +
        ' ' +
        (it.extraInfo || '')
      ).toLowerCase();
      return catOk && subOk && (!q || haystack.includes(q));
    });

    const sorted = sortItemsByRating(filtered, state.districtPlaceFinder.sort);

    const pillsHtml = catDefs
      .map(function (c) {
        return (
          '<button type="button" class="pill-btn ' +
          (state.districtPlaceFinder.category === c.id ? 'active' : '') +
          '" data-finder-cat="' +
          escapeHtml(c.id) +
          '">' +
          escapeHtml(c.label) +
          '</button>'
        );
      })
      .join('');

    const subPillsHtml = activeSubs
      ? '<div class="sub-filter-pills">' +
        activeSubs
          .map(function (s) {
            return (
              '<button type="button" class="sub-pill-btn ' +
              (state.districtPlaceFinder.subFilter === s.id ? 'active' : '') +
              '" data-finder-sub="' +
              escapeHtml(s.id) +
              '">' +
              escapeHtml(s.label) +
              '</button>'
            );
          })
          .join('') +
        '</div>'
      : '';

    const cardsHtml = sorted.length
      ? '<div class="grid-cards grid-listings-wide mt-2">' +
        sorted
          .map(function (item, idx) {
            const favObj = {
              id: item.id,
              type: item.favType,
              title: item.nameHi,
              subtitle: distHi + ' • ' + item.subLabel,
              route: routeBase
            };
            const showRank = state.districtPlaceFinder.sort === 'rating_desc' && typeof item.rating === 'number';
            const sidePhotoHtml = renderSidePhotoHtml(item.photoInfo, item, item.mapUrl);
            const cardBodyHtml =
              '<div class="card-media-body">' +
              '<div class="card-header">' +
              '<div style="flex:1;min-width:0;">' +
              '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">' +
              (showRank ? '<span class="rank-chip">#' + (idx + 1) + '</span>' : '') +
              '<span class="badge badge-indigo">' +
              escapeHtml(item.kindLabel) +
              '</span>' +
              renderRatingPillHtml(item) +
              '</div>' +
              '<h3 class="card-title mt-1">' +
              escapeHtml(item.nameHi) +
              '</h3>' +
              '<div class="card-subtitle-en">' +
              escapeHtml(item.nameEn) +
              ' • ' +
              escapeHtml(item.subLabel) +
              '</div>' +
              (item.ratingSource
                ? '<div class="rating-source-note">रेटिंग स्रोत: ' + escapeHtml(item.ratingSource) + '</div>'
                : '') +
              '</div>' +
              favButtonHtml(favObj) +
              '</div>' +
              '<div class="compact-info-grid">' +
              '<div class="compact-info-line"><span>📍</span><div><strong>पता:</strong> ' +
              escapeHtml(item.area) +
              '</div></div>' +
              (item.openingHours || item.priceRange
                ? '<div class="compact-info-line"><span>🕒</span><div>' +
                  (item.openingHours ? '<strong>समय:</strong> ' + escapeHtml(item.openingHours) : '') +
                  (item.openingHours && item.priceRange ? ' • ' : '') +
                  (item.priceRange ? '<strong>शुल्क:</strong> ' + escapeHtml(item.priceRange) : '') +
                  '</div></div>'
                : '') +
              (item.contact
                ? '<div class="compact-info-line"><span>📞</span><div><strong>संपर्क:</strong> ' +
                  escapeHtml(item.contact) +
                  '</div></div>'
                : '') +
              '</div>' +
              (item.tags.length
                ? '<div class="tag-row">' +
                  item.tags
                    .slice(0, 3)
                    .map(function (tg) {
                      return '<span class="tag">' + escapeHtml(tg) + '</span>';
                    })
                    .join('') +
                  '</div>'
                : '') +
              (item.pendingNote
                ? '<div style="font-size:0.78rem;color:var(--warn-text);"><span class="badge badge-verify-pending">⚠️ वेरिफाई करना बाकी है</span></div>'
                : '') +
              (item.extraInfo || item.tags.length > 3 || item.pendingNote
                ? '<details class="more-details-toggle">' +
                  '<summary>📋 अधिक जानकारी (सुविधाएं, विवरण व नोट)</summary>' +
                  '<div class="more-details-body">' +
                  (item.extraInfo
                    ? '<div><strong>विवरण:</strong> ' + escapeHtml(item.extraInfo) + '</div>'
                    : '') +
                  (item.tags.length > 3
                    ? '<div><strong>सुविधाएं / विशेषताएं:</strong> ' + escapeHtml(item.tags.join(' • ')) + '</div>'
                    : '') +
                  (item.pendingNote
                    ? '<div class="text-muted"><strong>नोट:</strong> ' + escapeHtml(item.pendingNote) + '</div>'
                    : '') +
                  '</div>' +
                  '</details>'
                : '') +
              '<div class="card-actions">' +
              '<a href="' +
              escapeHtml(item.mapUrl) +
              '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">📸 Google Maps फ़ोटो व पता</a>' +
              (item.officialUrl
                ? '<a href="' +
                  escapeHtml(item.officialUrl) +
                  '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🌐 वेबसाइट</a>'
                : '') +
              '</div>' +
              '</div>';
            return (
              '<article class="card">' +
              (sidePhotoHtml ? '<div class="card-media-row">' + sidePhotoHtml + cardBodyHtml + '</div>' : cardBodyHtml) +
              '</article>'
            );
          })
          .join('') +
        '</div>'
      : '<div class="empty-state mt-2">' +
        '<h3>' +
        (allItems.length
          ? 'इस खोज या श्रेणी के लिए कोई स्थानीय प्रविष्टि नहीं मिली'
          : escapeHtml(distHi) + ' ज़िले के लिए सत्यापित लाइव प्रविष्टियाँ अभी सूचीबद्ध नहीं हैं — काल्पनिक विवरण नहीं जोड़े गए हैं') +
        '</h3>' +
        '<p class="text-muted">आप ऊपर की खोज बदल सकते हैं या नीचे दिए आधिकारिक Google Maps व सरकारी पोर्टल बटन से इस ज़िले के अस्पताल, कॉलेज, होटल, गेस्टहाउस और रेस्टोरेंट देख सकते हैं।</p>' +
        (q || state.districtPlaceFinder.category !== 'all' || state.districtPlaceFinder.subFilter !== 'all'
          ? '<button type="button" id="dist-finder-reset" class="btn btn-secondary btn-sm mt-1">फ़िल्टर रीसेट करें</button>'
          : '') +
        '</div>';

    const gmapsBase = 'https://www.google.com/maps/search/?api=1&query=';
    const distQueryLoc = encodeURIComponent(distEn + ', Madhya Pradesh');

    return (
      '<section class="district-finder-card" id="district-place-finder">' +
      '<div class="district-finder-head">' +
      '<div>' +
      '<h2>🔍 ' +
      escapeHtml(distHi) +
      ' (' +
      escapeHtml(distEn) +
      ') ज़िले के भीतर जगहें खोजें</h2>' +
      '<p class="text-muted" style="margin:0;font-size:0.9rem;">आकर्षण, कम चर्चित स्थल, भोजन/स्ट्रीट फूड, होटल-गेस्टहाउस-रिसॉर्ट, अस्पताल व कॉलेज खोजें — उच्चतम रेटिंग (Highest Rated) सबसे पहले।</p>' +
      '</div>' +
      '<span class="badge badge-verified">⭐ रेटिंग अनुसार क्रमबद्ध: ' +
      sorted.length +
      ' परिणाम</span>' +
      '</div>' +

      '<div class="district-finder-controls">' +
      '<div class="finder-input-wrap">' +
      '<input id="dist-finder-search" type="search" class="input-control" placeholder="' +
      escapeHtml(distHi) +
      ' में खोजें: आकर्षण, भोजन, होटल, गेस्टहाउस, अस्पताल, कॉलेज..." value="' +
      escapeHtml(state.districtPlaceFinder.query) +
      '" />' +
      (state.districtPlaceFinder.query
        ? '<button type="button" id="dist-finder-clear" class="finder-clear-btn" aria-label="खोज साफ़ करें">✕</button>'
        : '') +
      '</div>' +
      '<select id="dist-finder-sort" class="select-control" aria-label="रेटिंग के अनुसार क्रमबद्ध करें">' +
      '<option value="rating_desc" ' +
      (state.districtPlaceFinder.sort === 'rating_desc' ? 'selected' : '') +
      '>⭐ उच्चतम रेटिंग पहले (Highest Rated First)</option>' +
      '<option value="rating_asc" ' +
      (state.districtPlaceFinder.sort === 'rating_asc' ? 'selected' : '') +
      '>⭐ न्यूनतम रेटिंग पहले</option>' +
      '<option value="name_asc" ' +
      (state.districtPlaceFinder.sort === 'name_asc' ? 'selected' : '') +
      '>🔤 नाम के अनुसार (A–Z / क–ज्ञ)</option>' +
      '</select>' +
      '</div>' +

      '<div class="filter-pills">' +
      pillsHtml +
      '</div>' +
      subPillsHtml +
      renderGmapsPhotoBarHtml() +

      cardsHtml +

      '<div class="quick-maps-bar">' +
      '<span class="quick-maps-bar-label">🗺️ ' +
      escapeHtml(distHi) +
      ' ज़िले के सभी लाइव स्थान Google Maps / सरकारी पोर्टल पर देखें:</span>' +
      '<a href="' +
      gmapsBase +
      'Hospitals+in+' +
      distQueryLoc +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🏥 अस्पताल</a>' +
      '<a href="' +
      gmapsBase +
      'Colleges+and+Universities+in+' +
      distQueryLoc +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🎓 कॉलेज</a>' +
      '<a href="' +
      gmapsBase +
      'Best+Hotels+in+' +
      distQueryLoc +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🏨 टॉप होटल</a>' +
      '<a href="' +
      gmapsBase +
      'Best+Restaurants+in+' +
      distQueryLoc +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🍽️ रेस्टोरेंट</a>' +
      '<a href="https://kys.udiseplus.gov.in" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🏫 UDISE+ स्कूल</a>' +
      '<a href="https://aishe.gov.in" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🎓 AISHE कॉलेज</a>' +
      '</div>' +
      '</section>'
    );
  }

  function renderMpMapSection() {
    const allDistricts = getAllDistrictsFlat();
    const activeDist =
      allDistricts.find(function (d) {
        return d.slug === state.selectedMapDistrictSlug;
      }) || allDistricts[0];

    const sortedMapOpts = allDistricts
      .slice()
      .sort(function (a, b) {
        return a.en.localeCompare(b.en);
      })
      .map(function (d) {
        return (
          '<option value="' +
          escapeHtml(d.slug) +
          '" ' +
          (d.slug === activeDist.slug ? 'selected' : '') +
          '>' +
          (d.cityId ? '★ ' : '') +
          escapeHtml(d.hi) +
          ' (' +
          escapeHtml(d.en) +
          ')</option>'
        );
      })
      .join('');

    const targetPage = activeDist.cityId ? '#city/' + activeDist.cityId : '#district/' + activeDist.slug;
    const distMapUrl =
      'https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(activeDist.en + ', Madhya Pradesh');

    const gmapQuery = state.googleMapQuery || 'Madhya Pradesh, India';
    const gmapEmbedUrl =
      'https://maps.google.com/maps?q=' +
      encodeURIComponent(gmapQuery) +
      '&z=' +
      (gmapQuery === 'Madhya Pradesh, India' ? '6' : '11') +
      '&output=embed';
    const gmapExternalUrl =
      'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(gmapQuery);

    const gmapFocusButtons = [
      { label: 'पूरा मध्य प्रदेश', q: 'Madhya Pradesh, India' },
      { label: 'इंदौर', q: 'Indore, Madhya Pradesh' },
      { label: 'भोपाल', q: 'Bhopal, Madhya Pradesh' },
      { label: 'ग्वालियर', q: 'Gwalior, Madhya Pradesh' },
      { label: 'जबलपुर', q: 'Jabalpur, Madhya Pradesh' },
      { label: 'उज्जैन', q: 'Ujjain, Madhya Pradesh' },
      { label: 'सागर', q: 'Sagar, Madhya Pradesh' },
      { label: 'रीवा', q: 'Rewa, Madhya Pradesh' }
    ]
      .map(function (item) {
        const isAct = gmapQuery === item.q;
        return (
          '<button type="button" class="pill-btn ' +
          (isAct ? 'active' : '') +
          '" data-gmap-query="' +
          escapeHtml(item.q) +
          '">' +
          escapeHtml(item.label) +
          '</button>'
        );
      })
      .join('');

    const divLegendColors = {
      chambal: '#CE4EC6',
      gwalior: '#A6D165',
      sagar: '#F2E838',
      rewa: '#5CD6C1',
      shahdol: '#8FAEE6',
      jabalpur: '#63AB34',
      narmadapuram: '#4DC0E8',
      bhopal: '#CB7916',
      ujjain: '#A3D929',
      indore: '#F2711C'
    };
    const divLegendHtml = (DATA.divisions || [])
      .map(function (div) {
        const swatch = divLegendColors[div.id] || div.color || '#E85D26';
        return (
          '<button type="button" class="division-legend-btn" data-legend-div="' +
          escapeHtml(div.id) +
          '" data-legend-hub="' +
          escapeHtml(div.cityPageId || 'indore') +
          '">' +
          '<span class="division-swatch" style="background:' +
          escapeHtml(swatch) +
          ';"></span>' +
          '<span>' +
          escapeHtml(div.nameHi.replace(' संभाग', '')) +
          ' (' +
          div.districts.length +
          ')</span>' +
          '</button>'
        );
      })
      .join('');

    return (
      '<div class="map-explorer-grid">' +
      '<!-- Clean 10-Division Reference-Style MP Map Photo -->' +
      '<div class="mp-map-photo-card">' +
      '<div class="mp-map-photo-head">' +
      '<div>' +
      '<h3 class="card-title" style="margin:0;">🗺️ मध्य प्रदेश के संभाग और ज़िले मानचित्र (10 Divisions & 55 Districts)</h3>' +
      '<p class="text-muted" style="margin:2px 0 0;font-size:0.88rem;">रंग-कोडित 10 संभाग और सभी 55 ज़िलों का स्पष्ट मानचित्र। ज़िले की जानकारी देखने के लिए नीचे सूची से चुनें।</p>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
      '<select id="map-district-select" class="select-control" style="min-width:210px;padding:7px 10px;font-size:0.86rem;" aria-label="ज़िला या शहर चुनें">' +
      sortedMapOpts +
      '</select>' +
      '<button type="button" id="zoom-map-photo-btn" class="btn btn-primary btn-sm">🔍 बड़ा मैप देखें</button>' +
      '<a href="assets/mp-55-districts-map.svg" download="mp-55-districts-map.svg" class="btn btn-outline btn-sm">⬇️ सेव करें</a>' +
      '</div>' +
      '</div>' +
      '<div class="mp-map-photo-frame">' +
      '<img src="assets/mp-55-districts-map.svg" alt="मध्य प्रदेश के संभाग और ज़िले मानचित्र (Madhya Pradesh 55 Districts Map)" class="mp-map-photo-img" id="mp-map-photo-img" />' +
      '</div>' +
      '<div class="division-legend-strip" aria-label="10 संभाग रंग सूचक">' +
      divLegendHtml +
      '</div>' +
      '</div>' +

      '<!-- Selected District / City Info Card -->' +
      '<div class="map-info-panel" id="map-info-panel">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">' +
      '<div>' +
      '<span class="badge badge-primary">' +
      escapeHtml(activeDist.divisionHi) +
      ' • ' +
      escapeHtml(activeDist.regionHi) +
      '</span>' +
      '<h3 class="card-title mt-1" style="font-size:1.45rem;">📍 ' +
      escapeHtml(activeDist.hi) +
      ' <span class="notranslate" translate="no">(' +
      escapeHtml(activeDist.en) +
      ')</span></h3>' +
      '<p class="mt-1" style="margin-bottom:0;">' +
      escapeHtml(activeDist.highlights) +
      '</p>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
      favButtonHtml({
        id: 'dist-' + activeDist.slug,
        type: 'city',
        title: activeDist.hi + ' ज़िला (' + activeDist.en + ')',
        subtitle: activeDist.divisionHi,
        route: targetPage
      }) +
      '<a href="#district/' +
      escapeHtml(activeDist.slug) +
      '" class="btn btn-primary btn-sm">ज़िले की पूरी जानकारी देखें →</a>' +
      (activeDist.cityId
        ? '<a href="#city/' +
          escapeHtml(activeDist.cityId) +
          '" class="btn btn-secondary btn-sm">प्रमुख शहर गाइड</a>'
        : '') +
      '<a href="' +
      escapeHtml(distMapUrl) +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">📍 Google Map</a>' +
      '</div>' +
      '</div>' +
      '<div class="map-info-grid-inner">' +
      '<div class="info-row"><span class="info-row-icon">🏛️</span><div><strong>प्रसिद्ध स्थान:</strong> ' +
      escapeHtml((activeDist.famousPlaces || []).slice(0, 3).join(', ')) +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🚆</span><div><strong>रेल:</strong> ' +
      escapeHtml(activeDist.train) +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🛣️</span><div><strong>सड़क/बस:</strong> ' +
      escapeHtml(activeDist.road) +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">✈️</span><div><strong>एयरपोर्ट & समय:</strong> ' +
      escapeHtml(activeDist.airport) +
      ' • ' +
      escapeHtml(activeDist.bestTime) +
      '</div></div>' +
      '</div>' +
      '</div>' +

      '<!-- Embedded Google Map on Home Page -->' +
      '<div class="gmap-embed-card">' +
      '<div class="mp-map-photo-head">' +
      '<div>' +
      '<h3 class="card-title" style="margin:0;">🌐 Google Map — मध्य प्रदेश (लाइव मानचित्र)</h3>' +
      '<p class="text-muted" style="margin:2px 0 0;font-size:0.88rem;">सड़क मार्ग, दिशाएं और शहर खोजने के लिए नीचे किसी भी शहर को चुनें या मैप ज़ूम करें।</p>' +
      '</div>' +
      '<a href="' +
      escapeHtml(gmapExternalUrl) +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Google Maps में खोलें ↗</a>' +
      '</div>' +
      '<div class="filter-pills mb-2">' +
      gmapFocusButtons +
      '</div>' +
      '<div class="gmap-frame-wrap">' +
      '<iframe class="gmap-iframe" title="मध्य प्रदेश Google Map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="' +
      escapeHtml(gmapEmbedUrl) +
      '"></iframe>' +
      '</div>' +
      '<p class="text-muted mt-1" style="font-size:0.8rem;margin-bottom:0;">नोट: लाइव Google Map देखने के लिए इंटरनेट कनेक्शन आवश्यक है; ऑफ़लाइन होने पर ऊपर दिया गया संभाग-ज़िला मानचित्र हमेशा काम करता है।</p>' +
      '</div>' +
      '</div>'
    );
  }

  // ==========================================================
  // Page Renderers
  // ==========================================================
  function renderHome() {
    const cities = DATA.cities || [];
    const cityCardsHtml = cities
      .map(function (c) {
        const favObj = {
          id: 'city-' + c.id,
          type: 'city',
          title: c.nameHi + ' (' + c.nameEn + ')',
          subtitle: c.tagline,
          route: '#city/' + c.id
        };
        return (
          '<article class="card">' +
          '<div class="card-banner" style="background:' +
          c.color +
          '">' +
          '<div>' +
          '<div style="font-size:1.25rem;font-weight:800;">' +
          escapeHtml(c.nameHi) +
          ' <span style="font-weight:500;font-size:0.9rem;opacity:0.9;">(' +
          escapeHtml(c.nameEn) +
          ')</span></div>' +
          '<div style="font-size:0.82rem;opacity:0.92;">' +
          escapeHtml(c.region) +
          '</div>' +
          '</div>' +
          '<span class="card-banner-icon" aria-hidden="true">' +
          c.icon +
          '</span>' +
          '</div>' +
          '<div class="card-header">' +
          '<span class="badge badge-indigo">' +
          escapeHtml(c.tagline) +
          '</span>' +
          favButtonHtml(favObj) +
          '</div>' +
          '<p style="margin:0;">' +
          escapeHtml(c.shortDesc) +
          '</p>' +
          '<div class="tag-row">' +
          c.famousPlaces
            .slice(0, 3)
            .map(function (p) {
              return '<span class="tag">📍 ' + escapeHtml(p.split('(')[0].trim()) + '</span>';
            })
            .join('') +
          '</div>' +
          '<div class="card-actions">' +
          '<a href="#city/' +
          escapeHtml(c.id) +
          '" class="btn btn-primary btn-sm">शहर गाइड देखें</a>' +
          (c.hasSpecialPage
            ? '<a href="#indore" class="btn btn-secondary btn-sm">इंदौर गाइड</a>'
            : '') +
          '<a href="' +
          escapeHtml(c.mapUrl) +
          '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">मैप</a>' +
          '</div>' +
          '</article>'
        );
      })
      .join('');

    const html =
      '<!-- Hero -->' +
      '<section class="hero">' +
      '<div class="container hero-grid">' +
      '<div>' +
      '<span class="hero-kicker">' + escapeHtml(getUiText('heroKicker')) + '</span>' +
      '<h1>' + escapeHtml(getUiText('heroTitle')) + '</h1>' +
      '<p>' + escapeHtml(getUiText('heroDesc')) + '</p>' +
      '<div class="search-panel">' +
      '<label for="global-city-search" class="skip-link">' + escapeHtml(getUiText('searchPlaceholder')) + '</label>' +
      '<div class="search-row">' +
      '<div class="search-input-wrap">' +
      '<span class="search-icon" aria-hidden="true">🔍</span>' +
      '<input id="global-city-search" type="search" class="search-input" placeholder="' + escapeHtml(getUiText('searchPlaceholder')) + '" autocomplete="off" />' +
      '<button type="button" id="global-search-clear" class="search-clear-btn" hidden aria-label="खोज साफ़ करें">✕</button>' +
      '</div>' +
      '<button type="button" id="global-search-go" class="search-submit-btn">' + escapeHtml(getUiText('searchBtn')) + '</button>' +
      '</div>' +
      '<div id="global-search-dropdown" class="search-results-dropdown" hidden></div>' +
      '</div>' +
      '<div class="quick-city-chips" aria-label="प्रमुख शहर त्वरित लिंक">' +
      '<a href="#indore" class="chip-link">🍲 इंदौर</a>' +
      '<a href="#city/bhopal" class="chip-link">🏞️ भोपाल</a>' +
      '<a href="#city/ujjain" class="chip-link">🛕 उज्जैन</a>' +
      '<a href="#city/gwalior" class="chip-link">🏰 ग्वालियर</a>' +
      '<a href="#city/jabalpur" class="chip-link">🌊 जबलपुर</a>' +
      '<a href="#city/sagar" class="chip-link">🦢 सागर</a>' +
      '<a href="#city/rewa" class="chip-link">🐅 रीवा</a>' +
      '</div>' +
      '</div>' +
      '<div class="hero-stats-card">' +
      '<h2 style="margin:0 0 6px;font-size:1.15rem;color:#FFE082;">एक नज़र में मध्य प्रदेश</h2>' +
      '<p style="margin:0;font-size:0.9rem;color:#DCE6F2;">बाघ राज्य (Tiger State), 3 यूनेस्को विश्व धरोहरें, पवित्र नर्मदा-शिप्रा नदियाँ और मालवा से बघेलखंड तक समृद्ध संस्कृति।</p>' +
      '<div class="hero-stats-grid">' +
      '<div class="stat-tile"><div class="stat-num">55 ज़िले</div><div class="stat-label">10 प्रशासनिक संभाग</div></div>' +
      '<div class="stat-tile"><div class="stat-num">3 UNESCO</div><div class="stat-label">खजुराहो, सांची, भीमबेटका</div></div>' +
      '<div class="stat-tile"><div class="stat-num">6 श्रेणियां</div><div class="stat-label">पार्क, मंदिर, झरने व संग्रहालय</div></div>' +
      '<div class="stat-tile"><div class="stat-num">112 / 108</div><div class="stat-label">24x7 आपातकालीन सहायता</div></div>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</section>' +

      '<!-- Major Cities Cards -->' +
      '<section class="section">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">मध्य प्रदेश के प्रमुख शहर (Major Cities)</h2>' +
      '<p class="section-subtitle">हर शहर के पेज पर जानें: लोकेशन, ट्रेन/बस/एयरपोर्ट मार्ग, मशहूर जगहें, खाना, संस्कृति और घूमने का सही समय।</p>' +
      '</div>' +
      '<a href="#districts" class="btn btn-outline">सभी 55 ज़िले देखें →</a>' +
      '</div>' +
      '<div class="grid-cards">' +
      cityCardsHtml +
      '</div>' +
      '</div>' +
      '</section>' +

      '<!-- All 55 Districts of MP Interactive Explorer -->' +
      '<section class="section section-alt">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">🗺️ मध्य प्रदेश के सभी 55 ज़िले (All 55 Districts of MP)</h2>' +
      '<p class="section-subtitle">सभी 10 संभागों के 55 ज़िले — अपना ज़िला चुनें, खोजें या किसी भी ज़िले के टैग पर क्लिक करके जानकारी देखें।</p>' +
      '</div>' +
      '<span class="badge badge-primary">कुल 55 ज़िले (नए ज़िलों सहित)</span>' +
      '</div>' +
      renderHomeDistrictExplorer() +
      '</div>' +
      '</section>' +

      '<!-- Interactive Map & Regional Highlights -->' +
      '<section class="section">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">मध्य प्रदेश का नक्शा व क्षेत्रीय झलक</h2>' +
      '<p class="section-subtitle">नक्शे पर किसी भी शहर को चुनकर तुरंत उसकी यात्रा और कनेक्टिविटी जानकारी देखें।</p>' +
      '</div>' +
      '<a href="#districts" class="btn btn-primary btn-sm">संभाग व ज़िला-वार सूची खोलें</a>' +
      '</div>' +
      renderMpMapSection() +
      '</div>' +
      '</section>' +

      '<!-- Quick Feature Pillars -->' +
      '<section class="section">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">खास सेक्शन्स (Explore Key Sections)</h2>' +
      '<p class="section-subtitle">निवासियों और यात्रियों दोनों की रोज़मर्रा और यात्रा से जुड़ी ज़रूरतों के लिए तैयार।</p>' +
      '</div>' +
      '</div>' +
      '<div class="grid-cards">' +
      '<div class="card">' +
      '<span class="badge badge-primary">इंदौर गाइड</span>' +
      '<h3 class="card-title">🍲 इंदौर: स्वाद और विरासत</h3>' +
      '<p>राजवाड़ा, लाल बाग, सराफा बाज़ार, छप्पन दुकान, आसपास के शहरों से दूरी और सुबह-दोपहर-शाम का फूड प्लानर।</p>' +
      '<div class="card-actions"><a href="#indore" class="btn btn-primary btn-sm">इंदौर ज़िला गाइड खोलें →</a></div>' +
      '</div>' +
      '<div class="card">' +
      '<span class="badge badge-secondary">पर्यटन गाइड</span>' +
      '<h3 class="card-title">🏞️ घूमने की जगहें (6 श्रेणियां)</h3>' +
      '<p>नेशनल पार्क, ऐतिहासिक धरोहर, मंदिर, संग्रहालय, झरने और प्राकृतिक स्थल — फ़िल्टर व आधिकारिक लिंक के साथ।</p>' +
      '<div class="card-actions"><a href="#places" class="btn btn-secondary btn-sm">घूमने की जगहें देखें →</a></div>' +
      '</div>' +
      '<div class="card">' +
      '<span class="badge badge-indigo">स्वास्थ्य व सहायता</span>' +
      '<h3 class="card-title">🏥 अस्पताल और ज़रूरी सेवाएं</h3>' +
      '<p>इंदौर, भोपाल, ग्वालियर, जबलपुर, उज्जैन, सागर व रीवा के प्रमुख अस्पतालों के पते, स्पेशियलिटी, फोन और 108/112 आपातकालीन नंबर।</p>' +
      '<div class="card-actions"><a href="#hospitals" class="btn btn-outline btn-sm">अस्पताल डायरेक्टरी खोलें →</a></div>' +
      '</div>' +
      '</div>' +
      '<div class="grid-2 mt-3">' +
      '<div class="card" style="background:var(--surface-soft);border-color:#C6D6EC;">' +
      '<span class="badge badge-indigo">शिक्षा व क्षेत्रीय भाषाएं</span>' +
      '<h3 class="card-title mt-1">🎓 स्कूल, कॉलेज, विश्वविद्यालय व म.प्र. की भाषाएं</h3>' +
      '<p class="text-muted" style="margin:4px 0 0;">IIT, IIM, AIIMS, राज्य विश्वविद्यालय, प्रमुख स्कूल, आधिकारिक स्कूल/कॉलेज पोर्टल और मालवी-बुंदेली-बघेली-गोंडी भाषाएं।</p>' +
      '<div class="card-actions"><a href="#education" class="btn btn-outline btn-sm">🎓 शिक्षा व भाषा डायरेक्टरी खोलें →</a></div>' +
      '</div>' +
      '<div class="card" style="background:var(--surface-soft);border-color:#F7CBB4;">' +
      '<span class="badge badge-primary">नागरिक सुविधा (Citizen Service)</span>' +
      '<h3 class="card-title mt-1">🛣️ टूटी सड़क या गड्ढे की रिपोर्ट करें</h3>' +
      '<p class="text-muted" style="margin:4px 0 0;">फ़ोटो अपलोड करें, पता लिखें या मैप पर पिन करें और समस्या की संक्षिप्त जानकारी जोड़ें।</p>' +
      '<div class="card-actions"><a href="#road-report" class="btn btn-primary btn-sm">🛣️ सड़क रिपोर्ट दर्ज करें →</a></div>' +
      '</div>' +
      '</div>' +
      '<div class="card mt-3" style="background:var(--surface-soft);border-color:#F2D07B;">' +
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">' +
      '<div>' +
      '<span class="badge badge-indigo">आपकी राय महत्वपूर्ण है</span>' +
      '<h3 class="card-title mt-1">💬 वेबसाइट कैसी लगी? सुझाव साझा करें</h3>' +
      '<p class="text-muted" style="margin:4px 0 0;">स्टार रेटिंग दें, बताएं कि क्या पसंद आया और हम इसे और बेहतर कैसे बना सकते हैं।</p>' +
      '</div>' +
      '<a href="#feedback" class="btn btn-secondary btn-sm">💬 फ़ीडबैक दें →</a>' +
      '</div>' +
      '</div>' +
      renderSourcesBox(
        [
          { label: 'मध्य प्रदेश पर्यटन आधिकारिक पोर्टल (mptourism.com)', url: 'https://www.mptourism.com' },
          { label: 'मध्य प्रदेश शासन पोर्टल (mp.gov.in)', url: 'https://mp.gov.in' },
          { label: 'इंदौर, भोपाल, ग्वालियर, जबलपुर, उज्जैन, सागर व रीवा ज़िला पोर्टल्स (.nic.in)', url: 'https://indore.nic.in' }
        ],
        LAST_UPDATED_GLOBAL,
        'टिकट कीमतें, बस समय सारणी और लाइव फ्लाइट शेड्यूल समय के साथ बदलते रहते हैं — ऐसे विवरणों पर “वेरिफाई करना बाकी है” दर्शाया गया है।'
      ) +
      '</div>' +
      '</section>';

    return html;
  }

  function renderCityPage(cityId, routeQuery) {
    const city = (DATA.cities || []).find(function (c) {
      return c.id === cityId;
    });
    if (!city) {
      return (
        '<section class="section"><div class="container"><div class="empty-state">' +
        '<h2>शहर नहीं मिला</h2><p>कृपया होम पेज से सही शहर चुनें।</p>' +
        '<a href="#home" class="btn btn-primary mt-2">होम पर लौटें</a></div></div></section>'
      );
    }

    const favObj = {
      id: 'city-' + city.id,
      type: 'city',
      title: city.nameHi + ' (' + city.nameEn + ')',
      subtitle: city.tagline,
      route: '#city/' + city.id
    };

    const cityPlaces = (DATA.places || []).filter(function (p) {
      return p.cityId === city.id;
    });
    const cityHospitals = (DATA.hospitals || []).filter(function (h) {
      return h.cityId === city.id;
    });

    return (
      '<section class="page-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">होम</a> / <span>शहर गाइड</span> / <span>' +
      escapeHtml(city.nameHi) +
      '</span></div>' +
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:14px;">' +
      '<div>' +
      '<h1>' +
      escapeHtml(city.icon) +
      ' ' +
      escapeHtml(city.nameHi) +
      ' (' +
      escapeHtml(city.nameEn) +
      ')</h1>' +
      '<p>' +
      escapeHtml(city.tagline) +
      ' • ' +
      escapeHtml(city.region) +
      '</p>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      favButtonHtml(favObj) +
      '<a href="' +
      escapeHtml(city.mapUrl) +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">📍 Google Map</a>' +
      '<a href="' +
      escapeHtml(city.officialUrl) +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🌐 आधिकारिक पोर्टल</a>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      renderDistrictSwitcherBar(city.id) +
      (city.hasSpecialPage
        ? '<div class="notice-box notice-guide">' +
        '<span>🍲</span>' +
        '<div style="flex:1;"><strong>इंदौर फूड व ट्रैवल गाइड:</strong> राजवाड़ा, सराफा बाज़ार, छप्पन दुकान, दूरी तालिका और सुबह-दोपहर-शाम के खान-पान सुझाव विस्तार से देखें।</div>' +
        '<a href="#indore" class="btn btn-primary btn-sm">इंदौर फूड व स्थान खोलें →</a>' +
        '</div>'
        : '') +

      (function () {
        const meta = getDistrictMetaBySlugOrCity(city.id);
        return renderDistrictDailyEnvCard(meta.dist || { slug: city.id, hi: city.nameHi, en: city.nameEn }, meta.div);
      })() +

      renderDistrictPlaceFinder(city.id, city.id, city.nameHi, city.nameEn, '#city/' + city.id, routeQuery) +

      '<div class="notice-box notice-emergency mt-2">' +
      '<span>🚨</span>' +
      '<div><strong>आपातकालीन व स्थानीय यात्री सहायता:</strong> पुलिस/फायर/सहायता: <strong>112</strong> • एम्बुलेंस: <strong>108</strong> • स्वास्थ्य हेल्पलाइन: <strong>104</strong> • सीएम हेल्पलाइन: <strong>181</strong> • म.प्र. पर्यटन सहायता: <strong>1800-233-7777</strong> • रेल मदद: <strong>139</strong> • महिला सहायता: <strong>1091</strong></div>' +
      '</div>' +

      '<div class="grid-2">' +
      '<div class="card">' +
      '<h2 class="card-title">📍 मध्य प्रदेश में स्थिति (Location in MP)</h2>' +
      '<p>' +
      escapeHtml(city.locationInMp) +
      '</p>' +
      '<h3 class="card-title mt-2">🌤️ घूमने का अच्छा समय (Best Time to Visit)</h3>' +
      '<p>' +
      escapeHtml(city.bestTime) +
      '</p>' +
      '</div>' +

      '<div class="card">' +
      '<h2 class="card-title">🚆 ट्रेन, बस व एयरपोर्ट से कैसे पहुंचें (How to Reach)</h2>' +
      '<div class="info-block-list">' +
      '<div class="info-row"><span class="info-row-icon">🚆</span><div><strong>रेल मार्ग (Train):</strong> ' +
      escapeHtml(city.howToReach.train) +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🚌</span><div><strong>सड़क व बस (Bus/Road):</strong> ' +
      escapeHtml(city.howToReach.busRoad) +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">✈️</span><div><strong>हवाई मार्ग (Airport):</strong> ' +
      escapeHtml(city.howToReach.airport) +
      '</div></div>' +
      '</div>' +
      '</div>' +
      '</div>' +

      '<div class="grid-2 mt-3">' +
      '<div class="card">' +
      '<h2 class="card-title">🏛️ मशहूर घूमने की जगहें (Famous Places)</h2>' +
      '<ul class="sources-list" style="font-size:0.96rem;color:var(--text);">' +
      city.famousPlaces
        .map(function (p) {
          return '<li>' + escapeHtml(p) + '</li>';
        })
        .join('') +
      '</ul>' +
      (cityPlaces.length
        ? '<div class="card-actions"><a href="#places?city=' +
        escapeHtml(city.id) +
        '" class="btn btn-secondary btn-sm">' +
        escapeHtml(city.nameHi) +
        ' के ' +
        cityPlaces.length +
        ' पर्यटन स्थल विस्तार से देखें →</a></div>'
        : '') +
      '</div>' +

      '<div class="card">' +
      '<h2 class="card-title">🍲 प्रसिद्ध खान-पान (Famous Food)</h2>' +
      '<ul class="sources-list" style="font-size:0.96rem;color:var(--text);">' +
      city.famousFood
        .map(function (f) {
          return '<li>' + escapeHtml(f) + '</li>';
        })
        .join('') +
      '</ul>' +
      '<h3 class="card-title mt-2">🎭 स्थानीय संस्कृति व त्योहार (Culture & Festivals)</h3>' +
      '<p style="margin:0;">' +
      escapeHtml(city.cultureAndFestivals) +
      '</p>' +
      '</div>' +
      '</div>' +

      (cityHospitals.length
        ? '<div class="card mt-3">' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">' +
        '<div><h2 class="card-title">🏥 ' +
        escapeHtml(city.nameHi) +
        ' के प्रमुख अस्पताल व आपातकालीन जानकारी</h2>' +
        '<p class="text-muted" style="margin:2px 0 0;">' +
        cityHospitals.length +
        ' सत्यापित अस्पताल सूचीबद्ध हैं (आपातकाल में 108 / 112 पर कॉल करें)।</p></div>' +
        '<a href="#hospitals?city=' +
        escapeHtml(city.id) +
        '" class="btn btn-primary btn-sm">अस्पताल सूची देखें →</a>' +
        '</div></div>'
        : '') +

      renderSourcesBox(city.sources, city.lastUpdated, city.verifyNotes) +
      '</div>' +
      '</section>'
    );
  }

  function renderIndoreSpecial() {
    const ind = DATA.indoreSpecial;
    if (!ind) return '';

    const distancesHtml = ind.distances
      .map(function (d) {
        const dirUrl =
          'https://www.google.com/maps/dir/Indore,+Madhya+Pradesh/' +
          encodeURIComponent(d.cityEn + ', Madhya Pradesh');
        return (
          '<div class="distance-card">' +
          '<div style="font-weight:700;color:var(--indigo);">' +
          escapeHtml(d.cityHi) +
          ' <span class="card-subtitle-en">(' +
          escapeHtml(d.cityEn) +
          ')</span></div>' +
          '<div class="distance-km">' +
          escapeHtml(d.km) +
          '</div>' +
          '<div class="text-muted" style="font-size:0.82rem;">' +
          escapeHtml(d.note) +
          '</div>' +
          '<a href="' +
          escapeHtml(dirUrl) +
          '" target="_blank" rel="noopener noreferrer" style="font-size:0.8rem;font-weight:700;margin-top:4px;">🧭 दिशाएं देखें ↗</a>' +
          '</div>'
        );
      })
      .join('');

    const placesHtml = ind.popularPlaces
      .map(function (p) {
        const favObj = {
          id: p.id,
          type: 'place',
          title: p.nameHi + ' (' + p.nameEn + ')',
          subtitle: p.location,
          route: '#indore'
        };
        const photoCat = p.id === 'indore-sarafa' || p.id === 'indore-chappan' ? 'street_food' : p.id === 'indore-kanchmandir' ? 'temples' : 'heritage';
        const photoKind = p.id === 'indore-sarafa' || p.id === 'indore-chappan' ? 'restaurants' : 'places';
        const photoInfo = getPhotoForItem(photoKind, photoCat, p.id);
        const sidePhotoHtml = renderSidePhotoHtml(photoInfo, p, p.mapUrl);
        return (
          '<article class="card">' +
          '<div class="card-media-row">' +
          sidePhotoHtml +
          '<div class="card-media-body">' +
          '<div class="card-header">' +
          '<div><span class="badge badge-primary">' +
          escapeHtml(p.type) +
          '</span><h3 class="card-title mt-1">' +
          escapeHtml(p.nameHi) +
          '</h3><div class="card-subtitle-en">' +
          escapeHtml(p.nameEn) +
          '</div></div>' +
          favButtonHtml(favObj) +
          '</div>' +
          '<div class="compact-info-grid">' +
          '<div class="compact-info-line"><span>📍</span><div><strong>स्थान:</strong> ' +
          escapeHtml(p.location) +
          '</div></div>' +
          '<div class="compact-info-line"><span>🕒</span><div><strong>समय:</strong> ' +
          escapeHtml(p.timings) +
          ' • <strong>प्रवेश:</strong> ' +
          escapeHtml(p.entryFee) +
          '</div></div>' +
          '</div>' +
          '<div class="card-actions">' +
          '<a href="' +
          escapeHtml(p.mapUrl) +
          '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">📸 Google Maps फ़ोटो व पता</a>' +
          '<a href="' +
          escapeHtml(p.officialUrl) +
          '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🌐 लिंक</a>' +
          '</div>' +
          '</div>' +
          '</div>' +
          '</article>'
        );
      })
      .join('');

    const dishesHtml = ind.famousDishes
      .map(function (d) {
        const photoInfo = getPhotoForItem('restaurants', 'street_food', d.id);
        const hasExactImg = photoInfo && !photoInfo.isPlaceholder && photoInfo.src;
        const gDishUrl = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(d.nameEn + ' Indore Madhya Pradesh');
        return (
          '<div class="card">' +
          (hasExactImg
            ? '<div class="card-photo-wrap">' +
              '<img src="' + escapeHtml(photoInfo.src) + '" alt="' + escapeHtml(d.nameHi) + '" class="card-photo" loading="lazy" />' +
              '<span class="card-photo-caption">' + escapeHtml(photoInfo.caption || d.nameHi) + '</span>' +
              '</div>'
            : '') +
          '<h3 class="card-title">🍽️ ' +
          escapeHtml(d.nameHi) +
          '</h3>' +
          '<div class="card-subtitle-en">' +
          escapeHtml(d.nameEn) +
          '</div>' +
          '<p style="margin:0;font-size:0.88rem;">' +
          escapeHtml(d.desc) +
          '</p>' +
          (!hasExactImg
            ? '<div class="mt-2"><a href="' + escapeHtml(gDishUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">📸 Google Maps पर स्वाद व दुकानें देखें ↗</a></div>'
            : '') +
          '</div>'
        );
      })
      .join('');

    const slotKeys =
      state.indoreFoodTab === 'all'
        ? ['morning', 'afternoon', 'evening']
        : [state.indoreFoodTab];

    const plannerSectionsHtml = slotKeys
      .map(function (slotKey) {
        const slot = ind.foodPlanner[slotKey];
        const spotsHtml = slot.spots
          .map(function (s) {
            const favObj = {
              id: s.id,
              type: 'food',
              title: s.nameHi + ' (' + s.nameEn + ')',
              subtitle: s.area,
              route: '#indore'
            };
            const foodKind = slotKey === 'afternoon' ? 'restaurant' : 'street_food';
            const photoInfo = getPhotoForItem('restaurants', foodKind, s.id);
            const sidePhotoHtml = renderSidePhotoHtml(photoInfo, s, s.mapUrl);
            return (
              '<article class="card">' +
              '<div class="card-media-row">' +
              sidePhotoHtml +
              '<div class="card-media-body">' +
              '<div class="card-header">' +
              '<div><h4 class="card-title">' +
              escapeHtml(s.nameHi) +
              '</h4><div class="card-subtitle-en">' +
              escapeHtml(s.nameEn) +
              ' • ' +
              escapeHtml(s.area) +
              '</div></div>' +
              favButtonHtml(favObj) +
              '</div>' +
              '<div class="tag-row">' +
              s.specialties
                .slice(0, 3)
                .map(function (sp) {
                  return '<span class="tag">🍴 ' + escapeHtml(sp) + '</span>';
                })
                .join('') +
              '</div>' +
              '<div style="font-size:0.78rem;color:var(--warn-text);"><span class="badge badge-verify-pending">⚠️ वेरिफाई करना बाकी है</span> ' +
              escapeHtml(s.pendingNote) +
              '</div>' +
              '<div class="card-actions">' +
              '<a href="' +
              escapeHtml(s.mapUrl) +
              '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">📸 Google Maps फ़ोटो व पता</a>' +
              (s.officialUrl
                ? '<a href="' +
                escapeHtml(s.officialUrl) +
                '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🌐 वेबसाइट</a>'
                : '') +
              '</div>' +
              '</div>' +
              '</div>' +
              '</article>'
            );
          })
          .join('');

        return (
          '<div class="mt-3">' +
          '<h3 style="margin:0 0 4px;color:var(--indigo);">' +
          escapeHtml(slot.titleHi) +
          '</h3>' +
          '<p class="text-muted" style="margin:0 0 14px;">' +
          escapeHtml(slot.subtitle) +
          '</p>' +
          '<div class="grid-cards grid-listings-wide">' +
          spotsHtml +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    return (
      '<section class="page-hero indore-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">होम</a> / <a href="#districts">55 ज़िले</a> / <span>इंदौर</span></div>' +
      '<h1>🍲 इंदौर ज़िला (Indore District Guide)</h1>' +
      '<p>' +
      escapeHtml(ind.intro) +
      '</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;">' +
      '<a href="#city/indore" class="btn btn-outline btn-sm">🌦️ इंदौर मौसम, AQI व सभी संस्थान</a>' +
      '<a href="#hospitals?city=indore" class="btn btn-outline btn-sm">🏥 इंदौर के अस्पताल</a>' +
      '</div>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">📍 इंदौर की स्थिति व आसपास के शहरों से दूरी</h2>' +
      '<p class="section-subtitle">' +
      escapeHtml(ind.locationSummary) +
      '</p>' +
      '</div>' +
      '</div>' +
      '<div class="distance-grid">' +
      distancesHtml +
      '</div>' +
      '</div>' +
      '</section>' +

      '<section class="section section-alt">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">🏛️ इंदौर की प्रमुख घूमने की जगहें (Popular Places)</h2>' +
      '<p class="section-subtitle">राजवाड़ा, लाल बाग पैलेस, सराफा बाज़ार, छप्पन दुकान, कांच मंदिर और केंद्रीय संग्रहालय की सत्यापित जानकारी।</p>' +
      '</div>' +
      '</div>' +
      renderGmapsPhotoBarHtml() +
      '<div class="grid-cards grid-listings-wide mt-2">' +
      placesHtml +
      '</div>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">😋 इंदौर के 4 सबसे मशहूर स्वाद (Iconic Dishes)</h2>' +
      '<p class="section-subtitle">पोहा-जलेबी, कचौरी, भुट्टे का कीस और सर्दियों का गराडू — हर जायके की पहचान।</p>' +
      '</div>' +
      '</div>' +
      '<div class="grid-4">' +
      dishesHtml +
      '</div>' +
      '</div>' +
      '</section>' +

      '<section class="section section-alt">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">🕒 दिन के समय के अनुसार खाने के सुझाव (Food Guide by Time of Day)</h2>' +
      '<p class="section-subtitle">सुबह पोहा-जलेबी व चाय, दोपहर में थाली या दाल-बाफला, और शाम-रात में चाट, कचौरी, भुट्टे का कीस व सराफा के स्नैक्स।</p>' +
      '</div>' +
      '</div>' +
      '<div class="tabs-row" role="tablist" aria-label="समय के अनुसार भोजन चुनें">' +
      '<button type="button" class="tab-btn ' +
      (state.indoreFoodTab === 'all' ? 'active' : '') +
      '" data-food-tab="all">✨ पूरे दिन की गाइड</button>' +
      '<button type="button" class="tab-btn ' +
      (state.indoreFoodTab === 'morning' ? 'active' : '') +
      '" data-food-tab="morning">🌅 सुबह (पोहा-जलेबी व चाय)</button>' +
      '<button type="button" class="tab-btn ' +
      (state.indoreFoodTab === 'afternoon' ? 'active' : '') +
      '" data-food-tab="afternoon">☀️ दोपहर (थाली / दाल-बाफला)</button>' +
      '<button type="button" class="tab-btn ' +
      (state.indoreFoodTab === 'evening' ? 'active' : '') +
      '" data-food-tab="evening">🌙 शाम व रात (छप्पन / सराफा)</button>' +
      '</div>' +
      plannerSectionsHtml +
      renderSourcesBox(
        ind.sources,
        ind.lastUpdated,
        'दुकानों की प्रति-प्लेट कीमतें, साप्ताहिक अवकाश और ताज़ा खुलने-बंद होने का समय बदल सकता है, जिसे प्रत्येक कार्ड पर “वेरिफाई करना बाकी है” के रूप में दिखाया गया है।'
      ) +
      '</div>' +
      '</section>'
    );
  }

  function renderPlacesPage(routeQuery) {
    if (routeQuery && routeQuery.get('city')) {
      state.placesFilter.city = routeQuery.get('city');
    }
    if (routeQuery && routeQuery.get('cat')) {
      state.placesFilter.category = routeQuery.get('cat');
    }

    const categories = DATA.placeCategories || [];
    const cities = DATA.cities || [];
    const places = DATA.places || [];

    const filtered = sortItemsByRating(
      places.filter(function (p) {
        const catOk =
          state.placesFilter.category === 'all' ||
          p.category === state.placesFilter.category;
        const cityOk =
          state.placesFilter.city === 'all' || p.cityId === state.placesFilter.city;
        const q = state.placesFilter.query.trim().toLowerCase();
        const qOk =
          !q ||
          (p.nameHi + ' ' + p.nameEn + ' ' + p.locationHi + ' ' + p.description)
            .toLowerCase()
            .includes(q);
        return catOk && cityOk && qOk;
      }),
      state.placesFilter.sort
    );

    const catPillsHtml = categories
      .map(function (c) {
        return (
          '<button type="button" class="pill-btn ' +
          (state.placesFilter.category === c.id ? 'active' : '') +
          '" data-place-cat="' +
          escapeHtml(c.id) +
          '">' +
          c.icon +
          ' ' +
          escapeHtml(c.labelHi) +
          '</button>'
        );
      })
      .join('');

    const cityOptsHtml =
      '<option value="all">सभी शहर / क्षेत्र (All Cities)</option>' +
      cities
        .map(function (c) {
          return (
            '<option value="' +
            escapeHtml(c.id) +
            '" ' +
            (state.placesFilter.city === c.id ? 'selected' : '') +
            '>' +
            escapeHtml(c.nameHi) +
            ' (' +
            escapeHtml(c.nameEn) +
            ') क्षेत्र</option>'
          );
        })
        .join('');

    const cardsHtml = filtered.length
      ? filtered
        .map(function (p) {
          const catObj =
            categories.find(function (c) {
              return c.id === p.category;
            }) || {};
          const favObj = {
            id: p.id,
            type: 'place',
            title: p.nameHi + ' (' + p.nameEn + ')',
            subtitle: p.locationHi,
            route: '#places'
          };
          const photoInfo = getPhotoForItem('places', p.category, p.id);
          const sidePhotoHtml = renderSidePhotoHtml(photoInfo, p, p.mapUrl);
          const bodyHtml =
            '<div class="card-media-body">' +
            '<div class="card-header">' +
            '<div>' +
            '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">' +
            '<span class="badge badge-secondary">' +
            (catObj.icon || '') +
            ' ' +
            escapeHtml(catObj.labelHi || '') +
            '</span>' +
            renderRatingPillHtml(p) +
            '</div>' +
            '<h3 class="card-title mt-1">' +
            escapeHtml(p.nameHi) +
            '</h3>' +
            '<div class="card-subtitle-en">' +
            escapeHtml(p.nameEn) +
            '</div>' +
            '</div>' +
            favButtonHtml(favObj) +
            '</div>' +
            '<p style="margin:0;">' +
            escapeHtml(p.description) +
            '</p>' +
            '<div class="info-block-list">' +
            '<div class="info-row"><span class="info-row-icon">📍</span><div><strong>लोकेशन:</strong> ' +
            escapeHtml(p.locationHi) +
            '</div></div>' +
            '<div class="info-row"><span class="info-row-icon">🌤️</span><div><strong>अच्छा समय:</strong> ' +
            escapeHtml(p.bestTime) +
            '</div></div>' +
            (p.openingHours
              ? '<div class="info-row"><span class="info-row-icon">🕒</span><div><strong>खुलने का समय:</strong> ' +
                escapeHtml(p.openingHours) +
                '</div></div>'
              : '') +
            (p.priceRange
              ? '<div class="info-row"><span class="info-row-icon">💰</span><div><strong>प्रवेश शुल्क:</strong> ' +
                escapeHtml(p.priceRange) +
                '</div></div>'
              : '') +
            '<div class="info-row"><span class="info-row-icon">🧭</span><div><strong>लगभग यात्रा विवरण:</strong> ' +
            escapeHtml(p.travelDetails) +
            '</div></div>' +
            '</div>' +
            '<div class="card-actions">' +
            '<a href="' +
            escapeHtml(p.officialUrl) +
            '" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">🌐 आधिकारिक जानकारी</a>' +
            '<a href="' +
            escapeHtml(p.mapUrl) +
            '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">📸 Google Maps फ़ोटो व मैप</a>' +
            '</div>' +
            '</div>';
          return (
            '<article class="card">' +
            '<div class="card-media-row">' +
            sidePhotoHtml +
            bodyHtml +
            '</div>' +
            '</article>'
          );
        })
        .join('')
      : '<div class="empty-state"><h3>कोई पर्यटन स्थल नहीं मिला</h3><p>कृपया श्रेणी या शहर फ़िल्टर बदलकर पुनः प्रयास करें।</p></div>';

    return (
      '<section class="page-hero places-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">होम</a> / <span>घूमने की जगहें</span></div>' +
      '<h1>🏞️ मध्य प्रदेश में घूमने की जगहें (Places to Visit)</h1>' +
      '<p>नेशनल पार्क, ऐतिहासिक धरोहर, मंदिर, संग्रहालय, झरने और प्राकृतिक स्थलों को श्रेणी व शहर के अनुसार खोजें।</p>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      '<div class="filter-bar">' +
      '<div class="filter-pills" style="flex:1 1 100%;">' +
      catPillsHtml +
      '</div>' +
      '<select id="places-city-select" class="select-control" aria-label="शहर के अनुसार फ़िल्टर करें">' +
      cityOptsHtml +
      '</select>' +
      '<select id="places-sort-select" class="select-control" aria-label="रेटिंग अनुसार क्रमबद्ध करें">' +
      '<option value="rating_desc" ' + (state.placesFilter.sort === 'rating_desc' ? 'selected' : '') + '>⭐ उच्चतम रेटिंग पहले</option>' +
      '<option value="name_asc" ' + (state.placesFilter.sort === 'name_asc' ? 'selected' : '') + '>🔤 नाम अनुसार (A–Z)</option>' +
      '</select>' +
      '<input id="places-search-input" type="search" class="input-control" style="flex:1;" placeholder="जगह का नाम लिखें (जैसे: कान्हा, सांची, धुआंधार, संग्रहालय)..." value="' +
      escapeHtml(state.placesFilter.query) +
      '" />' +
      '</div>' +

      '<p class="text-muted mb-2">कुल <strong>' +
      filtered.length +
      '</strong> स्थान दिखाए जा रहे हैं</p>' +
      renderGmapsPhotoBarHtml() +
      '<div class="grid-cards grid-listings-wide mt-2">' +
      cardsHtml +
      '</div>' +

      renderSourcesBox(
        [
          { label: 'MP Tourism Official (mptourism.com)', url: 'https://www.mptourism.com' },
          { label: 'MP Tribal Museum (mptribalmuseum.com)', url: 'https://mptribalmuseum.com' },
          { label: 'MP Directorate of Archaeology (mparchaeology.com)', url: 'https://mparchaeology.com' }
        ],
        LAST_UPDATED_GLOBAL,
        'जंगल सफारी परमिट शुल्क, बोटिंग/रोपवे किराया और मंदिर विशेष दर्शन स्लॉट मौसमी व प्रशासनिक नियमों पर निर्भर करते हैं — जहाँ लिखा है वहाँ “वेरिफाई करना बाकी है”।'
      ) +
      '</div>' +
      '</section>'
    );
  }

  function renderHospitalsPage(routeQuery) {
    if (routeQuery && routeQuery.get('city')) {
      state.hospitalsFilter.city = routeQuery.get('city');
    }

    const hospitals = DATA.hospitals || [];
    const cities = DATA.cities || [];
    const services = DATA.essentialServices || [];

    const filtered = sortItemsByRating(
      hospitals.filter(function (h) {
        const cityOk =
          state.hospitalsFilter.city === 'all' || h.cityId === state.hospitalsFilter.city;
        const typeOk =
          state.hospitalsFilter.type === 'all' ||
          (state.hospitalsFilter.type === 'govt' && h.category.includes('सरकारी')) ||
          (state.hospitalsFilter.type === 'private' && !h.category.includes('सरकारी'));
        const q = state.hospitalsFilter.query.trim().toLowerCase();
        const qOk =
          !q ||
          (h.nameHi + ' ' + h.nameEn + ' ' + h.cityHi + ' ' + h.address + ' ' + h.specialties.join(' '))
            .toLowerCase()
            .includes(q);
        return cityOk && typeOk && qOk;
      }),
      state.hospitalsFilter.sort
    );

    const cityOptsHtml =
      '<option value="all">सभी शहर (All Cities)</option>' +
      cities
        .map(function (c) {
          return (
            '<option value="' +
            escapeHtml(c.id) +
            '" ' +
            (state.hospitalsFilter.city === c.id ? 'selected' : '') +
            '>' +
            escapeHtml(c.nameHi) +
            ' (' +
            escapeHtml(c.nameEn) +
            ')</option>'
          );
        })
        .join('');

    const hospitalCardsHtml = filtered.length
      ? filtered
        .map(function (h) {
          const favObj = {
            id: h.id,
            type: 'hospital',
            title: h.nameHi,
            subtitle: h.cityHi + ' • ' + h.address,
            route: '#hospitals?city=' + h.cityId
          };
          const photoInfo = getPhotoForItem('hospitals', h.category, h.id);
          const hasHospPhoto = photoInfo && !photoInfo.isPlaceholder && photoInfo.src;
          return (
            '<article class="card">' +
            (hasHospPhoto
              ? '<div class="card-photo-wrap">' +
                '<img src="' +
                escapeHtml(photoInfo.src) +
                '" alt="' +
                escapeHtml(h.nameHi) +
                '" class="card-photo" loading="lazy" />' +
                '<span class="card-photo-caption">' +
                escapeHtml(photoInfo.caption) +
                '</span>' +
                '</div>'
              : '') +
            '<div class="card-header">' +
            '<div>' +
            '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">' +
            '<span class="badge badge-indigo">' +
            escapeHtml(h.cityHi) +
            ' • ' +
            escapeHtml(h.category) +
            '</span>' +
            renderRatingPillHtml(h) +
            '</div>' +
            '<h3 class="card-title mt-1">' +
            escapeHtml(h.nameHi) +
            '</h3>' +
            '<div class="card-subtitle-en">' +
            escapeHtml(h.nameEn) +
            '</div>' +
            '</div>' +
            favButtonHtml(favObj) +
            '</div>' +
            '<div class="info-block-list">' +
            '<div class="info-row"><span class="info-row-icon">📍</span><div><strong>पता:</strong> ' +
            escapeHtml(h.address) +
            '</div></div>' +
            '<div class="info-row"><span class="info-row-icon">📞</span><div><strong>संपर्क:</strong> ' +
            escapeHtml(h.phone) +
            (h.email ? '<br><span class="text-muted">ईमेल: ' + escapeHtml(h.email) + '</span>' : '') +
            '</div></div>' +
            '</div>' +
            '<div><strong style="font-size:0.88rem;">उपलब्ध स्पेशियलिटी (Specialties):</strong>' +
            '<div class="tag-row mt-1">' +
            h.specialties
              .map(function (sp) {
                return '<span class="tag">' + escapeHtml(sp) + '</span>';
              })
              .join('') +
            '</div></div>' +
            '<div><strong style="font-size:0.88rem;">सुविधाएं:</strong> <span class="text-muted" style="font-size:0.88rem;">' +
            escapeHtml(h.facilities.join(' • ')) +
            '</span></div>' +
            '<div><span class="badge badge-verified">✓ ' +
            escapeHtml(h.verifiedSource) +
            '</span></div>' +
            '<div><span class="badge badge-verify-pending">⚠️ वेरिफाई करना बाकी है</span> <span style="font-size:0.82rem;color:var(--warn-text);">' +
            escapeHtml(h.pendingNote) +
            '</span></div>' +
            '<div class="card-actions">' +
            '<a href="' +
            escapeHtml(h.mapUrl) +
            '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">📍 मैप लिंक</a>' +
            '<a href="' +
            escapeHtml(h.officialUrl) +
            '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🌐 आधिकारिक वेबसाइट</a>' +
            '</div>' +
            '</article>'
          );
        })
        .join('')
      : '<div class="empty-state"><h3>कोई अस्पताल नहीं मिला</h3><p>फ़िल्टर या खोज शब्द बदलकर पुनः प्रयास करें।</p></div>';

    const servicesHtml = services
      .map(function (s) {
        return (
          '<div class="card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
          '<h3 class="card-title">' +
          escapeHtml(s.nameHi) +
          '</h3>' +
          '<span class="badge badge-primary" style="font-size:0.95rem;">' +
          escapeHtml(s.number) +
          '</span>' +
          '</div>' +
          '<div class="card-subtitle-en">' +
          escapeHtml(s.nameEn) +
          '</div>' +
          '<p style="margin:0;">' +
          escapeHtml(s.desc) +
          '</p>' +
          '</div>'
        );
      })
      .join('');

    return (
      '<section class="page-hero hospitals-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">होम</a> / <span>अस्पताल व ज़रूरी सेवाएं</span></div>' +
      '<h1>🏥 अस्पताल और ज़रूरी सेवाएं (Hospitals & Essential Services)</h1>' +
      '<p>इंदौर व मध्य प्रदेश के अन्य प्रमुख शहरों के सरकारी, ट्रस्ट और निजी अस्पतालों की सत्यापित पते, स्पेशियलिटी व संपर्क जानकारी।</p>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      '<div class="notice-box notice-emergency">' +
      '<span style="font-size:1.5rem;">🚨</span>' +
      '<div>' +
      '<strong>आपातकालीन सलाह (Emergency Advisory):</strong> किसी भी गंभीर चिकित्सा संकट, दुर्घटना या जीवन-रक्षक स्थिति में वेबसाइट खोजने में समय न गंवाएं — तुरंत स्थानीय आपातकालीन सेवाओं <strong>108 (एम्बुलेंस)</strong>, <strong>112 (एकीकृत आपातकालीन सहायता)</strong> या <strong>104 (स्वास्थ्य हेल्पलाइन)</strong> पर कॉल करें।' +
      '</div>' +
      '</div>' +

      '<div class="notice-box notice-guide">' +
      '<span style="font-size:1.4rem;">🧭</span>' +
      '<div>' +
      '<strong>सही अस्पताल कैसे चुनें? (हम किसी को “सबसे अच्छा” घोषित नहीं करते):</strong> बिना ठोस तुलनात्मक प्रमाण के किसी एक अस्पताल को “सर्वश्रेष्ठ” कहना सही नहीं है। कृपया अपनी आवश्यकता के अनुसार <strong>(1) ज़रूरी स्पेशियलिटी</strong> (जैसे कार्डियक, ट्रॉमा, जनरल), <strong>(2) नज़दीकी लोकेशन</strong>, <strong>(3) उपलब्ध सुविधाएं</strong> (ICU, ब्लड बैंक, आयुष्मान/बीमा पैनल) और <strong>(4) सत्यापित रोगी अनुभव व NABH/सरकारी मान्यता</strong> के आधार पर निर्णय लें।' +
      '</div>' +
      '</div>' +

      '<div class="filter-bar">' +
      '<select id="hosp-city-select" class="select-control" aria-label="शहर चुनें">' +
      cityOptsHtml +
      '</select>' +
      '<select id="hosp-type-select" class="select-control" aria-label="अस्पताल प्रकार चुनें">' +
      '<option value="all" ' +
      (state.hospitalsFilter.type === 'all' ? 'selected' : '') +
      '>सभी प्रकार (सरकारी / ट्रस्ट / निजी)</option>' +
      '<option value="govt" ' +
      (state.hospitalsFilter.type === 'govt' ? 'selected' : '') +
      '>सरकारी मेडिकल कॉलेज / अस्पताल</option>' +
      '<option value="private" ' +
      (state.hospitalsFilter.type === 'private' ? 'selected' : '') +
      '>ट्रस्ट व निजी अस्पताल</option>' +
      '</select>' +
      '<select id="hosp-sort-select" class="select-control" aria-label="रेटिंग अनुसार क्रमबद्ध करें">' +
      '<option value="rating_desc" ' + (state.hospitalsFilter.sort === 'rating_desc' ? 'selected' : '') + '>⭐ उच्चतम रेटिंग पहले</option>' +
      '<option value="name_asc" ' + (state.hospitalsFilter.sort === 'name_asc' ? 'selected' : '') + '>🔤 नाम अनुसार</option>' +
      '</select>' +
      '<input id="hosp-search-input" type="search" class="input-control" style="flex:1;" placeholder="अस्पताल का नाम या स्पेशियलिटी खोजें (जैसे: कार्डियोलॉजी, MY, AIIMS, भोपाल)..." value="' +
      escapeHtml(state.hospitalsFilter.query) +
      '" />' +
      '</div>' +

      '<p class="text-muted mb-2"><strong>' +
      filtered.length +
      '</strong> अस्पताल प्रदर्शित किए जा रहे हैं</p>' +
      '<div class="grid-cards">' +
      hospitalCardsHtml +
      '</div>' +

      '<div class="section-head mt-3" style="margin-top:36px;">' +
      '<div>' +
      '<h2 class="section-title">☎️ मध्य प्रदेश की ज़रूरी हेल्पलाइन सेवाएं (Essential Services)</h2>' +
      '<p class="section-subtitle">यात्रा, स्वास्थ्य, सुरक्षा और नागरिक सहायता के आधिकारिक टोल-फ्री नंबर।</p>' +
      '</div>' +
      '</div>' +
      '<div class="grid-cards">' +
      servicesHtml +
      '</div>' +

      renderSourcesBox(
        [
          { label: 'इंदौर ज़िला अस्पताल व स्वास्थ्य सूची (indore.nic.in)', url: 'https://indore.nic.in' },
          { label: 'AIIMS Bhopal (aiimsbhopal.edu.in)', url: 'https://www.aiimsbhopal.edu.in' },
          { label: 'GMC Bhopal / GRMC Gwalior / NSCBMC Jabalpur / BMC Sagar / SSMC Rewa', url: 'https://www.nscbmc.ac.in' },
          { label: 'Bombay Hospital / Choithram / Medanta / CARE CHL Official Portals', url: 'https://www.medanta.org' }
        ],
        LAST_UPDATED_GLOBAL,
        'लाइव बेड उपलब्धता, डॉक्टर ओपीडी समय, परामर्श शुल्क और सत्यापित यूज़र रेटिंग समय के साथ बदलते हैं — इन्हें कॉल करके वेरिफाई करना बाकी है।'
      ) +
      '</div>' +
      '</section>'
    );
  }

  function renderHomeDistrictExplorer() {
    const divisions = DATA.divisions || [];
    const allDistricts = [];
    divisions.forEach(function (div) {
      div.districts.forEach(function (dist) {
        allDistricts.push(Object.assign({}, dist, {
          divisionId: div.id,
          divisionHi: div.nameHi,
          regionHi: div.regionHi,
          color: div.color || '#E85D26',
          cityPageId: div.cityPageId
        }));
      });
    });

    const sortedDistricts = allDistricts.slice().sort(function (a, b) {
      return a.en.localeCompare(b.en);
    });

    const selectOpts =
      '<option value="">-- 55 ज़िलों में से कोई ज़िला चुनें (Select Any District) --</option>' +
      sortedDistricts
        .map(function (d) {
          const target = d.cityId ? '#city/' + d.cityId : '#district/' + d.slug;
          return (
            '<option value="' +
            escapeHtml(target) +
            '">' +
            escapeHtml(d.hi) +
            ' (' +
            escapeHtml(d.en) +
            ') — ' +
            escapeHtml(d.divisionHi) +
            '</option>'
          );
        })
        .join('');

    const divTabsHtml =
      '<button type="button" class="division-pill ' +
      (state.homeDistrictDivision === 'all' ? 'active' : '') +
      '" data-home-div="all">सभी 10 संभाग (' +
      allDistricts.length +
      ')</button>' +
      divisions
        .map(function (div) {
          return (
            '<button type="button" class="division-pill ' +
            (state.homeDistrictDivision === div.id ? 'active' : '') +
            '" data-home-div="' +
            escapeHtml(div.id) +
            '">' +
            '<span class="district-chip-dot" style="background:' +
            escapeHtml(div.color || '#E85D26') +
            ';"></span>' +
            escapeHtml(div.nameHi.replace(' संभाग', '')) +
            ' (' +
            div.districts.length +
            ')</button>'
          );
        })
        .join('');

    const q = (state.homeDistrictQuery || '').trim().toLowerCase();
    const hasActiveFilter = q.length > 0 || state.homeDistrictDivision !== 'all';

    const visibleDistricts = hasActiveFilter
      ? allDistricts.filter(function (d) {
        const divOk =
          state.homeDistrictDivision === 'all' || d.divisionId === state.homeDistrictDivision;
        const qOk =
          !q ||
          (d.hi + ' ' + d.en + ' ' + d.divisionHi + ' ' + d.regionHi + ' ' + (d.highlights || ''))
            .toLowerCase()
            .includes(q);
        return divOk && qOk;
      })
      : [];

    const resultsAreaHtml = hasActiveFilter
      ? visibleDistricts.length
        ? '<div class="district-chips-wall">' +
        visibleDistricts
          .map(function (d) {
            const target = d.cityId ? '#city/' + d.cityId : '#district/' + d.slug;
            const displayName =
              state.lang === 'en'
                ? escapeHtml(d.en)
                : escapeHtml(d.hi) +
                ' <span class="text-muted notranslate" translate="no" style="font-size:0.75rem;">(' +
                escapeHtml(d.en) +
                ')</span>';
            return (
              '<a href="' +
              escapeHtml(target) +
              '" class="district-chip ' +
              (d.cityId ? 'is-hub' : '') +
              '" title="' +
              escapeHtml(d.divisionHi) +
              '">' +
              '<span class="district-chip-dot" style="background:' +
              escapeHtml(d.color) +
              ';"></span>' +
              (d.cityId ? '★ ' : '') +
              displayName +
              '</a>'
            );
          })
          .join('') +
        '</div>' +
        '<p class="text-muted mt-2" style="font-size:0.82rem;margin-bottom:0;">मिले ज़िले: <strong>' +
        visibleDistricts.length +
        '</strong> • किसी भी ज़िले पर क्लिक करके उसके भीतर <strong>अस्पताल, कॉलेज, होटल, रेस्टोरेंट (उच्चतम रेटिंग अनुसार)</strong> व पूरी जानकारी देखें।</p>'
        : '<p class="text-muted" style="margin:8px 0 0;">“' +
        escapeHtml(state.homeDistrictQuery) +
        '” के लिए कोई ज़िला नहीं मिला — अन्य नाम लिखकर खोजें।</p>'
      : '<div class="district-search-hint">' +
      '<span>🔍 ऊपर सर्च बॉक्स में किसी भी ज़िले का नाम लिखें (जैसे: <strong>इंदौर, धार, मैहर, सागर, रीवा</strong>), या ड्रॉपडाउन / संभाग चुनें।</span>' +
      '</div>';

    return (
      '<div class="district-explorer-box">' +
      '<div class="district-picker-bar">' +
      '<input id="home-district-search" type="search" class="input-control" placeholder="ज़िला खोजें... (55 ज़िलों में से नाम लिखें)" value="' +
      escapeHtml(state.homeDistrictQuery) +
      '" />' +
      '<select id="home-district-select" class="select-control" aria-label="मध्य प्रदेश के सभी 55 ज़िलों में से चुनें">' +
      selectOpts +
      '</select>' +
      '<a href="#districts" class="btn btn-secondary">सभी 55 ज़िले व नक्शा →</a>' +
      '</div>' +
      '<div class="filter-pills mb-2">' +
      divTabsHtml +
      '</div>' +
      resultsAreaHtml +
      '</div>'
    );
  }

  function renderDistrictDetailPage(slug, routeQuery) {
    const divisions = DATA.divisions || [];
    let foundDiv = null;
    let foundDist = null;

    divisions.forEach(function (div) {
      div.districts.forEach(function (dist) {
        if (dist.slug === slug) {
          foundDiv = div;
          foundDist = dist;
        }
      });
    });

    if (!foundDist || !foundDiv) {
      return (
        '<section class="section"><div class="container"><div class="empty-state">' +
        '<h2>ज़िला नहीं मिला</h2><p>कृपया मध्य प्रदेश के 55 ज़िलों की सूची से सही ज़िला चुनें।</p>' +
        '<a href="#districts" class="btn btn-primary mt-2">सभी 55 ज़िले देखें</a></div></div></section>'
      );
    }

    const mapUrl =
      'https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(foundDist.en + ', Madhya Pradesh');
    const hubCity = (DATA.cities || []).find(function (c) {
      return c.id === foundDiv.cityPageId;
    });
    const favObj = {
      id: 'dist-' + foundDist.slug,
      type: 'city',
      title: foundDist.hi + ' ज़िला (' + foundDist.en + ')',
      subtitle: foundDiv.nameHi + ' • ' + foundDiv.regionHi,
      route: '#district/' + foundDist.slug
    };

    return (
      '<section class="page-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">होम</a> / <a href="#districts">55 ज़िले</a> / <span>' +
      escapeHtml(foundDist.hi) +
      '</span></div>' +
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:14px;">' +
      '<div>' +
      '<span class="badge" style="background:rgba(255,255,255,0.18);color:#FFE082;margin-bottom:8px;">' +
      escapeHtml(foundDiv.nameHi) +
      ' • ' +
      escapeHtml(foundDiv.regionHi) +
      '</span>' +
      '<h1>📍 ' +
      escapeHtml(foundDist.hi) +
      ' ज़िला (' +
      escapeHtml(foundDist.en) +
      ' District)</h1>' +
      '<p>संभागीय मुख्यालय: ' +
      escapeHtml(foundDiv.hq) +
      ' • मध्य प्रदेश के 55 ज़िलों में से एक</p>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      favButtonHtml(favObj) +
      '<a href="' +
      escapeHtml(mapUrl) +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">📍 Google Map</a>' +
      '<a href="' +
      escapeHtml(foundDist.nicUrl || 'https://mp.gov.in') +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🌐 आधिकारिक पोर्टल</a>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      renderDistrictSwitcherBar(foundDist.slug) +
      renderDistrictDailyEnvCard(foundDist, foundDiv) +
      renderDistrictPlaceFinder(foundDist.slug, foundDist.cityId || foundDiv.cityPageId || '', foundDist.hi, foundDist.en, '#district/' + foundDist.slug, routeQuery) +
      '<div class="notice-box notice-emergency mt-2">' +
      '<span>🚨</span>' +
      '<div><strong>आपातकालीन व स्थानीय सहायता:</strong> पुलिस/फायर: <strong>112</strong> • एम्बुलेंस: <strong>108</strong> • स्वास्थ्य: <strong>104</strong> • सीएम हेल्पलाइन: <strong>181</strong> • पर्यटन: <strong>1800-233-7777</strong> • रेल: <strong>139</strong> • महिला: <strong>1091</strong> | <em>सुझाव: ' +
      escapeHtml(getRegionalClimateProfile(foundDiv.id).tipsHi) +
      '</em></div>' +
      '</div>' +
      '<div class="grid-2">' +
      '<div class="card">' +
      '<h2 class="card-title">✨ ज़िले का परिचय व प्रमुख पहचान</h2>' +
      '<p>' +
      escapeHtml(
        foundDist.highlights ||
        'यह मध्य प्रदेश के ' + foundDiv.nameHi + ' का एक महत्वपूर्ण ज़िला है।'
      ) +
      '</p>' +
      '<div class="info-block-list mt-2">' +
      '<div class="info-row"><span class="info-row-icon">🏛️</span><div><strong>संभाग (Division):</strong> ' +
      escapeHtml(foundDiv.nameHi) +
      ' (' +
      escapeHtml(foundDiv.nameEn) +
      ') • मुख्यालय: ' +
      escapeHtml(foundDiv.hq) +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🧭</span><div><strong>अंचल (Region):</strong> ' +
      escapeHtml(foundDiv.regionHi) +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🌤️</span><div><strong>घूमने का अच्छा समय (Best Time):</strong> ' +
      escapeHtml(foundDist.bestTime || 'अक्टूबर से मार्च') +
      '</div></div>' +
      '</div>' +
      '</div>' +

      '<div class="card">' +
      '<h2 class="card-title">🚆 कैसे पहुंचें (Train, Road & Airport)</h2>' +
      '<div class="info-block-list">' +
      '<div class="info-row"><span class="info-row-icon">🚆</span><div><strong>रेल मार्ग (Train):</strong> ' +
      escapeHtml(foundDist.train || 'समीपस्थ रेलवे जंक्शन से जुड़ा।') +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🚌</span><div><strong>सड़क व बस मार्ग (Road/Bus):</strong> ' +
      escapeHtml(foundDist.road || 'राज्य व राष्ट्रीय राजमार्गों से जुड़ा।') +
      ' <span class="text-muted">(ताज़ा बस समय व किराया वेरिफाई करना बाकी है।)</span></div></div>' +
      '<div class="info-row"><span class="info-row-icon">✈️</span><div><strong>निकटतम एयरपोर्ट (Airport):</strong> ' +
      escapeHtml(foundDist.airport || 'नज़दीकी प्रमुख शहर एयरपोर्ट से सड़क द्वारा जुड़ा।') +
      '</div></div>' +
      '</div>' +
      '</div>' +
      '</div>' +

      '<div class="grid-2 mt-3">' +
      '<div class="card">' +
      '<h2 class="card-title">🏞️ प्रसिद्ध स्थान व पर्यटन (Famous Places)</h2>' +
      '<ul class="sources-list" style="font-size:0.96rem;color:var(--text);">' +
      (foundDist.famousPlaces || [])
        .map(function (fp) {
          return '<li>' + escapeHtml(fp) + '</li>';
        })
        .join('') +
      '</ul>' +
      '<div class="card-actions">' +
      '<a href="#places" class="btn btn-secondary btn-sm">सभी पर्यटन स्थल देखें →</a>' +
      '</div>' +
      '</div>' +

      '<div class="card">' +
      '<h2 class="card-title">🍲 खान-पान, स्थानीय संस्कृति व त्योहार</h2>' +
      '<p>' +
      escapeHtml(foundDist.foodAndCulture || 'पारंपरिक मध्य भारतीय संस्कृति व स्थानीय उत्सव।') +
      '</p>' +
      '<div class="notice-box notice-verify" style="margin-bottom:10px;">' +
      '<span>⚠️</span><div>स्थानीय भोजनालयों के सटीक पते, टिकट दरें व जिला अस्पतालों की लाइव ओपीडी जानकारी <strong>वेरिफाई करना बाकी है</strong>।</div>' +
      '</div>' +
      '<div class="card-actions">' +
      (foundDist.cityId
        ? '<a href="#city/' +
          escapeHtml(foundDist.cityId) +
          '" class="btn btn-primary btn-sm">इस शहर का पूरा पेज खोलें →</a>'
        : hubCity
          ? '<a href="#city/' +
            escapeHtml(hubCity.id) +
            '" class="btn btn-primary btn-sm">संभागीय शहर: ' +
            escapeHtml(hubCity.nameHi) +
            ' देखें →</a>'
          : '') +
      '<a href="#hospitals" class="btn btn-outline btn-sm">अस्पताल व 108/112 सेवाएं</a>' +
      '</div>' +
      '</div>' +
      '</div>' +

      renderSourcesBox(
        [
          { label: foundDist.hi + ' आधिकारिक ज़िला/शासन पोर्टल', url: foundDist.nicUrl || 'https://mp.gov.in' },
          { label: 'मध्य प्रदेश शासन पोर्टल (mp.gov.in)', url: 'https://mp.gov.in' },
          { label: 'मध्य प्रदेश पर्यटन बोर्ड (mptourism.com)', url: 'https://www.mptourism.com' }
        ],
        LAST_UPDATED_GLOBAL,
        'ज़िले के प्रमुख स्थान व रेल/सड़क मार्ग सत्यापित हैं; विशिष्ट स्थानीय दुकानों के पते, ताज़ा बस समय सारणी और लाइव अस्पताल विवरण वेरिफाई करना बाकी है।'
      ) +
      '</div>' +
      '</section>'
    );
  }

  function renderDistrictsPage() {
    const divisions = DATA.divisions || [];
    const q = state.districtsFilter.query.trim().toLowerCase();

    const divOptions =
      '<option value="all">सभी 10 संभाग (All 10 Divisions)</option>' +
      divisions
        .map(function (d) {
          return (
            '<option value="' +
            escapeHtml(d.id) +
            '" ' +
            (state.districtsFilter.division === d.id ? 'selected' : '') +
            '>' +
            escapeHtml(d.nameHi) +
            ' (' +
            d.districts.length +
            ' ज़िले)</option>'
          );
        })
        .join('');

    const filteredDivs = divisions
      .filter(function (d) {
        return state.districtsFilter.division === 'all' || d.id === state.districtsFilter.division;
      })
      .map(function (d) {
        const matchedDistricts = d.districts.filter(function (dist) {
          if (!q) return true;
          return (dist.hi + ' ' + dist.en + ' ' + d.nameHi + ' ' + d.regionHi)
            .toLowerCase()
            .includes(q);
        });
        return Object.assign({}, d, { matchedDistricts: matchedDistricts });
      })
      .filter(function (d) {
        return d.matchedDistricts.length > 0;
      });

    const divCardsHtml = filteredDivs.length
      ? filteredDivs
        .map(function (d) {
          return (
            '<article class="card">' +
            '<div class="card-header">' +
            '<div>' +
            '<span class="badge badge-indigo">' +
            escapeHtml(d.regionHi) +
            '</span>' +
            '<h3 class="card-title mt-1">' +
            escapeHtml(d.nameHi) +
            '</h3>' +
            '<div class="card-subtitle-en">' +
            escapeHtml(d.nameEn) +
            ' • मुख्यालय: ' +
            escapeHtml(d.hq) +
            '</div>' +
            '</div>' +
            '<span class="badge badge-primary">' +
            d.matchedDistricts.length +
            ' ज़िले</span>' +
            '</div>' +
            '<div class="tag-row">' +
            d.matchedDistricts
              .map(function (dist) {
                const targetHash = dist.cityId ? '#city/' + dist.cityId : '#district/' + dist.slug;
                const distLabel =
                  state.lang === 'en'
                    ? escapeHtml(dist.en)
                    : escapeHtml(dist.hi) +
                    ' <span class="text-muted notranslate" translate="no" style="font-size:0.76rem;">(' +
                    escapeHtml(dist.en) +
                    ')</span>';
                return (
                  '<a href="' +
                  escapeHtml(targetHash) +
                  '" class="district-chip ' +
                  (dist.cityId ? 'is-hub' : '') +
                  '">' +
                  '<span class="district-chip-dot" style="background:' +
                  escapeHtml(d.color || '#E85D26') +
                  ';"></span>' +
                  (dist.cityId ? '★ ' : '') +
                  distLabel +
                  '</a>'
                );
              })
              .join('') +
            '</div>' +
            (d.cityPageId
              ? '<div class="card-actions"><a href="#city/' +
              escapeHtml(d.cityPageId) +
              '" class="btn btn-outline btn-sm">प्रमुख संभागीय शहर गाइड देखें →</a></div>'
              : '') +
            '</article>'
          );
        })
        .join('')
      : '<div class="empty-state"><h3>कोई ज़िला नहीं मिला</h3><p>अन्य नाम लिखकर खोजें।</p></div>';

    return (
      '<section class="page-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">होम</a> / <span>ज़िले व नक्शा</span></div>' +
      '<h1>🗺️ मध्य प्रदेश के 10 संभाग और 55 ज़िले</h1>' +
      '<p>संवादात्मक नक्शे और संभाग-वार ज़िला सूची (नए ज़िलों मऊगंज, मैहर व पांढुर्णा सहित) के माध्यम से अपने क्षेत्र को खोजें।</p>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      renderMpMapSection() +
      '</div>' +
      '</section>' +

      '<section class="section section-alt">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">संभाग और ज़िला-वार संपूर्ण सूची (55 Districts)</h2>' +
      '<p class="section-subtitle">तारांकित (★) ज़िलों पर क्लिक करके सीधे उनका विस्तृत शहर पेज खोला जा सकता है।</p>' +
      '</div>' +
      '</div>' +
      '<div class="filter-bar">' +
      '<select id="dist-div-select" class="select-control" aria-label="संभाग चुनें">' +
      divOptions +
      '</select>' +
      '<input id="dist-search-input" type="search" class="input-control" style="flex:1;" placeholder="ज़िले का नाम खोजें (जैसे: मऊगंज, धार, सतना, पन्ना, रतलाम)..." value="' +
      escapeHtml(state.districtsFilter.query) +
      '" />' +
      '</div>' +
      '<div class="grid-cards">' +
      divCardsHtml +
      '</div>' +
      renderMpLanguagesSection() +
      renderSourcesBox(
        [{ label: 'मध्य प्रदेश शासन आधिकारिक पोर्टल (mp.gov.in)', url: 'https://mp.gov.in' }],
        LAST_UPDATED_GLOBAL,
        'प्रत्येक छोटे ज़िले की विस्तृत तहसील-वार स्थानीय गाइड आगे जोड़ी जाएगी (विस्तृत ज़िला प्रोफाइल वेरिफाई करना बाकी है)।'
      ) +
      '</div>' +
      '</section>'
    );
  }

  function renderRoadReportPage() {
    const allDistricts = getAllDistrictsFlat().sort(function (a, b) {
      return a.en.localeCompare(b.en);
    });
    const draft = state.roadDraft;
    const issueTypes = [
      'बड़े गड्ढे (Potholes)',
      'टूटी डामर / उखड़ी सड़क',
      'जलभराव (Waterlogging)',
      'धंसी हुई सड़क / किनारा कटाव',
      'खुला मैनहोल / नाली समस्या'
    ];

    const distOpts = allDistricts
      .map(function (d) {
        return (
          '<option value="' +
          escapeHtml(d.slug) +
          '" ' +
          (draft.districtSlug === d.slug ? 'selected' : '') +
          '>' +
          escapeHtml(d.hi) +
          ' (' +
          escapeHtml(d.en) +
          ')</option>'
        );
      })
      .join('');

    const issueChipsHtml = issueTypes
      .map(function (t) {
        const active = draft.issueType === t;
        return (
          '<button type="button" class="feedback-chip ' +
          (active ? 'is-selected' : '') +
          '" data-road-issue="' +
          escapeHtml(t) +
          '">' +
          escapeHtml(t) +
          '</button>'
        );
      })
      .join('');

    const pinMapJumpButtons = [
      { label: 'इंदौर', lat: 22.7196, lng: 75.8577, slug: 'indore' },
      { label: 'भोपाल', lat: 23.2599, lng: 77.4126, slug: 'bhopal' },
      { label: 'ग्वालियर', lat: 26.2183, lng: 78.1828, slug: 'gwalior' },
      { label: 'जबलपुर', lat: 23.1815, lng: 79.9864, slug: 'jabalpur' },
      { label: 'उज्जैन', lat: 23.1765, lng: 75.7885, slug: 'ujjain' },
      { label: 'सागर', lat: 23.8388, lng: 78.7378, slug: 'sagar' },
      { label: 'रीवा', lat: 24.5362, lng: 81.3037, slug: 'rewa' }
    ]
      .map(function (c) {
        return (
          '<button type="button" class="pill-btn" data-pin-jump="' +
          c.lat +
          ',' +
          c.lng +
          ',' +
          c.slug +
          '">📍 ' +
          escapeHtml(c.label) +
          '</button>'
        );
      })
      .join('');

    const pinGmapLink =
      'https://www.google.com/maps?q=' + draft.pinLat.toFixed(5) + ',' + draft.pinLng.toFixed(5);

    let formHtml = '';
    if (draft.step === 'submitted') {
      const latest = state.roadReports[0];
      formHtml =
        '<div class="card" style="border-color:#A5D6A7;background:#F3FBF4;">' +
        '<span class="badge badge-verified">✓ आपकी टूटी सड़क रिपोर्ट सेव हो गई!</span>' +
        '<h2 class="card-title mt-1">रिपोर्ट दर्ज हो गई (Report Saved)</h2>' +
        '<p>यह रिपोर्ट आपके डिवाइस में सुरक्षित सहेजी गई है। आधिकारिक सरकारी कार्रवाई हेतु आप नीचे दिए बटन से विवरण कॉपी करके <strong>CM हेल्पलाइन 181</strong> या अपने स्थानीय नगर निगम / PWD को भेज सकते हैं।</p>' +
        (latest
          ? '<div class="road-report-item">' +
            (latest.photoDataUrl ? '<img src="' + escapeHtml(latest.photoDataUrl) + '" alt="टूटी सड़क की फ़ोटो" class="road-thumb" />' : '') +
            '<div><strong>ज़िला:</strong> ' +
            escapeHtml(latest.districtName) +
            '</div>' +
            (latest.manualAddress ? '<div><strong>स्थान / पता:</strong> ' + escapeHtml(latest.manualAddress) + '</div>' : '') +
            (latest.pinPlaced
              ? '<div><strong>पिन लोकेशन:</strong> ' +
                latest.pinLat.toFixed(5) +
                ', ' +
                latest.pinLng.toFixed(5) +
                ' (<a href="https://www.google.com/maps?q=' +
                latest.pinLat.toFixed(5) +
                ',' +
                latest.pinLng.toFixed(5) +
                '" target="_blank" rel="noopener noreferrer">Google Map में देखें</a>)</div>'
              : '') +
            '<div><strong>समस्या:</strong> ' +
            escapeHtml(latest.issueType) +
            ' — ' +
            escapeHtml(latest.description) +
            '</div>' +
            '</div>'
          : '') +
        '<div class="card-actions">' +
        '<button type="button" id="road-copy-latest" class="btn btn-secondary btn-sm">📋 रिपोर्ट विवरण कॉपी करें</button>' +
        '<a href="tel:181" class="btn btn-outline btn-sm">📞 CM हेल्पलाइन 181</a>' +
        '<button type="button" id="road-new-btn" class="btn btn-primary btn-sm">➕ नई सड़क रिपोर्ट लिखें</button>' +
        '</div>' +
        '</div>';
    } else {
      formHtml =
        '<div class="card">' +
        '<span class="badge badge-primary">सरल नागरिक रिपोर्ट फ़ॉर्म (Mobile & Desktop Friendly)</span>' +
        '<h2 class="card-title mt-1">टूटी सड़क की जानकारी भरें</h2>' +

        '<div class="feedback-form-group mt-2">' +
        '<label for="road-photo-input" class="feedback-label">1. सड़क की फ़ोटो अपलोड करें या कैमरे से खींचें (Upload Photo)</label>' +
        (draft.photoDataUrl
          ? '<div class="photo-preview-box">' +
            '<img src="' +
            escapeHtml(draft.photoDataUrl) +
            '" alt="अपलोड की गई सड़क की फ़ोटो" />' +
            '</div>' +
            '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">' +
            '<label for="road-photo-input" class="btn btn-outline btn-sm" style="cursor:pointer;">🔄 फ़ोटो बदलें</label>' +
            '<button type="button" id="road-photo-remove" class="btn btn-outline btn-sm">🗑️ फ़ोटो हटाएं</button>' +
            '</div>'
          : '<label for="road-photo-input" class="photo-upload-zone" style="display:block;">' +
            '<div style="font-size:1.8rem;">📷</div>' +
            '<strong>फ़ोटो चुनने या कैमरा खोलने के लिए यहाँ टैप करें</strong>' +
            '<div class="text-muted" style="font-size:0.84rem;">JPG, PNG या मोबाइल कैमरा फ़ोटो (स्वतः हल्का व साफ़ आकार)</div>' +
            '</label>') +
        '<input id="road-photo-input" type="file" accept="image/*" capture="environment" style="display:none;" />' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label class="feedback-label">2. सड़क की लोकेशन साझा करें (Enter Manually OR Pin on Map) *</label>' +
        '<div class="grid-2">' +
        '<div>' +
        '<label for="road-district-select" style="font-size:0.86rem;font-weight:700;">ज़िला चुनें (District):</label>' +
        '<select id="road-district-select" class="select-control" style="width:100%;margin-top:4px;">' +
        distOpts +
        '</select>' +
        '</div>' +
        '<div>' +
        '<label for="road-manual-address" style="font-size:0.86rem;font-weight:700;">सड़क का नाम / पता लिखें (Manual Location):</label>' +
        '<input id="road-manual-address" type="text" class="input-control" style="width:100%;margin-top:4px;" placeholder="जैसे: विजय नगर चौराहा, ए.बी. रोड" value="' +
        escapeHtml(draft.manualAddress) +
        '" />' +
        '</div>' +
        '</div>' +

        '<div class="mt-2">' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">' +
        '<span style="font-size:0.88rem;font-weight:700;color:var(--indigo);">या नक्शे पर सड़क पिन करें (Pin on Map):</span>' +
        '<button type="button" id="road-gps-btn" class="btn btn-secondary btn-sm">📍 मेरी वर्तमान GPS लोकेशन लें</button>' +
        '</div>' +
        '<div class="filter-pills mb-2">' +
        pinMapJumpButtons +
        '</div>' +
        '<div class="pin-map-box">' +
        '<div id="road-pin-map" class="leaflet-pin-container"></div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;font-size:0.85rem;">' +
        '<span>' +
        (draft.pinPlaced
          ? '✅ <strong>पिन सेट है:</strong> ' + draft.pinLat.toFixed(5) + ', ' + draft.pinLng.toFixed(5)
          : '💡 नक्शे पर किसी भी सड़क को क्लिक/टैप करके पिन लगाएं (वर्तमान केंद्र: ' +
            draft.pinLat.toFixed(4) +
            ', ' +
            draft.pinLng.toFixed(4) +
            ')') +
        '</span>' +
        '<a href="' +
        escapeHtml(pinGmapLink) +
        '" target="_blank" rel="noopener noreferrer">Google Map में जांचें ↗</a>' +
        '</div>' +
        '</div>' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label class="feedback-label">3. समस्या का प्रकार चुनें (Problem Type)</label>' +
        '<div class="feedback-chip-group">' +
        issueChipsHtml +
        '</div>' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label for="road-description" class="feedback-label">4. समस्या का संक्षिप्त विवरण (Short Description) *</label>' +
        '<textarea id="road-description" class="feedback-textarea" placeholder="जैसे: मुख्य चौराहे के पास गहरे गड्ढे हैं जिससे दोपहिया वाहन फिसल रहे हैं...">' +
        escapeHtml(draft.description) +
        '</textarea>' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label for="road-reporter-name" class="feedback-label">आपका नाम (Optional)</label>' +
        '<input id="road-reporter-name" type="text" class="input-control" style="width:100%;" placeholder="वैकल्पिक नाम" value="' +
        escapeHtml(draft.reporterName) +
        '" />' +
        '</div>' +

        '<div class="card-actions">' +
        '<button type="button" id="road-submit-btn" class="btn btn-primary">✓ सड़क रिपोर्ट सबमिट करें</button>' +
        '</div>' +
        '</div>';
    }

    const reportsListHtml = state.roadReports.length
      ? state.roadReports
          .slice(0, 6)
          .map(function (rep, idx) {
            return (
              '<div class="road-report-item">' +
              (rep.photoDataUrl ? '<img src="' + escapeHtml(rep.photoDataUrl) + '" alt="रिपोर्ट फ़ोटो" class="road-thumb" />' : '') +
              '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;">' +
              '<span class="badge badge-primary">' +
              escapeHtml(rep.districtName) +
              '</span>' +
              '<div style="display:flex;align-items:center;gap:6px;">' +
              '<span class="text-muted" style="font-size:0.78rem;">' +
              escapeHtml(rep.date) +
              '</span>' +
              '<button type="button" class="btn btn-outline btn-sm" data-road-delete="' +
              idx +
              '" style="padding:2px 7px;font-size:0.74rem;" aria-label="रिपोर्ट हटाएं">✕</button>' +
              '</div>' +
              '</div>' +
              '<div class="mt-1"><strong>' +
              escapeHtml(rep.issueType) +
              '</strong></div>' +
              (rep.manualAddress ? '<div class="text-muted" style="font-size:0.85rem;">📍 ' + escapeHtml(rep.manualAddress) + '</div>' : '') +
              '<p style="margin:6px 0;font-size:0.88rem;">' +
              escapeHtml(rep.description) +
              '</p>' +
              (rep.pinPlaced
                ? '<a href="https://www.google.com/maps?q=' +
                  rep.pinLat.toFixed(5) +
                  ',' +
                  rep.pinLng.toFixed(5) +
                  '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🗺️ पिन लोकेशन देखें</a>'
                : '') +
              '</div>'
            );
          })
          .join('')
      : '<p class="text-muted" style="margin:0;">अभी कोई सड़क रिपोर्ट दर्ज नहीं की गई है।</p>';

    return (
      '<section class="page-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">होम</a> / <span>टूटी सड़क रिपोर्ट</span></div>' +
      '<h1>🛣️ टूटी सड़क की रिपोर्ट करें (Report Damaged Road)</h1>' +
      '<p>फ़ोटो अपलोड करें, पता लिखें या नक्शे पर लोकेशन पिन करें और समस्या का संक्षिप्त विवरण जोड़ें।</p>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      renderSupabaseStatusBanner() +
      '<div class="notice-box notice-guide">' +
      '<span>ℹ️</span>' +
      '<div><strong>सूचना:</strong> सड़क रिपोर्ट्स स्थानीय ब्राउज़र के साथ-साथ कॉन्फ़िगर किए गए Supabase क्लाउड प्रोजेक्ट में सहेजी जा सकती हैं। आधिकारिक सरकारी शिकायत दर्ज करने के लिए रिपोर्ट कॉपी करके <a href="tel:181"><strong>CM हेल्पलाइन 181</strong></a> या नगर निगम पोर्टल पर भेजें।</div>' +
      '</div>' +
      '<div class="road-report-grid">' +
      '<div>' +
      formHtml +
      '</div>' +
      '<aside class="card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
      '<h3 class="card-title">📋 दर्ज की गई रिपोर्ट्स (' +
      state.roadReports.length +
      ')</h3>' +
      (state.roadReports.length
        ? '<button type="button" id="road-clear-all" class="btn btn-outline btn-sm">साफ़ करें</button>'
        : '') +
      '</div>' +
      '<p class="text-muted" style="font-size:0.84rem;margin-top:0;">यहाँ आपकी हालिया सड़क रिपोर्ट्स फ़ोटो व लोकेशन पिन सहित दिखती हैं।</p>' +
      reportsListHtml +
      '</aside>' +
      '</div>' +
      '</div>' +
      '</section>'
    );
  }

  function initRoadPinMap() {
    const container = document.getElementById('road-pin-map');
    if (!container) return;

    const draft = state.roadDraft;

    // If Leaflet is loaded & online, render real interactive street map!
    if (window.L && typeof window.L.map === 'function') {
      try {
        if (window._mpRoadLeafletMap) {
          window._mpRoadLeafletMap.remove();
          window._mpRoadLeafletMap = null;
        }
        const map = window.L.map(container).setView([draft.pinLat, draft.pinLng], 12);
        window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap'
        }).addTo(map);

        const marker = window.L.marker([draft.pinLat, draft.pinLng], { draggable: true }).addTo(map);

        function updateCoords(lat, lng) {
          draft.pinLat = lat;
          draft.pinLng = lng;
          draft.pinPlaced = true;
          const label = container.parentElement && container.parentElement.nextElementSibling;
          if (label) {
            const firstSpan = label.querySelector('span');
            if (firstSpan) {
              firstSpan.innerHTML = '✅ <strong>पिन सेट है:</strong> ' + lat.toFixed(5) + ', ' + lng.toFixed(5);
            }
            const gLink = label.querySelector('a');
            if (gLink) {
              gLink.href = 'https://www.google.com/maps?q=' + lat.toFixed(5) + ',' + lng.toFixed(5);
            }
          }
        }

        map.on('click', function (e) {
          marker.setLatLng(e.latlng);
          updateCoords(e.latlng.lat, e.latlng.lng);
        });
        marker.on('dragend', function () {
          const pos = marker.getLatLng();
          updateCoords(pos.lat, pos.lng);
        });

        window._mpRoadLeafletMap = map;
        setTimeout(function () { map.invalidateSize(); }, 120);
        return;
      } catch (e) {
        // Fall through to offline fallback pin pad
      }
    }

    // Offline / Fallback Interactive MP Coordinate Pin Pad
    const minLat = 21.0, maxLat = 26.9, minLng = 74.0, maxLng = 82.8;
    const px = ((draft.pinLng - minLng) / (maxLng - minLng)) * 600;
    const py = ((maxLat - draft.pinLat) / (maxLat - minLat)) * 310;
    container.innerHTML =
      '<div class="fallback-pin-pad">' +
      '<svg viewBox="0 0 600 310" width="100%" height="310" role="img" aria-label="मध्य प्रदेश लोकेशन पिन पैड">' +
      '<rect width="600" height="310" fill="#FFFDF8"/>' +
      '<path d="M245,28 L315,24 L345,58 L320,92 L370,112 L435,105 L530,102 L572,140 L540,198 L485,228 L442,272 L370,292 L310,265 L245,290 L180,278 L110,285 L68,242 L95,195 L130,155 L155,122 L212,110 L225,64 Z" fill="#F4EDE0" stroke="#E85D26" stroke-width="2"/>' +
      '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="8" fill="#C62828" stroke="#FFFFFF" stroke-width="2.5"/>' +
      '<text x="14" y="24" font-size="12" font-weight="700" fill="#122B4A">मैप पर कहीं भी क्लिक करके लोकेशन पिन करें (Offline Pin Pad)</text>' +
      '</svg></div>';

    const svgEl = container.querySelector('svg');
    if (svgEl) {
      svgEl.addEventListener('click', function (e) {
        const rect = svgEl.getBoundingClientRect();
        const rx = (e.clientX - rect.left) / rect.width;
        const ry = (e.clientY - rect.top) / rect.height;
        draft.pinLng = minLng + rx * (maxLng - minLng);
        draft.pinLat = maxLat - ry * (maxLat - minLat);
        draft.pinPlaced = true;
        render(true);
      });
    }
  }

  function renderFeedbackPage() {
    const draft = state.feedbackDraft;
    const ratingLabels = {
      1: '1/5 — सुधार ज़रूरी (Needs Work)',
      2: '2/5 — ठीक-ठाक (Fair)',
      3: '3/5 — अच्छा (Good)',
      4: '4/5 — बहुत अच्छा (Very Good)',
      5: '5/5 — शानदार! (Excellent)'
    };
    const categories = [
      'सामान्य अनुभव (General)',
      'नक्शा व ज़िला जानकारी (Map & Districts)',
      'इंदौर व खाना (Indore & Food)',
      'घूमने की जगहें (Tourism)',
      'अस्पताल व सेवाएं (Hospitals & Helplines)',
      'त्रुटि / सुधार सुझाव (Report Issue)'
    ];
    const likedOptions = [
      'साफ़ और रंगीन डिज़ाइन',
      '55 ज़िलों का नक्शा व जानकारी',
      'इंदौर फूड व शहर गाइड',
      'अस्पताल व 108/112 सेवाएं',
      'सरल हिंदी व भाषा विकल्प',
      'मोबाइल पर आसान उपयोग'
    ];
    const improveOptions = [
      'अधिक स्थानीय स्थान जोड़ें',
      'बस/ट्रेन समय और स्पष्ट करें',
      'नक्शा और सरल बनाएं',
      'अन्य शहरों के अस्पताल जोड़ें',
      'स्थानीय भाषा अनुवाद बेहतर करें',
      'फोटो और विज़ुअल बढ़ाएं'
    ];

    const starsHtml = [1, 2, 3, 4, 5]
      .map(function (num) {
        const active = draft.rating === num;
        return (
          '<button type="button" class="star-btn ' +
          (active ? 'is-active' : '') +
          '" data-fb-rating="' +
          num +
          '" aria-pressed="' +
          (active ? 'true' : 'false') +
          '">' +
          '★'.repeat(num) +
          ' <span>' +
          num +
          '</span></button>'
        );
      })
      .join('');

    const catChipsHtml = categories
      .map(function (cat) {
        const selected = draft.category === cat;
        return (
          '<button type="button" class="feedback-chip is-cat ' +
          (selected ? 'is-selected' : '') +
          '" data-fb-cat="' +
          escapeHtml(cat) +
          '">' +
          escapeHtml(cat) +
          '</button>'
        );
      })
      .join('');

    const likedChipsHtml = likedOptions
      .map(function (item) {
        const selected = draft.liked.includes(item);
        return (
          '<button type="button" class="feedback-chip ' +
          (selected ? 'is-selected' : '') +
          '" data-fb-liked="' +
          escapeHtml(item) +
          '">' +
          (selected ? '✓ ' : '+ ') +
          escapeHtml(item) +
          '</button>'
        );
      })
      .join('');

    const improveChipsHtml = improveOptions
      .map(function (item) {
        const selected = draft.improve.includes(item);
        return (
          '<button type="button" class="feedback-chip is-improve ' +
          (selected ? 'is-selected' : '') +
          '" data-fb-improve="' +
          escapeHtml(item) +
          '">' +
          (selected ? '✓ ' : '+ ') +
          escapeHtml(item) +
          '</button>'
        );
      })
      .join('');

    let formBodyHtml = '';
    if (draft.step === 'submitted') {
      const latest = state.feedbackHistory[0];
      formBodyHtml =
        '<div class="card" style="border-color:#A5D6A7;background:#F3FBF4;">' +
        '<span class="badge badge-verified">✓ आपका फ़ीडबैक सफलतापूर्वक सेव हो गया!</span>' +
        '<h2 class="card-title mt-1">धन्यवाद! (Thank You for Your Feedback)</h2>' +
        '<p>आपकी रेटिंग और सुझाव इस ब्राउज़र में सहेज लिए गए हैं। यदि आप इसे टीम के साथ साझा करना चाहते हैं तो नीचे से कॉपी भी कर सकते हैं।</p>' +
        (latest
          ? '<div class="feedback-review-list">' +
            '<div><strong>रेटिंग:</strong> ' +
            escapeHtml(ratingLabels[latest.rating] || latest.rating + '/5') +
            '</div>' +
            (latest.category ? '<div><strong>श्रेणी:</strong> ' + escapeHtml(latest.category) + '</div>' : '') +
            (latest.liked.length ? '<div><strong>क्या पसंद आया:</strong> ' + escapeHtml(latest.liked.join(', ')) + '</div>' : '') +
            (latest.improve.length ? '<div><strong>सुधार सुझाव:</strong> ' + escapeHtml(latest.improve.join(', ')) + '</div>' : '') +
            (latest.comments ? '<div><strong>टिप्पणी:</strong> ' + escapeHtml(latest.comments) + '</div>' : '') +
            '</div>'
          : '') +
        '<div class="card-actions">' +
        '<button type="button" id="fb-copy-btn" class="btn btn-secondary btn-sm">📋 फ़ीडबैक कॉपी करें</button>' +
        '<button type="button" id="fb-reset-btn" class="btn btn-primary btn-sm">➕ नया फ़ीडबैक लिखें</button>' +
        '<a href="#home" class="btn btn-outline btn-sm">होम पर लौटें</a>' +
        '</div>' +
        '</div>';
    } else if (draft.step === 'review') {
      formBodyHtml =
        '<div class="feedback-review-box">' +
        '<span class="badge badge-primary">चरण 2/2 — समीक्षा करें (Review Before Submit)</span>' +
        '<h2 class="card-title mt-1">कृपया अपने फ़ीडबैक की जांच करें</h2>' +
        '<div class="feedback-review-list">' +
        '<div><strong>अनुभव रेटिंग:</strong> ' +
        escapeHtml(ratingLabels[draft.rating] || 'नहीं चुनी गई') +
        '</div>' +
        '<div><strong>श्रेणी (वैकल्पिक):</strong> ' +
        escapeHtml(draft.category || 'कोई श्रेणी नहीं चुनी') +
        '</div>' +
        '<div><strong>क्या पसंद आया:</strong> ' +
        escapeHtml(draft.liked.length ? draft.liked.join(', ') : 'कुछ नहीं चुना गया') +
        '</div>' +
        '<div><strong>क्या बेहतर हो सकता है:</strong> ' +
        escapeHtml(draft.improve.length ? draft.improve.join(', ') : 'कुछ नहीं चुना गया') +
        '</div>' +
        '<div><strong>अतिरिक्त टिप्पणी:</strong> ' +
        escapeHtml(draft.comments.trim() || 'कोई अतिरिक्त टिप्पणी नहीं') +
        '</div>' +
        (draft.visitorName.trim()
          ? '<div><strong>नाम / शहर:</strong> ' + escapeHtml(draft.visitorName.trim()) + '</div>'
          : '') +
        '</div>' +
        '<div class="card-actions">' +
        '<button type="button" id="fb-submit-btn" class="btn btn-primary">✓ फ़ीडबैक सबमिट करें (Submit)</button>' +
        '<button type="button" id="fb-edit-btn" class="btn btn-outline">✏️ वापस बदलें (Edit)</button>' +
        '</div>' +
        '</div>';
    } else {
      formBodyHtml =
        '<div class="card">' +
        '<span class="badge badge-indigo">चरण 1/2 — सरल फ़ीडबैक फ़ॉर्म</span>' +
        '<h2 class="card-title mt-1">अपना अनुभव साझा करें</h2>' +

        '<div class="feedback-form-group mt-2">' +
        '<label class="feedback-label">1. वेबसाइट का अनुभव कैसा रहा? (Rate Your Experience) *</label>' +
        '<div class="star-rating-row">' +
        starsHtml +
        '</div>' +
        (draft.rating
          ? '<div class="text-muted mt-1" style="font-size:0.85rem;">चयनित रेटिंग: <strong>' +
            escapeHtml(ratingLabels[draft.rating]) +
            '</strong></div>'
          : '') +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label class="feedback-label">2. फ़ीडबैक श्रेणी चुनें (Optional Category)</label>' +
        '<div class="feedback-chip-group">' +
        catChipsHtml +
        '</div>' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label class="feedback-label">3. आपको क्या सबसे ज़्यादा पसंद आया? (What You Liked)</label>' +
        '<div class="feedback-chip-group">' +
        likedChipsHtml +
        '</div>' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label class="feedback-label">4. क्या बेहतर किया जा सकता है? (Suggestions to Improve)</label>' +
        '<div class="feedback-chip-group">' +
        improveChipsHtml +
        '</div>' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label for="fb-comments" class="feedback-label">5. अतिरिक्त टिप्पणी या सुझाव लिखें (Additional Comments)</label>' +
        '<textarea id="fb-comments" class="feedback-textarea" placeholder="यहाँ अपना सुझाव, किसी ज़िले/शहर की जानकारी या सुधार टिप्पणी लिखें...">' +
        escapeHtml(draft.comments) +
        '</textarea>' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label for="fb-name" class="feedback-label">आपका नाम या शहर (Optional)</label>' +
        '<input id="fb-name" type="text" class="input-control" style="width:100%;" placeholder="जैसे: रोहित, इंदौर (वैकल्पिक)" value="' +
        escapeHtml(draft.visitorName) +
        '" />' +
        '</div>' +

        '<div class="card-actions">' +
        '<button type="button" id="fb-review-btn" class="btn btn-primary">समीक्षा करें और सबमिट करें →</button>' +
        '</div>' +
        '</div>';
    }

    const historyHtml = state.feedbackHistory.length
      ? state.feedbackHistory
          .slice(0, 5)
          .map(function (item, idx) {
            return (
              '<div class="feedback-history-item">' +
              '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">' +
              '<strong>' +
              '★'.repeat(item.rating) +
              ' (' +
              item.rating +
              '/5)</strong>' +
              '<div style="display:flex;align-items:center;gap:6px;">' +
              '<span class="text-muted" style="font-size:0.78rem;">' +
              escapeHtml(item.date) +
              '</span>' +
              '<button type="button" class="btn btn-outline btn-sm" data-fb-delete="' +
              idx +
              '" style="padding:2px 7px;font-size:0.74rem;" aria-label="फ़ीडबैक हटाएं">✕</button>' +
              '</div>' +
              '</div>' +
              (item.category ? '<div class="text-muted" style="font-size:0.8rem;">' + escapeHtml(item.category) + '</div>' : '') +
              (item.comments ? '<p style="margin:6px 0 0;font-size:0.88rem;">' + escapeHtml(item.comments) + '</p>' : '') +
              '</div>'
            );
          })
          .join('')
      : '<p class="text-muted" style="margin:0;">अभी तक कोई फ़ीडबैक सबमिट नहीं किया गया है।</p>';

    return (
      '<section class="page-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">होम</a> / <span>सुझाव / फ़ीडबैक</span></div>' +
      '<h1>💬 सुझाव और अनुभव (Feedback)</h1>' +
      '<p>अपना मध्य प्रदेश को और बेहतर बनाने में हमारी मदद करें — रेटिंग दें, अपनी पसंद बताएं और सुधार सुझाव लिखें।</p>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      renderSupabaseStatusBanner() +
      '<div class="feedback-grid">' +
      '<div>' +
      formBodyHtml +
      '</div>' +
      '<aside class="card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
      '<h3 class="card-title">📝 आपके हालिया फ़ीडबैक</h3>' +
      (state.feedbackHistory.length
        ? '<button type="button" id="fb-clear-history" class="btn btn-outline btn-sm">साफ़ करें</button>'
        : '') +
      '</div>' +
      '<p class="text-muted" style="font-size:0.84rem;margin-top:0;">सुझाव इस डिवाइस के ब्राउज़र में स्थानीय रूप से सुरक्षित रहते हैं।</p>' +
      historyHtml +
      '</aside>' +
      '</div>' +
      '</div>' +
      '</section>'
    );
  }

  function renderMpLanguagesSection() {
    const langs = DATA.mpRegionalLanguages || [];
    if (!langs.length) return '';

    const cardsHtml = langs
      .map(function (l) {
        return (
          '<article class="card">' +
          '<div class="card-header">' +
          '<div>' +
          '<span class="badge badge-secondary">' +
          escapeHtml(l.family) +
          '</span>' +
          '<h3 class="card-title mt-1">🗣️ ' +
          escapeHtml(l.nameHi) +
          ' (' +
          escapeHtml(l.nameEn) +
          ')</h3>' +
          '</div>' +
          '</div>' +
          '<p style="margin:0;">' +
          escapeHtml(l.notes) +
          '</p>' +
          '<div class="info-row"><span class="info-row-icon">📍</span><div><strong>प्रमुख क्षेत्र / ज़िले:</strong> ' +
          escapeHtml(l.districts) +
          '</div></div>' +
          '</article>'
        );
      })
      .join('');

    return (
      '<div class="mt-3" style="margin-top:34px;">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">🗣️ मध्य प्रदेश की क्षेत्रीय और जनजातीय भाषाएं व बोलियाँ</h2>' +
      '<p class="section-subtitle">आधिकारिक हिंदी के साथ-साथ मालवा, निमाड़, बुंदेलखंड, बघेलखंड, चंबल और सतपुड़ा-महाकोशल में बोली जाने वाली प्रमुख भाषाएं।</p>' +
      '</div>' +
      '</div>' +
      '<div class="grid-cards">' +
      cardsHtml +
      '</div>' +
      '</div>'
    );
  }

  function renderEducationPage(routeQuery) {
    if (routeQuery && routeQuery.get('city')) {
      state.educationFilter.city = routeQuery.get('city');
    }
    if (routeQuery && routeQuery.get('cat')) {
      state.educationFilter.category = routeQuery.get('cat');
    }

    const categories = DATA.educationCategories || [];
    const institutions = DATA.educationInstitutions || [];
    const portals = DATA.educationPortals || [];
    const cities = DATA.cities || [];

    const filtered = sortItemsByRating(
      institutions.filter(function (inst) {
        const catOk =
          state.educationFilter.category === 'all' ||
          inst.category === state.educationFilter.category;
        const cityOk =
          state.educationFilter.city === 'all' || inst.cityId === state.educationFilter.city;
        const q = state.educationFilter.query.trim().toLowerCase();
        const qOk =
          !q ||
          (inst.nameHi + ' ' + inst.nameEn + ' ' + inst.cityHi + ' ' + inst.type + ' ' + inst.streams.join(' '))
            .toLowerCase()
            .includes(q);
        return catOk && cityOk && qOk;
      }),
      state.educationFilter.sort
    );

    const catPillsHtml = categories
      .map(function (c) {
        return (
          '<button type="button" class="pill-btn ' +
          (state.educationFilter.category === c.id ? 'active' : '') +
          '" data-edu-cat="' +
          escapeHtml(c.id) +
          '">' +
          c.icon +
          ' ' +
          escapeHtml(c.labelHi) +
          '</button>'
        );
      })
      .join('');

    const cityOptsHtml =
      '<option value="all">सभी शहर / क्षेत्र (All Cities)</option>' +
      cities
        .map(function (c) {
          return (
            '<option value="' +
            escapeHtml(c.id) +
            '" ' +
            (state.educationFilter.city === c.id ? 'selected' : '') +
            '>' +
            escapeHtml(c.nameHi) +
            ' (' +
            escapeHtml(c.nameEn) +
            ')</option>'
          );
        })
        .join('') +
      '<option value="other" ' +
      (state.educationFilter.city === 'other' ? 'selected' : '') +
      '>अन्य / अखिल मध्य प्रदेश</option>';

    const instCardsHtml = filtered.length
      ? filtered
          .map(function (inst) {
            const favObj = {
              id: inst.id,
              type: 'place',
              title: inst.nameHi,
              subtitle: inst.cityHi + ' • ' + inst.type,
              route: '#education'
            };
            const photoInfo = getPhotoForItem('education', inst.category, inst.id);
            const sidePhotoHtml = renderSidePhotoHtml(photoInfo, inst, inst.mapUrl);
            const bodyHtml =
              '<div class="card-media-body">' +
              '<div class="card-header">' +
              '<div>' +
              '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">' +
              '<span class="badge badge-indigo">' +
              escapeHtml(inst.cityHi) +
              ' • ' +
              escapeHtml(inst.type) +
              '</span>' +
              renderRatingPillHtml(inst) +
              '</div>' +
              '<h3 class="card-title mt-1">' +
              escapeHtml(inst.nameHi) +
              '</h3>' +
              '<div class="card-subtitle-en">' +
              escapeHtml(inst.nameEn) +
              '</div>' +
              '</div>' +
              favButtonHtml(favObj) +
              '</div>' +
              '<div class="tag-row">' +
              inst.streams
                .map(function (s) {
                  return '<span class="tag">📘 ' + escapeHtml(s) + '</span>';
                })
                .join('') +
              '</div>' +
              '<div><span class="badge badge-verify-pending">⚠️ वेरिफाई करना बाकी है</span> <span style="font-size:0.82rem;color:var(--warn-text);">' +
              escapeHtml(inst.pendingNote) +
              '</span></div>' +
              '<div class="card-actions">' +
              '<a href="' +
              escapeHtml(inst.officialUrl) +
              '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">🌐 आधिकारिक वेबसाइट</a>' +
              '<a href="' +
              escapeHtml(inst.mapUrl) +
              '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">📸 Google Maps फ़ोटो व मैप</a>' +
              '</div>' +
              '</div>';
            return (
              '<article class="card">' +
              '<div class="card-media-row">' +
              sidePhotoHtml +
              bodyHtml +
              '</div>' +
              '</article>'
            );
          })
          .join('')
      : '<div class="empty-state"><h3>कोई संस्थान नहीं मिला</h3><p>कृपया श्रेणी, शहर या खोज शब्द बदलकर प्रयास करें।</p></div>';

    const portalsHtml = portals
      .map(function (p) {
        return (
          '<div class="card">' +
          '<h3 class="card-title">' +
          escapeHtml(p.nameHi) +
          '</h3>' +
          '<div class="card-subtitle-en">' +
          escapeHtml(p.nameEn) +
          '</div>' +
          '<p style="margin:0;">' +
          escapeHtml(p.desc) +
          '</p>' +
          '<div class="card-actions">' +
          '<a href="' +
          escapeHtml(p.url) +
          '" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">पोर्टल खोलें ↗</a>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    return (
      '<section class="page-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">होम</a> / <span>शिक्षा एवं भाषाएं</span></div>' +
      '<h1>🎓 मध्य प्रदेश के स्कूल, कॉलेज, विश्वविद्यालय व क्षेत्रीय भाषाएं</h1>' +
      '<p>राष्ट्रीय संस्थान (IIT/IIM/AIIMS/MANIT), राज्य विश्वविद्यालय, प्रमुख कॉलेज, विद्यालय प्रणालियाँ और ज़िला-वार सभी स्कूल-कॉलेज खोजने के आधिकारिक पोर्टल।</p>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      '<div class="notice-box notice-guide">' +
      '<span>ℹ️</span>' +
      '<div><strong>पारदर्शिता व पूर्ण सूची मार्गदर्शन:</strong> मध्य प्रदेश में हज़ारों सरकारी/निजी स्कूल व सैकड़ों कॉलेज हैं — यहाँ प्रमुख सत्यापित संस्थान व विद्यालय प्रणालियाँ सूचीबद्ध हैं (किसी को बिना प्रमाण “सर्वश्रेष्ठ” नहीं कहा गया है)। अपने ज़िले या ब्लॉक के प्रत्येक स्थानीय स्कूल व कॉलेज की पूर्ण ताज़ा सूची देखने के लिए नीचे दिए आधिकारिक <strong>UDISE+ Know Your School</strong>, <strong>AISHE</strong>, <strong>MPBSE</strong> व <strong>MP Education Portal</strong> का उपयोग करें।</div>' +
      '</div>' +

      '<div class="filter-bar">' +
      '<div class="filter-pills" style="flex:1 1 100%;">' +
      catPillsHtml +
      '</div>' +
      '<select id="edu-city-select" class="select-control" aria-label="शहर के अनुसार फ़िल्टर करें">' +
      cityOptsHtml +
      '</select>' +
      '<select id="edu-sort-select" class="select-control" aria-label="रेटिंग अनुसार क्रमबद्ध करें">' +
      '<option value="rating_desc" ' + (state.educationFilter.sort === 'rating_desc' ? 'selected' : '') + '>⭐ उच्चतम रेटिंग पहले</option>' +
      '<option value="name_asc" ' + (state.educationFilter.sort === 'name_asc' ? 'selected' : '') + '>🔤 नाम अनुसार</option>' +
      '</select>' +
      '<input id="edu-search-input" type="search" class="input-control" style="flex:1;" placeholder="संस्थान, विश्वविद्यालय, कॉलेज या स्कूल खोजें (जैसे: IIT, DAVV, Holkar, Scindia, Sainik)..." value="' +
      escapeHtml(state.educationFilter.query) +
      '" />' +
      '</div>' +

      '<p class="text-muted mb-2"><strong>' +
      filtered.length +
      '</strong> सत्यापित संस्थान/विद्यालय प्रणालियाँ प्रदर्शित की जा रही हैं</p>' +
      renderGmapsPhotoBarHtml() +
      '<div class="grid-cards grid-listings-wide mt-2">' +
      instCardsHtml +
      '</div>' +

      '<div class="section-head mt-3" style="margin-top:34px;">' +
      '<div>' +
      '<h2 class="section-title">🏛️ राज्य के सभी स्कूल व कॉलेज खोजने के आधिकारिक पोर्टल</h2>' +
      '<p class="section-subtitle">सभी 55 ज़िलों के शासकीय व निजी विद्यालयों, बोर्ड परीक्षा और उच्च शिक्षा संस्थानों की आधिकारिक सूचियाँ।</p>' +
      '</div>' +
      '</div>' +
      '<div class="grid-2">' +
      portalsHtml +
      '</div>' +

      renderMpLanguagesSection() +

      renderSourcesBox(
        [
          { label: 'UDISE+ Know Your School (kys.udiseplus.gov.in)', url: 'https://kys.udiseplus.gov.in' },
          { label: 'AISHE Higher Education Survey (aishe.gov.in)', url: 'https://aishe.gov.in' },
          { label: 'MPBSE Official (mpbse.nic.in)', url: 'https://mpbse.nic.in' },
          { label: 'MP School Education Portal 3.0 (educationportal3.in)', url: 'https://www.educationportal3.in' }
        ],
        LAST_UPDATED_GLOBAL,
        'संस्थानों की ताज़ा प्रवेश कटऑफ, सीटें, शुल्क और प्रत्येक स्थानीय स्कूल का ताज़ा विवरण आधिकारिक पोर्टल पर वेरिफाई करना बाकी है।'
      ) +
      '</div>' +
      '</section>'
    );
  }

  function renderFavoritesPage() {
    const favs = state.favorites;
    const typeLabels = {
      city: 'शहर व ज़िले (Cities/Districts)',
      place: 'घूमने की जगहें (Places)',
      food: 'खाने की जगहें (Food Spots)',
      hospital: 'अस्पताल (Hospitals)',
      hotel: 'होटल (Hotels)',
      restaurant: 'रेस्टोरेंट (Restaurants)',
      education: 'स्कूल / कॉलेज (Education)'
    };

    const itemsHtml = favs.length
      ? '<div class="grid-cards">' +
      favs
        .map(function (f) {
          return (
            '<article class="card">' +
            '<div class="card-header">' +
            '<span class="badge badge-primary">' +
            escapeHtml(typeLabels[f.type] || 'सेव्ड') +
            '</span>' +
            favButtonHtml(f) +
            '</div>' +
            '<h3 class="card-title">' +
            escapeHtml(f.title) +
            '</h3>' +
            '<p class="text-muted" style="margin:0;">' +
            escapeHtml(f.subtitle || '') +
            '</p>' +
            '<div class="card-actions">' +
            '<a href="' +
            escapeHtml(f.route || '#home') +
            '" class="btn btn-primary btn-sm">पेज खोलें →</a>' +
            '</div>' +
            '</article>'
          );
        })
        .join('') +
      '</div>'
      : '<div class="empty-state">' +
      '<h2>अभी कोई आइटम सेव नहीं है ❤️</h2>' +
      '<p>शहरों, पर्यटन स्थलों, इंदौर के फूड स्पॉट्स या अस्पतालों के कार्ड पर “♡ सेव करें” दबाकर उन्हें यहाँ जोड़ें।</p>' +
      '<div class="card-actions" style="justify-content:center;margin-top:16px;">' +
      '<a href="#indore" class="btn btn-primary">इंदौर गाइड देखें</a>' +
      '<a href="#places" class="btn btn-secondary">घूमने की जगहें देखें</a>' +
      '</div>' +
      '</div>';

    return (
      '<section class="page-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">होम</a> / <span>पसंदीदा सूची</span></div>' +
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">' +
      '<div><h1>❤️ आपकी पसंदीदा सूची (Favorites)</h1>' +
      '<p>यह सूची आपके ब्राउज़र में सुरक्षित रहती है ताकि यात्रा या ज़रूरत के समय तुरंत देखी जा सके।</p></div>' +
      (favs.length
        ? '<button type="button" id="clear-all-favs" class="btn btn-outline btn-sm">सभी हटाएं</button>'
        : '') +
      '</div>' +
      '</div>' +
      '</section>' +
      '<section class="section"><div class="container">' +
      itemsHtml +
      '</div></section>'
    );
  }

  // ==========================================================
  // Event Wiring
  // ==========================================================
  function bindEvents(route) {
    // Favorite buttons
    document.querySelectorAll('[data-fav-payload]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        try {
          const item = JSON.parse(btn.getAttribute('data-fav-payload'));
          toggleFavorite(item);
        } catch (e) {
          // ignore
        }
      });
    });

    // Global Search on Home
    const searchInput = document.getElementById('global-city-search');
    const searchDropdown = document.getElementById('global-search-dropdown');
    const clearBtn = document.getElementById('global-search-clear');
    const goBtn = document.getElementById('global-search-go');

    if (searchInput && searchDropdown) {
      const searchIndex = buildSearchIndex();

      function updateSearchDropdown() {
        const q = searchInput.value.trim().toLowerCase();
        if (clearBtn) clearBtn.hidden = !q;
        if (!q) {
          searchDropdown.hidden = true;
          searchDropdown.innerHTML = '';
          return;
        }
        const matches = searchIndex
          .filter(function (item) {
            return item.searchText.includes(q);
          })
          .slice(0, 10);

        if (!matches.length) {
          searchDropdown.innerHTML =
            '<div style="padding:14px 16px;color:var(--text-muted);">“' +
            escapeHtml(searchInput.value) +
            '” के लिए कोई मिलान नहीं मिला — इंदौर, भोपाल, कान्हा, पोहा या अस्पताल लिखकर देखें।</div>';
          searchDropdown.hidden = false;
          return;
        }

        searchDropdown.innerHTML = matches
          .map(function (m) {
            return (
              '<a href="' +
              escapeHtml(m.route) +
              '" class="search-result-item">' +
              '<div><strong>' +
              escapeHtml(m.title) +
              '</strong><div class="text-muted" style="font-size:0.82rem;">' +
              escapeHtml(m.subtitle) +
              '</div></div>' +
              '<span class="search-result-type">' +
              escapeHtml(m.type) +
              '</span>' +
              '</a>'
            );
          })
          .join('');
        searchDropdown.hidden = false;
      }

      searchInput.addEventListener('input', updateSearchDropdown);
      searchInput.addEventListener('focus', updateSearchDropdown);
      if (clearBtn) {
        clearBtn.addEventListener('click', function () {
          searchInput.value = '';
          updateSearchDropdown();
          searchInput.focus();
        });
      }
      if (goBtn) {
        goBtn.addEventListener('click', function () {
          const first = searchDropdown.querySelector('a.search-result-item');
          if (first) {
            navigateTo(first.getAttribute('href'));
          } else {
            updateSearchDropdown();
          }
        });
      }
      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          const first = searchDropdown.querySelector('a.search-result-item');
          if (first) {
            navigateTo(first.getAttribute('href'));
          }
        }
      });
    }

    // Zoom MP Map Photo Lightbox
    const zoomMapBtn = document.getElementById('zoom-map-photo-btn');
    const mapPhotoImg = document.getElementById('mp-map-photo-img');
    function openMapLightbox() {
      let lb = document.getElementById('map-lightbox');
      if (!lb) {
        lb = document.createElement('div');
        lb.id = 'map-lightbox';
        lb.className = 'map-lightbox';
        lb.innerHTML =
          '<div class="map-lightbox-inner">' +
          '<button type="button" class="map-lightbox-close" aria-label="बंद करें">✕ बंद करें</button>' +
          '<img src="assets/mp-55-districts-map.svg" alt="मध्य प्रदेश 55 ज़िले मानचित्र" />' +
          '</div>';
        document.body.appendChild(lb);
        lb.addEventListener('click', function (e) {
          if (e.target === lb || e.target.classList.contains('map-lightbox-close')) {
            lb.hidden = true;
          }
        });
      }
      lb.hidden = false;
    }
    if (zoomMapBtn) zoomMapBtn.addEventListener('click', openMapLightbox);
    if (mapPhotoImg) mapPhotoImg.addEventListener('click', openMapLightbox);

    // Home Google Map Quick Focus Buttons
    document.querySelectorAll('[data-gmap-query]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const y = window.scrollY;
        state.googleMapQuery = btn.getAttribute('data-gmap-query');
        render(true);
        window.scrollTo({ top: y, behavior: 'auto' });
      });
    });

    // Road Report Page Bindings
    if (route.page === 'road-report') {
      initRoadPinMap();
    }

    // Home 10-Division Legend Strip Click
    document.querySelectorAll('[data-legend-div]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const y = window.scrollY;
        const divId = btn.getAttribute('data-legend-div');
        const hubSlug = btn.getAttribute('data-legend-hub');
        state.selectedMapDistrictSlug = hubSlug;
        state.homeDistrictDivision = divId;
        const distObj = getAllDistrictsFlat().find(function (d) { return d.slug === hubSlug; });
        if (distObj) {
          state.googleMapQuery = distObj.en + ', Madhya Pradesh';
        }
        render(true);
        window.scrollTo({ top: y, behavior: 'auto' });
      });
    });

    const roadPhotoInput = document.getElementById('road-photo-input');
    if (roadPhotoInput) {
      roadPhotoInput.addEventListener('change', function () {
        const file = roadPhotoInput.files && roadPhotoInput.files[0];
        if (!file) return;
        if (!file.type || !file.type.startsWith('image/')) {
          showToast('कृपया केवल फ़ोटो फ़ाइल (JPG, PNG आदि) चुनें');
          return;
        }
        const reader = new FileReader();
        reader.onerror = function () {
          showToast('फ़ोटो पढ़ने में त्रुटि हुई — पुनः प्रयास करें');
        };
        reader.onload = function (ev) {
          const img = new Image();
          img.onerror = function () {
            showToast('अमान्य इमेज फ़ाइल — कोई अन्य फ़ोटो चुनें');
          };
          img.onload = function () {
            const maxW = 800;
            const scale = img.width > maxW ? maxW / img.width : 1;
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            state.roadDraft.photoDataUrl = canvas.toDataURL('image/jpeg', 0.75);
            state.roadDraft.photoName = file.name;
            showToast('फ़ोटो अपलोड हो गई 📷');
            render(true);
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });
    }
    const roadPhotoRemove = document.getElementById('road-photo-remove');
    if (roadPhotoRemove) {
      roadPhotoRemove.addEventListener('click', function () {
        state.roadDraft.photoDataUrl = '';
        state.roadDraft.photoName = '';
        render(true);
      });
    }
    const roadDistSel = document.getElementById('road-district-select');
    if (roadDistSel) {
      roadDistSel.addEventListener('change', function () {
        state.roadDraft.districtSlug = roadDistSel.value;
        const dist = getAllDistrictsFlat().find(function (d) { return d.slug === roadDistSel.value; });
        if (dist && dist.mapCoords && dist.mapCoords.lat) {
          state.roadDraft.pinLat = dist.mapCoords.lat;
          state.roadDraft.pinLng = dist.mapCoords.lng;
          render(true);
        }
      });
    }
    const roadManualAddr = document.getElementById('road-manual-address');
    if (roadManualAddr) {
      roadManualAddr.addEventListener('input', function () {
        state.roadDraft.manualAddress = roadManualAddr.value;
      });
    }
    const roadDesc = document.getElementById('road-description');
    if (roadDesc) {
      roadDesc.addEventListener('input', function () {
        state.roadDraft.description = roadDesc.value;
      });
    }
    const roadReporter = document.getElementById('road-reporter-name');
    if (roadReporter) {
      roadReporter.addEventListener('input', function () {
        state.roadDraft.reporterName = roadReporter.value;
      });
    }
    document.querySelectorAll('[data-road-issue]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.roadDraft.issueType = btn.getAttribute('data-road-issue');
        render(true);
      });
    });
    document.querySelectorAll('[data-pin-jump]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const parts = btn.getAttribute('data-pin-jump').split(',');
        state.roadDraft.pinLat = Number(parts[0]);
        state.roadDraft.pinLng = Number(parts[1]);
        state.roadDraft.districtSlug = parts[2] || state.roadDraft.districtSlug;
        state.roadDraft.pinPlaced = true;
        render(true);
      });
    });
    const roadGpsBtn = document.getElementById('road-gps-btn');
    if (roadGpsBtn) {
      roadGpsBtn.addEventListener('click', function () {
        if (!navigator.geolocation) {
          showToast('इस ब्राउज़र में GPS उपलब्ध नहीं है');
          return;
        }
        showToast('GPS लोकेशन ली जा रही है...');
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            state.roadDraft.pinLat = pos.coords.latitude;
            state.roadDraft.pinLng = pos.coords.longitude;
            state.roadDraft.pinPlaced = true;
            showToast('GPS लोकेशन पिन हो गई 📍');
            render(true);
          },
          function () {
            showToast('GPS अनुमति नहीं मिली — कृपया पता लिखें या मैप पर पिन करें');
          }
        );
      });
    }
    const roadSubmitBtn = document.getElementById('road-submit-btn');
    if (roadSubmitBtn) {
      roadSubmitBtn.addEventListener('click', function () {
        const d = state.roadDraft;
        if (!d.manualAddress.trim() && !d.pinPlaced) {
          showToast('कृपया सड़क का पता लिखें या नक्शे पर पिन करें 📍');
          return;
        }
        if (!d.description.trim()) {
          showToast('कृपया समस्या का संक्षिप्त विवरण लिखें');
          return;
        }
        const distObj = getAllDistrictsFlat().find(function (x) { return x.slug === d.districtSlug; });
        const entry = {
          id: 'road-' + Date.now(),
          photoDataUrl: d.photoDataUrl,
          districtSlug: d.districtSlug,
          districtName: distObj ? distObj.hi + ' (' + distObj.en + ')' : d.districtSlug,
          manualAddress: d.manualAddress.trim(),
          pinLat: d.pinLat,
          pinLng: d.pinLng,
          pinPlaced: d.pinPlaced,
          issueType: d.issueType,
          description: d.description.trim(),
          reporterName: d.reporterName.trim(),
          date: new Date().toLocaleDateString('hi-IN', { day: 'numeric', month: 'short', year: 'numeric' })
        };
        state.roadReports.unshift(entry);
        saveRoadReports();
        pushRoadReportToSupabase(entry);
        state.roadDraft.step = 'submitted';
        showToast('सड़क रिपोर्ट दर्ज हो गई! 🛣️');
        render(false);
      });
    }
    const roadNewBtn = document.getElementById('road-new-btn');
    if (roadNewBtn) {
      roadNewBtn.addEventListener('click', function () {
        state.roadDraft = {
          photoDataUrl: '',
          photoName: '',
          districtSlug: 'indore',
          manualAddress: '',
          locationMode: 'both',
          pinLat: 22.7196,
          pinLng: 75.8577,
          pinPlaced: false,
          issueType: 'बड़े गड्ढे (Potholes)',
          description: '',
          reporterName: '',
          step: 'form'
        };
        render(false);
      });
    }
    const roadCopyLatest = document.getElementById('road-copy-latest');
    if (roadCopyLatest) {
      roadCopyLatest.addEventListener('click', function () {
        const latest = state.roadReports[0];
        if (!latest) return;
        const txt = [
          'Damaged Road Report - Apna Madhya Pradesh',
          'District: ' + latest.districtName,
          latest.manualAddress ? 'Location: ' + latest.manualAddress : '',
          latest.pinPlaced ? 'Map Pin: https://www.google.com/maps?q=' + latest.pinLat.toFixed(5) + ',' + latest.pinLng.toFixed(5) : '',
          'Issue: ' + latest.issueType,
          'Description: ' + latest.description,
          latest.reporterName ? 'Reported by: ' + latest.reporterName : ''
        ].filter(Boolean).join('\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            showToast('रिपोर्ट विवरण कॉपी हो गया 📋');
          });
        }
      });
    }
    const roadClearAll = document.getElementById('road-clear-all');
    if (roadClearAll) {
      roadClearAll.addEventListener('click', function () {
        state.roadReports = [];
        saveRoadReports();
        showToast('सड़क रिपोर्ट सूची साफ़ की गई');
        render(false);
      });
    }
    document.querySelectorAll('[data-road-delete]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = Number(btn.getAttribute('data-road-delete'));
        if (!Number.isNaN(idx)) {
          state.roadReports.splice(idx, 1);
          saveRoadReports();
          showToast('रिपोर्ट हटाई गई');
          render(false);
        }
      });
    });
    document.querySelectorAll('[data-fb-delete]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = Number(btn.getAttribute('data-fb-delete'));
        if (!Number.isNaN(idx)) {
          state.feedbackHistory.splice(idx, 1);
          saveFeedbackHistory();
          showToast('फ़ीडबैक हटाया गया');
          render(false);
        }
      });
    });

    const sbUrlSaveBtn = document.getElementById('supabase-url-save-btn');
    if (sbUrlSaveBtn) {
      sbUrlSaveBtn.addEventListener('click', function () {
        const inp = document.getElementById('supabase-url-input');
        const val = inp ? inp.value.trim().replace(/\/+$/, '') : '';
        if (!val || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(val)) {
          showToast('कृपया मान्य Supabase URL दर्ज करें (https://xxxx.supabase.co)');
          return;
        }
        state.supabaseUrlOverride = val;
        try {
          localStorage.setItem(SUPABASE_URL_STORAGE_KEY, val);
        } catch (e) {
          // ignore
        }
        showToast('Supabase से कनेक्ट हो रहा है...');
        syncFromSupabase().then(function (ok) {
          if (ok) showToast('Supabase सफलतापूर्वक जुड़ गया ☁️');
        });
      });
    }
    const sbRetryBtn = document.getElementById('supabase-retry-btn');
    if (sbRetryBtn) {
      sbRetryBtn.addEventListener('click', function () {
        syncFromSupabase();
      });
    }

    // Indore Food Planner Tabs
    document.querySelectorAll('[data-food-tab]').forEach(function (tab) {
      tab.addEventListener('click', function () {
        state.indoreFoodTab = tab.getAttribute('data-food-tab');
        render();
      });
    });

    // Places Filters
    document.querySelectorAll('[data-place-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.placesFilter.category = btn.getAttribute('data-place-cat');
        render();
      });
    });
    const placeCity = document.getElementById('places-city-select');
    if (placeCity) {
      placeCity.addEventListener('change', function () {
        state.placesFilter.city = placeCity.value;
        // Clear hash query param so manual selection persists
        if (window.location.hash.includes('?')) {
          history.replaceState(null, '', '#places');
        }
        render();
      });
    }
    const placeSearch = document.getElementById('places-search-input');
    if (placeSearch) {
      placeSearch.addEventListener('input', function () {
        state.placesFilter.query = placeSearch.value;
        render(true);
      });
    }
    const placeSort = document.getElementById('places-sort-select');
    if (placeSort) {
      placeSort.addEventListener('change', function () {
        state.placesFilter.sort = placeSort.value;
        render();
      });
    }

    // Within-District Place Finder (City & District pages)
    function clearDistrictQueryString() {
      if (window.location.hash.includes('?')) {
        history.replaceState(null, '', window.location.hash.split('?')[0]);
      }
    }
    document.querySelectorAll('[data-finder-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const y = window.scrollY;
        clearDistrictQueryString();
        state.districtPlaceFinder.category = btn.getAttribute('data-finder-cat');
        state.districtPlaceFinder.subFilter = 'all';
        render(true);
        window.scrollTo({ top: y, behavior: 'auto' });
      });
    });
    document.querySelectorAll('[data-finder-sub]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const y = window.scrollY;
        clearDistrictQueryString();
        state.districtPlaceFinder.subFilter = btn.getAttribute('data-finder-sub');
        render(true);
        window.scrollTo({ top: y, behavior: 'auto' });
      });
    });
    const distQuickSwitcher = document.getElementById('district-quick-switcher');
    if (distQuickSwitcher) {
      distQuickSwitcher.addEventListener('change', function () {
        if (distQuickSwitcher.value) {
          navigateTo(distQuickSwitcher.value);
        }
      });
    }
    const envRefreshBtn = document.getElementById('env-refresh-btn');
    if (envRefreshBtn) {
      envRefreshBtn.addEventListener('click', function () {
        const slug = envRefreshBtn.getAttribute('data-env-slug');
        const meta = getDistrictMetaBySlugOrCity(slug);
        if (meta && meta.dist) {
          fetchDistrictDailyEnv(meta.dist, meta.div, true);
        }
      });
    }
    if (route.page === 'city' || route.page === 'district') {
      const targetKey = route.page === 'city' ? route.cityId : route.slug;
      const meta = getDistrictMetaBySlugOrCity(targetKey);
      if (meta && meta.dist) {
        fetchDistrictDailyEnv(meta.dist, meta.div, false);
      }
      if (state.gmapsApiKey) {
        const items = getDistrictDirectoryItems(targetKey, route.page === 'city' ? route.cityId : '');
        fetchGoogleMapsPhotosForItems(items);
      }
    }
    if (state.gmapsApiKey && (route.page === 'education' || route.page === 'places' || route.page === 'indore')) {
      const targetItems = route.page === 'education'
        ? (DATA.educationInstitutions || [])
        : route.page === 'indore' && DATA.indoreSpecial
          ? (DATA.indoreSpecial.popularPlaces || [])
          : (DATA.places || []);
      fetchGoogleMapsPhotosForItems(targetItems);
    }

    const toggleGmapsKeyBtn = document.getElementById('toggle-gmaps-key-btn');
    if (toggleGmapsKeyBtn) {
      toggleGmapsKeyBtn.addEventListener('click', function () {
        const y = window.scrollY;
        state.gmapsKeyPanelOpen = !state.gmapsKeyPanelOpen;
        render(true);
        window.scrollTo({ top: y, behavior: 'auto' });
      });
    }
    const gmapsSaveBtn = document.getElementById('gmaps-key-save-btn');
    if (gmapsSaveBtn) {
      gmapsSaveBtn.addEventListener('click', function () {
        const y = window.scrollY;
        const inp = document.getElementById('gmaps-key-input');
        const val = inp ? inp.value.trim() : '';
        state.gmapsApiKey = val;
        try {
          localStorage.setItem(GMAPS_KEY_STORAGE_KEY, val);
        } catch (e) {
          // ignore
        }
        state.gmapsKeyPanelOpen = false;
        showToast(val ? 'Google Maps API कुंजी सहेजी गई — फ़ोटो लोड हो रहे हैं...' : 'API कुंजी साफ़ की गई');
        render(true);
        window.scrollTo({ top: y, behavior: 'auto' });
      });
    }
    const gmapsClearBtn = document.getElementById('gmaps-key-clear-btn');
    if (gmapsClearBtn) {
      gmapsClearBtn.addEventListener('click', function () {
        const y = window.scrollY;
        state.gmapsApiKey = '';
        state.gmapsPhotoCache = {};
        try {
          localStorage.removeItem(GMAPS_KEY_STORAGE_KEY);
        } catch (e) {
          // ignore
        }
        state.gmapsKeyPanelOpen = false;
        showToast('Google Maps API कुंजी हटा दी गई');
        render(true);
        window.scrollTo({ top: y, behavior: 'auto' });
      });
    }
    const distFinderSearch = document.getElementById('dist-finder-search');
    if (distFinderSearch) {
      distFinderSearch.addEventListener('input', function () {
        clearDistrictQueryString();
        state.districtPlaceFinder.query = distFinderSearch.value;
        render(true);
      });
    }
    const distFinderClear = document.getElementById('dist-finder-clear');
    if (distFinderClear) {
      distFinderClear.addEventListener('click', function () {
        const y = window.scrollY;
        clearDistrictQueryString();
        state.districtPlaceFinder.query = '';
        render(true);
        window.scrollTo({ top: y, behavior: 'auto' });
        const inp = document.getElementById('dist-finder-search');
        if (inp) inp.focus();
      });
    }
    const distFinderSort = document.getElementById('dist-finder-sort');
    if (distFinderSort) {
      distFinderSort.addEventListener('change', function () {
        const y = window.scrollY;
        clearDistrictQueryString();
        state.districtPlaceFinder.sort = distFinderSort.value;
        render(true);
        window.scrollTo({ top: y, behavior: 'auto' });
      });
    }
    const distFinderReset = document.getElementById('dist-finder-reset');
    if (distFinderReset) {
      distFinderReset.addEventListener('click', function () {
        const y = window.scrollY;
        clearDistrictQueryString();
        state.districtPlaceFinder.category = 'all';
        state.districtPlaceFinder.subFilter = 'all';
        state.districtPlaceFinder.query = '';
        render(true);
        window.scrollTo({ top: y, behavior: 'auto' });
      });
    }

    // Hospitals Filters
    const hospCity = document.getElementById('hosp-city-select');
    if (hospCity) {
      hospCity.addEventListener('change', function () {
        state.hospitalsFilter.city = hospCity.value;
        if (window.location.hash.includes('?')) {
          history.replaceState(null, '', '#hospitals');
        }
        render();
      });
    }
    const hospType = document.getElementById('hosp-type-select');
    if (hospType) {
      hospType.addEventListener('change', function () {
        state.hospitalsFilter.type = hospType.value;
        render();
      });
    }
    const hospSearch = document.getElementById('hosp-search-input');
    if (hospSearch) {
      hospSearch.addEventListener('input', function () {
        state.hospitalsFilter.query = hospSearch.value;
        render(true);
      });
    }
    const hospSort = document.getElementById('hosp-sort-select');
    if (hospSort) {
      hospSort.addEventListener('change', function () {
        state.hospitalsFilter.sort = hospSort.value;
        render();
      });
    }

    // Districts Filters
    const distDiv = document.getElementById('dist-div-select');
    if (distDiv) {
      distDiv.addEventListener('change', function () {
        state.districtsFilter.division = distDiv.value;
        render();
      });
    }
    const distSearch = document.getElementById('dist-search-input');
    if (distSearch) {
      distSearch.addEventListener('input', function () {
        state.districtsFilter.query = distSearch.value;
        render(true);
      });
    }

    // Home 55 Districts Explorer
    const homeDistSelect = document.getElementById('home-district-select');
    if (homeDistSelect) {
      homeDistSelect.addEventListener('change', function () {
        if (homeDistSelect.value) {
          navigateTo(homeDistSelect.value);
        }
      });
    }
    const homeDistSearch = document.getElementById('home-district-search');
    if (homeDistSearch) {
      homeDistSearch.addEventListener('input', function () {
        state.homeDistrictQuery = homeDistSearch.value;
        render(true);
      });
    }
    document.querySelectorAll('[data-home-div]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.homeDistrictDivision = btn.getAttribute('data-home-div');
        render();
      });
    });

    const mapDistSelect = document.getElementById('map-district-select');
    if (mapDistSelect) {
      mapDistSelect.addEventListener('change', function () {
        const y = window.scrollY;
        state.selectedMapDistrictSlug = mapDistSelect.value;
        const distObj = getAllDistrictsFlat().find(function (d) { return d.slug === mapDistSelect.value; });
        if (distObj) {
          state.googleMapQuery = distObj.en + ', Madhya Pradesh';
        }
        render(true);
        window.scrollTo({ top: y, behavior: 'auto' });
      });
    }

    // Feedback Page Events
    document.querySelectorAll('[data-fb-rating]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.feedbackDraft.rating = Number(btn.getAttribute('data-fb-rating'));
        render(true);
      });
    });
    document.querySelectorAll('[data-fb-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const val = btn.getAttribute('data-fb-cat');
        state.feedbackDraft.category = state.feedbackDraft.category === val ? '' : val;
        render(true);
      });
    });
    document.querySelectorAll('[data-fb-liked]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const val = btn.getAttribute('data-fb-liked');
        const idx = state.feedbackDraft.liked.indexOf(val);
        if (idx >= 0) state.feedbackDraft.liked.splice(idx, 1);
        else state.feedbackDraft.liked.push(val);
        render(true);
      });
    });
    document.querySelectorAll('[data-fb-improve]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const val = btn.getAttribute('data-fb-improve');
        const idx = state.feedbackDraft.improve.indexOf(val);
        if (idx >= 0) state.feedbackDraft.improve.splice(idx, 1);
        else state.feedbackDraft.improve.push(val);
        render(true);
      });
    });
    const fbComments = document.getElementById('fb-comments');
    if (fbComments) {
      fbComments.addEventListener('input', function () {
        state.feedbackDraft.comments = fbComments.value;
      });
    }
    const fbName = document.getElementById('fb-name');
    if (fbName) {
      fbName.addEventListener('input', function () {
        state.feedbackDraft.visitorName = fbName.value;
      });
    }
    const fbReviewBtn = document.getElementById('fb-review-btn');
    if (fbReviewBtn) {
      fbReviewBtn.addEventListener('click', function () {
        if (!state.feedbackDraft.rating) {
          showToast('कृपया पहले 1 से 5 स्टार रेटिंग चुनें ⭐');
          return;
        }
        state.feedbackDraft.step = 'review';
        render(false);
      });
    }
    const fbEditBtn = document.getElementById('fb-edit-btn');
    if (fbEditBtn) {
      fbEditBtn.addEventListener('click', function () {
        state.feedbackDraft.step = 'edit';
        render(false);
      });
    }
    const fbSubmitBtn = document.getElementById('fb-submit-btn');
    if (fbSubmitBtn) {
      fbSubmitBtn.addEventListener('click', function () {
        const entry = {
          rating: state.feedbackDraft.rating,
          category: state.feedbackDraft.category,
          liked: state.feedbackDraft.liked.slice(),
          improve: state.feedbackDraft.improve.slice(),
          comments: state.feedbackDraft.comments.trim(),
          visitorName: state.feedbackDraft.visitorName.trim(),
          date: new Date().toLocaleDateString('hi-IN', { day: 'numeric', month: 'short', year: 'numeric' })
        };
        state.feedbackHistory.unshift(entry);
        saveFeedbackHistory();
        pushFeedbackToSupabase(entry);
        state.feedbackDraft.step = 'submitted';
        showToast('धन्यवाद! आपका फ़ीडबैक सबमिट हो गया ❤️');
        render(false);
      });
    }
    const fbCopyBtn = document.getElementById('fb-copy-btn');
    if (fbCopyBtn) {
      fbCopyBtn.addEventListener('click', function () {
        const latest = state.feedbackHistory[0];
        if (!latest) return;
        const text = [
          'Apna Madhya Pradesh Feedback',
          'Rating: ' + latest.rating + '/5',
          latest.category ? 'Category: ' + latest.category : '',
          latest.liked.length ? 'Liked: ' + latest.liked.join(', ') : '',
          latest.improve.length ? 'Improve: ' + latest.improve.join(', ') : '',
          latest.comments ? 'Comments: ' + latest.comments : '',
          latest.visitorName ? 'Visitor: ' + latest.visitorName : ''
        ].filter(Boolean).join('\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            showToast('फ़ीडबैक क्लिपबोर्ड पर कॉपी हो गया 📋');
          });
        } else {
          showToast('कॉपी उपलब्ध नहीं है');
        }
      });
    }
    const fbResetBtn = document.getElementById('fb-reset-btn');
    if (fbResetBtn) {
      fbResetBtn.addEventListener('click', function () {
        state.feedbackDraft = {
          rating: 0,
          category: '',
          liked: [],
          improve: [],
          comments: '',
          visitorName: '',
          step: 'edit'
        };
        render(false);
      });
    }
    const fbClearBtn = document.getElementById('fb-clear-history');
    if (fbClearBtn) {
      fbClearBtn.addEventListener('click', function () {
        state.feedbackHistory = [];
        saveFeedbackHistory();
        showToast('फ़ीडबैक इतिहास साफ़ किया गया');
        render(false);
      });
    }

    // Education Filters
    document.querySelectorAll('[data-edu-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.educationFilter.category = btn.getAttribute('data-edu-cat');
        render();
      });
    });
    const eduCity = document.getElementById('edu-city-select');
    if (eduCity) {
      eduCity.addEventListener('change', function () {
        state.educationFilter.city = eduCity.value;
        render();
      });
    }
    const eduSearch = document.getElementById('edu-search-input');
    if (eduSearch) {
      eduSearch.addEventListener('input', function () {
        state.educationFilter.query = eduSearch.value;
        render(true);
      });
    }
    const eduSort = document.getElementById('edu-sort-select');
    if (eduSort) {
      eduSort.addEventListener('change', function () {
        state.educationFilter.sort = eduSort.value;
        render();
      });
    }

    // Clear all favorites
    const clearFavsBtn = document.getElementById('clear-all-favs');
    if (clearFavsBtn) {
      clearFavsBtn.addEventListener('click', function () {
        state.favorites = [];
        saveFavorites();
        showToast('सभी पसंदीदा आइटम हटा दिए गए');
        render();
      });
    }

    if (route.page === 'home') {
      document.addEventListener('click', handleOutsideSearchClick);
    } else {
      document.removeEventListener('click', handleOutsideSearchClick);
    }
  }

  function handleOutsideSearchClick(e) {
    const panel = document.querySelector('.search-panel');
    const dd = document.getElementById('global-search-dropdown');
    if (panel && dd && !panel.contains(e.target)) {
      dd.hidden = true;
    }
  }

  // ==========================================================
  // Main Render Loop
  // ==========================================================
  function render(preserveInputFocus) {
    const main = document.getElementById('main-content');
    if (!main) return;

    // Remember active input ID & cursor position if typing
    const activeEl = document.activeElement;
    const activeId = preserveInputFocus && activeEl ? activeEl.id : null;
    const selStart = activeId && activeEl.selectionStart != null ? activeEl.selectionStart : null;

    const route = getCurrentRoute();
    syncNavActive(route.page, route.cityId);

    let html = '';
    if (route.page === 'city') {
      html = renderCityPage(route.cityId, route.query);
    } else if (route.page === 'district') {
      html = renderDistrictDetailPage(route.slug, route.query);
    } else if (route.page === 'indore') {
      html = renderIndoreSpecial();
    } else if (route.page === 'places') {
      html = renderPlacesPage(route.query);
    } else if (route.page === 'hospitals') {
      html = renderHospitalsPage(route.query);
    } else if (route.page === 'districts') {
      html = renderDistrictsPage();
    } else if (route.page === 'education') {
      html = renderEducationPage(route.query);
    } else if (route.page === 'road-report') {
      html = renderRoadReportPage();
    } else if (route.page === 'feedback') {
      html = renderFeedbackPage();
    } else if (route.page === 'favorites') {
      html = renderFavoritesPage();
    } else {
      html = renderHome();
    }

    main.innerHTML = html;
    bindEvents(route);
    updateFavBadge();

    if (activeId) {
      const nextInput = document.getElementById(activeId);
      if (nextInput) {
        nextInput.focus();
        if (selStart != null && nextInput.setSelectionRange) {
          nextInput.setSelectionRange(selStart, selStart);
        }
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  // Mobile Menu Drawer Toggle
  function initMobileMenu() {
    const btn = document.getElementById('mobile-menu-btn');
    const drawer = document.getElementById('mobile-drawer');
    if (!btn || !drawer) return;

    btn.addEventListener('click', function () {
      const nextHidden = !drawer.hidden;
      drawer.hidden = nextHidden;
      btn.setAttribute('aria-expanded', nextHidden ? 'false' : 'true');
    });

    drawer.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        drawer.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // ==========================================================
  // Language Selector (World + All Indian & MP Regional Languages)
  // ==========================================================
  function renderLangOptions(filterText) {
    const grid = document.getElementById('lang-options-grid');
    if (!grid) return;

    const q = (filterText || '').trim().toLowerCase();
    const grp = state.langModalGroup || 'all';
    const langs = (DATA.languages || []).filter(function (l) {
      const grpOk =
        grp === 'all' ||
        (grp === 'indian' && !l.isRegionalMp && !l.isWorldLang) ||
        (grp === 'mp' && l.isRegionalMp) ||
        (grp === 'world' && l.isWorldLang);
      if (!grpOk) return false;
      if (!q) return true;
      return (l.nativeName + ' ' + l.nameEn + ' ' + l.nameHi + ' ' + l.region + ' ' + l.code)
        .toLowerCase()
        .includes(q);
    });

    if (!langs.length) {
      grid.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1;">कोई भाषा नहीं मिली — अन्य नाम से खोजें (जैसे Spanish, Arabic, 日本語, Marathi, मालवी)।</div>';
      return;
    }

    grid.innerHTML = langs
      .map(function (l) {
        const isActive = l.code === state.lang;
        const badgeText = isActive
          ? '✓ चयनित'
          : l.isRegionalMp
            ? 'म.प्र. क्षेत्रीय भाषा / बोली'
            : l.isWorldLang
              ? '🌍 विश्व भाषा • पूर्ण अनुवाद'
              : l.gtCode
                ? 'पूर्ण अनुवाद समर्थित'
                : 'चयन करें (सीमित ऑनलाइन अनुवाद)';
        return (
          '<button type="button" class="lang-option ' +
          (isActive ? 'is-active' : '') +
          '" data-lang-code="' +
          escapeHtml(l.code) +
          '">' +
          '<span class="lang-native">' +
          escapeHtml(l.nativeName) +
          '</span>' +
          '<span class="lang-meta">' +
          escapeHtml(l.nameEn) +
          ' • ' +
          escapeHtml(l.nameHi) +
          '</span>' +
          '<span class="lang-meta">' +
          escapeHtml(l.region) +
          '</span>' +
          '<span class="lang-badge">' +
          escapeHtml(badgeText) +
          '</span>' +
          '</button>'
        );
      })
      .join('');

    grid.querySelectorAll('[data-lang-code]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const code = btn.getAttribute('data-lang-code');
        const langObj = getLangMeta(code);
        selectLanguage(langObj);
      });
    });
  }

  function triggerGoogleTranslate(gtCode, gtAltCode) {
    if (!gtCode) return false;
    const combo = document.querySelector('.goog-te-combo');
    if (!combo) {
      return false;
    }
    if (gtCode === 'hi') {
      const hiVal = Array.from(combo.options).some(function (o) { return o.value === 'hi'; }) ? 'hi' : '';
      combo.value = hiVal;
      combo.dispatchEvent(new Event('change'));
      return true;
    }
    const candidates = [gtCode];
    if (gtAltCode) candidates.push(gtAltCode);
    const matchedOpt = candidates.find(function (cand) {
      return Array.from(combo.options).some(function (opt) { return opt.value === cand; });
    });
    if (!matchedOpt) {
      return false;
    }
    combo.value = matchedOpt;
    combo.dispatchEvent(new Event('change'));
    return true;
  }

  function selectLanguage(langObj) {
    state.lang = langObj.code;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, langObj.code);
    } catch (e) {
      // ignore
    }

    // Set googtrans cookie as progressive enhancement for page reloads
    try {
      if (langObj.code === 'hi') {
        document.cookie = 'googtrans=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      } else if (langObj.gtCode) {
        document.cookie = 'googtrans=/hi/' + langObj.gtCode + '; path=/';
      }
    } catch (e) {
      // ignore cookie restrictions on file://
    }

    applyHeaderTranslations();
    render(false);
    closeLangModal();

    if (langObj.code === 'hi') {
      triggerGoogleTranslate('hi');
      showToast('भाषा: हिन्दी (मूल भाषा) चुनी गई');
      return;
    }

    const translated = langObj.gtCode ? triggerGoogleTranslate(langObj.gtCode, langObj.gtAltCode) : false;
    if (translated) {
      showToast('भाषा बदली गई: ' + langObj.nativeName + ' (' + langObj.nameEn + ')');
    } else if (!langObj.gtCode) {
      showToast(langObj.nativeName + ' चुनी गई (इस भाषा के लिए पूर्ण ऑनलाइन अनुवाद उपलब्ध नहीं है)');
    } else {
      showToast(langObj.nativeName + ' चुनी गई (पूर्ण पृष्ठ अनुवाद हेतु इंटरनेट कनेक्शन आवश्यक है)');
    }
  }

  function openLangModal() {
    const backdrop = document.getElementById('lang-modal-backdrop');
    const triggerBtn = document.getElementById('lang-picker-btn');
    const searchInput = document.getElementById('lang-search-input');
    if (!backdrop) return;
    if (searchInput) searchInput.value = '';
    renderLangOptions('');
    backdrop.hidden = false;
    if (triggerBtn) triggerBtn.setAttribute('aria-expanded', 'true');
    if (searchInput) searchInput.focus();
  }

  function closeLangModal() {
    const backdrop = document.getElementById('lang-modal-backdrop');
    const triggerBtn = document.getElementById('lang-picker-btn');
    if (!backdrop) return;
    backdrop.hidden = true;
    if (triggerBtn) triggerBtn.setAttribute('aria-expanded', 'false');
  }

  function initLanguageSelector() {
    const pickerBtn = document.getElementById('lang-picker-btn');
    const mobileLangBtn = document.getElementById('mobile-lang-btn');
    const closeBtn = document.getElementById('lang-modal-close');
    const backdrop = document.getElementById('lang-modal-backdrop');
    const searchInput = document.getElementById('lang-search-input');

    if (pickerBtn) {
      pickerBtn.addEventListener('click', openLangModal);
    }
    if (mobileLangBtn) {
      mobileLangBtn.addEventListener('click', function () {
        const drawer = document.getElementById('mobile-drawer');
        const menuBtn = document.getElementById('mobile-menu-btn');
        if (drawer) drawer.hidden = true;
        if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
        openLangModal();
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener('click', closeLangModal);
    }
    if (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) closeLangModal();
      });
    }
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        renderLangOptions(searchInput.value);
      });
    }
    document.querySelectorAll('[data-lang-group]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.langModalGroup = btn.getAttribute('data-lang-group') || 'all';
        document.querySelectorAll('[data-lang-group]').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        renderLangOptions(searchInput ? searchInput.value : '');
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (backdrop && !backdrop.hidden) closeLangModal();
        const lb = document.getElementById('map-lightbox');
        if (lb && !lb.hidden) lb.hidden = true;
      }
    });

    window.onGoogleTranslateReady = function () {
      if (state.lang && state.lang !== 'hi') {
        const meta = getLangMeta(state.lang);
        if (meta.gtCode) {
          setTimeout(function () {
            triggerGoogleTranslate(meta.gtCode, meta.gtAltCode);
          }, 300);
        }
      }
    };
  }

  function initThemeSwitcher() {
    applyTheme();
    const themeBtn = document.getElementById('theme-cycle-btn');
    const mobileThemeBtn = document.getElementById('mobile-theme-btn');
    if (themeBtn) {
      themeBtn.addEventListener('click', cycleTheme);
    }
    if (mobileThemeBtn) {
      mobileThemeBtn.addEventListener('click', function () {
        const drawer = document.getElementById('mobile-drawer');
        const menuBtn = document.getElementById('mobile-menu-btn');
        if (drawer) drawer.hidden = true;
        if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
        cycleTheme();
      });
    }
  }

  function initUtilities() {
    const topBtn = document.getElementById('back-to-top-btn');
    if (topBtn) {
      window.addEventListener('scroll', function () {
        topBtn.hidden = window.scrollY < 420;
      }, { passive: true });
      topBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        const target =
          document.getElementById('dist-finder-search') ||
          document.getElementById('global-city-search') ||
          document.getElementById('edu-search-input') ||
          document.getElementById('hosp-search-input') ||
          document.getElementById('places-search-input') ||
          document.getElementById('dist-search-input');
        if (target) {
          e.preventDefault();
          target.focus();
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    });

    const shareBtn = document.getElementById('share-site-btn');
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        const shareData = {
          title: 'अपना मध्य प्रदेश (Apna Madhya Pradesh)',
          text: 'मध्य प्रदेश के 55 ज़िलों, इंदौर के खान-पान, पर्यटन, अस्पतालों व नागरिक सेवाओं की हिंदी गाइड देखें:',
          url: window.location.href
        };
        if (navigator.share) {
          navigator.share(shareData).catch(function () {});
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(window.location.href).then(function () {
            showToast('पेज लिंक कॉपी हो गया 🔗');
          });
        } else {
          showToast('ब्राउज़र के एड्रेस बार से लिंक कॉपी करें');
        }
      });
    }
  }

  // Boot
  window.addEventListener('hashchange', function () {
    render(false);
  });

  document.addEventListener('DOMContentLoaded', function () {
    initThemeSwitcher();
    initMobileMenu();
    initLanguageSelector();
    initUtilities();
    applyHeaderTranslations();
    updateFavBadge();
    render(false);
    syncFromSupabase();
  });
})();

