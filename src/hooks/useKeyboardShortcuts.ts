import { useEffect } from 'react';
import { useEditorStore } from '@/store/editorStore';
import { visibleRange } from '@/lib/clipSection';

/** True when a key press belongs to the focused control or an open dialog.
 *  Space on a button is ignored only for keyboard focus, so clicking a preset
 *  and then pressing Space still plays the clip. */
export function ignoresShortcut(target: HTMLElement, code: string, dialogOpen: boolean): boolean {
  if (dialogOpen || target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return true;
  if (code !== 'Space' && code !== 'Enter') return false;
  const pressable = /^(BUTTON|A|SUMMARY)$/.test(target.tagName) || target.getAttribute('role') === 'button';
  return pressable && target.matches(':focus-visible');
}

export function useKeyboardShortcuts() {
  const isPlaying       = useEditorStore((s) => s.isPlaying);
  const isExporting     = useEditorStore((s) => s.isExporting);
  const playheadTime    = useEditorStore((s) => s.playheadTime);
  const project         = useEditorStore((s) => s.project);
  const selectedId      = useEditorStore((s) => s.selectedSegmentId);
  const setPlaying      = useEditorStore((s) => s.setPlaying);
  const setPlayheadTime = useEditorStore((s) => s.setPlayheadTime);
  const splitSegment    = useEditorStore((s) => s.splitSegment);
  const deleteSegment   = useEditorStore((s) => s.deleteSegment);
  const undo            = useEditorStore((s) => s.undo);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (ignoresShortcut(e.target as HTMLElement, e.code, !!document.querySelector('[aria-modal="true"]'))) return;

      // Ctrl+Z — undo
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        undo();
        return;
      }

      // Ctrl+E — export
      if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault();
        if (!isExporting) {
          window.dispatchEvent(new CustomEvent('rampcut:export'));
        }
        return;
      }

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          setPlaying(!isPlaying);
          break;

        case 'ArrowLeft':
          e.preventDefault();
          setPlayheadTime(Math.max(project ? visibleRange(project.file.duration, project.segments).start : 0, playheadTime - (e.shiftKey ? 5 : 1)));
          break;

        case 'ArrowRight': {
          const dur = project ? visibleRange(project.file.duration, project.segments).end : Infinity;
          e.preventDefault();
          setPlayheadTime(Math.min(dur, playheadTime + (e.shiftKey ? 5 : 1)));
          break;
        }

        case 'KeyS':
          if (!project) break;
          {
            const seg = project.segments.find(
              (s) => playheadTime > s.startTime + 0.05 && playheadTime < s.endTime - 0.05
            );
            if (seg) splitSegment(seg.id, playheadTime);
          }
          break;

        case 'Delete':
        case 'Backspace':
          if (selectedId && project && project.segments.length > 1) {
            deleteSegment(selectedId);
          }
          break;
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    isPlaying, playheadTime, project, selectedId,
    isExporting,
    setPlaying, setPlayheadTime, splitSegment, deleteSegment, undo,
  ]);
}
