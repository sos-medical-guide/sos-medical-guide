'use strict';

/*
 * 单页路由、首页拨号区、语言切换与定位交互。
 * 所有界面文字都来自 i18n 词库，DOM 输出只用 textContent。
 */
(function () {
  var config = window.SOSMG.config;
  var i18n = window.SOSMG.i18n;
  var dial = window.SOSMG.dial;
  var location = window.SOSMG.location;
  var card = window.SOSMG.card;
  var symptom = window.SOSMG.symptom;
  var hospital = window.SOSMG.hospital;

  var appRoot = null;
  var overlayRoot = null;
  var offlineBanner = null;
  var switcher = null;
  var numbersData = null;
  var regionsData = null;
  var overlayState = null;
  var locationPrompted = false;
  var sessionPosition = null;

  function t(key, params) {
    return i18n.t(key, params);
  }

  /* 离线提示条：跟随 navigator.onLine 与 online/offline 事件，文案随语言切换。 */
  function updateOfflineBanner() {
    if (!offlineBanner) {
      return;
    }
    if (navigator.onLine === false) {
      offlineBanner.textContent = t('offline.banner');
      offlineBanner.hidden = false;
      document.body.classList.add('is-offline');
    } else {
      offlineBanner.textContent = '';
      offlineBanner.hidden = true;
      document.body.classList.remove('is-offline');
    }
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

  function navButton(label, cls, hash) {
    return button(label, cls, function () {
      navigate(hash);
    });
  }

  function navigate(hash) {
    window.location.hash = hash;
  }

  function loadJson(url) {
    return fetch(url).then(function (response) {
      if (!response.ok) {
        console.debug('[data] unavailable:', url, response.status);
        return null;
      }
      return response.json();
    }).catch(function () {
      console.debug('[data] unavailable:', url);
      return null;
    });
  }

  function reviewTag() {
    return el('span', 'tag tag-review', t('tag.review'));
  }

  function countryDisplay(country) {
    if (!country) {
      return '';
    }
    var lang = i18n.getLang();
    if (country.name && typeof country.name === 'object') {
      return country.name[lang] || country.name.zh || country.name.en || '';
    }
    return '';
  }

  function countryName(code) {
    return t(code === 'CN' ? 'loc.country.CN' : 'loc.country.VN');
  }

  function placeName(saved) {
    var lang = i18n.getLang();
    if (saved.entityId && regionsData && Array.isArray(regionsData.entities)) {
      var found = null;
      regionsData.entities.forEach(function (entity) {
        if (entity && entity.id === saved.entityId) {
          found = entity;
        }
      });
      if (found && found.level !== 'country' && found.name && typeof found.name === 'object') {
        return found.name[lang] || found.name.zh || found.name.en || '';
      }
    }
    return countryDisplay(dial.findCountry(numbersData, saved.country));
  }

  function makeDialLink(number, text, cls) {
    var link = el('a', cls, text);
    link.href = 'tel:' + number;
    return link;
  }

  /* 机构名只按数据里实际记录的 source_url 域名判断，未知域名不显示。 */
  function numberSourceOrg(country) {
    if (!country || !Array.isArray(country.numbers)) {
      return null;
    }
    for (var i = 0; i < country.numbers.length; i += 1) {
      var item = country.numbers[i];
      var url = item && item.source_url;
      if (typeof url === 'string' && /gov\.uk\/foreign-travel-advice\//i.test(url)) {
        return t('dial.source_org');
      }
    }
    return null;
  }

  function renderDial() {
    /* I-088/I-089：只让拨号按钮吸顶。标注框、来源行、当前位置、复核标签、
     * 「其他紧急号码」等移入 .dial-details 随页面正常滚走，仍在 DOM 中可见、
     * 内容不变（标注与来源是合规要求，不删除、不隐藏）。 */
    var wrap = document.createDocumentFragment();
    var bar = el('section', 'call-bar');
    var details = el('section', 'dial-details');
    var saved = location.readLocation(window.localStorage);
    var country = saved ? dial.findCountry(numbersData, saved.country) : null;

    details.appendChild(el('p', 'dial-unofficial-banner', t('dial.unofficial_banner')));
    var sourceOrg = numberSourceOrg(country);
    if (sourceOrg) {
      details.appendChild(el('p', 'dial-source-org', sourceOrg));
    }

    if (!saved) {
      details.appendChild(el('p', 'call-hint', t('dial.need_location')));
      details.appendChild(button(t('dial.choose_location'), 'btn btn-secondary', function () {
        showOverlay({ type: 'consent' });
      }));
      wrap.appendChild(bar);
      wrap.appendChild(details);
      return wrap;
    }

    var primary = dial.pickPrimary(country);
    var numberText = primary ? primary.number : t('dial.number_pending');

    var line = el('div', 'call-location');
    line.appendChild(el('span', 'call-location-text', t('dial.location_line', {
      place: placeName(saved),
      number: numberText
    })));
    if (primary) {
      line.appendChild(el('span', 'tag tag-review', t('dial.verify_tag')));
    }
    var change = button(t('home.location.change'), 'link-btn', function () {
      showOverlay({ type: 'country', fromChange: true });
    });
    line.appendChild(change);
    details.appendChild(line);

    if (primary) {
      bar.appendChild(makeDialLink(primary.number, t('dial.button'), 'btn btn-emergency dial-link'));
    } else {
      var pending = button(t('dial.number_pending'), 'btn btn-emergency');
      pending.disabled = true;
      bar.appendChild(pending);
    }

    var others = dial.otherNumbers(country, primary ? primary.id : null);
    if (others.length > 0) {
      var otherBox = el('details', 'other-numbers');
      otherBox.appendChild(el('summary', '', t('dial.others.title')));
      others.forEach(function (item) {
        var row = el('div', 'other-number-row');
        var lang = i18n.getLang();
        var label = item.label && typeof item.label === 'object'
          ? (item.label[lang] || item.label.zh || item.label.en || item.service || '')
          : (item.service || '');
        row.appendChild(makeDialLink(item.number, label, 'other-number-link'));
        row.appendChild(el('span', 'tag tag-review', t('dial.verify_tag')));
        if (typeof item.source_url === 'string' && item.source_url.length > 0) {
          var source = el('a', 'other-number-source', t('dial.source'));
          source.href = item.source_url;
          source.target = '_blank';
          source.rel = 'noopener noreferrer';
          row.appendChild(source);
        }
        otherBox.appendChild(row);
      });
      details.appendChild(otherBox);
    }

    wrap.appendChild(bar);
    wrap.appendChild(details);
    return wrap;
  }

  function renderHome(root) {
    var frag = document.createDocumentFragment();

    var top = el('header', 'topbar');
    top.appendChild(el('h1', '', t('home.title')));
    var sub = el('p', 'sub', t('home.subtitle'));
    sub.appendChild(document.createTextNode(' '));
    sub.appendChild(reviewTag());
    top.appendChild(sub);
    frag.appendChild(top);

    var notice = el('div', 'notice');
    notice.appendChild(el('p', '', t('home.disclaimer')));
    frag.appendChild(notice);

    frag.appendChild(renderDial());

    frag.appendChild(navButton(t('home.hospitals.button'), 'btn btn-secondary home-hospitals-button', '#/hospitals'));

    var cardSection = el('section', 'section');
    cardSection.appendChild(el('h2', '', t('home.card.section')));
    cardSection.appendChild(el('p', 'section-sub', t('home.card.desc')));
    cardSection.appendChild(navButton(t('home.card.button'), 'btn btn-secondary', '#/card'));
    frag.appendChild(cardSection);

    var categories = symptom.displayCategories();
    var entries = el('section', 'section symptom-home');
    entries.appendChild(el('h2', '', t('home.symptom.section')));
    if (categories.length === 0) {
      entries.appendChild(el('p', 'section-sub', t('symptom.empty')));
    } else {
      entries.appendChild(el('p', 'section-sub', t('home.symptom.desc')));
      var grid = el('div', 'symptom-grid');
      var homeFallback = false;
      categories.forEach(function (item) {
        var label = symptom.localize(item.data.name, i18n.getLang());
        if (i18n.getLang() !== 'zh' && !label.machine) {
          homeFallback = true;
        }
        var cardButton = el('button', 'btn btn-secondary symptom-card');
        cardButton.type = 'button';
        cardButton.appendChild(el('span', 'symptom-card-name', label.text));
        if (label.machine) {
          cardButton.appendChild(el('span', 'tag tag-machine', t('tag.machine')));
        }
        cardButton.addEventListener('click', function () {
          navigate('#/symptom/' + item.id);
        });
        grid.appendChild(cardButton);
      });
      if (homeFallback) {
        entries.appendChild(el('p', 'symptom-lang-note', t('symptom.zh_only')));
      }
      entries.appendChild(grid);
    }
    frag.appendChild(entries);

    var foot = el('footer', 'footer');
    foot.appendChild(el('div', '', t('footer.version', { version: config.appVersion })));
    foot.appendChild(el('div', '', t('footer.rules', { version: config.rulesVersion })));
    if (i18n.getLang() !== 'zh') {
      foot.appendChild(el('div', '', t('i18n.machine_note')));
    }
    frag.appendChild(foot);

    root.appendChild(frag);
    maybePromptLocation();
  }

  function matchSymptomRoute(hash) {
    var check = /^#\/symptom\/([^/]+)$/.exec(hash);
    if (check) {
      return { id: decodeURIComponent(check[1]), result: false };
    }
    var result = /^#\/symptom\/([^/]+)\/result$/.exec(hash);
    if (result) {
      return { id: decodeURIComponent(result[1]), result: true };
    }
    return null;
  }

  function render(options) {
    var keepScroll = !!(options && options.keepScroll);
    var scrollY = window.scrollY;
    hospital.onLeave();
    appRoot.textContent = '';
    var hash = window.location.hash;
    var route = matchSymptomRoute(hash);
    var cardCtx = {
      navigate: navigate,
      refresh: render,
      t: t
    };
    var symptomCtx = {
      navigate: navigate,
      refresh: function () {
        render({ keepScroll: true });
      },
      t: t,
      lang: i18n.getLang(),
      numbersData: numbersData,
      makeDialLink: makeDialLink,
      chooseLocation: function () {
        showOverlay({ type: 'consent' });
      }
    };
    var hospitalCtx = {
      navigate: navigate,
      refresh: function () {
        render({ keepScroll: true });
      },
      t: t,
      lang: i18n.getLang(),
      makeDialBar: renderDial,
      getSavedLocation: function () {
        return location.readLocation(window.localStorage);
      },
      getUserPosition: function () {
        return sessionPosition;
      }
    };

    if (route && symptom.category(route.id)) {
      var banner = symptom.buildBanner(symptomCtx, route.id);
      if (banner) {
        appRoot.appendChild(banner);
      }
    }

    var main = el('main', 'main');
    if (route && symptom.category(route.id)) {
      var page = route.result
        ? symptom.renderResult(symptomCtx, route.id)
        : symptom.renderCheck(symptomCtx, route.id);
      if (page) {
        main.appendChild(page);
      } else {
        renderHome(main);
      }
    } else if (!hash || hash === '#' || hash === '#/') {
      renderHome(main);
    } else if (hash === '#/hospitals') {
      main.appendChild(hospital.renderPage(hospitalCtx));
    } else if (hash === '#/card') {
      card.renderView(main, cardCtx);
    } else if (hash === '#/card/edit') {
      card.renderEdit(main, cardCtx);
    } else {
      renderHome(main);
    }
    appRoot.appendChild(main);
    window.scrollTo(0, keepScroll ? scrollY : 0);
  }

  function closeOverlay() {
    overlayState = null;
    overlayRoot.textContent = '';
  }

  function showOverlay(state) {
    overlayState = state;
    renderOverlay();
  }

  function renderOverlay() {
    overlayRoot.textContent = '';
    if (!overlayState) {
      return;
    }
    var mask = el('div', 'overlay-mask');
    var panel = el('div', 'overlay-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');

    if (overlayState.type === 'consent') {
      panel.appendChild(el('h2', 'overlay-title', t('loc.consent.title')));
      panel.appendChild(el('p', 'overlay-text', t('loc.consent.purpose')));
      panel.appendChild(el('p', 'overlay-text', t('loc.consent.privacy')));
      panel.appendChild(button(t('loc.consent.agree'), 'btn btn-primary', startGeolocation));
      panel.appendChild(button(t('loc.consent.manual'), 'btn btn-secondary', function () {
        showOverlay({ type: 'country' });
      }));
    } else if (overlayState.type === 'country') {
      panel.appendChild(el('h2', 'overlay-title', t('loc.country.title')));
      var select = el('select', 'country-select');
      select.setAttribute('aria-label', t('loc.country.title'));
      ['VN', 'CN'].forEach(function (code) {
        var option = el('option', '', countryName(code));
        option.value = code;
        select.appendChild(option);
      });
      panel.appendChild(select);
      panel.appendChild(button(t('loc.country.confirm'), 'btn btn-primary', function () {
        location.writeLocation(window.localStorage, {
          country: select.value,
          source: 'manual'
        });
        closeOverlay();
        render();
      }));
      if (overlayState.fromChange) {
        panel.appendChild(button(t('loc.country.cancel'), 'btn btn-quiet', closeOverlay));
      }
    } else if (overlayState.type === 'locating') {
      panel.appendChild(el('p', 'overlay-text', t('loc.locating')));
    } else if (overlayState.type === 'notice') {
      panel.appendChild(el('p', 'overlay-text', overlayState.message || ''));
      panel.appendChild(button(t('common.ok'), 'btn btn-primary', closeOverlay));
    }

    mask.appendChild(panel);
    overlayRoot.appendChild(mask);
  }

  function startGeolocation() {
    showOverlay({ type: 'locating' });
    function failed() {
      showOverlay({ type: 'country' });
    }
    if (!navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== 'function') {
      failed();
      return;
    }
    navigator.geolocation.getCurrentPosition(function (position) {
      var lat = position && position.coords ? position.coords.latitude : null;
      var lng = position && position.coords ? position.coords.longitude : null;
      var resolved = null;
      if (typeof lat === 'number' && typeof lng === 'number') {
        resolved = location.resolve(regionsData, lat, lng);
        sessionPosition = { lat: lat, lng: lng };
      }
      lat = null;
      lng = null;
      position = null;
      if (resolved) {
        location.writeLocation(window.localStorage, {
          country: resolved.country,
          entityId: resolved.entityId,
          source: 'geo'
        });
        closeOverlay();
        render();
      } else {
        failed();
      }
    }, failed, { timeout: 8000, enableHighAccuracy: false, maximumAge: 0 });
  }

  function maybePromptLocation() {
    if (locationPrompted || location.readLocation(window.localStorage)) {
      return;
    }
    locationPrompted = true;
    showOverlay({ type: 'consent' });
  }

  /* 首次访问时 SW 可能尚未接管页面，等接管后补一次同源数据请求，
   * 让数据进入运行时缓存，从而一次在线访问即可离线读取。 */
  function warmDataCache() {
    if (!('serviceWorker' in navigator)) {
      return;
    }
    function controlled() {
      if (navigator.serviceWorker.controller) {
        return Promise.resolve();
      }
      return new Promise(function (resolve) {
        navigator.serviceWorker.addEventListener('controllerchange', function changed() {
          navigator.serviceWorker.removeEventListener('controllerchange', changed);
          resolve();
        });
      });
    }
    navigator.serviceWorker.ready.then(controlled).then(function () {
      var urls = [
        './data/emergency-numbers.json',
        './data/regions.json',
        './data/hospitals.json',
        './data/symptoms/index.json'
      ];
      symptom.categories().forEach(function (item) {
        urls.push('./data/symptoms/' + item.id + '.json');
      });
      symptom.translationUrls().forEach(function (url) {
        urls.push(url);
      });
      urls.forEach(function (url) {
        fetch(url).catch(function () {
          return;
        });
      });
    }).catch(function () {
      return;
    });
  }

  function buildSwitcher() {
    if (switcher) {
      switcher.remove();
    }
    var wrap = el('div', 'lang-switch');
    var select = el('select', 'lang-select');
    select.setAttribute('aria-label', t('lang.label'));
    i18n.LANGS.forEach(function (code) {
      var option = el('option', '', t('lang.' + code));
      option.value = code;
      select.appendChild(option);
    });
    select.value = i18n.getLang();
    select.addEventListener('change', function () {
      i18n.setLang(select.value, true);
    });
    wrap.appendChild(select);
    // 文档流内、离线提示条之前：随页面滚走，滚动时不再盖住内容。
    document.body.insertBefore(wrap, document.body.firstChild);
    switcher = wrap;
  }

  function start() {
    appRoot = document.getElementById('app');
    overlayRoot = document.getElementById('overlay-root');
    offlineBanner = document.getElementById('offline-banner');
    window.addEventListener('online', updateOfflineBanner);
    window.addEventListener('offline', updateOfflineBanner);
    updateOfflineBanner();
    Promise.all([
      i18n.init(),
      loadJson('./data/emergency-numbers.json').then(function (value) {
        numbersData = value;
      }),
      loadJson('./data/regions.json').then(function (value) {
        regionsData = value;
      }),
      symptom.loadIndex().then(function () {
        return symptom.loadAll();
      }),
      hospital.load()
    ]).then(function () {
      i18n.applyStatic(document);
      buildSwitcher();
      i18n.onChange(function () {
        i18n.applyStatic(document);
        buildSwitcher();
        updateOfflineBanner();
        render();
        renderOverlay();
      });
      updateOfflineBanner();
      render();
      warmDataCache();
    });
  }

  window.addEventListener('hashchange', render);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
