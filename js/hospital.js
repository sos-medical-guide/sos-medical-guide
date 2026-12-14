'use strict';

/*
 * Hospital list, source links, in-memory distance sorting and Leaflet map view.
 * Interface strings come from ctx.t(); DOM output uses textContent only.
 * Coordinates are never written to storage, URL or console.
 */
(function () {
  window.SOSMG = window.SOSMG || {};

  var data = null;
  var selectedCityId = null;
  var view = 'list';
  var showSpecialty = false;
  var focusId = null;
  var hintKey = null;
  var hintNode = null;
  var ctxRef = null;
  var mapState = null;

  var GRADE_3A = '\u4e09\u7ea7\u7532\u7b49';
  var GRADE_2A = '\u4e8c\u7ea7\u7532\u7b49';
  var MAP_TIMEOUT = 5000;
  var EARTH_RADIUS_KM = 6371;
  /* 只去掉原文开头与界面「地址:」标签重复的前缀；不改写数据源。 */
  var ADDRESS_PREFIX_RE = /^\s*(?:địa\s*chỉ|dia\s*chi|địa chi|地址|address|ที่อยู่)\s*[：:]?\s*/iu;

  function stripAddressPrefix(text) {
    if (typeof text !== 'string') {
      return text;
    }
    return text.replace(ADDRESS_PREFIX_RE, '');
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) {
      node.className = cls;
    }
    if (text !== undefined && text !== null) {
      node.textContent = String(text);
    }
    return node;
  }

  function button(label, cls, handler) {
    var node = el('button', cls, label);
    node.type = 'button';
    if (handler) {
      node.addEventListener('click', handler);
    }
    return node;
  }

  function t(key, params) {
    return ctxRef.t(key, params);
  }

  function load() {
    return fetch('./data/hospitals.json').then(function (response) {
      if (!response.ok) {
        console.debug('[hospital] unavailable:', response.status);
        return null;
      }
      return response.json();
    }).then(function (value) {
      if (value && Array.isArray(value.cities)) {
        data = value;
      }
      return data;
    }).catch(function () {
      console.debug('[hospital] unavailable');
      return null;
    });
  }

  function cities() {
    return data && Array.isArray(data.cities) ? data.cities : [];
  }

  function cityById(id) {
    var found = null;
    cities().forEach(function (city) {
      if (city.id === id) {
        found = city;
      }
    });
    return found;
  }

  /* 默认急诊列表只含综合急诊；专科仅在用户打开开关后可见。 */
  function isSpecialty(hospital) {
    return !!(hospital && hospital.type === 'specialty');
  }

  function hospitalsForDisplay(city, includeSpecialty) {
    if (!city || !Array.isArray(city.hospitals)) {
      return [];
    }
    return city.hospitals.filter(function (hospital) {
      return !isSpecialty(hospital) || includeSpecialty === true;
    });
  }

  function visibleHospitals(city) {
    return hospitalsForDisplay(city, showSpecialty);
  }

  function pickName(name, lang) {
    if (!name || typeof name !== 'object') {
      return '';
    }
    if (lang === 'zh') {
      return name.zh || name.local || name.en || '';
    }
    if (lang === 'vi') {
      return name.local || name.vi || name.en || name.zh || '';
    }
    if (lang === 'en') {
      return name.en || name.local || name.zh || '';
    }
    return name.en || name.local || name.zh || '';
  }

  function defaultCityId(saved) {
    var list = cities();
    if (!list.length) {
      return null;
    }
    if (saved && typeof saved.entityId === 'string') {
      var exact = null;
      list.forEach(function (city) {
        if (city.id === saved.entityId) {
          exact = city;
        }
      });
      if (exact) {
        return exact.id;
      }
    }
    if (saved && saved.country) {
      var sameCountry = null;
      list.forEach(function (city) {
        if (!sameCountry && city.country === saved.country) {
          sameCountry = city;
        }
      });
      if (sameCountry) {
        return sameCountry.id;
      }
    }
    return list[0].id;
  }

  function coordsOf(hospital) {
    var c = hospital && hospital.coordinates;
    if (!c || typeof c.lat !== 'number' || typeof c.lon !== 'number' ||
        !isFinite(c.lat) || !isFinite(c.lon)) {
      return null;
    }
    return { lat: c.lat, lon: c.lon };
  }

  function distanceKm(pos, target) {
    var toRad = Math.PI / 180;
    var posLon = pos.lon !== undefined ? pos.lon : pos.lng;
    var dLat = (target.lat - pos.lat) * toRad;
    var dLon = (target.lon - posLon) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(pos.lat * toRad) * Math.cos(target.lat * toRad) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  function sortedHospitals(city, pos) {
    var result = [];
    (city.hospitals || []).forEach(function (hospital, index) {
      var c = coordsOf(hospital);
      result.push({
        hospital: hospital,
        coords: c,
        distance: pos && c ? distanceKm(pos, c) : null,
        order: index
      });
    });
    if (!pos) {
      return result;
    }
    result.sort(function (a, b) {
      if (a.distance === null && b.distance === null) {
        return a.order - b.order;
      }
      if (a.distance === null) {
        return 1;
      }
      if (b.distance === null) {
        return -1;
      }
      return a.distance - b.distance || a.order - b.order;
    });
    return result;
  }

  function iconImg(file) {
    var img = el('img', 'hospital-fact-icon');
    img.src = './icons/hospital/' + file + '.svg';
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    return img;
  }

  function sourceLink(url) {
    var link = el('a', 'hospital-source-link', t('hospital.source'));
    var lower = typeof url === 'string' ? url.toLowerCase() : '';
    if (lower.indexOf('http:') === 0 || lower.indexOf('https:') === 0) {
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    } else {
      link.hidden = true;
    }
    return link;
  }

  function factRow(key, iconFile, labelKey, fact, rawText) {
    var row = el('span', 'hospital-fact');
    row.setAttribute('data-fact', key);
    if (iconFile) {
      row.appendChild(iconImg(iconFile));
    }
    row.appendChild(el('span', 'hospital-fact-label', rawText || t(labelKey)));
    if (fact && typeof fact.source_url === 'string' && fact.source_url.length > 0) {
      row.appendChild(sourceLink(fact.source_url));
    }
    return row;
  }

  function appendFacts(row, hospital) {
    var ownership = hospital.ownership;
    if (ownership && ownership.value !== null && ownership.value !== undefined) {
      if (ownership.value === 'public') {
        row.appendChild(factRow('ownership', 'public', 'hospital.fact.public', ownership));
      } else if (ownership.value === 'private') {
        row.appendChild(factRow('ownership', 'private', 'hospital.fact.private', ownership));
      } else {
        row.appendChild(factRow('ownership', null, null, ownership, String(ownership.value)));
      }
    }
    var grade = hospital.grade;
    if (grade && grade.value !== null && grade.value !== undefined) {
      if (grade.value === GRADE_3A) {
        row.appendChild(factRow('grade', 'grade-3a', 'hospital.fact.grade3a', grade));
      } else if (grade.value === GRADE_2A) {
        row.appendChild(factRow('grade', 'grade-2a', 'hospital.fact.grade2a', grade));
      } else {
        row.appendChild(factRow('grade', null, null, grade, String(grade.value)));
      }
    }
    if (hospital.emergency_department && hospital.emergency_department.value === true) {
      row.appendChild(factRow('emergency', 'emergency', 'hospital.fact.emergency', hospital.emergency_department));
    }
    if (hospital.night_holiday_emergency && hospital.night_holiday_emergency.value === true) {
      row.appendChild(factRow('night', 'night-holiday', 'hospital.fact.night', hospital.night_holiday_emergency));
    }
    if (hospital.pti_direct_billing && hospital.pti_direct_billing.value === true) {
      row.appendChild(factRow('pti', 'pti', 'hospital.fact.pti', hospital.pti_direct_billing));
    }
  }

  function buildCard(city, entry) {
    var hospital = entry.hospital;
    var card = el('article', 'hospital-card');
    card.setAttribute('data-hospital-id', hospital.id);
    var lang = ctxRef.lang;
    var primary = pickName(hospital.name, lang);

    var head = el('div', 'hospital-card-head');
    head.appendChild(el('h3', 'hospital-name', primary));
    head.appendChild(el('span', 'tag tag-review', t('tag.review')));
    if (hospital.name_source && typeof hospital.name_source.source_url === 'string') {
      head.appendChild(sourceLink(hospital.name_source.source_url));
    }
    card.appendChild(head);

    if (isSpecialty(hospital)) {
      card.appendChild(el('p', 'hospital-specialty-notice', t('hospital.specialty.notice')));
    }

    if (hospital.name && hospital.name.local && hospital.name.local !== primary) {
      card.appendChild(el('p', 'hospital-local', hospital.name.local));
    }

    var address = el('p', 'hospital-address');
    address.appendChild(el('span', 'hospital-label', t('hospital.address') + ': '));
    address.appendChild(el('span', 'hospital-address-text',
      stripAddressPrefix(hospital.address && hospital.address.text ? hospital.address.text : '')));
    if (hospital.address && typeof hospital.address.source_url === 'string') {
      address.appendChild(sourceLink(hospital.address.source_url));
    }
    card.appendChild(address);

    var facts = el('div', 'hospital-facts');
    appendFacts(facts, hospital);
    card.appendChild(facts);

    if (entry.distance !== null) {
      card.appendChild(el('p', 'hospital-distance', t('hospital.distance', {
        value: entry.distance.toFixed(1)
      })));
    }

    if (entry.coords) {
      card.appendChild(button(t('hospital.map.on_card'), 'btn btn-secondary hospital-map-btn', function () {
        focusId = hospital.id;
        selectedCityId = city.id;
        view = 'map';
        hintKey = null;
        ctxRef.refresh();
      }));
    }
    return card;
  }

  function renderList(city, pos) {
    var list = el('div', 'hospital-list');
    var shown = visibleHospitals(city);
    if (shown.length === 0) {
      list.appendChild(el('p', 'hospital-empty', t('hospital.empty')));
      return list;
    }
    var general = [];
    var specialty = [];
    sortedHospitals({ hospitals: shown }, pos).forEach(function (entry) {
      if (isSpecialty(entry.hospital)) {
        specialty.push(entry);
      } else {
        general.push(entry);
      }
    });
    general.forEach(function (entry) {
      list.appendChild(buildCard(city, entry));
    });
    if (specialty.length > 0) {
      var group = el('section', 'hospital-specialty-group');
      group.appendChild(el('h3', 'hospital-group-title', t('hospital.specialty.group')));
      specialty.forEach(function (entry) {
        group.appendChild(buildCard(city, entry));
      });
      list.appendChild(group);
    }
    return list;
  }

  function patchAttribution(root) {
    var node = root.querySelector('.leaflet-control-attribution');
    if (!node || node.getAttribute('data-patched') === '1') {
      return;
    }
    node.textContent = '';
    node.appendChild(document.createTextNode('\u00a9 '));
    var link = el('a', '', t('hospital.map.osm'));
    link.href = 'https://www.openstreetmap.org/copyright';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    node.appendChild(link);
    node.setAttribute('data-patched', '1');
  }

  function destroyMap() {
    if (!mapState) {
      return;
    }
    mapState.active = false;
    if (mapState.timer) {
      window.clearTimeout(mapState.timer);
      mapState.timer = null;
    }
    if (mapState.map) {
      try {
        mapState.map.remove();
      } catch (err) {
        console.debug('[hospital] map cleanup skipped');
      }
    }
    mapState = null;
  }

  function fallbackToList() {
    if (!mapState || !mapState.active || mapState.tileOk) {
      return;
    }
    hintKey = 'hospital.map.fallback';
    view = 'list';
    focusId = null;
    ctxRef.refresh();
  }

  function openMap(host, city) {
    var L = window.L;
    var available = [];
    visibleHospitals(city).forEach(function (hospital) {
      var c = coordsOf(hospital);
      if (c) {
        available.push({ hospital: hospital, coords: c });
      }
    });
    if (!L || available.length === 0) {
      hintKey = L ? 'hospital.map.no_coords' : 'hospital.map.fallback';
      view = 'list';
      focusId = null;
      ctxRef.refresh();
      return;
    }

    var mapDiv = el('div', 'hospital-map');
    host.appendChild(mapDiv);
    var map = L.map(mapDiv, { zoomControl: true, attributionControl: true });
    var markers = {};
    available.forEach(function (item) {
      var marker = L.marker([item.coords.lat, item.coords.lon]).addTo(map);
      var popup = document.createElement('div');
      popup.appendChild(el('strong', 'hospital-popup-name', pickName(item.hospital.name, ctxRef.lang)));
      popup.appendChild(document.createElement('br'));
      popup.appendChild(el('span', 'hospital-popup-address',
        stripAddressPrefix(item.hospital.address && item.hospital.address.text ? item.hospital.address.text : '')));
      marker.bindPopup(popup);
      markers[item.hospital.id] = marker;
    });

    var userPos = ctxRef.getUserPosition();
    if (userPos) {
      L.circleMarker([userPos.lat, userPos.lng], {
        radius: 6,
        color: '#b02a1c',
        fillColor: '#b02a1c',
        fillOpacity: 0.9
      }).addTo(map);
    }

    var tile = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: t('hospital.map.osm')
    }).addTo(map);

    if (focusId && markers[focusId]) {
      var target = coordsOf(visibleHospitals(city).filter(function (h) { return h.id === focusId; })[0]);
      map.setView([target.lat, target.lon], 16);
      markers[focusId].openPopup();
    } else {
      var bounds = L.latLngBounds(available.map(function (item) {
        return [item.coords.lat, item.coords.lon];
      }));
      map.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 });
    }

    mapState = {
      active: true,
      map: map,
      tile: tile,
      timer: null,
      tileOk: false,
      failed: !navigator.onLine
    };

    tile.on('tileload', function () {
      if (!mapState || !mapState.active || navigator.onLine === false) {
        return;
      }
      mapState.tileOk = true;
      if (mapState.timer) {
        window.clearTimeout(mapState.timer);
        mapState.timer = null;
      }
      if (hintNode) {
        hintNode.textContent = '';
        hintNode.hidden = true;
      }
    });
    tile.on('tileerror', function () {
      if (mapState && mapState.active && !mapState.tileOk) {
        mapState.failed = true;
      }
    });
    mapState.timer = window.setTimeout(fallbackToList, MAP_TIMEOUT);
    patchAttribution(mapDiv);
    map.whenReady(function () { patchAttribution(mapDiv); });
  }

  function legend() {
    var details = el('details', 'hospital-legend');
    details.appendChild(el('summary', '', t('hospital.legend.title')));
    var items = el('div', 'hospital-legend-items');
    var rows = [
      ['pti', 'hospital.legend.pti'],
      ['grade-3a', 'hospital.legend.grade3a'],
      ['grade-2a', 'hospital.legend.grade2a'],
      ['public', 'hospital.legend.public'],
      ['private', 'hospital.legend.private'],
      ['emergency', 'hospital.legend.emergency'],
      ['night-holiday', 'hospital.legend.night']
    ];
    rows.forEach(function (entry) {
      var row = el('div', 'hospital-legend-row');
      row.appendChild(iconImg(entry[0]));
      row.appendChild(el('span', '', t(entry[1])));
      items.appendChild(row);
    });
    details.appendChild(items);
    return details;
  }

  function viewButton(label, target) {
    var cls = 'btn btn-secondary hospital-view-btn' + (view === target ? ' is-active' : '');
    return button(label, cls, function () {
      if (view === target) {
        return;
      }
      view = target;
      focusId = null;
      hintKey = null;
      ctxRef.refresh();
    });
  }

  function renderPage(ctx) {
    ctxRef = ctx;
    var page = el('div', 'hospital-page');
    page.appendChild(el('h2', 'page-title', t('hospital.title')));
    page.appendChild(el('p', 'hospital-disclaimer', t('home.disclaimer')));
    page.appendChild(ctx.makeDialBar());
    page.appendChild(legend());

    var list = cities();
    if (!list.length) {
      page.appendChild(el('p', 'hospital-empty', t('hospital.empty')));
      return page;
    }

    var saved = ctx.getSavedLocation();
    var id = selectedCityId && cityById(selectedCityId) ? selectedCityId : defaultCityId(saved);
    selectedCityId = id;

    var toolbar = el('div', 'hospital-toolbar');
    var select = el('select', 'hospital-city-select');
    select.setAttribute('aria-label', t('hospital.city.label'));
    ['VN', 'CN'].forEach(function (code) {
      var group = el('optgroup', '');
      group.label = t('loc.country.' + code);
      list.forEach(function (city) {
        if (city.country !== code) {
          return;
        }
        var option = el('option', '', pickName(city.name, ctx.lang));
        option.value = city.id;
        group.appendChild(option);
      });
      if (group.children.length > 0) {
        select.appendChild(group);
      }
    });
    select.value = id;
    select.addEventListener('change', function () {
      selectedCityId = select.value;
      focusId = null;
      view = 'list';
      hintKey = null;
      ctx.refresh();
    });
    var cityWrap = el('div', 'hospital-city-wrap');
    cityWrap.appendChild(el('span', 'hospital-label', t('hospital.city.label')));
    cityWrap.appendChild(select);
    toolbar.appendChild(cityWrap);

    var specialtyToggle = el('label', 'hospital-specialty-toggle');
    var specialtyCheckbox = el('input', 'hospital-specialty-checkbox');
    specialtyCheckbox.type = 'checkbox';
    specialtyCheckbox.checked = showSpecialty;
    specialtyCheckbox.addEventListener('change', function () {
      showSpecialty = specialtyCheckbox.checked;
      focusId = null;
      hintKey = null;
      ctxRef.refresh();
    });
    specialtyToggle.appendChild(specialtyCheckbox);
    specialtyToggle.appendChild(el('span', '', t('hospital.specialty.toggle')));
    toolbar.appendChild(specialtyToggle);

    var switcher = el('div', 'hospital-view-switch');
    switcher.appendChild(viewButton(t('hospital.view.list'), 'list'));
    switcher.appendChild(viewButton(t('hospital.view.map'), 'map'));
    toolbar.appendChild(switcher);
    page.appendChild(toolbar);

    hintNode = el('p', 'hospital-hint', hintKey ? t(hintKey) : '');
    if (!hintKey) {
      hintNode.hidden = true;
    }
    page.appendChild(hintNode);

    var city = cityById(id);
    if (view === 'map') {
      var host = el('div', 'hospital-map-host');
      page.appendChild(host);
      var activeCtx = ctx;
      window.setTimeout(function () {
        if (ctxRef === activeCtx && view === 'map') {
          openMap(host, city);
          /* I-089：打开地图就把地图滚到吸顶拨号栏之下，确保缩放按钮初始即可见可点。 */
          if (host.scrollIntoView) {
            host.scrollIntoView({ block: 'start' });
          }
        }
      }, 0);
    } else {
      page.appendChild(renderList(city, ctx.getUserPosition()));
    }
    return page;
  }

  window.SOSMG.hospital = {
    load: load,
    cities: cities,
    renderPage: renderPage,
    onLeave: function () {
      destroyMap();
      ctxRef = null;
      hintNode = null;
    },
    _test: {
      pickName: pickName,
      defaultCityId: defaultCityId,
      coordsOf: coordsOf,
      distanceKm: distanceKm,
      sortedHospitals: sortedHospitals,
      isSpecialty: isSpecialty,
      stripAddressPrefix: stripAddressPrefix,
      hospitalsForDisplay: hospitalsForDisplay,
      visibleHospitals: visibleHospitals
    }
  };
})();
