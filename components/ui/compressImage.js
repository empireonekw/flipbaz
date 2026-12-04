/**
 * Shrink a photo in the browser before upload: phone pictures are often
 * 4–10 MB, while Server Actions accept a few MB per request. The image is
 * redrawn at most `maxSide` px on its longest side as JPEG. If the browser
 * can't decode it, the original file is returned unchanged (the server still
 * checks type and size).
 *
 * @param {File} file
 * @param {{ maxSide?: number, quality?: number }} [opts]
 * @returns {Promise<File>}
 */
export async function compressImage(file, { maxSide = 1600, quality = 0.85 } = {}) {
  if (!file || !file.type?.startsWith("image/") || typeof createImageBitmap !== "function") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}
