import {
  RELEASE_TYPES,
  formatReleaseDate,
  isReleaseKind,
  releaseTypeLabel,
} from './release.utils';

describe('release utils', () => {
  it('valida los tipos de lanzamiento del contrato', () => {
    expect(RELEASE_TYPES).toEqual([
      'album',
      'ep',
      'single',
      'live',
      'compilation',
    ]);
    expect(isReleaseKind('album')).toBe(true);
    expect(isReleaseKind('single')).toBe(true);
    expect(isReleaseKind('vinilo')).toBe(false);
    expect(isReleaseKind(null)).toBe(false);
    expect(isReleaseKind('')).toBe(false);
  });

  it('formatea fechas en español sin depender de la zona horaria', () => {
    expect(formatReleaseDate('2026-11-05')).toBe('5 nov 2026');
    expect(formatReleaseDate('2027-01-22')).toBe('22 ene 2027');
  });

  it('traduce los formatos del contrato a etiquetas editoriales', () => {
    expect(RELEASE_TYPES.map(releaseTypeLabel)).toEqual([
      'Álbum',
      'EP',
      'Single',
      'Directo',
      'Recopilatorio',
    ]);
  });
});
