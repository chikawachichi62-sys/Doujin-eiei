import { MangaBubble } from '../types';

function segmentWords(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const SegmenterCtor = (
      Intl as unknown as {
        Segmenter: new (locale: string, opts: { granularity: string }) => {
          segment: (s: string) => Iterable<{ segment: string }>;
        };
      }
    ).Segmenter;
    const segmenter = new SegmenterCtor('th', { granularity: 'word' });
    return Array.from(segmenter.segment(text), (s) => s.segment);
  }
  return text.split(/(\s+)/);
}

function wrapTextToLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const tokens = segmentWords(para);
    let currentLine = '';

    for (const token of tokens) {
      const candidate = currentLine + token;
      if (ctx.measureText(candidate).width <= maxWidth || currentLine === '') {
        currentLine = candidate;
      } else {
        lines.push(currentLine.trim());
        currentLine = token.trimStart();
      }
    }
    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Renders the original manga image with all cleaned speech bubble masks and Thai typeset overlays
 * onto an offscreen canvas at full native resolution, then triggers a PNG download.
 */
export async function exportTypesetMangaPng(
  imageSrc: string,
  bubbles: MangaBubble[],
  referenceStageWidth: number,
  filename = 'komalex-typeset-page.png'
): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('ไม่สามารถโหลดภาพมังงะเพื่อส่งออกได้'));
    el.src = imageSrc;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('เบราว์เซอร์ไม่รองรับการเรนเดอร์ Canvas');

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const scaleFactor = canvas.width / Math.max(320, referenceStageWidth);

  for (const bubble of bubbles) {
    const bx = (bubble.x / 1000) * canvas.width;
    const by = (bubble.y / 1000) * canvas.height;
    const bw = (bubble.width / 1000) * canvas.width;
    const bh = (bubble.height / 1000) * canvas.height;
    const cx = bx + bw / 2;
    const cy = by + bh / 2;
    const st = bubble.style;

    ctx.save();
    ctx.translate(cx, cy);
    if (st.rotation !== 0) {
      ctx.rotate((st.rotation * Math.PI) / 180);
    }

    // 1. Draw mask/cleaning patch
    if (st.shape !== 'none' && st.maskOpacity > 0) {
      ctx.save();
      ctx.globalAlpha = st.maskOpacity;
      ctx.fillStyle = st.backgroundColor;

      if (st.shape === 'oval') {
        ctx.beginPath();
        ctx.ellipse(0, 0, bw / 2, bh / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (st.shape === 'rounded') {
        drawRoundedRect(ctx, -bw / 2, -bh / 2, bw, bh, Math.min(bw, bh) * 0.18);
        ctx.fill();
      } else {
        ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      }
      ctx.restore();
    }

    // 2. Draw typeset text wrapped via Thai word segmentation
    const fontSize = Math.max(10, st.fontSize * scaleFactor);
    const pad = st.padding * scaleFactor;
    const maxTextWidth = Math.max(20, bw - pad * 2);
    const lineHeightPx = fontSize * st.lineHeight;

    ctx.font = `${st.fontStyle} ${st.fontWeight} ${fontSize}px ${st.fontFamily}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = st.textAlign;

    const lines = wrapTextToLines(ctx, bubble.translatedText || '', maxTextWidth);
    const totalHeight = lines.length * lineHeightPx;
    let startY = -totalHeight / 2 + lineHeightPx / 2;

    const anchorX =
      st.textAlign === 'left'
        ? -bw / 2 + pad
        : st.textAlign === 'right'
        ? bw / 2 - pad
        : 0;

    for (const line of lines) {
      if (st.strokeWidth > 0) {
        ctx.lineWidth = st.strokeWidth * scaleFactor * 2;
        ctx.strokeStyle = st.strokeColor;
        ctx.lineJoin = 'round';
        ctx.strokeText(line, anchorX, startY);
      }
      ctx.fillStyle = st.textColor;
      ctx.fillText(line, anchorX, startY);
      startY += lineHeightPx;
    }

    ctx.restore();
  }

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
