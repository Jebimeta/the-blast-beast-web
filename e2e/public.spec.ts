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
    await expect(ticker.getByRole('button')).toHaveCount(0);

    const sections = page.getByRole('navigation', { name: 'Secciones' });
    await expect(sections).toBeVisible();
    await expect(
      sections.getByRole('link', { name: 'Inicio', exact: true }),
    ).toBeVisible();
    await expect(
      sections.getByRole('link', { name: 'Agenda', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Metallica anuncia una gira/i }).first(),
    ).toBeVisible();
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
  });

  test('la cinta de última hora aparece en las secciones', async ({ page }) => {
    const paths = [
      '/articulos',
      '/categorias/conciertos',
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

  test('el detalle de un artículo muestra cuerpo, autor y fecha', async ({
    page,
  }) => {
    await page.goto(`/articulos/${SEED_ARTICLE}`);

    await expect(page.locator('main#contenido h1')).toContainText(
      'Metallica anuncia una gira europea',
    );
    await expect(page.locator('.article-body')).toContainText('Metallica');
    await expect(page.locator('main#contenido')).toContainText(
      'Redacción Blast Beast',
    );
    await expect(page.locator('time[datetime]').first()).toBeVisible();

    const related = page.getByRole('region', {
      name: 'Noticias anteriores',
    });
    await expect(related).toBeVisible();
    await expect(related.getByRole('link').first()).toBeVisible();
  });

  test('el archivo lista artículos y la categoría filtra por sección', async ({
    page,
  }) => {
    await page.goto('/articulos');
    await expect(
      page.getByRole('heading', { name: 'Todas las noticias' }),
    ).toBeVisible();
    expect(await page.locator('article').count()).toBeGreaterThanOrEqual(6);

    await page.goto('/categorias/conciertos');
    await expect(
      page.getByRole('heading', { name: 'Conciertos', exact: true }),
    ).toBeVisible();
    expect(await page.locator('article').count()).toBeGreaterThanOrEqual(3);

    // «Noticias» filtra por su categoría, igual que el resto de secciones.
    await page.goto('/categorias/noticias');
    await expect(
      page.getByRole('heading', { name: 'Noticias', exact: true }),
    ).toBeVisible();
    const noticiasCards = page.locator('article');
    await expect(
      noticiasCards.filter({ hasText: 'Nightwish anuncia un parón indefinido' }),
    ).toHaveCount(1);
    await expect(
      noticiasCards.filter({
        hasText: 'Iron Maiden prepara un documental sobre sus primeros años',
      }),
    ).toHaveCount(1);
    await expect(
      noticiasCards.filter({
        hasText: 'Metallica anuncia una gira europea de estadios en 2027',
      }),
    ).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/categorias\/noticias$/,
    );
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

  test('el radar público permanece oculto hasta su lanzamiento', async ({
    page,
  }) => {
    const response = await page.goto('/radar');

    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { name: /Esta página se cayó/i }),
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
    expect(sitemapXml).toContain('/agenda');
    expect(sitemapXml).toContain('/aviso-legal');

    const robots = await request.get('/robots.txt');
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain('Sitemap:');

    const feed = await request.get('/feed.xml');
    expect(feed.status()).toBe(200);
    expect(await feed.text()).toContain('<rss');

    const newsFeed = await request.get('/categorias/noticias/feed.xml');
    expect(newsFeed.status()).toBe(200);
    const newsXml = await newsFeed.text();
    expect(newsXml).toContain('Nightwish anuncia un parón indefinido');
    expect(newsXml).toContain(
      'Iron Maiden prepara un documental sobre sus primeros años',
    );
    expect(newsXml).not.toContain('Metallica anuncia una gira europea');
  });
});
