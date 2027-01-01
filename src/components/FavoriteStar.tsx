import { toggleFavorite } from '../db';
import { useFavorites } from '../hooks';

export function FavoriteStar({ plantId, name }: { plantId: string; name: string }) {
  const on = useFavorites().includes(plantId);
  return (
    <button type="button" className={on ? 'star on' : 'star'} aria-pressed={on} aria-label={`Favorite ${name}`} onClick={() => toggleFavorite(plantId)}>
      {on ? '★' : '☆'}
    </button>
  );
}
