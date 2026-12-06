// Keep the server's limits; reduce large photos before they enter the draft.
const targetBytes = 2 * 1024 * 1024;
const maxBytes = 10 * 1024 * 1024;
const maxEdge = 2400;
export const journalPhotoAccept = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';

async function imageType(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if ([137,80,78,71,13,10,26,10].every((byte, i) => bytes[i] === byte)) return 'image/png';
  if (String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The image could not be opened.'));
    image.src = url;
  });
}

function encode(canvas, type, quality) {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

async function preparePhoto(file) {
  const type = await imageType(file);
  if (!type) throw new Error(`"${file.name}" is not a supported JPEG, PNG or WebP image.`);
  // Some operating systems report an empty or incorrect MIME type.
  const original = file.type === type ? file : new File([file], file.name, { type, lastModified: file.lastModified });
  if (original.size <= targetBytes) return original;

  const url = URL.createObjectURL(original);
  const canvas = document.createElement('canvas');
  try {
    const image = await loadImage(url);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image compression is unavailable in this browser.');
    const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
    const outputType = type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
    let best = null;
    // Try a few quality levels before reducing resolution further.
    for (let pass = 0; pass < 5; pass++) {
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale * 0.75 ** pass));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale * 0.75 ** pass));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.85, 0.7, 0.55]) {
        const blob = await encode(canvas, outputType, quality);
        if (!blob?.size || !['image/jpeg','image/png','image/webp'].includes(blob.type)) continue;
        if (!best || blob.size < best.size) best = blob;
        if (blob.size <= targetBytes) break;
      }
      if (best && best.size <= targetBytes) break;
    }
    if (!best || best.size > maxBytes) throw new Error('The compressed photo still exceeds 10 MB.');
    const extension = best.type === 'image/jpeg' ? 'jpg' : best.type === 'image/webp' ? 'webp' : 'png';
    const name = original.name.replace(/\.[^.]+$/, '') + '.' + extension;
    return new File([best], name, { type: best.type, lastModified: original.lastModified });
  } catch (error) {
    throw new Error(`Could not compress "${file.name}": ${error.message}`);
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = canvas.height = 0;
  }
}

export async function prepareJournalPhotos(files) {
  if (files.length > 10) throw new Error('Choose up to 10 photos at a time.');
  // Process one image at a time to avoid decoding many large images in memory.
  const prepared = [];
  for (const file of files) prepared.push(await preparePhoto(file));
  return prepared;
}
