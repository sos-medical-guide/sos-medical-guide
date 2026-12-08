'use strict';

/*
 * 本机急救卡（v2）：仅使用 localStorage，不上传、不联网、不预置任何数据。
 * 所有写入 DOM 的内容都通过 textContent，避免拼接 HTML。
 * 迁移函数写成纯函数，便于在无浏览器环境下做单元测试。
 */
(function () {
  window.SOSMG = window.SOSMG || {};

  var KEY_V2 = 'sosmg.v2.card';
  var KEY_V1 = 'sosmg.v1.card';
  var SCHEMA = 2;
  var MAX_CONTACTS = 5;

  // ---------- 固定选项（均为示例占位文案） ----------
  var BLOOD_TYPES = [
    { value: '', label: '请选择' },
    { value: 'A', label: 'A' },
    { value: 'B', label: 'B' },
    { value: 'AB', label: 'AB' },
    { value: 'O', label: 'O' },
    { value: 'unknown', label: '不清楚' }
  ];
  var RH_TYPES = [
    { value: '', label: '请选择' },
    { value: 'positive', label: '阳性' },
    { value: 'negative', label: '阴性' },
    { value: 'unknown', label: '不清楚' }
  ];
  var CHRONIC_OPTIONS = [
    { value: 'hypertension', label: '高血压' },
    { value: 'heart', label: '心脏病' },
    { value: 'diabetes', label: '糖尿病' },
    { value: 'asthma', label: '哮喘/慢阻肺' },
    { value: 'epilepsy', label: '癫痫' },
    { value: 'stroke', label: '中风史' },
    { value: 'kidney', label: '肾病' },
    { value: 'liver', label: '肝病' },
    { value: 'bleeding', label: '出血性疾病或正在抗凝' },
    { value: 'pregnancy', label: '怀孕（可选）' },
    { value: 'other', label: '其他' }
  ];
  var HEART_SUB_OPTIONS = [
    { value: 'coronary', label: '冠心病' },
    { value: 'heartFailure', label: '心衰' },
    { value: 'arrhythmia', label: '心律失常' }
  ];
  var ALLERGY_OPTIONS = [
    { value: 'penicillin', label: '青霉素' },
    { value: 'cephalosporin', label: '头孢' },
    { value: 'sulfonamide', label: '磺胺' },
    { value: 'nsaid', label: '阿司匹林/止痛药' },
    { value: 'contrast', label: '造影剂' },
    { value: 'latex', label: '乳胶' },
    { value: 'food', label: '花生/海鲜等食物' },
    { value: 'none', label: '无已知过敏' },
    { value: 'other', label: '其他' }
  ];
  var MEDICATION_OPTIONS = [
    { value: 'antihypertensive', label: '降压药' },
    { value: 'antidiabetic', label: '降糖药/胰岛素' },
    { value: 'anticoagulant', label: '抗凝药' },
    { value: 'antiplatelet', label: '抗血小板药' },
    { value: 'asthmaInhaler', label: '哮喘吸入剂' },
    { value: 'antiepileptic', label: '抗癫痫药' }
  ];
  var IMPLANT_OPTIONS = [
    { value: 'pacemaker', label: '心脏起搏器' },
    { value: 'stent', label: '心脏支架' },
    { value: 'joint', label: '人工关节' },
    { value: 'transplant', label: '器官移植' }
  ];
  var LANGUAGE_OPTIONS = [
    { value: 'zh', label: '中文' },
    { value: 'en', label: '英文' },
    { value: 'vi', label: '越南语' },
    { value: 'other', label: '其他' }
  ];

  // ---------- 纯数据函数（可测试） ----------

  function emptyCard() {
    return {
      schemaVersion: SCHEMA,
      height: '',
      weight: '',
      bloodType: '',
      rh: '',
      bloodNote: '',
      chronic: [],
      chronicHeart: [],
      chronicOtherText: '',
      allergies: [],
      allergiesOtherText: '',
      medications: [],
      medicationsSupplement: '',
      implants: [],
      languages: [],
      languagesOtherText: '',
      contacts: [{ name: '', phone: '' }]
    };
  }

  function asString(value) {
    return typeof value === 'string' ? value : '';
  }

  function asStringArray(value) {
    if (!Array.isArray(value)) {
      return [];
    }
    return value.filter(function (item) {
      return typeof item === 'string' && item.length > 0;
    });
  }

  /* 宽松读取：字段缺失、类型不对都不抛异常，缺失当未填写。 */
  function normalizeV2(raw) {
    var card = emptyCard();
    if (!raw || typeof raw !== 'object') {
      return card;
    }
    card.height = asString(raw.height);
    card.weight = asString(raw.weight);
    card.bloodType = asString(raw.bloodType);
    card.rh = asString(raw.rh);
    card.bloodNote = asString(raw.bloodNote);
    card.chronic = asStringArray(raw.chronic);
    card.chronicHeart = asStringArray(raw.chronicHeart);
    card.chronicOtherText = asString(raw.chronicOtherText);
    card.allergies = asStringArray(raw.allergies);
    card.allergiesOtherText = asString(raw.allergiesOtherText);
    card.medications = asStringArray(raw.medications);
    card.medicationsSupplement = asString(raw.medicationsSupplement);
    card.implants = asStringArray(raw.implants);
    card.languages = asStringArray(raw.languages);
    card.languagesOtherText = asString(raw.languagesOtherText);

    if (Array.isArray(raw.contacts)) {
      card.contacts = raw.contacts.slice(0, MAX_CONTACTS).map(function (item) {
        if (!item || typeof item !== 'object') {
          return { name: '', phone: '' };
        }
        return { name: asString(item.name), phone: asString(item.phone) };
      });
    }
    if (card.contacts.length === 0) {
      card.contacts = [{ name: '', phone: '' }];
    }

    // 兜底：无已知过敏与其他选项不能共存。
    if (card.allergies.indexOf('none') !== -1 && card.allergies.length > 1) {
      card.allergies = ['none'];
      card.allergiesOtherText = '';
    }
    return card;
  }

  /*
   * 识别旧版血型自由文本：ABO 字母可在前，允许「型」「血」「Rh」与正负号/阳性/阴性。
   * 识别成功返回 { bloodType, rh, note:'' }；否则放进「不清楚」并保留原文到备注。
   */
  function parseBloodType(raw) {
    var text = typeof raw === 'string' ? raw.trim() : '';
    if (!text) {
      return { bloodType: '', rh: '', note: '' };
    }
    var compact = text.replace(/[\s\u3000]/g, '');
    var match = /^(AB|A|B|O)(型)?(血)?(Rh)?([+＋\-－]|阳性|阴性)?$/i.exec(compact);
    if (!match) {
      return { bloodType: 'unknown', rh: 'unknown', note: text };
    }
    var sign = match[5] || '';
    var rh = 'unknown';
    if (sign === '+' || sign === '＋' || sign === '阳性') {
      rh = 'positive';
    } else if (sign === '-' || sign === '－' || sign === '阴性') {
      rh = 'negative';
    }
    return { bloodType: match[1].toUpperCase(), rh: rh, note: '' };
  }

  /* v1 -> v2 纯迁移：不读写存储、不碰 DOM。 */
  function migrateV1(oldCard) {
    var next = emptyCard();
    var source = oldCard && typeof oldCard === 'object' ? oldCard : {};

    var oldAllergies = asString(source.allergies).trim();
    if (oldAllergies) {
      next.allergies = ['other'];
      next.allergiesOtherText = oldAllergies;
    }

    var oldMedications = asString(source.medications).trim();
    if (oldMedications) {
      next.medicationsSupplement = oldMedications;
    }

    var blood = parseBloodType(source.bloodType);
    next.bloodType = blood.bloodType;
    next.rh = blood.rh;
    next.bloodNote = blood.note;

    var name = asString(source.contactName).trim();
    var relation = asString(source.contactRelation).trim();
    var method = asString(source.contactMethod).trim();
    var displayName = name;
    if (name && relation) {
      displayName = name + '（' + relation + '）';
    } else if (!name && relation) {
      displayName = relation;
    }
    if (displayName || method) {
      next.contacts = [{ name: displayName, phone: method }];
    }
    return next;
  }

  /* 身高/体重校验：允许留空；超范围返回逐项提示。 */
  function validateNumbers(height, weight) {
    var errors = {};
    var h = typeof height === 'string' ? height.trim() : '';
    var w = typeof weight === 'string' ? weight.trim() : '';
    if (h) {
      var hValid = /^\d+$/.test(h) && Number(h) >= 30 && Number(h) <= 250;
      if (!hValid) {
        errors.height = '身高需为 30–250 之间的整数（cm），或留空。';
      }
    }
    if (w) {
      var wValid = /^\d+(\.\d)?$/.test(w) && Number(w) >= 2 && Number(w) <= 400;
      if (!wValid) {
        errors.weight = '体重需为 2–400 之间、最多一位小数（kg），或留空。';
      }
    }
    return errors;
  }

  // ---------- localStorage 封装 ----------
  function safeGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function safeSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (err) {
      return false;
    }
  }

  function safeRemove(key) {
    try {
      window.localStorage.removeItem(key);
      return true;
    } catch (err) {
      return false;
    }
  }

  /*
   * 读取策略：
   * 1) v2 存在 -> 容错解析后返回；
   * 2) v2 不存在且 v1 存在 -> 迁移；写入 v2 并读回校验成功后删除 v1；
   * 3) 迁移/解析失败 -> 按空卡处理、给出温和提示，且不删除 v1。
   */
  function load() {
    var result = { card: null, notice: '' };
    var rawV2 = safeGet(KEY_V2);
    if (rawV2 !== null) {
      if (!rawV2) {
        result.notice = '本机急救卡数据为空，已按空卡显示。';
        return result;
      }
      try {
        var parsedV2 = JSON.parse(rawV2);
        if (parsedV2 && typeof parsedV2 === 'object' && parsedV2.schemaVersion === SCHEMA) {
          result.card = normalizeV2(parsedV2);
        } else {
          result.notice = '本机急救卡数据格式无法识别，已按空卡显示，原数据仍保留在本机。';
        }
      } catch (err) {
        result.notice = '本机急救卡数据读取失败，已按空卡显示，原数据仍保留在本机。';
      }
      return result;
    }

    var rawV1 = safeGet(KEY_V1);
    if (rawV1 === null || !rawV1) {
      return result;
    }
    try {
      var old = JSON.parse(rawV1);
      if (!old || typeof old !== 'object') {
        throw new Error('bad v1');
      }
      var migrated = migrateV1(old);
      if (!safeSet(KEY_V2, JSON.stringify(migrated))) {
        throw new Error('write failed');
      }
      var backRaw = safeGet(KEY_V2);
      var back = JSON.parse(backRaw);
      if (!back || typeof back !== 'object' || back.schemaVersion !== SCHEMA) {
        throw new Error('verify failed');
      }
      safeRemove(KEY_V1);
      result.card = normalizeV2(back);
      return result;
    } catch (err) {
      // 清理本次迁移可能写入的坏数据，保留 v1，允许下次重试。
      safeRemove(KEY_V2);
      result.notice = '本机旧版急救卡数据迁移未完成，已按空卡显示，原数据仍保留在本机。';
      return result;
    }
  }

  function save(card) {
    var payload = normalizeV2(card);
    payload.schemaVersion = SCHEMA;
    var errors = validateNumbers(payload.height, payload.weight);
    if (Object.keys(errors).length > 0) {
      return false;
    }
    return safeSet(KEY_V2, JSON.stringify(payload));
  }

  function clear() {
    safeRemove(KEY_V2);
    // 一并删除 v1，避免清空后重新加载时旧数据被再次迁移（复活）。
    safeRemove(KEY_V1);
  }

  // ---------- DOM 小工具 ----------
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
    node.addEventListener('click', handler);
    return node;
  }

  function labelOf(options, value, skipEmpty) {
    for (var i = 0; i < options.length; i += 1) {
      if (options[i].value === value) {
        if (skipEmpty && value === '') {
          return '';
        }
        return options[i].label;
      }
    }
    return '';
  }

  function selectedOf(inputs, options) {
    return options.filter(function (option) {
      return inputs[option.value] && inputs[option.value].checked;
    }).map(function (option) {
      return option.value;
    });
  }

  function textField(labelText, id, value, opts) {
    opts = opts || {};
    var wrap = el('div', 'card-field');
    var label = el('label', '', labelText);
    label.htmlFor = id;
    var input = el(opts.textarea ? 'textarea' : 'input');
    input.id = id;
    input.className = 'text-input';
    if (!opts.textarea) {
      input.type = opts.type || 'text';
      if (opts.inputMode) {
        input.inputMode = opts.inputMode;
      }
      if (opts.min !== undefined) {
        input.min = String(opts.min);
      }
      if (opts.max !== undefined) {
        input.max = String(opts.max);
      }
      if (opts.step !== undefined) {
        input.step = String(opts.step);
      }
    }
    if (opts.placeholder) {
      input.placeholder = opts.placeholder;
    }
    input.value = typeof value === 'string' ? value : '';
    wrap.appendChild(label);
    wrap.appendChild(input);
    if (opts.hint) {
      wrap.appendChild(el('div', 'card-hint', opts.hint));
    }
    return { wrap: wrap, input: input };
  }

  function selectField(labelText, id, options, value) {
    var wrap = el('div', 'card-field');
    var label = el('label', '', labelText);
    label.htmlFor = id;
    var select = el('select');
    select.id = id;
    select.className = 'text-input';
    options.forEach(function (option) {
      var item = el('option', '', option.label);
      item.value = option.value;
      select.appendChild(item);
    });
    select.value = typeof value === 'string' ? value : '';
    wrap.appendChild(label);
    wrap.appendChild(select);
    return { wrap: wrap, input: select };
  }

  function makeCheckGroup(legendText, options, selected, onChange) {
    var fieldset = el('fieldset', 'card-group');
    fieldset.appendChild(el('legend', '', legendText));
    var grid = el('div', 'check-grid');
    var inputs = {};
    options.forEach(function (option) {
      var wrap = el('label', 'check-item');
      var input = el('input');
      input.type = 'checkbox';
      input.value = option.value;
      input.checked = selected.indexOf(option.value) !== -1;
      input.addEventListener('change', function () {
        if (onChange) {
          onChange(option.value, inputs);
        }
      });
      inputs[option.value] = input;
      wrap.appendChild(input);
      wrap.appendChild(el('span', '', option.label));
      grid.appendChild(wrap);
    });
    fieldset.appendChild(grid);
    return { fs: fieldset, inputs: inputs };
  }

  function addNotice(root) {
    root.appendChild(el('div', 'card-notice', '仅保存在本机，不上传'));
  }

  function addNoticeSoft(root, message) {
    if (message) {
      root.appendChild(el('p', 'card-notice-soft', message));
    }
  }

  function addSoonRow(root) {
    var row = el('div', 'soon-row');
    var exportBtn = el('button', 'btn btn-quiet', '加密导出（即将推出）');
    exportBtn.type = 'button';
    exportBtn.disabled = true;
    var codeBtn = el('button', 'btn btn-quiet', '恢复码（即将推出）');
    codeBtn.type = 'button';
    codeBtn.disabled = true;
    row.appendChild(exportBtn);
    row.appendChild(codeBtn);
    root.appendChild(row);
  }

  function addClearConfirm(root, ctx) {
    var existing = root.querySelector('.confirm-panel');
    if (existing) {
      existing.remove();
      return;
    }
    var panel = el('div', 'confirm-panel');
    panel.appendChild(el('p', '', '确认清空本机急救卡？此操作不可撤销。'));
    var actions = el('div', 'soon-row');
    actions.appendChild(button('确认清空', 'btn btn-secondary', function () {
      clear();
      ctx.navigate('#/card');
    }));
    actions.appendChild(button('取消', 'btn btn-quiet', function () {
      panel.remove();
    }));
    panel.appendChild(actions);
    root.appendChild(panel);
  }

  // ---------- 查看页 ----------
  function readout(title, valueNodes, big) {
    var item = el('div', 'card-readout');
    var titleClass = big ? 'readout-title readout-title-big' : 'readout-title';
    item.appendChild(el('div', titleClass, title));
    var values = el('div', 'readout-values');
    valueNodes.forEach(function (node) {
      values.appendChild(node);
    });
    item.appendChild(values);
    return item;
  }

  function line(text) {
    return el('div', 'readout-line', text);
  }

  function tagList(texts) {
    var box = el('div', 'read-tags');
    texts.forEach(function (text) {
      box.appendChild(el('span', 'read-tag', text));
    });
    return box;
  }

  function renderView(root, ctx) {
    root.textContent = '';
    root.appendChild(el('h1', 'page-title', '本机急救卡'));
    addNotice(root);

    var loaded = load();
    addNoticeSoft(root, loaded.notice);

    if (!loaded.card) {
      var empty = el('div', 'card-empty');
      empty.appendChild(el('p', '', '尚未填写'));
      empty.appendChild(button('去填写', 'btn btn-secondary', function () {
        ctx.navigate('#/card/edit');
      }));
      root.appendChild(empty);
    } else {
      var c = loaded.card;
      var view = el('div', 'card-view');

      // 1) 血型（含 Rh）
      var bloodParts = [];
      var bloodLabel = labelOf(BLOOD_TYPES, c.bloodType, true);
      var rhLabel = labelOf(RH_TYPES, c.rh, true);
      if (bloodLabel) {
        bloodParts.push(bloodLabel);
      }
      if (rhLabel) {
        bloodParts.push('Rh ' + rhLabel);
      }
      var bloodNodes = [line(bloodParts.length ? bloodParts.join('，') : '未填写')];
      if (c.bloodNote) {
        bloodNodes.push(line('备注：' + c.bloodNote));
      }
      view.appendChild(readout('血型（含 Rh）', bloodNodes, true));

      // 2) 过敏
      var allergyTexts = [];
      if (c.allergies.indexOf('none') !== -1) {
        allergyTexts.push('无已知过敏');
      } else {
        c.allergies.forEach(function (value) {
          if (value === 'other') {
            allergyTexts.push(c.allergiesOtherText ? '其他：' + c.allergiesOtherText : '其他');
          } else {
            var label = labelOf(ALLERGY_OPTIONS, value, true);
            if (label) {
              allergyTexts.push(label);
            }
          }
        });
      }
      view.appendChild(readout('过敏', [allergyTexts.length ? tagList(allergyTexts) : line('未填写')], true));

      // 3) 慢性病
      var chronicTexts = [];
      c.chronic.forEach(function (value) {
        if (value === 'heart') {
          var subTexts = c.chronicHeart.map(function (sub) {
            return labelOf(HEART_SUB_OPTIONS, sub, true);
          }).filter(function (text) {
            return text;
          });
          chronicTexts.push(subTexts.length ? '心脏病（' + subTexts.join('、') + '）' : '心脏病');
        } else if (value === 'other') {
          chronicTexts.push(c.chronicOtherText ? '其他：' + c.chronicOtherText : '其他');
        } else {
          var chronicLabel = labelOf(CHRONIC_OPTIONS, value, true);
          if (chronicLabel) {
            chronicTexts.push(chronicLabel);
          }
        }
      });
      view.appendChild(readout('慢性病', [chronicTexts.length ? tagList(chronicTexts) : line('未填写')], false));

      // 4) 用药
      var medTexts = c.medications.map(function (value) {
        return labelOf(MEDICATION_OPTIONS, value, true);
      }).filter(function (text) {
        return text;
      });
      if (c.medicationsSupplement) {
        medTexts.push('补充：' + c.medicationsSupplement);
      }
      view.appendChild(readout('用药', [medTexts.length ? tagList(medTexts) : line('未填写')], false));

      // 5) 植入物/特殊情况
      var implantTexts = c.implants.map(function (value) {
        return labelOf(IMPLANT_OPTIONS, value, true);
      }).filter(function (text) {
        return text;
      });
      view.appendChild(readout('植入物/特殊情况', [implantTexts.length ? tagList(implantTexts) : line('未填写')], false));

      // 6) 紧急联系人
      var contactNodes = [];
      c.contacts.forEach(function (contact) {
        var name = asString(contact.name).trim();
        var phone = asString(contact.phone).trim();
        if (name || phone) {
          contactNodes.push(line(name && phone ? name + '　' + phone : (name || phone)));
        }
      });
      view.appendChild(readout('紧急联系人', [contactNodes.length ? contactNodes[0] : line('未填写')].concat(contactNodes.slice(1)), false));

      // 7) 身高体重
      var bodyNodes = [line('身高：' + (c.height ? c.height + ' cm' : '未填写'))];
      bodyNodes.push(line('体重：' + (c.weight ? c.weight + ' kg' : '未填写')));
      view.appendChild(readout('身高体重', bodyNodes, false));

      // 8) 沟通语言
      var languageTexts = c.languages.map(function (value) {
        if (value === 'other') {
          return c.languagesOtherText ? '其他：' + c.languagesOtherText : '其他';
        }
        return labelOf(LANGUAGE_OPTIONS, value, true);
      }).filter(function (text) {
        return text;
      });
      view.appendChild(readout('沟通语言', [languageTexts.length ? tagList(languageTexts) : line('未填写')], false));

      root.appendChild(view);

      var actions = el('div', 'soon-row');
      actions.appendChild(button('编辑', 'btn btn-secondary', function () {
        ctx.navigate('#/card/edit');
      }));
      actions.appendChild(button('清空', 'btn btn-quiet', function () {
        addClearConfirm(root, ctx);
      }));
      root.appendChild(actions);
    }

    addSoonRow(root);
    root.appendChild(button('返回首页', 'btn btn-secondary', function () {
      ctx.navigate('#/');
    }));
  }

  // ---------- 填写页 ----------
  function renderEdit(root, ctx) {
    root.textContent = '';
    root.appendChild(el('h1', 'page-title', '编辑本机急救卡'));
    addNotice(root);

    var loaded = load();
    var values = loaded.card || emptyCard();
    var form = el('div', 'card-form');
    addNoticeSoft(form, loaded.notice);

    // 血型 / Rh / 备注
    var bloodFs = el('fieldset', 'card-group');
    bloodFs.appendChild(el('legend', '', '血型与 Rh'));
    var bloodRow = el('div', 'inline-fields');
    var bloodSel = selectField('血型', 'card-bloodType', BLOOD_TYPES, values.bloodType);
    var rhSel = selectField('Rh', 'card-rh', RH_TYPES, values.rh);
    bloodRow.appendChild(bloodSel.wrap);
    bloodRow.appendChild(rhSel.wrap);
    bloodFs.appendChild(bloodRow);
    var bloodNoteField = textField('血型备注', 'card-bloodNote', values.bloodNote, {
      hint: '无法识别旧数据时保留的原文，可清空'
    });
    bloodFs.appendChild(bloodNoteField.wrap);
    form.appendChild(bloodFs);

    // 身高 / 体重
    var bodyFs = el('fieldset', 'card-group');
    bodyFs.appendChild(el('legend', '', '身高与体重'));
    var bodyRow = el('div', 'inline-fields');
    var heightField = textField('身高（cm）', 'card-height', values.height, {
      type: 'number', inputMode: 'numeric', min: 30, max: 250, step: 1, hint: '整数，可留空'
    });
    var weightField = textField('体重（kg）', 'card-weight', values.weight, {
      type: 'number', inputMode: 'decimal', min: 2, max: 400, step: 0.1, hint: '可一位小数，可留空'
    });
    bodyRow.appendChild(heightField.wrap);
    bodyRow.appendChild(weightField.wrap);
    bodyFs.appendChild(bodyRow);
    form.appendChild(bodyFs);

    // 慢性病
    var chronicGroup = makeCheckGroup('慢性病（可多选）', CHRONIC_OPTIONS, values.chronic, function (value, inputs) {
      if (value === 'heart') {
        var isOn = inputs.heart.checked;
        heartBox.hidden = !isOn;
        if (!isOn) {
          HEART_SUB_OPTIONS.forEach(function (option) {
            heartSubs[option.value].checked = false;
          });
        }
      }
      if (value === 'other') {
        var otherOn = inputs.other.checked;
        chronicOtherWrap.hidden = !otherOn;
        if (!otherOn) {
          chronicOtherInput.value = '';
        }
      }
    });
    form.appendChild(chronicGroup.fs);

    var heartBox = el('div', 'sub-checks');
    heartBox.appendChild(el('div', 'sub-title', '心脏病细分（可多选）'));
    var heartSubs = {};
    HEART_SUB_OPTIONS.forEach(function (option) {
      var wrap = el('label', 'check-item');
      var input = el('input');
      input.type = 'checkbox';
      input.value = option.value;
      input.checked = values.chronicHeart.indexOf(option.value) !== -1;
      heartSubs[option.value] = input;
      wrap.appendChild(input);
      wrap.appendChild(el('span', '', option.label));
      heartBox.appendChild(wrap);
    });
    heartBox.hidden = chronicGroup.inputs.heart.checked !== true;
    chronicGroup.fs.appendChild(heartBox);

    var chronicOtherWrap = el('div', 'sub-text');
    var chronicOtherLabel = el('label', '', '其他慢性病补充说明');
    var chronicOtherInput = el('input');
    chronicOtherLabel.htmlFor = 'card-chronicOther';
    chronicOtherInput.id = 'card-chronicOther';
    chronicOtherInput.type = 'text';
    chronicOtherInput.className = 'text-input';
    chronicOtherInput.value = values.chronicOtherText;
    chronicOtherWrap.appendChild(chronicOtherLabel);
    chronicOtherWrap.appendChild(chronicOtherInput);
    chronicOtherWrap.hidden = chronicGroup.inputs.other.checked !== true;
    chronicGroup.fs.appendChild(chronicOtherWrap);

    // 过敏（「无已知过敏」与其他所有项互斥）
    var allergyGroup = makeCheckGroup('过敏（可多选）', ALLERGY_OPTIONS, values.allergies, function (value, inputs) {
      if (value === 'none') {
        if (inputs.none.checked) {
          ALLERGY_OPTIONS.forEach(function (option) {
            if (option.value !== 'none') {
              inputs[option.value].checked = false;
            }
          });
          allergyOtherInput.value = '';
          allergyOtherWrap.hidden = true;
        }
        return;
      }
      if (inputs.none.checked) {
        inputs.none.checked = false;
      }
      if (value === 'other') {
        allergyOtherWrap.hidden = !inputs.other.checked;
        if (!inputs.other.checked) {
          allergyOtherInput.value = '';
        }
      }
    });
    form.appendChild(allergyGroup.fs);

    var allergyOtherWrap = el('div', 'sub-text');
    var allergyOtherLabel = el('label', '', '其他过敏补充说明');
    var allergyOtherInput = el('input');
    allergyOtherLabel.htmlFor = 'card-allergyOther';
    allergyOtherInput.id = 'card-allergyOther';
    allergyOtherInput.type = 'text';
    allergyOtherInput.className = 'text-input';
    allergyOtherInput.value = values.allergiesOtherText;
    allergyOtherWrap.appendChild(allergyOtherLabel);
    allergyOtherWrap.appendChild(allergyOtherInput);
    allergyOtherWrap.hidden = allergyGroup.inputs.other.checked !== true && allergyGroup.inputs.none.checked !== true;
    allergyGroup.fs.appendChild(allergyOtherWrap);

    // 在用药
    var medicationGroup = makeCheckGroup('在用药（类别可多选）', MEDICATION_OPTIONS, values.medications, null);
    form.appendChild(medicationGroup.fs);
    var medSupplement = textField('补充（药名等）', 'card-medicationsSupplement', values.medicationsSupplement, {
      textarea: true, hint: '始终可见，可填写具体药名'
    });
    medicationGroup.fs.appendChild(medSupplement.wrap);

    // 植入物/特殊情况
    var implantGroup = makeCheckGroup('植入物/特殊情况（可多选）', IMPLANT_OPTIONS, values.implants, null);
    form.appendChild(implantGroup.fs);

    // 沟通语言
    var languageGroup = makeCheckGroup('沟通语言（可多选）', LANGUAGE_OPTIONS, values.languages, function (value, inputs) {
      if (value === 'other') {
        languageOtherWrap.hidden = !inputs.other.checked;
        if (!inputs.other.checked) {
          languageOtherInput.value = '';
        }
      }
    });
    form.appendChild(languageGroup.fs);
    var languageOtherWrap = el('div', 'sub-text');
    var languageOtherLabel = el('label', '', '其他语言补充说明');
    var languageOtherInput = el('input');
    languageOtherLabel.htmlFor = 'card-languageOther';
    languageOtherInput.id = 'card-languageOther';
    languageOtherInput.type = 'text';
    languageOtherInput.className = 'text-input';
    languageOtherInput.value = values.languagesOtherText;
    languageOtherWrap.appendChild(languageOtherLabel);
    languageOtherWrap.appendChild(languageOtherInput);
    languageOtherWrap.hidden = languageGroup.inputs.other.checked !== true;
    languageGroup.fs.appendChild(languageOtherWrap);

    // 紧急联系人
    var contactFs = el('fieldset', 'card-group');
    contactFs.appendChild(el('legend', '', '紧急联系人（最多 5 位）'));
    var contactList = el('div', 'contact-list');
    contactFs.appendChild(contactList);
    var contacts = values.contacts.map(function (contact) {
      return { name: contact.name, phone: contact.phone };
    });
    var addBtn;

    function renderContactRows() {
      contactList.textContent = '';
      contacts.forEach(function (contact, index) {
        var row = el('div', 'contact-row');
        var fields = el('div', 'contact-fields');
        var nameField = textField('姓名', 'contact-name-' + index, contact.name, {});
        nameField.input.addEventListener('input', function () {
          contact.name = nameField.input.value;
        });
        var phoneField = textField('电话', 'contact-phone-' + index, contact.phone, {
          inputMode: 'tel',
          placeholder: '示例：000-0000',
          hint: '普通文本，不校验、不生成链接'
        });
        phoneField.input.addEventListener('input', function () {
          contact.phone = phoneField.input.value;
        });
        fields.appendChild(nameField.wrap);
        fields.appendChild(phoneField.wrap);
        row.appendChild(fields);
        row.appendChild(button('删除', 'btn btn-quiet btn-small', function () {
          contacts.splice(index, 1);
          if (contacts.length === 0) {
            contacts.push({ name: '', phone: '' });
          }
          renderContactRows();
          updateAddState();
        }));
        contactList.appendChild(row);
      });
    }

    function updateAddState() {
      addBtn.disabled = contacts.length >= MAX_CONTACTS;
    }

    renderContactRows();
    addBtn = button('添加联系人', 'btn btn-secondary', function () {
      if (contacts.length >= MAX_CONTACTS) {
        return;
      }
      contacts.push({ name: '', phone: '' });
      renderContactRows();
      updateAddState();
    });
    contactFs.appendChild(addBtn);
    updateAddState();
    form.appendChild(contactFs);

    root.appendChild(form);

    var status = el('p', 'field-status', '');
    var saveBtn = button('保存', 'btn btn-emergency', function () {
      var next = emptyCard();
      next.height = heightField.input.value.trim();
      next.weight = weightField.input.value.trim();
      next.bloodType = bloodSel.input.value;
      next.rh = rhSel.input.value;
      next.bloodNote = bloodNoteField.input.value;
      next.chronic = selectedOf(chronicGroup.inputs, CHRONIC_OPTIONS);
      next.chronicHeart = Object.keys(heartSubs).filter(function (key) {
        return heartSubs[key].checked;
      });
      next.chronicOtherText = chronicGroup.inputs.other.checked ? chronicOtherInput.value : '';
      next.allergies = selectedOf(allergyGroup.inputs, ALLERGY_OPTIONS);
      next.allergiesOtherText = allergyGroup.inputs.other.checked && next.allergies.indexOf('none') === -1
        ? allergyOtherInput.value : '';
      next.medications = selectedOf(medicationGroup.inputs, MEDICATION_OPTIONS);
      next.medicationsSupplement = medSupplement.input.value;
      next.implants = selectedOf(implantGroup.inputs, IMPLANT_OPTIONS);
      next.languages = selectedOf(languageGroup.inputs, LANGUAGE_OPTIONS);
      next.languagesOtherText = languageGroup.inputs.other.checked ? languageOtherInput.value : '';
      next.contacts = contacts.filter(function (contact) {
        return contact.name.trim() !== '' || contact.phone.trim() !== '';
      }).map(function (contact) {
        return { name: contact.name.trim(), phone: contact.phone.trim() };
      });
      if (next.contacts.length === 0) {
        next.contacts = [{ name: '', phone: '' }];
      }

      var errors = validateNumbers(next.height, next.weight);
      var keys = Object.keys(errors);
      if (keys.length > 0) {
        status.className = 'field-status is-error';
        status.textContent = keys.map(function (key) {
          return errors[key];
        }).join(' ');
        return;
      }

      // 保存前兜底：无已知过敏不能与其他项共存。
      if (next.allergies.indexOf('none') !== -1 && next.allergies.length > 1) {
        next.allergies = ['none'];
        next.allergiesOtherText = '';
      }

      status.className = 'field-status';
      status.textContent = save(next) ? '已保存到本机。' : '保存失败，本机存储不可用。';
    });

    var actions = el('div', 'soon-row');
    actions.appendChild(saveBtn);
    actions.appendChild(button('清空', 'btn btn-quiet', function () {
      addClearConfirm(root, ctx);
    }));
    root.appendChild(actions);
    root.appendChild(status);

    addSoonRow(root);
    var nav = el('div', 'soon-row');
    nav.appendChild(button('查看急救卡', 'btn btn-secondary', function () {
      ctx.navigate('#/card');
    }));
    nav.appendChild(button('返回首页', 'btn btn-secondary', function () {
      ctx.navigate('#/');
    }));
    root.appendChild(nav);
  }

  window.SOSMG.card = {
    renderView: renderView,
    renderEdit: renderEdit,
    _test: {
      KEY_V1: KEY_V1,
      KEY_V2: KEY_V2,
      SCHEMA: SCHEMA,
      emptyCard: emptyCard,
      normalizeV2: normalizeV2,
      parseBloodType: parseBloodType,
      migrateV1: migrateV1,
      validateNumbers: validateNumbers,
      load: load,
      save: save,
      clear: clear
    }
  };
})();
