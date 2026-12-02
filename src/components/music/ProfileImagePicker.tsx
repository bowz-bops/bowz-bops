"use client";

import { useRef, useState } from 'react';
import Image from 'next/image';
import { Button, Form } from 'react-bootstrap';
import { FILL_COVER_SUFFIX, profileCoverStyle } from '@/lib/profile-cover';
import './playlist-profile.css';

type Props = { kind: 'photo' | 'cover'; value: string; busy: boolean; onChange: (value: string) => void; onBusy: (busy: boolean) => void; onError: (error: string) => void };
export default function ProfileImagePicker({ kind, value, busy, onChange, onBusy, onError }: Props) {
  const cover = kind === 'cover';
  const label = cover ? 'Profile cover' : 'Profile picture';
  const [source, setSource] = useState<HTMLImageElement>();
  const [fit, setFit] = useState<'whole' | 'fill'>(value.endsWith(FILL_COVER_SUFFIX) ? 'fill' : 'whole');
  const [position, setPosition] = useState(50);
  const drag = useRef<{ x: number; y: number; position: number } | null>(null);
  const vertical = !!source && source.naturalWidth < source.naturalHeight * 3;

  function applyCover(image: HTMLImageElement, mode: 'whole' | 'fill', offset: number) {
    const { naturalWidth, naturalHeight } = image;
    const fill = mode === 'fill';
    const scale = Math.min(1, 1200 / naturalWidth, 400 / naturalHeight);
    const cropWidth = fill ? Math.min(naturalWidth, naturalHeight * 3) : naturalWidth;
    const cropHeight = fill ? cropWidth / 3 : naturalHeight;
    const canvas = document.createElement('canvas');
    canvas.width = fill ? 1200 : Math.max(1, Math.round(naturalWidth * scale));
    canvas.height = fill ? 400 : Math.max(1, Math.round(naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) {
      onError('Could not prepare this cover.');
      return;
    }
    context.drawImage(image, (naturalWidth - cropWidth) * offset / 100, (naturalHeight - cropHeight) * offset / 100,
      cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
    onChange(canvas.toDataURL('image/webp', 0.85) + (fill ? FILL_COVER_SUFFIX : ''));
  }

  function changePosition(offset: number) {
    setPosition(offset);
    if (source) applyCover(source, 'fill', offset);
  }

  function changeFit(mode: 'whole' | 'fill') {
    if (source) {
      setFit(mode);
      applyCover(source, mode, position);
      return;
    }
    const image = document.createElement('img');
    onBusy(true);
    image.onload = () => {
      setSource(image);
      setFit(mode);
      applyCover(image, mode, position);
      onBusy(false);
    };
    image.onerror = () => { onError('Could not read this cover. Try uploading it again.'); onBusy(false); };
    image.src = value.replace(/#fill$/, '');
  }

  return <Form.Group className="mb-3" controlId={`profile-${kind}`}>
    <Form.Label>{label}</Form.Label>
    <p className="muted">Your {cover ? 'cover' : 'picture'} is public. Choose JPEG, PNG or WebP, up to 10 MB and 16 megapixels. {cover ? 'The whole photo fits in the banner, with a blurred background filling any extra space.' : 'It will be cropped to a square.'}</p>
    {value && (cover ? (
      <>
        <div className="profile-cover-preview" role="img" aria-label={`${label} preview`}
          style={{ ...profileCoverStyle(value), ...(fit === 'fill' && source ? { cursor: 'grab', touchAction: 'none' } : {}) }}
          onPointerDown={(event) => {
            if (busy || fit !== 'fill' || !source || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX, y: event.clientY, position };
          }}
          onPointerMove={(event) => {
            if (!drag.current || !source) return;
            const { width, height } = event.currentTarget.getBoundingClientRect();
            const overflow = vertical ? width * source.naturalHeight / source.naturalWidth - height
              : height * source.naturalWidth / source.naturalHeight - width;
            const delta = vertical ? event.clientY - drag.current.y : event.clientX - drag.current.x;
            if (overflow > 1) changePosition(Math.min(100, Math.max(0, drag.current.position - delta / overflow * 100)));
          }}
          onLostPointerCapture={() => { drag.current = null; }} />
        <Form.Select id="profile-cover-layout" className="mb-2" aria-label="Cover layout" value={fit} disabled={busy}
          onChange={(event) => changeFit(event.target.value === 'fill' ? 'fill' : 'whole')}>
          <option value="whole">Fit whole photo</option>
          <option value="fill">Fill banner</option>
        </Form.Select>
        {fit === 'fill' && source && <Form.Group className="mb-3" controlId="cover-crop-position">
          <Form.Label>Crop position</Form.Label>
          <Form.Range min={0} max={100} value={position} disabled={busy}
            onChange={(event) => changePosition(Number(event.target.value))} />
        </Form.Group>}
      </>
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
          if (cover) {
            setSource(image);
            setPosition(50);
            applyCover(image, fit, 50);
            return;
          }
          const width = 512;
          const height = 512;
          const squareSide = Math.min(image.naturalWidth, image.naturalHeight);
          const sw = squareSide;
          const sh = squareSide;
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
    {!!value && <Button variant="outline-secondary" className="mt-2" disabled={busy} onClick={() => { setSource(undefined); setFit('whole'); setPosition(50); onChange(''); }}>{cover ? 'Remove cover' : 'Remove picture'}</Button>}
  </Form.Group>;
}
