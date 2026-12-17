/** Web: the camera returns a data URI (or a blob URL); fetch reads both. */
export async function readPhoto(uri: string): Promise<ArrayBuffer> {
  const response = await fetch(uri);
  return response.arrayBuffer();
}
