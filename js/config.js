'use strict';

window.SOSMG = window.SOSMG || {};

/*
 * 急救号码集中配置。当前值为空字符串，界面只显示占位说明。
 * 上线前由人工核实后填入；有值时才由页面生成拨号链接。
 * 本文件中不得写入任何未经核实的号码。
 */
window.SOSMG.config = Object.freeze({
  emergencyNumber: '',
  appVersion: '0.1.0-skeleton',
  rulesVersion: 'draft / 未审核'
});
