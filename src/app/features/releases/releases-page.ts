import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { ArticleSummary } from '../../core/api/article.models';
import type { ReleaseKind } from '../../core/api/release.models';
import { SeoService } from '../../core/seo/seo.service';
import { LatestTicker } from '../../layout/latest-ticker/latest-ticker';
import {
  RELEASE_GENRES,
  formatReleaseDate,
  isReleaseKind,
  releaseGenreLabel,
  releaseTypeLabel,
} from './release.utils';
import type { ReleasesData } from './releases.resolver';

@Component({
  selector: 'app-releases-page',
  imports: [RouterLink, LatestTicker],
  templateUrl: './releases-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReleasesPage {
  readonly data = input.required<ReleasesData>();
  readonly ticker = input.required<ArticleSummary[]>();

  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);

  protected readonly page = computed(() => this.data().page);
  protected readonly releases = computed(() => this.page().content);
  protected readonly genres = computed(() => this.page().genres);
  protected readonly types = computed(() => this.page().types);
  protected readonly total = computed(() => this.page().totalElements);
  protected readonly activeGenre = computed(() => this.data().genre);
  protected readonly activeType = computed(() => this.data().type);
  protected readonly pageNumber = computed(() => this.page().page + 1);
  protected readonly totalPages = computed(() =>
    Math.max(this.page().totalPages, 1),
  );
  protected readonly hasFilters = computed(
    () => this.activeGenre() !== null || this.activeType() !== null,
  );
  protected readonly pastLastPage = computed(
    () =>
      this.releases().length === 0 &&
      this.page().page > 0 &&
      this.page().totalElements > 0,
  );

  protected readonly dateLabel = formatReleaseDate;
  protected readonly typeLabel = releaseTypeLabel;
  protected readonly releaseGenres = RELEASE_GENRES;
  protected readonly calendarUrl = '/api/v1/releases/calendar.ics?months=6';

  constructor() {
    effect(() => {
      const page = this.page();
      const genre = this.activeGenre();
      const type = this.activeType();
      const total = this.total();

      const genreLabel = genre ? releaseGenreLabel(genre) : null;
      const typeLabel = type
        ? (page.types.find((facet) => facet.value === type)?.label ??
          releaseTypeLabel(type))
        : null;
      const filters = [genreLabel, typeLabel].filter(Boolean).join(' · ');
      const pageSuffix = page.page > 0 ? ` (página ${page.page + 1})` : '';

      const query = new URLSearchParams();
      if (genre) {
        query.set('genero', genre);
      }
      if (type) {
        query.set('tipo', type);
      }
      if (page.page > 0) {
        query.set('pagina', String(page.page + 1));
      }
      const search = query.toString();
      const path = search ? `/lanzamientos?${search}` : '/lanzamientos';

      this.seo.apply({
        title: `Lanzamientos de heavy metal${pageSuffix} — The Blast Beast`,
        description: `Discos, EPs, singles y directos confirmados: ${total} lanzamientos ordenados por fecha${
          filters ? ` (${filters})` : ''
        }.`,
        path,
      });

      this.seo.applyBreadcrumbJsonLd([
        { name: 'Inicio', path: '/' },
        { name: 'Lanzamientos', path: '/lanzamientos' },
      ]);

      this.seo.applyItemListJsonLd({
        name: 'Lanzamientos de heavy metal',
        items: page.content.map((release) => ({
          name: `${release.artistName} — ${release.title}`,
          path: `/lanzamientos#release-${release.slug}`,
        })),
      });
    });
  }

  protected filterGenre(genre: string | null): void {
    this.navigate(genre, this.activeType(), 0);
  }

  protected onGenreChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.filterGenre(value || null);
  }

  protected filterType(type: ReleaseKind | null): void {
    this.navigate(this.activeGenre(), type, 0);
  }

  protected selectType(value: string): void {
    this.filterType(isReleaseKind(value) ? value : null);
  }

  protected goToPage(page: number): void {
    this.navigate(this.activeGenre(), this.activeType(), page);
  }

  protected clearFilters(): void {
    this.navigate(null, null, 0);
  }

  private navigate(
    genre: string | null,
    type: ReleaseKind | null,
    page: number,
  ): void {
    void this.router.navigate(['/lanzamientos'], {
      queryParams: {
        genero: genre,
        tipo: type,
        pagina: page > 0 ? page + 1 : null,
      },
    });
  }
}
