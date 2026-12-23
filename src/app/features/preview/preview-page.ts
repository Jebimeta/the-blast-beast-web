import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  RESPONSE_INIT,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  formatDate,
  formatReadingTime,
} from '../../core/format';
import { SeoService } from '../../core/seo/seo.service';
import { ReadingProgress } from '../../layout/reading-progress/reading-progress';
import type { PreviewData } from './preview.resolver';

@Component({
  selector: 'app-preview-page',
  imports: [RouterLink, ReadingProgress],
  templateUrl: './preview-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreviewPage {
  readonly preview = input.required<PreviewData>();

  private readonly seo = inject(SeoService);
  private readonly router = inject(Router);
  private readonly responseInit = inject(RESPONSE_INIT, { optional: true });

  protected readonly article = computed(() => this.preview().article);
  protected readonly status = computed(() => this.preview().status);
  protected readonly published = computed(() =>
    formatDate(this.article()?.publishedAt),
  );
  protected readonly updated = computed(() =>
    formatDate(this.article()?.updatedAt),
  );
  protected readonly readingTime = computed(() =>
    formatReadingTime(this.article()?.readingMinutes),
  );

  /** Igual que en el detalle público: `thumb` en móvil y `hero` en escritorio. */
  protected readonly coverThumb = computed(() => {
    const cover = this.article()?.cover;
    if (!cover) {
      return null;
    }
    return (
      cover.variants?.find((variant) => variant.kind === 'thumb')?.url ??
      cover.url
    );
  });
  protected readonly coverHeroMeta = computed(() => {
    const cover = this.article()?.cover;
    if (!cover) {
      return null;
    }
    const hero = cover.variants?.find((variant) => variant.kind === 'hero');
    return hero ?? cover;
  });
  protected readonly coverHero = computed(
    () => this.coverHeroMeta()?.url ?? null,
  );

  constructor() {
    effect(() => {
      const article = this.article();
      const path = this.router.url.split('?')[0];

      if (!article) {
        if (this.responseInit) {
          this.responseInit.status = this.status() === 404 ? 404 : 500;
        }
        this.seo.apply({
          title: 'Previsualización no disponible — The Blast Beast',
          description:
            'El enlace de previsualización no existe, ha sido revocado o ha caducado.',
          path,
          noIndex: true,
        });
        return;
      }

      this.seo.apply({
        title: `Previsualización: ${article.title} — The Blast Beast`,
        description: article.excerpt,
        path,
        type: 'article',
        author: article.authorName,
        section: article.category.name,
        image: this.coverHeroMeta()?.url,
        imageAlt: article.cover?.altText ?? article.title,
        imageWidth: this.coverHeroMeta()?.width,
        imageHeight: this.coverHeroMeta()?.height,
        noIndex: true,
      });
    });
  }
}
