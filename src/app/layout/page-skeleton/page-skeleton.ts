import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { SkeletonVariant } from './page-loading.service';

/**
 * Esqueleto de carga de las páginas públicas.
 *
 * Solo pinta formas (`aria-hidden`) y anuncia el estado en una región
 * `role="status"`. La variante se elige por la URL de destino para que el
 * hueco se parezca al contenido que va a llegar.
 */
@Component({
  selector: 'app-page-skeleton',
  templateUrl: './page-skeleton.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageSkeleton {
  readonly variant = input<SkeletonVariant>('cards');

  protected readonly cardPlaceholders = [0, 1, 2, 3, 4, 5];
  protected readonly rowPlaceholders = [0, 1, 2, 3, 4, 5];
  protected readonly columnPlaceholders = [0, 1, 2, 3];
  protected readonly linePlaceholders = [0, 1, 2, 3, 4, 5, 6, 7];
  protected readonly relatedPlaceholders = [0, 1, 2];
}
