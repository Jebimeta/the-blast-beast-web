import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  RESPONSE_INIT,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { ArticleSummary } from '../../core/api/article.models';
import { SeoService } from '../../core/seo/seo.service';
import { LatestTicker } from '../../layout/latest-ticker/latest-ticker';
import { ArticleCard } from '../articles/article-card';
import type { BandData } from './band.resolver';

@Component({
  selector: 'app-band-page',
  imports: [RouterLink, ArticleCard, LatestTicker],
  templateUrl: './band-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BandPage {
  readonly band = input.required<BandData>();
  readonly ticker = input.required<ArticleSummary[]>();

  private readonly seo = inject(SeoService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly responseInit = inject(RESPONSE_INIT, { optional: true });

  protected readonly detail = computed(() => this.band().band);
  protected readonly status = computed(() => this.band().status);
  protected readonly page = computed(() => this.band().page);
  protected readonly pageNumber = computed(() => this.page().page + 1);
  protected readonly totalPages = computed(() =>
    Math.max(this.page().totalPages, 1),
  );

  constructor() {
    effect(() => {
      const band = this.detail();
      if (!band) {
        if (this.responseInit) {
          this.responseInit.status = 404;
        }
        this.seo.apply({
          title: 'Banda no encontrada — The Blast Beast',
          description: 'La banda que buscas no está en el archivo de The Blast Beast.',
          path: this.router.url.split('?')[0],
          noIndex: true,
        });
        return;
      }

      const page = this.page().page;
      const path =
        page > 0 ? `/bandas/${band.slug}?page=${page}` : `/bandas/${band.slug}`;

      this.seo.apply({
        title: `${band.name} — The Blast Beast`,
        description: `Noticias, conciertos y lanzamientos de ${band.name} en The Blast Beast.`,
        path,
      });
      this.seo.applyBreadcrumbJsonLd([
        { name: 'Inicio', path: '/' },
        { name: band.name, path: `/bandas/${band.slug}` },
      ]);
    });
  }

  protected goToPage(page: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page },
      queryParamsHandling: 'merge',
    });
  }
}
