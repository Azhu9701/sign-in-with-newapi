import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import scenesJson from './data/scenes.json';
import timelineJson from './data/timeline.json';
import { SceneShell } from './fx';
import { SceneItem, SceneRenderer } from './kinds';

const OVERLAP = 10;

const SceneFrame: React.FC<{
  scene: SceneItem;
  duration: number;
  speechFrames: number;
  index: number;
  total: number;
  startFrame: number;
  totalFrames: number;
}> = ({ scene, duration, speechFrames, index, total, startFrame, totalFrames }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, OVERLAP, duration - OVERLAP, duration], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ opacity }}>
      <SceneShell narration={scene.narration} speechFrames={speechFrames} index={index} total={total} globalProgress={(startFrame + frame) / totalFrames}>
        <SceneRenderer scene={scene} duration={duration} />
      </SceneShell>
    </AbsoluteFill>
  );
};

export const SiwnaPromoVideo: React.FC = () => {
  const scenes = scenesJson.scenes as SceneItem[];
  const tl = timelineJson;
  return (
    <AbsoluteFill>
      <Audio src={staticFile('master.mp3')} />
      {tl.scenes.map((slot, idx) => {
        const sc = scenes[idx];
        const speechFrames = Math.round(slot.speechSeconds * tl.fps);
        return (
          <Sequence key={sc.id} from={slot.startFrame} durationInFrames={slot.durationFrames}>
            <SceneFrame scene={sc} duration={slot.durationFrames} speechFrames={speechFrames} index={idx + 1} total={scenes.length} startFrame={slot.startFrame} totalFrames={tl.totalFrames} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
