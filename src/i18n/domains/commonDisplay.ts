/** 通用展示文案：按钮、卡片、标签、图片、视频、附件等展示类组件。 */
import type { I18nTranslation } from "@zengchaowu/shared/reactive/createReactiveI18n";
import { createCwDomainI18n } from "../index";

export const zhCN: I18nTranslation = {
  attachmentGallery: {
    imageAlt: "附件预览",
    empty: "暂无附件",
    unnamedFile: "未命名文件",
    videoPlaceholder: "视频",
  },
  attachmentPreview: {
    downloadLabel: "下载",
    downloadFailed: "下载失败，请重试",
  },
  avatar: {
    defaultAlt: "头像",
  },
  card: {
    expandAriaLabel: "展开",
    collapseAriaLabel: "收起",
  },
  chromeTab: {
    closeButtonLabel: "关闭标签",
    addButtonLabel: "新建标签",
    tablistLabel: "标签页列表",
    closeTabMenuLabel: "关闭",
    closeOtherTabsMenuLabel: "关闭其他标签",
    closeTabsToTheRightMenuLabel: "关闭右侧标签",
    closeAllTabsMenuLabel: "关闭全部标签",
  },
  dataTable: {
    emptyText: "暂无数据",
    loadingText: "加载中...",
    sortAriaLabel: "排序 {title}",
    treeExpandAriaLabel: "展开子行",
    treeCollapseAriaLabel: "收起子行",
  },
  dropdown: {
    triggerLabel: "新建",
    empty: "暂无选项",
  },
  fileDownloadCell: {
    downloadAriaLabel: "下载",
    pauseAriaLabel: "暂停",
    cancelAriaLabel: "取消",
  },
  fileDropTarget: {
    hint: "松开以上传文件",
  },
  fileUpload: {
    delete: "删除",
  },
  imageCropper: {
    cancelAriaLabel: "取消",
    confirmAriaLabel: "确认",
    notImage: "选择的文件不是图片格式",
  },
  imageFit: {
    alt: "图片",
  },
  imagePreview: {
    alt: "图片预览",
  },
  loading: {
    text: "加载中...",
  },
  infiniteScroll: {
    loading: "加载中...",
    error: "加载失败",
    retry: "重试",
    noMore: "没有更多数据了",
  },
  markdown: {
    videoAriaLabel: "视频：{title}",
    diagramRenderFailed: "图表渲染失败",
  },
  media: {
    play: "播放",
    pause: "暂停",
    mute: "静音",
    unmute: "取消静音",
    previous: "上一首",
    next: "下一首",
    close: "关闭播放",
    open: "打开播放器",
    regionLabel: "正在播放",
  },
  richText: {
    linkAriaLabelPrefix: "链接：",
  },
  skeleton: {
    label: "加载中",
  },
  tag: {
    closeLabel: "删除",
  },
  templateCard: {
    use: "使用",
    preview: "预览",
    favorite: "收藏",
    unfavorite: "取消收藏",
    previewAlt: "{title} 预览",
  },
  tiktok: {
    followAriaLabel: "关注",
  },
  videoPlayer: {
    player: "视频播放器",
    fullscreen: "全屏",
    exitFullscreen: "退出全屏",
    error: "视频加载失败",
    retry: "重试",
  },
  virtualScroll: {
    empty: "暂无数据",
  },
};

export const en: I18nTranslation = {
  attachmentGallery: {
    imageAlt: "Attachment preview",
    empty: "No attachments",
    unnamedFile: "Untitled file",
    videoPlaceholder: "Video",
  },
  attachmentPreview: {
    downloadLabel: "Download",
    downloadFailed: "Download failed, please try again",
  },
  avatar: {
    defaultAlt: "Avatar",
  },
  card: {
    expandAriaLabel: "Expand",
    collapseAriaLabel: "Collapse",
  },
  chromeTab: {
    closeButtonLabel: "Close tab",
    addButtonLabel: "New tab",
    tablistLabel: "Tab list",
    closeTabMenuLabel: "Close",
    closeOtherTabsMenuLabel: "Close other tabs",
    closeTabsToTheRightMenuLabel: "Close tabs to the right",
    closeAllTabsMenuLabel: "Close all tabs",
  },
  dataTable: {
    emptyText: "No data",
    loadingText: "Loading...",
    sortAriaLabel: "Sort by {title}",
    treeExpandAriaLabel: "Expand child rows",
    treeCollapseAriaLabel: "Collapse child rows",
  },
  dropdown: {
    triggerLabel: "New",
    empty: "No options",
  },
  fileDownloadCell: {
    downloadAriaLabel: "Download",
    pauseAriaLabel: "Pause",
    cancelAriaLabel: "Cancel",
  },
  fileDropTarget: {
    hint: "Drop to upload files",
  },
  fileUpload: {
    delete: "Delete",
  },
  imageCropper: {
    cancelAriaLabel: "Cancel",
    confirmAriaLabel: "Confirm",
    notImage: "The selected file is not an image",
  },
  imageFit: {
    alt: "Image",
  },
  imagePreview: {
    alt: "Image preview",
  },
  loading: {
    text: "Loading...",
  },
  infiniteScroll: {
    loading: "Loading...",
    error: "Failed to load",
    retry: "Retry",
    noMore: "No more data",
  },
  markdown: {
    videoAriaLabel: "Video: {title}",
    diagramRenderFailed: "Failed to render the diagram",
  },
  media: {
    play: "Play",
    pause: "Pause",
    mute: "Mute",
    unmute: "Unmute",
    previous: "Previous",
    next: "Next",
    close: "Close player",
    open: "Open player",
    regionLabel: "Now playing",
  },
  richText: {
    linkAriaLabelPrefix: "Link: ",
  },
  skeleton: {
    label: "Loading",
  },
  tag: {
    closeLabel: "Delete",
  },
  templateCard: {
    use: "Use",
    preview: "Preview",
    favorite: "Add to favorites",
    unfavorite: "Remove from favorites",
    previewAlt: "{title} preview",
  },
  tiktok: {
    followAriaLabel: "Follow",
  },
  videoPlayer: {
    player: "Video player",
    fullscreen: "Fullscreen",
    exitFullscreen: "Exit fullscreen",
    error: "Failed to load video",
    retry: "Retry",
  },
  virtualScroll: {
    empty: "No data",
  },
};

export const useCommonDisplayText = createCwDomainI18n("commonDisplay", zhCN, en);
