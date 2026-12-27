import {createMediaOwner} from '@/lib/mediaResources';
import { create } from 'zustand';
import type {
  AudioSettings,
  Soundtrack,
  BlurIntensity,
  BlurSettings,
  CaptionCue,
  CaptionSettings,
  Clip,
  ClipSettings,
  ColorPreset,
  ColorSettings,
  CropPreset,
  CropSettings,
  EditorProject,
  ExportResolution,
  OpticalFlowQuality,
  OpticalFlowSettings,
  Segment,
  SpeedCurve,
  VideoFile,
} from '@/types/editor';
import { interpolateSpeed } from '@/lib/curveMath';
import { clampSection, defaultSection, sectionOf, visibleRange } from '@/lib/clipSection';

export type {
  AudioSettings, BlurIntensity, BlurSettings, CaptionCue, CaptionSettings, ColorPreset, ColorSettings,
  CropPreset, CropSettings, ExportResolution, OpticalFlowQuality, OpticalFlowSettings,
};

function hasValidProjectFile(project: EditorProject | null): project is EditorProject {
  if (!project) return false;

  const { duration } = project.file;
  return Number.isFinite(duration) && duration > 0;
}

function makeClipId(): string {
  return `clip_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/** One 1× segment over the clip, or over its first 30 seconds when it is longer. */
export function makeDefaultSegment(duration: number): Segment {
  const { start, end } = defaultSection(duration);
  return {
    id: `seg_${Date.now()}`,
    startTime: start,
    endTime: end,
    curve: {
      type: 'linear',
      points: [
        { time: 0, speed: 1 },
        { time: 1, speed: 1 },
      ],
    },
  };
}

const MAX_HISTORY = 20;

/** Where playback starts: 0, or the section start of a clip longer than 30 s. */
function firstVisibleTime(project: { file: VideoFile; segments: Segment[] }): number {
  return visibleRange(project.file.duration, project.segments).start;
}

/** What opened the upgrade window. Sent with `upgrade_viewed`. */
export type UpgradeSource = 'blur' | 'ai_slow_motion' | 'beat_sync' | 'captions' | 'preview' | 'export' | 'pricing';
/** Which closed window asks "what got in the way?". */
export type FeedbackPlace = 'export' | 'upgrade';

/** Minimal auth user shape — structurally compatible with firebase/auth User. */
export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  getIdToken(): Promise<string>;
}

interface EditorState {
  project: EditorProject | null;
  // Multi-clip timeline (v1). `project` above always mirrors whichever clip
  // is active (see `activeClipId`) — every existing consumer of
  // `project.file`/`project.segments` keeps working unchanged for a
  // single-clip project. A subscriber set up right after this store's
  // creation (below) mirrors `project` changes back into the matching
  // entry here automatically, so none of the existing segment-mutation
  // actions (addSegment/deleteSegment/splitSegment/updateSegmentCurve/undo)
  // needed to change. `setActiveClip`/`addClipToProject`/
  // `removeClipFromProject` are the only new actions.
  //
  // V2 persistence stores all clips; switching saves each clip's undo/captions.
  clips: Clip[];
  activeClipId: string | null;
  selectedSegmentId: string | null;
  playheadTime: number;
  isPlaying: boolean;
  exportProgress: number | null;
  isExporting: boolean;
  history: EditorProject[];
  minSpeed: number;
  maxSpeed: number;
  isPro: boolean;
  blurSettings: BlurSettings;
  opticalFlowSettings: OpticalFlowSettings;
  cropSettings: CropSettings;
  colorSettings: ColorSettings;
  audioSettings: AudioSettings;
  soundtrack:Soundtrack|null;
  exportResolution: ExportResolution;
  // Beat-sync: absolute seconds in the source video
  beatMarkers: number[];
  // Auto-captions: absolute seconds in the source video (same convention as
  // beatMarkers), remapped through the segment's curve at export time.
  captionCues: CaptionCue[];
  captionSettings: CaptionSettings;
  // Auth
  user: AuthUser | null;
  isAuthLoading: boolean;
  exportsThisMonth: number;
  exportsRemaining: number;
  // Global upgrade modal (opened from any locked feature)
  upgradeModalOpen: boolean;
  upgradeSource: UpgradeSource | null;
  // Set when the export or upgrade window closes without the user going ahead.
  feedbackPlace: FeedbackPlace | null;
  // Section picker for clips longer than 30 seconds.
  sectionPickerOpen: boolean;
  // Clip that was given the starter preset; drives the notice above the curve.
  starterClipId: string | null;
  // True while the currently-loaded project is the homepage's bundled demo
  // clip (see DropZone.tsx's loadDemoClip()), false for anything the user
  // supplied themselves. Read by ExportModal.tsx to tag export_* analytics
  // events so demo activity never counts toward own-clip activation (see
  // src/lib/exportAnalytics.ts's qualifiesAsActivation()).
  isDemoProject: boolean;
}

interface EditorActions {
  setProject: (project: EditorProject | null) => void;
  setPlayheadTime: (time: number) => void;
  setPlaying: (playing: boolean) => void;
  addSegment: (segment: Segment) => void;
  deleteSegment: (segmentId: string) => void;
  /** `continuing` marks later updates of one drag, which share its single undo step. */
  updateSegmentCurve: (segmentId: string, curve: SpeedCurve, continuing?: boolean) => void;
  selectSegment: (id: string | null) => void;
  setExportProgress: (progress: number | null) => void;
  setExporting: (isExporting: boolean) => void;
  splitSegment: (segmentId: string, splitTime: number) => void;
  undo: () => void;
  setMinSpeed: (speed: number) => void;
  setMaxSpeed: (speed: number) => void;
  setBlurEnabled: (enabled: boolean) => void;
  setBlurIntensity: (intensity: BlurIntensity) => void;
  setOpticalFlowEnabled: (enabled: boolean) => void;
  setOpticalFlowQuality: (quality: OpticalFlowQuality) => void;
  setCropEnabled: (enabled: boolean) => void;
  setCropPreset: (preset: CropPreset) => void;
  setColorEnabled: (enabled: boolean) => void;
  setColorPreset: (preset: ColorPreset) => void;
  setCaptionCues: (cues: CaptionCue[]) => void;
  setCaptionEnabled: (enabled: boolean) => void;
  setSoundtrack:(track:Soundtrack|null)=>void;
  setAudioOptions: (options: Partial<AudioSettings>) => void;
  setPreservePitch: (preservePitch: boolean) => void;
  setExportResolution: (resolution: ExportResolution) => void;
  setBeatMarkers: (markers: number[]) => void;
  setUser: (user: AuthUser | null) => void;
  setIsPro: (isPro: boolean) => void;
  setExportCounts: (thisMonth: number, remaining: number) => void;
  setUpgradeModalOpen: (open: boolean, source?: UpgradeSource) => void;
  setFeedbackPlace: (place: FeedbackPlace | null) => void;
  setSectionPickerOpen: (open: boolean) => void;
  /** Loads a preset as the starting curve. Not an edit: no undo step. */
  applyStarterCurve: (curve: SpeedCurve) => void;
  dismissStarter: () => void;
  /** Moves the edit to another part of the source. Splits and curves keep their shape. */
  setSection: (start: number, length: number) => void;
  setAuthLoading: (loading: boolean) => void;
  setIsDemoProject: (isDemo: boolean) => void;
  /** Adds a new clip to the project. If no project is loaded yet, it also
   *  becomes the active one (equivalent to a first `setProject`). */
  addClipToProject: (file: VideoFile, segments?: Segment[]) => void;
  /** Switches which clip `project` mirrors. Clears undo history and
   *  selection — see the EditorState `clips` doc comment above. */
  setActiveClip: (clipId: string) => void;
  removeClipFromProject: (clipId: string) => void;
}

export const useEditorStore = create<EditorState & EditorActions>((set) => ({
  project: null,
  clips: [],
  activeClipId: null,
  selectedSegmentId: null,
  user: null,
  isAuthLoading: false,
  upgradeModalOpen: false,
  upgradeSource: null,
  feedbackPlace: null,
  sectionPickerOpen: false,
  starterClipId: null,
  exportsThisMonth: 0,
  exportsRemaining: 0,
  playheadTime: 0,
  isPlaying: false,
  exportProgress: null,
  isExporting: false,
  history: [],
  minSpeed: 0.1,
  maxSpeed: 4,
  isPro: false,
  blurSettings: { enabled: false, intensity: 'balanced' },
  opticalFlowSettings: { enabled: false, quality: 'quality' },
  cropSettings: { enabled: false, preset: 'original' },
  colorSettings: { enabled: false, preset: 'none' },
  captionCues: [],
  captionSettings: { enabled: false },
  soundtrack:null,
  audioSettings: { preservePitch: true, lockToSpeed: true, muteDuringRamp: false },
  exportResolution: '1080p',
  beatMarkers: [],
  isDemoProject: false,

  setProject: (project) =>
    set((state) => {
      if (!hasValidProjectFile(project)) {
        return {
          project: null,
          clips: [],
          activeClipId: null,
          selectedSegmentId: null,
          playheadTime: 0,
          isPlaying: false,
          exportProgress: null,
          isExporting: false,
          history: [],
          // Clearing the project always clears the demo flag too — "no
          // project loaded" can't also be "a demo project is loaded".
          isDemoProject: false,
        };
      }

      const segments = project.segments.length > 0
        ? project.segments
        : [makeDefaultSegment(project.file.duration)];
      const id = makeClipId();

      return {
        project: { ...project, segments },
        // setProject always replaces the WHOLE project (this is the
        // "load a fresh single-clip project" entry point DropZone.tsx uses)
        // — resetting `clips` to just this one keeps the invariant that
        // `clips` always matches whatever `project`/`activeClipId` claims,
        // rather than silently accumulating stale clips from a previous
        // session underneath a new one.
        clips: [{ id, file: project.file, segments }],
        activeClipId: id,
        selectedSegmentId: null,
        playheadTime: firstVisibleTime({ file: project.file, segments }),
        isPlaying: false,
        exportProgress: null,
        isExporting: false,
        history: [],
        captionCues: [],
        captionSettings: {enabled:false},
        // Loading a NEW project (demo or real) leaves this alone; the
        // caller (DropZone.tsx) is responsible for calling
        // setIsDemoProject() itself right alongside setProject() for that.
        isDemoProject: state.isDemoProject,
      };
    }),

  setPlayheadTime: (playheadTime) => set({ playheadTime }),

  setPlaying: (isPlaying) => set({ isPlaying }),

  addSegment: (segment) =>
    set((state) => {
      if (!state.project) return state;
      return {
        history: [...state.history.slice(-MAX_HISTORY + 1), state.project],
        project: {
          ...state.project,
          segments: [...state.project.segments, segment],
        },
      };
    }),

  deleteSegment: (segmentId) =>
    set((state) => {
      if (!state.project) return state;

      const { segments } = state.project;
      const idx = segments.findIndex((s) => s.id === segmentId);
      if (idx === -1) return state;

      const deleted = segments[idx];
      const left  = idx > 0                  ? segments[idx - 1] : null;
      const right = idx < segments.length - 1 ? segments[idx + 1] : null;

      // Guard: can't delete the only segment
      if (!left && !right) return state;

      // Merge the deleted segment's time range into its neighbors, filling the
      // absorbed region with flat 1x speed.  The helper remaps a curve's
      // normalised points into a sub-range [lo, hi] of the merged segment.
      const remap = (
        points: SpeedCurve['points'],
        lo: number,
        hi: number,
      ): SpeedCurve['points'] =>
        points.map((p) => ({ speed: p.speed, time: lo + p.time * (hi - lo) }));

      let merged: Segment;
      let newSegments: Segment[];

      if (left && right) {
        // Three-way merge: left | deleted(1x) | right → one segment
        const totalDur   = right.endTime   - left.startTime;
        const leftEnd    = (left.endTime   - left.startTime)  / totalDur; // fraction where left ends
        const flatEnd    = (deleted.endTime - left.startTime) / totalDur; // fraction where deleted ends

        const mergedPoints = normalizePoints([
          ...remap(left.curve.points,  0,       leftEnd).slice(0, -1), // drop last (=leftEnd)
          { time: leftEnd, speed: 1 },   // flat-1x starts here
          { time: flatEnd, speed: 1 },   // flat-1x ends here
          ...remap(right.curve.points, flatEnd, 1).slice(1),            // drop first (=flatEnd)
        ]);

        merged = {
          id: left.id,
          startTime: left.startTime,
          endTime: right.endTime,
          curve: { type: left.curve.type, points: mergedPoints },
        };
        newSegments = [
          ...segments.slice(0, idx - 1),
          merged,
          ...segments.slice(idx + 2),
        ];
      } else if (left) {
        // Deleted was last: extend left to cover deleted range with flat 1x
        const totalDur = deleted.endTime - left.startTime;
        const leftEnd  = (left.endTime  - left.startTime) / totalDur;

        const mergedPoints = normalizePoints([
          ...remap(left.curve.points, 0, leftEnd).slice(0, -1),
          { time: leftEnd, speed: 1 },
          { time: 1,       speed: 1 },
        ]);

        merged = {
          id: left.id,
          startTime: left.startTime,
          endTime: deleted.endTime,
          curve: { type: left.curve.type, points: mergedPoints },
        };
        newSegments = [
          ...segments.slice(0, idx - 1),
          merged,
          ...segments.slice(idx + 1),
        ];
      } else {
        // right only: Deleted was first: extend right to cover deleted range with flat 1x.
        // `right` is non-null here: the `!left && !right` guard above already returned early.
        const r = right!;
        const totalDur    = r.endTime   - deleted.startTime;
        const deletedFrac = (deleted.endTime - deleted.startTime) / totalDur;

        const mergedPoints = normalizePoints([
          { time: 0,           speed: 1 },
          { time: deletedFrac, speed: 1 },
          ...remap(r.curve.points, deletedFrac, 1).slice(1),
        ]);

        merged = {
          id: r.id,
          startTime: deleted.startTime,
          endTime: r.endTime,
          curve: { type: r.curve.type, points: mergedPoints },
        };
        newSegments = [
          ...segments.slice(0, idx),
          merged,
          ...segments.slice(idx + 2),
        ];
      }

      // If the playhead was inside the deleted segment, park it at the boundary
      const playheadInDeleted =
        state.playheadTime >= deleted.startTime && state.playheadTime <= deleted.endTime;

      return {
        history: [...state.history.slice(-MAX_HISTORY + 1), state.project],
        project: { ...state.project, segments: newSegments },
        selectedSegmentId:
          state.selectedSegmentId === segmentId ? merged.id : state.selectedSegmentId,
        playheadTime: playheadInDeleted ? deleted.startTime : state.playheadTime,
        isPlaying: playheadInDeleted ? false : state.isPlaying,
      };
    }),

  updateSegmentCurve: (segmentId, curve, continuing = false) =>
    set((state) => {
      if (!state.project) return state;
      return {
        history: continuing ? state.history : [...state.history.slice(-MAX_HISTORY + 1), state.project],
        project: {
          ...state.project,
          segments: state.project.segments.map((segment) =>
            segment.id === segmentId ? { ...segment, curve } : segment
          ),
        },
      };
    }),

  setSection: (start, length) =>
    set((state) => {
      if (!state.project) return state;
      const from = sectionOf(state.project.segments);
      if (!from || from.end <= from.start) return state;
      const to = clampSection(start, length, state.project.file.duration);
      if (Math.abs(to.start - from.start) < 0.001 && Math.abs(to.end - from.end) < 0.001) return state;
      const scale = (to.end - to.start) / (from.end - from.start);
      const move = (time: number) => to.start + (time - from.start) * scale;
      const { segments } = state.project;
      return {
        history: [...state.history.slice(-MAX_HISTORY + 1), state.project],
        project: {
          ...state.project,
          segments: segments.map((segment, index) => ({
            ...segment,
            startTime: move(segment.startTime),
            // Exact end, so rounding can't push the last segment past the source.
            endTime: index === segments.length - 1 ? to.end : move(segment.endTime),
          })),
        },
        playheadTime: to.start,
        isPlaying: false,
      };
    }),

  applyStarterCurve: (curve) =>
    set((state) => {
      if (!state.project) return state;
      const [first, ...rest] = state.project.segments;
      return {
        project: { ...state.project, segments: [{ ...first, curve }, ...rest] },
        starterClipId: state.activeClipId,
      };
    }),
  dismissStarter: () => set({ starterClipId: null }),

  selectSegment: (selectedSegmentId) => set({ selectedSegmentId }),

  setExportProgress: (exportProgress) => set({ exportProgress }),

  setExporting: (isExporting) => set({ isExporting }),

  splitSegment: (segmentId, splitTime) =>
    set((state) => {
      if (!state.project) return state;

      const index = state.project.segments.findIndex((segment) => segment.id === segmentId);
      if (index === -1) return state;

      const segment = state.project.segments[index];
      if (splitTime <= segment.startTime || splitTime >= segment.endTime) return state;

      const duration = segment.endTime - segment.startTime;
      if (duration <= 0) return state;

      const splitRatio = (splitTime - segment.startTime) / duration;
      if (splitRatio <= 0 || splitRatio >= 1) return state;

      const splitSpeed = interpolateSpeed(segment.curve, splitRatio);

      const firstPoints = segment.curve.points
        .filter((point) => point.time < splitRatio)
        .map((point) => ({
          ...point,
          time: splitRatio > 0 ? point.time / splitRatio : 0,
        }))
        .concat({ time: 1, speed: splitSpeed });

      const secondPoints = [{ time: 0, speed: splitSpeed }].concat(
        segment.curve.points
          .filter((point) => point.time > splitRatio)
          .map((point) => ({
            ...point,
            time: (point.time - splitRatio) / (1 - splitRatio),
          }))
      );

      const firstSegment: Segment = {
        id: segment.id,
        startTime: segment.startTime,
        endTime: splitTime,
        curve: {
          type: segment.curve.type,
          points: normalizePoints(firstPoints),
        },
      };

      const secondSegment: Segment = {
        id: `${segment.id}_split_${Date.now()}`,
        startTime: splitTime,
        endTime: segment.endTime,
        curve: {
          type: segment.curve.type,
          points: normalizePoints(secondPoints),
        },
      };

      const segments = [
        ...state.project.segments.slice(0, index),
        firstSegment,
        secondSegment,
        ...state.project.segments.slice(index + 1),
      ];

      return {
        history: [...state.history.slice(-MAX_HISTORY + 1), state.project],
        project: { ...state.project, segments },
        selectedSegmentId: secondSegment.id,
      };
    }),

  undo: () =>
    set((state) => {
      if (state.history.length === 0) return state;

      const previous = state.history[state.history.length - 1];
      // Undoing a section change can leave the playhead outside the section.
      const range = visibleRange(previous.file.duration, previous.segments);
      const outside = state.playheadTime < range.start || state.playheadTime > range.end;
      return {
        project: previous,
        history: state.history.slice(0, -1),
        ...(outside ? { playheadTime: range.start, isPlaying: false } : {}),
      };
    }),

  setMinSpeed: (minSpeed) => set({ minSpeed }),
  setMaxSpeed: (maxSpeed) => set({ maxSpeed }),
  setBlurEnabled: (enabled) => set((s) => ({ blurSettings: { ...s.blurSettings, enabled } })),
  setBlurIntensity: (intensity) => set((s) => ({ blurSettings: { ...s.blurSettings, intensity } })),
  setOpticalFlowEnabled: (enabled) =>
    set((s) => ({ opticalFlowSettings: { ...s.opticalFlowSettings, enabled } })),
  setOpticalFlowQuality: (quality) =>
    set((s) => ({ opticalFlowSettings: { ...s.opticalFlowSettings, quality } })),
  setCropEnabled: (enabled) => set((s) => ({ cropSettings: { ...s.cropSettings, enabled } })),
  setCropPreset: (preset) => set((s) => ({ cropSettings: { ...s.cropSettings, preset } })),
  setColorEnabled: (enabled) => set((s) => ({ colorSettings: { ...s.colorSettings, enabled } })),
  setColorPreset: (preset) => set((s) => ({ colorSettings: { ...s.colorSettings, preset } })),
  setCaptionCues: (captionCues) => set(s=>({captionCues,clips:s.clips.map(c=>c.id===s.activeClipId?{...c,captionCues}:c)})),
  setCaptionEnabled: (enabled) => set(s=>({captionSettings:{enabled},clips:s.clips.map(c=>c.id===s.activeClipId?{...c,captionSettings:{enabled}}:c)})),
  setSoundtrack:(soundtrack)=>set({soundtrack}),
  setAudioOptions: (options) => set(s => ({ audioSettings: { ...s.audioSettings, ...options } })),

  setPreservePitch: (preservePitch) =>
    set((s) => ({ audioSettings: { ...s.audioSettings, preservePitch } })),
  setExportResolution: (exportResolution) => set({ exportResolution }),
  setBeatMarkers: (beatMarkers) => set({ beatMarkers }),
  setUser: (user) =>
    set((state) => {
      if (user === null) {
        // Sign-out / no user: reset all auth-derived state so no Pro state
        // leaks into the next session and no stale quota is shown.
        return {
          user: null,
          isPro: false,
          exportsThisMonth: 0,
          exportsRemaining: 0,
          // Also turn off Pro-only features so they don't stay enabled
          // visually after sign-out.
          blurSettings: { ...state.blurSettings, enabled: false },
          opticalFlowSettings: { ...state.opticalFlowSettings, enabled: false },
          captionSettings: { ...state.captionSettings, enabled: false },
        };
      }
      return { user };
    }),
  setIsPro: (isPro) =>
    set((state) => {
      if (state.isPro && !isPro) {
        // Downgrade: disable Pro-only features to match the new tier.
        return {
          isPro,
          blurSettings: { ...state.blurSettings, enabled: false },
          opticalFlowSettings: { ...state.opticalFlowSettings, enabled: false },
          captionSettings: { ...state.captionSettings, enabled: false },
        };
      }
      return { isPro };
    }),
  setExportCounts: (exportsThisMonth, exportsRemaining) =>
    set({ exportsThisMonth, exportsRemaining }),
  setUpgradeModalOpen: (upgradeModalOpen, source) =>
    set((state) => ({ upgradeModalOpen, upgradeSource: upgradeModalOpen ? source ?? null : state.upgradeSource })),
  setFeedbackPlace: (feedbackPlace) => set({ feedbackPlace }),
  setSectionPickerOpen: (sectionPickerOpen) => set({ sectionPickerOpen }),
  setAuthLoading: (isAuthLoading) => set({ isAuthLoading }),
  setIsDemoProject: (isDemoProject) => set({ isDemoProject }),

  addClipToProject: (file, segments) =>
    set((state) => {
      const initialSegments = segments && segments.length > 0
        ? segments
        : [makeDefaultSegment(file.duration)];
      const id = makeClipId();
      const newClip: Clip = { id, file, segments: initialSegments,settings:clipSettings(state) };
      const clips = [...state.clips, newClip];

      if (!state.project) {
        // First clip in a fresh project — equivalent to setProject().
        return {
          clips,
          activeClipId: id,
          project: { file, segments: initialSegments },
          selectedSegmentId: null,
          playheadTime: firstVisibleTime({ file, segments: initialSegments }),
          isPlaying: false,
          history: [],
        };
      }
      // Appended alongside existing clips — doesn't disturb whichever
      // clip is currently active/being edited.
      return { clips };
    }),

  setActiveClip: (clipId) => set(state=>{
    const clip=state.clips.find(c=>c.id===clipId);if(!clip||clipId===state.activeClipId)return state;
    const clips=state.clips.map(c=>c.id===state.activeClipId?{...c,history:state.history.map(h=>h.segments),captionCues:state.captionCues,captionSettings:state.captionSettings}:c);
    return {...clip.settings,clips,activeClipId:clipId,project:{file:clip.file,segments:clip.segments},selectedSegmentId:null,playheadTime:firstVisibleTime(clip),isPlaying:false,history:(clip.history??[]).map(segments=>({file:clip.file,segments})),captionCues:clip.captionCues??[],captionSettings:clip.captionSettings??{enabled:false}};
  }),

  removeClipFromProject: (clipId) =>
    set((state) => {
      const clips = state.clips.filter((c) => c.id !== clipId);
      if (clipId !== state.activeClipId) return { clips };

      // Removed clip was the active one — fall back to another remaining
      // clip, or clear the project entirely if none are left.
      const next = clips[0] ?? null;
      if (!next) {
        return {
          clips,
          activeClipId: null,
          project: null,
          selectedSegmentId: null,
          history: [],captionCues:[],captionSettings:{enabled:false},isPlaying:false,playheadTime:0,
          isDemoProject: false,
        };
      }
      return {
        clips,
        ...next.settings,
        activeClipId: next.id,
        project: { file: next.file, segments: next.segments },
        selectedSegmentId: null,
        playheadTime: firstVisibleTime(next),
        isPlaying: false,
        history: (next.history??[]).map(segments=>({file:next.file,segments})),
        captionCues:next.captionCues??[],captionSettings:next.captionSettings??{enabled:false},
      };
    }),
}));

function clipSettings(state:ClipSettings):ClipSettings {return {audioSettings:state.audioSettings,blurSettings:state.blurSettings,opticalFlowSettings:state.opticalFlowSettings,cropSettings:state.cropSettings,colorSettings:state.colorSettings};}

const ownEditorMedia=createMediaOwner();
useEditorStore.subscribe(state=>ownEditorMedia([...state.clips.map(c=>c.file.url),state.soundtrack?.url]));

// Mirrors `project` changes (from addSegment/deleteSegment/splitSegment/
// updateSegmentCurve/undo — none of which know about `clips`) back into the
// matching entry in `clips`, so switching away and back to a clip via
// setActiveClip() sees its latest edits. Runs after every store update;
// the reference-equality guards make it a no-op (not an infinite loop) both
// when `project` didn't change and when it's already in sync (e.g. right
// after setProject/setActiveClip/addClipToProject/removeClipFromProject,
// which already set both together themselves).
useEditorStore.subscribe((state, prevState) => {
  const controlsChanged=state.audioSettings!==prevState.audioSettings||state.blurSettings!==prevState.blurSettings||state.opticalFlowSettings!==prevState.opticalFlowSettings||state.cropSettings!==prevState.cropSettings||state.colorSettings!==prevState.colorSettings;
  if (state.project === prevState.project&&!controlsChanged) return;
  if (!state.project || !state.activeClipId) return;

  const idx = state.clips.findIndex((c) => c.id === state.activeClipId);
  if (idx === -1) return;

  const current = state.clips[idx];
  if (current.file === state.project.file && current.segments === state.project.segments&&!controlsChanged) return;

  const clips = [...state.clips];
  clips[idx] = { ...current,settings:clipSettings(state), file: state.project.file, segments: state.project.segments };
  useEditorStore.setState({ clips });
});

// Dev-only test hook — lets an external driver (e.g. the Playwright
// integration test in test/integration/) simulate a signed-in free-tier user
// without real Firebase auth or a running API backend, and without touching
// GUEST_EXPERIMENT.enabled (that flag is reserved for a separate, explicit
// approval per docs/validation/WORKING_AGREEMENT.md §4). Stripped from
// production builds — `import.meta.env.DEV` is statically false there, so
// Vite dead-code-eliminates this whole block.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as unknown as { __rampcutStore?: typeof useEditorStore }).__rampcutStore = useEditorStore;
}

function normalizePoints(points: SpeedCurve['points']): SpeedCurve['points'] {
  const sorted = [...points]
    .sort((a, b) => a.time - b.time)
    .map((point) => ({
      time: Math.max(0, Math.min(1, point.time)),
      speed: point.speed,
    }));

  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  if (!first || first.time > 0) {
    sorted.unshift({
      time: 0,
      speed: first?.speed ?? 1,
    });
  }

  if (!last || last.time < 1) {
    sorted.push({
      time: 1,
      speed: last?.speed ?? 1,
    });
  }

  return sorted;
}
