(function () {
  'use strict';

  const DATA = window.MP_DATA || {};
  const LAST_UPDATED_GLOBAL = 'December 10, 2026';
  const FAV_STORAGE_KEY = 'apna_mp_favorites_v1';
  const LANG_STORAGE_KEY = 'apna_mp_lang_v2';
  const THEME_STORAGE_KEY = 'apna_mp_theme_v1';
  const FEEDBACK_STORAGE_KEY = 'apna_mp_feedback_v1';
  const ROAD_REPORTS_STORAGE_KEY = 'apna_mp_road_reports_v1';
  const GMAPS_KEY_STORAGE_KEY = 'apna_mp_gmaps_key_v1';
  const SUPABASE_URL_STORAGE_KEY = 'apna_mp_supabase_url_v1';

  const THEMES = [
    { id: 'vindhya', label: 'Vindhya Peacock' },
    { id: 'chanderi', label: 'Chanderi Silk' },
    { id: 'satpura', label: 'Satpura Forest' },
    { id: 'midnight', label: 'Midnight Malwa' }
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
    gmapsPhotoRequested: {},
    supabaseUrlOverride: loadSupabaseUrlOverride(),
    supabaseStatus: 'idle',
    supabaseError: '',
    supabaseUser: null,
    authMode: 'signin',
    authBusy: false,
    authMessage: '',
    authError: '',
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
      issueType: 'Deep Potholes',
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
    },
    districtTableFilter: {
      district: 'all',
      ownership: 'all',
      institutionType: 'all',
      query: ''
    },
    plannerFilter: {
      duration: 'all',
      interest: 'all',
      season: 'winter'
    },
    compareDistricts: {
      a: 'indore',
      b: 'bhopal'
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
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(normalizeRoadReport) : [];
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
    const rawUrl = (state.backendRuntimeSupabaseUrl || fileCfg.url || state.supabaseUrlOverride || '').trim().replace(/\/+$/, '');
    const key = (state.backendRuntimePublishableKey || fileCfg.publishableKey || '').trim();
    const backendApiUrl = (fileCfg.backendApiUrl || '').trim().replace(/\/+$/, '');
    return { url: rawUrl, publishableKey: key, backendApiUrl: backendApiUrl, fromFileConfig: Boolean((fileCfg.url || '').trim()) };
  }

  function bootstrapBackendConfig() {
    const cfg = getSupabaseConfig();
    if (typeof fetch !== 'function') return Promise.resolve();
    const loc = (window && window.location) || {};
    const host = String(loc.hostname || '');
    const port = String(loc.port || '');
    const sameOriginNode = (loc.protocol === 'http:' || loc.protocol === 'https:') && (port === '3000' || host.endsWith('.onrender.com'));
    const configUrl = cfg.backendApiUrl
      ? (cfg.backendApiUrl + '/api/config')
      : (sameOriginNode ? '/api/config' : '');
    if (!configUrl) return Promise.resolve();
    return fetch(configUrl, {
      headers: { 'Accept-Language': state.lang || 'en' }
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return;
        if (data.supabaseUrl) state.backendRuntimeSupabaseUrl = data.supabaseUrl;
        if (data.publishableKey) state.backendRuntimePublishableKey = data.publishableKey;
      })
      .catch(function () {
        // fallback cleanly to runtime-env.js / supabase-config.js
      });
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
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
      cachedSupabaseKeySignature = sig;
      return cachedSupabaseClient;
    }
    return null;
  }

  function sbRestFetch(table, method, payload, queryString) {
    const cfg = getSupabaseConfig();
    if (!cfg.url || !cfg.publishableKey) {
      return Promise.reject(new Error('Supabase Project URL is not configured'));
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
      state.supabaseError = 'Please enter a valid Supabase Project URL (e.g. https://xyzcompany.supabase.co)';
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
          return normalizeRoadReport({
            id: row.id,
            photoDataUrl: row.photo_data_url,
            districtSlug: row.district_slug,
            districtName: row.district_name,
            manualAddress: row.manual_address,
            pinLat: row.pin_lat,
            pinLng: row.pin_lng,
            pinPlaced: row.pin_placed,
            issueType: row.issue_type,
            description: row.description,
            reporterName: row.reporter_name,
            date: row.date_label
          });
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
        state.supabaseError = (err && err.message) ? err.message : 'Supabase connection failed';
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
      user_id: state.supabaseUser ? state.supabaseUser.id : null,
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
        showToast('Road report synced to Supabase cloud');
        return true;
      })
      .catch(function (err) {
        state.supabaseStatus = 'error';
        state.supabaseError = (err && err.message) ? err.message : 'Error saving report';
        return false;
      });
  }

  function pushFeedbackToSupabase(entry) {
    const cfg = getSupabaseConfig();
    if (!cfg.url || !cfg.publishableKey) return Promise.resolve(false);
    const row = {
      user_id: state.supabaseUser ? state.supabaseUser.id : null,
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
      ? client.from('feedback_entries').insert([row]).select('id').then(function (r) {
          if (r.error) throw r.error;
          return r.data;
        })
      : sbRestFetch('feedback_entries', 'POST', row);
    return req
      .then(function (data) {
        if (Array.isArray(data) && data[0] && data[0].id != null) {
          entry.id = data[0].id;
          saveFeedbackHistory();
        }
        state.supabaseStatus = 'connected';
        showToast('Feedback synced to Supabase cloud');
        return true;
      })
      .catch(function (err) {
        state.supabaseStatus = 'error';
        state.supabaseError = (err && err.message) ? err.message : 'Error saving feedback';
        return false;
      });
  }

  function updateAuthButtonLabel() {
    const lbl = document.getElementById('auth-btn-label');
    const mobileAuth = document.getElementById('mobile-auth-btn');
    if (state.supabaseUser && state.supabaseUser.email) {
      const shortName = state.supabaseUser.email.split('@')[0].slice(0, 14);
      if (lbl) lbl.textContent = shortName;
      if (mobileAuth) mobileAuth.textContent = '👤 Account (' + state.supabaseUser.email + ')';
    } else {
      if (lbl) lbl.textContent = 'Sign In';
      if (mobileAuth) mobileAuth.textContent = '👤 Account / Sign In';
    }
  }

  function syncUserFavoritesFromSupabase() {
    const client = getSupabaseClient();
    if (!client || !state.supabaseUser) return Promise.resolve();
    return client
      .from('user_favorites')
      .select('item_id, item_type, title, subtitle, route')
      .order('created_at', { ascending: false })
      .then(function (res) {
        if (res.error || !Array.isArray(res.data)) return;
        const mergedMap = {};
        state.favorites.forEach(function (f) { mergedMap[f.id] = f; });
        res.data.forEach(function (row) {
          mergedMap[row.item_id] = {
            id: row.item_id,
            type: row.item_type,
            title: row.title,
            subtitle: row.subtitle || '',
            route: safeHashRoute(row.route)
          };
        });
        state.favorites = Object.keys(mergedMap).map(function (k) { return mergedMap[k]; });
        saveFavorites();
        updateAllFavButtons();
        if (getCurrentRoute().page === 'favorites') render(false);
      })
      .catch(function () {});
  }

  function syncFavoriteItemToSupabase(item, removed) {
    const client = getSupabaseClient();
    if (!client || !state.supabaseUser || !item || !item.id) return;
    if (removed) {
      client
        .from('user_favorites')
        .delete()
        .eq('user_id', state.supabaseUser.id)
        .eq('item_id', item.id)
        .then(function () {});
    } else {
      client
        .from('user_favorites')
        .upsert(
          [{
            user_id: state.supabaseUser.id,
            item_id: item.id,
            item_type: item.type || 'place',
            title: item.title || item.id,
            subtitle: item.subtitle || '',
            route: item.route || '#home'
          }],
          { onConflict: 'user_id,item_id' }
        )
        .then(function () {});
    }
  }

  function renderAuthModalBody() {
    const body = document.getElementById('auth-modal-body');
    if (!body) return;
    const client = getSupabaseClient();
    if (!client) {
      body.innerHTML =
        '<div class="notice-box notice-warn">' +
        '<span>⚠️</span>' +
        '<div>Supabase client script is not loaded yet or Project URL is missing in <code>frontend/data/supabase-config.js</code>.</div>' +
        '</div>';
      return;
    }
    if (state.supabaseUser) {
      body.innerHTML =
        '<div class="notice-box" style="background:var(--emerald-light);border-color:#9CD6C8;margin-bottom:12px;">' +
        '<span>✅</span>' +
        '<div><strong>Signed in as:</strong> ' + escapeHtml(state.supabaseUser.email || 'Authenticated User') + '</div>' +
        '</div>' +
        '<p class="text-muted" style="font-size:0.9rem;">Your saved favorites sync automatically with your Supabase account, and your submitted road reports are linked to your profile.</p>' +
        '<div class="card-actions">' +
        '<button type="button" id="auth-signout-btn" class="btn btn-primary btn-sm">Sign Out</button>' +
        '<a href="#favorites" id="auth-view-favs-link" class="btn btn-outline btn-sm">View Favorites</a>' +
        '</div>';
      const outBtn = document.getElementById('auth-signout-btn');
      if (outBtn) {
        outBtn.addEventListener('click', function () {
          client.auth.signOut().then(function () {
            state.supabaseUser = null;
            updateAuthButtonLabel();
            renderAuthModalBody();
            showToast('Signed out');
          });
        });
      }
      const favLink = document.getElementById('auth-view-favs-link');
      if (favLink) favLink.addEventListener('click', closeAuthModal);
      return;
    }

    const isSignUp = state.authMode === 'signup';
    body.innerHTML =
      '<div class="tabs-row" style="margin-bottom:14px;">' +
      '<button type="button" class="tab-btn ' + (!isSignUp ? 'active' : '') + '" data-auth-tab="signin">Sign In</button>' +
      '<button type="button" class="tab-btn ' + (isSignUp ? 'active' : '') + '" data-auth-tab="signup">Create Account</button>' +
      '</div>' +
      (state.authError ? '<div class="notice-box notice-warn" style="margin-bottom:10px;"><span>⚠️</span><div>' + escapeHtml(state.authError) + '</div></div>' : '') +
      (state.authMessage ? '<div class="notice-box" style="background:var(--emerald-light);border-color:#9CD6C8;margin-bottom:10px;"><span>✉️</span><div>' + escapeHtml(state.authMessage) + '</div></div>' : '') +
      '<form id="supabase-auth-form">' +
      '<div class="feedback-form-group">' +
      '<label for="auth-email" class="feedback-label">Email Address</label>' +
      '<input id="auth-email" type="email" required class="input-control" style="width:100%;" placeholder="you@example.com" autocomplete="email" />' +
      '</div>' +
      '<div class="feedback-form-group">' +
      '<label for="auth-password" class="feedback-label">Password (min 6 characters)</label>' +
      '<input id="auth-password" type="password" required minlength="6" class="input-control" style="width:100%;" placeholder="••••••••" autocomplete="' + (isSignUp ? 'new-password' : 'current-password') + '" />' +
      '</div>' +
      '<div class="card-actions">' +
      '<button type="submit" class="btn btn-primary" ' + (state.authBusy ? 'disabled' : '') + '>' +
      (state.authBusy ? 'Please wait...' : (isSignUp ? 'Create Account' : 'Sign In')) +
      '</button>' +
      '</div>' +
      '</form>';

    body.querySelectorAll('[data-auth-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.authMode = btn.getAttribute('data-auth-tab');
        state.authError = '';
        state.authMessage = '';
        renderAuthModalBody();
      });
    });

    const form = document.getElementById('supabase-auth-form');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const email = (document.getElementById('auth-email').value || '').trim();
        const password = document.getElementById('auth-password').value || '';
        state.authBusy = true;
        state.authError = '';
        state.authMessage = '';
        renderAuthModalBody();
        const action = isSignUp
          ? client.auth.signUp({ email: email, password: password })
          : client.auth.signInWithPassword({ email: email, password: password });
        action
          .then(function (res) {
            state.authBusy = false;
            if (res.error) {
              state.authError = res.error.message;
              renderAuthModalBody();
              return;
            }
            if (res.data && res.data.user && res.data.session) {
              state.supabaseUser = res.data.user;
              updateAuthButtonLabel();
              syncUserFavoritesFromSupabase();
              closeAuthModal();
              showToast('Signed in successfully');
            } else {
              state.authMessage = 'Account created! Please check your email inbox to confirm your address before signing in.';
              renderAuthModalBody();
            }
          })
          .catch(function (err) {
            state.authBusy = false;
            state.authError = (err && err.message) || 'Authentication failed';
            renderAuthModalBody();
          });
      });
    }
  }

  function openAuthModal() {
    const backdrop = document.getElementById('auth-modal-backdrop');
    if (!backdrop) return;
    state.authError = '';
    state.authMessage = '';
    renderAuthModalBody();
    backdrop.hidden = false;
  }

  function closeAuthModal() {
    const backdrop = document.getElementById('auth-modal-backdrop');
    if (!backdrop) return;
    backdrop.hidden = true;
  }

  function bindAuthModalUi() {
    if (state.authUiBound) return;
    state.authUiBound = true;
    const openBtn = document.getElementById('auth-open-btn');
    const mobileBtn = document.getElementById('mobile-auth-btn');
    const closeBtn = document.getElementById('auth-modal-close');
    const backdrop = document.getElementById('auth-modal-backdrop');
    if (openBtn) openBtn.addEventListener('click', openAuthModal);
    if (mobileBtn) {
      mobileBtn.addEventListener('click', function () {
        const drawer = document.getElementById('mobile-drawer');
        const menuBtn = document.getElementById('mobile-menu-btn');
        if (drawer) drawer.hidden = true;
        if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
        openAuthModal();
      });
    }
    if (closeBtn) closeBtn.addEventListener('click', closeAuthModal);
    if (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) closeAuthModal();
      });
    }
  }

  function initSupabaseAuth() {
    bindAuthModalUi();
    updateAuthButtonLabel();
    const client = getSupabaseClient();
    if (!client) return;
    client.auth.getSession().then(function (res) {
      state.supabaseUser = res && res.data && res.data.session ? res.data.session.user : null;
      updateAuthButtonLabel();
      if (state.supabaseUser) syncUserFavoritesFromSupabase();
      const rawHash = (window.location && window.location.hash) || '';
      if (rawHash.includes('access_token=') || rawHash.includes('error_description=')) {
        window.location.hash = '#home';
      }
    });
    client.auth.onAuthStateChange(function (event, session) {
      state.supabaseUser = session ? session.user : null;
      updateAuthButtonLabel();
      if (event === 'SIGNED_IN' && state.supabaseUser) {
        syncUserFavoritesFromSupabase();
      }
    });
  }

  function renderSupabaseStatusBanner() {
    const cfg = getSupabaseConfig();
    const keyHint = cfg.publishableKey
      ? cfg.publishableKey.slice(0, 22) + '…'
      : 'Not configured';
    if (state.supabaseStatus === 'connected') {
      return (
        '<div class="notice-box" style="background:var(--emerald-light);border-color:#9CD6C8;margin-bottom:14px;">' +
        '<span>☁️</span>' +
        '<div><strong>Supabase Cloud Sync Active:</strong> Submissions are synced live with your Supabase database (' +
        escapeHtml(cfg.url) +
        ').</div>' +
        '</div>'
      );
    }
    if (state.supabaseStatus === 'error') {
      return (
        '<div class="notice-box notice-warn" style="margin-bottom:14px;">' +
        '<span>⚠️</span>' +
        '<div style="flex:1;"><strong>Supabase Sync Note:</strong> ' +
        escapeHtml(state.supabaseError || 'Unable to reach database') +
        ' (ensure <code>backend/supabase/schema.sql</code> has been executed in Supabase SQL Editor). Local browser storage remains active. ' +
        '<button type="button" class="btn btn-outline btn-sm" id="supabase-retry-btn" style="margin-left:6px;">Retry</button></div>' +
        '</div>'
      );
    }
    if (!cfg.fromFileConfig) {
      return (
        '<div class="notice-box notice-guide" style="margin-bottom:14px;flex-direction:column;align-items:stretch;">' +
        '<div style="display:flex;gap:8px;align-items:flex-start;">' +
        '<span>🔌</span>' +
        '<div><strong>Supabase Client Ready:</strong> Publishable Key (<code>' +
        escapeHtml(keyHint) +
        '</code>) is loaded. Enter your <strong>Supabase Project URL</strong> (Dashboard → Settings → Data API) below to test live or save it in <code>frontend/data/supabase-config.js</code> before deploying:</div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">' +
        '<input type="url" id="supabase-url-input" class="input-control" style="flex:1 1 260px;" placeholder="https://your-project-ref.supabase.co" value="' +
        escapeHtml(state.supabaseUrlOverride || '') +
        '" />' +
        '<button type="button" id="supabase-url-save-btn" class="btn btn-primary btn-sm">☁️ Save & Connect URL</button>' +
        '</div>' +
        '</div>'
      );
    }
    return '';
  }

  function loadTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'malwa') return 'vindhya';
      if (saved === 'mahakal') return 'satpura';
      return saved || 'vindhya';
    } catch (e) {
      return 'vindhya';
    }
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme || 'vindhya');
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
    showToast('Theme switched to: ' + next.label + ' 🎨');
  }

  function loadLang() {
    try {
      return localStorage.getItem(LANG_STORAGE_KEY) || 'en';
    } catch (e) {
      return 'en';
    }
  }

  function getUiText(key) {
    const dict = DATA.uiTranslations || {};
    const active = dict[state.lang] || dict.en || {};
    const fallback = dict.en || {};
    return active[key] || fallback[key] || '';
  }

  function getLangMeta(code) {
    const list = DATA.languages || [];
    return list.find(function (l) { return l.code === code; }) || list[0] || { code: 'en', nativeName: 'English', nameEn: 'English' };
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
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.map(function (item) {
        return Object.assign({}, item, { route: safeHashRoute(item && item.route) });
      });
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
      syncFavoriteItemToSupabase(item, true);
      showToast('Removed from Favorites');
    } else {
      state.favorites.push(item);
      syncFavoriteItemToSupabase(item, false);
      showToast('Saved to Favorites ❤️');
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
      btn.innerHTML = saved ? '♥ Saved' : '♡ Save';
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

  function safeExternalUrl(url) {
    if (typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.href;
      }
      return '';
    } catch (e) {
      return '';
    }
  }

  function safeHashRoute(route) {
    if (typeof route !== 'string') return '#home';
    const trimmed = route.trim();
    return /^#[a-zA-Z0-9/_=?&-]*$/.test(trimmed) ? trimmed : '#home';
  }

  function safeImageDataUrl(url) {
    if (typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    return /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) ? trimmed : '';
  }

  function safeCoord(value, fallback, minVal, maxVal) {
    const num = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(num)) return fallback;
    if (typeof minVal === 'number' && num < minVal) return fallback;
    if (typeof maxVal === 'number' && num > maxVal) return fallback;
    return num;
  }

  function normalizeRoadReport(row) {
    const item = row && typeof row === 'object' ? row : {};
    return {
      id: String(item.id || generateUniqueId('road')),
      photoDataUrl: safeImageDataUrl(item.photoDataUrl),
      districtSlug: String(item.districtSlug || 'indore'),
      districtName: String(item.districtName || 'Indore District'),
      manualAddress: String(item.manualAddress || ''),
      pinLat: safeCoord(item.pinLat, 22.7196, -90, 90),
      pinLng: safeCoord(item.pinLng, 75.8577, -180, 180),
      pinPlaced: Boolean(item.pinPlaced),
      issueType: String(item.issueType || 'Road Issue'),
      description: String(item.description || ''),
      reporterName: String(item.reporterName || ''),
      date: String(item.date || '')
    };
  }

  function findByDataAttr(root, attrName, value) {
    const scope = root || document;
    if (!scope || typeof scope.querySelectorAll !== 'function') return null;
    const expected = String(value);
    const list = scope.querySelectorAll('[' + attrName + ']');
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].getAttribute(attrName) === expected) return list[i];
    }
    return null;
  }

  function generateUniqueId(prefix) {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return prefix + '-' + crypto.randomUUID();
    }
    return prefix + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  }

  function deleteOwnedRowFromSupabase(table, rowId) {
    const client = getSupabaseClient();
    if (!client || !state.supabaseUser || rowId == null || rowId === '') return Promise.resolve(false);
    return client
      .from(table)
      .delete()
      .eq('id', rowId)
      .eq('user_id', state.supabaseUser.id)
      .then(function (r) {
        return !(r && r.error);
      })
      .catch(function () {
        return false;
      });
  }

  function clearOwnedFavoritesFromSupabase() {
    const client = getSupabaseClient();
    if (!client || !state.supabaseUser) return Promise.resolve(false);
    return client
      .from('user_favorites')
      .delete()
      .eq('user_id', state.supabaseUser.id)
      .then(function (r) {
        return !(r && r.error);
      })
      .catch(function () {
        return false;
      });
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
      (saved ? '♥ Saved' : '♡ Save') +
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
      '<section class="sources-box" aria-label="Sources and update details">' +
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center;">' +
      '<h3>📚 Official Sources &amp; Last Updated</h3>' +
      '<span class="badge badge-indigo">Last updated: ' +
      escapeHtml(lastUpdated || LAST_UPDATED_GLOBAL) +
      '</span>' +
      '</div>' +
      (extraVerifyNote
        ? '<div class="notice-box notice-verify mt-2" style="margin-bottom:10px;">' +
        '<span>⚠️</span><div><strong>Transparency Notice:</strong> ' +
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
        type: 'City',
        title: c.nameEn,
        subtitle: c.tagline,
        searchText: (c.nameEn + ' ' + c.nameHi + ' ' + c.region + ' ' + c.famousPlaces.join(' ') + ' ' + c.famousFood.join(' ')).toLowerCase(),
        route: c.id === 'indore' ? '#city/indore' : '#city/' + c.id
      });
    });

    (DATA.divisions || []).forEach(function (div) {
      div.districts.forEach(function (d) {
        index.push({
          type: 'District',
          title: d.en + ' District',
          subtitle: div.nameEn + ' • ' + div.regionHi,
          searchText: (d.en + ' ' + d.hi + ' ' + (d.highlights || '') + ' ' + div.nameEn + ' ' + div.regionHi).toLowerCase(),
          route: d.cityId ? '#city/' + d.cityId : '#district/' + d.slug
        });
      });
    });

    (DATA.places || []).forEach(function (p) {
      index.push({
        type: 'Place',
        title: p.nameEn || p.nameHi,
        subtitle: p.locationHi,
        searchText: (p.nameEn + ' ' + p.nameHi + ' ' + p.locationHi + ' ' + p.description).toLowerCase(),
        route: '#places'
      });
    });

    (DATA.hospitals || []).forEach(function (h) {
      index.push({
        type: 'Hospital',
        title: h.nameEn || h.nameHi,
        subtitle: h.cityHi + ' • ' + h.address,
        searchText: (h.nameEn + ' ' + h.nameHi + ' ' + h.cityHi + ' ' + h.specialties.join(' ')).toLowerCase(),
        route: '#hospitals?city=' + h.cityId
      });
    });

    (DATA.educationInstitutions || []).forEach(function (e) {
      index.push({
        type: 'Education',
        title: e.nameEn || e.nameHi,
        subtitle: e.cityHi + ' • ' + e.type + (typeof e.rating === 'number' ? ' • ⭐ ' + e.rating.toFixed(1) : ''),
        searchText: (e.nameEn + ' ' + e.nameHi + ' ' + e.cityHi + ' ' + e.type + ' ' + e.streams.join(' ')).toLowerCase(),
        route: e.cityId && e.cityId !== 'other'
          ? '#city/' + e.cityId + '?placecat=education&placeq=' + encodeURIComponent(e.nameEn)
          : '#education'
      });
    });

    (DATA.hotels || []).forEach(function (h) {
      index.push({
        type: 'Hotel / Stay',
        title: h.nameEn || h.nameHi,
        subtitle: h.cityHi + ' • ' + h.subType + (typeof h.rating === 'number' ? ' • ⭐ ' + h.rating.toFixed(1) : ''),
        searchText: (h.nameEn + ' ' + h.nameHi + ' ' + h.cityHi + ' ' + h.area + ' ' + h.subType + ' ' + (h.amenities || []).join(' ')).toLowerCase(),
        route: (h.cityId ? '#city/' + h.cityId : '#district/' + h.districtSlug) +
          '?placecat=hotels&placeq=' + encodeURIComponent(h.nameEn)
      });
    });

    (DATA.restaurants || []).forEach(function (r) {
      index.push({
        type: 'Restaurant / Food',
        title: r.nameEn || r.nameHi,
        subtitle: r.cityHi + ' • ' + r.subType + (typeof r.rating === 'number' ? ' • ⭐ ' + r.rating.toFixed(1) : ''),
        searchText: (r.nameEn + ' ' + r.nameHi + ' ' + r.cityHi + ' ' + r.area + ' ' + r.subType + ' ' + (r.specialties || []).join(' ')).toLowerCase(),
        route: (r.cityId ? '#city/' + r.cityId : '#district/' + r.districtSlug) +
          '?placecat=restaurants&placeq=' + encodeURIComponent(r.nameEn)
      });
    });

    (DATA.mpRegionalLanguages || []).forEach(function (lang) {
      index.push({
        type: 'Regional Language',
        title: lang.nameEn,
        subtitle: lang.districts,
        searchText: (lang.nameEn + ' ' + lang.nameHi + ' ' + lang.districts + ' ' + lang.family).toLowerCase(),
        route: '#education'
      });
    });

    if (DATA.indoreSpecial) {
      ['morning', 'afternoon', 'evening'].forEach(function (slot) {
        (DATA.indoreSpecial.foodPlanner[slot].spots || []).forEach(function (f) {
          index.push({
            type: 'Indore Food',
            title: f.nameEn || f.nameHi,
            subtitle: f.area,
            searchText: (f.nameEn + ' ' + f.nameHi + ' ' + f.area + ' ' + f.specialties.join(' ')).toLowerCase(),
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
        zoneHi: 'Malwa & Nimar Climate Zone (Western MP)',
        summerHi: 'Apr–Jun: Hot & dry days (~36–43°C); Malwa plateau evenings are relatively breezy, Nimar is warmer.',
        monsoonHi: 'Jul–Sep: Moderate to good southwest monsoon rainfall (~750–1000 mm regionally).',
        winterHi: 'Nov–Feb: Pleasant and cool (~9–27°C); ideal for sightseeing and street food.',
        tipsHi: 'Carry a light layer for Indore/Ujjain winter evenings and wear sturdy footwear in Mandu/Omkareshwar during monsoon.'
      },
      ujjain: {
        zoneHi: 'Malwa Plateau Temperate Climate',
        summerHi: 'Apr–Jun: Hot afternoons (~37–43°C); early morning & evening temple visits are comfortable.',
        monsoonHi: 'Jul–Sep: Monsoon showers and lush greenery across Shipra–Chambal plains.',
        winterHi: 'Nov–Feb: Mild crisp winters and clear skies; peak travel season.',
        tipsHi: 'Check Mahakal online darshan/Bhasma Aarti slot rules ahead and stay hydrated in summer.'
      },
      bhopal: {
        zoneHi: 'Central Vindhya–Malwa Plateau Climate',
        summerHi: 'Apr–Jun: Dry summer days (~36–42°C) cooled slightly by lake breezes.',
        monsoonHi: 'Jul–Sep: Abundant monsoon rainfall (~1000–1200 mm); lakes, Sanchi & Bhimbetka turn lush.',
        winterHi: 'Nov–Feb: Pleasant winters (~8–26°C) with light morning mist near the lakes.',
        tipsHi: 'Morning and sunset hours are best at Bhojtal/Van Vihar; carry water at Raisen & Sanchi hilltops.'
      },
      narmadapuram: {
        zoneHi: 'Narmada Valley & Satpura Hill Climate',
        summerHi: 'Apr–Jun: Narmada plains get warm, while Pachmarhi hill station stays noticeably cooler.',
        monsoonHi: 'Jul–Sep: Heavy Satpura rains feeding dozens of seasonal hill waterfalls.',
        winterHi: 'Nov–Feb: Cool mountain breeze and crisp skies (~5–24°C) in Pachmarhi & Madhai.',
        tipsHi: 'Watch for slippery rocks near monsoon falls in Satpura and book Madhai safari permits early.'
      },
      gwalior: {
        zoneHi: 'Northern Plains / Gird Climate (Gwalior Belt)',
        summerHi: 'Apr–Jun: Intense summer heat (~40–46°C); midday sun is strong.',
        monsoonHi: 'Jul–Sep: Monsoon rains (~700–900 mm) refreshing historic forts and sanctuaries.',
        winterHi: 'Nov–Feb: Chilly mornings (~5–23°C) with occasional winter fog.',
        tipsHi: 'Visit Gwalior Fort early in the morning during warm months and pack warm woolens for Dec–Jan.'
      },
      chambal: {
        zoneHi: 'Chambal Semi-Arid Plains Climate',
        summerHi: 'Apr–Jun: Very hot summers (~40–46°C); plan outdoor trips early in the day.',
        monsoonHi: 'Jul–Sep: Moderate rainfall raising Chambal and Kunwari river levels.',
        winterHi: 'Nov–Feb: Crisp mornings and mild sunshine; best season for Kuno & Bateshwar–Mitawali.',
        tipsHi: 'Verify Kuno safari gates and Chambal Sanctuary entry timings on Forest Dept portals before travel.'
      },
      jabalpur: {
        zoneHi: 'Mahakoshal & Narmada–Satpura Forest Climate',
        summerHi: 'Apr–Jun: Warm afternoons (~38–44°C), pleasant evenings inside forested parks.',
        monsoonHi: 'Jul–Sep: Strong monsoon rainfall (~1100–1350 mm); Dhuandhar Falls runs at peak force.',
        winterHi: 'Nov–Feb: Comfortable cool winters (~8–26°C); prime season for Kanha, Pench & Bhedaghat.',
        tipsHi: 'Stay behind safety railings along Bhedaghat and Narmada ghats during monsoon flows.'
      },
      sagar: {
        zoneHi: 'Bundelkhand Plateau Climate',
        summerHi: 'Apr–Jun: Warm and dry summer (~38–45°C).',
        monsoonHi: 'Jul–Sep: Monsoon showers (~900–1150 mm) activating Raneh & Pandav Falls.',
        winterHi: 'Nov–Feb: Crisp pleasant winters (~7–25°C); best months for Khajuraho & Orchha.',
        tipsHi: 'Verify Panna & Nauradehi safari core zone opening dates before booking.'
      },
      rewa: {
        zoneHi: 'Vindhya–Baghelkhand Plateau Climate',
        summerHi: 'Apr–Jun: Hot & dry summers (~39–45°C).',
        monsoonHi: 'Jul–Sep: Generous rain (~1000–1250 mm); Bahuti, Keoti & Chachai Falls come alive.',
        winterHi: 'Nov–Feb: Chilly nights and bright comfortable days (~7–25°C).',
        tipsHi: 'Maintain safe distance from cliff edges at Rewa–Satna waterfalls during monsoon.'
      },
      shahdol: {
        zoneHi: 'Eastern Maikal Hills & Forest Climate',
        summerHi: 'Apr–Jun: Plains grow warm while Amarkantak plateau remains cooler and shaded.',
        monsoonHi: 'Jul–Sep: High rainfall (~1200–1450 mm) across dense Maikal forests.',
        winterHi: 'Nov–Feb: Brisk winter chill (~5–23°C); peak season for Bandhavgarh & Amarkantak.',
        tipsHi: 'Pack heavy winter woolens when visiting Amarkantak or Bandhavgarh between November and February.'
      }
    };
    return map[divId] || map.bhopal;
  }

  function decodeWeatherCodeHi(code) {
    const c = Number(code);
    if (c === 0) return 'Clear Sky ☀️';
    if (c === 1 || c === 2) return 'Partly Cloudy ⛅';
    if (c === 3) return 'Overcast Clouds ☁️';
    if (c === 45 || c === 48) return 'Fog / Mist 🌫️';
    if (c >= 51 && c <= 57) return 'Light Drizzle 🌦️';
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return 'Rain / Showers 🌧️';
    if (c >= 71 && c <= 77) return 'Sleet / Snow 🌨️';
    if (c >= 95) return 'Thunderstorm ⛈️';
    return 'Local Weather Active 🌤️';
  }

  function classifyUsAqi(aqi) {
    if (typeof aqi !== 'number' || isNaN(aqi)) {
      return { labelHi: 'Unavailable', cls: 'aqi-moderate' };
    }
    if (aqi <= 50) return { labelHi: 'Good', cls: 'aqi-good' };
    if (aqi <= 100) return { labelHi: 'Moderate', cls: 'aqi-moderate' };
    if (aqi <= 150) return { labelHi: 'Unhealthy for Sensitive Groups', cls: 'aqi-sensitive' };
    if (aqi <= 200) return { labelHi: 'Unhealthy', cls: 'aqi-unhealthy' };
    if (aqi <= 300) return { labelHi: 'Very Unhealthy', cls: 'aqi-very-unhealthy' };
    return { labelHi: 'Hazardous', cls: 'aqi-very-unhealthy' };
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
          escapeHtml(d.en) +
          ' — ' +
          escapeHtml(d.divisionEn.replace(' Division', '')) +
          '</option>'
        );
      })
      .join('');

    return (
      '<div class="district-switcher-bar">' +
      '<div class="district-switcher-controls">' +
      '<label for="district-quick-switcher" style="font-weight:700;font-size:0.9rem;color:var(--indigo);white-space:nowrap;">📍 Switch District (55 Districts):</label>' +
      '<select id="district-quick-switcher" class="select-control" aria-label="Jump to any Madhya Pradesh district">' +
      optionsHtml +
      '</select>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      '<a href="#districts" class="btn btn-outline btn-sm">🗺️ All 55 Districts &amp; Map</a>' +
      '<a href="#road-report" class="btn btn-secondary btn-sm">🚧 Road Report</a>' +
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
    let updateBadge = '<span class="badge badge-verify-pending">⏳ Checking live updates...</span>';
    let lastUpdatedLabel = 'Checking live weather/AQI feed...';

    if (!cached || cached.status === 'loading') {
      metricsHtml =
        '<div class="notice-box notice-guide">' +
        '<span>🌤️</span>' +
        '<div><strong>Loading daily weather &amp; air quality (AQI)...</strong> Fetching live temperature, rainfall, and air quality data for ' +
        escapeHtml(dist ? (dist.en || dist.hi) : 'this district') +
        ' from Open-Meteo based on coordinates.</div>' +
        '</div>';
    } else if (cached.status === 'error' || (!cached.weather && !cached.aqi)) {
      updateBadge = '<span class="badge badge-verify-pending">⚠️ Live data unavailable</span>';
      lastUpdatedLabel = 'Unavailable right now (offline or network restricted)';
      metricsHtml =
        '<div class="notice-box notice-verify">' +
        '<span>⚠️</span>' +
        '<div><strong>Live daily weather / AQI data is currently unavailable:</strong> Offline or network limits prevented live retrieval — placeholder numbers are never invented. Please check official <strong>IMD Weather</strong> and <strong>CPCB AQI</strong> portals below or retry.</div>' +
        '</div>';
    } else {
      const w = cached.weather;
      const a = cached.aqi;
      const aqiInfo = a && typeof a.aqi === 'number' ? classifyUsAqi(a.aqi) : null;
      const hasBoth = Boolean(w && a);
      updateBadge = hasBoth
        ? '<span class="badge badge-verified">● Live Daily Update</span>'
        : '<span class="badge badge-verify-pending">Partial Live Data</span>';
      lastUpdatedLabel = cached.fetchedAtLabel || LAST_UPDATED_GLOBAL;

      metricsHtml =
        '<div class="env-metrics-grid">' +
        '<div class="env-metric-tile">' +
        '<span class="env-metric-label">🌡️ Temperature &amp; Weather</span>' +
        (w && typeof w.temp === 'number'
          ? '<span class="env-metric-value">' + w.temp.toFixed(1) + '°C</span>' +
            '<span class="env-metric-sub">' + escapeHtml(decodeWeatherCodeHi(w.weatherCode)) + '</span>' +
            '<span class="env-metric-sub text-muted">Feels like: ' +
            (typeof w.feelsLike === 'number' ? w.feelsLike.toFixed(1) + '°C' : 'Unavailable') +
            (typeof w.minTemp === 'number' && typeof w.maxTemp === 'number'
              ? ' • Today: ' + w.minTemp.toFixed(0) + '°–' + w.maxTemp.toFixed(0) + '°C'
              : '') +
            '</span>'
          : '<span class="env-metric-value" style="font-size:1rem;">Unavailable</span><span class="env-metric-sub text-muted">Check IMD portal</span>') +
        '</div>' +

        '<div class="env-metric-tile">' +
        '<span class="env-metric-label">🌧️ Rainfall, Humidity &amp; Wind</span>' +
        (w
          ? '<span class="env-metric-value">' +
            (typeof w.dailyRain === 'number' ? w.dailyRain.toFixed(1) + ' mm' : 'Unavailable') +
            '</span>' +
            '<span class="env-metric-sub">Daily total rainfall' +
            (typeof w.currentRain === 'number' ? ' (now: ' + w.currentRain.toFixed(1) + ' mm)' : '') +
            '</span>' +
            '<span class="env-metric-sub text-muted">Humidity: ' +
            (typeof w.humidity === 'number' ? w.humidity + '%' : 'N/A') +
            ' • Wind: ' +
            (typeof w.windSpeed === 'number' ? w.windSpeed.toFixed(0) + ' km/h' : 'N/A') +
            '</span>'
          : '<span class="env-metric-value" style="font-size:1rem;">Unavailable</span>') +
        '</div>' +

        '<div class="env-metric-tile">' +
        '<span class="env-metric-label">💨 Air Quality (US AQI)</span>' +
        (a && typeof a.aqi === 'number'
          ? '<span class="env-metric-value">' + Math.round(a.aqi) + ' AQI</span>' +
            '<span class="aqi-pill ' + escapeHtml(aqiInfo.cls) + '">' + escapeHtml(aqiInfo.labelHi) + '</span>' +
            '<span class="env-metric-sub text-muted">PM2.5: ' +
            (typeof a.pm25 === 'number' ? a.pm25.toFixed(1) : 'N/A') +
            ' • PM10: ' +
            (typeof a.pm10 === 'number' ? a.pm10.toFixed(1) : 'N/A') +
            ' µg/m³</span>'
          : '<span class="env-metric-value" style="font-size:1rem;">Unavailable</span><span class="env-metric-sub text-muted">Check CPCB portal</span>') +
        '</div>' +

        '<div class="env-metric-tile">' +
        '<span class="env-metric-label">🧪 Pollutants Detail</span>' +
        (a
          ? '<span class="env-metric-value" style="font-size:1.02rem;">NO₂ / O₃ Levels</span>' +
            '<span class="env-metric-sub">NO₂: ' +
            (typeof a.no2 === 'number' ? a.no2.toFixed(1) + ' µg/m³' : 'Unavailable') +
            '</span>' +
            '<span class="env-metric-sub">Ozone (O₃): ' +
            (typeof a.o3 === 'number' ? a.o3.toFixed(1) + ' µg/m³' : 'Unavailable') +
            '</span>'
          : '<span class="env-metric-value" style="font-size:1rem;">Unavailable</span><span class="env-metric-sub text-muted">Live station metrics unavailable</span>') +
        '</div>' +
        '</div>';
    }

    return (
      '<div class="district-env-head">' +
      '<div>' +
      '<h2>🌤️ Daily Weather, Rainfall, Air Quality (AQI) &amp; Local Climate</h2>' +
      '<p class="text-muted" style="margin:0;font-size:0.88rem;">' +
      escapeHtml(climate.zoneHi) +
      (dist && dist.mapCoords ? ' • Coordinates: ' + dist.mapCoords.lat.toFixed(2) + '°N, ' + dist.mapCoords.lng.toFixed(2) + '°E' : '') +
      '</p>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
      updateBadge +
      '<button type="button" id="env-refresh-btn" class="btn btn-outline btn-sm" data-env-slug="' +
      escapeHtml(slug) +
      '">🔄 Refresh</button>' +
      '</div>' +
      '</div>' +

      metricsHtml +

      '<div class="climate-strip">' +
      '<div><strong>☀️ Summer:</strong> ' + escapeHtml(climate.summerHi) + '</div>' +
      '<div><strong>🌧️ Monsoon &amp; Rain:</strong> ' + escapeHtml(climate.monsoonHi) + '</div>' +
      '<div><strong>❄️ Winter &amp; Guide:</strong> ' + escapeHtml(climate.winterHi) + '</div>' +
      '</div>' +

      '<div class="env-footer-bar">' +
      '<span>🕒 <strong>Last daily update:</strong> ' + escapeHtml(lastUpdatedLabel) + ' (Source: Open-Meteo live weather &amp; air model)</span>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      '<a href="https://mausam.imd.gov.in" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🌡️ IMD Weather Portal</a>' +
      '<a href="https://airquality.cpcb.gov.in" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">💨 CPCB AQI Portal</a>' +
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

      const nowLabel = new Date().toLocaleString('en-IN', {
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
    'indore-rajwada': { src: 'assets/photos/rajwada-indore.jpg', caption: 'Wikimedia: Rajwada Palace, Indore', isExact: true },
    'indore-lalbagh': { src: 'assets/photos/lalbagh-indore.jpg', caption: 'Wikimedia: Lal Bagh Palace, Indore', isExact: true },
    'place-gwalior-fort': { src: 'assets/photos/gwalior-fort.jpg', caption: 'Wikimedia: Gwalior Fort', isExact: true },
    'place-sanchi': { src: 'assets/photos/sanchi-stupa.jpg', caption: 'Wikimedia: Sanchi Stupa', isExact: true },
    'place-khajuraho': { src: 'assets/photos/khajuraho-temples.jpg', caption: 'Wikimedia: Khajuraho Temples', isExact: true },
    'place-mandu': { src: 'assets/photos/jahaz-mahal-mandu.jpg', caption: 'Wikimedia: Jahaz Mahal, Mandu', isExact: true },
    'place-orchha': { src: 'assets/photos/orchha-palace.jpg', caption: 'Wikimedia: Orchha Heritage Town', isExact: true },
    'place-mahakal': { src: 'assets/photos/mahakaleshwar-ujjain.jpg', caption: 'Wikimedia: Mahakaleshwar Temple, Ujjain', isExact: true },
    'place-omkareshwar': { src: 'assets/photos/temple-mp.jpg', caption: 'Wikimedia: Omkareshwar Temple, Khandwa', isExact: true },
    'place-chanderi': { src: 'assets/photos/chanderi-fort.jpg', caption: 'Wikimedia: Chanderi Fort', isExact: true },
    'place-bandhavgarh': { src: 'assets/photos/bandhavgarh-park.jpg', caption: 'Wikimedia: Bandhavgarh National Park', isExact: true },
    'place-kanha': { src: 'assets/photos/wildlife-mp.jpg', caption: 'Wikimedia: Kanha National Park', isExact: true },
    'place-dhuandhar': { src: 'assets/photos/nature-mp.jpg', caption: 'Wikimedia: Dhuandhar Falls, Bhedaghat', isExact: true },
    'place-mitawali-bateshwar': { src: 'assets/photos/hidden-gem-mp.jpg', caption: 'Wikimedia: Mitawali Chausath Yogini Temple', isExact: true },
    'place-pachmarhi': { src: 'assets/photos/hotel-resort-mp.jpg', caption: 'Wikimedia: Pachmarhi Satpura Valley', isExact: true },
    'place-bhojtal': { src: 'assets/photos/upper-lake-bhopal.jpg', caption: 'Wikimedia: Upper Lake (Bhojtal), Bhopal', isExact: true },
    'place-tribal-museum': { src: 'assets/photos/tribal-museum-bhopal.jpg', caption: 'Wikimedia: MP Tribal Museum, Bhopal', isExact: true },
    'indore-kanchmandir': { src: 'assets/photos/kanch-mandir-indore.jpg', caption: 'Wikimedia: Kanch Mandir, Indore', isExact: true },
    'indore-sarafa': { src: 'assets/photos/sarafa-indore.jpg', caption: 'Wikimedia: Sarafa Bazaar, Indore', isExact: true },
    'rest-sarafa-indore': { src: 'assets/photos/sarafa-indore.jpg', caption: 'Wikimedia: Sarafa Bazaar, Indore', isExact: true },
    'indore-chappan': { src: 'assets/photos/chappan-dukan-indore.jpg', caption: 'Wikimedia: Chappan Dukan, Indore', isExact: true },
    'rest-chappan-indore': { src: 'assets/photos/chappan-dukan-indore.jpg', caption: 'Wikimedia: Chappan Dukan, Indore', isExact: true },
    'dish-poha-jalebi': { src: 'assets/photos/food-street-mp.jpg', caption: 'Wikimedia: Indori Poha & Jalebi', isExact: true },
    'place-bhimbetka': { src: 'assets/photos/bhimbetka.jpg', caption: 'Wikimedia: Bhimbetka Rock Shelters', isExact: true },
    'place-maheshwar': { src: 'assets/photos/maheshwar.jpg', caption: 'Wikimedia: Maheshwar Fort & Narmada Ghats', isExact: true },
    'place-bhojpur': { src: 'assets/photos/bhojpur-temple.jpg', caption: 'Wikimedia: Bhojeshwar Temple, Bhojpur', isExact: true },
    'place-patalpani': { src: 'assets/photos/patalpani.jpg', caption: 'Wikimedia: Patalpani Waterfall, Indore', isExact: true },
    'place-patalkot': { src: 'assets/photos/patalkot.jpg', caption: 'Wikimedia: Patalkot Valley, Chhindwara', isExact: true },
    'place-kakanmath': { src: 'assets/photos/kakanmath.jpg', caption: 'Wikimedia: Kakanmath Temple, Morena', isExact: true },
    'place-pench': { src: 'assets/photos/pench.jpg', caption: 'Wikimedia: Pench National Park', isExact: true },
    'place-panna': { src: 'assets/photos/panna.jpg', caption: 'Wikimedia: Panna National Park & Ken Gorge', isExact: true },
    'place-kuno': { src: 'assets/photos/kuno.jpg', caption: 'Wikimedia: Kuno National Park', isExact: true },
    'place-chitrakoot': { src: 'assets/photos/chitrakoot.jpg', caption: 'Wikimedia: Chitrakoot Ramghat', isExact: true },
    'place-amarkantak': { src: 'assets/photos/amarkantak.jpg', caption: 'Wikimedia: Amarkantak Narmada Origin', isExact: true },
    'place-gujari-mahal': { src: 'assets/photos/gujari-mahal.jpg', caption: 'Wikimedia: Gujari Mahal Museum, Gwalior', isExact: true },
    'edu-iit-indore': { src: 'assets/photos/iit-indore.jpg', caption: 'Wikimedia: IIT Indore Campus', isExact: true },
    'edu-iim-indore': { src: 'assets/photos/iim-indore.jpg', caption: 'Wikimedia: IIM Indore Campus', isExact: true },
    'edu-daly-indore': { src: 'assets/photos/daly-college.jpg', caption: 'Wikimedia: The Daly College, Indore', isExact: true },
    'edu-manit-bhopal': { src: 'assets/photos/manit-bhopal.jpg', caption: 'Wikimedia: MANIT Bhopal Building', isExact: true },
    'edu-aiims-bhopal-edu': { src: 'assets/photos/aiims-bhopal.jpg', caption: 'Wikimedia: AIIMS Bhopal', isExact: true },
    'hosp-aiims-bhopal': { src: 'assets/photos/aiims-bhopal.jpg', caption: 'Wikimedia: AIIMS Bhopal', isExact: true },
    'edu-dhsgsu-sagar': { src: 'assets/photos/dhsgsu-sagar.jpg', caption: 'Wikimedia: Dr. Hari Singh Gour Univ, Sagar', isExact: true },
    'edu-iiitm-gwalior': { src: 'assets/photos/iiitm-gwalior.jpg', caption: 'Wikimedia: ABV-IIITM Gwalior', isExact: true },
    'edu-iiitdm-jabalpur': { src: 'assets/photos/iiitdm-jabalpur.jpg', caption: 'Wikimedia: PDPM IIITDM Jabalpur', isExact: true },
    'edu-mits-gwalior': { src: 'assets/photos/mits-gwalior.jpg', caption: 'Wikimedia: MITS Gwalior', isExact: true },
    'edu-rgpv-bhopal': { src: 'assets/photos/rgpv-bhopal.jpg', caption: 'Wikimedia: RGPV Bhopal', isExact: true },
    'edu-iiser-bhopal': { src: 'assets/photos/iiser-bhopal.jpg', caption: 'Wikimedia: IISER Bhopal Campus', isExact: true },
    'edu-jec-jabalpur': { src: 'assets/photos/jec-jabalpur.jpg', caption: 'Wikimedia: Jabalpur Engineering College (JEC)', isExact: true },
    'hotel-taj-usha-kiran-gwalior': { src: 'assets/photos/hotel-heritage-mp.jpg', caption: 'Wikimedia: Taj Usha Kiran Palace, Gwalior', isExact: true }
  };

  function getCachedGmapsPhoto(id) {
    // Google Places photo media URLs and content must be fetched fresh; only
    // Place IDs are exempt from Google's storage restrictions.
    return null;
  }

  function getPhotoForItem(kind, subCatOrKind, itemId) {
    if (itemId) {
      const gmUrl = getCachedGmapsPhoto(itemId);
      if (gmUrl) {
        return { src: gmUrl, caption: '📸 Google Maps Live Photo', isGoogleMaps: true };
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
        caption: 'View verified listing photos on Google Maps or add a Places API key'
      };
    }
    if (kind === 'restaurants') {
      return {
        isPlaceholder: true,
        icon: subCatOrKind === 'street_food' ? '🍢' : '🍽️',
        caption: 'View authentic food & storefront photos on Google Maps'
      };
    }
    if (kind === 'hotels') {
      return {
        isPlaceholder: true,
        icon: subCatOrKind === 'resort' ? '🏕️' : subCatOrKind === 'guesthouse' ? '🛏️' : '🏨',
        caption: 'View property & room photos on Google Maps'
      };
    }
    if (kind === 'education') {
      return { isPlaceholder: true, icon: '🎓', caption: 'View campus photos on Google Maps (or add API key)' };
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
        '<a href="' + escapeHtml(fallbackHref || item.mapUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="font-size:0.74rem;padding:4px 8px;">📸 View on Maps ↗</a>' +
        '</div>'
      );
    }
    return (
      '<div class="card-media-side">' +
      '<img data-gmaps-photo-id="' + escapeHtml(item.id) + '" src="' + escapeHtml(photoInfo.src) + '" alt="' + escapeHtml(item.nameEn || item.nameHi) + '" class="card-photo" loading="lazy" />' +
      '<span class="card-photo-caption" data-gmaps-cap-id="' + escapeHtml(item.id) + '">' + escapeHtml(photoInfo.caption) + '</span>' +
      '<span class="card-photo-attribution" data-gmaps-attr-id="' + escapeHtml(item.id) + '"></span>' +
      '</div>'
    );
  }

  function renderGmapsPhotoBarHtml() {
    const hasKey = Boolean(state.gmapsApiKey && state.gmapsApiKey.trim());
    return (
      '<div class="gmaps-photo-bar">' +
      '<div>' +
      (hasKey
        ? '<span>📸 <strong>Google Maps Places API Active:</strong> Live photos are being fetched for listed hotels, colleges, and attractions.</span>'
        : '<span>📸 <strong>Photo Verification Status:</strong> Live Google Maps photos require a Places API key; key landmarks show verified <strong>Wikimedia Commons</strong> photos with direct Google Maps links for all listings.</span>') +
      '</div>' +
      '<button type="button" id="toggle-gmaps-key-btn" class="btn btn-outline btn-sm">' +
      (hasKey ? '🔑 Update Places API Key' : '🗝️ Add Google Places API Key') +
      '</button>' +
      '</div>' +
      (state.gmapsKeyPanelOpen
        ? '<div class="gmaps-key-box" id="gmaps-key-panel">' +
          '<label for="gmaps-key-input" style="font-weight:700;font-size:0.86rem;color:var(--indigo);">Google Cloud Places API (New) Key (stored locally in your browser only):</label>' +
          '<div class="gmaps-key-row">' +
          '<input id="gmaps-key-input" type="password" class="input-control" placeholder="Enter AIza... Google Places API (New) Key" value="' + escapeHtml(state.gmapsApiKey) + '" autocomplete="off" />' +
          '<button type="button" id="gmaps-key-save-btn" class="btn btn-primary btn-sm">Save &amp; Load Photos</button>' +
          (hasKey ? '<button type="button" id="gmaps-key-clear-btn" class="btn btn-outline btn-sm">Remove</button>' : '') +
          '</div>' +
          '<small class="text-muted">Note: Enable “Places API (New)” in Google Cloud Console for automatic in-card photos.</small>' +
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
        !state.gmapsPhotoRequested[it.id]
      );
    }).slice(0, 12);

    candidates.forEach(function (it) {
      state.gmapsPhotoRequested[it.id] = true;
      const queryText = (it.nameEn || it.nameHi) + ', ' + (it.cityHi || it.area || 'Madhya Pradesh') + ', India';
      fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'places.id,places.displayName,places.rating,places.userRatingCount,places.googleMapsUri,places.photos,places.photos.authorAttributions,places.photos.googleMapsUri'
        },
        body: JSON.stringify({ textQuery: queryText, maxResultCount: 1 })
      })
        .then(function (resp) {
          if (!resp.ok) throw new Error('Places API ' + resp.status);
          return resp.json();
        })
        .then(function (data) {
          const place = data && data.places && data.places[0];
          const ratingEl = findByDataAttr(document, 'data-gmaps-rating-id', it.id);
          if (ratingEl) {
            if (place && typeof place.rating === 'number') {
              ratingEl.classList.remove('is-unrated');
              ratingEl.textContent = '⭐ ' + place.rating.toFixed(1) + ' / 5 on Google Maps' + (place.userRatingCount ? ' · ' + place.userRatingCount.toLocaleString() + ' reviews' : '') + ' · checked today';
            } else {
              ratingEl.textContent = 'No Google Maps rating returned';
            }
          }
          const photo = place && place.photos && place.photos[0];
          if (!photo || !photo.name) {
            state.gmapsPhotoRequested[it.id] = false;
            const placeholder = findByDataAttr(document, 'data-photo-placeholder', it.id);
            if (placeholder) placeholder.textContent = 'No Google Maps photo available';
            return;
          }
          const mediaUrl =
            'https://places.googleapis.com/v1/' +
            photo.name +
            '/media?maxWidthPx=700&key=' +
            encodeURIComponent(apiKey);
          const img = findByDataAttr(document, 'data-gmaps-photo-id', it.id);
          const cap = findByDataAttr(document, 'data-gmaps-cap-id', it.id);
          const attribution = findByDataAttr(document, 'data-gmaps-attr-id', it.id);
          if (img) img.src = mediaUrl;
          if (cap) cap.textContent = 'Google Maps photo';
          if (attribution) {
            attribution.textContent = '';
            const safeFallbackMapsUrl = safeExternalUrl(photo.googleMapsUri || place.googleMapsUri || it.mapUrl) || '#';
            (photo.authorAttributions || []).forEach(function (author, index) {
              if (index) attribution.appendChild(document.createTextNode(' · '));
              const link = document.createElement('a');
              link.href = safeExternalUrl(author && author.uri) || safeFallbackMapsUrl;
              link.target = '_blank';
              link.rel = 'noopener noreferrer';
              link.textContent = (author && author.displayName) || 'Photo contributor';
              attribution.appendChild(link);
            });
            const sourceLink = document.createElement('a');
            sourceLink.href = safeFallbackMapsUrl;
            sourceLink.target = '_blank';
            sourceLink.rel = 'noopener noreferrer';
            sourceLink.textContent = attribution.childNodes.length ? ' · View photo on Google Maps' : 'View photo on Google Maps';
            attribution.appendChild(sourceLink);
          }
        })
        .catch(function () {
          state.gmapsPhotoRequested[it.id] = false;
          const placeholder = findByDataAttr(document, 'data-photo-placeholder', it.id);
          if (placeholder) placeholder.textContent = 'Google Maps lookup unavailable';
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
        escapeHtml(item.ratingSource || 'Crowd-sourced public guest review average') +
        '">⭐ ' +
        item.rating.toFixed(1) +
        ' / 5 Guest Score</span>'
      );
    }
    return '<span class="rating-pill is-unrated">⭐ Guest rating pending verification</span>';
  }

  function renderRatingMetaHtml(item) {
    if (!item) return '';
    const hasRating = typeof item.rating === 'number' && !isNaN(item.rating);
    const platformUrl = item.ratingUrl || item.mapUrl || '';
    const checkedDate = item.ratingCheckedDate || LAST_UPDATED_GLOBAL;
    const classBadge = item.officialClassification
      ? '<span class="class-badge">🏷️ ' + escapeHtml(item.officialClassification) + '</span>'
      : '';
    if (!hasRating && !classBadge) return '';
    return (
      '<div class="rating-meta-row">' +
      classBadge +
      (hasRating
        ? '<span>Platform: ' +
          (platformUrl
            ? '<a href="' + escapeHtml(platformUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(item.ratingSource || 'Public Review Platform ↗') + '</a>'
            : escapeHtml(item.ratingSource || 'Public Review Platform')) +
          ' • Checked: <strong>' + escapeHtml(checkedDate) + '</strong> (scores vary by platform &amp; date)</span>'
        : '') +
      '</div>'
    );
  }

  function sortItemsByRating(list, sortMode) {
    const mode = sortMode || 'rating_desc';
    const arr = (list || []).slice();
    arr.sort(function (a, b) {
      if (mode === 'name_asc') {
        return (a.nameEn || a.nameHi || '').localeCompare(b.nameEn || b.nameHi || '', 'en');
      }
      const ra = typeof a.rating === 'number' && !isNaN(a.rating) ? a.rating : null;
      const rb = typeof b.rating === 'number' && !isNaN(b.rating) ? b.rating : null;
      if (ra !== null && rb === null) return -1;
      if (ra === null && rb !== null) return 1;
      if (ra !== null && rb !== null && ra !== rb) {
        return mode === 'rating_asc' ? ra - rb : rb - ra;
      }
      return (a.nameEn || a.nameHi || '').localeCompare(b.nameEn || b.nameHi || '', 'en');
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
        kindLabel: '🏥 Hospital',
        subLabel: h.category,
        nameHi: h.nameEn || h.nameHi,
        nameEn: h.nameHi || h.nameEn,
        area: h.address,
        tags: h.specialties || [],
        extraInfo: h.phone ? '📞 ' + h.phone : '',
        rating: typeof h.rating === 'number' ? h.rating : null,
        ratingSource: h.ratingSource || '',
        ratingUrl: h.ratingUrl || h.mapUrl,
        ratingCheckedDate: h.ratingCheckedDate || LAST_UPDATED_GLOBAL,
        officialClassification: h.category,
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
        kindLabel: '🎓 College / School',
        subLabel: e.type,
        nameHi: e.nameEn || e.nameHi,
        nameEn: e.nameHi || e.nameEn,
        area: e.cityHi,
        openingHours: e.openingHours || 'Check admissions & office hours on official portal',
        priceRange: e.priceRange || 'Fee structure pending verification on official portal',
        contact: e.contact || 'See official website for direct contact',
        tags: e.streams || [],
        extraInfo: '',
        photoInfo: getPhotoForItem('education', e.category, e.id),
        rating: typeof e.rating === 'number' ? e.rating : null,
        ratingSource: e.ratingSource || '',
        ratingUrl: e.ratingUrl || e.mapUrl,
        ratingCheckedDate: e.ratingCheckedDate || LAST_UPDATED_GLOBAL,
        officialClassification: e.type,
        officialUrl: e.officialUrl,
        mapUrl: e.mapUrl,
        pendingNote: e.pendingNote,
        favType: 'education',
        routeBase: '#education'
      });
    });

    (DATA.hotels || []).forEach(function (h) {
      if (h.districtSlug !== districtSlug) return;
      const stLower = (h.subType || '').toLowerCase();
      const inferredStayKind =
        h.stayKind ||
        (stLower.includes('resort') || stLower.includes('lodge')
          ? 'resort'
          : stLower.includes('guesthouse')
            ? 'guesthouse'
            : 'hotel');
      const isMptUnit = (h.subType || '').includes('MPSTDC') || (h.nameEn || '').includes('MPT');
      items.push({
        id: h.id,
        kind: 'hotels',
        subKind: inferredStayKind,
        kindLabel: inferredStayKind === 'resort' ? '🏕️ Resort / Lodge' : inferredStayKind === 'guesthouse' ? '🛏️ Guesthouse' : '🏨 Hotel',
        subLabel: h.subType,
        nameHi: h.nameEn || h.nameHi,
        nameEn: h.nameHi || h.nameEn,
        area: h.area,
        openingHours: h.openingHours || '24-hour reception (verify check-in policy on portal)',
        priceRange: h.priceRange || (isMptUnit ? 'Moderate / Govt standard tariffs (check mpstdc.mponline.gov.in)' : 'Live room tariffs pending verification on website'),
        contact: h.contact || (isMptUnit ? 'MP Tourism Helpline: 1800-233-7777' : 'Direct phone unavailable (check website)'),
        tags: h.amenities || [],
        extraInfo: '',
        photoInfo: getPhotoForItem('hotels', inferredStayKind, h.id),
        rating: typeof h.rating === 'number' ? h.rating : null,
        ratingSource: h.ratingSource || '',
        ratingUrl: h.ratingUrl || h.mapUrl,
        ratingCheckedDate: h.ratingCheckedDate || LAST_UPDATED_GLOBAL,
        officialClassification: h.officialClassification || h.subType,
        officialUrl: h.officialUrl,
        mapUrl: h.mapUrl,
        pendingNote: h.pendingNote,
        favType: 'hotel',
        routeBase: cityId ? '#city/' + cityId : '#district/' + districtSlug
      });
    });

    (DATA.restaurants || []).forEach(function (r) {
      if (r.districtSlug !== districtSlug) return;
      const rtLower = (r.subType || '').toLowerCase();
      const inferredFoodKind =
        r.foodKind ||
        (rtLower.includes('street') || rtLower.includes('chaat')
          ? 'street_food'
          : 'restaurant');
      items.push({
        id: r.id,
        kind: 'restaurants',
        subKind: inferredFoodKind,
        kindLabel: inferredFoodKind === 'street_food' ? '🍢 Street Food' : '🍽️ Restaurant',
        subLabel: r.subType,
        nameHi: r.nameEn || r.nameHi,
        nameEn: r.nameHi || r.nameEn,
        area: r.area,
        openingHours: r.openingHours || 'Daily hours pending verification',
        priceRange: r.priceRange || 'Current menu prices pending verification',
        contact: r.contact || 'Direct phone unavailable (check Maps/website)',
        tags: r.specialties || [],
        extraInfo: r.cuisine ? 'Cuisine: ' + r.cuisine : '',
        photoInfo: getPhotoForItem('restaurants', inferredFoodKind, r.id),
        rating: typeof r.rating === 'number' ? r.rating : null,
        ratingSource: r.ratingSource || '',
        ratingUrl: r.ratingUrl || r.mapUrl,
        ratingCheckedDate: r.ratingCheckedDate || LAST_UPDATED_GLOBAL,
        officialClassification: r.officialClassification || r.subType,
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
        kindLabel: p.category === 'hidden_gems' ? '🗺️ Lesser-Known Gem' : '🏞️ Attraction',
        subLabel: p.bestTime || 'Sightseeing',
        nameHi: p.nameEn || p.nameHi,
        nameEn: p.nameHi || p.nameEn,
        area: p.locationHi,
        openingHours: p.openingHours || p.bestTime || 'Timings pending verification',
        priceRange: p.priceRange || 'Entry fees pending verification',
        contact: p.contact || 'MP Tourism Support: 1800-233-7777',
        tags: [p.category === 'heritage' ? 'Heritage' : p.category === 'temples' ? 'Temple' : p.category === 'national_parks' ? 'National Park' : p.category === 'hidden_gems' ? 'Lesser-Known' : 'Tourism'],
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
          kindLabel: '🏞️ Attraction',
          subLabel: pp.type,
          nameHi: pp.nameEn || pp.nameHi,
          nameEn: pp.nameHi || pp.nameEn,
          area: pp.location,
          openingHours: pp.timings || 'Timings pending verification',
          priceRange: pp.entryFee || 'Entry fee pending verification',
          contact: 'District Portal indore.nic.in / 1800-233-7777',
          tags: [pp.timings ? 'Hours: ' + pp.timings.split('.')[0] : 'Indore Sightseeing'],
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
      { id: 'all', label: '✨ All (' + counts.all + ')' },
      { id: 'places', label: '🏞️ Attractions (' + counts.places + ')' },
      { id: 'restaurants', label: '🍽️ Food & Dining (' + counts.restaurants + ')' },
      { id: 'hotels', label: '🏨 Hotels & Stays (' + counts.hotels + ')' },
      { id: 'hospitals', label: '🏥 Hospitals (' + counts.hospitals + ')' },
      { id: 'education', label: '🎓 Colleges & Schools (' + counts.education + ')' }
    ];

    const subDefsMap = {
      places: [
        { id: 'all', label: 'All Attractions' },
        { id: 'heritage', label: '🏛️ Heritage & Culture' },
        { id: 'temples', label: '🛕 Temples & Sacred Sites' },
        { id: 'nature', label: '🌿 Nature, Parks & Falls' },
        { id: 'hidden_gems', label: '🗺️ Lesser-Known Gems' }
      ],
      restaurants: [
        { id: 'all', label: 'All Dining' },
        { id: 'restaurant', label: '🥘 Restaurants & Thalis' },
        { id: 'street_food', label: '🍢 Street Food & Specialties' }
      ],
      hotels: [
        { id: 'all', label: 'All Stays' },
        { id: 'hotel', label: '🏨 Hotels & Heritage Stays' },
        { id: 'resort', label: '🏕️ Resorts & Jungle Lodges' },
        { id: 'guesthouse', label: '🛏️ Guesthouses & Budget Stays' }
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
              renderRatingMetaHtml(item) +
              '</div>' +
              favButtonHtml(favObj) +
              '</div>' +
              '<div class="compact-info-grid">' +
              '<div class="compact-info-line"><span>📍</span><div><strong>Address:</strong> ' +
              escapeHtml(item.area) +
              '</div></div>' +
              (item.openingHours || item.priceRange
                ? '<div class="compact-info-line"><span>🕒</span><div>' +
                  (item.openingHours ? '<strong>Hours:</strong> ' + escapeHtml(item.openingHours) : '') +
                  (item.openingHours && item.priceRange ? ' • ' : '') +
                  (item.priceRange ? '<strong>Fee / Tariff:</strong> ' + escapeHtml(item.priceRange) : '') +
                  '</div></div>'
                : '') +
              (item.contact
                ? '<div class="compact-info-line"><span>📞</span><div><strong>Contact:</strong> ' +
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
                ? '<div style="font-size:0.78rem;color:var(--warn-text);"><span class="badge badge-verify-pending">⚠️ Pending verification</span></div>'
                : '') +
              (item.extraInfo || item.tags.length > 3 || item.pendingNote
                ? '<details class="more-details-toggle">' +
                  '<summary>📋 More Details (Facilities, Notes &amp; Description)</summary>' +
                  '<div class="more-details-body">' +
                  (item.extraInfo
                    ? '<div><strong>Description:</strong> ' + escapeHtml(item.extraInfo) + '</div>'
                    : '') +
                  (item.tags.length > 3
                    ? '<div><strong>Facilities / Highlights:</strong> ' + escapeHtml(item.tags.join(' • ')) + '</div>'
                    : '') +
                  (item.pendingNote
                    ? '<div class="text-muted"><strong>Note:</strong> ' + escapeHtml(item.pendingNote) + '</div>'
                    : '') +
                  '</div>' +
                  '</details>'
                : '') +
              '<div class="card-actions">' +
              '<a href="' +
              escapeHtml(item.mapUrl) +
              '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">📸 Google Maps Photos &amp; Map</a>' +
              (item.officialUrl
                ? '<a href="' +
                  escapeHtml(item.officialUrl) +
                  '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🌐 Website</a>'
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
          ? 'No local listings match this search or category'
          : 'No verified individual listings added yet for ' + escapeHtml(distEn || distHi) + ' — no invented entries are shown') +
        '</h3>' +
        '<p class="text-muted">Try adjusting your filters above or use the official Google Maps and government portal links below to explore hospitals, colleges, hotels, guesthouses, and restaurants in this district.</p>' +
        (q || state.districtPlaceFinder.category !== 'all' || state.districtPlaceFinder.subFilter !== 'all'
          ? '<button type="button" id="dist-finder-reset" class="btn btn-secondary btn-sm mt-1">Reset Filters</button>'
          : '') +
        '</div>';

    const gmapsBase = 'https://www.google.com/maps/search/?api=1&query=';
    const distQueryLoc = encodeURIComponent(distEn + ', Madhya Pradesh');

    return (
      '<section class="district-finder-card" id="district-place-finder">' +
      '<div class="district-finder-head">' +
      '<div>' +
      '<h2>🔍 What are you looking for in ' +
      escapeHtml(distEn || distHi) +
      '?</h2>' +
      '<p class="text-muted" style="margin:0;font-size:0.9rem;">Search attractions, lesser-known gems, food/restaurants, hotels &amp; guesthouses, hospitals, and colleges inside ' +
      escapeHtml(distEn || distHi) +
      ' — sorted Highest Rated first when verified ratings are available.</p>' +
      '</div>' +
      '<span class="badge badge-verified">⭐ ' +
      sorted.length +
      ' curated results</span>' +
      '</div>' +

      '<div class="district-finder-controls">' +
      '<div class="finder-input-wrap">' +
      '<label for="dist-finder-search" class="skip-link">What are you looking for in ' +
      escapeHtml(distEn || distHi) +
      '?</label>' +
      '<input id="dist-finder-search" type="search" class="input-control" placeholder="What are you looking for in ' +
      escapeHtml(distEn || distHi) +
      '? (attractions, food, hotels, hospitals, colleges...)" value="' +
      escapeHtml(state.districtPlaceFinder.query) +
      '" />' +
      (state.districtPlaceFinder.query
        ? '<button type="button" id="dist-finder-clear" class="finder-clear-btn" aria-label="Clear search">✕</button>'
        : '') +
      '</div>' +
      '<select id="dist-finder-sort" class="select-control" aria-label="Sort results by">' +
      '<option value="rating_desc" ' +
      (state.districtPlaceFinder.sort === 'rating_desc' ? 'selected' : '') +
      '>⭐ Highest Rated First</option>' +
      '<option value="rating_asc" ' +
      (state.districtPlaceFinder.sort === 'rating_asc' ? 'selected' : '') +
      '>⭐ Lowest Rated First</option>' +
      '<option value="name_asc" ' +
      (state.districtPlaceFinder.sort === 'name_asc' ? 'selected' : '') +
      '>🔤 Name (A–Z)</option>' +
      '</select>' +
      '</div>' +

      '<div class="filter-pills">' +
      pillsHtml +
      '</div>' +
      subPillsHtml +
      '<p class="text-muted mt-1" style="font-size:0.8rem;margin-bottom:4px;">ℹ️ <strong>Rating Note:</strong> Guest review scores reflect crowd averages on the linked platform as checked on <strong>' + escapeHtml(LAST_UPDATED_GLOBAL) + '</strong> and vary over time. Official classifications (such as star categories or accreditation) are shown separately.</p>' +
      renderGmapsPhotoBarHtml() +

      cardsHtml +

      '<div class="quick-maps-bar">' +
      '<span class="quick-maps-bar-label">🗺️ Live ' +
      escapeHtml(distEn || distHi) +
      ' directories on Google Maps &amp; official portals:</span>' +
      '<a href="' +
      gmapsBase +
      'Hospitals+in+' +
      distQueryLoc +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🏥 Hospitals</a>' +
      '<a href="' +
      gmapsBase +
      'Colleges+and+Universities+in+' +
      distQueryLoc +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🎓 Colleges</a>' +
      '<a href="' +
      gmapsBase +
      'Best+Hotels+in+' +
      distQueryLoc +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🏨 Top Hotels</a>' +
      '<a href="' +
      gmapsBase +
      'Best+Restaurants+in+' +
      distQueryLoc +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🍽️ Restaurants</a>' +
      '<a href="https://kys.udiseplus.gov.in" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🏫 UDISE+ Schools</a>' +
      '<a href="https://aishe.gov.in" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🎓 AISHE Colleges</a>' +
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
          escapeHtml(d.en) +
          '</option>'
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
      { label: 'All Madhya Pradesh', q: 'Madhya Pradesh, India' },
      { label: 'Indore', q: 'Indore, Madhya Pradesh' },
      { label: 'Bhopal', q: 'Bhopal, Madhya Pradesh' },
      { label: 'Gwalior', q: 'Gwalior, Madhya Pradesh' },
      { label: 'Jabalpur', q: 'Jabalpur, Madhya Pradesh' },
      { label: 'Ujjain', q: 'Ujjain, Madhya Pradesh' },
      { label: 'Sagar', q: 'Sagar, Madhya Pradesh' },
      { label: 'Rewa', q: 'Rewa, Madhya Pradesh' }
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
          escapeHtml((div.nameEn || div.nameHi).replace(' Division', '')) +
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
      '<h3 class="card-title" style="margin:0;">🗺️ Madhya Pradesh Divisions &amp; Districts Map (10 Divisions &amp; 55 Districts)</h3>' +
      '<p class="text-muted" style="margin:2px 0 0;font-size:0.88rem;">Color-coded map of all 10 divisions and 55 districts. Select any district below to inspect details.</p>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
      '<select id="map-district-select" class="select-control" style="min-width:210px;padding:7px 10px;font-size:0.86rem;" aria-label="Select district or city">' +
      sortedMapOpts +
      '</select>' +
      '<button type="button" id="zoom-map-photo-btn" class="btn btn-primary btn-sm">🔍 Zoom Map</button>' +
      '<a href="assets/mp-55-districts-map.svg" download="mp-55-districts-map.svg" class="btn btn-outline btn-sm">⬇️ Save Map</a>' +
      '</div>' +
      '</div>' +
      '<div class="mp-map-photo-frame">' +
      '<img src="assets/mp-55-districts-map.svg" alt="Madhya Pradesh 10 Divisions & 55 Districts Map" class="mp-map-photo-img" id="mp-map-photo-img" />' +
      '</div>' +
      '<div class="division-legend-strip" aria-label="10 Divisions Color Legend">' +
      divLegendHtml +
      '</div>' +
      '</div>' +

      '<!-- Selected District / City Info Card -->' +
      '<div class="map-info-panel" id="map-info-panel">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">' +
      '<div>' +
      '<span class="badge badge-primary">' +
      escapeHtml(activeDist.divisionEn || activeDist.divisionHi) +
      ' • ' +
      escapeHtml(activeDist.regionHi) +
      '</span>' +
      '<h3 class="card-title mt-1" style="font-size:1.45rem;">📍 ' +
      escapeHtml(activeDist.en) +
      ' District</h3>' +
      '<p class="mt-1" style="margin-bottom:0;">' +
      escapeHtml(activeDist.highlights) +
      '</p>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
      favButtonHtml({
        id: 'dist-' + activeDist.slug,
        type: 'city',
        title: activeDist.en + ' District',
        subtitle: activeDist.divisionEn || activeDist.divisionHi,
        route: targetPage
      }) +
      '<a href="#district/' +
      escapeHtml(activeDist.slug) +
      '" class="btn btn-primary btn-sm">View Full District Guide →</a>' +
      (activeDist.cityId
        ? '<a href="#city/' +
          escapeHtml(activeDist.cityId) +
          '" class="btn btn-secondary btn-sm">Major City Guide</a>'
        : '') +
      '<a href="' +
      escapeHtml(distMapUrl) +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">📍 Google Map</a>' +
      '</div>' +
      '</div>' +
      '<div class="map-info-grid-inner">' +
      '<div class="info-row"><span class="info-row-icon">🏛️</span><div><strong>Famous Places:</strong> ' +
      escapeHtml((activeDist.famousPlaces || []).slice(0, 3).join(', ')) +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🚆</span><div><strong>Rail:</strong> ' +
      escapeHtml(activeDist.train) +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🛣️</span><div><strong>Road / Bus:</strong> ' +
      escapeHtml(activeDist.road) +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">✈️</span><div><strong>Airport &amp; Best Time:</strong> ' +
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
      '<h3 class="card-title" style="margin:0;">🌐 Google Map — Madhya Pradesh (Live Interactive Map)</h3>' +
      '<p class="text-muted" style="margin:2px 0 0;font-size:0.88rem;">Select any major city below or zoom to explore roads, routes, and landmarks.</p>' +
      '</div>' +
      '<a href="' +
      escapeHtml(gmapExternalUrl) +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Open in Google Maps ↗</a>' +
      '</div>' +
      '<div class="filter-pills mb-2">' +
      gmapFocusButtons +
      '</div>' +
      '<div class="gmap-frame-wrap">' +
      '<iframe class="gmap-iframe" title="Madhya Pradesh Google Map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="' +
      escapeHtml(gmapEmbedUrl) +
      '"></iframe>' +
      '</div>' +
      '<p class="text-muted mt-1" style="font-size:0.8rem;margin-bottom:0;">Note: Live Google Maps embeds require internet access; the 10-division SVG map above also works offline.</p>' +
      '</div>' +
      '</div>'
    );
  }

  function getDistrictHeadquarters(dist) {
    if (!dist) return '';
    const guide = DATA.stateGuide || {};
    const specials = guide.specialHqBySlug || {};
    return specials[dist.slug] || dist.hq || dist.en;
  }

  function getDistrictRegionalLanguages(dist, div) {
    const labels = ['Hindi (Official)'];
    const addUnique = function (name) {
      if (name && labels.indexOf(name) === -1) labels.push(name);
    };
    const distNameLower = ((dist && dist.en) || '').toLowerCase();
    const divId = div && div.id ? div.id : '';
    const regRaw = ((div && div.regionHi) || '').toLowerCase();

    (DATA.mpRegionalLanguages || []).forEach(function (lang) {
      const listText = (lang.districts || '').toLowerCase();
      if (distNameLower && listText.includes(distNameLower)) {
        addUnique(lang.nameEn);
      }
    });

    if (divId === 'indore' || divId === 'ujjain' || regRaw.includes('malwa')) {
      addUnique('Malvi');
    }
    if (distNameLower.includes('nimar') || ['khargone', 'khandwa', 'barwani', 'burhanpur', 'harda'].indexOf(dist && dist.slug) !== -1) {
      addUnique('Nimadi');
    }
    if (divId === 'sagar' || divId === 'gwalior' || ['bhopal', 'raisen', 'vidisha', 'sehore', 'ashoknagar', 'guna', 'shivpuri', 'narsinghpur', 'jabalpur', 'katni', 'seoni'].indexOf(dist && dist.slug) !== -1) {
      addUnique('Bundeli');
    }
    if (divId === 'rewa' || divId === 'shahdol' || ['katni', 'mandla', 'dindori'].indexOf(dist && dist.slug) !== -1) {
      addUnique('Bagheli');
    }
    if (divId === 'chambal' || distNameLower === 'gwalior') {
      addUnique('Braj Bhasha');
    }
    if (['bhopal', 'burhanpur'].indexOf(dist && dist.slug) !== -1) {
      addUnique('Urdu');
    }
    return labels;
  }

  function renderDistrictLanguagesHtml(dist, div) {
    if (!dist) return '';
    const distName = dist.en || dist.hi || 'this district';
    const langs = getDistrictRegionalLanguages(dist, div);
    return (
      '<div class="info-row" id="district-languages-info">' +
      '<span class="info-row-icon">🗣️</span>' +
      '<div>' +
      '<strong>Commonly spoken languages in ' + escapeHtml(distName) + ':</strong> ' +
      '<span class="tag-row mt-1" style="margin-top:4px;margin-bottom:4px;">' +
      langs.map(function (l) { return '<span class="tag">' + escapeHtml(l) + '</span>'; }).join('') +
      '</span>' +
      '<div class="text-muted" style="font-size:0.8rem;line-height:1.45;">' +
      'Regional language identification only — this is <strong>not a current district census ranking</strong>. ' +
      'District mother-tongue figures are published by the ' +
      '<a href="https://censusindia.mha.gov.in/nada/index.php/catalog/10211" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">Census of India (2011) ↗</a> ' +
      'and regional varieties such as Malvi, Nimadi, Bundeli, and Bagheli are described by ' +
      '<a href="https://www.ncert.nic.in/pdf/publication/otherpublications/Unity_cultural.pdf" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">NCERT ↗</a>.' +
      '</div>' +
      '</div>' +
      '</div>'
    );
  }

  function getDistrictInstitutionalRecords() {
    const guide = DATA.stateGuide || {};
    const medDir = (guide.districtMedicalDirectory && guide.districtMedicalDirectory.byDistrict) || {};
    const eduList = DATA.educationInstitutions || [];
    const hospList = DATA.hospitals || [];
    const rows = [];

    (DATA.divisions || []).forEach(function (div) {
      (div.districts || []).forEach(function (dist) {
        const medEntry = medDir[dist.slug] || null;
        const listedUnis = eduList.filter(function (e) {
          return e.districtSlug === dist.slug && (e.category === 'universities' || e.category === 'national');
        });
        const listedEng = eduList.filter(function (e) {
          return e.districtSlug === dist.slug && e.streams && e.streams.some(function (s) {
            return /engineering|b\.tech|technology/i.test(s);
          });
        });
        const listedHosp = hospList.filter(function (h) {
          return h.districtSlug === dist.slug || (!h.districtSlug && dist.cityId && h.cityId === dist.cityId);
        });

        const medGovtVal = medEntry && typeof medEntry.govt === 'number'
          ? String(medEntry.govt) + (medEntry.govtNames && medEntry.govtNames.length ? ' (' + medEntry.govtNames.join('; ') + ')' : '')
          : '0 colleges in NMC AY 2026–27 list (INIs excluded)';
        const medPrivVal = medEntry && typeof medEntry.private === 'number'
          ? String(medEntry.private) + (medEntry.privateNames && medEntry.privateNames.length ? ' (' + medEntry.privateNames.join('; ') + ')' : '')
          : '0 colleges in NMC AY 2026–27 list (INIs excluded)';

        const briefHighlights = guide.districtBriefHighlights || {};
        rows.push({
          slug: dist.slug,
          district: dist.en,
          headquarters: getDistrictHeadquarters(dist),
          division: div.nameEn || div.nameHi,
          region: div.regionHi,
          description: (briefHighlights[dist.slug] ? briefHighlights[dist.slug] + ' — ' : '') + dist.highlights,
          localFoods: dist.foodAndCulture,
          attractions: (dist.famousPlaces || []).join('; '),
          transport: [dist.train, dist.road, dist.airport].filter(Boolean).join(' '),
          schoolsGovt: 'Not published cleanly by district (State Govt-managed total: 92,250 in 2024-25; All-MP UDISE+ 2025-26 total: 119,694)',
          schoolsPrivate: 'Not available at district level (Do not subtract across mismatched 2025-26 vs 2024-25 series; check live UDISE+)',
          collegesGovt: 'Not available at district level (AISHE 2021-22 registered 3,220 total HEIs statewide; check live AISHE portal)',
          collegesPrivate: 'Not available at district level (Parliamentary AISHE series lists 2,260 registered colleges; check live AISHE portal)',
          universitiesGovt: listedUnis.length
            ? listedUnis.length + ' listed major campus(es): ' + listedUnis.map(function (u) { return u.nameEn || u.nameHi; }).join('; ')
            : 'District total not available (AISHE 2021-22 total: 3,220 HEIs; check live AISHE / UGC registers)',
          universitiesPrivate: 'District private-university total not separately available here (Verify MPPURC / live AISHE register)',
          engineeringGovt: listedEng.length
            ? listedEng.length + ' listed campus(es): ' + listedEng.map(function (u) { return u.nameEn || u.nameHi; }).join('; ')
            : 'Not available (No complete current district/state engineering total established here — check live AICTE portal)',
          engineeringPrivate: 'Not available at district level (Check live AICTE / DTE MP registers)',
          medicalGovt: medGovtVal,
          medicalPrivate: medPrivVal,
          hospitalsGovt: (listedHosp.length ? 'Curated listed: ' + listedHosp.map(function (h) { return h.nameEn || h.nameHi; }).join('; ') + ' • ' : '') +
            'District total not available (2024-25 MP Economic Survey state public total: 12,259 = 52 DH, 161 Civil Hospitals, 348 CHC, 1,442 PHC, 10,256 Sub-Health Centres)',
          hospitalsPrivate: 'Not available (public survey excludes private hospitals & clinics; register definitions vary)',
          sourcesAndDefinition: 'Checked 10 December 2026. Primary sources: mpdistricts.nic.in, CAG 2024-25 Audit Report, UDISE+ (2025-26 / 2024-25 series), AISHE (2021-22), Lok Sabha MBBS Table (2024-25: 31 total = 18 Govt, 13 Private) & NMC, MP Economic Survey (2024-25). Live district totals require checking official statutory registers.'
        });
      });
    });

    return rows;
  }

  function renderSingleDistrictInstitutionalCard(districtSlug) {
    const rec = getDistrictInstitutionalRecords().find(function (item) {
      return item.slug === districtSlug;
    });
    if (!rec) return '';
    return (
      '<div class="card mt-3" id="district-inst-summary">' +
      '<div class="card-header">' +
      '<div>' +
      '<span class="badge badge-indigo">District Directory Profile • Updated ' + escapeHtml(LAST_UPDATED_GLOBAL) + '</span>' +
      '<h2 class="card-title mt-1">📊 Education &amp; Healthcare Counts — ' + escapeHtml(rec.district) + ' District (HQ: ' + escapeHtml(rec.headquarters) + ')</h2>' +
      '</div>' +
      '<a href="#districts" class="btn btn-outline btn-sm">Open Full 55-District Table &amp; CSV ↗</a>' +
      '</div>' +
      '<div class="guide-table-wrap mt-2">' +
      '<table class="guide-table">' +
      '<thead><tr><th>Category</th><th>Government</th><th>Private / Non-Govt</th><th>Reporting Source, Year &amp; Definition</th></tr></thead>' +
      '<tbody>' +
      '<tr><td><strong>Schools (All Management)</strong></td><td>' + escapeHtml(rec.schoolsGovt) + '</td><td>' + escapeHtml(rec.schoolsPrivate) + '</td><td>UDISE+ 2025–26 (119,694) &amp; 2024–25 Govt series (92,250)</td></tr>' +
      '<tr><td><strong>Colleges</strong></td><td>' + escapeHtml(rec.collegesGovt) + '</td><td>' + escapeHtml(rec.collegesPrivate) + '</td><td>AISHE (2021–22 HEI register &amp; parliamentary tables)</td></tr>' +
      '<tr><td><strong>Universities</strong></td><td>' + escapeHtml(rec.universitiesGovt) + '</td><td>' + escapeHtml(rec.universitiesPrivate) + '</td><td>AISHE / UGC / MPPURC</td></tr>' +
      '<tr><td><strong>Engineering</strong></td><td>' + escapeHtml(rec.engineeringGovt) + '</td><td>' + escapeHtml(rec.engineeringPrivate) + '</td><td>AICTE Live Portal (aicte-india.org)</td></tr>' +
      '<tr><td><strong>Medical (MBBS)</strong></td><td>' + escapeHtml(rec.medicalGovt) + '</td><td>' + escapeHtml(rec.medicalPrivate) + '</td><td>NMC AY 2026–27 seat matrix (34: 20 Govt, 14 Private; INIs excluded)</td></tr>' +
      '<tr><td><strong>Hospitals / Public Health</strong></td><td>' + escapeHtml(rec.hospitalsGovt) + '</td><td>' + escapeHtml(rec.hospitalsPrivate) + '</td><td>MP Economic Survey 2024–25 (12,259 public facilities)</td></tr>' +
      '</tbody></table></div></div>'
    );
  }

  function renderDistrictFolderDirectorySection(slug) {
    const categories = [
      ['schools', 'Schools (UDISE+ snapshot)'], ['colleges', 'Colleges & universities'], ['medicalColleges', 'MBBS medical colleges'],
      ['hospitals', 'Hospitals'], ['hotels', 'Hotels & stays'],
      ['restaurants', 'Restaurants'], ['attractions', 'Food & attractions']
    ];
    return (
      '<section class="card mt-3 district-folder-directory" id="district-folder-directory" data-district-slug="' + escapeHtml(slug) + '">' +
      '<div class="card-header"><div><span class="badge badge-indigo">District data folder</span><h2 class="card-title mt-1">Schools, Colleges, Hospitals, Hotels &amp; Restaurants</h2><p class="text-muted">Search named records by category. Counts below mean records indexed in this directory, not the total number of businesses or institutions in the district.</p></div></div>' +
      renderGmapsPhotoBarHtml() +
      '<div class="directory-controls mt-2"><label for="district-folder-category"><strong>Category</strong></label><select id="district-folder-category" class="select-control">' +
      categories.map(function (item) { return '<option value="' + item[0] + '">' + item[1] + '</option>'; }).join('') +
      '</select><input id="district-folder-search" class="input-control" type="search" placeholder="Search names, address, UDISE code…" aria-label="Search this district directory"><select id="district-folder-ownership" class="select-control" aria-label="Filter by ownership"><option value="all">All ownership</option><option value="Government">Government</option><option value="Private / Non-government">Private / Non-government</option><option value="Not stated in source">Not stated in source</option></select><button type="button" id="district-folder-download" class="btn btn-outline">Download CSV</button></div>' +
      '<p id="district-folder-status" class="text-muted mt-2" role="status">Loading district directory…</p>' +
      '<div id="district-folder-results" class="district-folder-results" aria-live="polite"></div>' +
      '<div class="card-actions"><a id="district-folder-more-maps" class="btn btn-outline btn-sm" target="_blank" rel="noopener noreferrer">Search this category on Google Maps ↗</a><a id="district-folder-data-link" class="btn btn-outline btn-sm" target="_blank" rel="noopener noreferrer">Open source data ↗</a></div>' +
      '</section>'
    );
  }

  function districtDirectoryCsv(records) {
    const columns = ['name', 'udiseCode', 'gradeFrom', 'gradeTo', 'ownership', 'address', 'pinCode', 'contact', 'officialUrl', 'mapUrl'];
    const quote = function (value) { return '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"'; };
    return [columns.join(','), ...records.map(function (record) { return columns.map(function (key) { return quote(record[key]); }).join(','); })].join('\r\n');
  }

  function loadDistrictFolderDirectory(slug) {
    const root = document.getElementById('district-folder-directory');
    if (!root || typeof fetch !== 'function') return;
    const select = document.getElementById('district-folder-category');
    const search = document.getElementById('district-folder-search');
    const ownership = document.getElementById('district-folder-ownership');
    const status = document.getElementById('district-folder-status');
    const results = document.getElementById('district-folder-results');
    const download = document.getElementById('district-folder-download');
    const mapsLink = document.getElementById('district-folder-more-maps');
    const sourceLink = document.getElementById('district-folder-data-link');
    if (!select || !search || !ownership || !status || !results || !download || !mapsLink || !sourceLink) return;
    let currentRecords = [];
    let currentMatched = [];
    let currentCategory = '';
    let displayed = 50;
    let loadToken = 0;
    const names = { schools: 'schools', colleges: 'colleges and universities', medicalColleges: 'MBBS medical colleges', hospitals: 'hospitals', hotels: 'hotels and stays', restaurants: 'restaurants', attractions: 'food and attractions' };
    const buildRecordCardHtml = function (record) {
      const mapUrl = safeExternalUrl(record.mapUrl) || ('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(record.name + ', ' + slug.replace(/-/g, ' ') + ', Madhya Pradesh'));
      const officialUrl = safeExternalUrl(record.officialUrl);
      const id = 'directory-' + String(record.id || record.udiseCode || record.name).replace(/[^a-zA-Z0-9_-]/g, '-');
      const details = [record.udiseCode ? 'UDISE: ' + record.udiseCode : '', record.gradeFrom ? 'Grades ' + record.gradeFrom + '–' + record.gradeTo : '', record.ownership || '', record.address || '', record.pinCode ? 'PIN ' + record.pinCode : '', record.contact || ''].filter(Boolean).join(' · ');
      const photo = '<div class="district-list-photo"><img data-gmaps-photo-id="' + escapeHtml(id) + '" alt="Photo of ' + escapeHtml(record.name) + '" loading="lazy" hidden><span data-photo-placeholder="' + escapeHtml(id) + '">📍</span><span class="card-photo-caption" data-gmaps-cap-id="' + escapeHtml(id) + '">Photo not loaded</span><span class="card-photo-attribution" data-gmaps-attr-id="' + escapeHtml(id) + '"></span></div>';
      return '<article class="district-directory-record" data-directory-record="' + escapeHtml(id) + '">' + photo + '<div class="district-directory-record-body"><h3>' + escapeHtml(record.name) + '</h3><span class="rating-pill is-unrated" data-gmaps-rating-id="' + escapeHtml(id) + '">Live Google Maps rating not loaded</span><p>' + escapeHtml(details || 'Details not included in source record.') + '</p>' +
        (record.sourceNote ? '<small class="text-muted">Source note: ' + escapeHtml(record.sourceNote) + '</small>' : '') +
        '<div class="card-actions"><a class="btn btn-outline btn-sm" href="' + escapeHtml(mapUrl) + '" target="_blank" rel="noopener noreferrer">Open on Google Maps ↗</a>' +
        (officialUrl ? '<a class="btn btn-outline btn-sm" href="' + escapeHtml(officialUrl) + '" target="_blank" rel="noopener noreferrer">Official website ↗</a>' : '') +
        (state.gmapsApiKey ? '<button type="button" class="btn btn-outline btn-sm" data-load-directory-photo="' + escapeHtml(id) + '">Load Google Maps photo</button>' : '') + '</div></div></article>';
    };
    const bindDirectoryPhotoButtons = function (scope) {
      scope.querySelectorAll('[data-load-directory-photo]').forEach(function (button) {
        if (button.dataset.bound === '1') return;
        button.dataset.bound = '1';
        button.addEventListener('click', function () {
          const targetId = button.getAttribute('data-load-directory-photo');
          const record = currentRecords.find(function (item) { return 'directory-' + String(item.id || item.udiseCode || item.name).replace(/[^a-zA-Z0-9_-]/g, '-') === targetId; });
          if (!record) return;
          const queryItem = Object.assign({}, record, { id: targetId, nameEn: record.name, cityHi: slug.replace(/-/g, ' '), category: currentCategory, kind: currentCategory === 'hotels' ? 'hotels' : currentCategory === 'restaurants' ? 'restaurants' : currentCategory === 'attractions' ? 'places' : 'education' });
          fetchGoogleMapsPhotosForItems([queryItem]);
          const placeholder = findByDataAttr(results, 'data-photo-placeholder', queryItem.id);
          if (placeholder) placeholder.textContent = 'Loading…';
          const image = findByDataAttr(results, 'data-gmaps-photo-id', queryItem.id);
          if (image) image.addEventListener('load', function () { image.hidden = false; if (placeholder) placeholder.hidden = true; }, { once: true });
        });
      });
    };
    const syncShowMoreButton = function () {
      const existing = document.getElementById('district-folder-show-more-wrap');
      if (existing) existing.remove();
      const renderedCount = results.querySelectorAll('article.district-directory-record').length;
      if (currentMatched.length > renderedCount) {
        results.insertAdjacentHTML('beforeend', '<div class="card-actions" id="district-folder-show-more-wrap"><button type="button" id="district-folder-show-more" class="btn btn-secondary">Show next 50</button></div>');
        const more = document.getElementById('district-folder-show-more');
        if (more) {
          more.addEventListener('click', function () {
            const startIdx = results.querySelectorAll('article.district-directory-record').length;
            displayed = startIdx + 50;
            const nextSlice = currentMatched.slice(startIdx, displayed);
            const wrap = document.getElementById('district-folder-show-more-wrap');
            if (wrap) wrap.remove();
            if (nextSlice.length) {
              results.insertAdjacentHTML('beforeend', nextSlice.map(buildRecordCardHtml).join(''));
              bindDirectoryPhotoButtons(results);
            }
            syncShowMoreButton();
          });
        }
      }
    };
    const showRecords = function () {
      const query = (search.value || '').trim().toLocaleLowerCase();
      currentMatched = currentRecords.filter(function (record) {
        const ownerMatch = ownership.value === 'all' || record.ownership === ownership.value;
        return ownerMatch && (!query || [record.name, record.localName, record.address, record.ownership, record.udiseCode, record.pinCode, record.contact].join(' ').toLocaleLowerCase().includes(query));
      });
      status.textContent = currentMatched.length + ' matching ' + names[currentCategory] + ' • ' + currentRecords.length + ' indexed in this district folder.';
      const slice = currentMatched.slice(0, displayed);
      results.innerHTML = slice.length ? slice.map(buildRecordCardHtml).join('') : '<div class="empty-state"><p>No matching records are indexed in this category yet. Use the Google Maps search or official register links to see current external listings.</p></div>';
      bindDirectoryPhotoButtons(results);
      syncShowMoreButton();
    };
    const loadCategory = function () {
      const token = ++loadToken;
      currentCategory = select.value || 'schools';
      displayed = 50;
      const base = 'data/districts/' + encodeURIComponent(slug) + '/' + encodeURIComponent(currentCategory) + '/index.json';
      status.textContent = 'Loading ' + names[currentCategory] + '…';
      results.innerHTML = '';
      sourceLink.href = currentCategory === 'schools' ? 'https://github.com/learnram/ads-schools-data/releases/tag/schools-v10' : currentCategory === 'colleges' ? 'https://aishe.gov.in/' : currentCategory === 'medicalColleges' ? 'https://nmc.org.in/whats-new/download/1870' : currentCategory === 'hospitals' ? 'https://ayushmanbharat.mp.gov.in/' : currentCategory === 'attractions' ? 'https://www.mptourism.com/' : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(names[currentCategory] + ' in ' + slug.replace(/-/g, ' ') + ', Madhya Pradesh');
      mapsLink.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(names[currentCategory] + ' in ' + slug.replace(/-/g, ' ') + ', Madhya Pradesh');
      fetch(base).then(function (response) { if (!response.ok) throw new Error('Directory file not found'); return response.json(); }).then(function (payload) {
        if (token !== loadToken) return;
        currentRecords = payload && Array.isArray(payload.records) ? payload.records : [];
        const totalCount = payload && typeof payload.recordCount === 'number' ? payload.recordCount : currentRecords.length;
        if (currentCategory === 'schools') status.textContent = totalCount.toLocaleString() + ' schools indexed in this UDISE+ snapshot. Ownership is not in the source extract; see source notes.';
        else if (currentCategory === 'medicalColleges') status.textContent = totalCount.toLocaleString() + ' MBBS colleges in the NMC AY 2026–27 seat matrix for this district.';
        else status.textContent = totalCount.toLocaleString() + ' ' + names[currentCategory] + ' indexed here. This curated list is not a district-wide total.';
        showRecords();
        if (state.gmapsApiKey) {
          const trigger = results.querySelector('[data-load-directory-photo]');
          if (trigger) trigger.title = 'Photos are requested from Google Places when you choose a listing.';
        }
      }).catch(function () {
        if (token !== loadToken) return;
        currentRecords = [];
        currentMatched = [];
        status.textContent = 'No indexed records are available for this category in this district. Use the source and Google Maps links to search current listings.';
        results.innerHTML = '';
      });
    };
    fetch('data/districts/' + encodeURIComponent(slug) + '/index.json')
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (summary) {
        if (summary && summary.district && summary.district.name) {
          root.setAttribute('aria-label', 'District data directory for ' + summary.district.name);
        }
        loadCategory();
      })
      .catch(function () { loadCategory(); });
    select.addEventListener('change', loadCategory);
    search.addEventListener('input', function () { displayed = 50; showRecords(); });
    ownership.addEventListener('change', function () { displayed = 50; showRecords(); });
    download.addEventListener('click', function () {
      const exportRows = currentMatched.length || (search.value || '').trim() || ownership.value !== 'all' ? currentMatched : currentRecords;
      triggerDataDownload(slug + '-' + currentCategory + '-directory.csv', districtDirectoryCsv(exportRows), 'text/csv;charset=utf-8;');
    });
  }

  function triggerDataDownload(filename, content, mimeType) {
    if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      showToast('Download is supported in desktop and mobile browsers');
      return;
    }
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast('Downloaded ' + filename);
  }

  function renderStateOverviewSection() {
    const guide = DATA.stateGuide;
    if (!guide || !guide.overview) return '';
    const ov = guide.overview;
    const allDistricts = getAllDistrictsFlat().slice().sort(function (a, b) {
      return a.en.localeCompare(b.en, 'en');
    });
    const listMatchesCount = allDistricts.length === ov.districtCount;

    const regionsHtml = (ov.majorRegions || [])
      .map(function (r) {
        return (
          '<div class="card" style="padding:14px;">' +
          '<h4 class="card-title" style="font-size:0.98rem;">' + escapeHtml(r.name) + '</h4>' +
          '<div class="text-muted" style="font-size:0.82rem;margin-bottom:4px;"><strong>Key Centres:</strong> ' + escapeHtml(r.hqCities) + '</div>' +
          '<p style="margin:0;font-size:0.86rem;">' + escapeHtml(r.notes) + '</p>' +
          '</div>'
        );
      })
      .join('');

    const historyHtml = (ov.history || [])
      .map(function (h) {
        return '<li><strong>' + escapeHtml(h.era) + ':</strong> ' + escapeHtml(h.detail) + '</li>';
      })
      .join('');

    const districtBadgesHtml = allDistricts
      .map(function (d, idx) {
        const target = d.cityId ? '#city/' + d.cityId : '#district/' + d.slug;
        return (
          '<a href="' + escapeHtml(target) + '" class="district-chip" title="Headquarters: ' + escapeHtml(getDistrictHeadquarters(d)) + '">' +
          '<span style="opacity:0.65;font-size:0.74rem;">' + (idx + 1) + '.</span> ' +
          escapeHtml(d.en) +
          '</a>'
        );
      })
      .join('');

    return (
      '<section class="section" id="state-overview">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<span class="badge badge-primary">Information checked: ' + escapeHtml(guide.lastUpdated) + '</span>' +
      '<h2 class="section-title mt-1">Madhya Pradesh: State and District Guide (' + allDistricts.length + ' Districts)</h2>' +
      '<p class="section-subtitle">' + escapeHtml(guide.transparencyDisclaimer || '') + '</p>' +
      '</div>' +
      '<span class="badge ' + (listMatchesCount ? 'badge-verified' : 'badge-verify-pending') + '">' +
      (listMatchesCount ? '✅ Count Verified: ' + ov.districtCount + ' Stated = ' + allDistricts.length + ' Listed Districts' : 'District count mismatch') +
      '</span>' +
      '</div>' +

      '<div class="grid-2">' +
      '<div class="card">' +
      '<h3 class="card-title">📌 Core State Facts</h3>' +
      '<div class="info-block-list">' +
      '<div class="info-row"><span class="info-row-icon">🏛️</span><div><strong>Capital:</strong> ' + escapeHtml(ov.capital) + '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🧭</span><div><strong>Location:</strong> ' + escapeHtml(ov.location) + '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">📐</span><div><strong>Area:</strong> ' + escapeHtml(ov.areaSqKm) + '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">👥</span><div><strong>Population (Estimate vs. Census):</strong> ' + escapeHtml(ov.population) + '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🗣️</span><div><strong>Languages:</strong> ' + escapeHtml(ov.languages) + '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🌤️</span><div><strong>Climate:</strong> ' + escapeHtml(ov.climate) + '</div></div>' +
      '</div>' +
      '</div>' +

      '<div class="card">' +
      '<h3 class="card-title">🚆 Statewide Transport &amp; Brief History</h3>' +
      '<div class="info-block-list">' +
      '<div class="info-row"><span class="info-row-icon">🚆</span><div><strong>Rail Network:</strong> ' + escapeHtml(ov.transport.rail) + '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">✈️</span><div><strong>Airports:</strong> ' + escapeHtml(ov.transport.air) + '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🛣️</span><div><strong>Highways &amp; Roadways:</strong> ' + escapeHtml(ov.transport.road) + '</div></div>' +
      '</div>' +
      '<h4 class="card-title mt-2" style="font-size:0.96rem;">📜 Historical Timeline</h4>' +
      '<ul class="sources-list" style="font-size:0.86rem;">' + historyHtml + '</ul>' +
      '</div>' +
      '</div>' +

      '<h3 class="card-title mt-3">🗺️ Major Cultural &amp; Geographic Regions of Madhya Pradesh</h3>' +
      '<div class="grid-cards mt-1">' + regionsHtml + '</div>' +

      '<div class="card mt-3">' +
      '<div class="card-header">' +
      '<div>' +
      '<h3 class="card-title">📋 Complete Alphabetical List of All ' + allDistricts.length + ' Districts</h3>' +
      '<p class="text-muted" style="margin:2px 0 0;font-size:0.86rem;">Stated district count: <strong>' + ov.districtCount + '</strong> • Listed below: <strong>' + allDistricts.length + '</strong> (click any district to open its dedicated guide).</p>' +
      '</div>' +
      '<a href="#districts" class="btn btn-primary btn-sm">Open Searchable Institutional Table &amp; CSV/JSON Download →</a>' +
      '</div>' +
      '<div class="tag-row mt-2">' + districtBadgesHtml + '</div>' +
      (ov.principalDestinationsNote ? '<div class="notice-box notice-guide mt-2"><span>🏞️</span><div><strong>Principal Tourism &amp; Wildlife Experiences:</strong> ' + escapeHtml(ov.principalDestinationsNote) + '</div></div>' : '') +
      '<div class="rating-meta-row mt-2">Primary sources: ' +
      (ov.sources || []).map(function (s) {
        return '<a href="' + escapeHtml(s.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(s.label) + '</a>';
      }).join(' • ') +
      '</div>' +
      '</div>' +
      '</div>' +
      '</section>'
    );
  }

  function renderEducationHealthcareSystemsSection() {
    const guide = DATA.stateGuide;
    if (!guide || !guide.systemsSummary) return '';
    const sys = guide.systemsSummary;

    const rowsHtml = (sys.rows || [])
      .map(function (row) {
        return (
          '<tr>' +
          '<td><strong>' + escapeHtml(row.category) + '</strong><br><span class="text-muted" style="font-size:0.78rem;">Year: ' + escapeHtml(row.reportingYear) + '</span></td>' +
          '<td><strong>' + escapeHtml(row.totalState) + '</strong></td>' +
          '<td>' + escapeHtml(row.government) + '</td>' +
          '<td>' + escapeHtml(row.private) + '</td>' +
          '<td>' + escapeHtml(row.definition) + '<div class="rating-meta-row"><a href="' + escapeHtml(row.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(row.sourceName) + ' ↗</a></div></td>' +
          '</tr>'
        );
      })
      .join('');

    const diffCardsHtml = (sys.whyCountsDiffer || [])
      .map(function (item) {
        return (
          '<div class="card" style="padding:14px;">' +
          '<h4 class="card-title" style="font-size:0.94rem;">' + escapeHtml(item.title) + '</h4>' +
          '<p style="margin:0;font-size:0.86rem;">' + escapeHtml(item.text) + '</p>' +
          '</div>'
        );
      })
      .join('');

    return (
      '<section class="section section-alt" id="education-health-systems">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<span class="badge badge-indigo">Official State Totals • Updated ' + escapeHtml(sys.lastUpdated) + '</span>' +
      '<h2 class="section-title mt-1">🎓🏥 Madhya Pradesh Education &amp; Healthcare Systems Summary</h2>' +
      '<p class="section-subtitle">' + escapeHtml(sys.intro) + '</p>' +
      '</div>' +
      '</div>' +

      '<div class="guide-table-wrap">' +
      '<table class="guide-table">' +
      '<thead><tr>' +
      '<th>Category &amp; Year</th>' +
      '<th>State Total</th>' +
      '<th>Government / Public</th>' +
      '<th>Private / Non-Govt</th>' +
      '<th>Definition, Exclusions &amp; Primary Source</th>' +
      '</tr></thead>' +
      '<tbody>' + rowsHtml + '</tbody>' +
      '</table>' +
      '</div>' +

      '<h3 class="card-title mt-3">Why Institutional Counts Differ Across Registries</h3>' +
      '<div class="grid-cards mt-1">' + diffCardsHtml + '</div>' +
      (sys.notAvailableNote
        ? '<div class="notice-box notice-warn mt-3"><span>⚠️</span><div><strong>What Is Not Reliably Available Here:</strong> ' + escapeHtml(sys.notAvailableNote) + '</div></div>'
        : '') +
      (sys.primaryRegisters && sys.primaryRegisters.length
        ? '<div class="card mt-3"><h3 class="card-title">🔗 Live Official Registers &amp; Statutory Tables</h3><div class="tag-row mt-1">' +
          sys.primaryRegisters.map(function (reg) {
            return '<a href="' + escapeHtml(reg.url) + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">' + escapeHtml(reg.label) + ' ↗</a>';
          }).join('') +
          '</div></div>'
        : '') +
      '</div>' +
      '</section>'
    );
  }

  function getFilteredDistrictTableRows() {
    const records = getDistrictInstitutionalRecords();
    const f = state.districtTableFilter;
    const q = (f.query || '').trim().toLowerCase();
    return records.filter(function (r) {
      if (f.district !== 'all' && r.slug !== f.district) return false;
      if (q) {
        const hay = (r.district + ' ' + r.headquarters + ' ' + r.division + ' ' + r.description + ' ' + r.localFoods + ' ' + r.attractions + ' ' + r.medicalGovt + ' ' + r.medicalPrivate).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderDistrictDirectoryTableSection() {
    const records = getDistrictInstitutionalRecords();
    const filtered = getFilteredDistrictTableRows();
    const f = state.districtTableFilter;
    const showGovt = f.ownership === 'all' || f.ownership === 'govt';
    const showPriv = f.ownership === 'all' || f.ownership === 'private';

    const distOptionsHtml =
      '<option value="all">All 55 Districts</option>' +
      records
        .slice()
        .sort(function (a, b) { return a.district.localeCompare(b.district, 'en'); })
        .map(function (r) {
          return '<option value="' + escapeHtml(r.slug) + '" ' + (f.district === r.slug ? 'selected' : '') + '>' + escapeHtml(r.district) + ' (HQ: ' + escapeHtml(r.headquarters) + ')</option>';
        })
        .join('');

    const showCol = function (kind) {
      return f.institutionType === 'all' || f.institutionType === kind;
    };

    const formatCell = function (govtVal, privVal) {
      const parts = [];
      if (showGovt) parts.push('<div><strong>Govt:</strong> ' + escapeHtml(govtVal) + '</div>');
      if (showPriv) parts.push('<div><strong>Private:</strong> ' + escapeHtml(privVal) + '</div>');
      return '<td>' + parts.join('<hr style="border:none;border-top:1px dashed var(--border);margin:5px 0;">') + '</td>';
    };

    const tableRowsHtml = filtered.length
      ? filtered
        .slice()
        .sort(function (a, b) { return a.district.localeCompare(b.district, 'en'); })
        .map(function (r, idx) {
          return (
            '<tr>' +
            '<td><span class="text-muted" style="font-size:0.78rem;">' + (idx + 1) + '.</span> <a href="#district/' + escapeHtml(r.slug) + '" style="font-weight:700;">' + escapeHtml(r.district) + '</a><br><span class="text-muted" style="font-size:0.78rem;">HQ: <strong>' + escapeHtml(r.headquarters) + '</strong><br>' + escapeHtml(r.division) + '</span></td>' +
            '<td style="min-width:220px;"><div>' + escapeHtml(r.description) + '</div><div class="text-muted mt-1" style="font-size:0.78rem;"><strong>Attractions:</strong> ' + escapeHtml(r.attractions) + '<br><strong>Food:</strong> ' + escapeHtml(r.localFoods) + '<br><strong>Transport:</strong> ' + escapeHtml(r.transport) + '</div></td>' +
            (showCol('schools') ? formatCell(r.schoolsGovt, r.schoolsPrivate) : '') +
            (showCol('colleges') ? formatCell(r.collegesGovt, r.collegesPrivate) : '') +
            (showCol('universities') ? formatCell(r.universitiesGovt, r.universitiesPrivate) : '') +
            (showCol('engineering') ? formatCell(r.engineeringGovt, r.engineeringPrivate) : '') +
            (showCol('medical') ? formatCell(r.medicalGovt, r.medicalPrivate) : '') +
            (showCol('hospitals') ? formatCell(r.hospitalsGovt, r.hospitalsPrivate) : '') +
            '</tr>'
          );
        })
        .join('')
      : '<tr><td colspan="8" style="text-align:center;padding:24px;">No districts match your current search/filter criteria.</td></tr>';

    return (
      '<section class="section" id="district-institutional-table">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<span class="badge badge-primary">Searchable 55-District Directory • Updated ' + escapeHtml(LAST_UPDATED_GLOBAL) + '</span>' +
      '<h2 class="section-title mt-1">📊 District-by-District Directory Table (Headquarters, Institutions &amp; Transparency)</h2>' +
      '<p class="section-subtitle">Filter all 55 districts by District, Government vs. Private ownership, and Institution Type. Where verified district-level counts are unavailable in primary publications, entries explicitly state <em>“Not available”</em> and show the nearest verified state total.</p>' +
      '</div>' +
      '</div>' +

      '<div class="download-bar">' +
      '<div style="font-size:0.86rem;"><strong>Showing ' + filtered.length + ' of ' + records.length + ' districts</strong> • Non-overlapping definitions &amp; citations included in exports</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button type="button" id="download-dir-csv" class="btn btn-primary btn-sm">⬇️ Download CSV Table</button>' +
      '<button type="button" id="download-dir-json" class="btn btn-outline btn-sm">⬇️ Download JSON Data</button>' +
      '</div>' +
      '</div>' +

      '<div class="filter-bar">' +
      '<select id="dir-table-dist" class="select-control" aria-label="Filter table by district">' + distOptionsHtml + '</select>' +
      '<select id="dir-table-own" class="select-control" aria-label="Filter by ownership">' +
      '<option value="all" ' + (f.ownership === 'all' ? 'selected' : '') + '>All Ownership (Govt &amp; Private)</option>' +
      '<option value="govt" ' + (f.ownership === 'govt' ? 'selected' : '') + '>Government Only</option>' +
      '<option value="private" ' + (f.ownership === 'private' ? 'selected' : '') + '>Private Only</option>' +
      '</select>' +
      '<select id="dir-table-type" class="select-control" aria-label="Filter by institution type">' +
      '<option value="all" ' + (f.institutionType === 'all' ? 'selected' : '') + '>All Institution Categories</option>' +
      '<option value="schools" ' + (f.institutionType === 'schools' ? 'selected' : '') + '>Schools (UDISE+)</option>' +
      '<option value="colleges" ' + (f.institutionType === 'colleges' ? 'selected' : '') + '>Colleges (AISHE)</option>' +
      '<option value="universities" ' + (f.institutionType === 'universities' ? 'selected' : '') + '>Universities (AISHE / UGC)</option>' +
      '<option value="engineering" ' + (f.institutionType === 'engineering' ? 'selected' : '') + '>Engineering (AICTE)</option>' +
      '<option value="medical" ' + (f.institutionType === 'medical' ? 'selected' : '') + '>Medical Colleges (NMC)</option>' +
      '<option value="hospitals" ' + (f.institutionType === 'hospitals' ? 'selected' : '') + '>Hospitals (MoHFW RHS)</option>' +
      '</select>' +
      '<input id="dir-table-search" type="search" class="input-control" style="flex:1;" placeholder="Search district, headquarters, hospital, college, food..." value="' + escapeHtml(f.query) + '" />' +
      (f.district !== 'all' || f.ownership !== 'all' || f.institutionType !== 'all' || f.query
        ? '<button type="button" id="dir-table-reset" class="btn btn-outline btn-sm">Reset</button>'
        : '') +
      '</div>' +

      '<div class="guide-table-wrap">' +
      '<table class="guide-table">' +
      '<thead><tr>' +
      '<th>District &amp; HQ</th>' +
      '<th>Summary, Food, Attractions &amp; Transport</th>' +
      (showCol('schools') ? '<th>Schools (UDISE+ 2025–26 / 24–25)</th>' : '') +
      (showCol('colleges') ? '<th>Colleges (AISHE 2021–22)</th>' : '') +
      (showCol('universities') ? '<th>Universities (AISHE / UGC)</th>' : '') +
      (showCol('engineering') ? '<th>Engineering (AICTE)</th>' : '') +
      (showCol('medical') ? '<th>Medical MBBS (2024–25 / NMC)</th>' : '') +
      (showCol('hospitals') ? '<th>Public Health (2024–25 Survey)</th>' : '') +
      '</tr></thead>' +
      '<tbody>' + tableRowsHtml + '</tbody>' +
      '</table>' +
      '</div>' +
      '</div>' +
      '</section>'
    );
  }

  function getPlannerFilteredItineraries() {
    const tg = (DATA.stateGuide && DATA.stateGuide.travelGuide) || {};
    const allIts = tg.itineraries || [];
    const pf = state.plannerFilter;
    return allIts.filter(function (it) {
      const txt = (it.title + ' ' + it.route + ' ' + it.highlights).toLowerCase();
      if (pf.duration === 'short' && !txt.includes('3–4')) return false;
      if (pf.duration === 'medium' && !txt.includes('4–5') && !txt.includes('3–4')) return false;
      if (pf.duration === 'extended' && !txt.includes('7–9') && !txt.includes('7–10')) return false;
      if (pf.interest === 'heritage' && !/heritage|unesco|sanchi|khajuraho|fort|mandu/.test(txt)) return false;
      if (pf.interest === 'wildlife' && !/kanha|bandhavgarh|panna|tiger|safari|satpura/.test(txt)) return false;
      if (pf.interest === 'temples' && !/mahakal|omkareshwar|temple/.test(txt)) return false;
      if (pf.interest === 'hills' && !/pachmarhi|amarkantak|hill|food|bhedaghat/.test(txt)) return false;
      return true;
    });
  }

  function renderInteractiveTripPlanner() {
    const pf = state.plannerFilter;
    const matched = getPlannerFilteredItineraries();
    const isMonsoon = pf.season === 'monsoon';
    const isSummer = pf.season === 'summer';
    const seasonNotice = isMonsoon
      ? 'Monsoon Advisory (Jul–Sep): Core tiger reserve zones (Kanha, Bandhavgarh, Pench, Satpura, Panna) close July 1 – Sept 30. Prioritize Mandu, Pachmarhi, heritage forts & waterfalls, and confirm buffer-zone safaris on forest.mponline.gov.in.'
      : isSummer
        ? 'Summer Advisory (Apr–Jun): Plains regularly reach 40°C–46°C. Start outdoor fort/temple visits before 10:30 AM or pick cooler Pachmarhi/Amarkantak hill breaks.'
        : 'Peak Season (Oct–Mar): Ideal temperatures (8°C–28°C) across all 55 districts, major heritage festivals & open wildlife core zones.';

    return (
      '<div class="planner-box" id="trip-planner-box">' +
      '<div class="card-header">' +
      '<div>' +
      '<span class="badge badge-primary">Interactive Feature • Updated ' + escapeHtml(LAST_UPDATED_GLOBAL) + '</span>' +
      '<h3 class="card-title mt-1">🧭 Smart Madhya Pradesh Trip &amp; Season Planner</h3>' +
      '</div>' +
      '<button type="button" id="planner-copy-btn" class="btn btn-outline btn-sm">📋 Copy Plan</button>' +
      '</div>' +
      '<div class="filter-bar mt-2">' +
      '<select id="planner-duration" class="select-control" aria-label="Trip duration">' +
      '<option value="all" ' + (pf.duration === 'all' ? 'selected' : '') + '>Any Duration (3–10 Days)</option>' +
      '<option value="short" ' + (pf.duration === 'short' ? 'selected' : '') + '>3–4 Days (Quick Loop)</option>' +
      '<option value="medium" ' + (pf.duration === 'medium' ? 'selected' : '') + '>4–5 Days (Medium Trail)</option>' +
      '<option value="extended" ' + (pf.duration === 'extended' ? 'selected' : '') + '>7–10 Days (Heritage or Wildlife)</option>' +
      '</select>' +
      '<select id="planner-interest" class="select-control" aria-label="Trip interest">' +
      '<option value="all" ' + (pf.interest === 'all' ? 'selected' : '') + '>All Interests</option>' +
      '<option value="heritage" ' + (pf.interest === 'heritage' ? 'selected' : '') + '>UNESCO Heritage &amp; Forts</option>' +
      '<option value="wildlife" ' + (pf.interest === 'wildlife' ? 'selected' : '') + '>Tiger Reserves &amp; Wildlife</option>' +
      '<option value="temples" ' + (pf.interest === 'temples' ? 'selected' : '') + '>Sacred Temples &amp; Jyotirlingas</option>' +
      '<option value="hills" ' + (pf.interest === 'hills' ? 'selected' : '') + '>Hills, Waterfalls &amp; Food Trails</option>' +
      '</select>' +
      '<select id="planner-season" class="select-control" aria-label="Travel season">' +
      '<option value="winter" ' + (pf.season === 'winter' ? 'selected' : '') + '>Winter (October–March)</option>' +
      '<option value="summer" ' + (pf.season === 'summer' ? 'selected' : '') + '>Summer (April–June)</option>' +
      '<option value="monsoon" ' + (pf.season === 'monsoon' ? 'selected' : '') + '>Monsoon (July–September)</option>' +
      '</select>' +
      '</div>' +
      '<div class="notice-box ' + (isMonsoon ? 'notice-warn' : 'notice-guide') + '" style="margin-bottom:12px;">' +
      '<span>🗓️</span><div>' + escapeHtml(seasonNotice) + '</div>' +
      '</div>' +
      '<div class="grid-2">' +
      (matched.length
        ? matched.map(function (it) {
            return (
              '<div class="card" style="padding:14px;">' +
              '<span class="badge badge-secondary">Matched Circuit</span>' +
              '<h4 class="card-title mt-1">' + escapeHtml(it.title) + '</h4>' +
              '<div class="text-muted" style="font-size:0.82rem;"><strong>Route:</strong> ' + escapeHtml(it.route) + '</div>' +
              '<p style="margin:0;font-size:0.86rem;">' + escapeHtml(it.highlights) + '</p>' +
              '</div>'
            );
          }).join('')
        : '<div class="empty-state"><h3>No Exact Itinerary Match</h3><p>Switch duration or interest to see all MP circuits below.</p></div>') +
      '</div>' +
      '</div>'
    );
  }

  function renderDistrictCompareTool() {
    const allDists = getAllDistrictsFlat().slice().sort(function (a, b) {
      return a.en.localeCompare(b.en, 'en');
    });
    const instRecords = getDistrictInstitutionalRecords();
    const slugA = state.compareDistricts.a || 'indore';
    const slugB = state.compareDistricts.b || 'bhopal';
    const makeOpts = function (selected) {
      return allDists.map(function (d) {
        return '<option value="' + escapeHtml(d.slug) + '" ' + (d.slug === selected ? 'selected' : '') + '>' + escapeHtml(d.en) + ' (HQ: ' + escapeHtml(getDistrictHeadquarters(d)) + ')</option>';
      }).join('');
    };

    const renderCol = function (slug, label) {
      const meta = getDistrictMetaBySlugOrCity(slug);
      const dist = meta && meta.dist ? meta.dist : null;
      const div = meta && meta.div ? meta.div : null;
      if (!dist || !div) return '';
      const rec = instRecords.find(function (r) { return r.slug === dist.slug; }) || {};
      const dirCount = getDistrictDirectoryItems(dist.slug, dist.cityId || '').length;
      const cached = getCachedEnv(dist.slug);
      const envLine = cached && cached.status === 'ready'
        ? (cached.weather && typeof cached.weather.temp === 'number' ? cached.weather.temp.toFixed(1) + '°C, Humidity ' + cached.weather.humidity + '%' : 'Weather pending') +
          (cached.aqi && typeof cached.aqi.aqi === 'number' ? ' • ' + Math.round(cached.aqi.aqi) + ' US AQI' : '')
        : 'Click “Fetch Live Weather & AQI” above';

      return (
        '<div class="compare-col">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
        '<span class="badge badge-indigo">' + escapeHtml(label) + '</span>' +
        '<a href="#district/' + escapeHtml(dist.slug) + '" class="btn btn-outline btn-sm">Open District →</a>' +
        '</div>' +
        '<h4 class="card-title" style="font-size:1.15rem;">' + escapeHtml(dist.en) + ' District</h4>' +
        '<div class="compact-info-grid">' +
        '<div class="compact-info-line"><span>🏛️</span><div><strong>Headquarters:</strong> ' + escapeHtml(getDistrictHeadquarters(dist)) + ' • <strong>Division:</strong> ' + escapeHtml(div.nameEn || div.nameHi) + '</div></div>' +
        '<div class="compact-info-line"><span>🌤️</span><div><strong>Live Weather / AQI:</strong> ' + escapeHtml(envLine) + '</div></div>' +
        '<div class="compact-info-line"><span>🏥</span><div><strong>NMC Govt / Private MBBS:</strong> ' + escapeHtml(rec.medicalGovt || '0') + ' | ' + escapeHtml(rec.medicalPrivate || 'N/A') + '</div></div>' +
        '<div class="compact-info-line"><span>📍</span><div><strong>Curated Directory Listings:</strong> ' + dirCount + ' verified attractions, stays, dining, hospitals &amp; colleges</div></div>' +
        '<div class="compact-info-line"><span>🚆</span><div><strong>Connectivity:</strong> ' + escapeHtml(dist.airport) + '</div></div>' +
        '<div class="compact-info-line"><span>🗓️</span><div><strong>Best Season:</strong> ' + escapeHtml(dist.bestTime) + '</div></div>' +
        '</div>' +
        '</div>'
      );
    };

    return (
      '<section class="section section-alt" id="district-compare-box">' +
      '<div class="container">' +
      '<div class="compare-box">' +
      '<div class="card-header">' +
      '<div>' +
      '<span class="badge badge-secondary">Interactive Comparison Tool</span>' +
      '<h2 class="card-title mt-1">⚖️ Compare Any Two Madhya Pradesh Districts Side-by-Side</h2>' +
      '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button type="button" id="compare-swap-btn" class="btn btn-outline btn-sm">⇄ Swap Districts</button>' +
      '<button type="button" id="compare-fetch-env" class="btn btn-primary btn-sm">🔄 Fetch Live Weather &amp; AQI</button>' +
      '</div>' +
      '</div>' +
      '<div class="filter-bar mt-2">' +
      '<select id="compare-dist-a" class="select-control" style="flex:1;" aria-label="First district to compare">' + makeOpts(slugA) + '</select>' +
      '<select id="compare-dist-b" class="select-control" style="flex:1;" aria-label="Second district to compare">' + makeOpts(slugB) + '</select>' +
      '</div>' +
      '<div class="compare-grid">' +
      renderCol(slugA, 'District A') +
      renderCol(slugB, 'District B') +
      '</div>' +
      '</div>' +
      '</div>' +
      '</section>'
    );
  }

  function renderTravelGuideSection() {
    const guide = DATA.stateGuide;
    if (!guide || !guide.travelGuide) return '';
    const tg = guide.travelGuide;

    const dishesHtml = (tg.localDishes || [])
      .map(function (d) {
        return (
          '<div class="card" style="padding:14px;">' +
          '<h4 class="card-title" style="font-size:0.96rem;">🍲 ' + escapeHtml(d.dish) + '</h4>' +
          '<div class="text-muted" style="font-size:0.82rem;margin-bottom:4px;"><strong>Commonly Found In:</strong> ' + escapeHtml(d.foundIn) + '</div>' +
          '<p style="margin:0;font-size:0.86rem;">' + escapeHtml(d.notes) + '</p>' +
          '</div>'
        );
      })
      .join('');

    const festivalsHtml = (tg.festivals || [])
      .map(function (f) {
        return (
          '<div class="card" style="padding:14px;">' +
          '<span class="badge badge-primary">' + escapeHtml(f.when) + '</span>' +
          '<h4 class="card-title mt-1" style="font-size:0.96rem;">🎉 ' + escapeHtml(f.name) + '</h4>' +
          '<div class="text-muted" style="font-size:0.82rem;margin-bottom:4px;"><strong>Location:</strong> ' + escapeHtml(f.where) + '</div>' +
          '<p style="margin:0 0 6px;font-size:0.86rem;">' + escapeHtml(f.details) + '</p>' +
          '<a href="' + escapeHtml(f.sourceUrl) + '" target="_blank" rel="noopener noreferrer" style="font-size:0.78rem;text-decoration:underline;">Official Portal ↗</a>' +
          '</div>'
        );
      })
      .join('');

    const craftsHtml = (tg.craftsAndShopping || [])
      .map(function (c) {
        return (
          '<tr>' +
          '<td><strong>' + escapeHtml(c.craft) + '</strong></td>' +
          '<td>' + escapeHtml(c.origin) + '</td>' +
          '<td>' + escapeHtml(c.whereToBuy) + '</td>' +
          '</tr>'
        );
      })
      .join('');

    const itinerariesHtml = (tg.itineraries || [])
      .map(function (it) {
        return (
          '<div class="card" style="padding:16px;">' +
          '<span class="badge badge-indigo">Suggested Itinerary</span>' +
          '<h4 class="card-title mt-1">' + escapeHtml(it.title) + '</h4>' +
          '<div class="text-muted" style="font-size:0.84rem;margin-bottom:6px;"><strong>Route:</strong> ' + escapeHtml(it.route) + '</div>' +
          '<p style="margin:0;font-size:0.88rem;">' + escapeHtml(it.highlights) + '</p>' +
          '</div>'
        );
      })
      .join('');

    const seasonalHtml = (tg.seasonalAdvice || [])
      .map(function (s) {
        return (
          '<div class="card" style="padding:14px;">' +
          '<h4 class="card-title" style="font-size:0.96rem;">🌤️ ' + escapeHtml(s.season) + '</h4>' +
          '<p style="margin:0;font-size:0.86rem;">' + escapeHtml(s.advice) + '</p>' +
          '</div>'
        );
      })
      .join('');

    const safetyHtml = (tg.safetyAndAccessibility || [])
      .map(function (tip) {
        return '<li>' + escapeHtml(tip) + '</li>';
      })
      .join('');

    return (
      '<section class="section section-alt" id="travel-culture-guide">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<span class="badge badge-secondary">Travelers’ Field Guide • Updated ' + escapeHtml(tg.lastUpdated) + '</span>' +
      '<h2 class="section-title mt-1">Local Food, Festivals, Crafts, Itineraries, Safety &amp; Seasonal Advice</h2>' +
      '<p class="section-subtitle">Practical trip planning across Malwa, Nimar, Bundelkhand, Mahakoshal, Gwalior–Chambal, and Baghelkhand.</p>' +
      '</div>' +
      '</div>' +

      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">' +
      '<h3 class="card-title" style="margin:0;">🍲 Signature Local Dishes Across Madhya Pradesh</h3>' +
      (tg.culinaryGuideUrl ? '<a href="' + escapeHtml(tg.culinaryGuideUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">MP Tourism Culinary Guide ↗</a>' : '') +
      '</div>' +
      '<div class="grid-cards mt-1">' + dishesHtml + '</div>' +
      (tg.lodgingAndRatingAdvice
        ? '<div class="notice-box notice-guide mt-3"><span>🏨</span><div><strong>Accommodation, Park Gates &amp; Rating Comparison Guidance:</strong> ' + escapeHtml(tg.lodgingAndRatingAdvice) + '</div></div>'
        : '') +

      '<h3 class="card-title mt-3">🎭 Major Cultural Festivals &amp; Events</h3>' +
      '<div class="grid-cards mt-1">' + festivalsHtml + '</div>' +

      '<h3 class="card-title mt-3">🧶 Traditional Crafts (GI Tags) &amp; Shopping Hubs</h3>' +
      '<div class="guide-table-wrap mt-1">' +
      '<table class="guide-table"><thead><tr><th>Craft / Tradition</th><th>Origin District / Region</th><th>Where Visitors Commonly Buy</th></tr></thead>' +
      '<tbody>' + craftsHtml + '</tbody></table>' +
      '</div>' +

      '<h3 class="card-title mt-3">🧭 Suggested Travel Itineraries</h3>' +
      renderInteractiveTripPlanner() +
      '<div class="grid-2 mt-2">' + itinerariesHtml + '</div>' +

      '<h3 class="card-title mt-3">🗓️ Seasonal &amp; Regional Travel Advice</h3>' +
      '<div class="grid-cards mt-1">' + seasonalHtml + '</div>' +

      '<div class="card mt-3" style="border-color:#F5C2C7;background:#FFF8F8;">' +
      '<h3 class="card-title">🛡️ Safety, Wildlife Permits, Accessibility &amp; Emergency Contacts</h3>' +
      '<ul class="sources-list mt-1">' + safetyHtml + '</ul>' +
      '</div>' +
      '</div>' +
      '</section>'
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
          title: c.nameEn,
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
          escapeHtml(c.nameEn) +
          '</div>' +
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
          '" class="btn btn-primary btn-sm">Open City Guide</a>' +
          (c.hasSpecialPage
            ? '<a href="#indore" class="btn btn-secondary btn-sm">Indore Guide</a>'
            : '') +
          '<a href="' +
          escapeHtml(c.mapUrl) +
          '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Map</a>' +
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
      '<button type="button" id="global-search-clear" class="search-clear-btn" hidden aria-label="Clear search">✕</button>' +
      '</div>' +
      '<button type="button" id="global-search-go" class="search-submit-btn">' + escapeHtml(getUiText('searchBtn')) + '</button>' +
      '</div>' +
      '<div id="global-search-dropdown" class="search-results-dropdown" hidden></div>' +
      '</div>' +
      '<div class="quick-city-chips" aria-label="Major city quick links">' +
      '<a href="#indore" class="chip-link">🍲 Indore</a>' +
      '<a href="#city/bhopal" class="chip-link">🏞️ Bhopal</a>' +
      '<a href="#city/ujjain" class="chip-link">🛕 Ujjain</a>' +
      '<a href="#city/gwalior" class="chip-link">🏰 Gwalior</a>' +
      '<a href="#city/jabalpur" class="chip-link">🌊 Jabalpur</a>' +
      '<a href="#city/sagar" class="chip-link">🦢 Sagar</a>' +
      '<a href="#city/rewa" class="chip-link">🐅 Rewa</a>' +
      '</div>' +
      '</div>' +
      '<div class="hero-stats-card">' +
      '<h2 style="margin:0 0 6px;font-size:1.15rem;color:#FFE082;">Madhya Pradesh at a Glance</h2>' +
      '<p style="margin:0;font-size:0.9rem;color:#DCE6F2;">Tiger State of India, 3 UNESCO World Heritage Sites, sacred Narmada &amp; Shipra rivers, and heritage from Malwa to Baghelkhand.</p>' +
      '<div class="hero-stats-grid">' +
      '<div class="stat-tile"><div class="stat-num">55 Districts</div><div class="stat-label">10 Admin Divisions</div></div>' +
      '<div class="stat-tile"><div class="stat-num">3 UNESCO</div><div class="stat-label">Khajuraho, Sanchi, Bhimbetka</div></div>' +
      '<div class="stat-tile"><div class="stat-num">6 Categories</div><div class="stat-label">Parks, Temples, Falls, Museums</div></div>' +
      '<div class="stat-tile"><div class="stat-num">112 / 108</div><div class="stat-label">24x7 Emergency Helplines</div></div>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</section>' +

      '<!-- Major Cities Cards -->' +
      '<section class="section">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">Major Cities of Madhya Pradesh</h2>' +
      '<p class="section-subtitle">Explore every city guide for location, rail/road/air connectivity, top landmarks, local cuisine, culture, and best travel season.</p>' +
      '</div>' +
      '<a href="#districts" class="btn btn-outline">View All 55 Districts →</a>' +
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
      '<h2 class="section-title">🗺️ All 55 Districts of Madhya Pradesh</h2>' +
      '<p class="section-subtitle">Browse all 55 districts across 10 administrative divisions — filter by division, search, or click any district for full guides and directories.</p>' +
      '</div>' +
      '<span class="badge badge-primary">55 Total Districts (incl. Maihar, Mauganj &amp; Pandhurna)</span>' +
      '</div>' +
      renderHomeDistrictExplorer() +
      '</div>' +
      '</section>' +

      '<!-- Interactive Map & Regional Highlights -->' +
      '<section class="section">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">Madhya Pradesh Map &amp; Regional Highlights</h2>' +
      '<p class="section-subtitle">Select any district on the map to preview highlights, rail/road links, and live Google Maps location.</p>' +
      '</div>' +
      '<a href="#districts" class="btn btn-primary btn-sm">Open Full Division &amp; District Directory</a>' +
      '</div>' +
      renderMpMapSection() +
      '</div>' +
      '</section>' +

      '<!-- Quick Feature Pillars -->' +
      '<section class="section">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">Explore Key Sections</h2>' +
      '<p class="section-subtitle">Designed for both daily local utilities and visitors traveling across Madhya Pradesh.</p>' +
      '</div>' +
      '</div>' +
      '<div class="grid-cards">' +
      '<div class="card">' +
      '<span class="badge badge-primary">Indore Guide</span>' +
      '<h3 class="card-title">🍲 Indore: Heritage &amp; Food Culture</h3>' +
      '<p>Rajwada, Lal Bagh Palace, Sarafa night market, Chappan Dukan, distances from nearby towns, and full-day food planner.</p>' +
      '<div class="card-actions"><a href="#indore" class="btn btn-primary btn-sm">Open Indore District Guide →</a></div>' +
      '</div>' +
      '<div class="card">' +
      '<span class="badge badge-secondary">Tourism Directory</span>' +
      '<h3 class="card-title">🏞️ Places to Visit (All Categories)</h3>' +
      '<p>National parks, UNESCO heritage monuments, sacred temples, museums, waterfalls, nature spots, and lesser-known gems.</p>' +
      '<div class="card-actions"><a href="#places" class="btn btn-secondary btn-sm">Explore Places →</a></div>' +
      '</div>' +
      '<div class="card">' +
      '<span class="badge badge-indigo">Health &amp; Emergency</span>' +
      '<h3 class="card-title">🏥 Hospitals &amp; Essential Helplines</h3>' +
      '<p>Verified hospital addresses, specialties, phone contacts across Indore, Bhopal, Gwalior, Jabalpur, Ujjain, Sagar &amp; Rewa plus 108/112 numbers.</p>' +
      '<div class="card-actions"><a href="#hospitals" class="btn btn-outline btn-sm">Open Hospitals Directory →</a></div>' +
      '</div>' +
      '</div>' +
      '<div class="grid-2 mt-3">' +
      '<div class="card" style="background:var(--surface-soft);border-color:#C6D6EC;">' +
      '<span class="badge badge-indigo">Education &amp; Regional Languages</span>' +
      '<h3 class="card-title mt-1">🎓 Schools, Colleges, Universities &amp; MP Tongues</h3>' +
      '<p class="text-muted" style="margin:4px 0 0;">IIT, IIM, AIIMS, MANIT, state universities, schools, UDISE+/AISHE official portals, plus regional languages across MP.</p>' +
      '<div class="card-actions"><a href="#education" class="btn btn-outline btn-sm">🎓 Open Education &amp; Languages →</a></div>' +
      '</div>' +
      '<div class="card" style="background:var(--surface-soft);border-color:#F7CBB4;">' +
      '<span class="badge badge-primary">Citizen Service</span>' +
      '<h3 class="card-title mt-1">🛣️ Report Damaged Roads or Potholes</h3>' +
      '<p class="text-muted" style="margin:4px 0 0;">Upload a photo, type a road address or pin exact GPS coordinates on the map, and submit with Supabase cloud sync.</p>' +
      '<div class="card-actions"><a href="#road-report" class="btn btn-primary btn-sm">🛣️ Report Damaged Road →</a></div>' +
      '</div>' +
      '</div>' +
      '<div class="card mt-3" style="background:var(--surface-soft);border-color:#F2D07B;">' +
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">' +
      '<div>' +
      '<span class="badge badge-indigo">Your Voice Matters</span>' +
      '<h3 class="card-title mt-1">💬 Share Feedback About This Website</h3>' +
      '<p class="text-muted" style="margin:4px 0 0;">Rate your experience, highlight what worked well, and suggest improvements.</p>' +
      '</div>' +
      '<a href="#feedback" class="btn btn-secondary btn-sm">💬 Give Feedback →</a>' +
      '</div>' +
      '</div>' +
      renderSourcesBox(
        [
          { label: 'MP Tourism Official Portal (mptourism.com)', url: 'https://www.mptourism.com' },
          { label: 'Government of Madhya Pradesh (mp.gov.in)', url: 'https://mp.gov.in' },
          { label: 'Official District NIC Portals (indore.nic.in, bhopal.nic.in, etc.)', url: 'https://indore.nic.in' }
        ],
        LAST_UPDATED_GLOBAL,
        'Ticket prices, bus timetables, and daily flight schedules change frequently — unverified live figures are marked “Pending verification”.'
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
        '<h2>City Not Found</h2><p>Please select a valid city from the Home page.</p>' +
        '<a href="#home" class="btn btn-primary mt-2">Back to Home</a></div></div></section>'
      );
    }

    const favObj = {
      id: 'city-' + city.id,
      type: 'city',
      title: city.nameEn,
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
      '<div class="breadcrumb"><a href="#home">Home</a> / <span>City Guide</span> / <span>' +
      escapeHtml(city.nameEn) +
      '</span></div>' +
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:14px;">' +
      '<div>' +
      '<h1>' +
      escapeHtml(city.icon) +
      ' ' +
      escapeHtml(city.nameEn) +
      '</h1>' +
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
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🌐 Official Portal</a>' +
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
        '<div style="flex:1;"><strong>Indore Food &amp; Travel Guide:</strong> Explore Rajwada, Sarafa Bazaar, Chappan Dukan, city distances, and morning-to-night food recommendations.</div>' +
        '<a href="#indore" class="btn btn-primary btn-sm">Open Indore Food &amp; Places →</a>' +
        '</div>'
        : '') +

      (function () {
        const meta = getDistrictMetaBySlugOrCity(city.id);
        return renderDistrictDailyEnvCard(meta.dist || { slug: city.id, hi: city.nameHi, en: city.nameEn }, meta.div);
      })() +

      renderDistrictPlaceFinder(city.id, city.id, city.nameEn, city.nameEn, '#city/' + city.id, routeQuery) +

      '<div class="notice-box notice-emergency mt-2">' +
      '<span>🚨</span>' +
      '<div><strong>Emergency &amp; Traveler Helplines:</strong> Police/Fire/SOS: <strong>112</strong> • Ambulance: <strong>108</strong> • Health Helpline: <strong>104</strong> • CM Helpline: <strong>181</strong> • MP Tourism: <strong>1800-233-7777</strong> • Rail Madad: <strong>139</strong> • Women Helpline: <strong>1091</strong></div>' +
      '</div>' +

      '<div class="grid-2">' +
      '<div class="card">' +
      '<h2 class="card-title">📍 Location in Madhya Pradesh</h2>' +
      '<p>' +
      escapeHtml(city.locationInMp) +
      '</p>' +
      '<h3 class="card-title mt-2">🌤️ Best Time to Visit</h3>' +
      '<p>' +
      escapeHtml(city.bestTime) +
      '</p>' +
      (function () {
        const meta = getDistrictMetaBySlugOrCity(city.id);
        return meta && meta.dist ? renderDistrictLanguagesHtml(meta.dist, meta.div) : '';
      })() +
      '</div>' +

      '<div class="card">' +
      '<h2 class="card-title">🚆 How to Reach (Train, Road &amp; Airport)</h2>' +
      '<div class="info-block-list">' +
      '<div class="info-row"><span class="info-row-icon">🚆</span><div><strong>Rail:</strong> ' +
      escapeHtml(city.howToReach.train) +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🚌</span><div><strong>Road &amp; Bus:</strong> ' +
      escapeHtml(city.howToReach.busRoad) +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">✈️</span><div><strong>Air:</strong> ' +
      escapeHtml(city.howToReach.airport) +
      '</div></div>' +
      '</div>' +
      '</div>' +
      '</div>' +

      '<div class="grid-2 mt-3">' +
      '<div class="card">' +
      '<h2 class="card-title">🏛️ Famous Places to Visit</h2>' +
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
        '" class="btn btn-secondary btn-sm">Explore ' +
        cityPlaces.length +
        ' Places in ' +
        escapeHtml(city.nameEn) +
        ' →</a></div>'
        : '') +
      '</div>' +

      '<div class="card">' +
      '<h2 class="card-title">🍲 Famous Local Food</h2>' +
      '<ul class="sources-list" style="font-size:0.96rem;color:var(--text);">' +
      city.famousFood
        .map(function (f) {
          return '<li>' + escapeHtml(f) + '</li>';
        })
        .join('') +
      '</ul>' +
      '<h3 class="card-title mt-2">🎭 Local Culture &amp; Festivals</h3>' +
      '<p style="margin:0;">' +
      escapeHtml(city.cultureAndFestivals) +
      '</p>' +
      '</div>' +
      '</div>' +

      (cityHospitals.length
        ? '<div class="card mt-3">' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">' +
        '<div><h2 class="card-title">🏥 Major Hospitals &amp; Emergency Info in ' +
        escapeHtml(city.nameEn) +
        '</h2>' +
        '<p class="text-muted" style="margin:2px 0 0;">' +
        cityHospitals.length +
        ' verified hospitals listed (dial 108 / 112 in emergencies).</p></div>' +
        '<a href="#hospitals?city=' +
        escapeHtml(city.id) +
        '" class="btn btn-primary btn-sm">View Hospitals List →</a>' +
        '</div></div>'
        : '') +

      renderSingleDistrictInstitutionalCard(city.id) +

      renderDistrictFolderDirectorySection(city.id) +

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
          escapeHtml(d.cityEn) +
          '</div>' +
          '<div class="distance-km">' +
          escapeHtml(d.km) +
          '</div>' +
          '<div class="text-muted" style="font-size:0.82rem;">' +
          escapeHtml(d.note) +
          '</div>' +
          '<a href="' +
          escapeHtml(dirUrl) +
          '" target="_blank" rel="noopener noreferrer" style="font-size:0.8rem;font-weight:700;margin-top:4px;">🧭 Get Directions ↗</a>' +
          '</div>'
        );
      })
      .join('');

    const placesHtml = ind.popularPlaces
      .map(function (p) {
        const favObj = {
          id: p.id,
          type: 'place',
          title: p.nameEn || p.nameHi,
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
          escapeHtml(p.nameEn || p.nameHi) +
          '</h3></div>' +
          favButtonHtml(favObj) +
          '</div>' +
          '<div class="compact-info-grid">' +
          '<div class="compact-info-line"><span>📍</span><div><strong>Location:</strong> ' +
          escapeHtml(p.location) +
          '</div></div>' +
          '<div class="compact-info-line"><span>🕒</span><div><strong>Hours:</strong> ' +
          escapeHtml(p.timings) +
          ' • <strong>Entry:</strong> ' +
          escapeHtml(p.entryFee) +
          '</div></div>' +
          '</div>' +
          '<div class="card-actions">' +
          '<a href="' +
          escapeHtml(p.mapUrl) +
          '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">📸 Google Maps Photos &amp; Map</a>' +
          '<a href="' +
          escapeHtml(p.officialUrl) +
          '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🌐 Official Link</a>' +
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
              '<img src="' + escapeHtml(photoInfo.src) + '" alt="' + escapeHtml(d.nameEn) + '" class="card-photo" loading="lazy" />' +
              '<span class="card-photo-caption">' + escapeHtml(photoInfo.caption || d.nameEn) + '</span>' +
              '</div>'
            : '') +
          '<h3 class="card-title">🍽️ ' +
          escapeHtml(d.nameEn) +
          '</h3>' +
          '<p style="margin:0;font-size:0.88rem;">' +
          escapeHtml(d.desc) +
          '</p>' +
          (!hasExactImg
            ? '<div class="mt-2"><a href="' + escapeHtml(gDishUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">📸 View Food &amp; Stalls on Google Maps ↗</a></div>'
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
              title: s.nameEn || s.nameHi,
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
              escapeHtml(s.nameEn || s.nameHi) +
              '</h4><div class="card-subtitle-en">' +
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
              '<div style="font-size:0.78rem;color:var(--warn-text);"><span class="badge badge-verify-pending">⚠️ Pending verification</span> ' +
              escapeHtml(s.pendingNote) +
              '</div>' +
              '<div class="card-actions">' +
              '<a href="' +
              escapeHtml(s.mapUrl) +
              '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">📸 Google Maps Photos &amp; Map</a>' +
              (s.officialUrl
                ? '<a href="' +
                escapeHtml(s.officialUrl) +
                '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🌐 Website</a>'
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
      '<div class="breadcrumb"><a href="#home">Home</a> / <a href="#districts">55 Districts</a> / <span>Indore</span></div>' +
      '<h1>🍲 Indore District Guide</h1>' +
      '<p>' +
      escapeHtml(ind.intro) +
      '</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;">' +
      '<a href="#city/indore" class="btn btn-outline btn-sm">🌦️ Indore Weather, AQI &amp; Directory</a>' +
      '<a href="#hospitals?city=indore" class="btn btn-outline btn-sm">🏥 Indore Hospitals</a>' +
      '</div>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      (function () {
        const meta = getDistrictMetaBySlugOrCity('indore');
        return meta && meta.dist ? renderDistrictDailyEnvCard(meta.dist, meta.div) : '';
      })() +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">📍 Location &amp; Distances to Nearby Cities</h2>' +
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
      '<h2 class="section-title">🏛️ Popular Places in Indore</h2>' +
      '<p class="section-subtitle">Verified details for Rajwada, Lal Bagh Palace, Sarafa Bazaar, Chappan Dukan, Kanch Mandir, and Central Museum.</p>' +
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
      '<h2 class="section-title">😋 4 Iconic Indore Dishes</h2>' +
      '<p class="section-subtitle">Poha-Jalebi, Kachori, Bhutte ka Kees, and winter Garadu — the signature flavours of Indore.</p>' +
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
      '<h2 class="section-title">🕒 Food Guide by Time of Day</h2>' +
      '<p class="section-subtitle">Morning Poha-Jalebi &amp; tea, afternoon Dal-Bafla thali, and evening Chappan Dukan &amp; night Sarafa Bazaar.</p>' +
      '</div>' +
      '</div>' +
      '<div class="tabs-row" role="tablist" aria-label="Filter food spots by time of day">' +
      '<button type="button" class="tab-btn ' +
      (state.indoreFoodTab === 'all' ? 'active' : '') +
      '" data-food-tab="all">✨ Full-Day Guide</button>' +
      '<button type="button" class="tab-btn ' +
      (state.indoreFoodTab === 'morning' ? 'active' : '') +
      '" data-food-tab="morning">🌅 Morning (Poha &amp; Chai)</button>' +
      '<button type="button" class="tab-btn ' +
      (state.indoreFoodTab === 'afternoon' ? 'active' : '') +
      '" data-food-tab="afternoon">☀️ Afternoon (Thali / Dal-Bafla)</button>' +
      '<button type="button" class="tab-btn ' +
      (state.indoreFoodTab === 'evening' ? 'active' : '') +
      '" data-food-tab="evening">🌙 Evening &amp; Night (Chappan / Sarafa)</button>' +
      '</div>' +
      plannerSectionsHtml +
      renderSourcesBox(
        ind.sources,
        ind.lastUpdated,
        'Per-plate shop prices, weekly holidays, and exact opening/closing hours can vary and are marked “Pending verification” on each card.'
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
      '<option value="all">All Cities &amp; Regions</option>' +
      cities
        .map(function (c) {
          return (
            '<option value="' +
            escapeHtml(c.id) +
            '" ' +
            (state.placesFilter.city === c.id ? 'selected' : '') +
            '>' +
            escapeHtml(c.nameEn) +
            ' Region</option>'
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
            title: p.nameEn || p.nameHi,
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
            escapeHtml(catObj.labelEn || catObj.labelHi || '') +
            '</span>' +
            renderRatingPillHtml(p) +
            '</div>' +
            '<h3 class="card-title mt-1">' +
            escapeHtml(p.nameEn || p.nameHi) +
            '</h3>' +
            renderRatingMetaHtml(p) +
            '</div>' +
            favButtonHtml(favObj) +
            '</div>' +
            '<p style="margin:0;">' +
            escapeHtml(p.description) +
            '</p>' +
            '<div class="info-block-list">' +
            '<div class="info-row"><span class="info-row-icon">📍</span><div><strong>Location:</strong> ' +
            escapeHtml(p.locationHi) +
            '</div></div>' +
            '<div class="info-row"><span class="info-row-icon">🌤️</span><div><strong>Best Time:</strong> ' +
            escapeHtml(p.bestTime) +
            '</div></div>' +
            (p.openingHours
              ? '<div class="info-row"><span class="info-row-icon">🕒</span><div><strong>Opening Hours:</strong> ' +
                escapeHtml(p.openingHours) +
                '</div></div>'
              : '') +
            (p.priceRange
              ? '<div class="info-row"><span class="info-row-icon">💰</span><div><strong>Entry Fee:</strong> ' +
                escapeHtml(p.priceRange) +
                '</div></div>'
              : '') +
            '<div class="info-row"><span class="info-row-icon">🧭</span><div><strong>Travel Details:</strong> ' +
            escapeHtml(p.travelDetails) +
            '</div></div>' +
            '</div>' +
            '<div class="card-actions">' +
            '<a href="' +
            escapeHtml(p.officialUrl) +
            '" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">🌐 Official Info</a>' +
            '<a href="' +
            escapeHtml(p.mapUrl) +
            '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">📸 Google Maps Photos &amp; Map</a>' +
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
      : '<div class="empty-state"><h3>No Places Found</h3><p>Try changing the category, city filter, or search term.</p></div>';

    return (
      '<section class="page-hero places-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">Home</a> / <span>Places to Visit</span></div>' +
      '<h1>🏞️ Places to Visit Across Madhya Pradesh</h1>' +
      '<p>Filter national parks, UNESCO heritage monuments, temples, museums, waterfalls, nature spots, and lesser-known gems.</p>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      '<div class="filter-bar">' +
      '<div class="filter-pills" style="flex:1 1 100%;">' +
      catPillsHtml +
      '</div>' +
      '<select id="places-city-select" class="select-control" aria-label="Filter by city region">' +
      cityOptsHtml +
      '</select>' +
      '<select id="places-sort-select" class="select-control" aria-label="Sort results">' +
      '<option value="rating_desc" ' + (state.placesFilter.sort === 'rating_desc' ? 'selected' : '') + '>⭐ Highest Rated First</option>' +
      '<option value="name_asc" ' + (state.placesFilter.sort === 'name_asc' ? 'selected' : '') + '>🔤 Name (A–Z)</option>' +
      '</select>' +
      '<input id="places-search-input" type="search" class="input-control" style="flex:1;" placeholder="Search places (e.g. Kanha, Sanchi, Dhuandhar, Museum)..." value="' +
      escapeHtml(state.placesFilter.query) +
      '" />' +
      '</div>' +

      '<p class="text-muted mb-2">Showing <strong>' +
      filtered.length +
      '</strong> destinations</p>' +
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
        'Safari permit rates, boating/ropeway charges, and special temple darshan slots depend on seasonal regulations and are marked “Pending verification”.'
      ) +
      '</div>' +
      '</section>' +
      renderTravelGuideSection()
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
        const catLower = (h.category || '').toLowerCase();
        const isGovt = catLower.includes('government') || catLower.includes('govt');
        const typeOk =
          state.hospitalsFilter.type === 'all' ||
          (state.hospitalsFilter.type === 'govt' && isGovt) ||
          (state.hospitalsFilter.type === 'private' && !isGovt);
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
      '<option value="all">All Cities</option>' +
      cities
        .map(function (c) {
          return (
            '<option value="' +
            escapeHtml(c.id) +
            '" ' +
            (state.hospitalsFilter.city === c.id ? 'selected' : '') +
            '>' +
            escapeHtml(c.nameEn) +
            '</option>'
          );
        })
        .join('');

    const hospitalCardsHtml = filtered.length
      ? filtered
        .map(function (h) {
          const favObj = {
            id: h.id,
            type: 'hospital',
            title: h.nameEn || h.nameHi,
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
                escapeHtml(h.nameEn || h.nameHi) +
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
            escapeHtml(h.nameEn || h.nameHi) +
            '</h3>' +
            renderRatingMetaHtml(h) +
            '</div>' +
            favButtonHtml(favObj) +
            '</div>' +
            '<div class="info-block-list">' +
            '<div class="info-row"><span class="info-row-icon">📍</span><div><strong>Address:</strong> ' +
            escapeHtml(h.address) +
            '</div></div>' +
            '<div class="info-row"><span class="info-row-icon">📞</span><div><strong>Contact:</strong> ' +
            escapeHtml(h.phone) +
            (h.email ? '<br><span class="text-muted">Email: ' + escapeHtml(h.email) + '</span>' : '') +
            '</div></div>' +
            '</div>' +
            '<div><strong style="font-size:0.88rem;">Specialties:</strong>' +
            '<div class="tag-row mt-1">' +
            h.specialties
              .map(function (sp) {
                return '<span class="tag">' + escapeHtml(sp) + '</span>';
              })
              .join('') +
            '</div></div>' +
            '<div><strong style="font-size:0.88rem;">Facilities:</strong> <span class="text-muted" style="font-size:0.88rem;">' +
            escapeHtml(h.facilities.join(' • ')) +
            '</span></div>' +
            '<div><span class="badge badge-verified">✓ ' +
            escapeHtml(h.verifiedSource) +
            '</span></div>' +
            '<div><span class="badge badge-verify-pending">⚠️ Pending verification</span> <span style="font-size:0.82rem;color:var(--warn-text);">' +
            escapeHtml(h.pendingNote) +
            '</span></div>' +
            '<div class="card-actions">' +
            '<a href="' +
            escapeHtml(h.mapUrl) +
            '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">📍 Map Link</a>' +
            '<a href="' +
            escapeHtml(h.officialUrl) +
            '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🌐 Official Website</a>' +
            '</div>' +
            '</article>'
          );
        })
        .join('')
      : '<div class="empty-state"><h3>No Hospitals Found</h3><p>Try changing your filters or search query.</p></div>';

    const servicesHtml = services
      .map(function (s) {
        return (
          '<div class="card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
          '<h3 class="card-title">' +
          escapeHtml(s.nameEn || s.nameHi) +
          '</h3>' +
          '<span class="badge badge-primary" style="font-size:0.95rem;">' +
          escapeHtml(s.number) +
          '</span>' +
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
      '<div class="breadcrumb"><a href="#home">Home</a> / <span>Hospitals &amp; Emergency Services</span></div>' +
      '<h1>🏥 Hospitals &amp; Essential Emergency Services</h1>' +
      '<p>Verified addresses, specialties, and contact numbers for government, trust, and private hospitals across Madhya Pradesh.</p>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      '<div class="notice-box notice-emergency">' +
      '<span style="font-size:1.5rem;">🚨</span>' +
      '<div>' +
      '<strong>Emergency Advisory:</strong> In any critical medical emergency, accident, or life-threatening situation, do not wait to browse listings — immediately dial <strong>108 (Ambulance)</strong>, <strong>112 (Emergency Response)</strong>, or <strong>104 (Health Helpline)</strong>.' +
      '</div>' +
      '</div>' +
      '<div class="sos-quick-bar">' +
      '<div style="font-size:0.86rem;"><strong>📞 Quick Emergency Contacts:</strong> 112 (Police/SOS) • 108 (Ambulance) • 104 (Health) • 1090 (Women) • 1800-233-7777 (MP Tourism)</div>' +
      '<button type="button" id="copy-sos-btn" class="btn btn-primary btn-sm">📋 Copy Emergency Card</button>' +
      '</div>' +

      '<div class="notice-box notice-guide">' +
      '<span style="font-size:1.4rem;">🧭</span>' +
      '<div>' +
      '<strong>How to Choose the Right Hospital (We Never Rank Any Single Hospital as “Best”):</strong> Base your choice on <strong>(1) Required specialty</strong> (cardiac, trauma, general), <strong>(2) Distance/travel time</strong>, <strong>(3) Available facilities</strong> (ICU, blood bank, Ayushman/insurance panel), and <strong>(4) Verified accreditation (NABH / Govt status)</strong>.' +
      '</div>' +
      '</div>' +

      '<div class="filter-bar">' +
      '<select id="hosp-city-select" class="select-control" aria-label="Select city">' +
      cityOptsHtml +
      '</select>' +
      '<select id="hosp-type-select" class="select-control" aria-label="Select hospital type">' +
      '<option value="all" ' +
      (state.hospitalsFilter.type === 'all' ? 'selected' : '') +
      '>All Types (Govt / Trust / Private)</option>' +
      '<option value="govt" ' +
      (state.hospitalsFilter.type === 'govt' ? 'selected' : '') +
      '>Government Medical Colleges / Hospitals</option>' +
      '<option value="private" ' +
      (state.hospitalsFilter.type === 'private' ? 'selected' : '') +
      '>Trust &amp; Private Hospitals</option>' +
      '</select>' +
      '<select id="hosp-sort-select" class="select-control" aria-label="Sort results">' +
      '<option value="rating_desc" ' + (state.hospitalsFilter.sort === 'rating_desc' ? 'selected' : '') + '>⭐ Highest Rated First</option>' +
      '<option value="name_asc" ' + (state.hospitalsFilter.sort === 'name_asc' ? 'selected' : '') + '>🔤 Name (A–Z)</option>' +
      '</select>' +
      '<input id="hosp-search-input" type="search" class="input-control" style="flex:1;" placeholder="Search hospital or specialty (e.g. Cardiology, MY, AIIMS, Bhopal)..." value="' +
      escapeHtml(state.hospitalsFilter.query) +
      '" />' +
      '</div>' +

      '<p class="text-muted mb-2">Showing <strong>' +
      filtered.length +
      '</strong> hospitals</p>' +
      '<div class="grid-cards">' +
      hospitalCardsHtml +
      '</div>' +

      '<div class="section-head mt-3" style="margin-top:36px;">' +
      '<div>' +
      '<h2 class="section-title">☎️ Essential Madhya Pradesh Helplines</h2>' +
      '<p class="section-subtitle">Official toll-free numbers for medical, police, travel, and civic support.</p>' +
      '</div>' +
      '</div>' +
      '<div class="grid-cards">' +
      servicesHtml +
      '</div>' +

      renderSourcesBox(
        [
          { label: 'Indore District Hospital Directory (indore.nic.in)', url: 'https://indore.nic.in' },
          { label: 'AIIMS Bhopal (aiimsbhopal.edu.in)', url: 'https://www.aiimsbhopal.edu.in' },
          { label: 'GMC Bhopal / GRMC Gwalior / NSCBMC Jabalpur / BMC Sagar / SSMC Rewa', url: 'https://www.nscbmc.ac.in' },
          { label: 'Bombay Hospital / Choithram / Medanta / CARE CHL Official Portals', url: 'https://www.medanta.org' }
        ],
        LAST_UPDATED_GLOBAL,
        'Live bed availability, doctor OPD timings, consultation fees, and verified reviews vary daily — confirm by calling hospital helpdesks.'
      ) +
      '</div>' +
      '</section>' +
      renderEducationHealthcareSystemsSection()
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
      '<option value="">-- Select Any of 55 Districts --</option>' +
      sortedDistricts
        .map(function (d) {
          const target = d.cityId ? '#city/' + d.cityId : '#district/' + d.slug;
          return (
            '<option value="' +
            escapeHtml(target) +
            '">' +
            escapeHtml(d.en) +
            ' — ' +
            escapeHtml(d.divisionHi) +
            '</option>'
          );
        })
        .join('');

    const divTabsHtml =
      '<button type="button" class="division-pill ' +
      (state.homeDistrictDivision === 'all' ? 'active' : '') +
      '" data-home-div="all">All 10 Divisions (' +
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
            escapeHtml((div.nameEn || div.nameHi).replace(' Division', '')) +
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
              state.lang === 'hi'
                ? escapeHtml(d.hi) + ' (' + escapeHtml(d.en) + ')'
                : escapeHtml(d.en);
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
        '<p class="text-muted mt-2" style="font-size:0.82rem;margin-bottom:0;">Districts matched: <strong>' +
        visibleDistricts.length +
        '</strong> • Click any district to explore its <strong>hospitals, colleges, hotels, restaurants (sorted by rating)</strong> and travel guide.</p>'
        : '<p class="text-muted" style="margin:8px 0 0;">No district found for “' +
        escapeHtml(state.homeDistrictQuery) +
        '” — try another name.</p>'
      : '<div class="district-search-hint">' +
      '<span>🔍 Type any district above (e.g. <strong>Indore, Dhar, Maihar, Sagar, Rewa</strong>), or pick from the dropdown / divisions.</span>' +
      '</div>';

    return (
      '<div class="district-explorer-box">' +
      '<div class="district-picker-bar">' +
      '<input id="home-district-search" type="search" class="input-control" placeholder="Search any of the 55 districts..." value="' +
      escapeHtml(state.homeDistrictQuery) +
      '" />' +
      '<select id="home-district-select" class="select-control" aria-label="Choose from all 55 MP districts">' +
      selectOpts +
      '</select>' +
      '<a href="#districts" class="btn btn-secondary">All 55 Districts &amp; Map →</a>' +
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
        '<h2>District Not Found</h2><p>Please select a district from the list of 55 Madhya Pradesh districts.</p>' +
        '<a href="#districts" class="btn btn-primary mt-2">View All 55 Districts</a></div></div></section>'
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
      title: foundDist.en + ' District',
      subtitle: (foundDiv.nameEn || foundDiv.nameHi) + ' • ' + foundDiv.regionHi,
      route: '#district/' + foundDist.slug
    };

    const instSummaryCardHtml = renderSingleDistrictInstitutionalCard(foundDist.slug);

    return (
      '<section class="page-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">Home</a> / <a href="#districts">55 Districts</a> / <span>' +
      escapeHtml(foundDist.en) +
      '</span></div>' +
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:14px;">' +
      '<div>' +
      '<span class="badge" style="background:rgba(255,255,255,0.18);color:#FFE082;margin-bottom:8px;">' +
      escapeHtml(foundDiv.nameEn || foundDiv.nameHi) +
      ' • ' +
      escapeHtml(foundDiv.regionHi) +
      '</span>' +
      '<h1>📍 ' +
      escapeHtml(foundDist.en) +
      ' District</h1>' +
      '<p>District Headquarters: ' +
      escapeHtml(getDistrictHeadquarters(foundDist)) +
      ' • Division HQ: ' +
      escapeHtml(foundDiv.hq) +
      ' • One of 55 Districts of Madhya Pradesh</p>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      favButtonHtml(favObj) +
      '<a href="' +
      escapeHtml(mapUrl) +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">📍 Google Map</a>' +
      '<a href="' +
      escapeHtml(foundDist.nicUrl || 'https://mp.gov.in') +
      '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🌐 Official Portal</a>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      renderDistrictSwitcherBar(foundDist.slug) +
      renderDistrictDailyEnvCard(foundDist, foundDiv) +
      renderDistrictPlaceFinder(foundDist.slug, foundDist.cityId || foundDiv.cityPageId || '', foundDist.en, foundDist.en, '#district/' + foundDist.slug, routeQuery) +
      '<div class="notice-box notice-emergency mt-2">' +
      '<span>🚨</span>' +
      '<div><strong>Emergency &amp; Local Helplines:</strong> Police/Fire: <strong>112</strong> • Ambulance: <strong>108</strong> • Health: <strong>104</strong> • CM Helpline: <strong>181</strong> • Tourism: <strong>1800-233-7777</strong> • Rail: <strong>139</strong> • Women: <strong>1091</strong> | <em>Tip: ' +
      escapeHtml(getRegionalClimateProfile(foundDiv.id).tipsHi) +
      '</em></div>' +
      '</div>' +
      '<div class="grid-2">' +
      '<div class="card">' +
      '<h2 class="card-title">✨ District Overview &amp; Highlights</h2>' +
      '<p>' +
      escapeHtml(
        foundDist.highlights ||
        'A key district in ' + (foundDiv.nameEn || foundDiv.nameHi) + ' of Madhya Pradesh.'
      ) +
      '</p>' +
      '<div class="info-block-list mt-2">' +
      '<div class="info-row"><span class="info-row-icon">🏛️</span><div><strong>Division:</strong> ' +
      escapeHtml(foundDiv.nameEn || foundDiv.nameHi) +
      ' • HQ: ' +
      escapeHtml(foundDiv.hq) +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🧭</span><div><strong>Region:</strong> ' +
      escapeHtml(foundDiv.regionHi) +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🌤️</span><div><strong>Best Time to Visit:</strong> ' +
      escapeHtml(foundDist.bestTime || 'October to March') +
      '</div></div>' +
      renderDistrictLanguagesHtml(foundDist, foundDiv) +
      '</div>' +
      '</div>' +

      '<div class="card">' +
      '<h2 class="card-title">🚆 How to Reach (Train, Road &amp; Airport)</h2>' +
      '<div class="info-block-list">' +
      '<div class="info-row"><span class="info-row-icon">🚆</span><div><strong>Rail:</strong> ' +
      escapeHtml(foundDist.train || 'Accessible via nearby railway junction.') +
      '</div></div>' +
      '<div class="info-row"><span class="info-row-icon">🚌</span><div><strong>Road &amp; Bus:</strong> ' +
      escapeHtml(foundDist.road || 'Connected via state and national highways.') +
      ' <span class="text-muted">(Live bus fares &amp; schedules pending verification.)</span></div></div>' +
      '<div class="info-row"><span class="info-row-icon">✈️</span><div><strong>Nearest Airport:</strong> ' +
      escapeHtml(foundDist.airport || 'Connected by road to nearest regional airport.') +
      '</div></div>' +
      '</div>' +
      '</div>' +
      '</div>' +

      '<div class="grid-2 mt-3">' +
      '<div class="card">' +
      '<h2 class="card-title">🏞️ Famous Places &amp; Attractions</h2>' +
      '<ul class="sources-list" style="font-size:0.96rem;color:var(--text);">' +
      (foundDist.famousPlaces || [])
        .map(function (fp) {
          return '<li>' + escapeHtml(fp) + '</li>';
        })
        .join('') +
      '</ul>' +
      '<div class="card-actions">' +
      '<a href="#places" class="btn btn-secondary btn-sm">Explore All Places to Visit →</a>' +
      '</div>' +
      '</div>' +

      '<div class="card">' +
      '<h2 class="card-title">🍲 Local Food, Culture &amp; Festivals</h2>' +
      '<p>' +
      escapeHtml(foundDist.foodAndCulture || 'Traditional central Indian culture and local festivals.') +
      '</p>' +
      '<div class="notice-box notice-verify" style="margin-bottom:10px;">' +
      '<span>⚠️</span><div>Street-level eatery addresses, ticket rates, and district hospital OPD slots are <strong>Pending verification</strong>.</div>' +
      '</div>' +
      '<div class="card-actions">' +
      (foundDist.cityId
        ? '<a href="#city/' +
          escapeHtml(foundDist.cityId) +
          '" class="btn btn-primary btn-sm">Open Full City Guide →</a>'
        : hubCity
          ? '<a href="#city/' +
            escapeHtml(hubCity.id) +
            '" class="btn btn-primary btn-sm">Divisional City: ' +
            escapeHtml(hubCity.nameEn) +
            ' →</a>'
          : '') +
      '<a href="#hospitals" class="btn btn-outline btn-sm">Hospitals &amp; 108/112 Services</a>' +
      '</div>' +
      '</div>' +
      '</div>' +

      instSummaryCardHtml +

      renderDistrictFolderDirectorySection(foundDist.slug) +

      renderSourcesBox(
        [
          { label: foundDist.en + ' Official District Portal', url: foundDist.nicUrl || 'https://mp.gov.in' },
          { label: 'Government of Madhya Pradesh (mp.gov.in)', url: 'https://mp.gov.in' },
          { label: 'MP Tourism Board (mptourism.com)', url: 'https://www.mptourism.com' }
        ],
        LAST_UPDATED_GLOBAL,
        'Major landmarks and rail/highway routes are verified; local shop addresses, live bus timetables, and district hospital schedules are pending verification.'
      ) +
      '</div>' +
      '</section>'
    );
  }

  function renderDistrictsPage() {
    const divisions = DATA.divisions || [];
    const q = state.districtsFilter.query.trim().toLowerCase();

    const divOptions =
      '<option value="all">All 10 Divisions</option>' +
      divisions
        .map(function (d) {
          return (
            '<option value="' +
            escapeHtml(d.id) +
            '" ' +
            (state.districtsFilter.division === d.id ? 'selected' : '') +
            '>' +
            escapeHtml(d.nameEn || d.nameHi) +
            ' (' +
            d.districts.length +
            ' Districts)</option>'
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
          return (dist.hi + ' ' + dist.en + ' ' + d.nameEn + ' ' + d.regionHi)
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
            escapeHtml(d.nameEn || d.nameHi) +
            '</h3>' +
            '<div class="card-subtitle-en">HQ: ' +
            escapeHtml(d.hq) +
            '</div>' +
            '</div>' +
            '<span class="badge badge-primary">' +
            d.matchedDistricts.length +
            ' Districts</span>' +
            '</div>' +
            '<div class="tag-row">' +
            d.matchedDistricts
              .map(function (dist) {
                const targetHash = dist.cityId ? '#city/' + dist.cityId : '#district/' + dist.slug;
                const distLabel =
                  state.lang === 'hi'
                    ? escapeHtml(dist.hi) + ' (' + escapeHtml(dist.en) + ')'
                    : escapeHtml(dist.en);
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
              '" class="btn btn-outline btn-sm">Open Major Divisional City →</a></div>'
              : '') +
            '</article>'
          );
        })
        .join('')
      : '<div class="empty-state"><h3>No Districts Found</h3><p>Try searching another district name.</p></div>';

    const selectedSlug = state.selectedMapDistrictSlug || 'indore';
    const selectedMeta = getDistrictMetaBySlugOrCity(selectedSlug);
    const activeDist = selectedMeta && selectedMeta.dist ? selectedMeta.dist : null;
    const activeDiv = selectedMeta && selectedMeta.div ? selectedMeta.div : null;
    const selectedDistrictCardHtml = activeDist && activeDiv
      ? renderDistrictSwitcherBar(activeDist.slug) +
        renderDistrictDailyEnvCard(activeDist, activeDiv) +
        '<div class="card mt-2 mb-3">' +
        '<div class="card-header">' +
        '<div>' +
        '<span class="badge badge-primary">' + escapeHtml(activeDiv.nameEn || activeDiv.nameHi) + ' • ' + escapeHtml(activeDiv.regionHi) + '</span>' +
        '<h2 class="card-title mt-1">📍 Selected District Info: ' + escapeHtml(activeDist.en) + ' (HQ: ' + escapeHtml(getDistrictHeadquarters(activeDist)) + ')</h2>' +
        '</div>' +
        '<a href="#district/' + escapeHtml(activeDist.slug) + '" class="btn btn-primary btn-sm">Open Full ' + escapeHtml(activeDist.en) + ' Page →</a>' +
        '</div>' +
        '<p style="margin:6px 0 10px;">' + escapeHtml(activeDist.highlights) + '</p>' +
        '<div class="info-block-list">' +
        '<div class="info-row"><span class="info-row-icon">🏞️</span><div><strong>Famous Places:</strong> ' + escapeHtml((activeDist.famousPlaces || []).join(' • ')) + '</div></div>' +
        '<div class="info-row"><span class="info-row-icon">🍲</span><div><strong>Local Food &amp; Culture:</strong> ' + escapeHtml(activeDist.foodAndCulture) + '</div></div>' +
        '<div class="info-row"><span class="info-row-icon">🚆</span><div><strong>Transport:</strong> ' + escapeHtml([activeDist.train, activeDist.road, activeDist.airport].filter(Boolean).join(' • ')) + '</div></div>' +
        renderDistrictLanguagesHtml(activeDist, activeDiv) +
        '</div>' +
        '</div>'
      : '';

    return (
      '<section class="page-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">Home</a> / <span>Districts &amp; Map</span></div>' +
      '<h1>🗺️ 10 Divisions &amp; 55 Districts of Madhya Pradesh</h1>' +
      '<p>View live Weather, Humidity, Rainfall, US AQI, District Overview, Interactive Map, and Institutional Data for all 55 districts.</p>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      selectedDistrictCardHtml +
      renderMpMapSection() +
      '</div>' +
      '</section>' +

      '<section class="section section-alt">' +
      '<div class="container">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">Complete Division &amp; District Directory (55 Districts)</h2>' +
      '<p class="section-subtitle">Click starred (★) districts for full major-city guides, or click any district for its dedicated page.</p>' +
      '</div>' +
      '</div>' +
      '<div class="filter-bar">' +
      '<select id="dist-div-select" class="select-control" aria-label="Select division">' +
      divOptions +
      '</select>' +
      '<input id="dist-search-input" type="search" class="input-control" style="flex:1;" placeholder="Search district (e.g. Mauganj, Dhar, Satna, Panna, Ratlam)..." value="' +
      escapeHtml(state.districtsFilter.query) +
      '" />' +
      '</div>' +
      '<div class="grid-cards">' +
      divCardsHtml +
      '</div>' +
      renderMpLanguagesSection() +
      renderSourcesBox(
        [{ label: 'Government of Madhya Pradesh Official Portal (mp.gov.in)', url: 'https://mp.gov.in' }],
        LAST_UPDATED_GLOBAL,
        'Granular tehsil-level local guides for smaller districts are pending verification.'
      ) +
      '</div>' +
      '</section>' +

      renderDistrictCompareTool() +
      renderDistrictDirectoryTableSection() +
      renderStateOverviewSection()
    );
  }

  function renderRoadReportPage() {
    const allDistricts = getAllDistrictsFlat().sort(function (a, b) {
      return a.en.localeCompare(b.en);
    });
    const draft = state.roadDraft;
    const issueTypes = [
      'Deep Potholes',
      'Broken / Stripped Asphalt',
      'Waterlogging / Flooding',
      'Sunken Road / Shoulder Erosion',
      'Open Manhole / Drain Hazard'
    ];

    const distOpts = allDistricts
      .map(function (d) {
        return (
          '<option value="' +
          escapeHtml(d.slug) +
          '" ' +
          (draft.districtSlug === d.slug ? 'selected' : '') +
          '>' +
          escapeHtml(d.en) +
          '</option>'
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
      { label: 'Indore', lat: 22.7196, lng: 75.8577, slug: 'indore' },
      { label: 'Bhopal', lat: 23.2599, lng: 77.4126, slug: 'bhopal' },
      { label: 'Gwalior', lat: 26.2183, lng: 78.1828, slug: 'gwalior' },
      { label: 'Jabalpur', lat: 23.1815, lng: 79.9864, slug: 'jabalpur' },
      { label: 'Ujjain', lat: 23.1765, lng: 75.7885, slug: 'ujjain' },
      { label: 'Sagar', lat: 23.8388, lng: 78.7378, slug: 'sagar' },
      { label: 'Rewa', lat: 24.5362, lng: 81.3037, slug: 'rewa' }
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
        '<span class="badge badge-verified">✓ Road Report Submitted!</span>' +
        '<h2 class="card-title mt-1">Report Saved</h2>' +
        '<p>Your report is saved locally and queued for Supabase cloud sync when connected. You can also copy the details below and forward them to <strong>CM Helpline 181</strong> or your local municipal corporation / PWD.</p>' +
        (latest
          ? (function () {
              const safePhoto = safeImageDataUrl(latest.photoDataUrl);
              const latStr = safeCoord(latest.pinLat, 22.7196, -90, 90).toFixed(5);
              const lngStr = safeCoord(latest.pinLng, 75.8577, -180, 180).toFixed(5);
              return (
                '<div class="road-report-item">' +
                (safePhoto ? '<img src="' + escapeHtml(safePhoto) + '" alt="Damaged road photo" class="road-thumb" />' : '') +
                '<div><strong>District:</strong> ' +
                escapeHtml(latest.districtName) +
                '</div>' +
                (latest.manualAddress ? '<div><strong>Location / Address:</strong> ' + escapeHtml(latest.manualAddress) + '</div>' : '') +
                (latest.pinPlaced
                  ? '<div><strong>Map Pin:</strong> ' +
                    latStr +
                    ', ' +
                    lngStr +
                    ' (<a href="https://www.google.com/maps?q=' +
                    latStr +
                    ',' +
                    lngStr +
                    '" target="_blank" rel="noopener noreferrer">Open in Google Maps</a>)</div>'
                  : '') +
                '<div><strong>Issue:</strong> ' +
                escapeHtml(latest.issueType) +
                ' — ' +
                escapeHtml(latest.description) +
                '</div>' +
                '</div>'
              );
            })()
          : '') +
        '<div class="card-actions">' +
        '<button type="button" id="road-copy-latest" class="btn btn-secondary btn-sm">📋 Copy Report Details</button>' +
        '<a href="tel:181" class="btn btn-outline btn-sm">📞 Call CM Helpline 181</a>' +
        '<button type="button" id="road-new-btn" class="btn btn-primary btn-sm">➕ Submit Another Report</button>' +
        '</div>' +
        '</div>';
    } else {
      formHtml =
        '<div class="card">' +
        '<span class="badge badge-primary">Citizen Report Form (Mobile &amp; Desktop Friendly)</span>' +
        '<h2 class="card-title mt-1">Report Damaged Road Details</h2>' +

        '<div class="feedback-form-group mt-2">' +
        '<label for="road-photo-input" class="feedback-label">1. Upload Road Photo or Capture from Camera</label>' +
        (safeImageDataUrl(draft.photoDataUrl)
          ? '<div class="photo-preview-box">' +
            '<img src="' +
            escapeHtml(safeImageDataUrl(draft.photoDataUrl)) +
            '" alt="Uploaded damaged road photo" />' +
            '</div>' +
            '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">' +
            '<label for="road-photo-input" class="btn btn-outline btn-sm" style="cursor:pointer;">🔄 Change Photo</label>' +
            '<button type="button" id="road-photo-remove" class="btn btn-outline btn-sm">🗑️ Remove Photo</button>' +
            '</div>'
          : '<label for="road-photo-input" class="photo-upload-zone" style="display:block;">' +
            '<div style="font-size:1.8rem;">📷</div>' +
            '<strong>Tap here to select a photo or open mobile camera</strong>' +
            '<div class="text-muted" style="font-size:0.84rem;">JPG, PNG, or mobile camera photo (auto-compressed cleanly)</div>' +
            '</label>') +
        '<input id="road-photo-input" type="file" accept="image/*" capture="environment" style="display:none;" />' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label class="feedback-label">2. Share Road Location (Enter Address OR Pin on Map) *</label>' +
        '<div class="grid-2">' +
        '<div>' +
        '<label for="road-district-select" style="font-size:0.86rem;font-weight:700;">District:</label>' +
        '<select id="road-district-select" class="select-control" style="width:100%;margin-top:4px;">' +
        distOpts +
        '</select>' +
        '</div>' +
        '<div>' +
        '<label for="road-manual-address" style="font-size:0.86rem;font-weight:700;">Road Name / Street Address (Manual):</label>' +
        '<input id="road-manual-address" type="text" class="input-control" style="width:100%;margin-top:4px;" placeholder="e.g. Vijay Nagar Square, A.B. Road" value="' +
        escapeHtml(draft.manualAddress) +
        '" />' +
        '</div>' +
        '</div>' +

        '<div class="mt-2">' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">' +
        '<span style="font-size:0.88rem;font-weight:700;color:var(--indigo);">Or Pin Location on the Map:</span>' +
        '<button type="button" id="road-gps-btn" class="btn btn-secondary btn-sm">📍 Use My Current GPS Location</button>' +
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
          ? '✅ <strong>Pin Placed:</strong> ' + draft.pinLat.toFixed(5) + ', ' + draft.pinLng.toFixed(5)
          : '💡 Click or tap anywhere on the map to drop a pin (center: ' +
            draft.pinLat.toFixed(4) +
            ', ' +
            draft.pinLng.toFixed(4) +
            ')') +
        '</span>' +
        '<a href="' +
        escapeHtml(pinGmapLink) +
        '" target="_blank" rel="noopener noreferrer">Verify in Google Maps ↗</a>' +
        '</div>' +
        '</div>' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label class="feedback-label">3. Select Issue Type</label>' +
        '<div class="feedback-chip-group">' +
        issueChipsHtml +
        '</div>' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label for="road-description" class="feedback-label">4. Short Description of the Problem *</label>' +
        '<textarea id="road-description" class="feedback-textarea" placeholder="e.g. Deep potholes near the main intersection causing hazards for two-wheelers...">' +
        escapeHtml(draft.description) +
        '</textarea>' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label for="road-reporter-name" class="feedback-label">Your Name (Optional)</label>' +
        '<input id="road-reporter-name" type="text" class="input-control" style="width:100%;" placeholder="Optional name" value="' +
        escapeHtml(draft.reporterName) +
        '" />' +
        '</div>' +

        '<div class="card-actions">' +
        '<button type="button" id="road-submit-btn" class="btn btn-primary">✓ Submit Road Report</button>' +
        '</div>' +
        '</div>';
    }

    const reportsListHtml = state.roadReports.length
      ? state.roadReports
          .slice(0, 6)
          .map(function (rep, idx) {
            const safePhoto = safeImageDataUrl(rep.photoDataUrl);
            const latStr = safeCoord(rep.pinLat, 22.7196, -90, 90).toFixed(5);
            const lngStr = safeCoord(rep.pinLng, 75.8577, -180, 180).toFixed(5);
            return (
              '<div class="road-report-item">' +
              (safePhoto ? '<img src="' + escapeHtml(safePhoto) + '" alt="Road report photo" class="road-thumb" />' : '') +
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
              '" style="padding:2px 7px;font-size:0.74rem;" aria-label="Remove local entry">✕</button>' +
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
                  latStr +
                  ',' +
                  lngStr +
                  '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">🗺️ View Pinned Location</a>'
                : '') +
              '</div>'
            );
          })
          .join('')
      : '<p class="text-muted" style="margin:0;">No damaged road reports submitted yet.</p>';

    return (
      '<section class="page-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">Home</a> / <span>Road Damage Report</span></div>' +
      '<h1>🛣️ Report a Damaged Road</h1>' +
      '<p>Upload a photo, type a street address or drop a pin on the map, and describe the issue.</p>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      renderSupabaseStatusBanner() +
      '<div class="notice-box notice-guide">' +
      '<span>ℹ️</span>' +
      '<div><strong>Notice:</strong> Road reports are stored locally and synced with Supabase when connected. To escalate an official municipal complaint, copy the report details and submit to <a href="tel:181"><strong>CM Helpline 181</strong></a> or your city municipal portal.</div>' +
      '</div>' +
      '<div class="road-report-grid">' +
      '<div>' +
      formHtml +
      '</div>' +
      '<aside class="card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
      '<h3 class="card-title">📋 Recent Road Reports (' +
      state.roadReports.length +
      ')</h3>' +
      (state.roadReports.length
        ? '<button type="button" id="road-clear-all" class="btn btn-outline btn-sm">Clear Local</button>'
        : '') +
      '</div>' +
      '<p class="text-muted" style="font-size:0.84rem;margin-top:0;">Recent reports with uploaded photos and map pin links appear here.</p>' +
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
              firstSpan.innerHTML = '✅ <strong>Pin Placed:</strong> ' + lat.toFixed(5) + ', ' + lng.toFixed(5);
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
      '<svg viewBox="0 0 600 310" width="100%" height="310" role="img" aria-label="Madhya Pradesh Location Pin Pad">' +
      '<rect width="600" height="310" fill="#FFFDF8"/>' +
      '<path d="M245,28 L315,24 L345,58 L320,92 L370,112 L435,105 L530,102 L572,140 L540,198 L485,228 L442,272 L370,292 L310,265 L245,290 L180,278 L110,285 L68,242 L95,195 L130,155 L155,122 L212,110 L225,64 Z" fill="#F4EDE0" stroke="#E85D26" stroke-width="2"/>' +
      '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="8" fill="#C62828" stroke="#FFFFFF" stroke-width="2.5"/>' +
      '<text x="14" y="24" font-size="12" font-weight="700" fill="#122B4A">Click anywhere on the map to pin location (Offline Pin Pad)</text>' +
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
      1: '1/5 — Needs Improvement',
      2: '2/5 — Fair',
      3: '3/5 — Good',
      4: '4/5 — Very Good',
      5: '5/5 — Excellent!'
    };
    const categories = [
      'General Experience',
      'Map & District Guides',
      'Indore & Food Culture',
      'Places & Tourism',
      'Hospitals & Helplines',
      'Report Error / Suggest Update'
    ];
    const likedOptions = [
      'Clean & vibrant design',
      '55 Districts map & details',
      'Indore food & city guide',
      'Hospitals & 108/112 helplines',
      'Language switcher options',
      'Easy mobile navigation'
    ];
    const improveOptions = [
      'Add more local listings',
      'More transport schedules',
      'Improve map interactivity',
      'Add hospitals in more towns',
      'Expand local translations',
      'Add more verified photos'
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
        '<span class="badge badge-verified">✓ Your feedback has been saved!</span>' +
        '<h2 class="card-title mt-1">Thank You for Your Feedback!</h2>' +
        '<p>Your rating and comments are saved and synced with Supabase when connected. You can also copy a summary below.</p>' +
        (latest
          ? '<div class="feedback-review-list">' +
            '<div><strong>Rating:</strong> ' +
            escapeHtml(ratingLabels[latest.rating] || latest.rating + '/5') +
            '</div>' +
            (latest.category ? '<div><strong>Category:</strong> ' + escapeHtml(latest.category) + '</div>' : '') +
            (latest.liked.length ? '<div><strong>What You Liked:</strong> ' + escapeHtml(latest.liked.join(', ')) + '</div>' : '') +
            (latest.improve.length ? '<div><strong>Suggestions:</strong> ' + escapeHtml(latest.improve.join(', ')) + '</div>' : '') +
            (latest.comments ? '<div><strong>Comments:</strong> ' + escapeHtml(latest.comments) + '</div>' : '') +
            '</div>'
          : '') +
        '<div class="card-actions">' +
        '<button type="button" id="fb-copy-btn" class="btn btn-secondary btn-sm">📋 Copy Feedback</button>' +
        '<button type="button" id="fb-reset-btn" class="btn btn-primary btn-sm">➕ Write New Feedback</button>' +
        '<a href="#home" class="btn btn-outline btn-sm">Back to Home</a>' +
        '</div>' +
        '</div>';
    } else if (draft.step === 'review') {
      formBodyHtml =
        '<div class="feedback-review-box">' +
        '<span class="badge badge-primary">Step 2/2 — Review Before Submit</span>' +
        '<h2 class="card-title mt-1">Please Review Your Feedback</h2>' +
        '<div class="feedback-review-list">' +
        '<div><strong>Experience Rating:</strong> ' +
        escapeHtml(ratingLabels[draft.rating] || 'Not selected') +
        '</div>' +
        '<div><strong>Category (Optional):</strong> ' +
        escapeHtml(draft.category || 'None selected') +
        '</div>' +
        '<div><strong>What You Liked:</strong> ' +
        escapeHtml(draft.liked.length ? draft.liked.join(', ') : 'None selected') +
        '</div>' +
        '<div><strong>Suggestions to Improve:</strong> ' +
        escapeHtml(draft.improve.length ? draft.improve.join(', ') : 'None selected') +
        '</div>' +
        '<div><strong>Additional Comments:</strong> ' +
        escapeHtml(draft.comments.trim() || 'No extra comments') +
        '</div>' +
        (draft.visitorName.trim()
          ? '<div><strong>Name / City:</strong> ' + escapeHtml(draft.visitorName.trim()) + '</div>'
          : '') +
        '</div>' +
        '<div class="card-actions">' +
        '<button type="button" id="fb-submit-btn" class="btn btn-primary">✓ Submit Feedback</button>' +
        '<button type="button" id="fb-edit-btn" class="btn btn-outline">✏️ Edit Details</button>' +
        '</div>' +
        '</div>';
    } else {
      formBodyHtml =
        '<div class="card">' +
        '<span class="badge badge-indigo">Step 1/2 — Quick Feedback Form</span>' +
        '<h2 class="card-title mt-1">Share Your Experience</h2>' +

        '<div class="feedback-form-group mt-2">' +
        '<label class="feedback-label">1. How was your experience? (Rate Your Experience) *</label>' +
        '<div class="star-rating-row">' +
        starsHtml +
        '</div>' +
        (draft.rating
          ? '<div class="text-muted mt-1" style="font-size:0.85rem;">Selected rating: <strong>' +
            escapeHtml(ratingLabels[draft.rating]) +
            '</strong></div>'
          : '') +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label class="feedback-label">2. Feedback Category (Optional)</label>' +
        '<div class="feedback-chip-group">' +
        catChipsHtml +
        '</div>' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label class="feedback-label">3. What did you like most?</label>' +
        '<div class="feedback-chip-group">' +
        likedChipsHtml +
        '</div>' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label class="feedback-label">4. What could be improved?</label>' +
        '<div class="feedback-chip-group">' +
        improveChipsHtml +
        '</div>' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label for="fb-comments" class="feedback-label">5. Additional Comments or Suggestions</label>' +
        '<textarea id="fb-comments" class="feedback-textarea" placeholder="Share suggestions, district corrections, or feature requests here...">' +
        escapeHtml(draft.comments) +
        '</textarea>' +
        '</div>' +

        '<div class="feedback-form-group">' +
        '<label for="fb-name" class="feedback-label">Your Name or City (Optional)</label>' +
        '<input id="fb-name" type="text" class="input-control" style="width:100%;" placeholder="e.g. Rohit, Indore (optional)" value="' +
        escapeHtml(draft.visitorName) +
        '" />' +
        '</div>' +

        '<div class="card-actions">' +
        '<button type="button" id="fb-review-btn" class="btn btn-primary">Review &amp; Submit →</button>' +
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
              '" style="padding:2px 7px;font-size:0.74rem;" aria-label="Remove local feedback">✕</button>' +
              '</div>' +
              '</div>' +
              (item.category ? '<div class="text-muted" style="font-size:0.8rem;">' + escapeHtml(item.category) + '</div>' : '') +
              (item.comments ? '<p style="margin:6px 0 0;font-size:0.88rem;">' + escapeHtml(item.comments) + '</p>' : '') +
              '</div>'
            );
          })
          .join('')
      : '<p class="text-muted" style="margin:0;">No feedback submitted yet.</p>';

    return (
      '<section class="page-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">Home</a> / <span>Feedback</span></div>' +
      '<h1>💬 Feedback &amp; Reviews</h1>' +
      '<p>Help us improve Apna Madhya Pradesh — rate your experience, share highlights, and suggest updates.</p>' +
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
      '<h3 class="card-title">📝 Recent Feedback</h3>' +
      (state.feedbackHistory.length
        ? '<button type="button" id="fb-clear-history" class="btn btn-outline btn-sm">Clear Local</button>'
        : '') +
      '</div>' +
      '<p class="text-muted" style="font-size:0.84rem;margin-top:0;">Feedback is saved locally in your browser and synced to Supabase when connected.</p>' +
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
          escapeHtml(l.nameEn) +
          '</h3>' +
          '</div>' +
          '</div>' +
          '<p style="margin:0;">' +
          escapeHtml(l.notes) +
          '</p>' +
          '<div class="info-row"><span class="info-row-icon">📍</span><div><strong>Key Regions / Districts:</strong> ' +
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
      '<h2 class="section-title">🗣️ Regional &amp; Tribal Languages of Madhya Pradesh</h2>' +
      '<p class="section-subtitle">Alongside Hindi and English, explore regional languages spoken across Malwa, Nimar, Bundelkhand, Baghelkhand, Chambal, and Satpura–Mahakoshal.</p>' +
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
      '<option value="all">All Cities &amp; Regions</option>' +
      cities
        .map(function (c) {
          return (
            '<option value="' +
            escapeHtml(c.id) +
            '" ' +
            (state.educationFilter.city === c.id ? 'selected' : '') +
            '>' +
            escapeHtml(c.nameEn) +
            '</option>'
          );
        })
        .join('') +
      '<option value="other" ' +
      (state.educationFilter.city === 'other' ? 'selected' : '') +
      '>Other / Statewide Networks</option>';

    const instCardsHtml = filtered.length
      ? filtered
          .map(function (inst) {
            const favObj = {
              id: inst.id,
              type: 'place',
              title: inst.nameEn || inst.nameHi,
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
              escapeHtml(inst.nameEn || inst.nameHi) +
              '</h3>' +
              renderRatingMetaHtml(inst) +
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
              '<div><span class="badge badge-verify-pending">⚠️ Pending verification</span> <span style="font-size:0.82rem;color:var(--warn-text);">' +
              escapeHtml(inst.pendingNote) +
              '</span></div>' +
              '<div class="card-actions">' +
              '<a href="' +
              escapeHtml(inst.officialUrl) +
              '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">🌐 Official Website</a>' +
              '<a href="' +
              escapeHtml(inst.mapUrl) +
              '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">📸 Google Maps Photos &amp; Map</a>' +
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
      : '<div class="empty-state"><h3>No Institutions Found</h3><p>Try changing your category, city, or search filters.</p></div>';

    const portalsHtml = portals
      .map(function (p) {
        return (
          '<div class="card">' +
          '<h3 class="card-title">' +
          escapeHtml(p.nameEn || p.nameHi) +
          '</h3>' +
          '<p style="margin:0;">' +
          escapeHtml(p.desc) +
          '</p>' +
          '<div class="card-actions">' +
          '<a href="' +
          escapeHtml(p.url) +
          '" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Open Portal ↗</a>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    return (
      '<section class="page-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">Home</a> / <span>Education &amp; Languages</span></div>' +
      '<h1>🎓 Schools, Colleges, Universities &amp; MP Languages</h1>' +
      '<p>National institutes (IIT/IIM/AIIMS/MANIT), state universities, colleges, school networks, and official statewide school/college directories.</p>' +
      '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="container">' +
      '<div class="notice-box notice-guide">' +
      '<span>ℹ️</span>' +
      '<div><strong>Transparency &amp; Complete Directory Guidance:</strong> Madhya Pradesh has thousands of schools and hundreds of colleges — major verified institutions and school networks are highlighted here without unverified “best” rankings. For complete block-by-block directories, use the official <strong>UDISE+ Know Your School</strong>, <strong>AISHE</strong>, <strong>MPBSE</strong>, and <strong>MP Education Portal</strong> links below.</div>' +
      '</div>' +

      '<div class="filter-bar">' +
      '<div class="filter-pills" style="flex:1 1 100%;">' +
      catPillsHtml +
      '</div>' +
      '<select id="edu-city-select" class="select-control" aria-label="Filter by city">' +
      cityOptsHtml +
      '</select>' +
      '<select id="edu-sort-select" class="select-control" aria-label="Sort institutions">' +
      '<option value="rating_desc" ' + (state.educationFilter.sort === 'rating_desc' ? 'selected' : '') + '>⭐ Highest Rated First</option>' +
      '<option value="name_asc" ' + (state.educationFilter.sort === 'name_asc' ? 'selected' : '') + '>🔤 Name (A–Z)</option>' +
      '</select>' +
      '<input id="edu-search-input" type="search" class="input-control" style="flex:1;" placeholder="Search institute, university, college, or school (e.g. IIT, DAVV, Holkar, Scindia)..." value="' +
      escapeHtml(state.educationFilter.query) +
      '" />' +
      '</div>' +

      '<p class="text-muted mb-2">Showing <strong>' +
      filtered.length +
      '</strong> verified institutions &amp; school networks</p>' +
      renderGmapsPhotoBarHtml() +
      '<div class="grid-cards grid-listings-wide mt-2">' +
      instCardsHtml +
      '</div>' +

      '<div class="section-head mt-3" style="margin-top:34px;">' +
      '<div>' +
      '<h2 class="section-title">🏛️ Official Statewide School &amp; College Directories</h2>' +
      '<p class="section-subtitle">Official registries covering all government and private schools, board exams, and colleges across all 55 districts.</p>' +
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
        'Admission cutoffs, seat availability, fees, and local school details are pending verification on official institutional portals.'
      ) +
      '</div>' +
      '</section>' +
      renderEducationHealthcareSystemsSection()
    );
  }

  function renderFavoritesPage() {
    const favs = state.favorites;
    const typeLabels = {
      city: 'Cities & Districts',
      place: 'Places to Visit',
      food: 'Food Spots',
      hospital: 'Hospitals',
      hotel: 'Hotels & Stays',
      restaurant: 'Restaurants',
      education: 'Schools & Colleges'
    };

    const itemsHtml = favs.length
      ? '<div class="grid-cards">' +
      favs
        .map(function (f) {
          return (
            '<article class="card">' +
            '<div class="card-header">' +
            '<span class="badge badge-primary">' +
            escapeHtml(typeLabels[f.type] || 'Saved') +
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
            escapeHtml(safeHashRoute(f.route)) +
            '" class="btn btn-primary btn-sm">Open Page →</a>' +
            '</div>' +
            '</article>'
          );
        })
        .join('') +
      '</div>'
      : '<div class="empty-state">' +
      '<h2>No Favorites Saved Yet ❤️</h2>' +
      '<p>Tap “♡ Save” on any city, attraction, food spot, hospital, hotel, or college card to bookmark it here.</p>' +
      '<div class="card-actions" style="justify-content:center;margin-top:16px;">' +
      '<a href="#indore" class="btn btn-primary">Explore Indore Guide</a>' +
      '<a href="#places" class="btn btn-secondary">Explore Places</a>' +
      '</div>' +
      '</div>';

    return (
      '<section class="page-hero">' +
      '<div class="container">' +
      '<div class="breadcrumb"><a href="#home">Home</a> / <span>Favorites</span></div>' +
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">' +
      '<div><h1>❤️ Saved Favorites</h1>' +
      '<p>Saved locally in your browser — and synced automatically to your Supabase account when signed in.</p></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      (!state.supabaseUser ? '<button type="button" id="fav-signin-cta" class="btn btn-outline btn-sm">👤 Sign In to Sync</button>' : '') +
      (favs.length
        ? '<button type="button" id="clear-all-favs" class="btn btn-outline btn-sm">Clear All</button>'
        : '') +
      '</div>' +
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
            '<div style="padding:14px 16px;color:var(--text-muted);">No matches found for “' +
            escapeHtml(searchInput.value) +
            '” — try Indore, Bhopal, Kanha, Poha, or Hospital.</div>';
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
          '<button type="button" class="map-lightbox-close" aria-label="Close">✕ Close</button>' +
          '<img src="assets/mp-55-districts-map.svg" alt="Madhya Pradesh 55 Districts Map" />' +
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
          showToast('Please select an image file only (JPG, PNG, etc.)');
          return;
        }
        const reader = new FileReader();
        reader.onerror = function () {
          showToast('Error reading photo — please try again');
        };
        reader.onload = function (ev) {
          const img = new Image();
          img.onerror = function () {
            showToast('Invalid image file — choose another photo');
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
            showToast('Photo uploaded 📷');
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
          showToast('GPS is not supported in this browser');
          return;
        }
        showToast('Fetching GPS location...');
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            state.roadDraft.pinLat = pos.coords.latitude;
            state.roadDraft.pinLng = pos.coords.longitude;
            state.roadDraft.pinPlaced = true;
            showToast('GPS location pinned 📍');
            render(true);
          },
          function () {
            showToast('GPS permission denied — please enter the address or pin on the map');
          }
        );
      });
    }
    const roadSubmitBtn = document.getElementById('road-submit-btn');
    if (roadSubmitBtn) {
      roadSubmitBtn.addEventListener('click', function () {
        const d = state.roadDraft;
        if (!d.manualAddress.trim() && !d.pinPlaced) {
          showToast('Please enter the road address or pin it on the map 📍');
          return;
        }
        if (!d.description.trim()) {
          showToast('Please add a brief description of the issue');
          return;
        }
        const distObj = getAllDistrictsFlat().find(function (x) { return x.slug === d.districtSlug; });
        const entry = {
          id: generateUniqueId('road'),
          photoDataUrl: safeImageDataUrl(d.photoDataUrl),
          districtSlug: d.districtSlug,
          districtName: distObj ? distObj.en + ' District' : d.districtSlug,
          manualAddress: d.manualAddress.trim(),
          pinLat: safeCoord(d.pinLat, 22.7196, -90, 90),
          pinLng: safeCoord(d.pinLng, 75.8577, -180, 180),
          pinPlaced: d.pinPlaced,
          issueType: d.issueType,
          description: d.description.trim(),
          reporterName: d.reporterName.trim(),
          date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
        };
        state.roadReports.unshift(entry);
        saveRoadReports();
        pushRoadReportToSupabase(entry);
        state.roadDraft.step = 'submitted';
        showToast('Road report submitted! 🛣️');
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
          issueType: 'Deep Potholes',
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
        const latStr = safeCoord(latest.pinLat, 22.7196, -90, 90).toFixed(5);
        const lngStr = safeCoord(latest.pinLng, 75.8577, -180, 180).toFixed(5);
        const txt = [
          'Damaged Road Report - Apna Madhya Pradesh',
          'District: ' + latest.districtName,
          latest.manualAddress ? 'Location: ' + latest.manualAddress : '',
          latest.pinPlaced ? 'Map Pin: https://www.google.com/maps?q=' + latStr + ',' + lngStr : '',
          'Issue: ' + latest.issueType,
          'Description: ' + latest.description,
          latest.reporterName ? 'Reported by: ' + latest.reporterName : ''
        ].filter(Boolean).join('\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            showToast('Report details copied to clipboard 📋');
          });
        }
      });
    }
    const roadClearAll = document.getElementById('road-clear-all');
    if (roadClearAll) {
      roadClearAll.addEventListener('click', function () {
        state.roadReports = [];
        saveRoadReports();
        showToast('Local road reports list cleared');
        render(false);
      });
    }
    document.querySelectorAll('[data-road-delete]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = Number(btn.getAttribute('data-road-delete'));
        if (!Number.isNaN(idx) && state.roadReports[idx]) {
          const removed = state.roadReports.splice(idx, 1)[0];
          saveRoadReports();
          if (removed && removed.id) deleteOwnedRowFromSupabase('road_reports', removed.id);
          showToast(state.supabaseUser ? 'Report removed' : 'Report removed from local view');
          render(false);
        }
      });
    });
    document.querySelectorAll('[data-fb-delete]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = Number(btn.getAttribute('data-fb-delete'));
        if (!Number.isNaN(idx) && state.feedbackHistory[idx]) {
          const removed = state.feedbackHistory.splice(idx, 1)[0];
          saveFeedbackHistory();
          if (removed && removed.id != null) deleteOwnedRowFromSupabase('feedback_entries', removed.id);
          showToast(state.supabaseUser ? 'Feedback removed' : 'Feedback removed from local view');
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
          showToast('Please enter a valid Supabase URL (https://xxxx.supabase.co)');
          return;
        }
        state.supabaseUrlOverride = val;
        try {
          localStorage.setItem(SUPABASE_URL_STORAGE_KEY, val);
        } catch (e) {
          // ignore
        }
        showToast('Connecting to Supabase...');
        syncFromSupabase().then(function (ok) {
          if (ok) showToast('Connected to Supabase successfully ☁️');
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
    if (route.page === 'city' || route.page === 'district' || route.page === 'districts' || route.page === 'indore') {
      const targetKey =
        route.page === 'city'
          ? route.cityId
          : route.page === 'district'
            ? route.slug
            : route.page === 'indore'
              ? 'indore'
              : (state.selectedMapDistrictSlug || 'indore');
      const meta = getDistrictMetaBySlugOrCity(targetKey);
      if (meta && meta.dist) {
        fetchDistrictDailyEnv(meta.dist, meta.div, false);
      }
      if (state.gmapsApiKey && (route.page === 'city' || route.page === 'district')) {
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
        showToast(val ? 'Google Maps API key saved — loading photos...' : 'API key cleared');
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
        showToast('Google Maps API key removed');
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

    // 55-District Institutional Table Filters & CSV/JSON Downloads
    const dirDist = document.getElementById('dir-table-dist');
    if (dirDist) {
      dirDist.addEventListener('change', function () {
        state.districtTableFilter.district = dirDist.value;
        render();
      });
    }
    const dirOwn = document.getElementById('dir-table-own');
    if (dirOwn) {
      dirOwn.addEventListener('change', function () {
        state.districtTableFilter.ownership = dirOwn.value;
        render();
      });
    }
    const dirType = document.getElementById('dir-table-type');
    if (dirType) {
      dirType.addEventListener('change', function () {
        state.districtTableFilter.institutionType = dirType.value;
        render();
      });
    }
    const dirSearch = document.getElementById('dir-table-search');
    if (dirSearch) {
      dirSearch.addEventListener('input', function () {
        state.districtTableFilter.query = dirSearch.value;
        render(true);
      });
    }
    const dirReset = document.getElementById('dir-table-reset');
    if (dirReset) {
      dirReset.addEventListener('click', function () {
        state.districtTableFilter = { district: 'all', ownership: 'all', institutionType: 'all', query: '' };
        render();
      });
    }
    const dlCsvBtn = document.getElementById('download-dir-csv');
    if (dlCsvBtn) {
      dlCsvBtn.addEventListener('click', function () {
        const rows = getFilteredDistrictTableRows();
        const headers = ['District', 'Headquarters', 'Division', 'Region', 'Description', 'LocalFoods', 'Attractions', 'Transport', 'Schools_Govt', 'Schools_Private', 'Colleges_Govt', 'Colleges_Private', 'Universities_Govt', 'Universities_Private', 'Engineering_Govt', 'Engineering_Private', 'Medical_Govt', 'Medical_Private', 'Hospitals_Govt', 'Hospitals_Private', 'Sources_And_Definitions', 'Last_Updated'];
        const csvCell = function (val) {
          return '"' + String(val || '').replace(/"/g, '""') + '"';
        };
        const lines = [headers.join(',')].concat(rows.map(function (r) {
          return [r.district, r.headquarters, r.division, r.region, r.description, r.localFoods, r.attractions, r.transport, r.schoolsGovt, r.schoolsPrivate, r.collegesGovt, r.collegesPrivate, r.universitiesGovt, r.universitiesPrivate, r.engineeringGovt, r.engineeringPrivate, r.medicalGovt, r.medicalPrivate, r.hospitalsGovt, r.hospitalsPrivate, r.sourcesAndDefinition, LAST_UPDATED_GLOBAL].map(csvCell).join(',');
        }));
        triggerDataDownload('mp-55-districts-directory.csv', lines.join('\r\n'), 'text/csv;charset=utf-8;');
      });
    }
    const dlJsonBtn = document.getElementById('download-dir-json');
    if (dlJsonBtn) {
      dlJsonBtn.addEventListener('click', function () {
        const rows = getFilteredDistrictTableRows();
        const payload = JSON.stringify({
          state: 'Madhya Pradesh',
          lastUpdated: LAST_UPDATED_GLOBAL,
          districtCount: rows.length,
          districts: rows
        }, null, 2);
        triggerDataDownload('mp-55-districts-directory.json', payload, 'application/json;charset=utf-8;');
      });
    }

    // Side-by-Side District Comparison Events
    const cmpA = document.getElementById('compare-dist-a');
    if (cmpA) {
      cmpA.addEventListener('change', function () {
        state.compareDistricts.a = cmpA.value;
        render(true);
      });
    }
    const cmpB = document.getElementById('compare-dist-b');
    if (cmpB) {
      cmpB.addEventListener('change', function () {
        state.compareDistricts.b = cmpB.value;
        render(true);
      });
    }
    const cmpSwap = document.getElementById('compare-swap-btn');
    if (cmpSwap) {
      cmpSwap.addEventListener('click', function () {
        const prevA = state.compareDistricts.a;
        state.compareDistricts.a = state.compareDistricts.b;
        state.compareDistricts.b = prevA;
        render(true);
      });
    }
    const cmpFetch = document.getElementById('compare-fetch-env');
    if (cmpFetch) {
      cmpFetch.addEventListener('click', function () {
        const metaA = getDistrictMetaBySlugOrCity(state.compareDistricts.a);
        const metaB = getDistrictMetaBySlugOrCity(state.compareDistricts.b);
        if (metaA && metaA.dist) fetchDistrictDailyEnv(metaA.dist, metaA.div, true);
        if (metaB && metaB.dist) fetchDistrictDailyEnv(metaB.dist, metaB.div, true);
        showToast('Fetching Weather & AQI for both districts…');
        setTimeout(function () { render(true); }, 1100);
      });
    }

    // Smart Trip Planner & Emergency Copy Events
    const plDur = document.getElementById('planner-duration');
    if (plDur) {
      plDur.addEventListener('change', function () {
        state.plannerFilter.duration = plDur.value;
        render(true);
      });
    }
    const plInt = document.getElementById('planner-interest');
    if (plInt) {
      plInt.addEventListener('change', function () {
        state.plannerFilter.interest = plInt.value;
        render(true);
      });
    }
    const plSea = document.getElementById('planner-season');
    if (plSea) {
      plSea.addEventListener('change', function () {
        state.plannerFilter.season = plSea.value;
        render(true);
      });
    }
    const plCopy = document.getElementById('planner-copy-btn');
    if (plCopy) {
      plCopy.addEventListener('click', function () {
        const plans = getPlannerFilteredItineraries().map(function (it) {
          return it.title + ' (' + it.route + ')\n' + it.highlights;
        }).join('\n\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(plans || 'Apna Madhya Pradesh Travel Plan').then(function () {
            showToast('Trip plan copied to clipboard 📋');
          });
        } else {
          showToast('Trip planner updated cleanly');
        }
      });
    }
    const copySos = document.getElementById('copy-sos-btn');
    if (copySos) {
      copySos.addEventListener('click', function () {
        const sosText = 'Madhya Pradesh Emergency Numbers: Police/SOS: 112 | Ambulance: 108 | Health Helpline: 104 | Women Helpline: 1090 | Childline: 1098 | MP Tourism Support: 1800-233-7777';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(sosText).then(function () {
            showToast('Emergency helplines copied 📋');
          });
        } else {
          showToast(sosText);
        }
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
          showToast('Please select a 1 to 5 star rating first ⭐');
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
          date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
        };
        state.feedbackHistory.unshift(entry);
        saveFeedbackHistory();
        pushFeedbackToSupabase(entry);
        state.feedbackDraft.step = 'submitted';
        showToast('Thank you! Your feedback has been submitted ❤️');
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
            showToast('Feedback copied to clipboard 📋');
          });
        } else {
          showToast('Clipboard copy unavailable');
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
        showToast('Local feedback history cleared');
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

    // Clear all favorites & Sign-in CTA
    const favSigninCta = document.getElementById('fav-signin-cta');
    if (favSigninCta) {
      favSigninCta.addEventListener('click', openAuthModal);
    }
    const clearFavsBtn = document.getElementById('clear-all-favs');
    if (clearFavsBtn) {
      clearFavsBtn.addEventListener('click', function () {
        state.favorites = [];
        saveFavorites();
        clearOwnedFavoritesFromSupabase();
        showToast('All saved favorites cleared');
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
    if (route.page === 'district') loadDistrictFolderDirectory(route.slug);
    if (route.page === 'city') loadDistrictFolderDirectory(route.cityId);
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
        '<div class="empty-state" style="grid-column:1/-1;">No matching language found — try searching Spanish, Arabic, Hindi, Marathi, or Malwi.</div>';
      return;
    }

    grid.innerHTML = langs
      .map(function (l) {
        const isActive = l.code === state.lang;
        const badgeText = isActive
          ? '✓ Selected'
          : l.isRegionalMp
            ? 'MP Regional Language'
            : l.isWorldLang
              ? '🌍 World Language • Full Translate'
              : l.gtCode
                ? 'Full Translation Supported'
                : 'Select (Limited Offline)';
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
    if (gtCode === 'en') {
      const enVal = Array.from(combo.options).some(function (o) { return o.value === 'en'; }) ? 'en' : '';
      combo.value = enVal;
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
      if (langObj.code === 'en') {
        document.cookie = 'googtrans=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      } else if (langObj.gtCode) {
        document.cookie = 'googtrans=/en/' + langObj.gtCode + '; path=/';
      }
    } catch (e) {
      // ignore cookie restrictions on file://
    }

    applyHeaderTranslations();
    render(false);
    closeLangModal();

    if (langObj.code === 'en') {
      triggerGoogleTranslate('en');
      showToast('Language set to English (Default)');
      return;
    }

    const translated = langObj.gtCode ? triggerGoogleTranslate(langObj.gtCode, langObj.gtAltCode) : false;
    if (translated) {
      showToast('Language changed: ' + langObj.nativeName + ' (' + langObj.nameEn + ')');
    } else if (!langObj.gtCode) {
      showToast(langObj.nativeName + ' selected (full machine translation unavailable for this dialect)');
    } else {
      showToast(langObj.nativeName + ' selected (internet connection required for full-page translation)');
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
        const authBackdrop = document.getElementById('auth-modal-backdrop');
        if (authBackdrop && !authBackdrop.hidden) closeAuthModal();
        const lb = document.getElementById('map-lightbox');
        if (lb && !lb.hidden) lb.hidden = true;
      }
    });

    window.onGoogleTranslateReady = function () {
      if (state.lang && state.lang !== 'en') {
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
    const progressFill = document.getElementById('scroll-progress-fill');
    window.addEventListener('scroll', function () {
      if (topBtn) topBtn.hidden = window.scrollY < 420;
      if (progressFill && document.documentElement) {
        const doc = document.documentElement;
        const maxScroll = Math.max(1, (doc.scrollHeight || 1) - (window.innerHeight || 0));
        const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
        progressFill.style.width = pct.toFixed(1) + '%';
      }
    }, { passive: true });
    if (topBtn) {
      topBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    document.addEventListener('keydown', function (e) {
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !isTyping)) {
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
          title: 'Apna Madhya Pradesh',
          text: 'Explore all 55 districts of Madhya Pradesh, Indore food culture, attractions, hospitals & civic services:',
          url: window.location.href
        };
        if (navigator.share) {
          navigator.share(shareData).catch(function () {});
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(window.location.href).then(function () {
            showToast('Page link copied 🔗');
          });
        } else {
          showToast('Copy the URL from your browser address bar');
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
    bindAuthModalUi();
    updateAuthButtonLabel();
    initUtilities();
    applyHeaderTranslations();
    updateFavBadge();
    render(false);
    bootstrapBackendConfig().then(function () {
      initSupabaseAuth();
      syncFromSupabase();
    });
  });
})();

