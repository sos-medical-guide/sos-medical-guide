'use strict';

/*
 * 防嵌入脚本：meta CSP 不支持 frame-ancestors，因此用脚本处理。
 * 若页面被放进 iframe 等框架，则隐藏主体并显示提示。
 */
(function () {
  if (window.top !== window.self) {
    document.documentElement.classList.add('is-framed');
    var cover = document.createElement('div');
    cover.className = 'frame-cover';
    cover.textContent = '此页面不允许被嵌入显示。';
    document.body.appendChild(cover);
  }
})();
