// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { VentaFormModal } from './VentaFormModal';
import { VentaDetalleModal } from './VentaDetalleModal';
import { VentaAnularModal } from './VentaAnularModal';
import { Venta, ventasService } from '../../services/ventas.service';
import { Producto } from '../../services/productos.service';
import { Cliente } from '../../services/clientes.service';
import { Usuario } from '../../services/usuarios.service';
import * as exportarReportes from '../../utils/exportarReportes';

vi.mock('../../components/LectorCodigoBarrasModal/LectorCodigoBarrasModal', () => ({
  LectorCodigoBarrasModal: () => null,
}));

const USUARIOS: Usuario[] = [
  {
    id_usuario: 2,
    nombre_completo: 'Nelly Admin',
    username: 'nelly',
    rol: 'ADMIN',
    turno: 'tiempo_completo',
    estado: true,
  },
];

const CLIENTES: Cliente[] = [
  {
    id_cliente: 1,
    razon_social_nombre: 'Librería El Estudiante',
    nit_ci: '4523189',
    telefono: '71122334',
    direccion: 'El Alto',
    tipo_cliente: 'Mayorista',
    estado: true,
  },
  {
    id_cliente: 2,
    razon_social_nombre: 'Andrea Morales',
    nit_ci: '6891234',
    telefono: '78112233',
    direccion: 'La Paz',
    tipo_cliente: 'Minorista',
    estado: true,
  },
];

const PRODUCTOS: Producto[] = [
  {
    id_producto: 10,
    codigo_barras: '7770001000011',
    nombre_producto: 'Lápiz Grafito HB x12',
    precio: 18,
    precio_compra: 12,
    stock_actual: 50,
    stock_minimo: 10,
    estado: true,
    unidades: [
      { id_unidad_producto: 1, nombre_unidad: 'Unidad', cantidad_unidades: 1, es_editable: false },
      { id_unidad_producto: 2, nombre_unidad: 'Docena', cantidad_unidades: 12, es_editable: false },
    ],
  },
];

