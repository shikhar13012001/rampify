import { useRef, useState } from 'react';
import { useEditorStore } from '@/store/editorStore';
import {readVideoMetadata} from '@/lib/videoMetadata';
import { keptSeconds, needsSection, sectionOf } from '@/lib/clipSection';
import { trackClipRejected } from '@/lib/clipEvents';
import { formatTime } from '@/features/preview/formatTime';

/**
 * Multi-clip strip (v1) — lists every clip in the project as a tab, lets the
 * user switch which one `project` mirrors (editorStore.ts's
 * `setActiveClip`), add another, or remove one. Deliberately NOT a unified
 * continuous multi-lane timeline: switching clips is an explicit tab click
 * rather than a continuous scrub across clip boundaries. This sidesteps the
 * two hardest sub-problems of a real multi-clip timeline (global-to-local
 * coordinate mapping on one shared axis, and gapless cross-clip preview
 * playback) at the cost of a less fluid UX — a deliberate, disclosed
 * simplification, not an oversight. See docs/validation/STATUS.md.
 *
 * Renders nothing when there's only one clip and no project loaded yet, so
 * it stays invisible for every existing single-clip session.
 */
export function ClipTabs() {
  const clips             = useEditorStore(s => s.clips);
  const activeClipId      = useEditorStore(s => s.activeClipId);
  const project            = useEditorStore(s => s.project);
  const setActiveClip      = useEditorStore(s => s.setActiveClip);
  const addClipToProject   = useEditorStore(s => s.addClipToProject);
  const removeClipFromProject = useEditorStore(s => s.removeClipFromProject);
  const setSectionPickerOpen = useEditorStore(s => s.setSectionPickerOpen);

  const [loadError,setLoadError]=useState('');
  const exporting=useEditorStore(s=>s.isExporting);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!project && clips.length === 0) return null;

  const handleAddFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file=e.target.files?.[0];e.target.value='';if(!file)return;
    if(clips.length>=10){setLoadError('Use up to ten clips per project.');return;}
    try{
      const metadata=await readVideoMetadata(file);addClipToProject(metadata);setLoadError('');
      if(needsSection(metadata.duration)){
        // The picker works on the active clip, so switch to the one just added.
        const added=useEditorStore.getState().clips.find(c=>c.file.url===metadata.url);
        if(added){setActiveClip(added.id);setSectionPickerOpen(true);}
      }
    }catch(error){
      trackClipRejected(file,error,'add_clip');
      setLoadError(error instanceof Error?error.message:'Could not load this clip.');
    }
  };
  const activeSection=project&&needsSection(project.file.duration)?sectionOf(project.segments):null;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '6px 16px',
        overflowX: 'auto',
        borderBottom: '1px solid var(--color-border-subtle)',
        backgroundColor: 'var(--color-curve-bg)',
      }}
    >
      {loadError&&<span role="status" style={{fontSize:11}}>{loadError}</span>}
      {clips.map((clip, i) => {
        const active = clip.id === activeClipId;
        return (
          <div
            key={clip.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              flexShrink: 0,
              padding: '4px 8px',
              borderRadius: 7,
              border: `1px solid ${active ? 'rgba(184,164,237,0.45)' : 'var(--color-border)'}`,
              background: active ? 'rgba(184,164,237,0.14)' : 'transparent',
              cursor: 'pointer',
            }}
            onClick={() => !active && setActiveClip(clip.id)}
            title={clip.file.name}
          >
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: active ? '#b8a4ed' : 'var(--color-text-subtle)',
                fontFamily: 'var(--font-mono)',
              }}
            >
              {i + 1}
            </span>
            <span
              style={{
                fontSize: 11,
                fontWeight: active ? 600 : 500,
                color: active ? '#4a4a4a' : 'var(--color-text-muted)',
                maxWidth: 120,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {clip.file.name}
            </span>
            <span style={{ fontSize: 10, color: 'var(--color-text-subtle)', fontFamily: 'var(--font-mono)' }}>
              {formatTime(keptSeconds(clip.segments))}
            </span>
            {clips.length > 1 && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); removeClipFromProject(clip.id); }}
                aria-label={`Remove ${clip.file.name}`}
                style={{
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  color: 'var(--color-text-subtle)',
                  fontSize: 12,
                  padding: '0 2px',
                  lineHeight: 1,
                }}
              >
                ✕
              </button>
            )}
          </div>
        );
      })}

      {activeSection && (
        <button
          type="button"
          className="section-button"
          disabled={exporting || !project?.file.url}
          onClick={() => setSectionPickerOpen(true)}
        >
          Change section ({formatTime(activeSection.start)} to {formatTime(activeSection.end)})
        </button>
      )}

      <button
        type="button"
        disabled={exporting}
        onClick={() => fileRef.current?.click()}
        style={{
          flexShrink: 0,
          padding: '5px 10px',
          borderRadius: 7,
          border: '1px dashed var(--color-border-strong)',
          background: 'transparent',
          color: 'var(--color-text-muted)',
          fontSize: 11,
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        + Add clip
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="video/*"
        onChange={handleAddFile}
        style={{ display: 'none' }}
        aria-label="Add another clip to this project"
      />

      {clips.length > 1 && (
        <span style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--color-text-subtle)', flexShrink: 0 }}>
          Exports stitched in order, each with its own curve
        </span>
      )}
    </div>
  );
}
