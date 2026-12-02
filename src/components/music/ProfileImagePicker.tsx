"use client";

import Image from 'next/image';
import { Button, Form } from 'react-bootstrap';
import { profileCoverStyle } from '@/lib/profile-cover';
import './playlist-profile.css';

type Props = { kind: 'photo' | 'cover'; value: string; busy: boolean; onChange: (value: string) => void; onBusy: (busy: boolean) => void; onError: (error: string) => void };
export default function ProfileImagePicker({ kind, value, busy, onChange, onBusy, onError }: Props) {
  const cover = kind === 'cover';
  const label = cover ? 'Profile cover' : 'Profile picture';
  return <Form.Group className="mb-3" controlId={`profile-${kind}`}>
    <Form.Label>{label}</Form.Label>
    <p className="muted">Your {cover ? 'cover' : 'picture'} is public. Choose JPEG, PNG or WebP, up to 10 MB and 16 megapixels. {cover ? 'The whole photo fits in the banner, with a blurred background filling any extra space.' : 'It will be cropped to a square.'}</p>
    {value && (cover ? (
      <div className="profile-cover-preview" role="img" aria-label={`${label} preview`} style={profileCoverStyle(value)} />
    ) : (
      <Image src={value} alt={`${label} preview`} unoptimized width={96} height={96} style={{ objectFit: 'cover', borderRadius: '50%', display: 'block', marginBottom: 12, maxWidth: '100%' }} />
    ))}
    <Form.Control type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;
      event.target.value = '';
      onError('');
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) { onError('Choose a JPEG, PNG or WebP picture up to 10 MB.'); return; }
      onBusy(true);
      const image = document.createElement('img');
      const objectUrl = URL.createObjectURL(file);
      const finish = () => { URL.revokeObjectURL(objectUrl); onBusy(false); };
      image.onload = () => {
        try {
          if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 16_000_000) throw new Error('Choose a picture under 16 megapixels.');
          const scale = Math.min(1, 1200 / image.naturalWidth, 400 / image.naturalHeight);
          const width = cover ? Math.max(1, Math.round(image.naturalWidth * scale)) : 512;
          const height = cover ? Math.max(1, Math.round(image.naturalHeight * scale)) : 512;
          const squareSide = Math.min(image.naturalWidth, image.naturalHeight);
          const sw = cover ? image.naturalWidth : squareSide;
          const sh = cover ? image.naturalHeight : squareSide;
          const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Could not prepare this picture.');
          context.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, 0, 0, width, height);
          onChange(canvas.toDataURL('image/webp', 0.85));
        } catch (error) { onError(error instanceof Error ? error.message : 'Could not prepare this picture.'); }
        finally { finish(); }
      };
      image.onerror = () => { onError('Could not read this picture. Try another file.'); finish(); };
      image.src = objectUrl;
    }} />
    {!!value && <Button variant="outline-secondary" className="mt-2" disabled={busy} onClick={() => onChange('')}>{cover ? 'Remove cover' : 'Remove picture'}</Button>}
  </Form.Group>;
}
