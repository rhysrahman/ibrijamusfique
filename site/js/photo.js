/* Phones take very large photos: shrink them here before sending. Redrawing also drops the location a phone hides in a photo. */
export const shrink = async (file, max = 1800) => {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { throw new Error(`"${file.name}" could not be opened. Please use a JPEG or PNG photo.`); }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return { blob: await new Promise(r => c.toBlob(r, 'image/jpeg', 0.86)), w: c.width, h: c.height };
};
