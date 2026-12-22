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
import { formatSlugLabel } from '../../core/format';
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

  protected readonly activeTag = computed(() => this.list().tag);
  protected readonly tagLabel = computed(() => {
    const slug = this.list().tag;
    if (!slug) {
      return '';
    }
    for (const article of this.list().page.content) {
      const match = article.tags.find((tag) => tag.slug === slug);
      if (match) {
        return match.name;
      }
    }
    return formatSlugLabel(slug);
  });
  protected readonly title = computed(() => {
    const label = this.tagLabel();
    return label ? `Noticias sobre «${label}»` : 'Todas las noticias';
  });
  protected readonly description = computed(() => {
    const label = this.tagLabel();
    return label
      ? `Todas las noticias de heavy metal etiquetadas como «${label}», ordenadas de la más reciente a la más antigua.`
      : DESCRIPTION;
  });
  protected readonly copyStatus = signal<CopyStatus>('idle');
  protected readonly feedUrl = this.resolveFeedUrl();
  protected readonly hasResults = computed(
    () => this.list().page.content.length > 0,
  );
  protected readonly pageNumber = computed(() => this.list().page.page + 1);
  protected readonly totalPages = computed(() =>
    Math.max(this.list().page.totalPages, 1),
  );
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
      const tag = this.activeTag();
      const params = new URLSearchParams();
      if (tag) {
        params.set('tag', tag);
      }
      if (page > 0) {
        params.set('page', String(page));
      }
      const query = params.toString();
      const path = query ? `/articulos?${query}` : '/articulos';

      this.seo.apply({
        title: `${this.title()} — The Blast Beast`,
        description: this.description(),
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
