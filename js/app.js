'use strict';

/*
 * 单页路由与首页渲染。
 * 路由：#/ 首页、#/entry/<id> 症状入口占位页、#/card 急救卡查看、#/card/edit 急救卡编辑。
 * 所有 DOM 文本均通过 textContent 写入，不使用内联事件或 eval。
 */
(function () {
  var config = window.SOSMG.config;
  var data = window.SOSMG.data;
  var card = window.SOSMG.card;
  var appRoot = document.getElementById('app');
  var overlayRoot = document.getElementById('overlay-root');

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

  function navigate(hash) {
    window.location.hash = hash;
  }

  function showNotice(message) {
    overlayRoot.textContent = '';
    var mask = el('div', 'overlay-mask');
    var panel = el('div', 'overlay-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.appendChild(el('p', 'overlay-text', message));
    panel.appendChild(button('知道了', 'btn btn-primary', function () {
      overlayRoot.textContent = '';
    }));
    mask.appendChild(panel);
    overlayRoot.appendChild(mask);
  }

  function onEmergency() {
    var number = config.emergencyNumber;
    if (typeof number === 'string' && number.length > 0) {
      window.location.href = 'tel:' + number;
      return;
    }
    showNotice('号码：【待核实】（占位，上线前由人工核实后填入配置文件）');
  }

  function makeRedGroup(group) {
    var box = el('div', 'red-group');
    box.appendChild(el('h3', '', group.label));
    var list = el('ul', 'red-list');
    group.items.forEach(function (item) {
      var li = el('li');
      li.appendChild(el('span', '', item));
      li.appendChild(el('span', 'tag', '示例，待核实'));
      list.appendChild(li);
    });
    box.appendChild(list);
    return box;
  }

  function renderHome() {
    var frag = document.createDocumentFragment();

    var top = el('header', 'topbar');
    top.appendChild(el('h1', '', '急救信息与就医导航'));
    top.appendChild(el('p', 'sub', '示例骨架 · 依据公开指南，待核实'));
    frag.appendChild(top);

    var notice = el('div', 'notice');
    notice.appendChild(el('strong', '', '示例，待核实'));
    notice.appendChild(el('p', '', '规则内容均为占位，依据公开指南，待核实，不构成医疗建议，紧急情况请直接求助当地急救服务。'));
    frag.appendChild(notice);

    var callBar = el('div', 'call-bar');
    callBar.appendChild(button('立即拨打急救', 'btn btn-emergency', onEmergency));
    callBar.appendChild(el('span', 'call-hint', '号码：待核实（占位）'));
    frag.appendChild(callBar);

    var cardSection = el('section', 'section');
    cardSection.appendChild(el('h2', '', '本机急救卡'));
    cardSection.appendChild(el('p', 'section-sub', '仅保存在本机，不上传。'));
    cardSection.appendChild(button('查看或填写急救卡', 'btn btn-secondary', function () {
      navigate('#/card');
    }));
    frag.appendChild(cardSection);

    var red = el('section', 'section');
    red.appendChild(el('h2', '', '红线检查'));
    red.appendChild(el('p', 'section-sub', '示例，待核实；仅为列表占位，不代表判断结论。'));
    red.appendChild(makeRedGroup(data.redLines.groupA));
    red.appendChild(makeRedGroup(data.redLines.groupB));
    frag.appendChild(red);

    var entries = el('section', 'section');
    entries.appendChild(el('h2', '', '症状入口'));
    entries.appendChild(el('p', 'section-sub', '示例，待核实；点开后显示结构占位，不含判断规则。'));
    var grid = el('div', 'entry-grid');
    data.entries.forEach(function (entry) {
      grid.appendChild(button(entry.label, 'btn btn-secondary entry-btn', function () {
        navigate('#/entry/' + entry.id);
      }));
    });
    entries.appendChild(grid);
    frag.appendChild(entries);

    var foot = el('footer', 'footer');
    foot.appendChild(el('div', '', '版本：' + config.appVersion));
    foot.appendChild(el('div', '', '规则版本：' + config.rulesVersion));
    frag.appendChild(foot);

    appRoot.appendChild(frag);
  }

  function renderEntry(id) {
    var found = null;
    data.entries.forEach(function (entry) {
      if (entry.id === id) {
        found = entry;
      }
    });
    if (!found) {
      renderHome();
      return;
    }

    var frag = document.createDocumentFragment();
    frag.appendChild(el('h1', 'page-title', found.label));
    frag.appendChild(el('p', 'notice', '规则内容依据公开指南，待核实（示例）'));
    data.levels.forEach(function (level) {
      var item = el('article', 'level-card');
      item.appendChild(el('div', 'level-code', level.code));
      item.appendChild(el('div', 'level-label', level.label));
      item.appendChild(el('div', 'level-placeholder', '规则待填入'));
      frag.appendChild(item);
    });
    frag.appendChild(button('返回首页', 'btn btn-secondary', function () {
      navigate('#/');
    }));
    appRoot.appendChild(frag);
  }

  function render() {
    var hash = window.location.hash;
    overlayRoot.textContent = '';
    appRoot.textContent = '';

    if (!hash || hash === '#' || hash === '#/') {
      renderHome();
    } else if (hash.indexOf('#/entry/') === 0) {
      renderEntry(hash.slice('#/entry/'.length));
    } else if (hash === '#/card') {
      card.renderView(appRoot, { navigate: navigate });
    } else if (hash === '#/card/edit') {
      card.renderEdit(appRoot, { navigate: navigate });
    } else {
      renderHome();
    }
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', render);
  render();
})();
