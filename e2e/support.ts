import { expect, type APIRequestContext, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** Artículo publicado por el seed de desarrollo. */
export const SEED_ARTICLE = 'metallica-anuncia-gira-europea-2027';

export const ADMIN_EMAIL =
  process.env['E2E_ADMIN_EMAIL'] ?? 'redaccion@theblastbeast.com';
export const ADMIN_PASSWORD =
  process.env['E2E_ADMIN_PASSWORD'] ?? 'Redaccion2026!';

/** Inicia sesión en el panel con el usuario del seed y espera al dashboard. */
export async function loginAsAdmin(page: Page): Promise<void> {
  await page.goto('/admin/login');
  await page.getByLabel('Correo').fill(ADMIN_EMAIL);
  await page.getByLabel('Contraseña').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(
    page.getByRole('heading', { name: 'Resumen editorial' }),
  ).toBeVisible();
}

/** Inicia sesión por API para poder limpiar datos aunque falle la UI. */
async function adminAuthHeaders(
  request: APIRequestContext,
): Promise<Record<string, string>> {
  const response = await request.post('/api/v1/auth/login', {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(
    response.status(),
    'login de administración para la limpieza del e2e',
  ).toBe(200);
  const { accessToken } = (await response.json()) as { accessToken: string };
  return { Authorization: `Bearer ${accessToken}` };
}

async function deleteAdminResource(
  request: APIRequestContext,
  path: string,
  headers: Record<string, string>,
): Promise<void> {
  const response = await request.delete(path, { headers });
  if (response.status() !== 204 && response.status() !== 404) {
    throw new Error(
      `No se pudo limpiar ${path}: ${response.status()} ${await response.text()}`,
    );
  }
}

/**
 * Elimina el artículo creado por un e2e aunque el test falle antes del
 * borrado por la UI. Si aún no se conoce el id, lo busca por su título.
 */
export async function deleteTestArticle(
  request: APIRequestContext,
  title: string,
  id?: number,
): Promise<void> {
  const headers = await adminAuthHeaders(request);
  const ids = new Set<number>();
  if (id) {
    ids.add(id);
  } else {
    const response = await request.get('/api/v1/admin/articles', {
      headers,
      params: { size: 50, q: title },
    });
    expect(
      response.status(),
      'listado de artículos para la limpieza del e2e',
    ).toBe(200);
    const body = (await response.json()) as {
      content: { id: number; title: string }[];
    };
    for (const item of body.content) {
      if (item.title === title) {
        ids.add(item.id);
      }
    }
  }
  for (const articleId of ids) {
    await deleteAdminResource(
      request,
      `/api/v1/admin/articles/${articleId}`,
      headers,
    );
  }
}

/** Elimina el lanzamiento creado por un e2e si el test falla antes de borrarlo. */
export async function deleteTestRelease(
  request: APIRequestContext,
  title: string,
  artistName: string,
): Promise<void> {
  const headers = await adminAuthHeaders(request);
  const response = await request.get('/api/v1/admin/releases', {
    headers,
    params: { q: title },
  });
  expect(
    response.status(),
    'listado de lanzamientos para la limpieza del e2e',
  ).toBe(200);
  const releases = (await response.json()) as {
    id: number;
    title: string;
    artistName: string;
  }[];
  for (const release of releases) {
    if (release.title === title && release.artistName === artistName) {
      await deleteAdminResource(
        request,
        `/api/v1/admin/releases/${release.id}`,
        headers,
      );
    }
  }
}

/**
 * Revoca las invitaciones pendientes de un correo creadas por un e2e. Evita
 * dejar enlaces activos si el test falla antes de revocarlos o aceptarlos.
 */
export async function revokeTestInvitations(
  request: APIRequestContext,
  email: string,
): Promise<void> {
  const headers = await adminAuthHeaders(request);
  const response = await request.get('/api/v1/admin/users/invitations', {
    headers,
  });
  expect(
    response.status(),
    'listado de invitaciones para la limpieza del e2e',
  ).toBe(200);
  const invitations = (await response.json()) as {
    id: number;
    email: string;
  }[];
  for (const invitation of invitations) {
    if (invitation.email.toLowerCase() === email.toLowerCase()) {
      await deleteAdminResource(
        request,
        `/api/v1/admin/users/invitations/${invitation.id}`,
        headers,
      );
    }
  }
}

/**
 * Elimina el perfil de redactor creado por un e2e. Debe llamarse después de
 * borrar sus artículos, porque la API no permite borrar perfiles con contenido.
 */
export async function deleteTestUser(
  request: APIRequestContext,
  email: string,
): Promise<void> {
  const headers = await adminAuthHeaders(request);
  const response = await request.get('/api/v1/admin/users', {
    headers,
    params: { size: 50, q: email },
  });
  expect(
    response.status(),
    'listado de redactores para la limpieza del e2e',
  ).toBe(200);
  const body = (await response.json()) as {
    content: { id: number; email: string }[];
  };
  for (const user of body.content) {
    if (user.email === email) {
      await deleteAdminResource(
        request,
        `/api/v1/admin/users/${user.id}`,
        headers,
      );
    }
  }
}

/**
 * Ejecuta axe con las reglas WCAG 2.1 AA y falla mostrando las violaciones
 * concretas (regla, impacto y selectores) en lugar de un array opaco.
 */
export async function expectNoAxeViolations(
  page: Page,
  label: string,
): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  const violations = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.map((node) => node.target.join(' ')),
  }));

  expect(violations, `Violaciones de accesibilidad en ${label}`).toEqual([]);
}
