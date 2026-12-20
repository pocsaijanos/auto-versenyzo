import type { AppContext } from '../scenes/AppContext';
import type { Viewport } from '../render/Viewport';

/**
 * Érintés/egér esemény útválasztása a jelenethez.
 * Minden felengedés egyben felhasználói gesztus: ilyenkor újraélesztjük a hangot, mert iOS a háttérbe
 * kerülés vagy egy értesítés után megszakítja (interrupted) a hangkontextust.
 */
export function routePointer(
  app: Pick<AppContext, 'audio' | 'scenes'>, viewport: Pick<Viewport, 'isLandscape' | 'toLogical'>,
  type: 'down' | 'up', clientX: number, clientY: number,
): void {
  if (type === 'up') void app.audio.unlock();
  if (viewport.isLandscape) return;
  if (type === 'down' && !app.scenes.acceptsInput()) return;
  const p = viewport.toLogical(clientX, clientY);
  app.scenes.current?.onPointer?.(p.x, p.y, type);
}
