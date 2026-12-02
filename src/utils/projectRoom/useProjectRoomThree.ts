import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import * as THREE from '@zengchaowu/ui-shared-3d/three'
import { CSS2DRenderer, CSS2DObject } from '@zengchaowu/ui-shared-3d/three-css2d-renderer'
import type { CodeWorkspaceOfficeMember } from '@zengchaowu/shared/functions/codeWorkspace/visualTypes'
import { buildOfficeRoom, type OfficeRoomBuild } from '@zengchaowu/ui-shared-3d/projectRoom/buildOfficeRoom'
import { loadAvatar3dCharacter } from '@zengchaowu/ui-shared-3d/projectRoom/loadAvatar3dCharacter'
import { RoomCharacterController } from '@zengchaowu/ui-shared-3d/projectRoom/roomCharacterController'
import type { SeatPoint } from '@zengchaowu/ui-shared-3d/projectRoom/seatPoint'

export interface UseProjectRoomThreeOptions {
  containerRef: RefObject<HTMLElement | null>
  members: CodeWorkspaceOfficeMember[]
  myUserId?: string | null
}

interface CharacterHandle {
  id: string
  isSelf: boolean
  controller: RoomCharacterController
  label: CSS2DObject
  loadToken: number
}

/** 命令式 three.js 房间运行时：与 React 渲染周期解耦，由 hook 在挂载 / 卸载时驱动 */
class ProjectRoomRuntime {
  ready = false

  private renderer: THREE.WebGLRenderer | null = null
  private labelRenderer: CSS2DRenderer | null = null
  private scene: THREE.Scene | null = null
  private camera: THREE.PerspectiveCamera | null = null
  private office: OfficeRoomBuild | null = null
  private animId = 0
  private resizeObserver: ResizeObserver | null = null
  private containerEl: HTMLElement | null = null
  private characters = new Map<string, CharacterHandle>()
  private raycaster = new THREE.Raycaster()
  private pointer = new THREE.Vector2()
  private lastTs = 0

  constructor(private readonly getContainer: () => HTMLElement | null) {}

