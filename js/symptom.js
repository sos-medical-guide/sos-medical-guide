'use strict';

/*
 * 症状两级菜单：数据加载、内存中的勾选状态、勾选页与结果页渲染、危险信号横幅。
 * 所有界面文案由调用方通过 ctx.t(key, params) 提供；DOM 输出只用 textContent。
 * 数据文件里的多语言字段按 field[lang] -> field.zh 回退读取，不修改数据本身。
 */
(function () {
  window.SOSMG = window.SOSMG || {};

  var indexData = null;
  var cache = {};
  var selection = {};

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

  /* 启动时预取索引中列出的全部类别，使离线时首页与勾选页均可读。 */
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

  function appendLocalized(parent, ctx, value, cls) {
    var result = localize(value, ctx.lang);
    parent.appendChild(el(cls ? 'p' : 'span', cls, result.text));
    if (result.machine) {
      parent.appendChild(machineTag(ctx));
    }
    return result;
  }

  function disclaimer(ctx) {
    return el('p', 'symptom-disclaimer', ctx.t('home.disclaimer'));
  }

  function languageNote(ctx) {
    if (ctx.lang === 'zh') {
      return null;
    }
    return el('p', 'symptom-lang-note', ctx.t('symptom.zh_only'));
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
    var box = el('div', 'red-flag-banner');
    box.setAttribute('role', 'alert');
    box.appendChild(el('p', 'red-flag-banner-text', ctx.t('symptom.banner.text')));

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
      var result = localize(item.label, ctx.lang);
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
    var data = category(id);
    if (!data) {
      return null;
    }
    var page = el('div', 'symptom-page');
    page.appendChild(navButton(ctx, 'common.back', '#/'));
    var note = languageNote(ctx);
    if (note) {
      page.appendChild(note);
    }
    page.appendChild(disclaimer(ctx));

    var head = el('header', 'symptom-head');
    head.appendChild(el('h1', 'page-title', localize(data.name, ctx.lang).text));
    appendLocalized(head, ctx, data.intro, 'symptom-intro');
    page.appendChild(head);

    page.appendChild(checkList(ctx, id, 'symptom.check.symptoms_title', data.symptoms, 'symptoms', 'symptoms-section'));
    page.appendChild(checkList(ctx, id, 'symptom.check.flags_title', data.red_flags, 'redFlags', 'flags-section'));

    page.appendChild(navButton(ctx, 'symptom.check.result_button', '#/symptom/' + id + '/result'));
    page.appendChild(disclaimer(ctx));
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

  function sourceRefs(ctx, page, cause) {
    var box = el('div', 'cause-refs');
    (cause.source_ids || []).forEach(function (sid) {
      var link = el('a', 'source-ref', ctx.t('symptom.result.source_ref', { id: sid }));
      link.href = '#src-' + sid;
      link.addEventListener('click', function (event) {
        event.preventDefault();
        var target = document.getElementById('src-' + sid);
        if (target) {
          target.scrollIntoView({ block: 'start' });
        }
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

  function sourceList(ctx, data) {
    var section = el('section', 'section symptom-sources');
    section.appendChild(el('h2', '', ctx.t('symptom.result.sources_title')));
    referencedSources(data).forEach(function (source) {
      var item = el('article', 'source-item');
      item.id = 'src-' + source.id;
      item.appendChild(el('span', 'source-id', source.id));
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
      if (source.quote) {
        item.appendChild(el('p', 'quote', ctx.t('source.quote', { quote: String(source.quote) })));
      }
      item.appendChild(reviewTag(ctx));
      section.appendChild(item);
    });
    return section;
  }

  function renderResult(ctx, id) {
    var data = category(id);
    if (!data) {
      return null;
    }
    var page = el('div', 'symptom-page result-page');
    page.appendChild(navButton(ctx, 'common.back_check', '#/symptom/' + id));
    var note = languageNote(ctx);
    if (note) {
      page.appendChild(note);
    }
    page.appendChild(disclaimer(ctx));

    var head = el('header', 'symptom-head');
    head.appendChild(el('h1', 'page-title', localize(data.name, ctx.lang).text));
    appendLocalized(head, ctx, data.intro, 'symptom-intro');
    page.appendChild(head);

    var causes = el('section', 'section symptom-causes');
    causes.appendChild(el('h2', '', ctx.t('symptom.result.causes_title')));
    sortedCauses(ctx, id, data).forEach(function (entry) {
      var cause = entry.cause;
      var block = el('article', 'cause-block');

      var title = el('div', 'cause-title');
      title.appendChild(el('h3', 'cause-name', localize(cause.name, ctx.lang).text));
      title.appendChild(reviewTag(ctx));
      if (entry.related) {
        title.appendChild(el('span', 'tag tag-related', ctx.t('symptom.result.related')));
      }
      block.appendChild(title);

      var note = el('div', 'cause-note-box');
      appendLocalized(note, ctx, cause.note, 'cause-note');
      block.appendChild(note);

      if (cause.frequency === 'common' || cause.frequency === 'less_common') {
        block.appendChild(el('span', 'tag tag-freq', ctx.t('symptom.freq.' + cause.frequency)));
      }
      block.appendChild(ratioBox(ctx, cause.ratio));
      block.appendChild(sourceRefs(ctx, page, cause));
      causes.appendChild(block);
    });
    page.appendChild(causes);
    page.appendChild(sourceList(ctx, data));
    page.appendChild(disclaimer(ctx));
    return page;
  }

  window.SOSMG.symptom = {
    loadIndex: loadIndex,
    loadAll: loadAll,
    categories: categories,
    category: category,
    localize: localize,
    setChecked: setChecked,
    isChecked: isChecked,
    selectedIds: selectedIds,
    hasFlags: hasFlags,
    buildBanner: buildBanner,
    renderCheck: renderCheck,
    renderResult: renderResult,
    _test: {
      localize: localize,
      referencedSources: referencedSources,
      selectedIds: selectedIds
    }
  };
})();
