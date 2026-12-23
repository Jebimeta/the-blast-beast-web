import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  Observable,
  catchError,
  debounceTime,
  distinctUntilChanged,
  forkJoin,
  map,
  of,
  switchMap,
} from 'rxjs';
import { AdminApiService } from '../../../core/api/admin-api.service';
import type {
  AdminArticleDetail,
  AdminArticleStatus,
  ArticleRevision,
  ArticleWriteRequest,
  CategoryAdmin,
  SocialSummaryPlatform,
  SocialSummarySource,
} from '../../../core/api/admin.models';
import type { MediaSummary } from '../../../core/api/article.models';
import { AuthService } from '../../../core/api/auth.service';
import { problemMessage } from '../../../core/api/problem';
import { formatDateTime } from '../../../core/format';
import { NameListInput } from '../shared/name-list-input/name-list-input';

const STATUS_LABELS: Record<AdminArticleStatus, string> = {
  draft: 'Borrador',
  in_review: 'En revisión',
  published: 'Publicado',
  archived: 'Archivado',
};

const STATUS_CLASSES: Record<AdminArticleStatus, string> = {
  draft: 'border-line bg-surface-2 text-muted',
  in_review: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  published: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  archived: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
};

interface SocialPlatformConfig {
  key: SocialSummaryPlatform;
  label: string;
  limit: number;
}

const SOCIAL_PLATFORMS: readonly SocialPlatformConfig[] = [
  { key: 'x', label: 'X', limit: 280 },
  { key: 'facebook', label: 'Facebook', limit: 600 },
  { key: 'instagram', label: 'Instagram', limit: 800 },
  { key: 'whatsapp', label: 'WhatsApp', limit: 400 },
];

const EMPTY_SOCIAL_TEXTS: Record<SocialSummaryPlatform, string> = {
  x: '',
  facebook: '',
  instagram: '',
  whatsapp: '',
};

function normalizeNames(names: string[] | null | undefined): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of names ?? []) {
    const name = raw.trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(name);
  }
  return result;
}

const MAX_COVER_BYTES = 10 * 1024 * 1024;
const COVER_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

interface SaveWithCoverResult {
  article: AdminArticleDetail;
  coverUploaded: boolean;
  coverError: string | null;
}

interface SubmitReviewResult extends SaveWithCoverResult {
  submitted: boolean;
  submitError: string | null;
}

