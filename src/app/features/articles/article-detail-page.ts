import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  RESPONSE_INIT,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { ArticleSummary } from '../../core/api/article.models';
import {
  formatDate,
  formatReadingTime,
  formatShortDate,
} from '../../core/format';
import { SeoService } from '../../core/seo/seo.service';
import { SITE_URL } from '../../core/seo/site-url';
import { LatestTicker } from '../../layout/latest-ticker/latest-ticker';
import { ReadingProgress } from '../../layout/reading-progress/reading-progress';
import type { ArticleDetailData } from './article.resolvers';

const SHARE_NOTICE_MS = 3000;

type ShareStatus = 'idle' | 'copied' | 'copy-error' | 'share-error';

type NativeShareFn = (data: ShareData) => Promise<void>;

@Component({
  selector: 'app-article-detail-page',
  imports: [RouterLink, LatestTicker, ReadingProgress],
  templateUrl: './article-detail-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticleDetailPage {
  readonly detail = input.required<ArticleDetailData>();
  readonly ticker = input.required<ArticleSummary[]>();

  private readonly seo = inject(SeoService);
  private readonly router = inject(Router);
  private readonly responseInit = inject(RESPONSE_INIT, { optional: true });
  private readonly siteUrl = inject(SITE_URL);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private resetTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly article = computed(() => this.detail().article);
  protected readonly status = computed(() => this.detail().status);
  protected readonly published = computed(() =>
    formatDate(this.article()?.publishedAt),
  );
  protected readonly updated = computed(() =>
    formatDate(this.article()?.updatedAt),
  );
  protected readonly readingTime = computed(() =>
    formatReadingTime(this.article()?.readingMinutes),
  );
  protected readonly shareUrl = computed(() => this.resolveShareUrl());
  protected readonly whatsappShareUrl = computed(() => {
    const article = this.article();
    return article
      ? `https://wa.me/?text=${encodeURIComponent(`${article.title} ${this.shareUrl()}`)}`
      : '';
  });
  protected readonly xShareUrl = computed(() => {
    const article = this.article();
    return article
      ? `https://x.com/intent/post?text=${encodeURIComponent(article.title)}&url=${encodeURIComponent(this.shareUrl())}`
      : '';
  });
  protected readonly facebookShareUrl = computed(() => {
    const url = this.shareUrl();
    return url
      ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
      : '';
  });
  protected readonly canNativeShare = signal(false);
  protected readonly shareStatus = signal<ShareStatus>('idle');
  protected readonly related = computed(() =>
    this.detail().related.map((related) => ({
      article: related,
      date: formatShortDate(related.publishedAt),
      readingTime: formatReadingTime(related.readingMinutes),
      thumb:
        related.cover?.variants?.find((variant) => variant.kind === 'thumb')
          ?.url ??
        related.cover?.url ??
        null,
    })),
  );

  /** El detalle usa `thumb` en móvil y `hero` en pantallas grandes. */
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
    this.destroyRef.onDestroy(() => this.clearResetTimer());

    // El botón nativo solo se pinta tras hidratar para no romper el HTML del SSR.
    afterNextRender(() => {
      this.canNativeShare.set(this.nativeShare() !== null);
    });

    effect(() => {
      const article = this.article();
      if (!article) {
        const gone = this.status() === 410;
        if (this.responseInit) {
          this.responseInit.status = gone ? 410 : 404;
        }
        this.seo.apply({
          title: gone
            ? 'Contenido retirado — The Blast Beast'
            : 'Artículo no encontrado — The Blast Beast',
          description: gone
            ? 'Esta noticia existió, pero la redacción la ha archivado.'
            : 'El artículo que buscas no existe o nunca llegó a publicarse.',
          path: this.router.url.split('?')[0],
          noIndex: true,
        });
        return;
      }

      const path = `/articulos/${article.slug}`;
      const title = article.seoTitle ?? `${article.title} — The Blast Beast`;
      const description = article.seoDescription ?? article.excerpt;
      const hero = this.coverHeroMeta();
      const image = hero?.url ?? undefined;

      const thumb = this.coverThumb();
      if (image) {
        if (thumb && thumb !== image) {
          this.seo.preloadImage({
            href: thumb,
            media: '(max-width: 767px)',
          });
          this.seo.preloadImage({
            href: image,
            media: '(min-width: 768px)',
          });
        } else {
          this.seo.preloadImage({ href: image });
        }
      }

      this.seo.apply({
        title,
        description,
        path,
        type: 'article',
        publishedAt: article.publishedAt,
        updatedAt: article.updatedAt,
        author: article.authorName,
        section: article.category.name,
        image,
        imageAlt: article.cover?.altText ?? article.title,
        imageWidth: hero?.width,
        imageHeight: hero?.height,
      });

      this.seo.applyArticleJsonLd({
        title: article.title,
        description,
        path,
        publishedAt: article.publishedAt,
        updatedAt: article.updatedAt,
        author: article.authorName,
        section: article.category.name,
        image,
      });

      this.seo.applyBreadcrumbJsonLd([
        { name: 'Inicio', path: '/' },
        { name: 'Noticias', path: '/articulos' },
        { name: article.title, path },
      ]);
    });
  }

  protected copyShareUrl(): void {
    const url = this.shareUrl();
    if (!url || typeof navigator === 'undefined' || !navigator.clipboard) {
      this.showShareStatus('copy-error');
      return;
    }
    navigator.clipboard
      .writeText(url)
      .then(() => this.showShareStatus('copied'))
      .catch(() => this.showShareStatus('copy-error'));
  }

  protected shareNative(): void {
    const article = this.article();
    const share = this.nativeShare();
    const url = this.shareUrl();
    if (!article || !share || !url) {
      return;
    }
    void share
      .call(navigator, { title: article.title, url })
      .catch((error: unknown) => {
        if (!this.isAbortError(error)) {
          this.showShareStatus('share-error');
        }
      });
  }

  private nativeShare(): NativeShareFn | null {
    if (typeof navigator === 'undefined') {
      return null;
    }
    const share = (navigator as unknown as { share?: NativeShareFn }).share;
    return typeof share === 'function' ? share : null;
  }

  private resolveShareUrl(): string {
    const article = this.article();
    if (!article) {
      return '';
    }
    const origin = this.siteUrl || this.document.location?.origin || '';
    const canonical = article.canonicalUrl?.trim();
    if (canonical) {
      if (/^https?:\/\//i.test(canonical)) {
        return canonical;
      }
      return `${origin}${canonical.startsWith('/') ? canonical : `/${canonical}`}`;
    }
    return `${origin}/articulos/${encodeURIComponent(article.slug)}`;
  }

  private isAbortError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'name' in error &&
      (error as { name?: unknown }).name === 'AbortError'
    );
  }

  private showShareStatus(status: Exclude<ShareStatus, 'idle'>): void {
    this.shareStatus.set(status);
    this.clearResetTimer();
    this.resetTimer = setTimeout(() => {
      this.shareStatus.set('idle');
      this.resetTimer = null;
    }, SHARE_NOTICE_MS);
  }

  private clearResetTimer(): void {
    if (this.resetTimer !== null) {
      clearTimeout(this.resetTimer);
      this.resetTimer = null;
    }
  }
}
