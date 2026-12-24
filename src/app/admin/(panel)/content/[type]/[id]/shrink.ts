/** Makes large photos smaller in the browser before sending, so a 10 MB phone photo uploads quickly. Returns the total size. */
export async function shrinkPictures(data: FormData) {
  let total = 0;
  for (const [name, value] of [...data.entries()]) {
    if (!(value instanceof File) || !value.size) continue;
    let file = value;
    if (file.type.startsWith("image/") && file.size > 800_000) {
      try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.88));
        if (blob && blob.size < file.size) file = new File([blob], "picture", { type: blob.type });
      } catch {
        // Not a readable picture. The server explains that to the person.
      }
      data.set(name, file);
    }
    total += file.size;
  }
  return total;
}
