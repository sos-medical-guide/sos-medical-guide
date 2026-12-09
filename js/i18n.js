'use strict';

/*
 * 轻量 i18n：同源相对路径加载词库，内存缓存，t(key, params) 取值。
 * 缺 key 先回退中文，再回退显示 key 本身；只用 console.debug，不产生 error/warn。
 */
(function () {
  window.SOSMG = window.SOSMG || {};

  var LANGS = ['zh', 'en', 'vi', 'th'];
  var LANG_KEY = 'sosmg.lang';
  var cache = {};
  var current = 'zh';
  var listeners = [];

  function matchLang(languages) {
    if (!Array.isArray(languages)) {
      return 'zh';
    }
    for (var i = 0; i < languages.length; i += 1) {
      var value = String(languages[i] || '').toLowerCase();
      if (value.indexOf('zh') === 0) {
        return 'zh';
      }
      if (value.indexOf('en') === 0) {
        return 'en';
      }
      if (value.indexOf('vi') === 0) {
        return 'vi';
      }
      if (value.indexOf('th') === 0) {
        return 'th';
      }
    }
    return 'zh';
  }

  function getLang() {
    return current;
  }

  function htmlLang(lang) {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
  }

  function setLang(lang, persist) {
    if (LANGS.indexOf(lang) === -1) {
      lang = 'zh';
    }
    current = lang;
    htmlLang(lang);
    if (persist) {
      try {
        window.localStorage.setItem(LANG_KEY, lang);
      } catch (err) {
        // 存储不可用时仍可在本次会话内切换语言。
      }
    }
    listeners.forEach(function (fn) {
      try {
        fn(lang);
      } catch (err) {
        // 单个监听器异常不影响其他监听器。
      }
    });
  }

  function t(key, params) {
    var dict = cache[current] || cache.zh || {};
    var value = dict[key];
    if (value === undefined && current !== 'zh') {
      value = (cache.zh || {})[key];
    }
    if (value === undefined) {
      console.debug('[i18n] missing key:', key);
      return key;
    }
    var text = String(value);
    if (params) {
      text = text.replace(/\{([A-Za-z0-9_]+)\}/g, function (whole, name) {
        return Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : whole;
      });
    }
    return text;
  }

  function loadLang(lang) {
    if (cache[lang]) {
      return Promise.resolve(cache[lang]);
    }
    return fetch('./i18n/' + lang + '.json').then(function (response) {
      if (!response.ok) {
        throw new Error('http status ' + response.status);
      }
      return response.json();
    }).then(function (data) {
      cache[lang] = data && typeof data === 'object' ? data : {};
      return cache[lang];
    }).catch(function () {
      cache[lang] = cache[lang] || {};
      console.debug('[i18n] dictionary unavailable:', lang);
      return cache[lang];
    });
  }

  function init() {
    var saved = null;
    try {
      saved = window.localStorage.getItem(LANG_KEY);
    } catch (err) {
      saved = null;
    }
    var navigation = [];
    if (navigator && navigator.languages) {
      navigation = navigator.languages;
    } else if (navigator && navigator.language) {
      navigation = [navigator.language];
    }
    var initial = LANGS.indexOf(saved) !== -1 ? saved : matchLang(navigation);
    current = initial;
    htmlLang(initial);
    /* 四种词库一并加载，手动切换语言后可立即重渲染当前页面。 */
    return Promise.all(LANGS.map(loadLang)).then(function () {
      return current;
    });
  }

  function onChange(fn) {
    if (typeof fn === 'function') {
      listeners.push(fn);
    }
  }

  function applyStatic(root) {
    var scope = root || document;
    var nodes = scope.querySelectorAll('[data-i18n]');
    var i;
    for (i = 0; i < nodes.length; i += 1) {
      nodes[i].textContent = t(nodes[i].getAttribute('data-i18n'));
    }
    var fields = scope.querySelectorAll('[data-i18n-placeholder]');
    for (i = 0; i < fields.length; i += 1) {
      fields[i].placeholder = t(fields[i].getAttribute('data-i18n-placeholder'));
    }
  }

  window.SOSMG.i18n = {
    init: init,
    t: t,
    getLang: getLang,
    setLang: setLang,
    onChange: onChange,
    applyStatic: applyStatic,
    LANGS: LANGS,
    _test: {
      matchLang: matchLang,
      LANGS: LANGS
    }
  };
})();
