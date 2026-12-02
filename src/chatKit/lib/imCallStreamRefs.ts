import {
  getImCallLocalStream,
  getImCallRemoteStream,
} from '../hooks/imCall/useImCallSession'
import { getImRemoteAssistRemoteStream } from '../hooks/imCall/useImRemoteAssistSession'

/**
 * 与 Vue `shallowRef` 的 `.value` 同形的只读流对象。
 * React 组件内请用既有 `getImCallLocalStream` / `getImCallRemoteStream` /
 * `getImRemoteAssistRemoteStream`，这里只给命令式代码使用。
 */
export const imCallLocalStream = {
  get value(): MediaStream | null {
    return getImCallLocalStream()
  },
}

/** 对应 Vue `useImCallSession` 内的 `imCallRemoteStream` */
export const imCallRemoteStream = {
  get value(): MediaStream | null {
    return getImCallRemoteStream()
  },
}

/** 对应 Vue `useImRemoteAssistSession` 内的 `imRemoteAssistRemoteStream` */
export const imRemoteAssistRemoteStream = {
  get value(): MediaStream | null {
    return getImRemoteAssistRemoteStream()
  },
}