import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BackToTop } from './layout/back-to-top/back-to-top';
import { Footer } from './layout/footer/footer';
import { Header } from './layout/header/header';
import { PageLoadingService } from './layout/page-skeleton/page-loading.service';
import { PageSkeleton } from './layout/page-skeleton/page-skeleton';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer, BackToTop, PageSkeleton],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly pageLoading = inject(PageLoadingService);
}
