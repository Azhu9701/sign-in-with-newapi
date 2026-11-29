const path = require('node:path');
const { bundle } = require('@remotion/bundler');
const { selectComposition, renderMedia, renderStill } = require('@remotion/renderer');

async function main() {
  const root = path.resolve(__dirname, '..');
  const entry = path.join(root, 'src/index.ts');
  const outDir = path.join(root, 'output');
  const mode = process.argv[2] || 'all';

  console.log('Bundling Remotion project...');
  const serveUrl = await bundle({
    entryPoint: entry,
    publicDir: path.join(root, 'public'),
  });

  if (mode === 'stills' || mode === 'all') {
    const coverComp = await selectComposition({ serveUrl, id: 'siwna-cover' });
    await renderStill({ composition: coverComp, serveUrl, output: path.join(outDir, 'cover.png') });
    console.log('Rendered output/cover.png');
    const videoComp = await selectComposition({ serveUrl, id: 'siwna-promo' });
    for (const [name, frame] of [['still-s01', 120], ['still-s04', 1180], ['still-s07', 2600]]) {
      await renderStill({ composition: videoComp, serveUrl, frame, output: path.join(outDir, `${name}.png`) });
      console.log(`Rendered output/${name}.png`);
    }
  }

  if (mode === 'video' || mode === 'all') {
    const videoComp = await selectComposition({ serveUrl, id: 'siwna-promo' });
    let lastPct = -1;
    await renderMedia({
      composition: videoComp,
      serveUrl,
      codec: 'h264',
      pixelFormat: 'yuv420p',
      audioCodec: 'aac',
      audioBitrate: '192k',
      crf: 18,
      concurrency: 6,
      outputLocation: path.join(outDir, 'siwna-promo-1080p.mp4'),
      onProgress: ({ progress }) => {
        const pct = Math.floor(progress * 100);
        if (pct >= lastPct + 10) {
          lastPct = pct;
          console.log(`Render progress: ${pct}%`);
        }
      },
    });
    console.log('Rendered output/siwna-promo-1080p.mp4');
  }
}

main().catch(err => { console.error(err); process.exit(1); });
