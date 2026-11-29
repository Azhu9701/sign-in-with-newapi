import React from 'react';
import { AbsoluteFill, staticFile } from 'remotion';
import { Grain, Kicker, PaperCard, PhoneFrame, SiwnaMark } from './fx';
import { C, FONT, MONO } from './theme';

export const SiwnaCover: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(1200px 700px at 15% -10%, #14211C 0%, ${C.bg} 55%, #070B0A 100%)`, fontFamily: FONT, color: C.white, overflow: 'hidden' }}>
    <Grain />
    <div style={{ position: 'absolute', left: 96, top: 82, maxWidth: 1120, display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <SiwnaMark size={46} color={C.accent} glow />
        <Kicker color={C.accent}>OPEN SOURCE · MIT · v0.1.0</Kicker>
      </div>
      <div style={{ fontSize: 52, fontWeight: 800, color: C.warm, marginTop: 18 }}>告别手动复制 sk-•••• 密钥！</div>
      <div style={{ fontSize: 108, fontWeight: 900, lineHeight: 1.05, letterSpacing: -2, color: C.white }}>Sign in with New API</div>
      <div style={{ fontSize: 36, color: '#D8E7E0', fontWeight: 600 }}>
        对标 OpenAI SIWC · 零阉割 · 透明电表 · 7 端全适配
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 22, marginTop: 22 }}>
        <PaperCard style={{ padding: '16px 32px' }}>
          <span style={{ fontSize: 28, fontWeight: 800, color: C.ink }}>⚡ 开源规范 + TS / Python 零依赖 SDK</span>
        </PaperCard>
        <div style={{ fontFamily: MONO, fontSize: 22, color: C.muted }}>ai.caileme.top 参考站已上线</div>
      </div>
    </div>
    <div style={{ position: 'absolute', right: 110, top: 170 }}>
      <PhoneFrame src={staticFile('assets/qs668-auth.jpeg')} width={390} style={{ transform: 'rotate(4deg)' }} />
    </div>
  </AbsoluteFill>
);
