import { validatePhotoPayload } from './coachEngine';

export interface PhotoAttachment {
  label: string;
  dataUrl: string;
  base64: string;
  mimeType: string;
}

export async function readAndCompressImage(
  file: File,
  label: string
): Promise<{ ok: true; photo: PhotoAttachment } | { ok: false; error: string }> {
  const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (!allowed.has(file.type)) {
    return { ok: false, error: 'Please upload a JPEG, PNG, or WebP image.' };
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });

  if (file.size > 650_000) {
    try {
      const compressed = await new Promise<string>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1080;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas unavailable'));
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = () => reject(new Error('Image decode failed'));
        img.src = rawDataUrl;
      });
      const base64 = compressed.slice(compressed.indexOf(',') + 1);
      const check = validatePhotoPayload('image/jpeg', base64);
      if (check.ok) {
        return {
          ok: true,
          photo: { label, dataUrl: compressed, base64, mimeType: 'image/jpeg' },
        };
      }
    } catch {
      // Fall back to original payload below
    }
  }

  const commaIdx = rawDataUrl.indexOf(',');
  if (commaIdx === -1) {
    return { ok: false, error: 'Invalid image data.' };
  }
  const base64 = rawDataUrl.slice(commaIdx + 1);
  const check = validatePhotoPayload(file.type, base64);
  if (!check.ok) {
    return { ok: false, error: check.error };
  }

  return {
    ok: true,
    photo: { label, dataUrl: rawDataUrl, base64, mimeType: file.type },
  };
}
