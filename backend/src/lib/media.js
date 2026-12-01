// Shared media helper: download an image from a chat platform and convert it
// to a base64 data URL ready for the ILMU vision API.

export async function fetchImageAsDataUrl(url, authHeaders = {}) {
  const res = await fetch(url, { headers: authHeaders });
  if (!res.ok) {
    throw new Error(`image download failed: ${res.status}`);
  }
  const contentType = res.headers.get('content-type') ?? 'image/jpeg';
  const buf = Buffer.from(await res.arrayBuffer());
  return `data:${contentType};base64,${buf.toString('base64')}`;
}
