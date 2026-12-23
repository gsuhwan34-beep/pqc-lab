export interface Card {
  heading: string;
  big: string;
  sub: string;
  rows: { left: string; right: string; me: boolean }[];
  footer: string;
  map: SVGSVGElement;
}

const INK = '#171717', SUB = '#737373', LINE = '#e5e5e5';

/** The map as it looks on screen, with computed colours written into the markup. */
async function mapImage(svg: SVGSVGElement, width: number): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const from = svg.querySelectorAll<SVGElement>('path,circle');
  copy.querySelectorAll<SVGElement>('path,circle').forEach((el, i) => {
    const s = getComputedStyle(from[i]);
    el.setAttribute('style', `fill:${s.fill};stroke:${s.stroke};stroke-width:${s.strokeWidth};display:${s.display}`);
  });
  const { width: w, height: h } = svg.viewBox.baseVal;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(width * 2));
  copy.setAttribute('height', String((width * 2 * h) / w));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
  const img = new Image();
  img.src = url;
  await img.decode();
  URL.revokeObjectURL(url);
  return img;
}

/** A 1200 x 675 card, the size X shows without cropping. */
export async function drawCard(card: Card): Promise<Blob> {
  const W = 1200, H = 675, S = 2;
  const canvas = document.createElement('canvas');
  canvas.width = W * S;
  canvas.height = H * S;
  const g = canvas.getContext('2d')!;
  g.scale(S, S);
  const font = getComputedStyle(document.body).fontFamily;
  await Promise.all(['400', '500', '600'].map(w => document.fonts.load(`${w} 20px ${font}`)));
  const text = (t: string, x: number, y: number, size: number, weight: number, fill = INK, align: CanvasTextAlign = 'left', max?: number) => {
    g.font = `${weight} ${size}px ${font}`;
    g.fillStyle = fill;
    g.textAlign = align;
    g.fillText(t, x, y, max);
  };

  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);
  text(card.heading, 56, 84, 34, 500, INK, 'left', 1088);
  text(card.big, 52, 214, 124, 600);
  g.font = `600 124px ${font}`;
  text(card.sub, 56 + g.measureText(card.big).width + 18, 212, 28, 400, SUB, 'left', 560);

  const mw = 720;
  const img = await mapImage(card.map, mw);
  g.drawImage(img, 40, 256, mw, (mw * img.height) / img.width);

  card.rows.forEach((r, i) => {
    const y = 268 + i * 58;
    if (r.me) {
      g.fillStyle = INK;
      g.beginPath();
      g.roundRect(792, y, 360, 52, 6);
      g.fill();
    } else {
      g.fillStyle = LINE;
      g.fillRect(792, y + 54, 360, 1);
    }
    const fill = r.me ? '#fff' : INK;
    text(r.right, 1136, y + 34, 22, 600, fill, 'right');
    text(r.left, 808, y + 34, 22, 500, fill, 'left', 250);
  });
  text(card.footer, 56, 642, 17, 400, SUB, 'left', 1088);
  return new Promise((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error('no image'))), 'image/png'));
}

export const xIntent = (text: string, url: string) => `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
