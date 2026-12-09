'use client';
import { MAX_FILE_BYTES, MAX_FILES } from './enquiry-validation';
export async function preparePhotos(files: File[]): Promise<File[]> {
  if (files.length > MAX_FILES) throw new Error('Voeg maximaal 4 foto’s toe.');
  const output: File[] = [];
  for (const file of files) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
      throw new Error('Kies JPG, PNG of WebP. Zet een HEIC foto eerst om naar JPG.');
    if (file.size > 20 * 1024 * 1024)
      throw new Error('Een oorspronkelijke foto mag maximaal 20 MB groot zijn.');
    if (file.size <= MAX_FILE_BYTES) {
      output.push(file);
      continue;
    }
    const bitmap = await createImageBitmap(file);
    try {
      if (bitmap.width * bitmap.height > 25_000_000)
        throw new Error('Gebruik foto’s tot 25 megapixel.');
      const ratio = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * ratio);
      canvas.height = Math.round(bitmap.height * ratio);
      const ctx = canvas.getContext('2d');
      if (!ctx)
        throw new Error('Deze browser kan de foto niet verkleinen. Gebruik een kleiner bestand.');
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let blob: Blob | null = null;
      for (const quality of [0.85, 0.72, 0.58]) {
        blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/webp', quality),
        );
        if (blob && blob.size <= MAX_FILE_BYTES) break;
      }
      if (!blob || blob.size > MAX_FILE_BYTES)
        throw new Error('Deze foto blijft te groot. Gebruik een kleinere uitsnede.');
      output.push(
        new File([blob], `projectfoto-${output.length + 1}.webp`, { type: 'image/webp' }),
      );
    } finally {
      bitmap.close();
    }
  }
  return output;
}
