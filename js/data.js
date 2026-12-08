'use strict';

window.SOSMG = window.SOSMG || {};

/*
 * Symptom-entry data will be supplied as a sourced data file in a later step.
 * Until then the list is empty and the whole section stays unrendered.
 * Labels are stored as i18n keys, never as literal interface text.
 */
window.SOSMG.data = Object.freeze({
  entries: Object.freeze([])
});
