import React from 'react';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { C, Grain, Vignette } from './kit';
import { AnyAI, Check, Direct, Hook, Hud, Range, Sign, Tension, Think, Win } from './scenes';

export const Film: React.FC<{ audio?: boolean }> = ({ audio = true }) => (
  <AbsoluteFill style={{ background: C.ink, overflow: 'hidden' }}>
    {audio && <Audio src={staticFile('soundtrack.wav')} />}
    <Win from={0} to={3.1}><Hook /></Win>
    <Win from={3.0} to={10.05}><Tension /></Win>
    <Win from={10.0} to={12.62}><Think /></Win>
    <Win from={12.42} to={17.45}><Direct /></Win>
    <Win from={17.28} to={22.56}><Check /></Win>
    <Win from={22.5} to={26.36}><Range /></Win>
    <Win from={26.3} to={34.02}><AnyAI /></Win>
    <Win from={33.98} to={42}><Sign /></Win>
    <Hud />
    <Vignette />
    <Grain />
  </AbsoluteFill>
);
