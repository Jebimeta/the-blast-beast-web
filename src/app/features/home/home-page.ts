import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ArticleSummary } from '../../core/api/article.models';
import { formatDate } from '../../core/format';
import { SeoService } from '../../core/seo/seo.service';
import { LatestTicker } from '../../layout/latest-ticker/latest-ticker';
import { ArticleCard } from '../articles/article-card';
import type { HomeData } from './home.resolver';

/** Número máximo de tarjetas en «Últimas noticias». */
const LATEST_SIZE = 6;

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, ArticleCard, LatestTicker],
  templateUrl: './home-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  readonly home = input.required<HomeData>();

  private readonly seo = inject(SeoService);

  protected readonly lead = computed(
    () => this.home().featured[0] ?? this.home().latest.content[0] ?? null,
  );

  protected readonly secondary = computed(() => {
    const seen = new Set<number>();
    const lead = this.lead();
    if (lead) {
      seen.add(lead.id);
    }
    return this.home().featured.filter((article) => {
      if (seen.has(article.id)) {
        return false;
      }
      seen.add(article.id);
      return true;
    });
  });

  protected readonly latest = computed(() => {
    const seen = new Set<number>();
    const lead = this.lead();
    if (lead) {
      seen.add(lead.id);
    }
    for (const article of this.secondary()) {
      seen.add(article.id);
    }

    const unique: ArticleSummary[] = [];
    for (const article of this.home().latest.content) {
      if (seen.has(article.id)) {
        continue;
      }
      seen.add(article.id);
      unique.push(article);
      if (unique.length === LATEST_SIZE) {
        break;
      }
    }
    return unique;
  });

  protected readonly ticker = computed(() =>
    this.home().latest.content.slice(0, 5),
  );
  protected readonly isEmpty = computed(
    () => !this.lead() && this.latest().length === 0,
  );

  protected readonly leadDate = computed(() =>
    formatDate(this.lead()?.publishedAt),
  );

  /** Imagen de portada del titular: variante `thumb` para no servir el original. */
  protected readonly leadCover = computed(() => {
    const cover = this.lead()?.cover;
    if (!cover) {
      return null;
    }
    return {
      url:
        cover.variants?.find((variant) => variant.kind === 'thumb')?.url ??
        cover.url,
      altText: cover.altText ?? this.lead()?.title ?? '',
    };
  });

  constructor() {
    this.seo.apply({
      title: 'The Blast Beast — Noticias de heavy metal',
      description:
        'Noticias de heavy metal, lanzamientos y agenda de conciertos. Información de la escena sin relleno ni clickbait.',
      path: '/',
    });
    this.seo.applySiteJsonLd();

    effect(() => {
      const cover = this.leadCover();
      if (cover) {
        this.seo.preloadImage({ href: cover.url });
      }
    });
  }
}
