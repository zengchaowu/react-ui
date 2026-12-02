/** 通用表单与数据展示文案：Cw 表单、选择、表格、树、分页等基础组件。 */
import type { I18nTranslation } from "@zengchaowu/shared/reactive/createReactiveI18n";
import { createCwDomainI18n } from "../index";

export const zhCN: I18nTranslation = {
  shared: {
    confirm: "确定",
    select: "请选择",
    empty: "暂无数据",
    clear: "清除",
    loading: "加载中...",
    inputPlaceholder: "请输入内容",
    edit: "编辑",
    close: "关闭",
  },
  autoComplete: {
    placeholder: "请输入搜索",
  },
  autoCompleteEmail: {
    placeholder: "请输入邮箱地址",
  },
  searchBar: {
    placeholder: "请输入客户名称",
    buttonText: "查询",
  },
  select: {
    selectAll: "全选",
  },
  editableEmail: {
    placeholder: "请输入邮箱",
  },
  quickAnswer: {
    yes: "是",
    no: "否",
  },
  dataTable: {
    collapseExpand: "展开表格内容",
    collapseCollapse: "收起表格内容",
    treeExpand: "展开子行",
    treeCollapse: "收起子行",
    sortAriaLabel: "排序 {title}",
  },
  dataTree: {
    addNode: "添加节点",
    removeNode: "删除节点",
    addChild: "添加子节点",
    removeChild: "删除子节点",
    status: "状态",
    nodes: "节点",
    operations: "操作",
    expand: "展开",
    collapse: "折叠",
  },
  filterSheet: {
    title: "全部筛选",
    resetText: "重置",
  },
  form: {
    requiredMessage: "该字段为必填项",
  },
  formItem: {
    labelTipAria: "{label}说明",
  },
  iconPicker: {
    iconTab: "图标",
    emojiTab: "Emojis",
    searchPlaceholder: "搜索表情符号",
    resetButtonText: "恢复默认",
    loading: "加载全量 Emoji…",
    commonEmojis: "常用表情",
  },
  input: {
    label: "输入框",
  },
  pagination: {
    total: "共 {total} 条",
    jumper: "跳至",
    pageSize: "每页",
    prev: "上一页",
    next: "下一页",
    pageLabel: "第 {page} 页",
    pageUnit: "页",
  },
  selectTags: {
    placeholder: "请选择标签",
    label: "标签选择",
    more: "+{count}",
  },
  textarea: {
    label: "文本内容",
    counter: "{{length}} / {{maxlength}}",
  },
  tree: {
    expand: "展开",
    collapse: "折叠",
    select: "选择",
    unselect: "取消选择",
  },
  datePicker: {
    placeholder: "请选择日期",
    rangePlaceholderStart: "开始日期",
    rangePlaceholderEnd: "结束日期",
    today: "今天",
    thisMonthStart: "月初",
    thisMonthEnd: "月末",
    prevMonth: "上个月",
    nextMonth: "下个月",
    prevYear: "上一年",
    nextYear: "下一年",
    openPanel: "打开日期面板",
    weekdayMon: "一",
    weekdayTue: "二",
    weekdayWed: "三",
    weekdayThu: "四",
    weekdayFri: "五",
    weekdaySat: "六",
    weekdaySun: "日",
  },
};

export const en: I18nTranslation = {
  shared: {
    confirm: "OK",
    select: "Please select",
    empty: "No data",
    clear: "Clear",
    loading: "Loading...",
    inputPlaceholder: "Please enter",
    edit: "Edit",
    close: "Close",
  },
  autoComplete: {
    placeholder: "Search",
  },
  autoCompleteEmail: {
    placeholder: "Please enter an email address",
  },
  searchBar: {
    placeholder: "Please enter a customer name",
    buttonText: "Search",
  },
  select: {
    selectAll: "Select all",
  },
  editableEmail: {
    placeholder: "Please enter an email",
  },
  quickAnswer: {
    yes: "Yes",
    no: "No",
  },
  dataTable: {
    collapseExpand: "Expand table content",
    collapseCollapse: "Collapse table content",
    treeExpand: "Expand sub-row",
    treeCollapse: "Collapse sub-row",
    sortAriaLabel: "Sort by {title}",
  },
  dataTree: {
    addNode: "Add node",
    removeNode: "Remove node",
    addChild: "Add child node",
    removeChild: "Remove child node",
    status: "Status",
    nodes: "Nodes",
    operations: "Actions",
    expand: "Expand",
    collapse: "Collapse",
  },
  filterSheet: {
    title: "All filters",
    resetText: "Reset",
  },
  form: {
    requiredMessage: "This field is required",
  },
  formItem: {
    labelTipAria: "{label} description",
  },
  iconPicker: {
    iconTab: "Icons",
    emojiTab: "Emojis",
    searchPlaceholder: "Search emoji",
    resetButtonText: "Restore default",
    loading: "Loading all emoji…",
    commonEmojis: "Common",
  },
  input: {
    label: "Input",
  },
  pagination: {
    total: "{total} items in total",
    jumper: "Go to",
    pageSize: "Per page",
    prev: "Previous page",
    next: "Next page",
    pageLabel: "Page {page}",
    pageUnit: "page",
  },
  selectTags: {
    placeholder: "Please select tags",
    label: "Tag select",
    more: "+{count}",
  },
  textarea: {
    label: "Text content",
    counter: "{{length}} / {{maxlength}}",
  },
  tree: {
    expand: "Expand",
    collapse: "Collapse",
    select: "Select",
    unselect: "Deselect",
  },
  datePicker: {
    placeholder: "Please select a date",
    rangePlaceholderStart: "Start date",
    rangePlaceholderEnd: "End date",
    today: "Today",
    thisMonthStart: "Start of month",
    thisMonthEnd: "End of month",
    prevMonth: "Previous month",
    nextMonth: "Next month",
    prevYear: "Previous year",
    nextYear: "Next year",
    openPanel: "Open date panel",
    weekdayMon: "Mon",
    weekdayTue: "Tue",
    weekdayWed: "Wed",
    weekdayThu: "Thu",
    weekdayFri: "Fri",
    weekdaySat: "Sat",
    weekdaySun: "Sun",
  },
};

export const useCommonFormText = createCwDomainI18n("commonForm", zhCN, en);