  private disposeCharacter(ch: CharacterHandle) {
    ch.controller.dispose()
    this.scene?.remove(ch.controller.root)
    ch.controller.root.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.isMesh) {
        mesh.geometry?.dispose()
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        for (const m of mats) m?.dispose?.()
      }
    })
    ch.label.element.remove()
  }

  private makeNameLabel(name: string, isSelf: boolean, isOnline: boolean): CSS2DObject {
    const el = document.createElement('div')
    el.className =
      'pointer-events-none select-none whitespace-nowrap rounded px-1.5 py-0.5 text-xs leading-none'
    el.style.background = 'rgba(0,0,0,0.55)'
    el.style.color = isSelf ? '#fff' : 'rgba(255,255,255,0.9)'
    el.style.fontWeight = isSelf ? '600' : '400'
    const dot = document.createElement('span')
    dot.style.display = 'inline-block'
    dot.style.width = '6px'
    dot.style.height = '6px'
    dot.style.borderRadius = '999px'
    dot.style.marginRight = '4px'
    dot.style.background = isOnline ? '#34d399' : '#9ca3af'
    const text = document.createElement('span')
    text.textContent = name.length > 8 ? `${name.slice(0, 8)}…` : name
    el.append(dot, text)
    const obj = new CSS2DObject(el)
    obj.position.set(0, 1.85, 0)
    return obj
  }

  private findSeatByPick(hitObject: THREE.Object3D): SeatPoint | null {
    if (!this.office) return null
    let obj: THREE.Object3D | null = hitObject
    let seatId = ''
    while (obj) {
      if (typeof obj.userData.seatId === 'string' && obj.userData.seatId) {
        seatId = obj.userData.seatId
        break
      }
      obj = obj.parent
    }
    return this.office.seats.find((s) => s.id === seatId) ?? null
  }

  private async ensureCharacter(
    member: CodeWorkspaceOfficeMember,
    spawn: { x: number; z: number },
    myId: string,
  ) {
    if (!this.scene || !this.office) return
    const isSelf = myId.length > 0 && member.id.trim() === myId
    const existing = this.characters.get(member.id)
    if (existing) {
      existing.isSelf = isSelf
      existing.label.element.querySelector('span:last-child')!.textContent =
        member.displayName.length > 8
          ? `${member.displayName.slice(0, 8)}…`
          : member.displayName
      const dot = existing.label.element.querySelector('span:first-child') as HTMLElement | null
      if (dot) dot.style.background = member.isOnline ? '#34d399' : '#9ca3af'
      return
    }

    const root = new THREE.Group()
    this.scene.add(root)
    const label = this.makeNameLabel(member.displayName, isSelf, member.isOnline)
    root.add(label)

    const token = Date.now()
    const controller = new RoomCharacterController(root, spawn)
    const ch: CharacterHandle = {
      id: member.id,
      isSelf,
      controller,
      label,
      loadToken: token,
    }
    this.characters.set(member.id, ch)

    try {
      const loaded = await loadAvatar3dCharacter(member.avatar3d, member.id)
      if (ch.loadToken !== token || !this.characters.has(member.id)) return
      loaded.root.scale.multiplyScalar(0.85)
      root.add(loaded.root)
      controller.bindAvatar(loaded.root, loaded.animations)
    } catch (e) {
      console.warn('[project-room] avatar load failed', member.id, e)
      const fallback = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.25, 0.9, 4, 8),
        new THREE.MeshStandardMaterial({ color: isSelf ? 0x5b8def : 0x94a3b8 }),
      )
      fallback.position.y = 0.7
      root.add(fallback)
    }
  }

  async rebuildCharacters(members: CodeWorkspaceOfficeMember[], myId: string) {
    const office = this.office
    if (!office || !this.scene) return
    const nextIds = new Set(members.map((m) => m.id))
    for (const [id, ch] of this.characters) {
      if (!nextIds.has(id)) {
        this.disposeCharacter(ch)
        this.characters.delete(id)
      }
    }
    const limited = members.slice(0, office.spawnPoints.length)
    await Promise.all(
      limited.map((member, i) => this.ensureCharacter(member, office.spawnPoints[i]!, myId)),
    )
  }

  private resize() {
    const el = this.containerEl
    if (!el || !this.renderer || !this.camera || !this.labelRenderer) return
    const w = el.clientWidth
    const h = el.clientHeight
    if (w <= 0 || h <= 0) return
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
    this.labelRenderer.setSize(w, h)
  }

  private onPointerDown = (ev: PointerEvent) => {
    const el = this.containerEl
    const camera = this.camera
    const office = this.office
    if (!el || !camera || !office) return
    const rect = el.getBoundingClientRect()
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointer, camera)

    const myId = this.currentMyId
    const self =
      [...this.characters.values()].find((c) => c.isSelf) ??
      (myId ? this.characters.get(myId) : undefined)
    if (!self) return

    const seatMeshes = office.seats.map((s) => s.mesh)
    const seatHits = this.raycaster.intersectObjects(seatMeshes, true)
    if (seatHits.length) {
      const seat = this.findSeatByPick(seatHits[0]!.object)
      if (seat) {
        self.controller.sitAt(seat, office)
        return
      }
    }

    const hits = this.raycaster.intersectObject(office.floorMesh)
    if (!hits.length) return
    const point = hits[0]!.point
    self.controller.walkTo(point.x, point.z, office)
  }

  /** 最近一次渲染使用的成员观众 id（点击拾取时判定「自己」） */
  private currentMyId = ''

  private tick = (ts: number) => {
    this.animId = requestAnimationFrame(this.tick)
    const dt = this.lastTs ? Math.min(0.05, (ts - this.lastTs) / 1000) : 0
    this.lastTs = ts
    if (dt <= 0) {
      if (this.renderer && this.scene && this.camera) {
        this.renderer.render(this.scene, this.camera)
        this.labelRenderer?.render(this.scene, this.camera)
      }
      return
    }

    for (const ch of this.characters.values()) {
      ch.controller.update(dt, ts)
    }

    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera)
      this.labelRenderer?.render(this.scene, this.camera)
    }
  }

  init(members: CodeWorkspaceOfficeMember[], myId: string) {
    const el = this.getContainer()
    if (!el) return
    this.containerEl = el
    this.currentMyId = myId

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0xb8c4ce)
    this.scene.fog = new THREE.Fog(0xb8c4ce, 14, 28)

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 80)
    this.camera.position.set(0, 11, 12)
    this.camera.lookAt(0, 0, 0)

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.domElement.className = 'absolute inset-0 h-full w-full touch-none'
    el.appendChild(this.renderer.domElement)

    this.labelRenderer = new CSS2DRenderer()
    this.labelRenderer.domElement.className =
      'pointer-events-none absolute inset-0 h-full w-full'
    el.appendChild(this.labelRenderer.domElement)

    const hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.85)
    this.scene.add(hemi)
    const dir = new THREE.DirectionalLight(0xffffff, 0.9)
    dir.position.set(4, 12, 6)
    dir.castShadow = true
    dir.shadow.mapSize.set(1024, 1024)
    this.scene.add(dir)

    this.office = buildOfficeRoom()
    this.scene.add(this.office.root)

    el.addEventListener('pointerdown', this.onPointerDown)
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(el)
    this.resize()

    this.lastTs = 0
    this.animId = requestAnimationFrame(this.tick)
    this.ready = true

    void this.rebuildCharacters(members, myId)
  }

  dispose() {
    cancelAnimationFrame(this.animId)
    this.containerEl?.removeEventListener('pointerdown', this.onPointerDown)
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    for (const ch of this.characters.values()) this.disposeCharacter(ch)
    this.characters.clear()
    if (this.office && this.scene) {
      this.scene.remove(this.office.root)
      this.office = null
    }
    this.renderer?.dispose()
    this.renderer?.domElement.remove()
    this.labelRenderer?.domElement.remove()
    this.renderer = null
    this.labelRenderer = null
    this.scene = null
    this.camera = null
    this.containerEl = null
    this.ready = false
  }
}

