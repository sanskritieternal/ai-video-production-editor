import React, { useRef, useState } from 'react';
import { fitPictureSize } from '../../scriptgen/stylePictures.ts';

/** Shrinks an image (a file or a data URL) to a JPEG data URL with its long side at most 640 px. */
export const shrinkPicture = (source: File | string): Promise<string> => new Promise((resolve, reject) => {
  const url = typeof source === 'string' ? source : URL.createObjectURL(source);
  const done = () => { if (typeof source !== 'string') URL.revokeObjectURL(url); };
  const image = new Image();
  image.onload = () => {
    const size = fitPictureSize(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext('2d');
    done();
    if (!context) { reject(new Error('Could not read the image.')); return; }
    context.drawImage(image, 0, 0, size.width, size.height);
    resolve(canvas.toDataURL('image/jpeg', 0.85));
  };
  image.onerror = () => { done(); reject(new Error('That file is not an image the app can read.')); };
  image.src = url;
});

/** A sample picture with its Upload, Generate and Remove buttons. The parent decides how the picture is saved and made. */
export const StylePicture: React.FC<{
  label: string;
  picture: string;
  canGenerate: boolean;
  onPicture: (dataUrl: string) => Promise<void>;
  onGenerate: () => Promise<string>;
  compact?: boolean;
}> = ({ label, picture, canGenerate, onPicture, onGenerate, compact }) => {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    try { await work(); } catch (error) { setMessage(error instanceof Error ? error.message : String(error)); } finally { setBusy(false); }
  };
  const upload = (file: File | undefined) => { if (file) void run(async () => { await onPicture(await shrinkPicture(file)); }); };
  const generate = () => run(async () => { await onPicture(await shrinkPicture(await onGenerate())); });
  return (
    <div className={`sg-picture ${compact ? 'sg-picture--compact' : ''}`}>
      {picture ? <img className="sg-picture__img" src={picture} alt={`Sample picture: ${label}`} /> : <span className="sg-picture__empty">No picture yet</span>}
      <div className="sg-picture__buttons">
        <button type="button" className="app-button app-secondary" disabled={busy} onClick={() => input.current?.click()}>Upload</button>
        <button type="button" className="app-button app-secondary" disabled={busy || !canGenerate} title={canGenerate ? 'Makes one picture with the app image model' : 'Write a look line first'} onClick={() => { void generate(); }}>{busy ? 'Working...' : 'Generate'}</button>
        {picture && <button type="button" className="app-button app-secondary" disabled={busy} onClick={() => { void run(() => onPicture('')); }}>Remove</button>}
        <input ref={input} type="file" accept="image/*" hidden onChange={(event) => { upload(event.target.files?.[0]); event.target.value = ''; }} />
      </div>
      <span className="sg-hint">Generate uses your image credits.</span>
      {message && <span className="sg-hint sg-picture__error" role="alert">{message}</span>}
    </div>
  );
};

export default StylePicture;
