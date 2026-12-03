import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import styles from '../../styles/crud.module.css';
import vStyles from './Ventas.module.css';
import { Modal } from '../../components/Modal/Modal';
import { LectorCodigoBarrasModal } from '../../components/LectorCodigoBarrasModal/LectorCodigoBarrasModal';
import {
  EstadoPagoVenta,
  MetodoPago,
  TipoVenta,
  Venta,
  VentaPayload,
  VentaUpdatePayload,
  ventasService,
} from '../../services/ventas.service';
import { Producto } from '../../services/productos.service';
import { Cliente } from '../../services/clientes.service';
import { Usuario } from '../../services/usuarios.service';
import { aNumero } from '../../utils/consulta';
import { LineaVentaForm, VentaCanasta } from './VentaCanasta';
import { VentaCobroPanel } from './VentaCobroPanel';

interface FormState {
  id_usuario: string;
  id_cliente: string;
  tipo_venta: TipoVenta;
  metodo_pago: MetodoPago;
  estado_pago: EstadoPagoVenta;
  monto_descuento: string;
  monto_efectivo: string;
  detalles: LineaVentaForm[];
}

const LINEA_VACIA: LineaVentaForm = {
  id_producto: '',
  cantidad: '1',
  unidad_venta: 'Unidad',
  factor_conversion: 1,
};

const FORM_VACIO: FormState = {
  id_usuario: '',
  id_cliente: '',
  tipo_venta: 'Contado',
  metodo_pago: 'Efectivo',
  estado_pago: 'Pagado',
  monto_descuento: '0',
  monto_efectivo: '',
  detalles: [{ ...LINEA_VACIA }],
};

const TIPOS_VENTA: TipoVenta[] = ['Contado', 'Credito'];
const METODOS: MetodoPago[] = ['Efectivo', 'QR'];
const ESTADOS_EDITABLES: EstadoPagoVenta[] = ['Pagado', 'Pendiente'];

export interface VentaFormModalProps {
  open: boolean;
  editando: Venta | null;
  abrirEscanerAlAbrir?: boolean;
  productos: Producto[];
  clientes: Cliente[];
  usuarios: Usuario[];
  usuarioAuthId?: number | null;
  esAdmin: boolean;
  onClose: () => void;
  onGuardado: (mensaje: string, ventaCreada?: Venta) => Promise<void> | void;
  onInfo: (mensaje: string) => void;
  onError: (mensaje: string) => void;
}

/**
 * Modal de creación y edición de ventas en mostrador.
 * Incluye validación de crédito exclusivo para mayoristas, canasta POS, escáner y panel de cobro.
 */
