export interface SpriteRect {
  x: number;
  y: number;
  w: number;
  h: number;
  ax: number;
  ay: number;
}

export interface AtlasMeta {
  width: number;
  height: number;
  sprites: Record<string, SpriteRect>;
}

export class SpriteAtlas {
  diffuse: HTMLImageElement | null = null;
  emissive: HTMLImageElement | null = null;
  meta: AtlasMeta = { width: 1, height: 1, sprites: {} };
  ready = false;
  private portraitCache = new Map<string, string>();

  async load(): Promise<void> {
    const [metaRes, diffImg, emImg] = await Promise.all([
      fetch('./assets/atlas.json').then((r) => r.json() as Promise<AtlasMeta>),
      loadImage('./assets/atlas.png'),
      loadImage('./assets/atlas-emissive.png'),
    ]);
    this.meta = metaRes;
    this.diffuse = diffImg;
    this.emissive = emImg;
    this.ready = true;
  }

  get(name: string): SpriteRect | undefined {
    return this.meta.sprites[name];
  }

  // Crisp pixel-art portrait data URL cropped directly from atlas.png for UI cards & modals!
  getPortraitUrl(name: string): string {
    if (!this.ready || !this.diffuse) return '';
    const cached = this.portraitCache.get(name);
    if (cached) return cached;
    const r = this.meta.sprites[name];
    if (!r) return '';
    const cv = document.createElement('canvas');
    cv.width = r.w;
    cv.height = r.h;
    const ctx = cv.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.diffuse, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    const url = cv.toDataURL('image/png');
    this.portraitCache.set(name, url);
    return url;
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}
