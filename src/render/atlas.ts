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
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}
