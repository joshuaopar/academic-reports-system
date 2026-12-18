// Makes a phone photo small (about 500 pixels, a few dozen KB) before it is sent.
export async function shrinkPhoto(file, max = 500) {
  try {
    const picture = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.85));
    return blob || file;
  } catch {
    return file;
  }
}
