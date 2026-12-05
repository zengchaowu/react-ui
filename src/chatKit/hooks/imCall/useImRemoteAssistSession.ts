/**
 * IM 远程协助会话（React 版）—— 对外入口。
 *
 * 对应 vue-ui `composables/chatKit/imRemoteAssist/useImRemoteAssistSession.ts`，业务逻辑逐段等价移植：
 * `assist_*` 信令、WebRTC（host 发 offer / viewer 应答）、屏幕共享采集、`RTCDataChannel` 远程控制、
 * 多设备定向接听（targetMachineId）、状态回写与计时。
 *
 * 与 Vue 的差异只在框架层：
 * - `reactive` / `shallowRef` → 「可变单例 + 版本号订阅」（`useImRemoteAssistSession`）；
 *   模块内写回统一走 `patchSession`，控制通道经 `patch` 回调通知订阅者；
 * - socket 用结构类型 `ImCallSocketLike`，不引入 socket.io-client；
 * - 可见文案读 `chatIm` 域 key（`readImCallText`），缺 key 时留空而不是硬编码中文；
 * - Electron 注入键鼠（`readImCallElectronApi`）与屏幕采集仍可被宿主注入覆盖。
 *
 * 内部按职责拆成四个模块（本文件只做门面 re-export，导出名与拆分前完全一致）：
 * - `imRemoteAssistSessionStore`：会话单例、订阅、文案与诊断日志；
 * - `imRemoteAssistSignalEmit`：Socket 取用、`assist_*` 事件发送、SDP 归一化；
 * - `imRemoteAssistMedia`：WebRTC 连接、屏幕流、远端画面、计时与超时、超时结束；
 * - `imRemoteAssistHandshake`：Offer / Answer / ICE 协商与接听时序；
 * - `imRemoteAssistSignaling`：Socket 事件绑定；
 * - `imRemoteAssistActions`：对外动作（发起 / 接听 / 拒绝 / 结束 / 远程控制）。
 */

export type {
  ImRemoteAssistHandlers,
  ImRemoteAssistPhase,
  ImRemoteAssistSessionState,
} from './imRemoteAssistSessionStore'
export {
  configureImRemoteAssistHandlers,
  getImRemoteAssistSessionVersion,
  imRemoteAssistSession,
  subscribeImRemoteAssistSession,
  useImRemoteAssistSession,
} from './imRemoteAssistSessionStore'
export {
  getImRemoteAssistRemoteStream,
  registerImRemoteAssistVideoElement,
  setImRemoteAssistRemoteStream,
} from './imRemoteAssistMedia'
export { endRemoteAssist } from './imRemoteAssistMedia'
export {
  acceptIncomingRemoteAssist,
  beginHostScreenShare,
  cancelOutgoingRemoteAssist,
  denyRemoteControl,
  fetchAssistPeerMachines,
  grantRemoteControl,
  rejectIncomingRemoteAssist,
  requestRemoteControl,
  resetImRemoteAssistSession,
  revokeRemoteControl,
  sendRemoteControlMessage,
  setRemoteAssistLocalUserId,
  startRemoteAssist,
  updateImRemoteAssistSession,
} from './imRemoteAssistActions'
export {
  bindImRemoteAssistSignaling,
  setupImRemoteAssistSignaling,
} from './imRemoteAssistSignaling'