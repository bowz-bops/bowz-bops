"use client";

import { useEffect, useRef, useState } from 'react';
import { loadUploadImage } from '@/lib/browser-image';
import Image from 'next/image';
import { Button, Form } from 'react-bootstrap';
import { profileCoverStyle, readProfileCover } from '@/lib/profile-cover';
import './playlist-profile.css';

type Props = { kind: 'photo' | 'cover'; value: string; busy: boolean; onChange: (value: string) => void; onBusy: (busy: boolean) => void };
export default function ProfileImagePicker({ kind, value, busy, onChange, onBusy }: Props) {
  const [uploadError, setUploadError] = useState('');
  const errorId = `profile-${kind}-upload-error`;
  const cover = kind === 'cover';
  const label = cover ? 'Profile cover' : 'Profile picture';
  const { image: coverImage, position } = readProfileCover(cover ? value : '');
  const fill = position !== null;
  const [dimensions, setDimensions] = useState<{ image: string; width: number; height: number }>();
  const drag = useRef<{ x: number; y: number; position: number } | null>(null);
  const source = dimensions?.image === coverImage ? dimensions : undefined;

  const legacyCrop = cover && value.endsWith('#fill');
  const matchesPreview = !!source && Math.abs(source.width / source.height - 3) < 0.01;
  const canReposition = fill && !!source && !legacyCrop && !matchesPreview;

  useEffect(() => {
    if (!coverImage) return;
    const image = document.createElement('img');
    image.onload = () => setDimensions({ image: coverImage, width: image.naturalWidth, height: image.naturalHeight });
    image.src = coverImage;
    return () => { image.onload = null; };
  }, [coverImage]);

  function changePosition(offset: number) {
    onChange(`${coverImage}#fill=${Math.round(offset)}`);
  }

  return <Form.Group className="mb-3" controlId={`profile-${kind}`}>
    <Form.Label>{label}</Form.Label>
    <p className="muted">Your {cover ? 'cover' : 'picture'} is public. Choose JPEG, PNG or WebP, up to 10 MB and 16 megapixels. {cover ? 'The whole photo fits in the banner, with a blurred background filling any extra space.' : 'Your profile picture will be displayed as a circle.'}</p>
    {value && (cover ? (
      <>
        <div className="profile-cover-preview" role="img" aria-label={`${label} preview`}
          style={{ ...profileCoverStyle(value), ...(canReposition ? { cursor: 'grab', touchAction: 'none' } : {}) }}
          onPointerDown={(event) => {
            if (busy || !canReposition || position === null || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX, y: event.clientY, position };
          }}
          onPointerMove={(event) => {
            if (!drag.current || !source) return;
            const { width, height } = event.currentTarget.getBoundingClientRect();
            const vertical = source.width * height < source.height * width;
            const overflow = vertical ? width * source.height / source.width - height
              : height * source.width / source.height - width;
            const delta = vertical ? event.clientY - drag.current.y : event.clientX - drag.current.x;
            if (overflow > 1) changePosition(Math.min(100, Math.max(0, drag.current.position - delta / overflow * 100)));
          }}
          onLostPointerCapture={() => { drag.current = null; }} />
        <Form.Select id="profile-cover-layout" className="mb-2" aria-label="Cover layout" value={fill ? 'fill' : 'whole'} disabled={busy}
          onChange={(event) => event.target.value === 'fill' ? changePosition(50) : onChange(coverImage)}>
          <option value="whole">Fit whole photo</option>
          <option value="fill">Fill banner</option>
        </Form.Select>
        {position !== null && <Form.Group className="mb-3" controlId="cover-crop-position">
          <Form.Label>Crop position</Form.Label>
          <Form.Range min={0} max={100} value={position} disabled={busy || !canReposition}
            onChange={(event) => changePosition(Number(event.target.value))} />
          {legacyCrop && <Form.Text>This cover was saved as a crop. Upload the original photo to reposition it.</Form.Text>}
          {!legacyCrop && matchesPreview && <Form.Text>This image already fits the preview. Upload the original if this is an older cropped copy.</Form.Text>}
        </Form.Group>}
      </>
    ) : (
      <Image src={value} alt={`${label} preview`} unoptimized width={96} height={96} style={{ objectFit: 'cover', borderRadius: '50%', display: 'block', marginBottom: 12, maxWidth: '100%' }} />
    ))}
    <Form.Control type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} aria-invalid={!!uploadError} aria-describedby={uploadError ? errorId : undefined} onChange={async (event: React.ChangeEvent<HTMLInputElement>) => {
      const input = event.currentTarget;
      const file = input.files?.[0];
      if (!file) return;
      setUploadError('');
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
        input.value = '';
        setUploadError('Choose a JPEG, PNG or WebP picture up to 10 MB.');
        return;
      }
      onBusy(true);
      try {
        const image = await loadUploadImage(file);
        if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 16_000_000) throw new Error('Choose a picture under 16 megapixels.');
        if (cover) {
          const scale = Math.min(1, 1200 / image.naturalWidth, 400 / image.naturalHeight);
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Could not prepare this cover.');
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          onChange(canvas.toDataURL('image/webp', 0.85) + (fill ? '#fill=50' : ''));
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
      } catch (error) {
        setUploadError(error instanceof Error ? error.message : 'Could not prepare this picture.');
      } finally {
        input.value = '';
        onBusy(false);
      }
    }} />
    {uploadError && <p id={errorId} className="text-danger mt-2 mb-0" role="alert">{uploadError}</p>}
    {!!value && <Button variant="outline-secondary" className="mt-2" disabled={busy} onClick={() => { setUploadError(''); onChange(''); }}>{cover ? 'Remove cover' : 'Remove picture'}</Button>}
  </Form.Group>;
}
