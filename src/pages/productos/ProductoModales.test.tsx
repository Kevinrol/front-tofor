// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AjusteStockModal } from '../../components/AjusteStockModal/AjusteStockModal';
import { ProductoMovimientosModal } from './ProductoMovimientosModal';
import { ProductoFormModal } from './ProductoFormModal';
import {
  MovimientoStock,
  Producto,
  productosService,
} from '../../services/productos.service';

vi.mock('../../components/LectorCodigoBarrasModal/LectorCodigoBarrasModal', () => ({
  LectorCodigoBarrasModal: () => null,
}));

const PRODUCTO_BASE: Producto = {
  id_producto: 1,
  codigo_barras: '7770001000011',
  nombre_producto: 'Lápiz Grafito HB x12',
  precio: 18,
  precio_compra: 12,
  stock_actual: 20,
  stock_minimo: 5,
  estado: true,
};

describe('AjusteStockModal, ProductoMovimientosModal y ProductoFormModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('AjusteStockModal exige motivo también para ENTRADA y envía motivo e id_usuario', async () => {
    const spy = vi
      .spyOn(productosService, 'ajustarStock')
      .mockResolvedValue({ ...PRODUCTO_BASE, stock_actual: 25 });
    const onGuardado = vi.fn();

    render(
      <AjusteStockModal
        producto={PRODUCTO_BASE}
        usuarioId={2}
        onClose={vi.fn()}
        onGuardado={onGuardado}
      />,
    );

    const btnConfirmar = screen.getByRole('button', {
      name: /Confirmar Ajuste/i,
    }) as HTMLButtonElement;
    // En ENTRADA sin motivo, el botón debe estar deshabilitado
    expect(btnConfirmar.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText(/Cantidad a ajustar/i), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByLabelText(/Motivo del ajuste/i), {
      target: { value: 'Sobrante de conteo físico' },
    });

    expect(btnConfirmar.disabled).toBe(false);
    fireEvent.click(btnConfirmar);

    await waitFor(() => {
      expect(spy).toHaveBeenCalledTimes(1);
    });
    expect(spy).toHaveBeenCalledWith(1, {
      tipo: 'ENTRADA',
      cantidad: 5,
      motivo: 'Sobrante de conteo físico',
      id_usuario: 2,
    });
    expect(onGuardado).toHaveBeenCalledTimes(1);
  });

  it('ProductoMovimientosModal carga y muestra los movimientos con motivo y responsable', async () => {
    const movs: MovimientoStock[] = [
      {
        id_movimiento: 10,
        id_producto: 1,
        tipo: 'SALIDA',
        cantidad: 3,
        stock_anterior: 20,
        stock_nuevo: 17,
        motivo: 'Merma por cajas dañadas',
        id_usuario: 2,
        nombre_usuario: 'Nelly Mamani',
        fecha: '2026-12-02T13:00:00Z',
      },
    ];
    vi.spyOn(productosService, 'getMovimientos').mockResolvedValue(movs);

    render(
      <ProductoMovimientosModal
        producto={PRODUCTO_BASE}
        onClose={vi.fn()}
        onError={vi.fn()}
      />,
    );

    expect(await screen.findByText('Merma por cajas dañadas')).toBeTruthy();
    expect(screen.getByText('Nelly Mamani')).toBeTruthy();
  });

  it('ProductoFormModal permite crear un producto sin código de barras (opcional)', async () => {
    const createSpy = vi
      .spyOn(productosService, 'create')
      .mockResolvedValue({ ...PRODUCTO_BASE, id_producto: 99, codigo_barras: null });
    const onGuardado = vi.fn();

    render(
      <ProductoFormModal
        open={true}
        editando={null}
        productosExistentes={[PRODUCTO_BASE]}
        marcas={[]}
        lineas={[]}
        onClose={vi.fn()}
        onGuardado={onGuardado}
        onInfo={vi.fn()}
        onError={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Nombre del producto/i), {
      target: { value: 'Borrador Blanco Nuevo' },
    });
    fireEvent.change(screen.getByLabelText(/Precio de venta/i), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByLabelText(/Precio de compra/i), {
      target: { value: '3' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Guardar/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre_producto: 'Borrador Blanco Nuevo',
        precio: 5,
        precio_compra: 3,
      }),
    );
  });

  it('ProductoFormModal bloquea nombre duplicado globalmente (sin importar marca, línea ni estado inactivo)', () => {
    const prodActivo: Producto = {
      ...PRODUCTO_BASE,
      id_marca: 1,
      id_linea: 2,
      estado: true,
    };
    const prodInactivo: Producto = {
      ...PRODUCTO_BASE,
      id_producto: 2,
      nombre_producto: 'Cuaderno Antiguo',
      estado: false,
    };

    render(
      <ProductoFormModal
        open={true}
        editando={null}
        productosExistentes={[prodActivo, prodInactivo]}
        marcas={[{ id_marca: 1, nombre_marca: 'Faber-Castell' }]}
        lineas={[{ id_linea: 2, nombre_linea: 'Lápices' }]}
        onClose={vi.fn()}
        onGuardado={vi.fn()}
        onInfo={vi.fn()}
        onError={vi.fn()}
      />,
    );

    // Incluso sin elegir marca ni línea, detecta el duplicado sin acentos ni espacios extra
    fireEvent.change(screen.getByLabelText(/Nombre del producto/i), {
      target: { value: '  lapiz   grafito hb x12 ' },
    });
    expect(
      screen.getByText(/Ya existe un producto con ese nombre: "Lápiz Grafito HB x12" \(Activo\)/i),
    ).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: /Guardar/i }) as HTMLButtonElement).disabled,
    ).toBe(true);

    // También bloquea coincidencia contra productos inactivos
    fireEvent.change(screen.getByLabelText(/Nombre del producto/i), {
      target: { value: 'cuaderno antiguo' },
    });
    expect(
      screen.getByText(/Ya existe un producto con ese nombre: "Cuaderno Antiguo" \(Inactivo\)/i),
    ).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: /Guardar/i }) as HTMLButtonElement).disabled,
    ).toBe(true);

    // Nombre nuevo queda disponible
    fireEvent.change(screen.getByLabelText(/Nombre del producto/i), {
      target: { value: 'Borrador Escolar Nuevo' },
    });
    expect(screen.getByText(/Nombre disponible/i)).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: /Guardar/i }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });
});
