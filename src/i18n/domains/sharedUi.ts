/** ui-shared 基础组件默认文案的本地化覆盖：弹层、表单、数据展示。 */
import type { I18nTranslation } from "@zengchaowu/shared/reactive/createReactiveI18n";
import { createCwDomainI18n } from "../index";

export const zhCN: I18nTranslation = {
  markdown: {
    linkAriaLabelPrefix: "链接：",
    imageAriaLabelPrefix: "图片：",
    codeBlockCopyAriaLabel: "复制代码",
    codeBlockPreviewAriaLabel: "执行代码",
    codeBlockExpandAriaLabel: "展开代码块",
    codeBlockCollapseAriaLabel: "收起代码块",
    tableBodyExpandAriaLabel: "展开表格内容",
    tableBodyCollapseAriaLabel: "收起表格内容",
  },
  countDownButton: {
    idle: "发送验证码",
    pending: "校验中...",
    counting: "{{remaining}} 秒后可重试",
    finished: "重新发送",
    ariaLabel: "发送验证码",
  },
  designLayersPanel: {
    title: "图层",
    sizeColumnLabel: "尺寸(px)",
    collapseAllGroups: "折叠所有分组",
    expandAllGroups: "展开所有分组",
    lockLayer: "锁定",
    unlockLayer: "解锁",
    hideLayer: "隐藏",
    showLayer: "显示",
    searchPlaceholder: "搜索图层",
    emptySearch: "无匹配图层",
    emptyLayers: "暂无图层",
    renamePlaceholder: "图层名称",
  },
  chatShell: {
    navAriaLabel: "聊天主导航",
    tabbarLabel: "聊天主导航",
  },
};

export const en: I18nTranslation = {
  markdown: {
    linkAriaLabelPrefix: "Link: ",
    imageAriaLabelPrefix: "Image: ",
    codeBlockCopyAriaLabel: "Copy code",
    codeBlockPreviewAriaLabel: "Run code",
    codeBlockExpandAriaLabel: "Expand code block",
    codeBlockCollapseAriaLabel: "Collapse code block",
    tableBodyExpandAriaLabel: "Expand table content",
    tableBodyCollapseAriaLabel: "Collapse table content",
  },
  countDownButton: {
    idle: "Send code",
    pending: "Verifying...",
    counting: "Retry in {{remaining}}s",
    finished: "Resend",
    ariaLabel: "Send code",
  },
  designLayersPanel: {
    title: "Layers",
    sizeColumnLabel: "Size (px)",
    collapseAllGroups: "Collapse all groups",
    expandAllGroups: "Expand all groups",
    lockLayer: "Lock",
    unlockLayer: "Unlock",
    hideLayer: "Hide",
    showLayer: "Show",
    searchPlaceholder: "Search layers",
    emptySearch: "No matching layers",
    emptyLayers: "No layers",
    renamePlaceholder: "Layer name",
  },
  chatShell: {
    navAriaLabel: "Chat navigation",
    tabbarLabel: "Chat navigation",
  },
};

export const useSharedUiText = createCwDomainI18n("sharedUi", zhCN, en);
