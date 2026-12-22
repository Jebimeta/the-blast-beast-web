import { expect, test, type Page } from '@playwright/test';
import { SEED_ARTICLE, expectNoAxeViolations } from './support';

async function expectNoHorizontalOverflow(
  page: Page,
  label: string,
): Promise<void> {
  const metrics = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));

  expect(
    metrics.document,
    `scroll horizontal del documento en ${label}`,
  ).toBeLessThanOrEqual(metrics.viewport + 1);
  expect(
    metrics.body,
    `scroll horizontal del body en ${label}`,
  ).toBeLessThanOrEqual(metrics.viewport + 1);
}

async function expectUniqueIds(page: Page, label: string): Promise<void> {
  const duplicates = await page.evaluate(() => {
    const counts = new Map<string, number>();
    for (const element of document.querySelectorAll<HTMLElement>('[id]')) {
      counts.set(element.id, (counts.get(element.id) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .filter(([, count]) => count > 1)
      .map(([id, count]) => `${id} (${count})`);
  });

  expect(duplicates, `ids duplicados en ${label}`).toEqual([]);
}

test.describe('Experiencia móvil', () => {
  test('portada: cabecera móvil, cinta sin recorte y sin scroll horizontal', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page).toHaveTitle(/The Blast Beast/);
    await expect(page.locator('main#contenido h1')).toBeVisible();
    await expectNoHorizontalOverflow(page, 'portada');
    await expectUniqueIds(page, 'portada');

    const ticker = page.getByRole('region', { name: 'Última hora' });
    await expect(ticker).toBeVisible();
    await expect(ticker.getByRole('link')).toHaveCount(5);

    const tickerOverflow = await ticker.evaluate((section) => {
      const host = section.closest('app-latest-ticker');
      const viewport = section.querySelector<HTMLElement>('.ticker-viewport');
      return {
        hostOverflowY: host ? getComputedStyle(host).overflowY : null,
        hostClip: host ? host.scrollHeight - host.clientHeight : 0,
        sectionClip: section.scrollHeight - section.clientHeight,
        viewportClip: viewport
          ? viewport.scrollHeight - viewport.clientHeight
          : 0,
      };
    });
    expect(tickerOverflow.hostOverflowY).not.toBe('hidden');
    expect(tickerOverflow.hostClip).toBeLessThanOrEqual(1);
    expect(tickerOverflow.sectionClip).toBeLessThanOrEqual(1);
    expect(tickerOverflow.viewportClip).toBeLessThanOrEqual(1);

    const track = ticker.locator('.ticker-track');
    await expect(track).toHaveCSS('animation-name', /ticker-slide$/);
    await expect(track).toHaveCSS('animation-play-state', 'running');
    await ticker
      .getByRole('button', { name: 'Pausar la cinta de última hora' })
      .click();
    await expect(
      ticker.getByRole('button', { name: 'Reanudar la cinta de última hora' }),
    ).toBeVisible();
    await expect(track).toHaveCSS('animation-play-state', 'paused');
    await ticker
      .getByRole('button', { name: 'Reanudar la cinta de última hora' })
      .click();
    await expect(track).toHaveCSS('animation-play-state', 'running');

    const releases = page.getByRole('region', {
      name: 'Próximos lanzamientos',
    });
    await expect(releases).toBeVisible();
    await expect(releases.getByRole('listitem')).toHaveCount(3);
    await expect(
      releases.getByRole('link', { name: 'Ver todos los lanzamientos' }),
    ).toHaveAttribute('href', '/lanzamientos');

    const concerts = page.getByRole('region', {
      name: 'Próximos conciertos',
    });
    await expect(concerts).toBeVisible();
    await expect(concerts.getByRole('listitem')).toHaveCount(3);
    await expect(
      concerts.getByRole('link', { name: 'Ver agenda de conciertos' }),
    ).toHaveAttribute('href', '/agenda');

    const releasesBox = await releases.boundingBox();
    const concertsBox = await concerts.boundingBox();
    expect(releasesBox).not.toBeNull();
    expect(concertsBox).not.toBeNull();
    // En móvil los bloques se apilan en una sola columna.
    expect(concertsBox!.y).toBeGreaterThanOrEqual(
      releasesBox!.y + releasesBox!.height - 1,
    );
    await expectNoHorizontalOverflow(page, 'portada con bloques');

    // En móvil la barra de secciones vive dentro del menú hamburguesa.
    await expect(
      page.getByRole('navigation', { name: 'Secciones' }),
    ).toBeHidden();
    await expect(page.locator('#mobile-menu')).toHaveCount(0);

    const menuButton = page.getByRole('button', { name: 'Abrir menú' });
    await expect(menuButton).toBeVisible();
    await menuButton.click();
    await expect(
      page.getByRole('button', { name: 'Cerrar menú' }),
    ).toBeVisible();

    const menu = page.locator('#mobile-menu');
    await expect(menu).toBeVisible();
    const sections = menu.getByRole('navigation', { name: 'Secciones' });
    await expect(sections.getByRole('link')).toHaveCount(4);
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

    const search = menu.getByRole('search');
    await expect(search).toBeVisible();
    await search.getByLabel('Buscar noticias').fill('metallica');
    await search.getByRole('button', { name: 'Buscar' }).click();
    await expect(page).toHaveURL(/\/buscar\?q=metallica$/);
    await expect(
      page.getByRole('heading', { name: 'Buscar en el archivo' }),
    ).toBeVisible();
    await expect(page.locator('#mobile-menu')).toHaveCount(0);
    await expectNoHorizontalOverflow(page, 'búsqueda móvil');
  });

  test('Lanzamientos: tarjetas móviles, filtro y paginación sin scroll horizontal', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.goto('/lanzamientos');

    await expect(
      page.getByRole('heading', { name: 'Lanzamientos', exact: true }),
    ).toBeVisible();
    await expect(page.locator('[aria-label="Tabla de lanzamientos"]')).toBeHidden();
    await expect(
      page.getByRole('region', { name: 'Tabla de lanzamientos' }),
    ).toHaveCount(0);

    const list = page.getByRole('list', { name: 'Lanzamientos' });
    await expect(list).toBeVisible();
    const cards = list.locator('li');
    await expect(cards).toHaveCount(6);
    await expectNoHorizontalOverflow(page, 'Lanzamientos');
    await expectUniqueIds(page, 'Lanzamientos');
    await expectNoAxeViolations(page, 'Lanzamientos en móvil');

    const firstCard = cards.first();
    await expect(firstCard).toContainText('Nightwish');
    await expect(firstCard).toContainText('Decades of Silence');
    await expect(firstCard).toContainText('Recopilatorio');
    await expect(firstCard).toContainText('Metal Sinfónico');
    await expect(firstCard.locator('time')).toHaveAttribute(
      'datetime',
      /^\d{4}-\d{2}-\d{2}$/,
    );
    await expect(
      firstCard.getByRole('heading', { level: 2, name: 'Decades of Silence' }),
    ).toBeVisible();

    // La tarjeta destacada conserva notas, género, sello y badge.
    const forge = cards.filter({ hasText: 'The Forge of Fury' });
    await expect(forge).toContainText('Destacado');
    await expect(forge).toContainText('Metallica');
    await expect(forge).toContainText('Thrash Metal');
    await expect(forge).toContainText('Blackened Recordings');
    await expect(forge).toContainText(
      'Primer disco de estudio desde 72 Seasons.',
    );
    await expect(
      list.getByRole('link', { name: /Escuchar/i }),
    ).toHaveCount(0);

    const genreSelect = page.getByLabel('Género', { exact: true });
    await genreSelect.selectOption({ label: 'Thrash Metal' });
    await expect(page).toHaveURL(/\/lanzamientos\?genero=thrash-metal$/);
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText('The Forge of Fury');
    await expectNoHorizontalOverflow(page, 'Lanzamientos filtrados');

    await genreSelect.selectOption({ label: 'Todos' });
    await expect(page).toHaveURL(/\/lanzamientos$/);
    await expect(cards).toHaveCount(6);

    const pagination = page.getByRole('navigation', { name: 'Paginación' });
    await expect(pagination).toContainText('Página 1 / 3');
    await pagination.getByRole('button', { name: /Siguiente/ }).click();
    await expect(page).toHaveURL(/\/lanzamientos\?pagina=2$/);
    await expect(pagination).toContainText('Página 2 / 3');
    await expect(cards).toHaveCount(6);
    await expect(
      cards.filter({ hasText: 'Live After Death 2027' }),
    ).toHaveCount(1);
    await expectNoHorizontalOverflow(page, 'Lanzamientos página 2');
  });

  test('Agenda: calendario, filtros y paginación sin scroll horizontal', async ({
    page,
  }) => {
    await page.goto('/agenda');

    await expect(
      page.getByRole('heading', { name: 'Conciertos en España' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Calendario', exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel('Género', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Ciudad', { exact: true })).toBeVisible();

    const cards = page.locator('app-concert-card');
    await expect(cards).toHaveCount(6);
    const metallica = cards.filter({ hasText: 'Metallica: M72 World Tour' });
    await expect(metallica.first()).toBeVisible();
    await expect(metallica.first().locator('time')).toBeVisible();
    await expectNoHorizontalOverflow(page, 'Agenda');
    await expectUniqueIds(page, 'Agenda');

    const pagination = page.getByRole('navigation', { name: 'Paginación' });
    await expect(pagination).toContainText('1 / 3');
    await pagination.getByRole('button', { name: 'Siguiente →' }).click();
    await expect(page).toHaveURL(/\/agenda\?page=1$/);
    await expect(pagination).toContainText('2 / 3');
    await expect(cards).toHaveCount(6);
    await expectNoHorizontalOverflow(page, 'Agenda página 2');
  });

  test('detalle: lectura, relacionadas y cinta sin scroll horizontal', async ({
    page,
  }) => {
    await page.goto(`/articulos/${SEED_ARTICLE}`);

    await expect(page.locator('main#contenido h1')).toContainText(
      'Metallica anuncia una gira europea',
    );
    await expect(page.locator('.article-body')).toBeVisible();
    await expect(page.locator('.article-body')).toContainText('Metallica');
    await expect(
      page.getByRole('navigation', { name: 'Migas de pan' }),
    ).toContainText('Inicio');

    const ticker = page.getByRole('region', { name: 'Última hora' });
    await expect(ticker).toBeVisible();
    await expect(
      ticker.getByRole('button', { name: 'Pausar la cinta de última hora' }),
    ).toBeVisible();

    const related = page.getByRole('region', {
      name: 'Noticias anteriores',
    });
    await expect(related).toBeVisible();
    await expect(related.getByRole('link').first()).toBeVisible();
    await expect(page.locator('main#contenido')).toContainText(
      /\d+ min de lectura/,
    );

    const tags = page.getByRole('region', { name: 'Etiquetas' });
    await expect(
      tags.getByRole('link', { name: 'Giras', exact: true }),
    ).toBeVisible();
    const share = page.getByRole('region', { name: 'Compartir' });
    await expect(share).toBeVisible();
    await expect(
      share.getByRole('button', { name: 'Copiar enlace' }),
    ).toBeVisible();
    await expect(
      share.getByRole('link', { name: /Compartir en WhatsApp/ }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page, 'detalle de artículo');
    await expectUniqueIds(page, 'detalle de artículo');

    await tags.getByRole('link', { name: 'Giras', exact: true }).click();
    await expect(page).toHaveURL(/\/articulos\?tag=giras$/);
    await expect(
      page.getByRole('heading', {
        name: 'Noticias sobre «Giras»',
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.locator('app-article-card')).toHaveCount(2);
    await expectNoHorizontalOverflow(page, 'Noticias filtradas por etiqueta');
    await expectUniqueIds(page, 'Noticias filtradas por etiqueta');
  });
});