/**
 * 项目虚拟房间 3D 场景（对齐 vue-ui `useProjectRoomThree`）。
 *
 * 挂载时建场景、卸载时释放；`members` / `myUserId` 变化时增量重建角色。
 * `members` 需保持引用稳定（宿主用 `useMemo` 聚合），否则每次渲染都会重建角色表。
 */
export function useProjectRoomThree(opts: UseProjectRoomThreeOptions) {
  const { containerRef, members, myUserId } = opts
  const [ready, setReady] = useState(false)
  const [errorText, setErrorText] = useState('')

  const runtimeRef = useRef<ProjectRoomRuntime | null>(null)
  /** 首轮由 init 内部完成角色构建，之后的变更才走增量重建（对齐 Vue watch 非 immediate） */
  const firstMembersRunRef = useRef(true)

  useEffect(() => {
    const runtime = new ProjectRoomRuntime(() => containerRef.current)
    runtimeRef.current = runtime
    try {
      runtime.init(members, String(myUserId ?? '').trim())
      setReady(true)
    } catch (e) {
      setErrorText(e instanceof Error ? e.message : String(e))
    }
    return () => {
      runtime.dispose()
      runtimeRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (firstMembersRunRef.current) {
      firstMembersRunRef.current = false
      return
    }
    const runtime = runtimeRef.current
    if (!runtime?.ready) return
    void runtime.rebuildCharacters(members, String(myUserId ?? '').trim())
  }, [members, myUserId])

  return { ready, errorText }
}