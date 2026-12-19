/**
 * 画像ファイルを、画素の並びにする。ブラウザの中だけで読み、どこにも送らない。
 */

/** 縮めたあとの長い辺。色を拾うだけなので、細部は要らない（小さいほど速い） */
const MAX_SIDE = 96;

/** canvas に描ける形に読み込んだ画像。使い終わったら release を呼ぶ。 */
interface Loaded {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

/** img 要素で読む。SVG のように、createImageBitmap では読めない形式がある（Chrome）。 */
async function loadWithElement(file: Blob): Promise<Loaded> {
  const url = URL.createObjectURL(file);
  const release = (): void => URL.revokeObjectURL(url);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch (error) {
    release();
    throw error;
  }
  return { source: image, width: image.naturalWidth, height: image.naturalHeight, release };
}

async function load(file: Blob): Promise<Loaded> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return loadWithElement(file);
  }
  return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
}

/**
 * 画像を縮めて、画素（赤・緑・青・不透明度の並び）を返す。画像として読めなければ、例外を投げる。
 */
export async function readPixels(file: Blob): Promise<Uint8ClampedArray> {
  const image = await load(file);
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height, 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('canvas に描けない');
    context.drawImage(image.source, 0, 0, canvas.width, canvas.height);
    return context.getImageData(0, 0, canvas.width, canvas.height).data;
  } finally {
    image.release();
  }
}
