/** 通用聊天界面文案：CwChat* 会话、消息、输入区等通用聊天组件。 */
import type { I18nTranslation } from "@zengchaowu/shared/reactive/createReactiveI18n";
import { createCwDomainI18n } from "../index";

export const zhCN: I18nTranslation = {};

export const en: I18nTranslation = {};

export const useCommonChatText = createCwDomainI18n("commonChat", zhCN, en);
