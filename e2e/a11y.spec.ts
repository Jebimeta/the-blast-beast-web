import { expect, test } from '@playwright/test';
import { SEED_ARTICLE, expectNoAxeViolations, loginAsAdmin } from './support';

const PUBLIC_PAGES = [
  { path: '/', label: 'portada' },
  { path: '/articulos', label: 'Noticias' },
  { path: '/articulos?tag=giras', label: 'Noticias filtradas por etiqueta' },
  { path: `/articulos/${SEED_ARTICLE}`, label: 'detalle de artículo' },
  { path: '/lanzamientos', label: 'Lanzamientos' },
  { path: '/buscar?q=metallica', label: 'búsqueda' },
  { path: '/agenda', label: 'agenda' },
  { path: '/sobre', label: 'sobre' },
  { path: '/contacto', label: 'contacto' },
  { path: '/privacidad', label: 'privacidad' },
  { path: '/aviso-legal', label: 'aviso legal' },
  { path: '/admin/invitar/no-existe', label: 'invitación no válida' },
  { path: '/previsualizacion/no-existe', label: 'previsualización no disponible' },
  { path: '/esta-ruta-no-existe', label: '404' },
];

test.describe('Accesibilidad WCAG 2.1 AA', () => {
  // Un test por página: cada análisis de axe recibe el timeout completo y un
  // fallo identifica la URL concreta en lugar de agotar el test del recorrido.
  for (const target of PUBLIC_PAGES) {
    test(`${target.label}: sin violaciones`, async ({ page }) => {
      // Axe es intensivo en CPU y, con varios workers en paralelo, la portada
      // y el archivo pueden superar los 45 s por contención, no por un fallo.
      test.setTimeout(90_000);

      await page.goto(target.path);
      await expect(page.locator('main#contenido h1')).toBeVisible();
      await expectNoAxeViolations(page, target.label);
    });
  }

  test('el login y el panel editorial no tienen violaciones', async ({
    page,
  }) => {
    test.setTimeout(120_000);

    await page.goto('/admin/login');
    await expect(page.getByLabel('Correo')).toBeVisible();
    await expectNoAxeViolations(page, 'login');

    await loginAsAdmin(page);

    const adminPages = [
      { path: '/admin', label: 'resumen editorial' },
      { path: '/admin/articulos', label: 'listado editorial' },
      { path: '/admin/articulos/nuevo', label: 'editor de artículo' },
      { path: '/admin/radar', label: 'radar editorial' },
      { path: '/admin/agenda', label: 'agenda editorial' },
      { path: '/admin/redactores', label: 'redactores' },
      { path: '/admin/auditoria', label: 'auditoría' },
    ];

    for (const target of adminPages) {
      await page.goto(target.path);
      await expect(
        page.getByRole('heading', { name: 'Panel editorial' }),
      ).toBeVisible();
      if (target.path === '/admin') {
        // Espera a que termine la carga inicial del resumen antes de axe.
        const refresh = page.getByRole('button', { name: 'Actualizar' });
        await expect(refresh).toBeEnabled();
        await expect(refresh).toHaveCSS('opacity', '1');
        await expect(
          page.getByRole('heading', { name: 'Resumen editorial' }),
        ).toBeVisible();
      }
      if (target.path === '/admin/auditoria') {
        const refresh = page.getByRole('button', { name: 'Actualizar' });
        await expect(refresh).toBeEnabled();
        await expect(refresh).toHaveCSS('opacity', '1');
      }
      if (target.path === '/admin/agenda') {
        // Espera a que termine la carga inicial: los botones deshabilitados
        // usan opacidad y axe los marca por contraste mientras dura el fetch o
        // la transición de opacidad al volver a estar habilitados.
        const refreshRuns = page.getByRole('button', {
          name: 'Actualizar historial',
        });
        await expect(refreshRuns).toBeEnabled();
        await expect(refreshRuns).toHaveCSS('opacity', '1');
        await expect(
          page.getByText('Metallica: M72 World Tour', { exact: true }),
        ).toBeVisible();
      }
      await expectNoAxeViolations(page, target.label);
    }
  });
});
