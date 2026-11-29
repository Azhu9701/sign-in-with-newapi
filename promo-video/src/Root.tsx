import React from 'react';
import { Composition } from 'remotion';
import timelineJson from './data/timeline.json';
import { SiwnaPromoVideo } from './Video';
import { SiwnaCover } from './Cover';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="siwna-promo"
      component={SiwnaPromoVideo}
      durationInFrames={timelineJson.totalFrames}
      fps={timelineJson.fps}
      width={1920}
      height={1080}
    />
    <Composition
      id="siwna-cover"
      component={SiwnaCover}
      durationInFrames={1}
      fps={30}
      width={1920}
      height={1080}
    />
  </>
);
