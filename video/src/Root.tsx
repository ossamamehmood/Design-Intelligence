import React from 'react';
import { Composition, Still } from 'remotion';
import { Film } from './Film';

export const Root: React.FC = () => (
  <>
    <Composition id="LaunchFilm" component={Film} durationInFrames={42 * 30} fps={30} width={1920} height={1080} defaultProps={{ audio: true }} />
    <Still id="Poster" component={() => <Film audio={false} />} width={1920} height={1080} />
  </>
);
