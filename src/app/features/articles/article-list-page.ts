import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { ArticleSummary } from '../../core/api/article.models';
import { SeoService } from '../../core/seo/seo.service';
import { LatestTicker } from '../../layout/latest-ticker/latest-ticker';
import { ArticleCard } from './article-card';
import type { ArticleListData } from './article.resolvers';

const DESCRIPTION =
  'Todas las noticias de heavy metal: actualidad, lanzamientos, conciertos y entrevistas, ordenadas de la más reciente a la más antigua.';
const FEED_PATH = '/feed.xml';
const COPY_NOTICE_MS = 3000;

type CopyStatus = 'idle' | 'copied' | 'error';

@Component({
  selector: 'app-article-list-page',
  imports: [RouterLink, ArticleCard, LatestTicker],
  templateUrl: './article-list-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticleListPage {
  readonly list = input.required<ArticleListData>();
  readonly ticker = input.required<ArticleSummary[]>();

  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private resetTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly title = 'Todas las noticias';
  protected readonly description = DESCRIPTION;
  protected readonly copyStatus = signal<CopyStatus>('idle');
  protected readonly feedUrl = this.resolveFeedUrl();
  protected readonly hasResults = computed(
    () => this.list().page.content.length > 0,
  );
  protected readonly pageNumber = computed(() => this.list().page.page + 1);
  protected readonly totalPages = computed(() =>
    Math.max(this.list().page.totalPages, 1),
  );
  protected readonly totalLabel = computed(() => {
    const total = this.list().page.totalElements;
    return total === 1 ? '1 noticia' : `${total} noticias`;
  });
  protected readonly pastLastPage = computed(
    () =>
      this.list().page.content.length === 0 &&
      this.list().page.page > 0 &&
      this.list().page.totalElements > 0,
  );

  constructor() {
    this.destroyRef.onDestroy(() => this.clearResetTimer());

    effect(() => {
      const page = this.list().page.page;
      const path = page > 0 ? `/articulos?page=${page}` : '/articulos';

      this.seo.apply({
        title: 'Todas las noticias — The Blast Beast',
        description: DESCRIPTION,
        path,
      });

      const firstCover = this.list().page.content[0]?.cover;
      const firstThumb =
        firstCover?.variants?.find((variant) => variant.kind === 'thumb')
          ?.url ?? firstCover?.url;
      if (firstThumb) {
        this.seo.preloadImage({ href: firstThumb });
      }

      this.seo.applyBreadcrumbJsonLd([
        { name: 'Inicio', path: '/' },
        { name: 'Noticias', path: '/articulos' },
      ]);
    });
  }

  protected copyFeedUrl(): void {
    if (!navigator.clipboard) {
      this.showCopyStatus('error');
      return;
    }
    navigator.clipboard
      .writeText(this.feedUrl)
      .then(() => this.showCopyStatus('copied'))
      .catch(() => this.showCopyStatus('error'));
  }

  protected goToPage(page: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: page > 0 ? page : null },
      queryParamsHandling: 'merge',
    });
  }

  private resolveFeedUrl(): string {
    try {
      return new URL(FEED_PATH, this.document.baseURI).href;
    } catch {
      return FEED_PATH;
    }
  }

  private showCopyStatus(status: Exclude<CopyStatus, 'idle'>): void {
    this.copyStatus.set(status);
    this.clearResetTimer();
    this.resetTimer = setTimeout(() => {
      this.copyStatus.set('idle');
      this.resetTimer = null;
    }, COPY_NOTICE_MS);
  }

  private clearResetTimer(): void {
    if (this.resetTimer !== null) {
      clearTimeout(this.resetTimer);
      this.resetTimer = null;
    }
  }
}
