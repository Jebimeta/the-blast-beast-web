import { expect, test, type BrowserContext } from '@playwright/test';
import {
  deleteTestArticle,
  deleteTestRelease,
  deleteTestUser,
  loginAsAdmin,
  revokeTestInvitations,
} from './support';

test.describe('Redacción', () => {
  test('el panel exige sesión y el login lleva al resumen editorial', async ({
    page,
  }) => {
    await page.goto('/admin/articulos');
    await expect(page).toHaveURL(/\/admin\/login/);

    await loginAsAdmin(page);
    await expect(
      page.getByRole('heading', { name: 'Resumen editorial', exact: true }),
    ).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Navegación de redacción' })
      .getByRole('link', { name: 'Artículos', exact: true })
      .click();
    await expect(page).toHaveURL(/\/admin\/articulos$/);
    await expect(
      page.getByRole('heading', { name: 'Artículos', exact: true }),
    ).toBeVisible();
  });

  test('el resumen editorial, las invitaciones pendientes y la auditoría', async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);
    const stamp = Date.now();
    const inviteName = `Invitado auditoría ${stamp}`;
    const inviteEmail = `invitado.auditoria.${stamp}@theblastbeast.com`;

    try {
      await loginAsAdmin(page);

      await expect(
        page.getByRole('heading', { name: 'Resumen editorial', exact: true }),
      ).toBeVisible();
      await expect(page.locator('dl > div')).toHaveCount(5);
      for (const label of [
        'Borradores',
        'En revisión',
        'Programados',
        'Sin portada',
        'Sin texto alternativo',
      ]) {
        await expect(
          page.locator('dt').filter({ hasText: label }).first(),
        ).toBeVisible();
      }
      for (const title of [
        'Borradores pendientes',
        'En revisión',
        'Programados próximamente',
        'Sin portada',
        'Sin texto alternativo',
        'Lanzamientos próximos',
      ]) {
        await expect(
          page.getByRole('heading', { name: title, exact: true }),
        ).toBeVisible();
      }

      const adminNav = page.getByRole('navigation', {
        name: 'Navegación de redacción',
      });
      await expect(adminNav.locator('ul a')).toHaveCount(8);
      for (const section of [
        'Inicio',
        'Artículos',
        'Radar',
        'Agenda',
        'Contactos',
        'Redactores',
        'Auditoría',
        'Cuenta',
      ]) {
        await expect(
          adminNav.getByRole('link', { name: section, exact: true }),
        ).toBeVisible();
      }

      // Invitación manual sin aceptar y revocación desde la lista de pendientes.
      await adminNav
        .getByRole('link', { name: 'Redactores', exact: true })
        .click();
      await expect(page).toHaveURL(/\/admin\/redactores$/);
      await expect(
        page.getByRole('heading', { name: 'Redactores', exact: true }),
      ).toBeVisible();

      await page.getByRole('button', { name: '+ Invitar redactor' }).click();
      await page.getByLabel('Nombre', { exact: true }).fill(inviteName);
      await page.getByLabel('Correo', { exact: true }).fill(inviteEmail);
      await page.getByRole('button', { name: 'Crear invitación' }).click();
      await expect(
        page.getByText(`Invitación creada para ${inviteName}`),
      ).toBeVisible();
      await expect(page.locator('#invitation-url')).toHaveValue(
        /\/admin\/invitar\/[A-Za-z0-9_-]+$/,
      );

      const pendingSection = page.locator(
        'section[aria-labelledby="pending-invitations-title"]',
      );
      const pendingRow = pendingSection.locator('li', {
        hasText: inviteEmail,
      });
      await expect(pendingRow).toBeVisible();
      await expect(pendingRow).toContainText(inviteName);

      page.once('dialog', (dialog) => dialog.accept());
      await pendingRow
        .getByRole('button', { name: 'Revocar', exact: true })
        .click();
      await expect(
        page.getByText(`Invitación revocada: ${inviteEmail}`),
      ).toBeVisible();
      await expect(
        pendingSection.locator('li', { hasText: inviteEmail }),
      ).toHaveCount(0);

      // La auditoría refleja las altas y revocaciones de invitaciones.
      await adminNav
        .getByRole('link', { name: 'Auditoría', exact: true })
        .click();
      await expect(page).toHaveURL(/\/admin\/auditoria$/);
      await expect(
        page.getByRole('heading', { name: 'Auditoría', exact: true }),
      ).toBeVisible();

      const createdEntry = page.locator('ol > li', {
        hasText: `Invitación creada para ${inviteEmail}`,
      });
      await expect(createdEntry).toBeVisible();
      await expect(createdEntry).toContainText('Crear invitación');
      await expect(createdEntry).toContainText('invitation.create');
      await expect(createdEntry).toContainText('Redacción Blast Beast');

      const revokedEntry = page.locator('ol > li', {
        hasText: `Invitación revocada para ${inviteEmail}`,
      });
      await expect(revokedEntry).toBeVisible();
      await expect(revokedEntry).toContainText('Revocar invitación');
      await expect(revokedEntry).toContainText('invitation.revoke');
    } finally {
      await revokeTestInvitations(request, inviteEmail);
    }
  });

  test('crear, publicar, comprobar en el portal y eliminar un artículo', async ({
    page,
    request,
  }) => {
    await loginAsAdmin(page);

    const stamp = Date.now();
    const title = `Prueba e2e ${stamp}`;
    const excerpt = `Entradilla de la prueba e2e ${stamp}.`;
    const body = `## Prueba e2e\n\nContenido generado por Playwright ${stamp}.`;

    const coverAlt = `Portada e2e ${stamp}`;
    let articleId: number | undefined;
    let coverSrc: string | null = null;

    try {
      await page.goto('/admin/articulos/nuevo');

      await page.getByLabel('Titular').fill(title);
      await page.getByLabel('Entradilla').fill(excerpt);
      await page.getByLabel('Cuerpo (Markdown)').fill(body);
      await page.locator('#categoryId').selectOption({ label: 'Noticias' });

      // La portada es propia de cada artículo: se selecciona en el editor y se
      // sube al guardar el borrador (todavía no existe el artículo).
      await page
        .getByLabel('Imagen de portada')
        .setInputFiles('e2e/fixtures/portada.png');
      await expect(page.locator('#cover-panel img')).toBeVisible();
      await page.getByLabel('Texto alternativo').fill(coverAlt);
      await expect(
        page.getByText('Se subirá al guardar el borrador.'),
      ).toBeVisible();

      // Bandas y etiquetas se escriben a mano. Al guardar se reutilizan las
      // fichas existentes (Metallica y Giras) sin abrir ningún catálogo.
      await page.locator('#bandNames').fill('Metallica');
      await page.locator('#bandNames').press('Enter');
      await expect(
        page.getByRole('button', { name: 'Quitar Metallica' }),
      ).toBeVisible();
      await page.locator('#tagNames').fill('Giras');
      await page.locator('#tagNames').press('Enter');
      await expect(
        page.getByRole('button', { name: 'Quitar Giras' }),
      ).toBeVisible();

      await expect(
        page.getByText('Guarda el borrador para generar los textos.'),
      ).toBeVisible();

      await page.getByRole('button', { name: 'Guardar borrador' }).click();
      await expect(page).toHaveURL(/\/admin\/articulos\/\d+$/);
      articleId = Number(page.url().match(/\/(\d+)$/)?.[1]);
      expect(articleId).toBeGreaterThan(0);
      await expect(page.getByLabel('Slug')).toHaveValue(
        new RegExp(`^prueba-e2e-${stamp}$`),
      );

      // La portada quedó asociada al artículo y se sirve desde /media.
      await expect(page.getByAltText(coverAlt)).toBeVisible();
      await expect(page.locator('#cover-panel img')).toHaveAttribute(
        'src',
        /\/media\//,
      );

      const editorUrl = page.url();
      await page.getByRole('button', { name: 'Publicar', exact: true }).click();
      await expect(
        page.getByText('Artículo publicado', { exact: true }),
      ).toBeVisible();
      await expect(page.getByText('Publicado', { exact: true })).toBeVisible();

      const tagged = await request.get('/api/v1/articles?tag=giras&size=50');
      expect(tagged.status()).toBe(200);
      const taggedBody = (await tagged.json()) as {
        content: { title: string }[];
      };
      expect(taggedBody.content.some((article) => article.title === title)).toBe(
        true,
      );

      // Sin AI_API_KEY el resumen usa la plantilla local, pero sigue siendo útil.
      await page.getByRole('button', { name: 'Generar textos' }).click();
      await expect(page.getByText('Plantilla', { exact: true })).toBeVisible();
      for (const platform of ['X', 'Facebook', 'Instagram', 'WhatsApp']) {
        const variant = page.getByLabel(platform, { exact: true });
        await expect(variant).toHaveValue(new RegExp(title));
        await expect(variant).toHaveValue(/\/articulos\//);
      }

      const publicLink = page.getByRole('link', { name: /Ver en el portal/ });
      const href = await publicLink.getAttribute('href');
      expect(href).toBeTruthy();

      await page.goto(href!);
      await expect(page.locator('main#contenido h1')).toHaveText(title);
      await expect(page.locator('.article-body')).toContainText(
        'Contenido generado por Playwright',
      );
      const publicCover = page.getByRole('img', { name: coverAlt }).first();
      await expect(publicCover).toBeVisible();
      coverSrc = await publicCover.getAttribute('src');
      expect(coverSrc).toBeTruthy();

      // La banda escrita a mano enlaza a su página con las noticias asociadas.
      const bandLink = page.locator('a[href="/bandas/metallica"]').first();
      await expect(bandLink).toBeVisible();
      await expect(bandLink).toContainText('Metallica');
      await bandLink.click();
      await expect(page).toHaveURL(/\/bandas\/metallica$/);
      await expect(
        page.getByRole('heading', { name: 'Metallica', exact: true }),
      ).toBeVisible();
      await expect(page.getByText(title).first()).toBeVisible();

      // Limpieza del flujo feliz: el artículo de prueba no debe quedar en la
      // base de datos.
      await page.goto(editorUrl);
      page.once('dialog', (dialog) => dialog.accept());
      await page.getByRole('button', { name: 'Eliminar artículo' }).click();
      await expect(page).toHaveURL(/\/admin\/articulos$/);
      await expect(page.getByText(title)).toHaveCount(0);

      // Al borrar el artículo también se elimina su portada.
      const orphan = await request.get(coverSrc!);
      expect(orphan.status()).toBe(404);
    } finally {
      // Si una aserción falla antes del borrado por la UI, la API deja la base
      // de datos como estaba.
      await deleteTestArticle(request, title, articleId);
    }
  });

  test('crear y eliminar un lanzamiento desde el radar editorial', async ({
    page,
    request,
  }) => {
    await loginAsAdmin(page);

    const futureDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const stamp = Date.now();
    const title = `Prueba radar ${stamp}`;
    const artist = `Artista e2e ${stamp}`;

    try {
      await page.goto('/admin/radar');

      await expect(
        page.getByRole('heading', { name: 'Radar de lanzamientos' }),
      ).toBeVisible();
      // El histórico pasado sigue disponible en el panel editorial.
      await expect(
        page.locator('li', { hasText: 'Ancient Dreams (Live)' }),
      ).toBeVisible();

      await page.getByLabel('Título').fill(title);
      await page.getByLabel('Artista').fill(artist);
      await page.getByLabel('Fecha').fill(futureDate);
      await page.getByLabel('Género').selectOption({ label: 'Heavy Metal' });
      await page.getByLabel('Sello').fill('Sello e2e');
      await page.getByRole('button', { name: 'Crear', exact: true }).click();

      await expect(
        page.getByText(`Lanzamiento «${title}» creado.`),
      ).toBeVisible();
      await expect(page.getByText(title).first()).toBeVisible();

      const publicList = await request.get('/api/v1/releases?size=100');
      expect(publicList.status()).toBe(200);
      const body = (await publicList.json()) as {
        content: { title: string; artistName: string }[];
      };
      expect(
        body.content.some(
          (release) => release.title === title && release.artistName === artist,
        ),
      ).toBe(true);

      // El lanzamiento creado en redacción aparece también en la tabla pública.
      await page.goto('/lanzamientos');
      await expect(
        page
          .getByRole('region', { name: 'Tabla de lanzamientos' })
          .getByRole('row', { name: new RegExp(title) }),
      ).toBeVisible();

      await page.goto('/admin/radar');
      await page.getByLabel('Buscar lanzamientos').fill(title);
      const row = page.locator('li', { hasText: title });
      await expect(row).toBeVisible();

      page.once('dialog', (dialog) => dialog.accept());
      await row.getByRole('button', { name: 'Eliminar' }).click();
      await expect(
        page.getByText(`Lanzamiento «${title}» eliminado.`),
      ).toBeVisible();
      await expect(page.locator('li', { hasText: title })).toHaveCount(0);
    } finally {
      await deleteTestRelease(request, title, artist);
    }
  });

  test('el listado editorial filtra por estado y texto', async ({ page }) => {
    await loginAsAdmin(page);
    await page
      .getByRole('navigation', { name: 'Navegación de redacción' })
      .getByRole('link', { name: 'Artículos', exact: true })
      .click();
    await expect(page).toHaveURL(/\/admin\/articulos$/);

    await page.getByPlaceholder(/Buscar/i).first().fill('Metallica');
    await expect(
      page.getByRole('link', { name: /Metallica anuncia una gira/i }).first(),
    ).toBeVisible();
  });

  test('los contactos de prensa cargan, filtran y se descargan', async ({
    page,
  }) => {
    await loginAsAdmin(page);
    await page.getByRole('link', { name: 'Contactos' }).click();

    await expect(page).toHaveURL(/\/admin\/contactos$/);
    await expect(
      page.getByRole('heading', { name: 'Contactos', exact: true }),
    ).toBeVisible();
    // El e2e monta el fixture de la API (dos filas) para no depender del CSV
    // real, que contiene correos y vive en el repo privado de despliegue.
    await expect(
      page.getByText('Frontiers Music', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Leyendas del Rock', { exact: true }),
    ).toBeVisible();

    await page.locator('#press-search').fill('Leyendas del Rock');
    await expect(
      page.getByText('Leyendas del Rock', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Frontiers Music', { exact: true }),
    ).toHaveCount(0);

    await page.locator('#press-search').fill('');
    await page.locator('#press-category').selectOption('Sellos');
    await expect(
      page.getByText('Frontiers Music', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Leyendas del Rock', { exact: true }),
    ).toHaveCount(0);

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Descargar CSV' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(
      'contactos-prensa-e-imagenes.csv',
    );
  });

  test('el administrador invita a un redactor y revisa su flujo editorial', async ({
    page,
    browser,
    baseURL,
    request,
  }) => {
    test.setTimeout(180_000);
    const stamp = Date.now();
    const editorName = `Redactor e2e ${stamp}`;
    const editorEmail = `redactor.e2e.${stamp}@theblastbeast.com`;
    const editorPassword = 'RedactorE2E2026!';
    const articleTitle = `Borrador e2e redactor ${stamp}`;
    const excerpt = `Entradilla de la prueba e2e ${stamp}.`;
    const body = `## Borrador del redactor\n\nContenido e2e ${stamp}.`;
    const coverAlt = `Portada e2e ${stamp}`;
    let editorContext: BrowserContext | undefined;
    let previewContext: BrowserContext | undefined;
    let articleUrl = '';
    let articleId: number | undefined;

    try {
      // El administrador invita al redactor; sin SMTP recibe un enlace manual.
      await loginAsAdmin(page);
      const adminNav = page.getByRole('navigation', {
        name: 'Navegación de redacción',
      });
      await adminNav
        .getByRole('link', { name: 'Redactores', exact: true })
        .click();
      await expect(page).toHaveURL(/\/admin\/redactores$/);
      await expect(
        page.getByRole('heading', { name: 'Redactores', exact: true }),
      ).toBeVisible();

      await page.getByRole('button', { name: '+ Invitar redactor' }).click();
      await expect(
        page.getByText('Invitar redactor', { exact: true }),
      ).toBeVisible();
      await expect(page.getByLabel('Contraseña inicial')).toHaveCount(0);
      await page.getByLabel('Nombre', { exact: true }).fill(editorName);
      await page.getByLabel('Correo', { exact: true }).fill(editorEmail);
      await page.getByRole('button', { name: 'Crear invitación' }).click();
      await expect(
        page.getByText(`Invitación creada para ${editorName}`),
      ).toBeVisible();
      const invitationUrl = await page.locator('#invitation-url').inputValue();
      expect(invitationUrl).toMatch(/\/admin\/invitar\/[A-Za-z0-9_-]+$/);

      const pendingSection = page.locator(
        'section[aria-labelledby="pending-invitations-title"]',
      );
      await expect(
        pendingSection.locator('li', { hasText: editorEmail }),
      ).toBeVisible();

      // El redactor acepta la invitación en otro navegador y elige su contraseña.
      editorContext = await browser.newContext({
        baseURL: baseURL ?? 'http://localhost:8088',
        locale: 'es-ES',
      });
      const editorPage = await editorContext.newPage();

      await editorPage.goto(invitationUrl);
      await expect(
        editorPage.getByRole('heading', {
          name: 'Activa tu cuenta',
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        editorPage.getByText(editorEmail, { exact: true }),
      ).toBeVisible();
      await editorPage.locator('#invitation-password').fill(editorPassword);
      await editorPage.locator('#invitation-confirm').fill(editorPassword);
      await editorPage
        .getByRole('button', { name: 'Activar cuenta', exact: true })
        .click();
      await expect(editorPage).toHaveURL(/\/admin$/);
      await expect(
        editorPage.getByRole('heading', {
          name: 'Resumen editorial',
          exact: true,
        }),
      ).toBeVisible();

      // El redactor solo ve Inicio, Mis artículos y Cuenta.
      const editorNav = editorPage.getByRole('navigation', {
        name: 'Navegación de redacción',
      });
      await expect(
        editorNav.getByRole('link', { name: 'Inicio', exact: true }),
      ).toBeVisible();
      await expect(
        editorNav.getByRole('link', { name: 'Mis artículos', exact: true }),
      ).toBeVisible();
      await expect(
        editorNav.getByRole('link', { name: 'Cuenta', exact: true }),
      ).toBeVisible();
      await expect(editorNav.locator('ul a')).toHaveCount(3);
      for (const adminSection of [
        'Radar',
        'Agenda',
        'Contactos',
        'Redactores',
        'Auditoría',
      ]) {
        await expect(
          editorNav.getByRole('link', { name: adminSection, exact: true }),
        ).toHaveCount(0);
      }

      // Por URL directa a una sección de administración vuelve a sus artículos.
      await editorPage.goto('/admin/radar');
      await expect(editorPage).toHaveURL(/\/admin\/articulos$/);
      await expect(
        editorPage.getByRole('heading', { name: 'Mis artículos', exact: true }),
      ).toBeVisible();

      // Crea un borrador sin botones editoriales ni panel de difusión.
      await editorPage
        .getByRole('link', { name: '+ Nuevo artículo' })
        .click();
      await expect(editorPage).toHaveURL(/\/admin\/articulos\/nuevo$/);
      await expect(
        editorPage.getByRole('button', { name: 'Publicar', exact: true }),
      ).toHaveCount(0);
      await expect(
        editorPage.getByRole('button', { name: 'Archivar', exact: true }),
      ).toHaveCount(0);
      await expect(editorPage.locator('#schedule-panel')).toHaveCount(0);
      await expect(editorPage.locator('#social-panel')).toHaveCount(0);
      await expect(
        editorPage.getByText('Zona peligrosa', { exact: false }),
      ).toHaveCount(0);

      await editorPage.getByLabel('Titular').fill(articleTitle);
      await editorPage.getByLabel('Entradilla').fill(excerpt);
      await editorPage.getByLabel('Cuerpo (Markdown)').fill(body);
      await editorPage
        .locator('#categoryId')
        .selectOption({ label: 'Noticias' });
      await editorPage
        .getByLabel('Imagen de portada')
        .setInputFiles('e2e/fixtures/portada.png');
      await expect(editorPage.locator('#cover-panel img')).toBeVisible();
      await editorPage.getByLabel('Texto alternativo').fill(coverAlt);
      await expect(
        editorPage.getByText(
          'Como redactor, los cambios se guardan como borrador.',
          { exact: false },
        ),
      ).toBeVisible();

      await editorPage
        .getByRole('button', { name: 'Guardar borrador', exact: true })
        .first()
        .click();
      await expect(editorPage).toHaveURL(/\/admin\/articulos\/\d+$/);
      articleUrl = editorPage.url();
      articleId = Number(articleUrl.match(/\/(\d+)$/)?.[1]);
      expect(articleId).toBeGreaterThan(0);
      await expect(
        editorPage.getByRole('heading', { name: 'Editar artículo', exact: true }),
      ).toBeVisible();
      await expect(editorPage.getByLabel('Titular')).toHaveValue(articleTitle);

      // El autor crea un enlace de previsualización privado para su borrador.
      await editorPage
        .getByRole('button', { name: 'Crear enlace', exact: true })
        .click();
      await expect(
        editorPage.getByText('Enlace de previsualización creado', {
          exact: true,
        }),
      ).toBeVisible();
      const previewUrl = await editorPage
        .locator('#preview-link-url')
        .inputValue();
      expect(previewUrl).toMatch(/\/previsualizacion\/[A-Za-z0-9_-]+$/);
      const previewToken = new URL(previewUrl).pathname.split('/').pop()!;
      const previewApi = await request.get(`/api/v1/preview/${previewToken}`);
      expect(previewApi.status()).toBe(200);
      expect(previewApi.headers()['cache-control']).toBe('no-store');
      expect(previewApi.headers()['x-robots-tag']).toBe('noindex, nofollow');

      previewContext = await browser.newContext({
        baseURL: baseURL ?? 'http://localhost:8088',
        locale: 'es-ES',
      });
      const previewPage = await previewContext.newPage();
      await previewPage.goto(previewUrl);
      await expect(
        previewPage.getByText('Previsualización privada', { exact: false }),
      ).toBeVisible();
      await expect(previewPage.locator('main#contenido h1')).toHaveText(
        articleTitle,
      );
      await expect(previewPage.locator('.article-body')).toContainText(
        'Contenido e2e',
      );
      await expect(
        previewPage.locator('meta[name="robots"]'),
      ).toHaveAttribute('content', 'noindex,follow');
      await previewContext.close();
      previewContext = undefined;

      // El redactor guarda y envía a revisión; el artículo pasa a solo lectura.
      await editorPage
        .getByRole('button', { name: 'Enviar a revisión', exact: true })
        .first()
        .click();
      await expect(
        editorPage.getByText('Artículo enviado a revisión', { exact: true }),
      ).toBeVisible();
      await expect(
        editorPage.getByRole('heading', { name: 'Ver artículo', exact: true }),
      ).toBeVisible();
      await expect(
        editorPage.getByText(
          'Este artículo está en revisión y se muestra en solo lectura.',
          { exact: false },
        ),
      ).toBeVisible();
      await expect(editorPage.getByLabel('Titular')).toBeDisabled();
      await expect(
        editorPage.getByRole('button', { name: 'Guardar borrador', exact: true }),
      ).toHaveCount(0);
      await expect(
        editorPage.getByRole('button', {
          name: 'Enviar a revisión',
          exact: true,
        }),
      ).toHaveCount(0);
      await expect(
        editorPage.getByRole('button', { name: 'Regenerar enlace', exact: true }),
      ).toBeVisible();

      // La API también bloquea las acciones de administración para el redactor.
      const editorLogin = await request.post('/api/v1/auth/login', {
        data: { email: editorEmail, password: editorPassword },
      });
      expect(editorLogin.status()).toBe(200);
      const { accessToken } = (await editorLogin.json()) as {
        accessToken: string;
      };
      const authHeaders = { Authorization: `Bearer ${accessToken}` };

      const forbiddenPublish = await request.post(
        `/api/v1/admin/articles/${articleId}/publish`,
        { headers: authHeaders },
      );
      expect(forbiddenPublish.status()).toBe(403);
      const forbiddenUsers = await request.get('/api/v1/admin/users', {
        headers: authHeaders,
      });
      expect(forbiddenUsers.status()).toBe(403);
      const forbiddenReleases = await request.get('/api/v1/admin/releases', {
        headers: authHeaders,
      });
      expect(forbiddenReleases.status()).toBe(403);
      const forbiddenAudit = await request.get('/api/v1/admin/audit', {
        headers: authHeaders,
      });
      expect(forbiddenAudit.status()).toBe(403);
      const editorDashboard = await request.get('/api/v1/admin/dashboard', {
        headers: authHeaders,
      });
      expect(editorDashboard.status()).toBe(200);
      const ownArticles = await request.get('/api/v1/admin/articles', {
        headers: authHeaders,
      });
      expect(ownArticles.status()).toBe(200);
      const ownArticlesBody = (await ownArticles.json()) as {
        content: { id: number }[];
      };
      expect(ownArticlesBody.content.map((article) => article.id)).toEqual([
        articleId,
      ]);

      // El administrador programa, cancela, devuelve a borrador y publica.
      await page.goto(articleUrl);
      await expect(
        page.getByRole('heading', { name: 'Panel editorial' }),
      ).toBeVisible();
      await expect(page.getByText('Enviado a revisión:', { exact: false })).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Devolver a borrador', exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Publicar', exact: true }),
      ).toBeVisible();

      const scheduledRaw = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 16);
      await page.locator('#scheduledAt').fill(scheduledRaw);
      await page.getByRole('button', { name: 'Programar', exact: true }).click();
      await expect(
        page.getByText('Publicación programada', { exact: true }),
      ).toBeVisible();
      await expect(
        page.locator('#schedule-panel').getByText('Programado para', {
          exact: false,
        }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', {
          name: 'Cancelar programación',
          exact: true,
        }),
      ).toBeVisible();

      await page
        .getByRole('button', { name: 'Cancelar programación', exact: true })
        .click();
      await expect(
        page.getByText('Programación cancelada', { exact: true }),
      ).toBeVisible();
      await expect(
        page.locator('#schedule-panel').getByText('Programado para', {
          exact: false,
        }),
      ).toHaveCount(0);

      await page
        .getByRole('button', { name: 'Devolver a borrador', exact: true })
        .click();
      await expect(
        page.getByText('Artículo devuelto a borrador', { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Devolver a borrador', exact: true }),
      ).toHaveCount(0);

      await page.getByRole('button', { name: 'Publicar', exact: true }).click();
      await expect(
        page.getByText('Artículo publicado', { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Despublicar', exact: true }),
      ).toBeVisible();

      // El redactor lo ve en solo lectura: sin editar, publicar, archivar,
      // eliminar, restaurar ni difundir.
      await editorPage.goto(articleUrl);
      await expect(
        editorPage.getByRole('heading', { name: 'Ver artículo', exact: true }),
      ).toBeVisible();
      await expect(
        editorPage.getByText(
          'Este artículo ya no es un borrador y se muestra en solo lectura.',
          { exact: false },
        ),
      ).toBeVisible();
      await expect(editorPage.getByLabel('Titular')).toBeDisabled();
      await expect(
        editorPage.getByRole('button', { name: 'Guardar borrador', exact: true }),
      ).toHaveCount(0);
      await expect(
        editorPage.getByRole('button', { name: 'Publicar', exact: true }),
      ).toHaveCount(0);
      await expect(
        editorPage.getByRole('button', { name: 'Archivar', exact: true }),
      ).toHaveCount(0);
      await expect(editorPage.locator('#schedule-panel')).toHaveCount(0);
      await expect(editorPage.locator('#social-panel')).toHaveCount(0);
      await expect(editorPage.getByText('Zona peligrosa')).toHaveCount(0);
      await expect(editorPage.getByLabel('Texto alternativo')).toBeDisabled();
      await expect(editorPage.getByLabel('Imagen de portada')).toBeDisabled();
      await editorPage.getByRole('button', { name: 'Ver', exact: true }).click();
      await expect(
        editorPage.locator('aside').getByText(articleTitle, { exact: true }).first(),
      ).toBeVisible();
      await expect(
        editorPage.getByRole('button', { name: 'Restaurar', exact: true }),
      ).toHaveCount(0);

      await editorPage.goto('/admin/articulos');
      const editorRow = editorPage.locator('li', { hasText: articleTitle });
      await expect(editorRow).toBeVisible();
      await expect(
        editorRow.getByRole('link', { name: 'Ver', exact: true }),
      ).toBeVisible();
      await expect(
        editorRow.getByRole('link', { name: 'Editar', exact: true }),
      ).toHaveCount(0);

      // Limpieza del flujo feliz: el administrador elimina el artículo y
      // después el perfil.
      await page.goto(articleUrl);
      page.once('dialog', (dialog) => dialog.accept());
      await page.getByRole('button', { name: 'Eliminar artículo' }).click();
      await expect(page).toHaveURL(/\/admin\/articulos$/);
      await expect(page.getByText(articleTitle)).toHaveCount(0);

      await page.goto('/admin/redactores');
      await page.locator('#users-search').fill(editorEmail);
      const redactorRow = page.locator('li', { hasText: editorEmail });
      await expect(redactorRow).toBeVisible();
      page.once('dialog', (dialog) => dialog.accept());
      await redactorRow
        .getByRole('button', { name: 'Eliminar', exact: true })
        .click();
      await expect(
        page.getByText(`Perfil eliminado: ${editorName}`),
      ).toBeVisible();
      await expect(page.locator('li', { hasText: editorEmail })).toHaveCount(0);
    } finally {
      // Cierra los contextos aunque falle el flujo y limpia por API en el orden
      // correcto: artículo, invitaciones pendientes y perfil.
      await previewContext?.close();
      await editorContext?.close();
      await deleteTestArticle(request, articleTitle, articleId);
      await revokeTestInvitations(request, editorEmail);
      await deleteTestUser(request, editorEmail);
    }
  });

  test('la agenda editorial carga y sincroniza sin clave', async ({ page }) => {
    await loginAsAdmin(page);
    await page
      .getByRole('navigation', { name: 'Navegación de redacción' })
      .getByRole('link', { name: 'Agenda' })
      .click();

    await expect(page).toHaveURL(/\/admin\/agenda$/);
    await expect(
      page.getByRole('heading', { name: 'Agenda', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Últimas sincronizaciones' }),
    ).toBeVisible();
    await expect(
      page.getByText('Metallica: M72 World Tour', { exact: true }),
    ).toBeVisible();

    await page
      .getByRole('button', { name: 'Sincronizar Ticketmaster' })
      .click();
    await expect(
      page.getByText(/Sincronización omitida|Sincronización completada/),
    ).toBeVisible();
  });
});