describe('VentaFormModal y VentaDetalleModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('oculta Tipo de venta para minorista ocasional, lo muestra para Mayorista y registra la venta', async () => {
    const ventaCreada: Venta = {
      id_venta: 99,
      id_usuario: 2,
      id_cliente: 1,
      fecha_hora: '2026-12-02T12:00:00Z',
      tipo_venta: 'Credito',
      metodo_pago: 'QR',
      monto_total: 36,
      monto_descuento: 0,
      estado_pago: 'Pendiente',
      detalles: [],
    };
    const createSpy = vi.spyOn(ventasService, 'create').mockResolvedValue(ventaCreada);
    const onGuardado = vi.fn();

    render(
      <VentaFormModal
        open={true}
        editando={null}
        productos={PRODUCTOS}
        clientes={CLIENTES}
        usuarios={USUARIOS}
        usuarioAuthId={2}
        esAdmin={true}
        onClose={vi.fn()}
        onGuardado={onGuardado}
        onInfo={vi.fn()}
        onError={vi.fn()}
      />,
    );

    // Con Venta general no aparece el selector de Tipo de venta
    expect(screen.queryByLabelText('Tipo de venta')).toBeNull();

    // Al seleccionar un cliente Mayorista sí aparece
    fireEvent.change(screen.getByLabelText('Cliente'), { target: { value: '1' } });
    const selectTipo = screen.getByLabelText('Tipo de venta') as HTMLSelectElement;
    expect(selectTipo).toBeTruthy();

    fireEvent.change(selectTipo, { target: { value: 'Credito' } });
    fireEvent.change(screen.getByLabelText('Método de pago'), { target: { value: 'QR' } });

    // Agregar producto por búsqueda rápida
    const inputBusqueda = screen.getByPlaceholderText('Buscar código o nombre + Enter...');
    fireEvent.change(inputBusqueda, { target: { value: '7770001000011' } });
    fireEvent.keyDown(inputBusqueda, { key: 'Enter' });

    // Guardar
    fireEvent.click(screen.getByRole('button', { name: /Guardar/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        id_usuario: 2,
        id_cliente: 1,
        tipo_venta: 'Credito',
        metodo_pago: 'QR',
        estado_pago: 'Pendiente',
        detalles: [{ id_producto: 10, cantidad: 1 }],
      }),
    );
    expect(onGuardado).toHaveBeenCalledWith('Venta registrada y stock descontado.', ventaCreada);
  });

  it('en edición de venta a crédito restringe a clientes Mayoristas y oculta estado Anulado', () => {
    const ventaCredito: Venta = {
      id_venta: 4,
      id_usuario: 2,
      id_cliente: 1,
      fecha_hora: '2026-12-01T10:00:00Z',
      tipo_venta: 'Credito',
      metodo_pago: 'QR',
      monto_total: 100,
      monto_descuento: 10,
      estado_pago: 'Pendiente',
    };

    render(
      <VentaFormModal
        open={true}
        editando={ventaCredito}
        productos={PRODUCTOS}
        clientes={CLIENTES}
        usuarios={USUARIOS}
        usuarioAuthId={2}
        esAdmin={true}
        onClose={vi.fn()}
        onGuardado={vi.fn()}
        onInfo={vi.fn()}
        onError={vi.fn()}
      />,
    );

    const selectCliente = screen.getByLabelText(/Cliente/i) as HTMLSelectElement;
    const opcionesCliente = Array.from(selectCliente.options).map((o) => o.text);
    expect(opcionesCliente.some((t) => t.includes('Andrea Morales'))).toBe(false);
    expect(opcionesCliente.some((t) => t.includes('Librería El Estudiante'))).toBe(true);

    const selectEstado = screen.getByLabelText('Estado de pago') as HTMLSelectElement;
    const opcionesEstado = Array.from(selectEstado.options).map((o) => o.value);
    expect(opcionesEstado).toEqual(['Pagado', 'Pendiente']);
  });

  it('VentaDetalleModal muestra la nota de venta y ejecuta exportarComprobantePDF', () => {
    const pdfSpy = vi.spyOn(exportarReportes, 'exportarComprobantePDF').mockImplementation(() => undefined);
    const onInfo = vi.fn();

    const detalle: Venta = {
      id_venta: 7,
      id_usuario: 2,
      nombre_usuario: 'Nelly Admin',
      nombre_cliente: 'Librería El Estudiante',
      nit_cliente: '4523189',
      tipo_cliente: 'Mayorista',
      fecha_hora: '2026-12-02T11:30:00Z',
      tipo_venta: 'Contado',
      metodo_pago: 'Efectivo',
      monto_total: 36,
      monto_descuento: 0,
      monto_efectivo: 50,
      monto_cambio: 14,
      estado_pago: 'Pagado',
      detalles: [
        {
          id_detalle_venta: 1,
          id_producto: 10,
          nombre_producto: 'Lápiz Grafito HB x12',
          cantidad: 2,
          precio_aplicado: 18,
          subtotal: 36,
        },
      ],
    };

    render(
      <VentaDetalleModal
        detalle={detalle}
        onClose={vi.fn()}
        onInfo={onInfo}
        onError={vi.fn()}
      />,
    );

    expect(screen.getByText(/Nota de Venta #7/i)).toBeTruthy();
    expect(screen.getByText('Lápiz Grafito HB x12')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Descargar comprobante PDF/i }));
    expect(pdfSpy).toHaveBeenCalledWith(detalle);
    expect(onInfo).toHaveBeenCalledWith('Comprobante PDF descargado.');
  });

  it('VentaAnularModal exige motivo obligatorio y llama a ventasService.remove con motivo e id_usuario', async () => {
    const venta: Venta = {
      id_venta: 12,
      id_usuario: 2,
      nombre_cliente: 'Librería El Estudiante',
      fecha_hora: '2026-12-02T10:00:00Z',
      tipo_venta: 'Contado',
      metodo_pago: 'Efectivo',
      monto_total: 90,
      estado_pago: 'Pagado',
    };
    const removeSpy = vi
      .spyOn(ventasService, 'remove')
      .mockResolvedValue({ ...venta, estado_pago: 'Anulado', motivo_anulacion: 'Error de cobro en mostrador' });
    const onAnulada = vi.fn();

    render(
      <VentaAnularModal
        venta={venta}
        usuarioAuthId={2}
        onClose={vi.fn()}
        onAnulada={onAnulada}
        onError={vi.fn()}
      />,
    );

    const btnConfirmar = screen.getByRole('button', {
      name: /Confirmar Anulación/i,
    }) as HTMLButtonElement;
    expect(btnConfirmar.disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Error de cobro en mostrador' }));
    expect(btnConfirmar.disabled).toBe(false);

    fireEvent.click(btnConfirmar);

    await waitFor(() => {
      expect(removeSpy).toHaveBeenCalledWith(12, {
        motivo: 'Error de cobro en mostrador',
        id_usuario: 2,
      });
    });
    expect(onAnulada).toHaveBeenCalledWith('Venta anulada y stock restituido.');
  });
});