export const VentaFormModal: React.FC<VentaFormModalProps> = ({
  open,
  editando,
  abrirEscanerAlAbrir = false,
  productos,
  clientes,
  usuarios,
  usuarioAuthId,
  esAdmin,
  onClose,
  onGuardado,
  onInfo,
  onError,
}) => {
  const [form, setForm] = useState<FormState>(FORM_VACIO);
  const [busquedaRapida, setBusquedaRapida] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      setScannerOpen(false);
      return;
    }

    setBusquedaRapida('');
    if (editando) {
      setForm({
        ...FORM_VACIO,
        id_usuario: String(editando.id_usuario),
        id_cliente:
          editando.id_cliente != null ? String(editando.id_cliente) : '',
        tipo_venta: editando.tipo_venta as TipoVenta,
        metodo_pago: editando.metodo_pago as MetodoPago,
        estado_pago: editando.estado_pago as EstadoPagoVenta,
        monto_descuento: String(Number(editando.monto_descuento ?? 0)),
        monto_efectivo:
          editando.monto_efectivo !== null &&
          editando.monto_efectivo !== undefined
            ? String(editando.monto_efectivo)
            : '',
        detalles: [{ ...LINEA_VACIA }],
      });
      setScannerOpen(false);
    } else {
      const idPorDefecto =
        usuarioAuthId != null
          ? String(usuarioAuthId)
          : usuarios[0]?.id_usuario != null
            ? String(usuarios[0].id_usuario)
            : '';
      setForm({
        ...FORM_VACIO,
        id_usuario: idPorDefecto,
        detalles: [{ ...LINEA_VACIA }],
      });
      setScannerOpen(abrirEscanerAlAbrir);
    }
  }, [open, editando, usuarioAuthId, usuarios, abrirEscanerAlAbrir]);

  const subtotalEstimado = useMemo(() => {
    return form.detalles.reduce((acc, linea) => {
      const prod = productos.find(
        (p) => String(p.id_producto) === linea.id_producto,
      );
      const pUnit = prod ? Number(prod.precio) : 0;
      const cant = Number(linea.cantidad) || 0;
      const factor = Number(linea.factor_conversion) || 1;
      return acc + cant * factor * pUnit;
    }, 0);
  }, [form.detalles, productos]);

  const clienteSeleccionado = useMemo(() => {
    if (!form.id_cliente) return null;
    return (
      clientes.find((c) => String(c.id_cliente) === String(form.id_cliente)) ??
      null
    );
  }, [form.id_cliente, clientes]);

  const esClienteMayorista = clienteSeleccionado?.tipo_cliente === 'Mayorista';

  const descuentoNum = Math.max(0, Number(form.monto_descuento) || 0);
  const totalEstimado = Math.max(0, subtotalEstimado - descuentoNum);

  const subtotalEdicion = editando
    ? Number(editando.monto_total ?? 0) + Number(editando.monto_descuento ?? 0)
    : 0;
  const totalEdicion = Math.max(0, subtotalEdicion - descuentoNum);

  const cambiarClienteNuevo = (nuevoIdCliente: string) => {
    const cli = clientes.find(
      (c) => String(c.id_cliente) === String(nuevoIdCliente),
    );
    const esMayorista = cli?.tipo_cliente === 'Mayorista';

    setForm((prev) => ({
      ...prev,
      id_cliente: nuevoIdCliente,
      monto_descuento: '0',
      tipo_venta: esMayorista ? prev.tipo_venta : 'Contado',
      estado_pago: esMayorista ? prev.estado_pago : 'Pagado',
    }));
  };

  const agregarProductoAlDetalle = (prod: Producto) => {
    const idStr = String(prod.id_producto);
    const uDefault = 'Unidad';
    const fDefault = 1;

    setForm((prev) => {
      const idx = prev.detalles.findIndex(
        (d) => d.id_producto === idStr && d.unidad_venta === uDefault,
      );
      if (idx >= 0) {
        const detalles = prev.detalles.map((d, i) =>
          i === idx
            ? { ...d, cantidad: String((Number(d.cantidad) || 0) + 1) }
            : d,
        );
        return { ...prev, detalles };
      }
      const emptyIdx = prev.detalles.findIndex((d) => !d.id_producto);
      if (emptyIdx >= 0) {
        const detalles = prev.detalles.map((d, i) =>
          i === emptyIdx
            ? {
                id_producto: idStr,
                cantidad: '1',
                unidad_venta: uDefault,
                factor_conversion: fDefault,
              }
            : d,
        );
        return { ...prev, detalles };
      }
      return {
        ...prev,
        detalles: [
          ...prev.detalles,
          {
            id_producto: idStr,
            cantidad: '1',
            unidad_venta: uDefault,
            factor_conversion: fDefault,
          },
        ],
      };
    });
  };

  const agregarPorBusqueda = (q: string) => {
    const term = q.trim().toLowerCase();
    if (!term) return;
    const match = productos.find(
      (p) =>
        (p.codigo_barras ?? '').toLowerCase() === term ||
        p.nombre_producto.toLowerCase().includes(term),
    );
    if (!match?.id_producto) {
      onError('Producto no encontrado.');
      return;
    }
    agregarProductoAlDetalle(match);
    setBusquedaRapida('');
  };

  const agregarPorCodigoBarras = (codigo: string) => {
    const term = codigo.trim().toLowerCase();
    if (!term) return;
    const match = productos.find(
      (p) => (p.codigo_barras ?? '').trim().toLowerCase() === term,
    );
    if (!match?.id_producto) {
      onError(
        `No se encontró ningún producto con el código de barras: ${codigo}`,
      );
      return;
    }
    if (match.stock_actual <= 0) {
      onError(`Atención: "${match.nombre_producto}" tiene stock 0.`);
    }
    agregarProductoAlDetalle(match);
    onInfo(`Producto agregado: ${match.nombre_producto}`);
  };

  const actualizarLinea = (index: number, cambios: Partial<LineaVentaForm>) => {
    setForm((prev) => ({
      ...prev,
      detalles: prev.detalles.map((linea, i) =>
        i === index ? { ...linea, ...cambios } : linea,
      ),
    }));
  };

  const agregarLinea = () =>
    setForm((prev) => ({
      ...prev,
      detalles: [...prev.detalles, { ...LINEA_VACIA }],
    }));

  const quitarLinea = (index: number) =>
    setForm((prev) => ({
      ...prev,
      detalles: prev.detalles.filter((_, i) => i !== index),
    }));

  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editando?.id_venta != null) {
        if (descuentoNum > subtotalEdicion + 0.001) {
          onError('El descuento no puede superar el subtotal de la venta.');
          return;
        }

        const payload: VentaUpdatePayload = {
          estado_pago: form.estado_pago,
          monto_descuento: descuentoNum,
        };

        const idCliente = aNumero(form.id_cliente);
        payload.id_cliente = idCliente ?? null;

        if (editando.tipo_venta === 'Credito') {
          const cli = clientes.find((c) => c.id_cliente === idCliente);
          if (!cli || cli.tipo_cliente !== 'Mayorista') {
            onError(
              'Una venta a crédito solo puede estar asociada a un cliente Mayorista registrado.',
            );
            return;
          }
        }

        if (editando.metodo_pago === 'Efectivo') {
          const efectivo = aNumero(form.monto_efectivo);
          if (efectivo === undefined) {
            onError('Indica el monto entregado en efectivo.');
            return;
          }
          if (efectivo < totalEdicion) {
            onError('El monto entregado es menor al nuevo total de la venta.');
            return;
          }
          payload.monto_efectivo = efectivo;
        }

        await ventasService.update(editando.id_venta, payload);
        await onGuardado('Venta actualizada correctamente.');
      } else {
        const idUsuario = aNumero(form.id_usuario);
        if (idUsuario === undefined) {
          onError('Selecciona el vendedor (usuario).');
          return;
        }
        const detalles = form.detalles
          .map((linea) => {
            const cant = aNumero(linea.cantidad) ?? 0;
            const factor = Number(linea.factor_conversion) || 1;
            return {
              id_producto: aNumero(linea.id_producto),
              cantidad: cant * factor,
            };
          })
          .filter(
            (d): d is { id_producto: number; cantidad: number } =>
              d.id_producto !== undefined && d.cantidad > 0,
          );

        if (detalles.length === 0) {
          onError('Agrega al menos un producto con cantidad válida.');
          return;
        }

        if (form.tipo_venta === 'Credito' && !esClienteMayorista) {
          onError(
            'Las ventas a crédito solo están permitidas para clientes mayoristas registrados.',
          );
          return;
        }

        const payload: VentaPayload = {
          id_usuario: idUsuario,
          tipo_venta: esClienteMayorista ? form.tipo_venta : 'Contado',
          metodo_pago: form.metodo_pago,
          monto_descuento: descuentoNum,
          detalles,
        };
        const idCliente = aNumero(form.id_cliente);
        if (idCliente !== undefined) payload.id_cliente = idCliente;

        if (payload.tipo_venta === 'Credito') {
          payload.estado_pago = form.estado_pago || 'Pendiente';
          if (form.monto_efectivo && form.monto_efectivo.trim() !== '') {
            payload.monto_efectivo = aNumero(form.monto_efectivo);
          }
        } else if (form.metodo_pago === 'Efectivo') {
          const efectivo = aNumero(form.monto_efectivo);
          if (efectivo === undefined) {
            onError('Indica el monto entregado en efectivo.');
            return;
          }
          if (efectivo < totalEstimado) {
            onError('El monto en efectivo es menor al total de la venta.');
            return;
          }
          payload.monto_efectivo = efectivo;
          payload.estado_pago = 'Pagado';
        } else {
          payload.estado_pago = form.estado_pago || 'Pagado';
        }

        const creada = await ventasService.create(payload);
        await onGuardado('Venta registrada y stock descontado.', creada);
      }
    } catch (error) {
      onError(
        error instanceof Error ? error.message : 'Error al guardar la venta.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        title={editando ? `Editar Venta #${editando.id_venta}` : 'Nueva Venta'}
        onClose={onClose}
        width={editando ? 520 : 780}
        footer={
          <div className={vStyles.modalFooterResponsive}>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnGhost}`}
              onClick={onClose}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-venta"
              className={`${styles.btn} ${styles.btnPrimary}`}
              disabled={saving}
            >
              {saving ? (
                <Loader2 size={16} className={styles.spinner} />
              ) : (
                <Save size={16} />
              )}
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        }
      >
        {editando ? (
          <form
            id="form-venta"
            onSubmit={guardar}
            className={styles.formGrid}
            noValidate
          >
            <div className={`${styles.field} ${styles.formGridFull}`}>
              <span className={styles.hint}>
                Puedes actualizar cliente, descuento, estado de pago y monto
                entregado. El total y el vuelto se recalculan automáticamente.
              </span>
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="venta-cliente">
                Cliente{' '}
                {editando.tipo_venta === 'Credito'
                  ? '(Solo Mayoristas por ser venta a Crédito)'
                  : ''}
              </label>
              <select
                id="venta-cliente"
                className={styles.select}
                value={form.id_cliente}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, id_cliente: e.target.value }))
                }
              >
                {editando.tipo_venta !== 'Credito' && (
                  <option value="">Venta general</option>
                )}
                {clientes
                  .filter((c) =>
                    editando.tipo_venta === 'Credito'
                      ? c.tipo_cliente === 'Mayorista'
                      : true,
                  )
                  .map((c) => (
                    <option key={c.id_cliente} value={c.id_cliente}>
                      {c.razon_social_nombre} ({c.tipo_cliente})
                    </option>
                  ))}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="venta-estado">
                Estado de pago
              </label>
              <select
                id="venta-estado"
                className={styles.select}
                value={form.estado_pago}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    estado_pago: e.target.value as EstadoPagoVenta,
                  }))
                }
              >
                {ESTADOS_EDITABLES.map((estado) => (
                  <option key={estado} value={estado}>
                    {estado}
                  </option>
                ))}
              </select>
            </div>

            <div className={`${styles.field} ${styles.formGridFull}`}>
              <VentaCobroPanel
                idPrefix="venta-editar"
                subtotal={subtotalEdicion}
                descuento={form.monto_descuento}
                onDescuentoChange={(monto_descuento) =>
                  setForm((prev) => ({ ...prev, monto_descuento }))
                }
                total={totalEdicion}
                totalLabel="Total calculado:"
                esEfectivo={editando.metodo_pago === 'Efectivo'}
                montoEfectivo={form.monto_efectivo}
                onMontoEfectivoChange={(monto_efectivo) =>
                  setForm((prev) => ({ ...prev, monto_efectivo }))
                }
              />
            </div>
          </form>
        ) : (
          <form
            id="form-venta"
            onSubmit={guardar}
            className={styles.formGrid}
            noValidate
          >
            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="venta-usuario">
                Vendedor <span className={styles.requiredMark}>*</span>
              </label>
              <select
                id="venta-usuario"
                className={styles.select}
                value={form.id_usuario}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, id_usuario: e.target.value }))
                }
                disabled={!esAdmin}
              >
                <option value="">Seleccionar usuario</option>
                {usuarios.map((u) => (
                  <option key={u.id_usuario} value={u.id_usuario}>
                    {u.nombre_completo}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label
                className={styles.fieldLabel}
                htmlFor="venta-cliente-nuevo"
              >
                Cliente
              </label>
              <select
                id="venta-cliente-nuevo"
                className={styles.select}
                value={form.id_cliente}
                onChange={(e) => cambiarClienteNuevo(e.target.value)}
              >
                <option value="">Venta general (Minorista ocasional)</option>
                {clientes.map((c) => (
                  <option key={c.id_cliente} value={c.id_cliente}>
                    {c.razon_social_nombre} ({c.tipo_cliente})
                  </option>
                ))}
              </select>
            </div>

            {esClienteMayorista && (
              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="venta-tipo">
                  Tipo de venta
                </label>
                <select
                  id="venta-tipo"
                  className={styles.select}
                  value={form.tipo_venta}
                  onChange={(e) => {
                    const nuevoTipo = e.target.value as TipoVenta;
                    setForm((prev) => ({
                      ...prev,
                      tipo_venta: nuevoTipo,
                      estado_pago:
                        nuevoTipo === 'Credito' ? 'Pendiente' : 'Pagado',
                    }));
                  }}
                >
                  {TIPOS_VENTA.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="venta-metodo">
                Método de pago
              </label>
              <select
                id="venta-metodo"
                className={styles.select}
                value={form.metodo_pago}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    metodo_pago: e.target.value as MetodoPago,
                  }))
                }
              >
                {METODOS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label
                className={styles.fieldLabel}
                htmlFor="venta-estado-nuevo"
              >
                Estado de pago{' '}
                {form.tipo_venta === 'Credito' ? '(Venta a Crédito)' : ''}
              </label>
              <select
                id="venta-estado-nuevo"
                className={styles.select}
                value={form.estado_pago}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    estado_pago: e.target.value as EstadoPagoVenta,
                  }))
                }
              >
                {ESTADOS_EDITABLES.map((estado) => (
                  <option key={estado} value={estado}>
                    {estado}
                  </option>
                ))}
              </select>
            </div>

            <div className={`${styles.field} ${styles.formGridFull}`}>
              <VentaCanasta
                productos={productos}
                detalles={form.detalles}
                busquedaRapida={busquedaRapida}
                onBusquedaRapidaChange={setBusquedaRapida}
                onAgregarPorBusqueda={agregarPorBusqueda}
                onAgregarLinea={agregarLinea}
                onActualizarLinea={actualizarLinea}
                onQuitarLinea={quitarLinea}
                onAbrirEscaner={() => setScannerOpen(true)}
              />

              <VentaCobroPanel
                idPrefix="venta-nuevo"
                subtotal={subtotalEstimado}
                descuento={form.monto_descuento}
                onDescuentoChange={(monto_descuento) =>
                  setForm((prev) => ({ ...prev, monto_descuento }))
                }
                total={totalEstimado}
                totalLabel="Total a cobrar:"
                esEfectivo={form.metodo_pago === 'Efectivo'}
                montoEfectivo={form.monto_efectivo}
                onMontoEfectivoChange={(monto_efectivo) =>
                  setForm((prev) => ({ ...prev, monto_efectivo }))
                }
              />
            </div>
          </form>
        )}
      </Modal>

      <LectorCodigoBarrasModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={agregarPorCodigoBarras}
      />
    </>
  );
};
