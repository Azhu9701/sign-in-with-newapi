import React from 'react';
import { interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Kicker, PaperCard, PhoneFrame, Pop, SiwnaMark, rise } from './fx';
import { C, FONT, MONO } from './theme';

export interface SceneItem {
  id: string;
  label: string;
  index: string;
  kind: string;
  caption?: string;
  narration: string;
  data: Record<string, any>;
}

const Big: React.FC<{ children: React.ReactNode; size?: number; color?: string; weight?: number; style?: React.CSSProperties }> = ({
  children, size = 86, color = C.white, weight = 700, style,
}) => (
  <div style={{ fontFamily: FONT, fontSize: size, fontWeight: weight, color, lineHeight: 1.14, letterSpacing: -1, ...style }}>{children}</div>
);

export const SceneRenderer: React.FC<{ scene: SceneItem; duration: number }> = ({ scene, duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const d = scene.data;

  if (scene.kind === 'hook') {
    const strike = interpolate(frame, [duration * 0.42, duration * 0.62], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const bubbles: Array<{ text: string; x: number; y: number; r: number; d: number }> = d.bubbles || [];
    return (
      <>
        <div style={{ position: 'absolute', left: 112, top: 215, maxWidth: 1050 }}>
          <div style={{ ...rise(frame, 0, 18), fontSize: 28, color: C.accent, fontFamily: MONO, letterSpacing: 4 }}>{d.kicker}</div>
          <div style={{ marginTop: 22 }}>
            <Big size={86}>{d.titleTop}</Big>
            <div style={{ marginTop: 10 }}><Big size={82}>{d.titleMain}</Big></div>
          </div>
          <div style={{ ...rise(frame, 18, 20), marginTop: 32, display: 'inline-flex', alignItems: 'center', gap: 18, padding: '16px 28px', borderRadius: 16, background: C.panel2, border: `1px solid ${C.red}55` }}>
            <span style={{ fontFamily: MONO, fontSize: 30, color: C.red, letterSpacing: 2 }}>{d.maskedKey}</span>
            <span style={{ fontSize: 20, color: C.muted }}>已打码 · 别再手动搬运</span>
          </div>
          <div style={{ ...rise(frame, 36, 22), marginTop: 30, position: 'relative', display: 'inline-block', fontSize: 32, color: '#C9D8D1' }}>
            {d.strikeLine}
            <div style={{ position: 'absolute', left: -8, right: -8, top: '52%', height: 8, background: C.red, transform: `scaleX(${strike}) rotate(-1deg)`, transformOrigin: 'left center', borderRadius: 6, boxShadow: `0 0 22px ${C.red}66` }} />
          </div>
          <div style={{ ...rise(frame, 55, 22), marginTop: 28, display: 'flex', alignItems: 'center', gap: 18, color: C.accent, fontSize: 30 }}>
            <span style={{ width: 54, height: 2, background: C.accent }} />
            {d.punch}
          </div>
        </div>
        {bubbles.map((b, i) => (
          <Pop key={i} delay={b.d} style={{ position: 'absolute', left: b.x, top: b.y }}>
            <div style={{ transform: `rotate(${b.r}deg)`, background: C.panel2, border: `1px solid ${C.line}`, color: '#C9D8D1', padding: '18px 28px', borderRadius: 999, fontSize: 25, boxShadow: '0 20px 50px rgba(0,0,0,0.35)' }}>
              {b.text}
            </div>
          </Pop>
        ))}
      </>
    );
  }

  if (scene.kind === 'siwc_gaps') {
    const cards: Array<{ tag: string; title: string; desc: string }> = d.cards || [];
    return (
      <div style={{ position: 'absolute', left: 112, right: 112, top: 180 }}>
        <Kicker color={C.red}>{d.kicker}</Kicker>
        <Big size={72} style={{ marginTop: 24 }}>{d.headline}</Big>
        <div style={{ display: 'flex', gap: 28, marginTop: 48 }}>
          {cards.map((c, i) => (
            <Pop key={c.tag} delay={16 + i * 24} style={{ flex: 1 }}>
              <div style={{ padding: '36px 32px', borderRadius: 24, background: C.panel, border: `1px solid ${C.red}44`, minHeight: 280, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ fontFamily: MONO, fontSize: 18, color: C.red, letterSpacing: 2 }}>{c.tag}</div>
                <div style={{ fontSize: 40, fontWeight: 700, color: C.white }}>{c.title}</div>
                <div style={{ fontSize: 26, color: C.muted, lineHeight: 1.5 }}>{c.desc}</div>
              </div>
            </Pop>
          ))}
        </div>
      </div>
    );
  }

  if (scene.kind === 'reveal') {
    const btnPop = spring({ frame: Math.max(0, frame - 20), fps, config: { damping: 14, stiffness: 130 } });
    return (
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', paddingBottom: 70 }}>
        <div style={{ ...rise(frame, 0, 20), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
          <SiwnaMark size={86} color={C.accent} glow />
          <Kicker color={C.accent}>{d.kicker}</Kicker>
          <Big size={102} color={C.white}>{d.title}</Big>
          <div style={{ fontSize: 32, color: C.muted }}>{d.tagline}</div>
          <div style={{
            marginTop: 14, padding: '22px 46px', borderRadius: 999,
            background: C.accent, color: C.ink, fontSize: 32, fontWeight: 800,
            boxShadow: `0 18px 55px ${C.accent}44`, transform: `scale(${btnPop})`, opacity: btnPop,
          }}>
            ⚡ {d.buttonText}
          </div>
        </div>
      </div>
    );
  }

  if (scene.kind === 'compare') {
    const rows: Array<{ dim: string; siwc: string; siwna: string }> = d.rows || [];
    return (
      <div style={{ position: 'absolute', left: 112, right: 112, top: 165 }}>
        <Kicker color={C.accent}>{d.kicker}</Kicker>
        <Big size={64} style={{ marginTop: 18, marginBottom: 34 }}>{d.headline}</Big>
        <PaperCard style={{ padding: '12px 36px 20px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '210px 1fr 1.25fr', padding: '20px 12px', borderBottom: '2px solid rgba(18,23,21,0.12)', fontSize: 22, fontWeight: 700, color: '#4B5B54' }}>
            <div>核心维度</div>
            <div style={{ color: '#C24135' }}>OpenAI SIWC</div>
            <div style={{ color: '#0B7A5C' }}>Sign in with New API (SIWNA)</div>
          </div>
          {rows.map((r, i) => (
            <div key={r.dim} style={{
              ...rise(frame, 12 + i * 24, 18, 22),
              display: 'grid', gridTemplateColumns: '210px 1fr 1.25fr', padding: '22px 12px',
              borderBottom: i < rows.length - 1 ? '1px solid rgba(18,23,21,0.09)' : 'none',
              fontSize: 27, alignItems: 'center',
            }}>
              <div style={{ fontWeight: 800, color: C.ink }}>{r.dim}</div>
              <div style={{ color: '#9F3A31' }}>✕ {r.siwc}</div>
              <div style={{ color: '#0B7A5C', fontWeight: 800 }}>✓ {r.siwna}</div>
            </div>
          ))}
        </PaperCard>
      </div>
    );
  }

  if (scene.kind === 'flow') {
    const steps: Array<{ num: string; title: string; desc: string }> = d.steps || [];
    return (
      <div style={{ position: 'absolute', left: 112, right: 112, top: 180 }}>
        <Kicker color={C.warm}>{d.kicker}</Kicker>
        <Big size={68} style={{ marginTop: 20, marginBottom: 44 }}>{d.headline}</Big>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 24 }}>
          {steps.map((st, i) => (
            <Pop key={st.num} delay={10 + i * 22}>
              <div style={{ padding: '32px 26px', borderRadius: 24, background: C.panel, border: `1px solid ${C.accentLine}`, minHeight: 270, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ fontFamily: MONO, fontSize: 20, color: C.accent, fontWeight: 700 }}>STEP {st.num}</div>
                <div style={{ fontSize: 34, fontWeight: 700, color: C.white }}>{st.title}</div>
                <div style={{ fontSize: 21, color: C.muted, lineHeight: 1.5, fontFamily: MONO }}>{st.desc}</div>
              </div>
            </Pop>
          ))}
        </div>
      </div>
    );
  }

  if (scene.kind === 'platforms') {
    const items: Array<{ name: string; via: string }> = d.items || [];
    const sdks: string[] = d.sdks || [];
    return (
      <div style={{ position: 'absolute', left: 112, right: 112, top: 165 }}>
        <Kicker color={C.accent}>{d.kicker}</Kicker>
        <Big size={64} style={{ marginTop: 18, marginBottom: 34 }}>{d.headline}</Big>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 18 }}>
          {items.map((it, i) => (
            <Pop key={it.name} delay={8 + i * 10}>
              <div style={{ padding: '24px 22px', borderRadius: 20, background: C.panel, border: `1px solid ${C.line}` }}>
                <div style={{ fontSize: 25, fontWeight: 700, color: C.white }}>{it.name}</div>
                <div style={{ fontSize: 18, color: C.accent, fontFamily: MONO, marginTop: 8 }}>{it.via}</div>
              </div>
            </Pop>
          ))}
          <Pop delay={80}>
            <PaperCard style={{ padding: '22px 22px', height: '100%', boxSizing: 'border-box' }}>
              <div style={{ fontSize: 23, fontWeight: 800, color: '#0B7A5C' }}>零依赖双 SDK</div>
              {sdks.map(sdk => (
                <div key={sdk} style={{ fontSize: 17, color: C.ink, fontFamily: MONO, marginTop: 8 }}>• {sdk}</div>
              ))}
            </PaperCard>
          </Pop>
        </div>
      </div>
    );
  }

  if (scene.kind === 'demo') {
    const lines: string[] = d.lines || [];
    return (
      <>
        <div style={{ position: 'absolute', left: 100, top: 165, width: 930 }}>
          <Kicker color={C.accent}>{d.kicker}</Kicker>
          <Big size={58} style={{ marginTop: 18, marginBottom: 28 }}>{d.headline}</Big>
          <div style={{ borderRadius: 22, overflow: 'hidden', background: C.panel, border: `1px solid ${C.accentLine}`, boxShadow: '0 24px 60px rgba(0,0,0,0.45)' }}>
            <div style={{ padding: '12px 20px', background: C.panel2, display: 'flex', gap: 9, alignItems: 'center' }}>
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: C.red }} />
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: C.warm }} />
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: C.accent }} />
              <span style={{ marginLeft: 10, fontFamily: MONO, fontSize: 16, color: C.muted }}>terminal — siwna-cli</span>
            </div>
            <div style={{ padding: '24px 28px', fontFamily: MONO, fontSize: 19, lineHeight: 1.85 }}>
              <div style={{ color: C.accent, fontWeight: 700 }}>$ {d.command}</div>
              <div style={{ height: 10 }} />
              {lines.map((line, i) => {
                const show = interpolate(frame, [24 + i * 28, 36 + i * 28], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
                return <div key={i} style={{ color: '#D8EFE5', opacity: show }}>{line}</div>;
              })}
            </div>
          </div>
        </div>
        <Pop delay={14} style={{ position: 'absolute', right: 410, top: 175 }}>
          <PhoneFrame src={staticFile('assets/qs668-entry.jpeg')} width={305} style={{ transform: 'rotate(-3deg)' }} />
        </Pop>
        <Pop delay={32} style={{ position: 'absolute', right: 92, top: 205 }}>
          <PhoneFrame src={staticFile('assets/qs668-auth.jpeg')} width={305} style={{ transform: 'rotate(3deg)' }} />
        </Pop>
      </>
    );
  }

  // cta
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', paddingBottom: 70 }}>
      <div style={{ ...rise(frame, 0, 20), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
        <Kicker color={C.accent}>{d.kicker}</Kicker>
        <Big size={84}>{d.headline}</Big>
        <PaperCard style={{ padding: '24px 48px', marginTop: 8 }}>
          <div style={{ fontFamily: MONO, fontSize: 34, fontWeight: 800, color: C.ink }}>{d.repo}</div>
        </PaperCard>
        <div style={{ fontSize: 28, color: C.muted }}>{d.site}</div>
        <div style={{ fontSize: 32, fontWeight: 700, color: C.warm, marginTop: 6 }}>{d.cta}</div>
      </div>
    </div>
  );
};
