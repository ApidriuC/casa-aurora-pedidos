import { describe, expect, it } from 'vitest';
import { campoServidorAFormulario, esquemaPedido, formatoAsesora } from '../utils/validacion';

const valido = { asesora: 'AS-50211', lineas: [{ producto: '10452', cantidad: 2 }] };
const errorEn = async (datos: unknown) => {
  try {
    await esquemaPedido.validate(datos, { abortEarly: false });
    return [];
  } catch (e) {
    return (e as { inner: { path: string }[] }).inner.map((i) => i.path);
  }
};

describe('esquema del pedido (mismas reglas que el servidor)', () => {
  it('acepta un pedido válido y los límites 1, 24 y 30 líneas', async () => {
    expect(await errorEn(valido)).toEqual([]);
    expect(await errorEn({ ...valido, lineas: [{ producto: '1', cantidad: 24 }] })).toEqual([]);
    expect(await errorEn({ ...valido, lineas: Array(30).fill({ producto: '1', cantidad: 1 }) })).toEqual([]);
  });

  it.each([
    [{ ...valido, asesora: '50211' }, 'asesora'],
    [{ ...valido, asesora: 'AS-5021' }, 'asesora'],
    [{ ...valido, lineas: [] }, 'lineas'],
    [{ ...valido, lineas: Array(31).fill({ producto: '1', cantidad: 1 }) }, 'lineas'],
    [{ ...valido, lineas: [{ producto: '10452', cantidad: 1 }, { producto: '1', cantidad: 0 }] }, 'lineas[1].cantidad'],
    [{ ...valido, lineas: [{ producto: '10452', cantidad: 25 }] }, 'lineas[0].cantidad'],
    [{ ...valido, lineas: [{ producto: '10452', cantidad: 1.5 }] }, 'lineas[0].cantidad'],
    [{ ...valido, lineas: [{ producto: ' ', cantidad: 1 }] }, 'lineas[0].producto'],
  ])('rechaza %j en %s', async (datos, campo) => {
    expect(await errorEn(datos)).toContain(campo);
  });

  it('traduce el nombre de campo del servidor al del formulario', () => {
    expect(campoServidorAFormulario('lineas[1].cantidad')).toBe('lineas.1.cantidad');
  });
});

describe('formato del código de asesora', () => {
  it.each([
    ['50211', 'AS-50211'],
    ['as50211', 'AS-50211'],
    ['AS-50211', 'AS-50211'],
    ['AS-5021199', 'AS-50211'],
    ['a', 'A'],
    ['as-', 'AS-'],
    ['x', ''],
    ['AS-', 'AS-'],
  ])('%s queda como %s', (escrito, esperado) => {
    expect(formatoAsesora(escrito)).toBe(esperado);
  });
});
