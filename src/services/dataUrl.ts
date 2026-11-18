/** The media type a data URL declares, read from its header without decoding the payload. */
export const dataUrlMime = (url: string) => {
  const commaIndex = url.indexOf(',');
  if (!url.startsWith('data:') || commaIndex < 0) return '';
  return url.slice(5, commaIndex).split(';', 1)[0] || '';
};

export const decodeDataUrl = (url: string) => {
  const commaIndex = url.indexOf(',');
  if (!url.startsWith('data:') || commaIndex < 0) {
    throw new Error('Invalid data URL');
  }

  const metadata = url.slice(5, commaIndex);
  const mime = metadata.split(';', 1)[0] || '';
  const payload = url.slice(commaIndex + 1);
  if (/;base64(?:;|$)/i.test(metadata)) {
    const binary = atob(payload.replace(/\s/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return { buffer: bytes.buffer, mime };
  }

  return { buffer: new TextEncoder().encode(decodeURIComponent(payload)).buffer, mime };
};
