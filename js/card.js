'use strict';

/*
 * 本机急救卡：仅使用 localStorage，不上传、不联网、不预置任何数据。
 * 所有写入 DOM 的内容都通过 textContent，避免拼接 HTML。
 */
(function () {
  window.SOSMG = window.SOSMG || {};

  var KEY = 'sosmg.v1.card';
  var SCHEMA = 1;

  var FIELDS = [
    { key: 'allergies', label: '过敏', type: 'textarea', hint: '如无请留空' },
    { key: 'medications', label: '用药', type: 'textarea', hint: '如无请留空' },
    { key: 'bloodType', label: '血型', type: 'text', hint: '不确定请留空' },
    { key: 'contactName', label: '紧急联系人 · 姓名', type: 'text', hint: '' },
    { key: 'contactRelation', label: '紧急联系人 · 关系', type: 'text', hint: '' },
    {
      key: 'contactMethod',
      label: '紧急联系人 · 联系方式',
      type: 'text',
      hint: '普通文本，不校验、不生成链接'
    }
  ];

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

  function safeLoad() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) {
        return null;
      }
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA) {
        return null;
      }
      return parsed;
    } catch (err) {
      return null;
    }
  }

  function save(values) {
    var payload = { schemaVersion: SCHEMA };
    FIELDS.forEach(function (field) {
      var value = values[field.key];
      payload[field.key] = typeof value === 'string' ? value : '';
    });
    try {
      window.localStorage.setItem(KEY, JSON.stringify(payload));
      return true;
    } catch (err) {
      return false;
    }
  }

  function clear() {
    try {
      window.localStorage.removeItem(KEY);
    } catch (err) {
      return;
    }
  }

  function addNotice(root) {
    root.appendChild(el('div', 'card-notice', '仅保存在本机，不上传'));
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

  function renderView(root, ctx) {
    root.textContent = '';
    root.appendChild(el('h1', 'page-title', '本机急救卡'));
    addNotice(root);

    var stored = safeLoad();
    if (!stored) {
      var empty = el('div', 'card-empty');
      empty.appendChild(el('p', '', '尚未填写'));
      empty.appendChild(button('去填写', 'btn btn-secondary', function () {
        ctx.navigate('#/card/edit');
      }));
      root.appendChild(empty);
    } else {
      FIELDS.forEach(function (field) {
        var item = el('div', 'card-readout');
        item.appendChild(el('div', 'label', field.label));
        var value = stored[field.key];
        item.appendChild(el('div', 'value', typeof value === 'string' && value ? value : '未填写'));
        root.appendChild(item);
      });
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

  function renderEdit(root, ctx) {
    root.textContent = '';
    root.appendChild(el('h1', 'page-title', '编辑本机急救卡'));
    addNotice(root);

    var values = safeLoad() || {};
    FIELDS.forEach(function (field) {
      var wrap = el('div', 'card-field');
      var input = field.type === 'textarea' ? el('textarea') : el('input');
      if (field.type !== 'textarea') {
        input.type = 'text';
      }
      var label = el('label', '', field.label);
      var id = 'card-' + field.key;
      label.htmlFor = id;
      input.id = id;
      input.value = typeof values[field.key] === 'string' ? values[field.key] : '';
      wrap.appendChild(label);
      wrap.appendChild(input);
      if (field.hint) {
        wrap.appendChild(el('div', 'card-hint', field.hint));
      }
      root.appendChild(wrap);
    });

    var status = el('p', 'card-hint', '');
    var saveBtn = button('保存', 'btn btn-emergency', function () {
      var next = {};
      FIELDS.forEach(function (field) {
        next[field.key] = root.querySelector('#card-' + field.key).value;
      });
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
    renderEdit: renderEdit
  };
})();
