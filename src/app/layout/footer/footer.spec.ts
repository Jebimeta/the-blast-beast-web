import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Footer } from './footer';

const originalClipboard = Object.getOwnPropertyDescriptor(
  navigator,
  'clipboard',
);
let writeText: ReturnType<typeof vi.fn>;

function createFixture(): ComponentFixture<Footer> {
  const fixture = TestBed.createComponent(Footer);
  fixture.detectChanges();
  return fixture;
}

function rssButton(fixture: ComponentFixture<Footer>): HTMLButtonElement {
  const button = fixture.nativeElement.querySelector(
    'button[aria-label="Copiar la URL del feed RSS"]',
  );
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error('No se encontró el botón RSS del pie');
  }
  return button;
}

function statusText(fixture: ComponentFixture<Footer>): string {
  const status = fixture.nativeElement.querySelector('[role="status"]');
  return (status?.textContent ?? '').trim();
}

function expectedFeedUrl(): string {
  try {
    return new URL('/feed.xml', document.baseURI).href;
  } catch {
    return '/feed.xml';
  }
}

describe('Footer', () => {
  beforeEach(async () => {
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    await TestBed.configureTestingModule({
      imports: [Footer],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => {
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  it('enlaza la agenda y las páginas legales, y ofrece copiar el feed', () => {
    const fixture = createFixture();

    const links = Array.from(
      fixture.nativeElement.querySelectorAll(
        'nav[aria-label="Enlaces del pie"] a',
      ),
    ) as HTMLAnchorElement[];

    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Noticias',
      'Lanzamientos',
      'Buscar',
      'Agenda',
      'Sobre',
      'Contacto',
      'Privacidad',
      'Aviso legal',
    ]);

    const hrefs = links.map((link) => link.getAttribute('href'));
    expect(hrefs).toContain('/articulos');
    expect(hrefs).toContain('/lanzamientos');
    expect(hrefs).toContain('/agenda');
    expect(hrefs).toContain('/privacidad');
    expect(hrefs).toContain('/aviso-legal');
    expect(
      fixture.nativeElement.querySelector('a[href="/feed.xml"]'),
    ).toBeNull();
    expect(rssButton(fixture).textContent?.trim()).toBe('RSS');
  });

  it('copia la URL del feed y limpia la confirmación pasado el tiempo', async () => {
    vi.useFakeTimers();
    try {
      const fixture = createFixture();

      rssButton(fixture).click();
      await Promise.resolve();
      fixture.detectChanges();

      expect(writeText).toHaveBeenCalledWith(expectedFeedUrl());
      expect(statusText(fixture)).toContain('Enlace copiado');
      expect(statusText(fixture)).toContain('lector de RSS');

      vi.advanceTimersByTime(3000);
      fixture.detectChanges();
      expect(statusText(fixture)).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });

  it('avisa si el navegador no permite copiar el enlace', () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    });
    const fixture = createFixture();

    rssButton(fixture).click();
    fixture.detectChanges();

    expect(statusText(fixture)).toContain('No se pudo copiar');
    expect(statusText(fixture)).toContain(expectedFeedUrl());
  });

  it('no publica redes sociales mientras no haya perfiles reales', () => {
    const fixture = createFixture();

    expect(
      fixture.nativeElement.querySelector('nav[aria-label="Redes sociales"]'),
    ).toBeNull();
    expect(
      fixture.nativeElement.querySelectorAll('a[target="_blank"]'),
    ).toHaveLength(0);
  });
});
