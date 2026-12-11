/** Shrinks a photo in the browser to a small JPEG data URL. It is kept on this device only. */
export async function compressImage(file: File, maxSide = 560, quality = 0.62): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Pick a photo (JPG or PNG).');
  if (file.size > 12 * 1024 * 1024) throw new Error('That photo is too big. Pick one under 12 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('We could not read that photo.')); i.src = url; });
    const k = Math.min(1, maxSide / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality);
  } finally { URL.revokeObjectURL(url); }
}
