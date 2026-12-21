import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../db';

export function PhotoThumb({ id, size = 72 }: { id: string; size?: number }) {
  const photo = useLiveQuery(() => db.photos.get(id), [id]);
  const [url, setUrl] = useState<string>();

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
