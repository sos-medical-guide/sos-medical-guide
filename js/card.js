'use strict';

/*
 * Local emergency card (v2). Only localStorage is used; no upload, no network.
 * All DOM text goes through textContent and the i18n dictionary.
 * Pure helpers are exposed for testing and avoid any browser globals.
 */
(function () {
  window.SOSMG = window.SOSMG || {};

  var KEY_V2 = 'sosmg.v2.card';
  var KEY_V1 = 'sosmg.v1.card';
  var SCHEMA = 2;
  var MAX_CONTACTS = 5;
  var ctxRef = null;

  function T(key, params) {
    return ctxRef && typeof ctxRef.t === 'function' ? ctxRef.t(key, params) : key;
  }

  // ---------- Fixed option values; display labels come from i18n ----------
  var BLOOD_TYPES = [
    { value: '', key: 'card.opt.select' },
    { value: 'A', key: 'card.opt.blood.A' },
    { value: 'B', key: 'card.opt.blood.B' },
    { value: 'AB', key: 'card.opt.blood.AB' },
    { value: 'O', key: 'card.opt.blood.O' },
    { value: 'unknown', key: 'card.opt.blood.unknown' }
  ];
  var RH_TYPES = [
    { value: '', key: 'card.opt.select' },
    { value: 'positive', key: 'card.opt.rh.positive' },
    { value: 'negative', key: 'card.opt.rh.negative' },
    { value: 'unknown', key: 'card.opt.rh.unknown' }
  ];
  var CHRONIC_OPTIONS = [
    { value: 'hypertension', key: 'card.opt.chronic.hypertension' },
    { value: 'heart', key: 'card.opt.chronic.heart' },
    { value: 'diabetes', key: 'card.opt.chronic.diabetes' },
    { value: 'asthma', key: 'card.opt.chronic.asthma' },
    { value: 'epilepsy', key: 'card.opt.chronic.epilepsy' },
    { value: 'stroke', key: 'card.opt.chronic.stroke' },
    { value: 'kidney', key: 'card.opt.chronic.kidney' },
    { value: 'liver', key: 'card.opt.chronic.liver' },
    { value: 'bleeding', key: 'card.opt.chronic.bleeding' },
    { value: 'pregnancy', key: 'card.opt.chronic.pregnancy' },
    { value: 'other', key: 'card.opt.chronic.other' }
  ];
  var HEART_SUB_OPTIONS = [
    { value: 'coronary', key: 'card.opt.heart.coronary' },
    { value: 'heartFailure', key: 'card.opt.heart.heartFailure' },
    { value: 'arrhythmia', key: 'card.opt.heart.arrhythmia' }
  ];
  var ALLERGY_OPTIONS = [
    { value: 'penicillin', key: 'card.opt.allergy.penicillin' },
    { value: 'cephalosporin', key: 'card.opt.allergy.cephalosporin' },
    { value: 'sulfonamide', key: 'card.opt.allergy.sulfonamide' },
    { value: 'nsaid', key: 'card.opt.allergy.nsaid' },
    { value: 'contrast', key: 'card.opt.allergy.contrast' },
    { value: 'latex', key: 'card.opt.allergy.latex' },
    { value: 'food', key: 'card.opt.allergy.food' },
    { value: 'none', key: 'card.opt.allergy.none' },
    { value: 'other', key: 'card.opt.allergy.other' }
  ];
  var MEDICATION_OPTIONS = [
    { value: 'antihypertensive', key: 'card.opt.med.antihypertensive' },
    { value: 'antidiabetic', key: 'card.opt.med.antidiabetic' },
    { value: 'anticoagulant', key: 'card.opt.med.anticoagulant' },
    { value: 'antiplatelet', key: 'card.opt.med.antiplatelet' },
    { value: 'asthmaInhaler', key: 'card.opt.med.asthmaInhaler' },
    { value: 'antiepileptic', key: 'card.opt.med.antiepileptic' }
  ];
  var IMPLANT_OPTIONS = [
    { value: 'pacemaker', key: 'card.opt.implant.pacemaker' },
    { value: 'stent', key: 'card.opt.implant.stent' },
    { value: 'joint', key: 'card.opt.implant.joint' },
    { value: 'transplant', key: 'card.opt.implant.transplant' }
  ];
  var LANGUAGE_OPTIONS = [
    { value: 'zh', key: 'card.opt.lang.zh' },
    { value: 'en', key: 'card.opt.lang.en' },
    { value: 'vi', key: 'card.opt.lang.vi' },
    { value: 'other', key: 'card.opt.lang.other' }
  ];

  // ---------- Pure data helpers ----------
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
    if (card.allergies.indexOf('none') !== -1 && card.allergies.length > 1) {
      card.allergies = ['none'];
      card.allergiesOtherText = '';
    }
    return card;
  }

  var CJK_XING = '\u578B';
  var CJK_XUE = '\u8840';
  var CJK_YANG = '\u9633\u6027';
  var CJK_YIN = '\u9634\u6027';
  var FULL_PLUS = '\uFF0B';
  var FULL_MINUS = '\uFF0D';
  var BLOOD_RE = new RegExp('^(AB|A|B|O)(' + CJK_XING + ')?(' + CJK_XUE + ')?(Rh)?([+\uFF0B\\-\uFF0D]|' + CJK_YANG + '|' + CJK_YIN + ')?$', 'i');

  function parseBloodType(raw) {
    var text = typeof raw === 'string' ? raw.trim() : '';
    if (!text) {
      return { bloodType: '', rh: '', note: '' };
    }
    var compact = text.replace(/[\s\u3000]/g, '');
    var match = BLOOD_RE.exec(compact);
    if (!match) {
      return { bloodType: 'unknown', rh: 'unknown', note: text };
    }
    var sign = match[5] || '';
    var rh = 'unknown';
    if (sign === '+' || sign === FULL_PLUS || sign === CJK_YANG) {
      rh = 'positive';
    } else if (sign === '-' || sign === FULL_MINUS || sign === CJK_YIN) {
      rh = 'negative';
    }
    return { bloodType: match[1].toUpperCase(), rh: rh, note: '' };
  }

  function migrateV1(oldCard, translate) {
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
      displayName = typeof translate === 'function'
        ? translate('card.migration.contactName', { name: name, relation: relation })
        : name + ' ' + relation;
    } else if (!name && relation) {
      displayName = relation;
    }
    if (displayName || method) {
      next.contacts = [{ name: displayName, phone: method }];
    }
    return next;
  }

  /* Returns i18n keys, not display strings, so the pure helper stays language-neutral. */
  function validateNumbers(height, weight) {
    var errors = {};
    var h = typeof height === 'string' ? height.trim() : '';
    var w = typeof weight === 'string' ? weight.trim() : '';
    if (h) {
      var hValid = /^\d+$/.test(h) && Number(h) >= 30 && Number(h) <= 250;
      if (!hValid) {
        errors.height = 'card.error.height';
      }
    }
    if (w) {
      var wValid = /^\d+(\.\d)?$/.test(w) && Number(w) >= 2 && Number(w) <= 400;
      if (!wValid) {
        errors.weight = 'card.error.weight';
      }
    }
    return errors;
  }

  // ---------- localStorage wrappers ----------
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

  function load() {
    var result = { card: null, noticeKey: '' };
    var rawV2 = safeGet(KEY_V2);
    if (rawV2 !== null) {
      if (!rawV2) {
        result.noticeKey = 'card.load.empty';
        return result;
      }
      try {
        var parsedV2 = JSON.parse(rawV2);
        if (parsedV2 && typeof parsedV2 === 'object' && parsedV2.schemaVersion === SCHEMA) {
          result.card = normalizeV2(parsedV2);
        } else {
          result.noticeKey = 'card.load.badFormat';
        }
      } catch (err) {
        result.noticeKey = 'card.load.readFail';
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
      var migrated = migrateV1(old, T);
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
      safeRemove(KEY_V2);
      result.noticeKey = 'card.load.migrateFail';
      return result;
    }
  }

  function save(cardValue) {
    var payload = normalizeV2(cardValue);
    payload.schemaVersion = SCHEMA;
    var errors = validateNumbers(payload.height, payload.weight);
    if (Object.keys(errors).length > 0) {
      return false;
    }
    return safeSet(KEY_V2, JSON.stringify(payload));
  }

  function clear() {
    safeRemove(KEY_V2);
    safeRemove(KEY_V1);
  }

  // ---------- DOM helpers ----------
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
        return T(options[i].key);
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
      var item = el('option', '', T(option.key));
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
      wrap.appendChild(el('span', '', T(option.key)));
      grid.appendChild(wrap);
    });
    fieldset.appendChild(grid);
    return { fs: fieldset, inputs: inputs };
  }

  function addNotice(root) {
    root.appendChild(el('div', 'card-notice', T('card.notice')));
  }

  function addNoticeSoft(root, message) {
    if (message) {
      root.appendChild(el('p', 'card-notice-soft', message));
    }
  }

  function addSoonRow(root) {
    var row = el('div', 'soon-row');
    var exportBtn = el('button', 'btn btn-quiet', T('card.soon.export'));
    exportBtn.type = 'button';
    exportBtn.disabled = true;
    var codeBtn = el('button', 'btn btn-quiet', T('card.soon.code'));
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
    panel.appendChild(el('p', '', T('card.clear.confirm')));
    var actions = el('div', 'soon-row');
    actions.appendChild(button(T('card.clear.ok'), 'btn btn-secondary', function () {
      clear();
      if (typeof ctx.refresh === 'function') {
        ctx.refresh();
      } else {
        ctx.navigate('#/card');
      }
    }));
    actions.appendChild(button(T('card.clear.cancel'), 'btn btn-quiet', function () {
      panel.remove();
    }));
    panel.appendChild(actions);
    root.appendChild(panel);
  }

  // ---------- View ----------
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
    ctxRef = ctx;
    root.textContent = '';
    root.appendChild(el('h1', 'page-title', T('card.view.title')));
    addNotice(root);

    var loaded = load();
    addNoticeSoft(root, loaded.noticeKey ? T(loaded.noticeKey) : '');
    var c = loaded.card || emptyCard();

    var view = el('div', 'card-view');

    var bloodParts = [];
    var bloodLabel = labelOf(BLOOD_TYPES, c.bloodType, true);
    var rhLabel = labelOf(RH_TYPES, c.rh, true);
    if (bloodLabel) {
      bloodParts.push(bloodLabel);
    }
    if (rhLabel) {
      bloodParts.push(T('card.readout.rh', { rh: rhLabel }));
    }
    var bloodNodes = [line(bloodParts.length ? bloodParts.join(T('card.join.comma')) : T('card.notFilled'))];
    if (c.bloodNote) {
      bloodNodes.push(line(T('card.readout.bloodNote', { note: c.bloodNote })));
    }
    view.appendChild(readout(T('card.readout.bloodType'), bloodNodes, true));

    var allergyTexts = [];
    if (c.allergies.indexOf('none') !== -1) {
      allergyTexts.push(T('card.opt.allergy.none'));
    } else {
      c.allergies.forEach(function (value) {
        if (value === 'other') {
          allergyTexts.push(c.allergiesOtherText
            ? T('card.readout.other', { text: c.allergiesOtherText })
            : T('card.opt.allergy.other'));
        } else {
          var label = labelOf(ALLERGY_OPTIONS, value, true);
          if (label) {
            allergyTexts.push(label);
          }
        }
      });
    }
    view.appendChild(readout(T('card.readout.allergy'), [allergyTexts.length ? tagList(allergyTexts) : line(T('card.notFilled'))], true));

    var chronicTexts = [];
    c.chronic.forEach(function (value) {
      if (value === 'heart') {
        var subTexts = c.chronicHeart.map(function (sub) {
          return labelOf(HEART_SUB_OPTIONS, sub, true);
        }).filter(function (text) {
          return text;
        });
        chronicTexts.push(subTexts.length
          ? T('card.readout.chronicHeart', { subs: subTexts.join(T('card.join.enum')) })
          : T('card.opt.chronic.heart'));
      } else if (value === 'other') {
        chronicTexts.push(c.chronicOtherText
          ? T('card.readout.other', { text: c.chronicOtherText })
          : T('card.opt.chronic.other'));
      } else {
        var chronicLabel = labelOf(CHRONIC_OPTIONS, value, true);
        if (chronicLabel) {
          chronicTexts.push(chronicLabel);
        }
      }
    });
    view.appendChild(readout(T('card.readout.chronic'), [chronicTexts.length ? tagList(chronicTexts) : line(T('card.notFilled'))], false));

    var medTexts = c.medications.map(function (value) {
      return labelOf(MEDICATION_OPTIONS, value, true);
    }).filter(function (text) {
      return text;
    });
    if (c.medicationsSupplement) {
      medTexts.push(T('card.readout.supplement', { text: c.medicationsSupplement }));
    }
    view.appendChild(readout(T('card.readout.medication'), [medTexts.length ? tagList(medTexts) : line(T('card.notFilled'))], false));

    var implantTexts = c.implants.map(function (value) {
      return labelOf(IMPLANT_OPTIONS, value, true);
    }).filter(function (text) {
      return text;
    });
    view.appendChild(readout(T('card.readout.implant'), [implantTexts.length ? tagList(implantTexts) : line(T('card.notFilled'))], false));

    var contactNodes = [];
    c.contacts.forEach(function (contact) {
      var name = asString(contact.name).trim();
      var phone = asString(contact.phone).trim();
      if (name || phone) {
        contactNodes.push(line(name && phone ? name + ' ' + phone : (name || phone)));
      }
    });
    var contactViewNodes = contactNodes.length > 0 ? contactNodes : [line(T('card.notFilled'))];
    view.appendChild(readout(T('card.readout.contact'), contactViewNodes, false));

    var bodyNodes = [line(c.height ? T('card.readout.height', { value: c.height }) : T('card.readout.heightEmpty'))];
    bodyNodes.push(line(c.weight ? T('card.readout.weight', { value: c.weight }) : T('card.readout.weightEmpty')));
    view.appendChild(readout(T('card.readout.body'), bodyNodes, false));

    var languageTexts = c.languages.map(function (value) {
      if (value === 'other') {
        return c.languagesOtherText
          ? T('card.readout.other', { text: c.languagesOtherText })
          : T('card.opt.lang.other');
      }
      return labelOf(LANGUAGE_OPTIONS, value, true);
    }).filter(function (text) {
      return text;
    });
    view.appendChild(readout(T('card.readout.language'), [languageTexts.length ? tagList(languageTexts) : line(T('card.notFilled'))], false));

    root.appendChild(view);

    var actions = el('div', 'soon-row');
    if (loaded.card) {
      actions.appendChild(button(T('card.btn.edit'), 'btn btn-secondary', function () {
        ctx.navigate('#/card/edit');
      }));
      actions.appendChild(button(T('card.btn.clear'), 'btn btn-quiet', function () {
        addClearConfirm(root, ctx);
      }));
    } else {
      actions.appendChild(button(T('card.goEdit'), 'btn btn-secondary', function () {
        ctx.navigate('#/card/edit');
      }));
    }
    root.appendChild(actions);

    addSoonRow(root);
    root.appendChild(button(T('common.back'), 'btn btn-secondary', function () {
      ctx.navigate('#/');
    }));
  }

  // ---------- Edit ----------
  function renderEdit(root, ctx) {
    ctxRef = ctx;
    root.textContent = '';
    root.appendChild(el('h1', 'page-title', T('card.edit.title')));
    addNotice(root);

    var loaded = load();
    var values = loaded.card || emptyCard();
    var form = el('div', 'card-form');
    addNoticeSoft(form, loaded.noticeKey ? T(loaded.noticeKey) : '');

    var bloodFs = el('fieldset', 'card-group');
    bloodFs.appendChild(el('legend', '', T('card.group.blood')));
    var bloodRow = el('div', 'inline-fields');
    var bloodSel = selectField(T('card.field.bloodType'), 'card-bloodType', BLOOD_TYPES, values.bloodType);
    var rhSel = selectField(T('card.field.rh'), 'card-rh', RH_TYPES, values.rh);
    bloodRow.appendChild(bloodSel.wrap);
    bloodRow.appendChild(rhSel.wrap);
    bloodFs.appendChild(bloodRow);
    var bloodNoteField = textField(T('card.field.bloodNote'), 'card-bloodNote', values.bloodNote, {
      hint: T('card.hint.bloodNote')
    });
    bloodFs.appendChild(bloodNoteField.wrap);
    form.appendChild(bloodFs);

    var bodyFs = el('fieldset', 'card-group');
    bodyFs.appendChild(el('legend', '', T('card.group.body')));
    var bodyRow = el('div', 'inline-fields');
    var heightField = textField(T('card.field.height'), 'card-height', values.height, {
      type: 'number', inputMode: 'numeric', min: 30, max: 250, step: 1, hint: T('card.hint.height')
    });
    var weightField = textField(T('card.field.weight'), 'card-weight', values.weight, {
      type: 'number', inputMode: 'decimal', min: 2, max: 400, step: 0.1, hint: T('card.hint.weight')
    });
    bodyRow.appendChild(heightField.wrap);
    bodyRow.appendChild(weightField.wrap);
    bodyFs.appendChild(bodyRow);
    form.appendChild(bodyFs);

    var chronicGroup = makeCheckGroup(T('card.group.chronic'), CHRONIC_OPTIONS, values.chronic, function (value, inputs) {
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
    heartBox.appendChild(el('div', 'sub-title', T('card.chronic.heartSub')));
    var heartSubs = {};
    HEART_SUB_OPTIONS.forEach(function (option) {
      var wrap = el('label', 'check-item');
      var input = el('input');
      input.type = 'checkbox';
      input.value = option.value;
      input.checked = values.chronicHeart.indexOf(option.value) !== -1;
      heartSubs[option.value] = input;
      wrap.appendChild(input);
      wrap.appendChild(el('span', '', T(option.key)));
      heartBox.appendChild(wrap);
    });
    heartBox.hidden = chronicGroup.inputs.heart.checked !== true;
    chronicGroup.fs.appendChild(heartBox);

    var chronicOtherWrap = el('div', 'sub-text');
    var chronicOtherLabel = el('label', '', T('card.chronic.otherNote'));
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

    var allergyGroup = makeCheckGroup(T('card.group.allergy'), ALLERGY_OPTIONS, values.allergies, function (value, inputs) {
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
    var allergyOtherLabel = el('label', '', T('card.allergy.otherNote'));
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

    var medicationGroup = makeCheckGroup(T('card.group.medication'), MEDICATION_OPTIONS, values.medications, null);
    form.appendChild(medicationGroup.fs);
    var medSupplement = textField(T('card.field.medSupplement'), 'card-medicationsSupplement', values.medicationsSupplement, {
      textarea: true, hint: T('card.hint.medSupplement')
    });
    medicationGroup.fs.appendChild(medSupplement.wrap);

    var implantGroup = makeCheckGroup(T('card.group.implant'), IMPLANT_OPTIONS, values.implants, null);
    form.appendChild(implantGroup.fs);

    var languageGroup = makeCheckGroup(T('card.group.language'), LANGUAGE_OPTIONS, values.languages, function (value, inputs) {
      if (value === 'other') {
        languageOtherWrap.hidden = !inputs.other.checked;
        if (!inputs.other.checked) {
          languageOtherInput.value = '';
        }
      }
    });
    form.appendChild(languageGroup.fs);
    var languageOtherWrap = el('div', 'sub-text');
    var languageOtherLabel = el('label', '', T('card.language.otherNote'));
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

    var contactFs = el('fieldset', 'card-group');
    contactFs.appendChild(el('legend', '', T('card.group.contact')));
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
        var nameField = textField(T('card.field.contactName'), 'contact-name-' + index, contact.name, {});
        nameField.input.addEventListener('input', function () {
          contact.name = nameField.input.value;
        });
        var phoneField = textField(T('card.field.contactPhone'), 'contact-phone-' + index, contact.phone, {
          inputMode: 'tel',
          placeholder: T('card.placeholder.phone'),
          hint: T('card.hint.contactPhone')
        });
        phoneField.input.addEventListener('input', function () {
          contact.phone = phoneField.input.value;
        });
        fields.appendChild(nameField.wrap);
        fields.appendChild(phoneField.wrap);
        row.appendChild(fields);
        row.appendChild(button(T('card.btn.delete'), 'btn btn-quiet btn-small', function () {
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
    addBtn = button(T('card.btn.addContact'), 'btn btn-secondary', function () {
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
    var saveBtn = button(T('card.btn.save'), 'btn btn-emergency', function () {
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
          return T(errors[key]);
        }).join(' ');
        return;
      }

      if (next.allergies.indexOf('none') !== -1 && next.allergies.length > 1) {
        next.allergies = ['none'];
        next.allergiesOtherText = '';
      }

      status.className = 'field-status';
      status.textContent = save(next) ? T('card.saved') : T('card.save_failed');
    });

    var actions = el('div', 'soon-row');
    actions.appendChild(saveBtn);
    actions.appendChild(button(T('card.btn.clear'), 'btn btn-quiet', function () {
      addClearConfirm(root, ctx);
    }));
    root.appendChild(actions);
    root.appendChild(status);

    addSoonRow(root);
    var nav = el('div', 'soon-row');
    nav.appendChild(button(T('card.btn.view'), 'btn btn-secondary', function () {
      ctx.navigate('#/card');
    }));
    nav.appendChild(button(T('common.back'), 'btn btn-secondary', function () {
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
