'use strict';

/*
 * 定位落地的纯逻辑：bbox 最小面积匹配、所在地读写的白名单。
 * 坐标只作为入参参与计算，绝不写入存储、日志或 URL。
 */
(function () {
  window.SOSMG = window.SOSMG || {};

  var KEY = 'sosmg.loc.v1';
  var SUPPORTED = { VN: true, CN: true };

  function bboxArea(bbox) {
    if (!bbox) {
      return 0;
    }
    var height = Number(bbox.north) - Number(bbox.south);
    var width = Number(bbox.east) - Number(bbox.west);
    if (!(height > 0) || !(width > 0)) {
      return 0;
    }
    return height * width;
  }

  function inBbox(bbox, lat, lng) {
    if (!bbox || typeof lat !== 'number' || typeof lng !== 'number') {
      return false;
    }
    return lat >= bbox.south && lat <= bbox.north && lng >= bbox.west && lng <= bbox.east;
  }

  function pickEntity(entities, lat, lng) {
    var best = null;
    var bestArea = 0;
    if (!Array.isArray(entities)) {
      return null;
    }
    entities.forEach(function (entity) {
      if (!entity || !SUPPORTED[entity.country] || !inBbox(entity.bbox, lat, lng)) {
        return;
      }
      var area = bboxArea(entity.bbox);
      if (area > 0 && (best === null || area < bestArea)) {
        best = entity;
        bestArea = area;
      }
    });
    return best;
  }

  function resolve(regions, lat, lng) {
    if (!regions || !Array.isArray(regions.entities)) {
      return null;
    }
    var entity = pickEntity(regions.entities, lat, lng);
    if (!entity) {
      return null;
    }
    return {
      country: entity.country,
      entityId: entity.id,
      level: entity.level,
      name: entity.name
    };
  }

  function readLocation(storage) {
    if (!storage) {
      return null;
    }
    try {
      var raw = storage.getItem(KEY);
      if (!raw) {
        return null;
      }
      var value = JSON.parse(raw);
      if (!value || typeof value !== 'object' || !SUPPORTED[value.country]) {
        return null;
      }
      return value;
    } catch (err) {
      return null;
    }
  }

  /* 只写白名单字段，保证纬度/经度等数据没有进入存储的可能。 */
  function writeLocation(storage, location) {
    if (!storage || !location || !SUPPORTED[location.country]) {
      return false;
    }
    var payload = {
      country: location.country,
      source: location.source === 'geo' ? 'geo' : 'manual'
    };
    if (payload.source === 'geo' && typeof location.entityId === 'string') {
      payload.entityId = location.entityId;
    }
    try {
      storage.setItem(KEY, JSON.stringify(payload));
      return true;
    } catch (err) {
      return false;
    }
  }

  function clearLocation(storage) {
    if (!storage) {
      return;
    }
    try {
      storage.removeItem(KEY);
    } catch (err) {
      // 存储不可用时忽略。
    }
  }

  window.SOSMG.location = {
    KEY: KEY,
    SUPPORTED: SUPPORTED,
    resolve: resolve,
    readLocation: readLocation,
    writeLocation: writeLocation,
    clearLocation: clearLocation,
    _test: {
      bboxArea: bboxArea,
      inBbox: inBbox,
      pickEntity: pickEntity,
      resolve: resolve,
      readLocation: readLocation,
      writeLocation: writeLocation,
      KEY: KEY,
      SUPPORTED: SUPPORTED
    }
  };
})();
