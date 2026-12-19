import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { ArticleSummary } from '../../core/api/article.models';
import { SeoService } from '../../core/seo/seo.service';
import { LatestTicker } from '../../layout/latest-ticker/latest-ticker';
import { ArticleCard } from './article-card';
import type { ArticleListData } from './article.resolvers';

const DESCRIPTION =
  'Todas las noticias de heavy metal: actualidad, lanzamientos, conciertos y entrevistas, ordenadas de la más reciente a la más antigua.';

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

  protected readonly title = 'Todas las noticias';
  protected readonly description = DESCRIPTION;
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

  protected goToPage(page: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: page > 0 ? page : null },
      queryParamsHandling: 'merge',
    });
  }
}
