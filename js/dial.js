'use strict';

/*
 * 拨号数据的纯逻辑：号码格式校验、主号码选择、其余号码筛选。
 * 本文件不含任何号码，号码一律来自 data/emergency-numbers.json。
 */
(function () {
  window.SOSMG = window.SOSMG || {};

  var NUMBER_RE = /^[0-9]{2,6}$/;

  function isValidNumber(value) {
    return typeof value === 'string' && NUMBER_RE.test(value);
  }

  function findCountry(data, code) {
    if (!data || !Array.isArray(data.countries)) {
      return null;
    }
    for (var i = 0; i < data.countries.length; i += 1) {
      var country = data.countries[i];
      if (country && country.code === code) {
        return country;
      }
    }
    return null;
  }

  function pickPrimary(country) {
    if (!country || !Array.isArray(country.numbers)) {
      return null;
    }
    var i;
    for (i = 0; i < country.numbers.length; i += 1) {
      var ambulance = country.numbers[i];
      if (ambulance && ambulance.service === 'ambulance' && isValidNumber(ambulance.number)) {
        return ambulance;
      }
    }
    for (i = 0; i < country.numbers.length; i += 1) {
      var unified = country.numbers[i];
      if (unified && unified.service === 'unified' && isValidNumber(unified.number)) {
        return unified;
      }
    }
    return null;
  }

  function otherNumbers(country, primaryId) {
    if (!country || !Array.isArray(country.numbers)) {
      return [];
    }
    return country.numbers.filter(function (item) {
      return item && item.id !== primaryId && isValidNumber(item.number);
    });
  }

  window.SOSMG.dial = {
    isValidNumber: isValidNumber,
    findCountry: findCountry,
    pickPrimary: pickPrimary,
    otherNumbers: otherNumbers,
    _test: {
      isValidNumber: isValidNumber,
      findCountry: findCountry,
      pickPrimary: pickPrimary,
      otherNumbers: otherNumbers
    }
  };
})();
