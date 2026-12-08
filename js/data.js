'use strict';

window.SOSMG = window.SOSMG || {};

/*
 * 首页与占位页的入口数据。
 * 所有内容均为示例占位，依据公开指南，待核实，不代表任何判断结论。
 */
window.SOSMG.data = Object.freeze({
  redLines: Object.freeze({
    groupA: Object.freeze({
      label: 'A 组',
      items: Object.freeze(['呼吸', '意识', '大出血', '卒中', '心胸'])
    }),
    groupB: Object.freeze({
      label: 'B 组',
      items: Object.freeze(['剧痛无法缓解', '明显血尿', '高热寒战'])
    })
  }),
  entries: Object.freeze([
    Object.freeze({ id: 'chest-pain', label: '胸痛' }),
    Object.freeze({ id: 'flank-abdominal-pain', label: '腰腹痛' }),
    Object.freeze({ id: 'fever', label: '发热' }),
    Object.freeze({ id: 'dyspnea', label: '呼吸困难' }),
    Object.freeze({ id: 'headache', label: '头痛' }),
    Object.freeze({ id: 'other', label: '其他' })
  ]),
  levels: Object.freeze([
    Object.freeze({ code: 'A', label: '立即呼叫急救' }),
    Object.freeze({ code: 'B', label: '现在就去急诊' }),
    Object.freeze({ code: 'C', label: '今天之内就医' })
  ])
});
