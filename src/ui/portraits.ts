import type { SpeakerId } from '../content/story';

const PORTRAIT_MAP: Partial<Record<SpeakerId, string>> = {
  sera: './portraits/sera.webp',
  orin: './portraits/orin.webp',
  maren: './portraits/maren.webp',
  pippin: './portraits/pippin.webp',
  lyra: './portraits/lyra.webp',
  archon: './portraits/archon.webp',
};

export function getSpeakerPortraitSvg(id: SpeakerId): string {
  const src = PORTRAIT_MAP[id];
  if (src) {
    return `<img src="${src}" alt="${id}" class="portrait-img" loading="eager" decoding="async" />`;
  }
  return `<svg viewBox="0 0 80 80" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="12" fill="#132036"/>
    <polygon points="40,14 62,58 40,48 18,58" fill="#3be8ff"/>
  </svg>`;
}
