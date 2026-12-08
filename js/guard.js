'use strict';

/*
 * meta CSP cannot express frame-ancestors, so frame detection is done here.
 * The visible text is filled by i18n.applyStatic after dictionaries load.
 */
(function () {
  if (window.top !== window.self) {
    document.documentElement.classList.add('is-framed');
    var cover = document.createElement('div');
    cover.className = 'frame-cover';
    cover.setAttribute('data-i18n', 'frame.cover');
    document.body.appendChild(cover);
  }
})();
