import { formatReadingTime, formatSlugLabel } from './format';

describe('formatReadingTime', () => {
  it('muestra los minutos de lectura en singular y plural', () => {
    expect(formatReadingTime(1)).toBe('1 min de lectura');
    expect(formatReadingTime(4)).toBe('4 min de lectura');
  });

  it('redondea valores positivos y oculta los vacíos o inválidos', () => {
    expect(formatReadingTime(2.6)).toBe('3 min de lectura');
    expect(formatReadingTime(0.2)).toBe('1 min de lectura');
    expect(formatReadingTime(0)).toBe('');
    expect(formatReadingTime(-2)).toBe('');
    expect(formatReadingTime(Number.NaN)).toBe('');
    expect(formatReadingTime(null)).toBe('');
    expect(formatReadingTime(undefined)).toBe('');
  });
});

describe('formatSlugLabel', () => {
  it('convierte slugs de etiqueta en nombres legibles', () => {
    expect(formatSlugLabel('giras')).toBe('Giras');
    expect(formatSlugLabel('heavy-metal')).toBe('Heavy Metal');
    expect(formatSlugLabel('punk--rock-')).toBe('Punk Rock');
  });

  it('devuelve una cadena vacía si no hay slug', () => {
    expect(formatSlugLabel('')).toBe('');
    expect(formatSlugLabel(null)).toBe('');
    expect(formatSlugLabel(undefined)).toBe('');
  });
});
