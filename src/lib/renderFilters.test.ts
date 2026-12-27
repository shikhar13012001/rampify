import {remapTime} from './curveMath';
import {it,expect} from 'vitest';
import { CURVES } from '@/content/curves.mjs';
import { audioIntervals, buildTimelineFilters, seekInput } from './renderFilters';
import type { EditorProject } from '@/types/editor';
const project:EditorProject={file:{name:'x',url:'blob:x',duration:6,width:640,height:360},segments:[{id:'a',startTime:1,endTime:3,curve:{type:'linear',points:[{time:0,speed:2},{time:1,speed:2}]}},{id:'b',startTime:4,endTime:6,curve:{type:'linear',points:[{time:0,speed:.5},{time:1,speed:.5}]}}]};
it('renders all trimmed segments and a finite silent audio stream',()=>{
 const result=buildTimelineFilters(project,{preservePitch:true},{hasAudio:false});
 expect(result.duration).toBeCloseTo(5);expect(result.graph).toContain('trim=start=1:end=3');expect(result.graph).toContain('trim=start=4:end=6');expect(result.graph).toContain('concat=n=2:v=1:a=1');expect(result.graph).toContain('anullsrc');
});
it('uses piecewise tempo and honors unlocked/muted audio',()=>{
 const p={...project,segments:[{...project.segments[0],curve:{type:'linear' as const,points:[{time:0,speed:.5},{time:1,speed:3}]}}]};
 const locked=buildTimelineFilters(p,{preservePitch:true},{hasAudio:true});
 expect(locked.graph.match(/atempo=/g)!.length).toBeGreaterThan(2);
 const unlocked=buildTimelineFilters(p,{preservePitch:true,lockToSpeed:false},{hasAudio:true});expect(unlocked.graph).not.toContain('atempo=');
 const muted=buildTimelineFilters(p,{preservePitch:true,muteDuringRamp:true},{hasAudio:true});expect(muted.graph).toContain('volume=0');
});

it('does not fragment constant-tempo audio and bounds ramp mapping error',()=>{
 expect(audioIntervals(project.segments[0].curve,30)).toHaveLength(1);
 const curve={type:'linear' as const,points:[{time:0,speed:.1},{time:1,speed:8}]};
 const intervals=audioIntervals(curve,20);
 for(const part of intervals){const start=remapTime(curve,part.t0,20);for(const f of [.1,.25,.5,.75,.9])expect(Math.abs(remapTime(curve,part.t0+(part.t1-part.t0)*f,20)-start-part.outputDuration*f)).toBeLessThan(1/60);}
});

it('does not silently ignore ramp muting when source audio is unlocked',()=>{
 const unlocked=buildTimelineFilters(project,{preservePitch:true,lockToSpeed:false,muteDuringRamp:true},{hasAudio:true});expect(unlocked.graph).toContain('volume=0');
});

it('skips ahead to a late section and leaves clips edited from the start alone',()=>{
 const at=(startTime:number,endTime:number)=>({...project.segments[0],startTime,endTime});
 const early=[at(1.9,5)];expect(seekInput(early,60)).toEqual({args:[],segments:early,duration:60});
 const late=seekInput([at(70.5,80),at(41.25,50)],95);
 expect(late.args).toEqual(['-ss','40']);expect(late.duration).toBe(55);
 expect(late.segments.map(s=>[s.startTime,s.endTime])).toEqual([[30.5,40],[1.25,10]]);
});

it('keeps sound pieces long enough for the tempo filter on smooth curves',()=>{
 for(const {type,points} of CURVES.filter(c=>c.type==='bezier'))for(const length of [3,30]){
  const pieces=audioIntervals({type,points},length);
  expect(pieces.length).toBeLessThan(130);
  expect(pieces[0].t0).toBe(0);expect(pieces.at(-1)!.t1).toBe(length);
  for(let i=1;i<pieces.length;i++)expect(pieces[i].t0).toBe(pieces[i-1].t1);
 }
 const short=buildTimelineFilters({...project,segments:[{...project.segments[0],startTime:0,endTime:1,curve:{type:'linear',points:[{time:0,speed:1},{time:.02,speed:4},{time:1,speed:4}]}}]},{preservePitch:true},{hasAudio:true}).graph.split(';').filter(p=>p.startsWith('[0:a]'));
 expect(short[0]).toContain('asetrate=');expect(short[0]).not.toContain('atempo=');expect(short[1]).toContain('atempo=');
});
