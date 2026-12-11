import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { onlineManager } from '@tanstack/react-query';
import App from '../App';
import { pedidosService } from '../services/pedidosService';
import { errorAxios, listaConUno, listaVacia, pedidoS1 } from './datos';

vi.mock('../services/pedidosService', () => ({ pedidosService: { registrar: vi.fn(), listar: vi.fn() } }));
const servicio = vi.mocked(pedidosService);

const llenarPedido = async (usuario: ReturnType<typeof userEvent.setup>, asesora = 'AS-50211') => {
  await usuario.type(screen.getByLabelText('Código de la asesora'), asesora);
  await usuario.type(screen.getByLabelText('Producto, línea 1'), '10452');
  await usuario.clear(screen.getByLabelText('Cantidad, línea 1'));
  await usuario.type(screen.getByLabelText('Cantidad, línea 1'), '2');
};

describe('pantalla de pedidos', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    servicio.listar.mockResolvedValue(listaVacia);
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    window.dispatchEvent(new Event('online'));
    vi.restoreAllMocks();
  });

  it('sin conexión avisa en el listado y permite recargar', async () => {
    const usuario = userEvent.setup();
    onlineManager.setOnline(false);
    servicio.listar.mockResolvedValue(listaConUno);
    render(<App />);
    await usuario.selectOptions(screen.getByLabelText('Sesión simulada'), 'dev-gerente-lz0331');

    expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión.');
    expect(screen.queryByText('Cargando pedidos…')).not.toBeInTheDocument();

    act(() => onlineManager.setOnline(true));
    await usuario.click(screen.getByRole('button', { name: 'Recargar' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('si la API falla muestra el error con el botón Recargar', async () => {
    servicio.listar.mockRejectedValue(errorAxios(500));
    render(<App />);
    const alerta = await screen.findByRole('alert', {}, { timeout: 4000 });
    expect(alerta).toHaveTextContent('No se pudieron cargar los pedidos.');
    expect(within(alerta).getByRole('button', { name: 'Recargar' })).toBeInTheDocument();
  });

  it('no tiene violaciones de accesibilidad automáticas', async () => {
    servicio.listar.mockResolvedValue(listaConUno);
    const { container } = render(<App />);
    await screen.findByRole('table');
    const resultado = await axe.run(container, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] });
    expect(resultado.violations).toEqual([]);
  });

  it('sugiere los productos de la campaña sin precios', async () => {
    const { container } = render(<App />);
    expect(screen.getByLabelText('Producto, línea 1')).toHaveAttribute('list', 'productos-campana');
    const opciones = container.querySelectorAll('#productos-campana option');
    expect(opciones).toHaveLength(6);
    expect(opciones[0]).toHaveAttribute('label', '10452 · Perfume Brisa 50 ml');
    expect(container.querySelector('datalist')!.textContent).not.toMatch(/\$|89\.?900/);
  });

  it('muestra el nombre del producto o avisa si el código no existe', async () => {
    const usuario = userEvent.setup();
    render(<App />);
    const producto = screen.getByLabelText('Producto, línea 1');
    await usuario.type(producto, '10452');
    expect(producto).toHaveAccessibleDescription('Perfume Brisa 50 ml');
    await usuario.clear(producto);
    await usuario.type(producto, '12345');
    expect(producto).toHaveAccessibleDescription('Código no encontrado en el catálogo de la campaña.');
  });

  it('el código de la asesora toma el formato AS-NNNNN al escribir', async () => {
    const usuario = userEvent.setup();
    render(<App />);
    const asesora = screen.getByLabelText('Código de la asesora');
    await usuario.type(asesora, 'as 50211 99');
    expect(asesora).toHaveValue('AS-50211');
  });

  it('la cantidad solo acepta hasta 2 dígitos', async () => {
    const usuario = userEvent.setup();
    render(<App />);
    const cantidad = screen.getByLabelText('Cantidad, línea 1');
    await usuario.clear(cantidad);
    await usuario.type(cantidad, '2a-4.567');
    expect(cantidad).toHaveValue('24');
  });

  it('valida en el cliente e indica la línea a corregir', async () => {
    const usuario = userEvent.setup();
    render(<App />);
    await usuario.type(screen.getByLabelText('Código de la asesora'), 'AS-502');
    await usuario.clear(screen.getByLabelText('Cantidad, línea 1'));
    await usuario.type(screen.getByLabelText('Cantidad, línea 1'), '30');
    await usuario.click(screen.getByRole('button', { name: 'Registrar pedido' }));

    const resumen = await screen.findByRole('alert');
    expect(within(resumen).getByText(/Asesora: Usa el formato/)).toBeInTheDocument();
    expect(within(resumen).getByText(/Línea 1, cantidad/)).toBeInTheDocument();
    expect(screen.getByLabelText('Cantidad, línea 1')).toHaveAttribute('aria-invalid', 'true');
    expect(servicio.registrar).not.toHaveBeenCalled();
  });

  it('muestra los errores del servidor en la línea correspondiente', async () => {
    const usuario = userEvent.setup();
    servicio.registrar.mockRejectedValue(
      errorAxios(400, { errores: [{ campo: 'lineas[0].producto', mensaje: 'El producto 99999 no está en el catálogo de C-17.' }] }),
    );
    render(<App />);
    await llenarPedido(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Registrar pedido' }));

    expect(await screen.findByText('El producto 99999 no está en el catálogo de C-17.', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByLabelText('Producto, línea 1')).toHaveAttribute('aria-invalid', 'true');
  });

  it('muestra un error del servidor sobre todas las líneas', async () => {
    const usuario = userEvent.setup();
    servicio.registrar.mockRejectedValue(errorAxios(400, { errores: [{ campo: 'lineas', mensaje: 'El pedido no cumple el mínimo.' }] }));
    render(<App />);
    await llenarPedido(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Registrar pedido' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Líneas: El pedido no cumple el mínimo.');
  });

  it('al registrar muestra campaña, ganancia y valor a pagar', async () => {
    const usuario = userEvent.setup();
    servicio.registrar.mockResolvedValue(pedidoS1);
    render(<App />);
    await llenarPedido(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Registrar pedido' }));

    const modal = await screen.findByRole('dialog', { name: 'Pedido registrado' });
    expect(modal).toHaveTextContent('C-17');
    expect(modal).toHaveTextContent(/128\.640/);
    expect(modal).toHaveTextContent(/306\.160/);
    expect(screen.getByLabelText('Código de la asesora')).toHaveValue('');

    await usuario.click(within(modal).getByRole('button', { name: 'Aceptar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Código de la asesora')).toHaveFocus();
  });

  it('sin señal el pedido queda en la cola y se puede seguir registrando', async () => {
    const usuario = userEvent.setup();
    servicio.registrar
      .mockRejectedValueOnce(errorAxios())
      .mockImplementation((_t, clave, s) => Promise.resolve({ ...pedidoS1, id: clave, asesora: s.asesora }));
    render(<App />);

    await llenarPedido(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Registrar pedido' }));
    const cola = await screen.findByRole('region', { name: /Pedidos sin enviar/ });
    expect(cola).toHaveTextContent('AS-50211');
    expect(cola).toHaveTextContent('Pendiente — NO registrado');
    expect(screen.getByLabelText('Código de la asesora')).toBeEnabled();
    expect(screen.getByLabelText('Código de la asesora')).toHaveValue('');

    await llenarPedido(usuario, 'AS-50388');
    await usuario.click(screen.getByRole('button', { name: 'Registrar pedido' }));
    expect(within(cola).getAllByText('Pendiente — NO registrado')).toHaveLength(2);
    expect(screen.getByRole('banner')).toHaveTextContent('2 pedidos sin enviar');
    expect(servicio.registrar).toHaveBeenCalledTimes(1);
    expect(localStorage.length + sessionStorage.length).toBe(0);

    await act(async () => void window.dispatchEvent(new Event('online')));

    await waitFor(() => expect(servicio.registrar).toHaveBeenCalledTimes(3));
    const [primera, reintento, segunda] = servicio.registrar.mock.calls;
    expect(reintento[1]).toBe(primera[1]);
    expect(segunda[1]).not.toBe(primera[1]);
    expect(segunda[2].asesora).toBe('AS-50388');
    expect(await screen.findByText('Registrados al volver la señal')).toBeInTheDocument();
    expect(screen.queryByText('Pendiente — NO registrado')).not.toBeInTheDocument();
    expect(screen.queryByText(/quedó en la cola de envío/)).not.toBeInTheDocument();
    expect(screen.getByRole('banner')).not.toHaveTextContent('sin enviar');
  });

  it('eliminar de la cola pide confirmación en una ventana y Cancelar lo conserva', async () => {
    const usuario = userEvent.setup();
    render(<App />);
    await act(async () => void window.dispatchEvent(new Event('offline')));
    await llenarPedido(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Registrar pedido' }));

    const eliminar = await screen.findByRole('button', { name: 'Eliminar de la cola el pedido de AS-50211' });
    await usuario.click(eliminar);
    const modal = screen.getByRole('dialog', { name: 'Eliminar pedido de la cola' });
    expect(modal).toHaveTextContent('AS-50211');
    expect(within(modal).getByRole('button', { name: 'Cancelar' })).toHaveFocus();

    await usuario.click(within(modal).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Pendiente — NO registrado')).toBeInTheDocument();
    expect(eliminar).toHaveFocus();
  });

  it('se puede eliminar un pedido de la cola y no se envía', async () => {
    const usuario = userEvent.setup();
    render(<App />);
    await act(async () => void window.dispatchEvent(new Event('offline')));

    await llenarPedido(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Registrar pedido' }));
    await usuario.click(await screen.findByRole('button', { name: 'Eliminar de la cola el pedido de AS-50211' }));
    const modal = screen.getByRole('dialog', { name: 'Eliminar pedido de la cola' });
    await usuario.click(within(modal).getByRole('button', { name: 'Eliminar' }));

    expect(screen.queryByText('Pendiente — NO registrado')).not.toBeInTheDocument();
    await act(async () => void window.dispatchEvent(new Event('online')));
    expect(servicio.registrar).not.toHaveBeenCalled();
  });

  it('un rechazo al volver la señal queda en la cola y Corregir lo lleva al formulario', async () => {
    const usuario = userEvent.setup();
    servicio.registrar.mockRejectedValue(
      errorAxios(400, { errores: [{ campo: 'lineas[0].producto', mensaje: 'El producto no está en el catálogo de C-17.' }] }),
    );
    render(<App />);
    await act(async () => void window.dispatchEvent(new Event('offline')));
    await llenarPedido(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Registrar pedido' }));

    await act(async () => void window.dispatchEvent(new Event('online')));
    const cola = await screen.findByRole('region', { name: /Pedidos sin enviar/ });
    expect(await within(cola).findByText('Rechazado')).toBeInTheDocument();
    expect(cola).toHaveTextContent('El producto no está en el catálogo de C-17.');

    const alerta = screen.getByText('Un pedido de la cola no se registró:').closest('[role="alert"]')!;
    expect(alerta).toHaveTextContent('AS-50211: El producto no está en el catálogo de C-17.');

    await usuario.click(within(cola).getByRole('button', { name: 'Corregir' }));
    expect(screen.getByLabelText('Código de la asesora')).toHaveValue('AS-50211');
    expect(screen.getByLabelText('Producto, línea 1')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText('Rechazado')).not.toBeInTheDocument();
    expect(screen.queryByText('Un pedido de la cola no se registró:')).not.toBeInTheDocument();
  });

  it('alerta cuando la asesora de un pedido de la cola no existe', async () => {
    const usuario = userEvent.setup();
    servicio.registrar.mockRejectedValue(errorAxios(404, { codigo: 'ASESORA_NO_ENCONTRADA' }));
    render(<App />);
    await act(async () => void window.dispatchEvent(new Event('offline')));
    await llenarPedido(usuario, 'AS-00000');
    await usuario.click(screen.getByRole('button', { name: 'Registrar pedido' }));
    await act(async () => void window.dispatchEvent(new Event('online')));

    const titulo = await screen.findByText('Un pedido de la cola no se registró:');
    expect(titulo.closest('[role="alert"]')).toHaveTextContent('AS-00000: La asesora no existe o no pertenece a tu zona.');
  });

  it('pide confirmación antes de cerrar la página con pedidos en la cola', async () => {
    const usuario = userEvent.setup();
    render(<App />);
    await act(async () => void window.dispatchEvent(new Event('offline')));
    await llenarPedido(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Registrar pedido' }));
    await screen.findByText('Pendiente — NO registrado');

    const cierre = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(cierre);
    expect(cierre.defaultPrevented).toBe(true);
  });

  it('un pedido nuevo usa otra clave de idempotencia', async () => {
    const usuario = userEvent.setup();
    servicio.registrar.mockResolvedValue(pedidoS1);
    render(<App />);
    await llenarPedido(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Registrar pedido' }));
    const modal = await screen.findByRole('dialog', { name: 'Pedido registrado' });
    await usuario.click(within(modal).getByRole('button', { name: 'Aceptar' }));
    await llenarPedido(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Registrar pedido' }));
    await waitFor(() => expect(servicio.registrar).toHaveBeenCalledTimes(2));
    expect(servicio.registrar.mock.calls[0][1]).not.toBe(servicio.registrar.mock.calls[1][1]);
  });

  it('sin cupo muestra un mensaje sin montos de cupo ni deuda', async () => {
    const usuario = userEvent.setup();
    servicio.registrar.mockRejectedValue(
      errorAxios(409, { codigo: 'CUPO_INSUFICIENTE', mensaje: 'La asesora no tiene cupo suficiente para este pedido.' }),
    );
    render(<App />);
    await llenarPedido(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Registrar pedido' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('no tiene cupo suficiente');
  });

  it('el gerente ve el listado pero no el formulario', async () => {
    const usuario = userEvent.setup();
    servicio.listar.mockResolvedValue(listaConUno);
    render(<App />);
    await usuario.selectOptions(screen.getByLabelText('Sesión simulada'), 'dev-gerente-lz0331');
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar pedido' })).not.toBeInTheDocument();
  });

  it('muestra los totales de la campaña', async () => {
    servicio.listar.mockResolvedValue(listaConUno);
    render(<App />);
    const totales = await screen.findByText('Ganancia', { selector: 'dt' });
    expect(totales.parentElement).toHaveTextContent(/128\.640/);
  });
});
