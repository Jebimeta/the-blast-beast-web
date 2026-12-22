import { expect, test } from '@playwright/test';
import { SEED_ARTICLE } from './support';

test.describe('Portal público', () => {
  test('la portada renderiza el destacado y las últimas noticias', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page).toHaveTitle(/The Blast Beast/);
    await expect(page.locator('main#contenido h1')).toBeVisible();

    const ticker = page.getByRole('region', { name: 'Última hora' });
    await expect(ticker).toBeVisible();
    await expect(ticker.getByRole('link')).toHaveCount(5);
    const track = ticker.locator('.ticker-track');
    await expect(track).toHaveCSS('animation-name', /ticker-slide$/);
    await expect(track).toHaveCSS('animation-play-state', 'running');
    const pause = ticker.getByRole('button', {
      name: 'Pausar la cinta de última hora',
    });
    await expect(pause).toBeVisible();
    await pause.click();
    await expect(
      ticker.getByRole('button', { name: 'Reanudar la cinta de última hora' }),
    ).toBeVisible();
    await expect(track).toHaveCSS('animation-play-state', 'paused');
    await ticker
      .getByRole('button', { name: 'Reanudar la cinta de última hora' })
      .click();
    await expect(track).toHaveCSS('animation-play-state', 'running');
    // La pausa por hover y por foco del teclado dentro de la cinta se mantiene.
    await ticker.locator('.ticker-viewport').hover();
    await expect(track).toHaveCSS('animation-play-state', 'paused');
    await page.mouse.move(0, 0);
    await expect(track).toHaveCSS('animation-play-state', 'running');
    await ticker.locator('ul:not([aria-hidden]) a').first().focus();
    await expect(track).toHaveCSS('animation-play-state', 'paused');
    await pause.focus();
    await expect(track).toHaveCSS('animation-play-state', 'running');

    const sections = page.getByRole('navigation', { name: 'Secciones' });
    await expect(sections).toBeVisible();
    await expect(sections.getByRole('link')).toHaveText([
      'Inicio',
      'Noticias',
      'Lanzamientos',
      'Agenda',
    ]);
    await expect(
      sections.getByRole('link', { name: 'Inicio', exact: true }),
    ).toHaveAttribute('href', '/');
    await expect(
      sections.getByRole('link', { name: 'Noticias', exact: true }),
    ).toHaveAttribute('href', '/articulos');
    await expect(
      sections.getByRole('link', { name: 'Lanzamientos', exact: true }),
    ).toHaveAttribute('href', '/lanzamientos');
    await expect(
      sections.getByRole('link', { name: 'Agenda', exact: true }),
    ).toHaveAttribute('href', '/agenda');
    await expect(
      page.locator('main#contenido a[href^="/categorias/"]'),
    ).toHaveCount(0);
    await expect(
      page.getByRole('link', { name: /Metallica anuncia una gira/i }).first(),
    ).toBeVisible();

    // La portada no repite el mismo artículo como titular, secundario y última
    // noticia, ni dentro de cada bloque.
    const hero = page.locator('main#contenido > section').first();
    const leadHref = await hero
      .locator('h1 a[href^="/articulos/"]')
      .getAttribute('href');
    expect(leadHref).toBeTruthy();
    const secondaryHrefs = await hero
      .locator('ul li a[href^="/articulos/"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    expect(secondaryHrefs.length).toBeGreaterThan(0);

    const latestSection = page.locator('main#contenido section').filter({
      has: page.getByRole('heading', { name: 'Últimas noticias', exact: true }),
    });
    await expect(latestSection).toBeVisible();
    const latestHrefs = await latestSection
      .locator('app-article-card a[href^="/articulos/"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    expect(latestHrefs.length).toBeGreaterThan(0);
    expect(latestHrefs.length).toBeLessThanOrEqual(6);

    const homeArticleHrefs = [leadHref!, ...secondaryHrefs, ...latestHrefs].filter(
      (href): href is string => Boolean(href),
    );
    expect(new Set(homeArticleHrefs).size).toBe(homeArticleHrefs.length);
  });

  test('la portada adelanta los próximos lanzamientos y conciertos', async ({
    page,
  }) => {
    await page.goto('/');

    const releases = page.getByRole('region', {
      name: 'Próximos lanzamientos',
    });
    await expect(releases).toBeVisible();
    await expect(
      releases.getByRole('heading', {
        name: 'Próximos lanzamientos',
        level: 2,
      }),
    ).toBeVisible();
    await expect(releases).toContainText('En el radar');
    const releasesLink = releases.getByRole('link', {
      name: 'Ver todos los lanzamientos',
    });
    await expect(releasesLink).toBeVisible();
    await expect(releasesLink).toContainText('Ver todos →');
    await expect(releasesLink).toHaveAttribute('href', '/lanzamientos');

    const releaseItems = releases.getByRole('listitem');
    await expect(releaseItems).toHaveCount(3);

    const firstRelease = releaseItems.nth(0);
    await expect(firstRelease).toContainText('Nightwish');
    await expect(firstRelease).toContainText('Decades of Silence');
    await expect(firstRelease).toContainText('Recopilatorio');
    await expect(firstRelease).toContainText('Metal Sinfónico');
    await expect(firstRelease).toContainText('Nuclear Blast');
    await expect(firstRelease).not.toContainText('Destacado');
    await expect(firstRelease.locator('time')).toHaveAttribute(
      'datetime',
      /^\d{4}-\d{2}-\d{2}$/,
    );

    const secondRelease = releaseItems.nth(1);
    await expect(secondRelease).toContainText('Gojira');
    await expect(secondRelease).toContainText('The Silent Tide');
    await expect(secondRelease).toContainText('Single');
    await expect(secondRelease).toContainText('Death Metal');

    const featuredRelease = releaseItems.nth(2);
    await expect(featuredRelease).toContainText('Metallica');
    await expect(featuredRelease).toContainText('The Forge of Fury');
    await expect(featuredRelease).toContainText('Álbum');
    await expect(featuredRelease).toContainText('Destacado');
    await expect(featuredRelease).toContainText('Thrash Metal');
    await expect(featuredRelease).toContainText('Blackened Recordings');

    // El seed no trae enlaces de escucha: no se inventan enlaces externos.
    await expect(
      releases.getByRole('link', { name: /Escuchar/i }),
    ).toHaveCount(0);

    const concerts = page.getByRole('region', { name: 'Próximos conciertos' });
    await expect(concerts).toBeVisible();
    await expect(
      concerts.getByRole('heading', { name: 'Próximos conciertos', level: 2 }),
    ).toBeVisible();
    await expect(concerts).toContainText('Agenda');
    const agendaLink = concerts.getByRole('link', {
      name: 'Ver agenda de conciertos',
    });
    await expect(agendaLink).toBeVisible();
    await expect(agendaLink).toContainText('Ver agenda →');
    await expect(agendaLink).toHaveAttribute('href', '/agenda');

    const concertItems = concerts.getByRole('listitem');
    await expect(concertItems).toHaveCount(3);

    const firstConcert = concertItems.nth(0);
    await expect(firstConcert).toContainText('Iron Maiden: Run For Your Lives');
    await expect(firstConcert).toContainText('WiZink Center');
    await expect(firstConcert).toContainText('Madrid');
    await expect(firstConcert.locator('time')).toHaveAttribute(
      'datetime',
      /^\d{4}-\d{2}-\d{2}T/,
    );
    await expect(
      firstConcert.getByRole('link', { name: 'Iron Maiden: Run For Your Lives' }),
    ).toHaveAttribute('href', '/agenda#demo-iron-maiden-madrid');

    const secondConcert = concertItems.nth(1);
    await expect(secondConcert).toContainText('Nightwish: Yesterwynde Tour');
    await expect(secondConcert).toContainText('Palau Sant Jordi');
    await expect(secondConcert).toContainText('Barcelona');
    await expect(
      secondConcert.getByRole('link', { name: 'Nightwish: Yesterwynde Tour' }),
    ).toHaveAttribute('href', '/agenda#demo-nightwish-barcelona');

    const thirdConcert = concertItems.nth(2);
    await expect(thirdConcert).toContainText('Ghost: Skeletá Ritual');
    await expect(thirdConcert).toContainText('Movistar Arena');
    await expect(thirdConcert).toContainText('Madrid');
    await expect(
      thirdConcert.getByRole('link', { name: 'Ghost: Skeletá Ritual' }),
    ).toHaveAttribute('href', '/agenda#demo-ghost-madrid');

    // El enlace de un concierto lleva a la agenda y posiciona su ficha.
    await firstConcert
      .getByRole('link', { name: 'Iron Maiden: Run For Your Lives' })
      .click();
    await expect(page).toHaveURL(/\/agenda#demo-iron-maiden-madrid$/);
    await expect(page.locator('#demo-iron-maiden-madrid')).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Migas de pan' }),
    ).toContainText('Agenda');
  });

  test('la cinta de última hora respeta prefers-reduced-motion', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    const ticker = page.getByRole('region', { name: 'Última hora' });
    await expect(ticker).toBeVisible();
    await expect(ticker.locator('.ticker-track')).toHaveCSS(
      'animation-name',
      'none',
    );
    await expect(ticker.locator('.ticker-group--clone')).toBeHidden();
    await expect(ticker.locator('.ticker-toggle')).toBeHidden();
  });

  test('la cinta de última hora aparece en las secciones', async ({ page }) => {
    const paths = [
      '/articulos',
      '/lanzamientos',
      `/articulos/${SEED_ARTICLE}`,
      '/buscar?q=metallica',
      '/bandas/metallica',
    ];

    for (const path of paths) {
      await page.goto(path);
      const ticker = page.getByRole('region', { name: 'Última hora' });
      await expect(ticker, `cinta en ${path}`).toBeVisible();
      await expect(ticker.getByRole('link')).toHaveCount(5);
    }
  });

  test('el botón de volver arriba aparece al bajar y regresa al inicio', async ({
    page,
  }) => {
    await page.goto('/articulos');

    const button = page.getByRole('button', { name: 'Volver arriba' });
    await expect(button).toBeHidden();

    await page.evaluate(() => {
      document.documentElement.scrollTop = document.documentElement.scrollHeight;
    });
    await expect(button).toBeVisible();

    await button.click();
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeLessThan(50);
  });

  test('el detalle de un artículo muestra cuerpo, autor, lectura, etiquetas y compartir', async ({
    page,
  }) => {
    await page.context().grantPermissions([
      'clipboard-read',
      'clipboard-write',
    ]);
    await page.goto(`/articulos/${SEED_ARTICLE}`);

    await expect(page.locator('main#contenido h1')).toContainText(
      'Metallica anuncia una gira europea',
    );
    await expect(page.locator('.article-body')).toContainText('Metallica');
    await expect(page.locator('main#contenido')).toContainText(
      'Redacción Blast Beast',
    );
    await expect(page.locator('time[datetime]').first()).toBeVisible();
    await expect(page.locator('main#contenido')).toContainText(
      /\d+ min de lectura/,
    );

    const tags = page.getByRole('region', { name: 'Etiquetas' });
    await expect(tags).toBeVisible();
    await expect(tags.getByRole('link')).toHaveCount(1);
    await expect(
      tags.getByRole('link', { name: 'Giras', exact: true }),
    ).toHaveAttribute('href', '/articulos?tag=giras');

    const bands = page.getByRole('region', { name: 'Bandas mencionadas' });
    await expect(bands.getByRole('link', { name: /Metallica/ })).toHaveAttribute(
      'href',
      '/bandas/metallica',
    );

    const related = page.getByRole('region', {
      name: 'Noticias anteriores',
    });
    await expect(related).toBeVisible();
    await expect(related.getByRole('link').first()).toBeVisible();

    const share = page.getByRole('region', { name: 'Compartir' });
    await expect(share).toBeVisible();
    // Chromium de escritorio no ofrece Web Share: no se inventa el botón nativo.
    await expect(
      share.getByRole('button', { name: 'Compartir', exact: true }),
    ).toHaveCount(0);
    const articleUrl = new URL(
      `/articulos/${SEED_ARTICLE}`,
      page.url(),
    ).href;

    const whatsapp = share.getByRole('link', {
      name: /Compartir en WhatsApp/,
    });
    await expect(whatsapp).toHaveAttribute('href', /^https:\/\/wa\.me\/\?text=/);
    await expect(whatsapp).toHaveAttribute('target', '_blank');
    expect(
      new URL((await whatsapp.getAttribute('href')) ?? '').searchParams.get(
        'text',
      ),
    ).toContain(articleUrl);

    const x = share.getByRole('link', { name: /Compartir en X/ });
    await expect(x).toHaveAttribute('target', '_blank');
    expect(
      new URL((await x.getAttribute('href')) ?? '').searchParams.get('url'),
    ).toBe(articleUrl);

    const facebook = share.getByRole('link', {
      name: /Compartir en Facebook/,
    });
    await expect(facebook).toHaveAttribute('target', '_blank');
    expect(
      new URL((await facebook.getAttribute('href')) ?? '').searchParams.get(
        'u',
      ),
    ).toBe(articleUrl);

    await share.getByRole('button', { name: 'Copiar enlace' }).click();
    await expect(share.getByRole('status')).toContainText(
      'Enlace copiado al portapapeles.',
    );
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      articleUrl,
    );

    const breadcrumbs = page.getByRole('navigation', {
      name: 'Migas de pan',
    });
    await expect(breadcrumbs).toContainText('Inicio');
    await expect(
      breadcrumbs.getByRole('link', { name: 'Noticias', exact: true }),
    ).toHaveAttribute('href', '/articulos');
    await expect(breadcrumbs).toContainText('Metallica anuncia una gira');
    await expect(
      page.locator('main#contenido a[href^="/categorias/"]'),
    ).toHaveCount(0);
  });

  test('las etiquetas del detalle filtran Noticias y permiten volver al archivo', async ({
    page,
  }) => {
    await page.goto(`/articulos/${SEED_ARTICLE}`);

    await page
      .getByRole('region', { name: 'Etiquetas' })
      .getByRole('link', { name: 'Giras', exact: true })
      .click();

    await expect(page).toHaveURL(/\/articulos\?tag=giras$/);
    await expect(
      page.getByRole('heading', {
        name: 'Noticias sobre «Giras»',
        exact: true,
      }),
    ).toBeVisible();
    await expect(page).toHaveTitle(
      'Noticias sobre «Giras» — The Blast Beast',
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/articulos\?tag=giras$/,
    );
    await expect(page.locator('main#contenido')).toContainText(
      'Etiqueta: Giras',
    );
    const cards = page.locator('main#contenido article');
    await expect(cards).toHaveCount(2);
    await expect(cards.first()).toContainText(
      'Metallica anuncia una gira europea',
    );
    await expect(cards.last()).toContainText('Sabaton anuncia tres fechas');
    await expect(cards.first()).toContainText(/\d+ min de lectura/);
    await expect(cards.filter({ hasText: 'Resurrection Fest' })).toHaveCount(0);

    await page.getByRole('link', { name: 'Quitar filtro' }).click();
    await expect(page).toHaveURL(/\/articulos$/);
    await expect(
      page.getByRole('heading', { name: 'Todas las noticias', exact: true }),
    ).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/articulos$/,
    );
    await expect(page.locator('main#contenido')).not.toContainText('Etiqueta:');

    await page.goto('/articulos?tag=no-existe');
    await expect(
      page.getByRole('heading', {
        name: 'Noticias sobre «No Existe»',
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.locator('main#contenido')).toContainText(
      'No hay noticias con la etiqueta «No Existe»',
    );
    await expect(
      page.getByRole('link', { name: 'Ver todas las noticias' }),
    ).toHaveAttribute('href', '/articulos');
  });

  test('el detalle usa el menú nativo de compartir si el navegador lo ofrece', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const target = window as typeof window & { __shareCalls?: ShareData[] };
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: (data: ShareData) => {
          target.__shareCalls = [...(target.__shareCalls ?? []), data];
          return Promise.resolve();
        },
      });
    });
    await page.goto(`/articulos/${SEED_ARTICLE}`);

    const share = page.getByRole('region', { name: 'Compartir' });
    const native = share.getByRole('button', {
      name: 'Compartir',
      exact: true,
    });
    await expect(native).toBeVisible();
    await native.click();

    const calls = await page.evaluate(
      () =>
        (window as typeof window & { __shareCalls?: ShareData[] })
          .__shareCalls ?? [],
    );
    expect(calls).toHaveLength(1);
    expect(calls[0].title).toBe(
      'Metallica anuncia una gira europea de estadios en 2027',
    );
    expect(calls[0].url).toBe(
      new URL(`/articulos/${SEED_ARTICLE}`, page.url()).href,
    );
  });

  test('Noticias reúne todos los artículos publicados sin filtrar por categoría', async ({
    page,
  }) => {
    await page.goto('/articulos');

    await expect(
      page.getByRole('heading', { name: 'Todas las noticias', exact: true }),
    ).toBeVisible();
    await expect(page.locator('main#contenido')).toContainText(
      'Todas las noticias de heavy metal',
    );
    await expect(page.getByText(/^\d+ noticias$/)).toHaveCount(0);
    await page.context().grantPermissions([
      'clipboard-read',
      'clipboard-write',
    ]);
    const feedButton = page.getByRole('button', {
      name: 'Suscribirse al feed',
    });
    await expect(feedButton).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Suscribirse al feed' }),
    ).toHaveCount(0);
    await feedButton.click();
    await expect(
      page.locator('main#contenido').getByRole('status'),
    ).toContainText('Enlace copiado');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      new URL('/feed.xml', page.url()).href,
    );

    // El RSS del pie copia la misma URL absoluta que el botón de Noticias.
    const footer = page.getByRole('contentinfo');
    const footerRss = footer.getByRole('button', {
      name: 'Copiar la URL del feed RSS',
    });
    await expect(footerRss).toBeVisible();
    await expect(footer.locator('a[href="/feed.xml"]')).toHaveCount(0);
    await footerRss.click();
    await expect(footer.getByRole('status')).toContainText('Enlace copiado');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      new URL('/feed.xml', page.url()).href,
    );

    const published = [
      { text: 'Metallica anuncia una gira europea', category: 'Conciertos' },
      { text: 'Judas Priest entra al estudio', category: 'Lanzamientos' },
      { text: 'El Resurrection Fest desvela el cartel', category: 'Conciertos' },
      { text: 'Mikael', category: 'Entrevistas' },
      { text: 'Gojira estrena', category: 'Lanzamientos' },
      { text: 'Sabaton anuncia tres fechas', category: 'Conciertos' },
      { text: 'Iron Maiden prepara un documental', category: 'Noticias' },
      { text: 'Nightwish anuncia un parón', category: 'Noticias' },
    ];
    const seen = new Map<string, number>();
    const cards = page.locator('main#contenido article');

    // Recorre todas las páginas del listado: los artículos publicados deben
    // aparecer una sola vez, con su categoría como etiqueta visual.
    for (let pageNumber = 1; ; pageNumber++) {
      await expect(cards.first()).toBeVisible();
      expect(await cards.count()).toBeGreaterThanOrEqual(pageNumber === 1 ? 6 : 1);
      await expect(
        page.locator('main#contenido a[href^="/categorias/"]'),
      ).toHaveCount(0);
      await expect(page.locator('main#contenido')).not.toContainText(
        'Artículo archivado',
      );
      await expect(page.locator('main#contenido')).not.toContainText(
        'Artículo en borrador',
      );

      for (const cardText of await cards.allTextContents()) {
        for (const { text, category } of published) {
          if (cardText.includes(text)) {
            expect(cardText, `categoría de «${text}»`).toContain(category);
            seen.set(text, (seen.get(text) ?? 0) + 1);
          }
        }
      }

      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        pageNumber === 1
          ? /\/articulos$/
          : new RegExp(`/articulos\\?page=${pageNumber - 1}$`),
      );

      const next = page.getByRole('button', { name: 'Siguiente →' });
      if ((await next.count()) === 0 || (await next.isDisabled())) {
        break;
      }
      await next.click();
      await expect(page).toHaveURL(
        new RegExp(`/articulos\\?page=${pageNumber}$`),
      );
      await expect(
        page.locator('nav[aria-label="Paginación"] span'),
      ).toContainText(`${pageNumber + 1} / `);
    }

    for (const { text } of published) {
      expect(seen.get(text), `tarjeta de «${text}»`).toBe(1);
    }
  });

  test('muestra un esqueleto cuando la navegación tarda en resolver', async ({
    page,
  }) => {
    await page.goto('/sobre');

    // La página de destino tarda casi un segundo en resolver sus datos.
    await page.route('**/api/v1/articles**', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 900));
      await route.continue();
    });

    await page
      .getByRole('navigation', { name: 'Secciones' })
      .getByRole('link', { name: 'Noticias', exact: true })
      .click();

    const skeleton = page
      .getByRole('status')
      .filter({ hasText: 'Cargando la página' });
    await expect(skeleton).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Todas las noticias', exact: true }),
    ).toHaveCount(0);

    await expect(
      page.getByRole('heading', { name: 'Todas las noticias', exact: true }),
    ).toBeVisible();
    await expect(skeleton).toHaveCount(0);
  });

  test('las categorías y el radar anteriores redirigen a las nuevas secciones', async ({
    page,
  }) => {
    await page.goto('/categorias/noticias?page=1');
    await expect(page).toHaveURL(/\/articulos\?page=1$/);
    await expect(
      page.getByRole('heading', { name: 'Todas las noticias', exact: true }),
    ).toBeVisible();

    await page.goto('/articulos?page=99');
    await expect(page.getByText('Esta página no tiene noticias')).toBeVisible();
    await page
      .getByRole('button', { name: 'Volver a la primera página' })
      .click();
    await expect(page).toHaveURL(/\/articulos$/);

    await page.goto('/categorias/conciertos');
    await expect(page).toHaveURL(/\/articulos$/);
    await expect(
      page.getByRole('heading', { name: 'Todas las noticias', exact: true }),
    ).toBeVisible();

    await page.goto('/categorias/lanzamientos');
    await expect(page).toHaveURL(/\/lanzamientos$/);
    await expect(
      page.getByRole('heading', { name: 'Lanzamientos', exact: true }),
    ).toBeVisible();

    await page.goto('/radar');
    await expect(page).toHaveURL(/\/lanzamientos$/);
    await expect(
      page.getByRole('heading', { name: 'Lanzamientos', exact: true }),
    ).toBeVisible();
  });

  test('Lanzamientos muestra la tabla completa con filtros y estados', async ({
    page,
    request,
  }) => {
    await page.goto('/lanzamientos');

    await expect(page).toHaveTitle(
      'Lanzamientos de heavy metal — The Blast Beast',
    );
    await expect(
      page.getByRole('heading', { name: 'Lanzamientos', exact: true }),
    ).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/lanzamientos$/,
    );
    await expect(
      page.getByRole('link', { name: 'Suscribirse al calendario' }),
    ).toHaveCount(0);
    await expect(page.locator('a[href*="calendar.ics"]')).toHaveCount(0);

    const tableRegion = page.getByRole('region', {
      name: 'Tabla de lanzamientos',
    });
    await expect(tableRegion).toBeVisible();
    await expect(page.getByRole('list', { name: 'Lanzamientos' })).toBeHidden();

    const headers = tableRegion.locator('thead th');
    await expect(headers).toHaveText([
      'Fecha',
      'Artista',
      'Título',
      'Tipo',
      'Género',
      'Sello',
      'Escuchar',
    ]);

    const rows = tableRegion.locator('tbody tr');
    await expect(rows).toHaveCount(6);
    for (const title of [
      'Decades of Silence',
      'The Silent Tide',
      'The Forge of Fury',
      'The Last Will and Testament',
      'Shield of the North',
      'Legends of the Winter War',
    ]) {
      await expect(rows.filter({ hasText: title }), `fila de ${title}`)
        .toHaveCount(1);
    }
    // El lanzamiento ya pasado sigue en el radar editorial, pero no en la tabla pública.
    await expect(
      rows.filter({ hasText: 'Ancient Dreams (Live)' }),
    ).toHaveCount(0);

    const publicApi = await request.get('/api/v1/releases?size=100');
    expect(publicApi.status()).toBe(200);
    const publicBody = (await publicApi.json()) as {
      content: { title: string }[];
      genres: { value: string }[];
    };
    expect(
      publicBody.content.some(
        (release) => release.title === 'Ancient Dreams (Live)',
      ),
    ).toBe(false);
    expect(publicBody.genres.map((genre) => genre.value)).not.toContain(
      'doom-metal',
    );

    // Orden ascendente por fecha: el lanzamiento de hoy abre la tabla.
    await expect(rows.first()).toContainText('Nightwish');
    await expect(rows.first()).toContainText('Decades of Silence');
    await expect(rows.first()).toContainText('Recopilatorio');
    await expect(rows.first()).toContainText('Metal Sinfónico');

    const metallica = rows.filter({ hasText: 'The Forge of Fury' });
    await expect(metallica).toContainText('Destacado');
    await expect(metallica).toContainText('Thrash Metal');
    await expect(metallica).toContainText('Blackened Recordings');
    await expect(metallica.locator('time')).toHaveAttribute(
      'datetime',
      /^\d{4}-\d{2}-\d{2}$/,
    );
    // El seed no trae enlaces de escucha: la columna queda con guiones.
    await expect(tableRegion.locator('tbody a[href^="http"]')).toHaveCount(0);

    const ics = await request.get('/api/v1/releases/calendar.ics?months=6');
    expect(ics.status()).toBe(200);
    expect(ics.headers()['content-type']).toContain('text/calendar');
    const icsBody = await ics.text();
    expect(icsBody).toContain('BEGIN:VCALENDAR');
    expect(icsBody).toContain('Nightwish');
    expect(icsBody).not.toContain('Candlemass');

    const pagination = page.getByRole('navigation', { name: 'Paginación' });
    await expect(pagination).toBeVisible();
    await expect(pagination).toContainText('Página 1 / 3');
    await pagination.getByRole('button', { name: /Siguiente/ }).click();
    await expect(page).toHaveURL(/\/lanzamientos\?pagina=2$/);
    await expect(pagination).toContainText('Página 2 / 3');
    await expect(rows).toHaveCount(6);
    await expect(
      rows.filter({ hasText: 'Live After Death 2027' }),
    ).toHaveCount(1);
    await pagination.getByRole('button', { name: /Siguiente/ }).click();
    await expect(page).toHaveURL(/\/lanzamientos\?pagina=3$/);
    await expect(pagination).toContainText('Página 3 / 3');
    await expect(rows).toHaveCount(6);
    await expect(rows.filter({ hasText: 'Terminal Velocity' })).toHaveCount(1);
    await pagination.getByRole('button', { name: /Anterior/ }).click();
    await expect(page).toHaveURL(/\/lanzamientos\?pagina=2$/);
    await expect(pagination).toContainText('Página 2 / 3');

    const genreSelect = page.getByLabel('Género', { exact: true });
    await expect(genreSelect).toHaveValue('');
    await expect(genreSelect.locator('option')).toHaveText([
      'Todos',
      'Heavy Metal',
      'Hard Rock',
      'Power Metal',
      'Metal Progresivo',
      'Metal Sinfónico',
      'Thrash Metal',
      'Death Metal',
      'Black Metal',
      'Doom Metal',
      'Groove Metal',
      'Nu Metal',
      'MetalCore',
      'Metal Industrial',
      'Folk Metal',
      'Metal Gótico',
      'GrindCore',
    ]);

    // El formato se conserva en la tabla, no como filtro de chips.
    await expect(page.getByText('Formato', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Álbum/ })).toHaveCount(0);

    await genreSelect.selectOption({ label: 'Thrash Metal' });
    await expect(page).toHaveURL(/\/lanzamientos\?genero=thrash-metal$/);
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('The Forge of Fury');
    await expect(genreSelect).toHaveValue('thrash-metal');

    await genreSelect.selectOption({ label: 'Metal Progresivo' });
    await expect(page).toHaveURL(/\/lanzamientos\?genero=metal-progresivo$/);
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('The Last Will and Testament');
    await expect(rows.first()).toContainText('Álbum');
    await expect(rows.first()).toContainText('Destacado');

    await genreSelect.selectOption({ label: 'Black Metal' });
    await expect(page).toHaveURL(/\/lanzamientos\?genero=black-metal$/);
    await expect(rows).toHaveCount(0);
    await expect(
      page.getByText('No hay lanzamientos con estos filtros'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Quitar filtros' }).click();
    await expect(page).toHaveURL(/\/lanzamientos$/);
    await expect(rows).toHaveCount(6);
    await expect(genreSelect).toHaveValue('');
    await expect(genreSelect.locator('option:checked')).toHaveText('Todos');

    // Una página fuera de rango ofrece volver al principio.
    await page.goto('/lanzamientos?pagina=99');
    await expect(
      page.getByText('Esta página no tiene lanzamientos'),
    ).toBeVisible();
    await page
      .getByRole('button', { name: 'Volver a la primera página' })
      .click();
    await expect(page).toHaveURL(/\/lanzamientos$/);
    await expect(rows).toHaveCount(6);
  });

  test('cabecera y tabla de Lanzamientos caben sin scroll horizontal a 768 y 905 px', async ({
    page,
  }) => {
    for (const width of [768, 905]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/lanzamientos');

      const sections = page.getByRole('navigation', { name: 'Secciones' });
      await expect(sections, `secciones a ${width}px`).toBeVisible();
      await expect(sections.getByRole('link')).toHaveCount(4);
      await expect(
        page.locator('header form[role="search"]'),
        `buscador de cabecera a ${width}px`,
      ).toBeVisible();
      await expect(
        page.locator('header button[aria-controls="mobile-menu"]'),
        `hamburguesa oculta a ${width}px`,
      ).toBeHidden();

      const tableRegion = page.getByRole('region', {
        name: 'Tabla de lanzamientos',
      });
      await expect(tableRegion, `tabla a ${width}px`).toBeVisible();
      await expect(
        page.getByRole('list', { name: 'Lanzamientos' }),
        `tarjetas ocultas a ${width}px`,
      ).toBeHidden();

      const metrics = await tableRegion.evaluate((region) => {
        const table = region.querySelector('table');
        const listen = Array.from(
          region.querySelectorAll('thead th'),
        ).find((header) => header.textContent?.trim() === 'Escuchar');
        return {
          viewport: window.innerWidth,
          document: document.documentElement.scrollWidth,
          regionClient: region.clientWidth,
          regionScroll: region.scrollWidth,
          tableRight: table?.getBoundingClientRect().right ?? null,
          listenRight: listen?.getBoundingClientRect().right ?? null,
          regionRight: region.getBoundingClientRect().right,
        };
      });

      expect(
        metrics.document,
        `scroll horizontal del documento a ${width}px`,
      ).toBeLessThanOrEqual(metrics.viewport + 1);
      expect(
        metrics.regionScroll,
        `scroll horizontal de la tabla a ${width}px`,
      ).toBeLessThanOrEqual(metrics.regionClient + 1);
      expect(metrics.tableRight, `borde de la tabla a ${width}px`).toBeLessThanOrEqual(
        metrics.viewport + 1,
      );
      expect(
        metrics.listenRight,
        `columna Escuchar dentro de la tabla a ${width}px`,
      ).toBeLessThanOrEqual(metrics.regionRight + 1);
    }
  });

  test('la búsqueda full-text devuelve resultados', async ({ page }) => {
    await page.goto('/buscar?q=metallica');

    await expect(
      page.getByRole('heading', { name: 'Buscar en el archivo' }),
    ).toBeVisible();
    await expect(page.locator('main#contenido')).toContainText(
      /resultados para/i,
    );
    await expect(
      page.getByRole('link', { name: /Metallica anuncia una gira/i }).first(),
    ).toBeVisible();
  });

  test('la agenda muestra título, fecha, hora y sala sin ficha de detalle', async ({
    page,
  }) => {
    await page.goto('/agenda');

    await expect(
      page.getByRole('heading', { name: 'Conciertos en España' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Ver calendario' }),
    ).toHaveCount(0);
    await expect(page.getByText(/^\d+ conciertos$/)).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: 'Calendario', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Próximos conciertos' }),
    ).toBeVisible();
    await expect(page.getByText('Precio por confirmar')).toHaveCount(0);
    await expect(
      page.getByRole('link', { name: /Comprar entradas/i }),
    ).toHaveCount(0);

    const card = page
      .locator('main#contenido article')
      .filter({ hasText: 'Metallica: M72 World Tour' })
      .first();
    await expect(card).toBeVisible();
    await expect(card.getByRole('heading', { level: 3 })).toHaveText(
      'Metallica: M72 World Tour',
    );

    const date = card.locator('time');
    await expect(date).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}T/);
    await expect(date).toHaveText(
      /^(Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo), \d{1,2} de [a-záéíóú]+ de \d{4}$/i,
    );
    await expect(card).toContainText('21:00');
    await expect(card).toContainText('Movistar Arena');
    await expect(card).toContainText('Madrid');
    await expect(card.getByRole('link', { name: /Ver ficha/i })).toHaveCount(0);
    await expect(card.locator('a[href^="/agenda/"]')).toHaveCount(0);

    const pagination = page.getByRole('navigation', { name: 'Paginación' });
    await expect(pagination).toBeVisible();
    await expect(page.locator('app-concert-card')).toHaveCount(6);
    await expect(pagination).toContainText('1 / 3');
    await pagination.getByRole('button', { name: 'Siguiente →' }).click();
    await expect(page).toHaveURL(/\/agenda\?page=1$/);
    await expect(pagination).toContainText('2 / 3');
    await expect(page.locator('app-concert-card')).toHaveCount(6);
    await pagination.getByRole('button', { name: 'Siguiente →' }).click();
    await expect(page).toHaveURL(/\/agenda\?page=2$/);
    await expect(pagination).toContainText('3 / 3');
    await expect(page.locator('app-concert-card')).toHaveCount(6);
    await expect(
      page
        .locator('main#contenido article')
        .filter({ hasText: 'Sabaton: Legends of the Great War' })
        .first(),
    ).toBeVisible();
  });

  test('las páginas institucionales se prerenderizan', async ({ page }) => {
    for (const path of [
      '/sobre',
      '/contacto',
      '/privacidad',
      '/aviso-legal',
    ]) {
      const response = await page.goto(path);
      expect(response?.status(), `${path} debe responder 200`).toBe(200);
      await expect(page.locator('main#contenido h1')).toBeVisible();
    }
  });

  test('un slug inexistente devuelve 404 real en SSR', async ({ page }) => {
    const response = await page.goto('/esta-ruta-no-existe');

    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { name: /Esta página se cayó/i }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      /noindex/,
    );
  });

  test('el 404 ofrece buscador y noticia aleatoria', async ({ page }) => {
    await page.goto('/esta-ruta-no-existe');

    const search = page
      .locator('main#contenido')
      .getByLabel('Buscar noticias');
    await search.fill('Opeth');
    await search.press('Enter');
    await expect(page).toHaveURL(/\/buscar\?q=Opeth/);

    await page.goto('/esta-ruta-no-existe');
    await page
      .getByRole('button', { name: /Sorpréndeme con una noticia/i })
      .click();
    await expect(page).toHaveURL(/\/articulos\/[a-z0-9-]+$/);
    await expect(page.locator('main#contenido h1')).toBeVisible();
  });

  test('sitemap, robots y feed responden desde la raíz del dominio', async ({
    request,
  }) => {
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    expect(sitemap.headers()['content-type']).toContain('xml');
    const sitemapXml = await sitemap.text();
    expect(sitemapXml).toContain(`/articulos/${SEED_ARTICLE}`);
    expect(sitemapXml).toContain('/lanzamientos');
    expect(sitemapXml).toContain('/agenda');
    expect(sitemapXml).toContain('/aviso-legal');
    expect(sitemapXml).not.toContain('/categorias/');

    const robots = await request.get('/robots.txt');
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain('Sitemap:');

    const feed = await request.get('/feed.xml');
    expect(feed.status()).toBe(200);
    const feedXml = await feed.text();
    expect(feedXml).toContain('<rss');
    expect(feedXml).toContain('Nightwish anuncia');
    expect(feedXml).toContain('Metallica anuncia una gira europea');

    // Los antiguos feeds por categoría redirigen de forma permanente al global.
    const legacyFeed = await request.get('/categorias/noticias/feed.xml', {
      maxRedirects: 0,
    });
    expect(legacyFeed.status()).toBe(301);
    expect(legacyFeed.headers()['location']).toBe('/feed.xml');
    expect(legacyFeed.headers()['content-type'] ?? '').not.toContain('xml');

    const legacyCategoryFeed = await request.get(
      '/categorias/conciertos/feed.xml',
      { maxRedirects: 0 },
    );
    expect(legacyCategoryFeed.status()).toBe(301);
    expect(legacyCategoryFeed.headers()['location']).toBe('/feed.xml');
  });
});
