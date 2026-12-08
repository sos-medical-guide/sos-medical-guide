'use strict';

/*
 * 以相对路径注册 service worker，便于将来部署到站点子路径。
 */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').catch(function () {
      return;
    });
  });
}
