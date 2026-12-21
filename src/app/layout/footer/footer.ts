import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

const FEED_PATH = '/feed.xml';
const COPY_NOTICE_MS = 3000;

type CopyStatus = 'idle' | 'copied' | 'error';

/**
 * Pie público.
 *
 * No se publican enlaces a redes sociales hasta que existan perfiles oficiales:
 * los iconos genéricos apuntaban a las homepages de las plataformas y no
 * aportaban nada al lector.
 */
@Component({
  selector: 'app-footer',
  imports: [RouterLink],
  templateUrl: './footer.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Footer {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private resetTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly year = new Date().getFullYear();
  protected readonly copyStatus = signal<CopyStatus>('idle');
  protected readonly feedUrl = this.resolveFeedUrl();

  constructor() {
    this.destroyRef.onDestroy(() => this.clearResetTimer());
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
