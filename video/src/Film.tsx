import React from 'react';
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { clamp, CUE, DARK, Grain, s, Vignette } from './kit';
import { AnyAI, Canvas, Hook, Hud, Range, Sign, Tension, Turn, Win, Wipe } from './scenes';

// The theme toggle in the HUD sits bottom right; both theme flips grow out of it.
const TOGGLE = { x: 1838, y: 1022 };

const Finish: React.FC = () => {
  const frame = useCurrentFrame();
  // Light section gets a softer vignette so its edges don't go grey.
  const light = interpolate(frame, [s(CUE.flipLight), s(CUE.flipLight + 0.6), s(CUE.flipDark), s(CUE.flipDark + 0.6)], [0, 1, 1, 0], clamp);
  return (
    <>
      <Vignette o={1 - light * 0.8} />
      <Grain opacity={0.05 - light * 0.02} />
    </>
  );
};

export const Film: React.FC<{ audio?: boolean }> = ({ audio = true }) => (
  <AbsoluteFill style={{ background: DARK.canvas, overflow: 'hidden' }}>
    {audio && <Audio src={staticFile('soundtrack.wav')} />}
    <Win from={0} to={4.05}><Hook /></Win>
    <Win from={4.0} to={10.05}><Tension /></Win>
    <Win from={10.0} to={14.4}><Turn /></Win>
    <Win from={13.7} to={28.9}><Canvas /></Win>
    <Win from={CUE.flipLight} to={34.05}><Wipe at={CUE.flipLight} {...TOGGLE}><Range /></Wipe></Win>
    <Win from={34.0} to={40.4}><AnyAI /></Win>
    <Win from={CUE.flipDark} to={47}><Wipe at={CUE.flipDark} {...TOGGLE}><Sign /></Wipe></Win>
    <Hud />
    <Finish />
  </AbsoluteFill>
);
