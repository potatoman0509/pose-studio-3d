import {
  Camera,
  ChevronDown,
  ChevronUp,
  FlipHorizontal2,
  Hand,
  Link2,
  Magnet,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react'
import { useRef, useState } from 'react'
import {
  BODY_JOINT_IDS,
  FINGER_LABELS,
  FINGER_NAMES,
  getFingerJointIds,
  isFingerJoint,
  JOINT_META,
} from '../data/joints'
import {
  ASPECT_RATIO_OPTIONS,
  BODY_BASE_HEIGHT_CM,
  BODY_TYPE_LABELS,
  focalLengthToVerticalFov,
  HAND_PRESETS,
  MANNEQUIN_COLOR_SWATCHES,
  POSE_PRESETS,
} from '../data/presets'
import { useSceneStore } from '../store/useSceneStore'
import type {
  BodyType,
  HandSide,
  HandSocket,
  IKHandleId,
  JointId,
  MannequinData,
  PropData,
  SceneDocument,
  SelectionTarget,
  Vec3,
} from '../types/scene'

export type InspectorTab = 'basic' | 'pose' | 'fingers' | 'prop' | 'env'

interface RightSidebarProps {
  open: boolean
  isMobile?: boolean
  expanded?: boolean
  requestedTab?: { tab: InspectorTab; seq: number } | null
  onToggleExpand?: () => void
  onClose?: () => void
}

function getSelectionKey(selection: SelectionTarget): string {
  if (!selection) return 'none'
  if (selection.kind === 'prop') return `prop:${selection.propId}`
  if (selection.kind === 'joint') return `joint:${selection.mannequinId}:${selection.jointId}`
  if (selection.kind === 'ik') return `ik:${selection.mannequinId}:${selection.handleId}`
  return `mannequin:${selection.mannequinId}`
}

function getDefaultTabForSelection(selection: SelectionTarget, prevTab: InspectorTab): InspectorTab {
  if (!selection) return 'env'
  if (selection.kind === 'prop') return 'prop'
  if (selection.kind === 'joint') {
    if (isFingerJoint(selection.jointId)) return 'fingers'
    return prevTab === 'basic' || prevTab === 'pose' || prevTab === 'fingers' ? prevTab : 'pose'
  }
  if (selection.kind === 'ik') return 'basic'
  return prevTab === 'basic' || prevTab === 'pose' || prevTab === 'fingers' ? prevTab : 'basic'
}

function Vec3Editor({
  label,
  value,
  step = 0.05,
  onChange,
}: {
  label: string
  value: Vec3
  step?: number
  onChange: (next: Vec3) => void
}) {
  const axes: Array<{ idx: 0 | 1 | 2; key: 'x' | 'y' | 'z'; name: string }> = [
    { idx: 0, key: 'x', name: 'X' },
    { idx: 1, key: 'y', name: 'Y' },
    { idx: 2, key: 'z', name: 'Z' },
  ]
  return (
    <div className="section-block" style={{ gap: 4 }}>
      <span className="field-label">{label}</span>
      <div className="vec3-row">
        {axes.map((a) => (
          <div key={a.key} className="num-box">
            <span className={`num-axis ${a.key}`}>{a.name}</span>
            <input
              type="number"
              className="num-input"
              step={step}
              value={Number(value[a.idx].toFixed(2))}
              onChange={(e) => {
                const parsed = parseFloat(e.target.value)
                if (!Number.isFinite(parsed)) return
                const next: Vec3 = [...value] as Vec3
                next[a.idx] = parsed
                onChange(next)
              }}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

function StudioSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onStartDrag,
  onChange,
  onEndDrag,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onStartDrag?: () => void
  onChange: (v: number) => void
  onEndDrag?: () => void
}) {
  return (
    <div className="slider-field">
      <div className="slider-top">
        <span className="field-label">{label}</span>
        <span className="field-value">
          {step < 1 ? value.toFixed(2) : Math.round(value)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        className="studio-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={onStartDrag}
        onPointerUp={onEndDrag}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  )
}

export function RightSidebar({
  open,
  isMobile = false,
  expanded = false,
  requestedTab = null,
  onToggleExpand,
  onClose,
}: RightSidebarProps) {
  const scene = useSceneStore((s) => s.scene)
  const selection = useSceneStore((s) => s.selection)
  const setSelection = useSceneStore((s) => s.setSelection)
  const enforceJointLimits = useSceneStore((s) => s.enforceJointLimits)
  const setEnforceJointLimits = useSceneStore((s) => s.setEnforceJointLimits)
  const pushHistorySnapshot = useSceneStore((s) => s.pushHistorySnapshot)
  const updateMannequin = useSceneStore((s) => s.updateMannequin)
  const setJointRotation = useSceneStore((s) => s.setJointRotation)
  const applyPosePreset = useSceneStore((s) => s.applyPosePreset)
  const resetMannequinPose = useSceneStore((s) => s.resetMannequinPose)
  const mirrorMannequinPose = useSceneStore((s) => s.mirrorMannequinPose)
  const applyHandPreset = useSceneStore((s) => s.applyHandPreset)
  const clearHandPose = useSceneStore((s) => s.clearHandPose)
  const updateProp = useSceneStore((s) => s.updateProp)
  const attachPropToHand = useSceneStore((s) => s.attachPropToHand)
  const updateCamera = useSceneStore((s) => s.updateCamera)
  const setCameraPresetView = useSceneStore((s) => s.setCameraPresetView)
  const updateLight = useSceneStore((s) => s.updateLight)

  const selKey = `${getSelectionKey(selection)}#${requestedTab?.seq ?? 0}`
  const [tabOverride, setTabOverride] = useState<{ key: string; tab: InspectorTab }>({
    key: selKey,
    tab: 'pose',
  })
  const [fingerSideOverride, setFingerSideOverride] = useState<{ key: string; side: HandSide }>({
    key: selKey,
    side: 'right',
  })
  const [applyBothHands, setApplyBothHands] = useState(false)
  const sliderSnapshotRef = useRef<SceneDocument | null>(null)

  const selectedMannequin: MannequinData | null =
    selection && selection.kind !== 'prop'
      ? scene.mannequins.find((m) => m.id === selection.mannequinId) ?? null
      : null

  const selectedProp: PropData | null =
    selection?.kind === 'prop'
      ? scene.props.find((p) => p.id === selection.propId) ?? null
      : null

  const activeJointId: JointId =
    selection?.kind === 'joint' ? selection.jointId : 'chest'

  const tab: InspectorTab =
    tabOverride.key === selKey
      ? tabOverride.tab
      : requestedTab
        ? requestedTab.tab
        : getDefaultTabForSelection(selection, tabOverride.tab)

  const fingerSide: HandSide =
    fingerSideOverride.key === selKey
      ? fingerSideOverride.side
      : selection?.kind === 'joint' && isFingerJoint(selection.jointId)
        ? selection.jointId.startsWith('left')
          ? 'left'
          : 'right'
        : fingerSideOverride.side

  const setTab = (nextTab: InspectorTab) => setTabOverride({ key: selKey, tab: nextTab })
  const setFingerSide = (side: HandSide) => setFingerSideOverride({ key: selKey, side })

  const beginSliderDrag = () => {
    sliderSnapshotRef.current = JSON.parse(
      JSON.stringify(useSceneStore.getState().scene),
    ) as SceneDocument
  }

  const commitSliderDrag = () => {
    if (sliderSnapshotRef.current) {
      pushHistorySnapshot(sliderSnapshotRef.current)
      sliderSnapshotRef.current = null
    }
  }

  const availableTabs: Array<{ id: InspectorTab; label: string }> = selectedProp
    ? [
        { id: 'prop', label: '小道具' },
        { id: 'env', label: 'カメラ・光源' },
      ]
    : selectedMannequin
      ? [
          { id: 'basic', label: '基本' },
          { id: 'pose', label: 'ポーズ' },
          { id: 'fingers', label: '手指' },
          { id: 'env', label: '環境' },
        ]
      : [{ id: 'env', label: 'カメラ・光源' }]

  const effectiveTab = availableTabs.some((t) => t.id === tab)
    ? tab
    : availableTabs[0].id

  return (
    <aside
      className={`sidebar sidebar-right ${open ? '' : 'collapsed'} ${isMobile ? 'mobile-sheet' : ''} ${expanded ? 'expanded' : ''}`}
      aria-label="インスペクタ"
    >
      {isMobile && (
        <div className="sheet-handle-bar" onClick={onToggleExpand}>
          <span className="sheet-grab-pill" />
        </div>
      )}
      <div className="tabs-bar" role="tablist">
        {availableTabs.map((t) => (
          <button
            key={t.id}
            id={`inspector-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={effectiveTab === t.id}
            className={`tab-btn ${effectiveTab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
        {isMobile && (
          <div className="sheet-header-actions" style={{ paddingRight: 4 }}>
            <button
              type="button"
              className="mini-icon-btn"
              onClick={onToggleExpand}
              title={expanded ? '半画面に戻す' : 'パネルを広げる'}
            >
              {expanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
            </button>
            <button
              type="button"
              className="mini-icon-btn"
              onClick={onClose}
              title="閉じる"
            >
              <X size={16} />
            </button>
          </div>
        )}
      </div>

      <div className="sidebar-scroll">
        {/* MANNEQUIN BASIC TAB */}
        {effectiveTab === 'basic' && selectedMannequin && (
          <>
            <div className="section-block">
              <div className="section-heading">マネキン設定</div>
              <input
                type="text"
                className="text-input"
                value={selectedMannequin.name}
                onChange={(e) =>
                  updateMannequin(selectedMannequin.id, { name: e.target.value }, false)
                }
              />

              <div className="field-row">
                <span className="field-label">体型</span>
                <select
                  className="select-input"
                  style={{ width: 168 }}
                  value={selectedMannequin.bodyType}
                  onChange={(e) =>
                    updateMannequin(selectedMannequin.id, {
                      bodyType: e.target.value as BodyType,
                    })
                  }
                >
                  {(Object.keys(BODY_TYPE_LABELS) as BodyType[]).map((bt) => (
                    <option key={bt} value={bt}>
                      {BODY_TYPE_LABELS[bt]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="section-heading" style={{ marginTop: 4 }}>
                <span>サイズ・プロポーション（拡縮ギズモ可）</span>
                <button
                  id="btn-reset-mannequin-size"
                  type="button"
                  className="mini-icon-btn"
                  title="サイズをすべて1.0xに戻す"
                  onClick={() =>
                    updateMannequin(selectedMannequin.id, {
                      heightScale: 1,
                      headScale: 1,
                      bodyWidthScale: 1,
                      armLengthScale: 1,
                      legLengthScale: 1,
                      handScale: 1,
                    })
                  }
                >
                  <RotateCcw size={12} />
                </button>
              </div>

              <StudioSlider
                label={`全体サイズ（約${Math.round(
                  BODY_BASE_HEIGHT_CM[selectedMannequin.bodyType] *
                    selectedMannequin.heightScale,
                )}cm）`}
                value={selectedMannequin.heightScale}
                min={0.25}
                max={3.0}
                step={0.02}
                unit="x"
                onStartDrag={beginSliderDrag}
                onEndDrag={commitSliderDrag}
                onChange={(v) =>
                  updateMannequin(selectedMannequin.id, { heightScale: v }, false)
                }
              />

              <div className="grid-4">
                {[
                  { label: '0.6x', val: 0.6 },
                  { label: '0.85x', val: 0.85 },
                  { label: '1.0x', val: 1.0 },
                  { label: '1.3x', val: 1.3 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className={`chip-btn ${Math.abs(selectedMannequin.heightScale - preset.val) < 0.02 ? 'active' : ''}`}
                    onClick={() =>
                      updateMannequin(selectedMannequin.id, { heightScale: preset.val })
                    }
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <StudioSlider
                label="体幅・体格（細身 ↔ がっちり）"
                value={selectedMannequin.bodyWidthScale ?? 1}
                min={0.6}
                max={1.6}
                step={0.02}
                unit="x"
                onStartDrag={beginSliderDrag}
                onEndDrag={commitSliderDrag}
                onChange={(v) =>
                  updateMannequin(selectedMannequin.id, { bodyWidthScale: v }, false)
                }
              />

              <StudioSlider
                label="頭サイズ"
                value={selectedMannequin.headScale}
                min={0.5}
                max={1.8}
                step={0.02}
                unit="x"
                onStartDrag={beginSliderDrag}
                onEndDrag={commitSliderDrag}
                onChange={(v) =>
                  updateMannequin(selectedMannequin.id, { headScale: v }, false)
                }
              />

              <StudioSlider
                label="腕の長さ"
                value={selectedMannequin.armLengthScale ?? 1}
                min={0.7}
                max={1.4}
                step={0.02}
                unit="x"
                onStartDrag={beginSliderDrag}
                onEndDrag={commitSliderDrag}
                onChange={(v) =>
                  updateMannequin(selectedMannequin.id, { armLengthScale: v }, false)
                }
              />

              <StudioSlider
                label="脚の長さ"
                value={selectedMannequin.legLengthScale ?? 1}
                min={0.7}
                max={1.4}
                step={0.02}
                unit="x"
                onStartDrag={beginSliderDrag}
                onEndDrag={commitSliderDrag}
                onChange={(v) =>
                  updateMannequin(selectedMannequin.id, { legLengthScale: v }, false)
                }
              />

              <StudioSlider
                label="手サイズ"
                value={selectedMannequin.handScale ?? 1}
                min={0.6}
                max={1.6}
                step={0.02}
                unit="x"
                onStartDrag={beginSliderDrag}
                onEndDrag={commitSliderDrag}
                onChange={(v) =>
                  updateMannequin(selectedMannequin.id, { handScale: v }, false)
                }
              />

              <div className="section-block" style={{ gap: 5 }}>
                <span className="field-label">カラー</span>
                <div className="swatch-row">
                  {MANNEQUIN_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.value}
                      type="button"
                      title={sw.name}
                      className={`swatch-btn ${selectedMannequin.color.toLowerCase() === sw.value ? 'active' : ''}`}
                      style={{ background: sw.value }}
                      onClick={() => updateMannequin(selectedMannequin.id, { color: sw.value })}
                    />
                  ))}
                  <input
                    type="color"
                    className="color-picker-input"
                    value={selectedMannequin.color}
                    onChange={(e) =>
                      updateMannequin(selectedMannequin.id, { color: e.target.value }, false)
                    }
                  />
                </div>
              </div>
            </div>

            <div className="section-block">
              <div className="section-heading">配置トランスフォーム</div>
              <Vec3Editor
                label="位置 (m)"
                value={selectedMannequin.position}
                step={0.05}
                onChange={(position) => updateMannequin(selectedMannequin.id, { position })}
              />
              <Vec3Editor
                label="全体回転 (°)"
                value={selectedMannequin.rotation}
                step={5}
                onChange={(rotation) => updateMannequin(selectedMannequin.id, { rotation })}
              />
            </div>

            <div className="section-block">
              <div className="section-heading">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Magnet size={12} /> 簡易IK（手足ドラッグ操作）
                </span>
              </div>
              <label className="toggle-row">
                <span className="field-label">IKハンドルを表示</span>
                <span
                  className={`switch-track ${selectedMannequin.ikEnabled ? 'on-ik' : ''}`}
                  onClick={() =>
                    updateMannequin(selectedMannequin.id, {
                      ikEnabled: !selectedMannequin.ikEnabled,
                    })
                  }
                >
                  <span className="switch-thumb" />
                </span>
              </label>

              <div className="grid-2">
                {(
                  [
                    ['leftHand', '左手 IK'],
                    ['rightHand', '右手 IK'],
                    ['leftFoot', '左足 IK'],
                    ['rightFoot', '右足 IK'],
                  ] as Array<[IKHandleId, string]>
                ).map(([hid, label]) => {
                  const active =
                    selection?.kind === 'ik' &&
                    selection.mannequinId === selectedMannequin.id &&
                    selection.handleId === hid
                  return (
                    <button
                      key={hid}
                      type="button"
                      className={`chip-btn ${active ? 'active' : ''}`}
                      onClick={() => {
                        if (!selectedMannequin.ikEnabled) {
                          updateMannequin(selectedMannequin.id, { ikEnabled: true }, false)
                        }
                        setSelection({
                          kind: 'ik',
                          mannequinId: selectedMannequin.id,
                          handleId: hid,
                        })
                      }}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        )}

        {/* MANNEQUIN POSE TAB */}
        {effectiveTab === 'pose' && selectedMannequin && (
          <>
            <div className="section-block">
              <div className="section-heading">ポーズプリセット</div>
              <div className="grid-2">
                {POSE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="chip-btn"
                    onClick={() => applyPosePreset(selectedMannequin.id, preset.id)}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
              <div className="grid-2" style={{ marginTop: 2 }}>
                <button
                  id="btn-mirror-pose"
                  type="button"
                  className="btn-secondary"
                  onClick={() => mirrorMannequinPose(selectedMannequin.id)}
                >
                  <FlipHorizontal2 size={13} />
                  <span>左右反転</span>
                </button>
                <button
                  id="btn-reset-pose"
                  type="button"
                  className="btn-secondary"
                  onClick={() => resetMannequinPose(selectedMannequin.id)}
                >
                  <RotateCcw size={13} />
                  <span>リセット</span>
                </button>
              </div>
            </div>

            <div className="section-block">
              <div className="section-heading">
                <span>関節を選択（3Dクリックでも可）</span>
              </div>
              <div className="joint-pill-list">
                {BODY_JOINT_IDS.map((jid) => {
                  const active =
                    selection?.kind === 'joint' &&
                    selection.mannequinId === selectedMannequin.id &&
                    selection.jointId === jid
                  return (
                    <button
                      key={jid}
                      type="button"
                      className={`joint-pill ${active ? 'active' : ''}`}
                      onClick={() =>
                        setSelection({
                          kind: 'joint',
                          mannequinId: selectedMannequin.id,
                          jointId: jid,
                        })
                      }
                    >
                      {JOINT_META[jid].label.replace(/（.*?）/g, '')}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="section-block">
              <div className="section-heading">
                <span>{JOINT_META[activeJointId].label}</span>
                <button
                  type="button"
                  className="mini-icon-btn"
                  title="この関節を0°に戻す"
                  onClick={() => setJointRotation(selectedMannequin.id, activeJointId, [0, 0, 0])}
                >
                  <RotateCcw size={12} />
                </button>
              </div>

              <label className="toggle-row">
                <span className="field-label">関節の可動域制限</span>
                <span
                  className={`switch-track ${enforceJointLimits ? 'on' : ''}`}
                  onClick={() => setEnforceJointLimits(!enforceJointLimits)}
                >
                  <span className="switch-thumb" />
                </span>
              </label>

              {(['x', 'y', 'z'] as const).map((axis, idx) => {
                const rot = selectedMannequin.joints[activeJointId] ?? [0, 0, 0]
                const lim = enforceJointLimits
                  ? JOINT_META[activeJointId].limits[axis]
                  : ([-180, 180] as [number, number])
                const axisName =
                  axis === 'x' ? 'X 回転（前後）' : axis === 'y' ? 'Y 回転（捻り）' : 'Z 回転（左右傾き）'
                return (
                  <StudioSlider
                    key={axis}
                    label={axisName}
                    value={rot[idx]}
                    min={lim[0]}
                    max={lim[1]}
                    step={1}
                    unit="°"
                    onStartDrag={beginSliderDrag}
                    onEndDrag={commitSliderDrag}
                    onChange={(v) => {
                      const next: Vec3 = [...rot] as Vec3
                      next[idx] = v
                      setJointRotation(selectedMannequin.id, activeJointId, next, false)
                    }}
                  />
                )
              })}

              <StudioSlider
                label="腰の高さオフセット（座り・しゃがみ調整）"
                value={selectedMannequin.hipsOffset[1]}
                min={-0.7}
                max={0.6}
                step={0.01}
                unit="m"
                onStartDrag={beginSliderDrag}
                onEndDrag={commitSliderDrag}
                onChange={(v) => {
                  const next: Vec3 = [
                    selectedMannequin.hipsOffset[0],
                    v,
                    selectedMannequin.hipsOffset[2],
                  ]
                  updateMannequin(selectedMannequin.id, { hipsOffset: next }, false)
                }}
              />
            </div>
          </>
        )}

        {/* MANNEQUIN FINGERS TAB */}
        {effectiveTab === 'fingers' && selectedMannequin && (
          <>
            <div className="section-block">
              <div className="section-heading">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Hand size={12} /> 手指ポーズ・個別関節リグ
                </span>
              </div>

              <div className="segmented-group" style={{ width: '100%' }}>
                <button
                  type="button"
                  className={`tool-btn ${fingerSide === 'left' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setFingerSide('left')}
                >
                  左手 (Left)
                </button>
                <button
                  type="button"
                  className={`tool-btn ${fingerSide === 'right' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setFingerSide('right')}
                >
                  右手 (Right)
                </button>
              </div>

              <label className="toggle-row">
                <span className="field-label">プリセットを両手に同時適用</span>
                <span
                  className={`switch-track ${applyBothHands ? 'on' : ''}`}
                  onClick={() => setApplyBothHands((v) => !v)}
                >
                  <span className="switch-thumb" />
                </span>
              </label>

              <div className="grid-2">
                {HAND_PRESETS.map((hp) => (
                  <button
                    key={hp.id}
                    type="button"
                    className="chip-btn"
                    onClick={() =>
                      applyHandPreset(
                        selectedMannequin.id,
                        applyBothHands ? 'both' : fingerSide,
                        hp.id,
                      )
                    }
                  >
                    {hp.name}
                  </button>
                ))}
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() =>
                    clearHandPose(selectedMannequin.id, applyBothHands ? 'both' : fingerSide)
                  }
                >
                  <RotateCcw size={11} />
                  <span>指リセット</span>
                </button>
              </div>
            </div>

            <div className="section-block">
              <div className="section-heading">
                {fingerSide === 'left' ? '左手' : '右手'} 5本指・個別関節
              </div>
              {FINGER_NAMES.map((fName) => {
                const [j1, j2, j3] = getFingerJointIds(fingerSide, fName)
                const sign = fingerSide === 'left' ? -1 : 1
                const r1 = selectedMannequin.joints[j1] ?? [0, 0, 0]
                const r2 = selectedMannequin.joints[j2] ?? [0, 0, 0]
                const r3 = selectedMannequin.joints[j3] ?? [0, 0, 0]

                // Intuitive curl value: positive = curling inward into palm on both left & right hands
                const curl1 = r1[2] * sign
                const curl2 = r2[2] * sign
                const curl3 = r3[2] * sign
                const spread = r1[0]

                return (
                  <div key={fName} className="finger-card">
                    <div className="finger-card-title">
                      <span>{FINGER_LABELS[fName]}</span>
                      <button
                        type="button"
                        className="mini-icon-btn"
                        title="この指を伸ばす"
                        onClick={() => {
                          setJointRotation(selectedMannequin.id, j1, [0, 0, 0], true)
                          setJointRotation(selectedMannequin.id, j2, [0, 0, 0], false)
                          setJointRotation(selectedMannequin.id, j3, [0, 0, 0], false)
                        }}
                      >
                        <RotateCcw size={11} />
                      </button>
                    </div>

                    <StudioSlider
                      label="付け根の開き"
                      value={spread}
                      min={fName === 'thumb' ? -50 : -28}
                      max={fName === 'thumb' ? 50 : 28}
                      step={1}
                      unit="°"
                      onStartDrag={beginSliderDrag}
                      onEndDrag={commitSliderDrag}
                      onChange={(v) =>
                        setJointRotation(
                          selectedMannequin.id,
                          j1,
                          [v, r1[1], r1[2]],
                          false,
                        )
                      }
                    />
                    <StudioSlider
                      label="第1関節（曲げ）"
                      value={curl1}
                      min={fName === 'thumb' ? -35 : -20}
                      max={fName === 'thumb' ? 78 : 92}
                      step={1}
                      unit="°"
                      onStartDrag={beginSliderDrag}
                      onEndDrag={commitSliderDrag}
                      onChange={(v) =>
                        setJointRotation(
                          selectedMannequin.id,
                          j1,
                          [r1[0], r1[1], v * sign],
                          false,
                        )
                      }
                    />
                    <StudioSlider
                      label="第2関節（曲げ）"
                      value={curl2}
                      min={-10}
                      max={fName === 'thumb' ? 85 : 108}
                      step={1}
                      unit="°"
                      onStartDrag={beginSliderDrag}
                      onEndDrag={commitSliderDrag}
                      onChange={(v) =>
                        setJointRotation(
                          selectedMannequin.id,
                          j2,
                          [r2[0], r2[1], v * sign],
                          false,
                        )
                      }
                    />
                    <StudioSlider
                      label="指先（曲げ）"
                      value={curl3}
                      min={-10}
                      max={88}
                      step={1}
                      unit="°"
                      onStartDrag={beginSliderDrag}
                      onEndDrag={commitSliderDrag}
                      onChange={(v) =>
                        setJointRotation(
                          selectedMannequin.id,
                          j3,
                          [r3[0], r3[1], v * sign],
                          false,
                        )
                      }
                    />
                  </div>
                )
              })}
            </div>
          </>
        )}

        {/* PROP INSPECTOR TAB */}
        {effectiveTab === 'prop' && selectedProp && (
          <>
            <div className="section-block">
              <div className="section-heading">オブジェクト設定</div>
              <input
                type="text"
                className="text-input"
                value={selectedProp.name}
                onChange={(e) => updateProp(selectedProp.id, { name: e.target.value }, false)}
              />

              <div className="field-row">
                <span className="field-label">カラー</span>
                <input
                  type="color"
                  className="color-picker-input"
                  value={selectedProp.color}
                  onChange={(e) => updateProp(selectedProp.id, { color: e.target.value }, false)}
                />
              </div>

              <StudioSlider
                label="質感（マット ↔ 光沢）"
                value={selectedProp.roughness}
                min={0.1}
                max={1}
                step={0.05}
                onStartDrag={beginSliderDrag}
                onEndDrag={commitSliderDrag}
                onChange={(v) => updateProp(selectedProp.id, { roughness: v }, false)}
              />
            </div>

            <div className="section-block">
              <div className="section-heading">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Link2 size={12} /> マネキンの手に持たせる（親子付け）
                </span>
              </div>

              <select
                id="select-prop-attach"
                className="select-input"
                value={
                  selectedProp.attachedTo
                    ? `${selectedProp.attachedTo.mannequinId}::${selectedProp.attachedTo.socket}`
                    : ''
                }
                onChange={(e) => {
                  const val = e.target.value
                  if (!val) {
                    attachPropToHand(selectedProp.id, null)
                  } else {
                    const [mannequinId, socket] = val.split('::') as [string, HandSocket]
                    attachPropToHand(selectedProp.id, { mannequinId, socket }, true)
                  }
                }}
              >
                <option value="">なし（ワールド空間に配置）</option>
                {scene.mannequins.map((m) => (
                  <optgroup key={m.id} label={m.name}>
                    <option value={`${m.id}::rightHand`}>{m.name} の右手</option>
                    <option value={`${m.id}::leftHand`}>{m.name} の左手</option>
                  </optgroup>
                ))}
              </select>

              {selectedProp.attachedTo && (
                <div className="grid-2">
                  <button
                    type="button"
                    className="chip-btn"
                    onClick={() =>
                      updateProp(selectedProp.id, { position: [0, 0, 0], rotation: [0, 0, 0] })
                    }
                  >
                    持ち位置リセット
                  </button>
                  <button
                    type="button"
                    className="chip-btn"
                    onClick={() => {
                      const att = selectedProp.attachedTo
                      if (!att) return
                      const side: HandSide = att.socket === 'rightHand' ? 'right' : 'left'
                      applyHandPreset(att.mannequinId, side, 'grip')
                    }}
                  >
                    手を握りポーズへ
                  </button>
                </div>
              )}
            </div>

            <div className="section-block">
              <div className="section-heading">
                {selectedProp.attachedTo ? '手からの相対トランスフォーム' : 'トランスフォーム'}
              </div>
              <Vec3Editor
                label="位置 (m)"
                value={selectedProp.position}
                step={0.05}
                onChange={(position) => updateProp(selectedProp.id, { position })}
              />
              <Vec3Editor
                label="回転 (°)"
                value={selectedProp.rotation}
                step={5}
                onChange={(rotation) => updateProp(selectedProp.id, { rotation })}
              />
              <Vec3Editor
                label="スケール"
                value={selectedProp.scale}
                step={0.05}
                onChange={(scale) =>
                  updateProp(selectedProp.id, {
                    scale: [
                      Math.max(0.05, scale[0]),
                      Math.max(0.05, scale[1]),
                      Math.max(0.05, scale[2]),
                    ],
                  })
                }
              />
            </div>
          </>
        )}

        {/* CAMERA & LIGHTING TAB */}
        {effectiveTab === 'env' && (
          <>
            <div className="section-block">
              <div className="section-heading">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Camera size={12} /> カメラ・構図ガイド
                </span>
              </div>

              <span className="field-label">アスペクト比ガイド（PNG書き出し枠）</span>
              <div className="grid-4">
                {ASPECT_RATIO_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    id={`aspect-${opt.id.replace(':', '-')}`}
                    type="button"
                    className={`chip-btn ${scene.camera.aspectRatio === opt.id ? 'active' : ''}`}
                    onClick={() => updateCamera({ aspectRatio: opt.id })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <StudioSlider
                label={`焦点距離（FOV ${Math.round(focalLengthToVerticalFov(scene.camera.focalLengthMm))}°）`}
                value={scene.camera.focalLengthMm}
                min={18}
                max={135}
                step={1}
                unit="mm"
                onChange={(v) => updateCamera({ focalLengthMm: v })}
              />

              <div className="grid-4">
                {[24, 35, 50, 85].map((mm) => (
                  <button
                    key={mm}
                    type="button"
                    className={`chip-btn ${scene.camera.focalLengthMm === mm ? 'active' : ''}`}
                    onClick={() => updateCamera({ focalLengthMm: mm })}
                  >
                    {mm}mm
                  </button>
                ))}
              </div>

              <span className="field-label" style={{ marginTop: 4 }}>
                カメラ視点プリセット
              </span>
              <div className="grid-3">
                {(
                  [
                    ['front', '正面'],
                    ['back', '背面'],
                    ['left', '左側面'],
                    ['right', '右側面'],
                    ['top', '真上'],
                    ['reset', '3/4標準'],
                  ] as const
                ).map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    className="chip-btn"
                    onClick={() => setCameraPresetView(v)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="section-block">
              <div className="section-heading">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Sun size={12} /> 太陽光・背景
                </span>
              </div>

              <StudioSlider
                label="太陽光 方位角（水平）"
                value={scene.light.sunAzimuth}
                min={0}
                max={360}
                step={1}
                unit="°"
                onChange={(v) => updateLight({ sunAzimuth: v })}
              />
              <StudioSlider
                label="太陽光 仰角（高さ）"
                value={scene.light.sunElevation}
                min={5}
                max={85}
                step={1}
                unit="°"
                onChange={(v) => updateLight({ sunElevation: v })}
              />
              <StudioSlider
                label="光の強さ"
                value={scene.light.sunIntensity}
                min={0}
                max={3}
                step={0.05}
                onChange={(v) => updateLight({ sunIntensity: v })}
              />

              <label className="toggle-row">
                <span className="field-label">影を表示</span>
                <span
                  className={`switch-track ${scene.light.shadowsEnabled ? 'on' : ''}`}
                  onClick={() =>
                    updateLight({ shadowsEnabled: !scene.light.shadowsEnabled }, true)
                  }
                >
                  <span className="switch-thumb" />
                </span>
              </label>

              <label className="toggle-row">
                <span className="field-label">床グリッドを表示（書き出し時は常に非表示）</span>
                <span
                  className={`switch-track ${scene.light.showGrid ? 'on' : ''}`}
                  onClick={() => updateLight({ showGrid: !scene.light.showGrid })}
                >
                  <span className="switch-thumb" />
                </span>
              </label>

              <div className="section-block" style={{ gap: 5 }}>
                <span className="field-label">背景色</span>
                <div className="swatch-row">
                  {[
                    { name: 'ダークスタジオ', value: '#1b1d23' },
                    { name: 'ミディアムグレー', value: '#4a4f59' },
                    { name: 'ライトグレー', value: '#c7ccd4' },
                    { name: 'ホワイト', value: '#f2f4f7' },
                  ].map((bg) => (
                    <button
                      key={bg.value}
                      type="button"
                      title={bg.name}
                      className={`swatch-btn ${scene.light.backgroundColor.toLowerCase() === bg.value ? 'active' : ''}`}
                      style={{ background: bg.value }}
                      onClick={() => updateLight({ backgroundColor: bg.value }, true)}
                    />
                  ))}
                  <input
                    type="color"
                    className="color-picker-input"
                    value={scene.light.backgroundColor}
                    onChange={(e) => updateLight({ backgroundColor: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  )
}
