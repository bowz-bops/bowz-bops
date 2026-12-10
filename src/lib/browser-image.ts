/** Copy the picker file while its backing resource is still available on mobile. */
export async function loadUploadImage(file: File): Promise<HTMLImageElement> {
  const bytes = await file.arrayBuffer();
  const blob = new Blob([bytes], { type: file.type });
  function load(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read this picture.'));
      image.src = src;
    });
  }
  const objectUrl = URL.createObjectURL(blob);
  try {
    return await load(objectUrl);
  } catch {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read this picture.'));
      reader.onerror = () => reject(new Error('Could not read this picture.'));
      reader.readAsDataURL(blob);
    });
    return await load(dataUrl);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
