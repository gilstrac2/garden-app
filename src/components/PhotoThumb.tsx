import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../db';
import { sync } from '../sync/manager';

export function PhotoThumb({ id, size = 72 }: { id: string; size?: number }) {
  const photo = useLiveQuery(async () => (await db.photos.get(id)) ?? null, [id]);
  const [url, setUrl] = useState<string>();

  // Photos taken on another device download the first time they are shown.
  useEffect(() => {
    if (photo === null) sync.fetchPhoto(id);
  }, [photo, id]);

  useEffect(() => {
    if (!photo) return;
    const u = URL.createObjectURL(photo.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);

  if (!url) return <div className="thumb placeholder" style={{ width: size, height: size }} />;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      <img className="thumb" src={url} width={size} height={size} alt="" />
    </a>
  );
}
