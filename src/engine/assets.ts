/**
 * Image loader for the pre-generated illustrations in public/assets. Paths go
 * through BASE_URL so the game works at the site root and under a sub-path.
 */

export const ASSET_NAMES = [
  'title-key-art.jpg',
  'world-map-bg.jpg',
  'sky-rooftops-bg.jpg',
  'windmill-aqueduct-bg.jpg',
  'storm-belltower-bg.jpg',
  'airship-boss-bg.jpg',
  'victory-card.jpg',
  'kitsune-portrait.jpg',
  'postmaster-portrait.jpg',
  'conductor-portrait.jpg',
] as const;

export type AssetName = (typeof ASSET_NAMES)[number];

export function assetUrl(name: string): string {
  return `${import.meta.env.BASE_URL}assets/${name}`;
}

export class AssetStore {
  private images = new Map<string, HTMLImageElement>();
  private failed = new Set<string>();

  get(name: string): HTMLImageElement | undefined {
    return this.images.get(name);
  }

  has(name: string): boolean {
    return this.images.has(name);
  }

  failedNames(): string[] {
    return [...this.failed];
  }

  load(name: string): Promise<void> {
    if (this.images.has(name)) return Promise.resolve();
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        this.images.set(name, img);
        resolve();
      };
      img.onerror = () => {
        this.failed.add(name);
        resolve();
      };
      img.src = assetUrl(name);
    });
  }

  async loadAll(names: readonly string[] = ASSET_NAMES): Promise<void> {
    await Promise.all(names.map((name) => this.load(name)));
  }
}