@Component({
  selector: 'app-article-editor-page',
  imports: [ReactiveFormsModule, RouterLink, NameListInput],
  templateUrl: './article-editor-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArticleEditorPage implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly auth = inject(AuthService);

  protected readonly isAdmin = this.auth.isAdmin;
  protected readonly articleId = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly publishing = signal(false);
  protected readonly actionBusy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly preview = signal('');
  protected readonly previewLoading = signal(false);
  protected readonly revisions = signal<ArticleRevision[]>([]);
  protected readonly revisionsLoading = signal(false);
  protected readonly showRevisions = signal(false);
  protected readonly categories = signal<CategoryAdmin[]>([]);
  protected readonly cover = signal<MediaSummary | null>(null);
  protected readonly coverAlt = signal('');
  protected readonly coverCredit = signal('');
  protected readonly coverFile = signal<File | null>(null);
  protected readonly coverPreview = signal<string | null>(null);
  protected readonly coverBusy = signal(false);
  protected readonly coverError = signal<string | null>(null);
  protected readonly status = signal<AdminArticleStatus>('draft');
  protected readonly submittedAt = signal<string | null>(null);
  protected readonly scheduledAt = signal<string | null>(null);
  protected readonly scheduleInput = signal('');
  protected readonly previewActive = signal(false);
  protected readonly previewLinkUrl = signal<string | null>(null);
  protected readonly previewCreatedAt = signal<string | null>(null);
  protected readonly previewBusy = signal(false);
  protected readonly previewError = signal<string | null>(null);
  protected readonly previewCopied = signal(false);
  protected readonly slug = signal('');
  protected readonly publicSlug = signal('');
  protected readonly lastSavedAt = signal<Date | null>(null);
  protected readonly dirty = signal(false);
  protected readonly socialSource = signal<SocialSummarySource | null>(null);
  protected readonly socialTexts = signal<Record<SocialSummaryPlatform, string>>({
    ...EMPTY_SOCIAL_TEXTS,
  });
  protected readonly socialLoading = signal(false);
  protected readonly socialError = signal<string | null>(null);
  protected readonly copiedPlatform = signal<SocialSummaryPlatform | null>(null);
  protected readonly socialPlatforms = SOCIAL_PLATFORMS;

  private suppressDirty = false;
  private coverObjectUrl: string | null = null;
  private readonly coverInput = viewChild<ElementRef<HTMLInputElement>>('coverInput');

  protected readonly form = this.formBuilder.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(200)]],
    slug: ['', [Validators.maxLength(160)]],
    excerpt: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(500)]],
    bodyMd: ['', [Validators.required, Validators.minLength(10)]],
    categoryId: [0, [Validators.required, Validators.min(1)]],
    bandNames: [[] as string[]],
    tagNames: [[] as string[]],
    seoTitle: ['', [Validators.maxLength(200)]],
    seoDescription: ['', [Validators.maxLength(320)]],
    canonicalUrl: ['', [Validators.maxLength(500)]],
  });

  protected readonly isNew = computed(() => this.articleId() === null);
  /** Un redactor solo puede modificar sus borradores; el resto es solo lectura. */
  protected readonly isReadOnly = computed(
    () => !this.isAdmin() && !this.isNew() && this.status() !== 'draft',
  );
  protected readonly statusLabel = computed(() => STATUS_LABELS[this.status()]);
  protected readonly statusClass = computed(() => STATUS_CLASSES[this.status()]);
  protected readonly lastSavedLabel = computed(() => {
    const date = this.lastSavedAt();
    return date
      ? date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
      : '';
  });
  protected readonly coverMetadataDirty = computed(() => {
    const cover = this.cover();
    if (!cover) {
      return false;
    }
    return (
      (cover.altText ?? '').trim() !== this.coverAlt().trim() ||
      (cover.credit ?? '').trim() !== this.coverCredit().trim()
    );
  });
  /** Cualquier operación en curso bloquea el resto de acciones del editor. */
  protected readonly busy = computed(
    () =>
      this.saving() ||
      this.publishing() ||
      this.actionBusy() ||
      this.previewBusy(),
  );

  constructor() {
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (!this.suppressDirty) {
          this.dirty.set(true);
        }
      });

    this.form.controls.bodyMd.valueChanges
      .pipe(debounceTime(500), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((bodyMd) => this.updatePreview(bodyMd));

    this.form.valueChanges
      .pipe(debounceTime(2500), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (
          this.articleId() !== null &&
          this.dirty() &&
          this.form.valid &&
          !this.saving() &&
          !this.loading() &&
          !this.isReadOnly() &&
          !this.publishing() &&
          !this.actionBusy() &&
          !this.previewBusy()
        ) {
          this.save(true);
        }
      });

    this.destroyRef.onDestroy(() => this.releaseCoverObjectUrl());
  }

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const rawId = params.get('id');
        const id = rawId ? Number(rawId) : null;
        this.initialize(Number.isFinite(id) ? id : null);
      });
  }

  protected save(silent = false): void {
    if (this.isReadOnly() || this.busy()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.scrollToFormStart();
      return;
    }

    this.saving.set(true);
    if (!silent) {
      this.error.set(null);
      this.notice.set(null);
    }

    const id = this.articleId();
    const request = this.buildRequest();
    const save$ = id
      ? this.api.updateArticle(id, request)
      : this.api.createArticle(request);

    this.saveWithCover(save$).subscribe({
      next: ({ article, coverUploaded, coverError }) => {
        this.saving.set(false);
        this.lastSavedAt.set(new Date());
        this.applyArticle(article, coverUploaded);
        if (id === null) {
          void this.router.navigate(['/admin/articulos', article.id], {
            replaceUrl: true,
          });
        }
        if (coverError) {
          this.coverError.set(coverError);
          this.error.set(
            'Borrador guardado, pero la portada no se pudo subir. Vuelve a intentarlo desde la ficha.',
          );
          return;
        }
        if (!silent) {
          this.notice.set('Borrador guardado');
        }
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.error.set(problemMessage(error, 'No se pudo guardar el artículo'));
      },
    });
  }

  protected publish(): void {
    if (!this.isAdmin()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.scrollToFormStart();
      return;
    }
    if (this.busy()) {
      return;
    }
    if (!this.cover() && !this.coverFile()) {
      this.error.set('Añade una portada antes de publicar.');
      this.scrollToCover();
      return;
    }

    this.publishing.set(true);
    this.error.set(null);
    this.notice.set(null);

    const id = this.articleId();
    const request = this.buildRequest();
    const save$ = id
      ? this.api.updateArticle(id, request)
      : this.api.createArticle(request);

    this.saveWithCover(save$)
      .pipe(
        switchMap((result) => {
          if (result.coverError) {
            return of(result);
          }
          return this.api
            .publishArticle(result.article.id)
            .pipe(map((article) => ({ ...result, article })));
        }),
      )
      .subscribe({
        next: ({ article, coverUploaded, coverError }) => {
          this.publishing.set(false);
          this.lastSavedAt.set(new Date());
          this.applyArticle(article, coverUploaded);
          if (id === null) {
            void this.router.navigate(['/admin/articulos', article.id], {
              replaceUrl: true,
            });
          }
          if (coverError) {
            this.coverError.set(coverError);
            this.error.set(
              'No se publicó: la portada no se pudo subir. El artículo sigue en borrador.',
            );
            return;
          }
          this.notice.set('Artículo publicado');
        },
        error: (error: unknown) => {
          this.publishing.set(false);
          this.error.set(problemMessage(error, 'No se pudo publicar el artículo'));
        },
      });
  }

  /**
   * El redactor guarda los últimos cambios (incluida la portada si acaba de
   * elegirla) y envía el borrador a revisión. El artículo debe tener portada.
   */
  protected submitReview(): void {
    if (this.isAdmin() || this.isReadOnly() || this.busy()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.scrollToFormStart();
      return;
    }
    if (!this.cover() && !this.coverFile()) {
      this.error.set('Añade una portada antes de enviar a revisión.');
      this.scrollToCover();
      return;
    }

    this.actionBusy.set(true);
    this.error.set(null);
    this.notice.set(null);

    const id = this.articleId();
    const request = this.buildRequest();
    const save$ = id
      ? this.api.updateArticle(id, request)
      : this.api.createArticle(request);

    this.saveWithCover(save$)
      .pipe(
        switchMap((result): Observable<SubmitReviewResult> => {
          if (result.coverError) {
            return of<SubmitReviewResult>({
              ...result,
              submitted: false,
              submitError: null,
            });
          }
          return this.api.submitReview(result.article.id).pipe(
            map(
              (article): SubmitReviewResult => ({
                ...result,
                article,
                submitted: true,
                submitError: null,
              }),
            ),
            catchError((error: unknown) =>
              of<SubmitReviewResult>({
                ...result,
                submitted: false,
                submitError: problemMessage(
                  error,
                  'No se pudo enviar a revisión',
                ),
              }),
            ),
          );
        }),
      )
      .subscribe({
        next: ({ article, coverUploaded, coverError, submitError }) => {
          this.actionBusy.set(false);
          this.lastSavedAt.set(new Date());
          this.applyArticle(article, coverUploaded);
          if (id === null) {
            void this.router.navigate(['/admin/articulos', article.id], {
              replaceUrl: true,
            });
          }
          if (coverError) {
            this.coverError.set(coverError);
            this.error.set(
              'No se envió a revisión: la portada no se pudo subir. El artículo sigue en borrador.',
            );
            return;
          }
          if (submitError) {
            this.error.set(submitError);
            return;
          }
          this.notice.set('Artículo enviado a revisión');
        },
        error: (error: unknown) => {
          this.actionBusy.set(false);
          this.error.set(
            problemMessage(error, 'No se pudo guardar el artículo antes de enviarlo a revisión'),
          );
        },
      });
  }

  protected returnToDraft(): void {
    const id = this.articleId();
    if (id === null || !this.isAdmin() || this.status() !== 'in_review' || this.busy()) {
      return;
    }
    this.runStatusAction(
      this.api.returnToDraft(id),
      'Artículo devuelto a borrador',
    );
  }

  protected updateScheduleInput(event: Event): void {
    this.scheduleInput.set((event.target as HTMLInputElement).value);
  }

  protected schedule(): void {
    const id = this.articleId();
    if (
      id === null ||
      !this.isAdmin() ||
      this.busy() ||
      (this.status() !== 'draft' && this.status() !== 'in_review')
    ) {
      return;
    }
    const raw = this.scheduleInput().trim();
    if (!raw) {
      this.error.set('Elige una fecha y hora para programar la publicación.');
      return;
    }
    const scheduledAt = new Date(raw);
    if (Number.isNaN(scheduledAt.getTime())) {
      this.error.set('La fecha de programación no es válida.');
      return;
    }

    this.actionBusy.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.api
      .scheduleArticle(id, { scheduledAt: scheduledAt.toISOString() })
      .subscribe({
        next: (article) => {
          this.actionBusy.set(false);
          this.scheduleInput.set('');
          this.applyArticle(article);
          this.notice.set('Publicación programada');
        },
        error: (error: unknown) => {
          this.actionBusy.set(false);
          this.error.set(
            problemMessage(error, 'No se pudo programar la publicación'),
          );
        },
      });
  }

  protected cancelSchedule(): void {
    const id = this.articleId();
    if (id === null || !this.isAdmin() || !this.scheduledAt() || this.busy()) {
      return;
    }
    this.runStatusAction(
      this.api.cancelSchedule(id),
      'Programación cancelada',
    );
  }

  protected createPreviewLink(): void {
    const id = this.articleId();
    if (id === null || this.busy()) {
      return;
    }
    const regenerating = this.previewActive();
    this.previewBusy.set(true);
    this.previewError.set(null);
    this.notice.set(null);
    this.api.createPreviewLink(id).subscribe({
      next: (link) => {
        this.previewBusy.set(false);
        this.previewActive.set(true);
        this.previewLinkUrl.set(link.url);
        this.previewCreatedAt.set(link.createdAt);
        this.previewCopied.set(false);
        this.notice.set(
          regenerating
            ? 'Enlace de previsualización regenerado'
            : 'Enlace de previsualización creado',
        );
      },
      error: (error: unknown) => {
        this.previewBusy.set(false);
        this.previewError.set(
          problemMessage(error, 'No se pudo crear el enlace de previsualización'),
        );
      },
    });
  }

  protected revokePreviewLink(): void {
    const id = this.articleId();
    if (id === null || this.busy()) {
      return;
    }
    this.previewBusy.set(true);
    this.previewError.set(null);
    this.notice.set(null);
    this.api.revokePreviewLink(id).subscribe({
      next: () => {
        this.previewBusy.set(false);
        this.previewActive.set(false);
        this.previewLinkUrl.set(null);
        this.previewCreatedAt.set(null);
        this.previewCopied.set(false);
        this.notice.set('Enlace de previsualización revocado');
      },
      error: (error: unknown) => {
        this.previewBusy.set(false);
        this.previewError.set(
          problemMessage(error, 'No se pudo revocar el enlace de previsualización'),
        );
      },
    });
  }

  protected copyPreviewLink(): void {
    const url = this.previewLinkUrl();
    if (!url) {
      return;
    }
    if (!navigator.clipboard) {
      this.previewError.set('Este navegador no permite copiar al portapapeles');
      return;
    }
    navigator.clipboard
      .writeText(url)
      .then(() => {
        this.previewError.set(null);
        this.previewCopied.set(true);
      })
      .catch(() => this.previewError.set('No se pudo copiar el enlace de previsualización'));
  }

  protected unpublish(): void {
    const id = this.articleId();
    if (id === null || !this.isAdmin() || this.busy()) {
      return;
    }
    this.runStatusAction(this.api.unpublishArticle(id), 'Artículo devuelto a borrador');
  }

  protected archive(): void {
    const id = this.articleId();
    if (id === null || !this.isAdmin() || this.busy()) {
      return;
    }
    this.runStatusAction(this.api.archiveArticle(id), 'Artículo archivado');
  }

  protected remove(): void {
    const id = this.articleId();
    if (id === null || !this.isAdmin() || this.busy()) {
      return;
    }
    if (!confirm('¿Eliminar este artículo? Esta acción no se puede deshacer.')) {
      return;
    }
    this.actionBusy.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.api.deleteArticle(id).subscribe({
      next: () => {
        this.actionBusy.set(false);
        void this.router.navigate(['/admin/articulos']);
      },
      error: (error: unknown) => {
        this.actionBusy.set(false);
        this.error.set(problemMessage(error, 'No se pudo eliminar el artículo'));
      },
    });
  }

  protected toggleRevisions(): void {
    const next = !this.showRevisions();
    this.showRevisions.set(next);
    if (next) {
      this.loadRevisions();
    }
  }

  protected scrollToSocial(): void {
    this.document
      .getElementById('social-panel')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected onCoverSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.coverError.set(null);
    if (this.isReadOnly() || !file) {
      input.value = '';
      return;
    }
    if (!COVER_TYPES.has(file.type)) {
      this.coverError.set('Formato no admitido. Usa JPG, PNG, WebP o GIF.');
      input.value = '';
      return;
    }
    if (file.size > MAX_COVER_BYTES) {
      this.coverError.set('La imagen no puede superar 10 MB.');
      input.value = '';
      return;
    }

    this.setPendingCover(file);
    if (this.articleId() !== null) {
      this.uploadCover();
    }
  }

  protected updateCoverAlt(event: Event): void {
    this.coverAlt.set((event.target as HTMLInputElement).value);
  }

  protected updateCoverCredit(event: Event): void {
    this.coverCredit.set((event.target as HTMLInputElement).value);
  }

  protected uploadCover(): void {
    const id = this.articleId();
    const file = this.coverFile();
    if (id === null || !file || this.coverBusy() || this.isReadOnly()) {
      return;
    }

    this.coverBusy.set(true);
    this.coverError.set(null);
    this.api
      .uploadArticleCover(
        id,
        file,
        this.coverAlt().trim() || null,
        this.coverCredit().trim() || null,
      )
      .subscribe({
        next: (article) => {
          this.coverBusy.set(false);
          this.applyArticle(article, true);
          this.notice.set('Portada actualizada');
        },
        error: (error: unknown) => {
          this.coverBusy.set(false);
          this.coverError.set(
            problemMessage(error, 'No se pudo subir la portada'),
          );
        },
      });
  }

  protected saveCoverMetadata(): void {
    const id = this.articleId();
    if (
      id === null ||
      !this.cover() ||
      !this.coverMetadataDirty() ||
      this.coverBusy() ||
      this.isReadOnly()
    ) {
      return;
    }

    this.coverBusy.set(true);
    this.coverError.set(null);
    this.api
      .updateArticleCover(id, {
        altText: this.coverAlt().trim() || null,
        credit: this.coverCredit().trim() || null,
      })
      .subscribe({
        next: (article) => {
          this.coverBusy.set(false);
          this.applyArticle(article, true);
          this.notice.set('Datos de portada guardados');
        },
        error: (error: unknown) => {
          this.coverBusy.set(false);
          this.coverError.set(
            problemMessage(error, 'No se pudieron guardar los datos de la portada'),
          );
        },
      });
  }

  protected removeCover(): void {
    const id = this.articleId();
    const existing = this.cover();
    if (this.isReadOnly() || (!existing && !this.coverFile())) {
      return;
    }
    if (existing && !confirm('¿Quitar la portada de este artículo?')) {
      return;
    }

    this.coverError.set(null);
    if (this.coverFile()) {
      this.setPendingCover(null);
    }
    if (!existing || id === null) {
      return;
    }

    this.coverBusy.set(true);
    this.api.deleteArticleCover(id).subscribe({
      next: (article) => {
        this.coverBusy.set(false);
        this.applyArticle(article, true);
        this.notice.set('Portada eliminada');
      },
      error: (error: unknown) => {
        this.coverBusy.set(false);
        this.coverError.set(
          problemMessage(error, 'No se pudo quitar la portada'),
        );
      },
    });
  }

  protected restore(revision: ArticleRevision): void {
    const id = this.articleId();
    if (id === null || this.isReadOnly() || this.busy()) {
      return;
    }
    if (!confirm(`¿Restaurar la versión «${revision.title}»?`)) {
      return;
    }
    this.actionBusy.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.api.restoreRevision(id, revision.id).subscribe({
      next: (article) => {
        this.actionBusy.set(false);
        this.applyArticle(article);
        this.notice.set('Revisión restaurada');
        this.loadRevisions();
      },
      error: (error: unknown) => {
        this.actionBusy.set(false);
        this.error.set(problemMessage(error, 'No se pudo restaurar la revisión'));
      },
    });
  }

  protected revisionDate(value: string): string {
    return formatDateTime(value);
  }

  protected dateTime(value: string | null | undefined): string {
    return formatDateTime(value);
  }

  protected generateSocialSummary(): void {
    const id = this.articleId();
    if (id === null || this.socialLoading() || !this.isAdmin()) {
      return;
    }

    this.socialLoading.set(true);
    this.socialError.set(null);
    this.copiedPlatform.set(null);
    this.api.generateSocialSummary(id).subscribe({
      next: (response) => {
        this.socialLoading.set(false);
        this.socialSource.set(response.source);
        this.socialTexts.set({ ...response.variants });
      },
      error: (error: unknown) => {
        this.socialLoading.set(false);
        this.socialError.set(problemMessage(error, 'No se pudo generar el resumen'));
      },
    });
  }

  protected socialText(platform: SocialSummaryPlatform): string {
    return this.socialTexts()[platform];
  }

  protected updateSocialText(platform: SocialSummaryPlatform, event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.socialTexts.update((texts) => ({ ...texts, [platform]: value }));
  }

  protected copySocialText(platform: SocialSummaryPlatform): void {
    const text = this.socialText(platform).trim();
    if (!text) {
      return;
    }
    if (!navigator.clipboard) {
      this.socialError.set('Este navegador no permite copiar al portapapeles');
      return;
    }
    navigator.clipboard
      .writeText(text)
      .then(() => {
        this.socialError.set(null);
        this.copiedPlatform.set(platform);
        setTimeout(() => {
          if (this.copiedPlatform() === platform) {
            this.copiedPlatform.set(null);
          }
        }, 2000);
      })
      .catch(() => this.socialError.set('No se pudo copiar el texto'));
  }

  protected socialShareUrl(platform: SocialSummaryPlatform): string {
    const text = this.socialText(platform).trim();
    if (!text || platform === 'instagram') {
      return '';
    }
    if (platform === 'facebook') {
      const url = this.shareArticleUrl();
      return url
        ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
        : '';
    }
    if (platform === 'x') {
      return `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
    }
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  private scrollToFormStart(): void {
    this.document
      .getElementById('article-form')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  private shareArticleUrl(): string {
    const canonical = this.form.controls.canonicalUrl.value.trim();
    if (canonical) {
      return canonical;
    }
    const slug = this.publicSlug() || this.form.controls.slug.value.trim();
    if (!slug) {
      return '';
    }
    const origin = this.document.location?.origin ?? '';
    return `${origin}/articulos/${slug}`;
  }

  private resetSocialSummary(): void {
    this.socialSource.set(null);
    this.socialTexts.set({ ...EMPTY_SOCIAL_TEXTS });
    this.socialLoading.set(false);
    this.socialError.set(null);
    this.copiedPlatform.set(null);
  }

  private initialize(id: number | null): void {
    this.articleId.set(id);
    this.loading.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.actionBusy.set(false);
    this.submittedAt.set(null);
    this.scheduledAt.set(null);
    this.scheduleInput.set('');
    this.previewActive.set(false);
    this.previewLinkUrl.set(null);
    this.previewCreatedAt.set(null);
    this.previewBusy.set(false);
    this.previewError.set(null);
    this.previewCopied.set(false);
    this.resetSocialSummary();

    forkJoin({
      categories: this.api.listCategories(),
      article: id === null ? of(null) : this.api.getArticle(id),
    }).subscribe({
      next: ({ categories, article }) => {
        this.categories.set(categories);
        if (article) {
          this.applyArticle(article, true);
          this.loadRevisions();
        } else {
          this.resetForNew();
        }
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(problemMessage(error, 'No se pudo cargar el artículo'));
      },
    });
  }

  private applyArticle(article: AdminArticleDetail, syncCover = false): void {
    this.suppressDirty = true;
    this.form.patchValue({
      title: article.title,
      slug: article.slug,
      excerpt: article.excerpt,
      bodyMd: article.bodyMd,
      categoryId: article.category.id,
      bandNames: article.bands.map((band) => band.name),
      tagNames: article.tags.map((tag) => tag.name),
      seoTitle: article.seoTitle ?? '',
      seoDescription: article.seoDescription ?? '',
      canonicalUrl: article.canonicalUrl ?? '',
    });
    this.status.set(article.status);
    this.submittedAt.set(article.submittedAt ?? null);
    this.scheduledAt.set(article.scheduledAt ?? null);
    this.previewActive.set(article.previewActive);
    if (!article.previewActive) {
      this.previewLinkUrl.set(null);
      this.previewCreatedAt.set(null);
      this.previewCopied.set(false);
    }
    this.slug.set(article.slug);
    this.publicSlug.set(article.slug);
    this.preview.set(article.bodyHtml);
    this.dirty.set(false);
    this.suppressDirty = false;
    if (!this.isAdmin() && article.status !== 'draft') {
      this.form.disable({ emitEvent: false });
    } else {
      this.form.enable({ emitEvent: false });
    }
    if (syncCover) {
      this.applyCover(article.cover ?? null);
    }
  }

  private resetForNew(): void {
    this.suppressDirty = true;
    this.form.enable({ emitEvent: false });
    this.form.reset({
      title: '',
      slug: '',
      excerpt: '',
      bodyMd: '',
      categoryId: this.categories()[0]?.id ?? 0,
      bandNames: [],
      tagNames: [],
      seoTitle: '',
      seoDescription: '',
      canonicalUrl: '',
    });
    this.status.set('draft');
    this.submittedAt.set(null);
    this.scheduledAt.set(null);
    this.scheduleInput.set('');
    this.previewActive.set(false);
    this.previewLinkUrl.set(null);
    this.previewCreatedAt.set(null);
    this.previewBusy.set(false);
    this.previewError.set(null);
    this.previewCopied.set(false);
    this.actionBusy.set(false);
    this.slug.set('');
    this.publicSlug.set('');
    this.preview.set('');
    this.revisions.set([]);
    this.lastSavedAt.set(null);
    this.dirty.set(false);
    this.suppressDirty = false;
    this.applyCover(null);
  }

  private buildRequest(): ArticleWriteRequest {
    const value = this.form.getRawValue();
    return {
      title: value.title.trim(),
      slug: value.slug.trim() || null,
      excerpt: value.excerpt.trim(),
      bodyMd: value.bodyMd,
      categoryId: Number(value.categoryId),
      bandNames: normalizeNames(value.bandNames),
      tagNames: normalizeNames(value.tagNames),
      seoTitle: value.seoTitle.trim() || null,
      seoDescription: value.seoDescription.trim() || null,
      canonicalUrl: value.canonicalUrl.trim() || null,
    };
  }

  private saveWithCover(
    save$: Observable<AdminArticleDetail>,
  ): Observable<SaveWithCoverResult> {
    const pending = this.coverFile();
    return save$.pipe(
      switchMap((article) => {
        if (!pending) {
          return of({ article, coverUploaded: false, coverError: null });
        }
        return this.api
          .uploadArticleCover(
            article.id,
            pending,
            this.coverAlt().trim() || null,
            this.coverCredit().trim() || null,
          )
          .pipe(
            map((updated) => ({
              article: updated,
              coverUploaded: true,
              coverError: null,
            })),
            catchError((error: unknown) =>
              of({
                article,
                coverUploaded: false,
                coverError: problemMessage(
                  error,
                  'No se pudo subir la portada',
                ),
              }),
            ),
          );
      }),
    );
  }

  private scrollToCover(): void {
    this.document
      .getElementById('cover-panel')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  private setPendingCover(file: File | null): void {
    this.releaseCoverObjectUrl();
    this.coverFile.set(file);
    if (file) {
      this.coverObjectUrl = URL.createObjectURL(file);
      this.coverPreview.set(this.coverObjectUrl);
    } else {
      this.coverPreview.set(this.coverThumb(this.cover()));
    }
  }

  private applyCover(cover: MediaSummary | null): void {
    this.releaseCoverObjectUrl();
    this.coverFile.set(null);
    this.cover.set(cover);
    this.coverAlt.set(cover?.altText ?? '');
    this.coverCredit.set(cover?.credit ?? '');
    this.coverPreview.set(this.coverThumb(cover));
    this.coverError.set(null);
    const input = this.coverInput()?.nativeElement;
    if (input) {
      input.value = '';
    }
  }

  private coverThumb(cover: MediaSummary | null): string | null {
    if (!cover) {
      return null;
    }
    return (
      cover.variants?.find((variant) => variant.kind === 'thumb')?.url ??
      cover.url
    );
  }

  private releaseCoverObjectUrl(): void {
    if (this.coverObjectUrl) {
      URL.revokeObjectURL(this.coverObjectUrl);
      this.coverObjectUrl = null;
    }
  }

  private updatePreview(bodyMd: string): void {
    if (!bodyMd || !bodyMd.trim()) {
      this.preview.set('');
      return;
    }
    this.previewLoading.set(true);
    this.api.previewMarkdown(bodyMd).subscribe({
      next: (response) => {
        this.preview.set(response.bodyHtml);
        this.previewLoading.set(false);
      },
      error: () => {
        this.previewLoading.set(false);
      },
    });
  }

  private loadRevisions(): void {
    const id = this.articleId();
    if (id === null) {
      return;
    }
    this.revisionsLoading.set(true);
    this.api.listRevisions(id).subscribe({
      next: (revisions) => {
        this.revisions.set(revisions);
        this.revisionsLoading.set(false);
      },
      error: () => {
        this.revisionsLoading.set(false);
      },
    });
  }

  private runStatusAction(action: Observable<AdminArticleDetail>, message: string): void {
    if (this.busy()) {
      return;
    }
    this.actionBusy.set(true);
    this.error.set(null);
    this.notice.set(null);
    action.subscribe({
      next: (article) => {
        this.actionBusy.set(false);
        this.applyArticle(article);
        this.notice.set(message);
      },
      error: (error: unknown) => {
        this.actionBusy.set(false);
        this.error.set(problemMessage(error, 'La operación no se pudo completar'));
      },
    });
  }
}
