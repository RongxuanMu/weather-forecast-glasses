(function() {
  'use strict';

  var CONFIG = {
    appName: 'Weather Forecast',
    storageKey: 'mdg_weather_forecast',
    api: {
      baseUrl: 'https://api.open-meteo.com/v1/forecast',
      cacheDuration: 5 * 60 * 1000,
    },
    defaultLat: 40.71,
    defaultLon: -74.01,
    defaultLabel: 'New York',
  };

  var state = {
    currentScreen: 'home',
    screenHistory: [],
    isLoading: false,
    error: null,
    data: {
      lat: CONFIG.defaultLat,
      lon: CONFIG.defaultLon,
      locationLabel: CONFIG.defaultLabel,
    },
    cache: {},
  };

  var screens = {};

  function collectScreens() {
    document.querySelectorAll('.screen').forEach(function(s) {
      if (s.id) screens[s.id] = s;
    });
  }

  function navigateTo(screenId, options) {
    options = options || {};
    var addToHistory = options.addToHistory !== false;

    if (addToHistory && state.currentScreen) {
      state.screenHistory.push(state.currentScreen);
    }

    Object.values(screens).forEach(function(s) { s.classList.add('hidden'); });
    if (screens[screenId]) {
      screens[screenId].classList.remove('hidden');
      state.currentScreen = screenId;
      onScreenEnter(screenId);
      focusFirst(screens[screenId]);
    }
  }

  function navigateBack() {
    if (state.screenHistory.length > 0) {
      navigateTo(state.screenHistory.pop(), { addToHistory: false });
    }
  }

  function focusFirst(container) {
    var el = container.querySelector('.focusable:not([disabled]):not(.hidden)');
    if (el) el.focus();
  }

  function moveFocus(direction) {
    var container = screens[state.currentScreen];
    if (!container) return;

    var focusables = Array.from(
      container.querySelectorAll('.focusable:not([disabled]):not(.hidden)')
    );
    if (focusables.length === 0) return;

    var current = document.activeElement;
    var idx = focusables.indexOf(current);

    if (idx === -1) {
      focusFirst(container);
      return;
    }

    var nextIdx;
    if (direction === 'up' || direction === 'left') {
      nextIdx = idx > 0 ? idx - 1 : focusables.length - 1;
    } else {
      nextIdx = idx < focusables.length - 1 ? idx + 1 : 0;
    }
    focusables[nextIdx].focus();

    var scrollParent = focusables[nextIdx].closest('.content, .list-container');
    if (scrollParent) {
      focusables[nextIdx].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  function getWeatherLabel(code) {
    var labels = {
      0: 'Clear',
      1: 'Mainly clear',
      2: 'Partly cloudy',
      3: 'Overcast',
      45: 'Foggy',
      48: 'Foggy',
      51: 'Light drizzle',
      53: 'Drizzle',
      55: 'Heavy drizzle',
      56: 'Freezing drizzle',
      57: 'Freezing drizzle',
      61: 'Light rain',
      63: 'Rain',
      65: 'Heavy rain',
      66: 'Freezing rain',
      67: 'Freezing rain',
      71: 'Light snow',
      73: 'Snow',
      75: 'Heavy snow',
      77: 'Snow grains',
      80: 'Rain showers',
      81: 'Rain showers',
      82: 'Heavy showers',
      85: 'Snow showers',
      86: 'Heavy snow showers',
      95: 'Thunderstorm',
      96: 'Thunderstorm + hail',
      99: 'Thunderstorm + hail',
    };
    return labels[code] || 'Unknown';
  }

  function getWeatherIcon(code) {
    if (code === 0) return '\u2600';
    if (code >= 1 && code <= 3) return '\u26C5';
    if (code === 45 || code === 48) return '\u2591';
    if (code >= 51 && code <= 67) return '\u2614';
    if (code >= 71 && code <= 77) return '\u2744';
    if (code >= 80 && code <= 82) return '\u2614';
    if (code >= 85 && code <= 86) return '\u2744';
    if (code >= 95) return '\u26A1';
    return '\u2601';
  }

  function formatDayName(dateStr, index) {
    if (index === 0) return 'Today';
    if (index === 1) return 'Tomorrow';
    var d = new Date(dateStr + 'T12:00:00');
    return d.toLocaleDateString(undefined, { weekday: 'short' });
  }

  function buildForecastUrl(lat, lon) {
    return CONFIG.api.baseUrl +
      '?latitude=' + lat +
      '&longitude=' + lon +
      '&current_weather=true' +
      '&daily=temperature_2m_max,temperature_2m_min,weathercode' +
      '&timezone=auto&forecast_days=5';
  }

  function apiGet(url, options) {
    options = options || {};
    var cacheKey = options.cacheKey || url;
    var cacheDuration = options.cacheDuration || CONFIG.api.cacheDuration;

    if (!options.noCache && state.cache[cacheKey]) {
      var cached = state.cache[cacheKey];
      if (Date.now() - cached.timestamp < cacheDuration) {
        return Promise.resolve(cached.data);
      }
    }

    setLoading(true);
    clearError();

    return fetch(url)
      .then(function(res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function(data) {
        state.cache[cacheKey] = { data: data, timestamp: Date.now() };
        setLoading(false);
        return data;
      })
      .catch(function(err) {
        setLoading(false);
        setError(err.message || 'Failed to load data');
        throw err;
      });
  }

  function setLoading(isLoading) {
    state.isLoading = isLoading;
    var spinner = document.getElementById('loading');
    var panel = document.getElementById('weather-panel');
    if (spinner) spinner.classList.toggle('hidden', !isLoading);
    if (panel && isLoading) panel.classList.add('hidden');
  }

  function setError(message) {
    state.error = message;
    var errorEl = document.getElementById('error');
    var panel = document.getElementById('weather-panel');
    if (errorEl) {
      errorEl.classList.remove('hidden');
      var msgEl = errorEl.querySelector('.error-message');
      if (msgEl) msgEl.textContent = message;
    }
    if (panel) panel.classList.add('hidden');
  }

  function clearError() {
    state.error = null;
    var errorEl = document.getElementById('error');
    if (errorEl) errorEl.classList.add('hidden');
  }

  function showWeatherPanel() {
    var panel = document.getElementById('weather-panel');
    if (panel) panel.classList.remove('hidden');
  }

  function showToast(message, type) {
    var toast = document.getElementById('toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'toast';
      toast.className = 'toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.className = 'toast' + (type ? ' ' + type : '');
    toast.offsetHeight;
    toast.classList.add('visible');
    setTimeout(function() { toast.classList.remove('visible'); }, 2500);
  }

  function updateLocationLabel() {
    var el = document.getElementById('location-label');
    if (el) el.textContent = state.data.locationLabel;
  }

  function renderForecast(daily) {
    var container = document.getElementById('forecast-list');
    if (!container || !daily || !daily.time) return;

    container.innerHTML = '';
    var len = Math.min(5, daily.time.length);

    for (var i = 0; i < len; i++) {
      var code = daily.weathercode[i];
      var high = Math.round(daily.temperature_2m_max[i]);
      var low = Math.round(daily.temperature_2m_min[i]);
      var dayName = formatDayName(daily.time[i], i);
      var label = getWeatherLabel(code);
      var icon = getWeatherIcon(code);

      var item = document.createElement('button');
      item.type = 'button';
      item.className = 'list-item focusable' + (i === 0 ? ' today' : '');
      item.dataset.action = 'refresh';
      item.innerHTML =
        '<span class="list-item-icon">' + icon + '</span>' +
        '<span class="list-item-content">' +
          '<div class="list-item-title">' + dayName + '</div>' +
          '<div class="list-item-meta">' + label + '</div>' +
        '</span>' +
        '<span class="list-item-temps">' +
          '<span class="high">' + high + '\u00B0</span> ' +
          '<span class="low">' + low + '\u00B0</span>' +
        '</span>';
      container.appendChild(item);
    }
  }

  function renderWeather(data) {
    var w = data.current_weather;
    document.getElementById('temp').textContent = Math.round(w.temperature) + '\u00B0';
    document.getElementById('condition').textContent = getWeatherLabel(w.weathercode);
    document.getElementById('wind').textContent = Math.round(w.windspeed) + ' km/h';
    document.getElementById('current-icon').textContent = getWeatherIcon(w.weathercode);
    renderForecast(data.daily);
    showWeatherPanel();
    updateLocationLabel();
  }

  function loadWeather(options) {
    options = options || {};
    var lat = state.data.lat;
    var lon = state.data.lon;
    var url = buildForecastUrl(lat, lon);
    var cacheKey = 'weather-' + lat.toFixed(2) + '-' + lon.toFixed(2);

    return apiGet(url, {
      cacheKey: cacheKey,
      noCache: options.noCache,
    }).then(function(data) {
      renderWeather(data);
      saveData();
    });
  }

  function useGeolocation() {
    if (!navigator.geolocation) {
      showToast('Location not available', 'error');
      return;
    }

    showToast('Getting location...', 'info');
    navigator.geolocation.getCurrentPosition(
      function(position) {
        state.data.lat = position.coords.latitude;
        state.data.lon = position.coords.longitude;
        state.data.locationLabel =
          state.data.lat.toFixed(2) + ', ' + state.data.lon.toFixed(2);
        state.cache = {};
        saveData();
        loadWeather({ noCache: true });
        showToast('Location updated', 'success');
      },
      function() {
        showToast('Location denied — using saved city', 'error');
      },
      { timeout: 15000, maximumAge: 60000 }
    );
  }

  function loadData() {
    try {
      var saved = localStorage.getItem(CONFIG.storageKey);
      if (saved) {
        var data = JSON.parse(saved);
        if (data.lat != null) state.data.lat = data.lat;
        if (data.lon != null) state.data.lon = data.lon;
        if (data.locationLabel) state.data.locationLabel = data.locationLabel;
      }
    } catch (e) {
      console.error('[Storage] Load error:', e);
    }
  }

  function saveData() {
    try {
      localStorage.setItem(CONFIG.storageKey, JSON.stringify(state.data));
    } catch (e) {
      console.error('[Storage] Save error:', e);
    }
  }

  function handleAction(action, element) {
    switch (action) {
      case 'back':
        navigateBack();
        break;
      case 'refresh':
        state.cache = {};
        loadWeather({ noCache: true });
        break;
      case 'use-location':
        useGeolocation();
        break;
      default:
        break;
    }
  }

  function onScreenEnter(screenId) {
    if (screenId === 'home') {
      updateLocationLabel();
      loadWeather();
    }
  }

  function setupEvents() {
    document.addEventListener('click', function(e) {
      var actionEl = e.target.closest('[data-action]');
      if (actionEl) handleAction(actionEl.dataset.action, actionEl);
    });

    document.addEventListener('keydown', function(e) {
      var isInput = document.activeElement &&
        (document.activeElement.tagName === 'INPUT' ||
         document.activeElement.tagName === 'TEXTAREA');
      if (isInput && !['Escape', 'Enter'].includes(e.key)) {
        return;
      }

      switch (e.key) {
        case 'ArrowUp':
          moveFocus('up');
          e.preventDefault();
          break;
        case 'ArrowDown':
          moveFocus('down');
          e.preventDefault();
          break;
        case 'ArrowLeft':
          moveFocus('left');
          e.preventDefault();
          break;
        case 'ArrowRight':
          moveFocus('right');
          e.preventDefault();
          break;
        case 'Enter':
          if (document.activeElement &&
              document.activeElement.classList.contains('focusable')) {
            document.activeElement.click();
          }
          e.preventDefault();
          break;
        case 'Escape':
          navigateBack();
          e.preventDefault();
          break;
      }
    });
  }

  function init() {
    collectScreens();
    setupEvents();
    loadData();
    updateLocationLabel();

    setTimeout(function() {
      navigateTo('home', { addToHistory: false });
    }, 100);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
