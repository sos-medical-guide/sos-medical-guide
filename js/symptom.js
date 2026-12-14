'use strict';

/*
 * 症状两级菜单：数据加载、内存中的勾选状态、勾选页与结果页渲染、危险信号横幅。
 * 所有界面文案由调用方通过 ctx.t(key, params) 提供；DOM 输出只用 textContent。
 * 非中文时读取 data/symptoms-i18n/<lang>/<id>.json，合并到展示用副本，
 * 缺项回退中文；命中译文的块旁显示机器翻译标签，发生回退时页面提示。
 */
(function () {
  window.SOSMG = window.SOSMG || {};

  var indexData = null;
  var cache = {};
  var translations = {};
  var translationsLoaded = false;
  var selection = {};
  var fallbackSeen = false;
  var I18N_LANGS = ['en', 'vi', 'th'];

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

  function fetchJson(url) {
    return fetch(url).then(function (response) {
      if (!response.ok) {
        console.debug('[symptom] unavailable:', url, response.status);
        return null;
      }
      return response.json();
    }).catch(function () {
      console.debug('[symptom] unavailable:', url);
      return null;
    });
  }

  function loadIndex() {
    return fetchJson('./data/symptoms/index.json').then(function (value) {
      indexData = value && Array.isArray(value.categories) ? value : null;
      return indexData;
    });
  }

  function translationUrl(lang, id) {
    return './data/symptoms-i18n/' + lang + '/' + id + '.json';
  }

  /* 预取三种非中文译文；缺文件静默跳过，展示时回退中文。 */
  function loadTranslations() {
    if (translationsLoaded || !indexData) {
      return Promise.resolve();
    }
    translationsLoaded = true;
    var jobs = [];
    I18N_LANGS.forEach(function (lang) {
      translations[lang] = translations[lang] || {};
      indexData.categories.forEach(function (entry) {
        jobs.push(fetchJson(translationUrl(lang, entry.id)).then(function (value) {
          if (value && value.lang === lang && value.id === entry.id) {
            translations[lang][entry.id] = value;
          }
        }));
      });
    });
    return Promise.all(jobs);
  }

  function translationUrls() {
    var urls = [];
    if (!indexData) {
      return urls;
    }
    I18N_LANGS.forEach(function (lang) {
      indexData.categories.forEach(function (entry) {
        urls.push(translationUrl(lang, entry.id));
      });
    });
    return urls;
  }

  /* 启动时预取索引中列出的全部类别与译文，使离线时首页与勾选页均可读。 */
  function loadAll() {
    if (!indexData) {
      return Promise.resolve([]);
    }
    var jobs = indexData.categories.map(function (entry) {
      if (cache[entry.id]) {
        return Promise.resolve(cache[entry.id]);
      }
      return fetchJson('./data/symptoms/' + entry.file).then(function (value) {
        if (value && typeof value === 'object' && value.id === entry.id) {
          cache[entry.id] = value;
        }
        return value;
      });
    });
    return Promise.all(jobs).then(function () {
      return loadTranslations();
    }).then(function () {
      return categories();
    });
  }

  function categories() {
    if (!indexData) {
      return [];
    }
    return indexData.categories.filter(function (entry) {
      return !!cache[entry.id];
    }).map(function (entry) {
      return { id: entry.id, data: cache[entry.id] };
    });
  }

  /* 首页卡片用：与当前界面语言一致的展示副本（不改写原始数据）。 */
  function displayCategories() {
    var lang = window.SOSMG.i18n ? window.SOSMG.i18n.getLang() : 'zh';
    return categories().map(function (item) {
      return { id: item.id, data: displayData({ lang: lang }, item.id) };
    });
  }

  function category(id) {
    return cache[id] || null;
  }

  /* 取字段：优先当前语言，缺失回退中文；返回是否命中了非中文字段。 */
  function localize(value, lang) {
    if (value && typeof value === 'object') {
      if (lang !== 'zh' && typeof value[lang] === 'string' && value[lang].length > 0) {
        return { text: value[lang], machine: true };
      }
      if (typeof value.zh === 'string' && value.zh.length > 0) {
        return { text: value.zh, machine: false };
      }
      var keys = Object.keys(value);
      for (var i = 0; i < keys.length; i += 1) {
        if (typeof value[keys[i]] === 'string' && value[keys[i]].length > 0) {
          return { text: value[keys[i]], machine: lang !== 'zh' };
        }
      }
      return { text: '', machine: false };
    }
    return { text: value === undefined || value === null ? '' : String(value), machine: false };
  }

  function localizeForRender(ctx, value) {
    var result = localize(value, ctx.lang);
    if (ctx.lang !== 'zh' && !result.machine) {
      fallbackSeen = true;
    }
    return result;
  }

  function copyFields(source) {
    var copy = {};
    if (source && typeof source === 'object') {
      Object.keys(source).forEach(function (key) {
        copy[key] = source[key];
      });
    }
    return copy;
  }

  function mergeField(field, text, lang) {
    var copy = copyFields(field);
    if (typeof text === 'string' && text.length > 0) {
      copy[lang] = text;
    }
    return copy;
  }

  /* 返回一个展示用副本：译文覆盖到 field[lang]，不改写原始数据。 */
  function displayData(ctx, id) {
    var base = category(id);
    if (!base) {
      return null;
    }
    if (ctx.lang === 'zh') {
      return base;
    }
    var trans = (translations[ctx.lang] || {})[id];
    if (!trans) {
      return base;
    }
    var view = copyFields(base);
    view.name = mergeField(base.name, trans.name, ctx.lang);
    view.intro = mergeField(base.intro, trans.intro, ctx.lang);
    view.symptoms = (base.symptoms || []).map(function (item) {
      var copy = copyFields(item);
      copy.label = mergeField(item.label, (trans.symptoms || {})[item.id], ctx.lang);
      return copy;
    });
    view.red_flags = (base.red_flags || []).map(function (item) {
      var copy = copyFields(item);
      copy.label = mergeField(item.label, (trans.red_flags || {})[item.id], ctx.lang);
      return copy;
    });
    view.causes = (base.causes || []).map(function (item) {
      var copy = copyFields(item);
      var entry = (trans.causes || {})[item.id] || {};
      copy.name = mergeField(item.name, entry.name, ctx.lang);
      copy.note = mergeField(item.note, entry.note, ctx.lang);
      return copy;
    });
    return view;
  }

  function state(id) {
    if (!selection[id]) {
      selection[id] = { symptoms: {}, redFlags: {} };
    }
    return selection[id];
  }

  function setChecked(id, kind, itemId, checked) {
    var bucket = state(id)[kind];
    if (checked) {
      bucket[itemId] = true;
    } else {
      delete bucket[itemId];
    }
  }

  function isChecked(id, kind, itemId) {
    return !!state(id)[kind][itemId];
  }

  function selectedIds(id, kind) {
    return Object.keys(state(id)[kind]);
  }

  function hasFlags(id) {
    return selectedIds(id, 'redFlags').length > 0;
  }

  function reviewTag(ctx) {
    return el('span', 'tag tag-review', ctx.t('tag.review'));
  }

  function machineTag(ctx) {
    return el('span', 'tag tag-machine', ctx.t('tag.machine'));
  }

  function appendLocalized(parent, ctx, value, cls, suppressTag) {
    var result = localizeForRender(ctx, value);
    parent.appendChild(el(cls ? 'p' : 'span', cls, result.text));
    if (result.machine && !suppressTag) {
      parent.appendChild(machineTag(ctx));
    }
    return result;
  }

  function appendLocalizedHeading(parent, ctx, value, tag, cls, suppressTag) {
    var result = localizeForRender(ctx, value);
    parent.appendChild(el(tag, cls, result.text));
    if (result.machine && !suppressTag) {
      parent.appendChild(machineTag(ctx));
    }
    return result;
  }

  function disclaimer(ctx) {
    return el('p', 'symptom-disclaimer', ctx.t('home.disclaimer'));
  }

  function insertLanguageNote(page, ctx) {
    if (fallbackSeen && ctx.lang !== 'zh') {
      page.insertBefore(el('p', 'symptom-lang-note', ctx.t('symptom.zh_only')), page.children[1] || null);
    }
  }

  function navButton(ctx, key, hash) {
    var node = el('button', 'btn btn-secondary nav-back', ctx.t(key));
    node.type = 'button';
    node.addEventListener('click', function () {
      ctx.navigate(hash);
    });
    return node;
  }

  /* 危险信号横幅：由 app.js 插在 main 之前，复用 dial.js 的主号码选择。 */
  function buildBanner(ctx, id) {
    if (!id || !category(id) || !hasFlags(id)) {
      return null;
    }
    var data = displayData(ctx, id);
    var box = el('div', 'red-flag-banner');
    box.setAttribute('role', 'alert');
    box.appendChild(el('p', 'red-flag-banner-text', ctx.t('symptom.banner.text')));

    var flags = el('div', 'red-flag-banner-flags');
    selectedIds(id, 'redFlags').forEach(function (flagId) {
      var found = null;
      (data.red_flags || []).forEach(function (item) {
        if (item.id === flagId) {
          found = item;
        }
      });
      if (!found) {
        return;
      }
      var row = el('div', 'red-flag-banner-item');
      var result = localizeForRender(ctx, found.label);
      row.appendChild(el('span', 'red-flag-banner-item-text', result.text));
      if (result.machine) {
        row.appendChild(machineTag(ctx));
      }
      flags.appendChild(row);
    });
    if (flags.childNodes.length > 0) {
      box.appendChild(flags);
    }

    var actions = el('div', 'red-flag-banner-actions');
    var saved = window.SOSMG.location.readLocation(window.localStorage);
    if (!saved) {
      actions.appendChild(el('span', 'red-flag-banner-hint', ctx.t('symptom.banner.need_location')));
      actions.appendChild((function () {
        var btn = el('button', 'btn btn-emergency', ctx.t('dial.choose_location'));
        btn.type = 'button';
        btn.addEventListener('click', ctx.chooseLocation);
        return btn;
      })());
    } else {
      var country = window.SOSMG.dial.findCountry(ctx.numbersData, saved.country);
      var primary = window.SOSMG.dial.pickPrimary(country);
      if (primary) {
        actions.appendChild(ctx.makeDialLink(primary.number, ctx.t('dial.button'), 'btn btn-emergency dial-link'));
      } else {
        var pending = el('button', 'btn btn-emergency', ctx.t('dial.number_pending'));
        pending.type = 'button';
        pending.disabled = true;
        actions.appendChild(pending);
      }
    }
    box.appendChild(actions);
    return box;
  }

  function checkList(ctx, id, titleKey, items, kind, cls) {
    var section = el('section', 'section symptom-check-section ' + cls);
    section.appendChild(el('h2', '', ctx.t(titleKey)));
    var list = el('div', 'symptom-check-list');
    (items || []).forEach(function (item) {
      var label = el('label', 'check-item symptom-check-item');
      var input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = isChecked(id, kind, item.id);
      input.addEventListener('change', function () {
        setChecked(id, kind, item.id, input.checked);
        ctx.refresh();
      });
      label.appendChild(input);
      var result = localizeForRender(ctx, item.label);
      label.appendChild(el('span', 'symptom-check-label', result.text));
      if (result.machine) {
        label.appendChild(machineTag(ctx));
      }
      list.appendChild(label);
    });
    section.appendChild(list);
    return section;
  }

  function renderCheck(ctx, id) {
    var data = displayData(ctx, id);
    if (!data) {
      return null;
    }
    fallbackSeen = false;
    var page = el('div', 'symptom-page');
    page.appendChild(navButton(ctx, 'common.back', '#/'));
    page.appendChild(disclaimer(ctx));

    var head = el('header', 'symptom-head');
    appendLocalizedHeading(head, ctx, data.name, 'h1', 'page-title');
    appendLocalized(head, ctx, data.intro, 'symptom-intro');
    page.appendChild(head);

    page.appendChild(checkList(ctx, id, 'symptom.check.symptoms_title', data.symptoms, 'symptoms', 'symptoms-section'));
    page.appendChild(checkList(ctx, id, 'symptom.check.flags_title', data.red_flags, 'redFlags', 'flags-section'));

    page.appendChild(navButton(ctx, 'symptom.check.result_button', '#/symptom/' + id + '/result'));
    page.appendChild(disclaimer(ctx));
    insertLanguageNote(page, ctx);
    return page;
  }

  function sortedCauses(ctx, id, data) {
    var chosen = {};
    selectedIds(id, 'symptoms').forEach(function (sid) {
      chosen[sid] = true;
    });
    var result = [];
    var related = [];
    var rest = [];
    (data.causes || []).forEach(function (cause, index) {
      var hit = (cause.supporting_symptoms || []).some(function (sid) {
        return !!chosen[sid];
      });
      (hit ? related : rest).push({ cause: cause, index: index, related: hit });
    });
    return related.concat(rest);
  }

  /* 来源合并：同一 url 视为同一条；url 缺失时用 title+org。保留全部原文引用。 */
  function sourceKey(source) {
    if (source && typeof source.url === 'string' && source.url.length > 0) {
      return 'url:' + source.url;
    }
    var title = source && source.title ? String(source.title) : '';
    var org = source && source.org ? String(source.org) : '';
    return 'titleorg:' + title + '\u0000' + org;
  }

  function groupSources(sources) {
    var groups = [];
    var byKey = {};
    (sources || []).forEach(function (source) {
      var key = sourceKey(source);
      if (!byKey[key]) {
        byKey[key] = { key: key, members: [] };
        groups.push(byKey[key]);
      }
      byKey[key].members.push(source);
    });
    return groups;
  }

  /* 原因旁的来源名：优先机构名，其次标题。 */
  function sourceName(source) {
    if (!source) {
      return '';
    }
    if (typeof source.org === 'string' && source.org.length > 0) {
      return source.org;
    }
    if (typeof source.title === 'string' && source.title.length > 0) {
      return source.title;
    }
    return String(source.id || '');
  }

  function sourceRefs(ctx, cause, idToGroup) {
    var box = el('div', 'cause-refs');
    var seen = {};
    (cause.source_ids || []).forEach(function (sid) {
      var group = idToGroup[sid];
      if (!group) {
        return;
      }
      var name = sourceName(group.members[0]);
      if (!name || seen[name]) {
        return;
      }
      seen[name] = true;
      var targetId = 'src-' + group.members[0].id;
      var link = el('a', 'source-ref', name);
      link.href = '#' + targetId;
      link.addEventListener('click', function (event) {
        event.preventDefault();
        var target = document.getElementById(targetId);
        if (!target) {
          return;
        }
        var collapsible = target.closest ? target.closest('details') : null;
        if (collapsible) {
          collapsible.open = true;
        }
        target.scrollIntoView({ block: 'start' });
      });
      box.appendChild(link);
    });
    return box;
  }

  function ratioBox(ctx, ratio) {
    var box = el('div', 'ratio-box');
    if (!ratio) {
      return box;
    }
    if (ratio.value !== undefined && ratio.value !== null) {
      box.appendChild(el('span', 'ratio-value', String(ratio.value)));
    }
    if (ratio.population) {
      box.appendChild(el('span', 'ratio-detail', ctx.t('symptom.ratio.population', { population: String(ratio.population) })));
    }
    if (ratio.quote) {
      box.appendChild(el('span', 'quote', ctx.t('symptom.ratio.quote', { quote: String(ratio.quote) })));
    }
    return box;
  }

  function referencedSources(data) {
    var ids = {};
    [data.symptoms, data.red_flags, data.causes].forEach(function (group) {
      (group || []).forEach(function (item) {
        (item.source_ids || []).forEach(function (sid) {
          ids[sid] = true;
        });
      });
    });
    return (data.sources || []).filter(function (source) {
      return !!ids[source.id];
    });
  }

  function sourceList(ctx, groups) {
    var section = el('section', 'section symptom-sources');
    // 外层重复标题已移除：只保留折叠条 summary 的「来源（N）」（同一 i18n 键）。
    var details = el('details', 'symptom-sources-list');
    details.appendChild(el('summary', '',
      ctx.t('symptom.result.sources_title') + '\uff08' + groups.length + '\uff09'));
    groups.forEach(function (group) {
      var source = group.members[0];
      var item = el('article', 'source-item');
      item.id = 'src-' + source.id;
      if (source.title) {
        item.appendChild(el('span', 'source-title', source.title));
      }
      var meta = el('div', 'source-meta');
      if (source.org) {
        meta.appendChild(el('span', '', source.org));
      }
      if (source.year) {
        meta.appendChild(el('span', '', String(source.year)));
      }
      item.appendChild(meta);
      if (typeof source.url === 'string' && source.url.length > 0) {
        var link = el('a', 'source-url', source.url);
        link.href = source.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        item.appendChild(link);
      }
      group.members.forEach(function (member) {
        if (member.quote) {
          item.appendChild(el('p', 'quote', ctx.t('source.quote', { quote: String(member.quote) })));
        }
      });
      item.appendChild(reviewTag(ctx));
      details.appendChild(item);
    });
    section.appendChild(details);
    return section;
  }

  function renderResult(ctx, id) {
    var data = displayData(ctx, id);
    if (!data) {
      return null;
    }
    fallbackSeen = false;
    var groups = groupSources(referencedSources(data));
    var idToGroup = {};
    groups.forEach(function (group) {
      group.members.forEach(function (member) {
        idToGroup[member.id] = group;
      });
    });
    var page = el('div', 'symptom-page result-page');
    page.appendChild(navButton(ctx, 'common.back_check', '#/symptom/' + id));
    page.appendChild(disclaimer(ctx));

    var head = el('header', 'symptom-head');
    appendLocalizedHeading(head, ctx, data.name, 'h1', 'page-title');
    appendLocalized(head, ctx, data.intro, 'symptom-intro');
    page.appendChild(head);

    var causes = el('section', 'section symptom-causes');
    causes.appendChild(el('h2', '', ctx.t('symptom.result.causes_title')));
    sortedCauses(ctx, id, data).forEach(function (entry) {
      var cause = entry.cause;
      var block = el('article', 'cause-block');

      var title = el('div', 'cause-title');
      /* I-090：每条原因只保留 1 个「机器翻译·待复核」标签。标题与说明的
       * 机器翻译标记统一收敛到标题旁，避免标题下、说明下各出现一次（叠加多条）。 */
      var nameResult = appendLocalizedHeading(title, ctx, cause.name, 'h3', 'cause-name', true);
      title.appendChild(reviewTag(ctx));
      if (entry.related) {
        title.appendChild(el('span', 'tag tag-related', ctx.t('symptom.result.related')));
      }
      block.appendChild(title);

      var note = el('div', 'cause-note-box');
      var noteResult = appendLocalized(note, ctx, cause.note, 'cause-note', true);
      if (nameResult.machine || noteResult.machine) {
        title.appendChild(machineTag(ctx));
      }
      block.appendChild(note);

      if (cause.frequency === 'common' || cause.frequency === 'less_common') {
        block.appendChild(el('span', 'tag tag-freq', ctx.t('symptom.freq.' + cause.frequency)));
      }
      block.appendChild(ratioBox(ctx, cause.ratio));
      block.appendChild(sourceRefs(ctx, cause, idToGroup));
      causes.appendChild(block);
    });
    page.appendChild(causes);
    page.appendChild(sourceList(ctx, groups));
    page.appendChild(disclaimer(ctx));
    insertLanguageNote(page, ctx);
    return page;
  }

  window.SOSMG.symptom = {
    loadIndex: loadIndex,
    loadAll: loadAll,
    categories: categories,
    displayCategories: displayCategories,
    category: category,
    localize: localize,
    displayData: displayData,
    translationUrls: translationUrls,
    setChecked: setChecked,
    isChecked: isChecked,
    selectedIds: selectedIds,
    hasFlags: hasFlags,
    buildBanner: buildBanner,
    renderCheck: renderCheck,
    renderResult: renderResult,
    _test: {
      localize: localize,
      displayData: displayData,
      referencedSources: referencedSources,
      selectedIds: selectedIds
    }
  };
})();
