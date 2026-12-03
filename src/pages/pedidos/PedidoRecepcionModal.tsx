import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, PackageCheck, RotateCcw } from 'lucide-react';
import styles from '../../styles/crud.module.css';
import { Modal } from '../../components/Modal/Modal';
import { SelectorComprobante } from '../../components/SelectorComprobante/SelectorComprobante';
import {
  DetallePedidoProveedor,
  PedidoProveedor,
  pedidosService,
} from '../../services/pedidos-proveedor.service';
import { Usuario } from '../../services/usuarios.service';
import { aNumero } from '../../utils/consulta';
import { formatearMoneda } from '../../utils/formato';

export interface PedidoRecepcionModalProps {
  pedido: PedidoProveedor | null;
  usuarios: Usuario[];
  onClose: () => void;
  onRecibido: (mensaje: string) => void;
  onError: (mensaje: string) => void;
}

function obtenerPendiente(d: DetallePedidoProveedor): number {
  const recibida = Number(d.cantidad_recibida ?? 0);
  return Math.max(0, Number(d.cantidad_pendiente ?? d.cantidad_solicitada - recibida));
}

/**
 * Modal para confirmar la recepción total o parcial de mercadería de un pedido
 * y generar la compra asociada, validando que no se exceda lo pendiente.
 */
export const PedidoRecepcionModal: React.FC<PedidoRecepcionModalProps> = ({
  pedido,
  usuarios,
  onClose,
  onRecibido,
  onError,
}) => {
  const [comprobanteRecepcion, setComprobanteRecepcion] = useState<string>('');
  const [usuarioRecepcion, setUsuarioRecepcion] = useState<string>('');
  const [lineas, setLineas] = useState<DetallePedidoProveedor[]>([]);
  const [cantidades, setCantidades] = useState<Record<number, string>>({});
  const [cargandoDetalle, setCargandoDetalle] = useState<boolean>(false);
  const [recibiendo, setRecibiendo] = useState<boolean>(false);

  useEffect(() => {
    if (!pedido?.id_pedido) {
      setLineas([]);
      setCantidades({});
      return;
    }

    let activo = true;
    setComprobanteRecepcion('');
    setUsuarioRecepcion(usuarios[0]?.id_usuario ? String(usuarios[0].id_usuario) : '');
    setRecibiendo(false);

    const inicializarLineas = (detalles: DetallePedidoProveedor[]) => {
      if (!activo) return;
      setLineas(detalles);
      const iniciales: Record<number, string> = {};
      detalles.forEach((d, idx) => {
        const key = d.id_detalle_pedido ?? idx;
        iniciales[key] = String(obtenerPendiente(d));
      });
      setCantidades(iniciales);
    };

    if (pedido.detalles && pedido.detalles.length > 0) {
      inicializarLineas(pedido.detalles);
      return () => {
        activo = false;
      };
    }

    setCargandoDetalle(true);
    pedidosService
      .getOne(pedido.id_pedido)
      .then((completo) => {
        inicializarLineas(completo.detalles ?? []);
      })
      .catch((err) => {
        if (activo) {
          onError(
            err instanceof Error
              ? err.message
              : 'No se pudieron cargar los productos del pedido.',
          );
        }
      })
      .finally(() => {
        if (activo) setCargandoDetalle(false);
      });

    return () => {
      activo = false;
    };
  }, [pedido, usuarios, onError]);

  const erroresPorLinea = useMemo(() => {
    const mapa: Record<number, string> = {};
    lineas.forEach((d, idx) => {
      const key = d.id_detalle_pedido ?? idx;
      const pendiente = obtenerPendiente(d);
      if (pendiente === 0) return;

      const raw = (cantidades[key] ?? '').trim();
      if (raw === '') return;

      if (!/^\d+$/.test(raw)) {
        mapa[key] = 'Ingresa un entero válido (≥ 0).';
        return;
      }

      const num = Number(raw);
      if (num > pendiente) {
        mapa[key] = `Máximo ${pendiente} pendiente(s). No puedes entregar más de lo pedido.`;
      }
    });
    return mapa;
  }, [lineas, cantidades]);

  const hayErrores = Object.keys(erroresPorLinea).length > 0;

  const totalARecibir = useMemo(
    () =>
      lineas.reduce((acc, d, idx) => {
        const key = d.id_detalle_pedido ?? idx;
        const pendiente = obtenerPendiente(d);
        if (pendiente === 0) return acc;
        const val = Number((cantidades[key] ?? '0').trim() || '0');
        return acc + (Number.isInteger(val) && val > 0 ? val : 0);
      }, 0),
    [lineas, cantidades],
  );

  const completarTodoPendiente = () => {
    const next: Record<number, string> = {};
    lineas.forEach((d, idx) => {
      const key = d.id_detalle_pedido ?? idx;
      next[key] = String(obtenerPendiente(d));
    });
    setCantidades(next);
  };

  const confirmarRecepcion = async () => {
    if (pedido?.id_pedido == null || hayErrores || totalARecibir === 0) return;

    const detalles = lineas
      .map((d, idx) => {
        const key = d.id_detalle_pedido ?? idx;
        const cant = Math.floor(Number((cantidades[key] ?? '0').trim() || '0'));
        return {
          id_detalle_pedido: d.id_detalle_pedido,
          id_producto: d.id_producto,
          cantidad_recibida: cant,
        };
      })
      .filter((d) => d.cantidad_recibida > 0);

    if (detalles.length === 0) {
      onError('Ingresa al menos 1 unidad para recibir.');
      return;
    }

    setRecibiendo(true);
    try {
      const idUsr = aNumero(usuarioRecepcion);
      const resultado = await pedidosService.recibir(
        pedido.id_pedido,
        idUsr,
        detalles,
        comprobanteRecepcion || null,
      );
      onRecibido(resultado?.mensaje || 'Pedido recibido y compra generada correctamente.');
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Error al recibir el pedido.');
    } finally {
      setRecibiendo(false);
    }
  };

  return (
    <Modal
      open={pedido !== null}
      title={`Recepción de Mercadería — Pedido #${pedido?.id_pedido ?? ''}`}
      onClose={onClose}
      width={720}
      footer={
        <>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnGhost}`}
            onClick={onClose}
            disabled={recibiendo}
          >
            Cancelar
          </button>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={confirmarRecepcion}
            disabled={recibiendo || cargandoDetalle || hayErrores || totalARecibir === 0}
          >
            {recibiendo ? (
              <Loader2 size={16} className={styles.spinner} />
            ) : (
              <PackageCheck size={16} />
            )}
            {recibiendo ? 'Recepcionando...' : 'Confirmar Recepción y Generar Compra'}
          </button>
        </>
      }
    >
      {pedido && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className={styles.detailGrid}>
            <div className={styles.detailItem}>
              <span className={styles.detailItemLabel}>Proveedor</span>
              <span className={styles.detailItemValue}>{pedido.razon_social_proveedor || '—'}</span>
            </div>
            <div className={styles.detailItem}>
              <span className={styles.detailItemLabel}>Total Pedido</span>
              <span className={styles.detailItemValue}>{formatearMoneda(pedido.total_pedido)}</span>
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.fieldLabel} htmlFor="recepcion-usuario">
              Personal que recibe la mercadería <span className={styles.requiredMark}>*</span>
            </label>
            <select
              id="recepcion-usuario"
              className={styles.select}
              value={usuarioRecepcion}
              onChange={(e) => setUsuarioRecepcion(e.target.value)}
            >
              {usuarios.map((u) => (
                <option key={u.id_usuario} value={u.id_usuario}>
                  {u.nombre_completo} ({u.rol})
                </option>
              ))}
            </select>
          </div>

          {/* Cantidades a recibir por producto */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                marginBottom: '8px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <span className={styles.fieldLabel} style={{ marginBottom: 2 }}>
                  Cantidades recibidas en esta entrega
                </span>
                <p className={styles.hint} style={{ margin: 0 }}>
                  Si el proveedor entregó solo una parte, ajusta «Recibir ahora» (0 si no llegó ese ítem).
                </p>
              </div>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}
                onClick={completarTodoPendiente}
                disabled={cargandoDetalle || recibiendo}
              >
                <RotateCcw size={13} /> Todo pendiente
              </button>
            </div>

            {cargandoDetalle ? (
              <div className={styles.loadingRow} style={{ padding: '20px' }}>
                <Loader2 size={16} className={styles.spinner} /> Cargando productos del pedido...
              </div>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th className={styles.center}>Solicitado</th>
                      <th className={styles.center}>Recibido</th>
                      <th className={styles.center}>Pendiente</th>
                      <th style={{ width: '140px' }}>Recibir ahora</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineas.map((d, idx) => {
                      const key = d.id_detalle_pedido ?? idx;
                      const recibida = Number(d.cantidad_recibida ?? 0);
                      const pendiente = obtenerPendiente(d);
                      const errorLinea = erroresPorLinea[key];
                      const completo = pendiente === 0;

                      return (
                        <tr
                          key={key}
                          style={
                            !completo
                              ? { backgroundColor: '#fffbeb' }
                              : undefined
                          }
                        >
                          <td className={styles.strong}>
                            <div>{d.nombre_producto || `Producto #${d.id_producto}`}</div>
                            <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)', fontWeight: 500 }}>
                              {d.unidad_venta}
                              {(d.factor_conversion ?? 1) > 1 ? ` (${d.factor_conversion} u.)` : ''}
                            </div>
                          </td>
                          <td className={styles.center}>{d.cantidad_solicitada}</td>
                          <td className={styles.center}>{recibida}</td>
                          <td className={styles.center}>
                            {completo ? (
                              <span className={`${styles.pill} ${styles.pillSuccess}`}>
                                <CheckCircle2 size={12} /> Completo
                              </span>
                            ) : (
                              <span className={`${styles.pill} ${styles.pillWarning}`}>
                                {pendiente} pend.
                              </span>
                            )}
                          </td>
                          <td>
                            {completo ? (
                              <span className={styles.muted} style={{ fontSize: '12px' }}>
                                —
                              </span>
                            ) : (
                              <div>
                                <input
                                  type="number"
                                  min={0}
                                  max={pendiente}
                                  step={1}
                                  className={`${styles.input} ${errorLinea ? styles.inputError : ''}`}
                                  style={{ height: '32px', fontSize: '13px' }}
                                  value={cantidades[key] ?? ''}
                                  aria-label={`Recibir ahora ${d.nombre_producto || d.id_producto}`}
                                  onKeyDown={(e) => {
                                    if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) {
                                      e.preventDefault();
                                    }
                                  }}
                                  onChange={(e) =>
                                    setCantidades((prev) => ({
                                      ...prev,
                                      [key]: e.target.value,
                                    }))
                                  }
                                />
                                {errorLinea && (
                                  <span
                                    className={styles.fieldError}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '3px',
                                      fontSize: '11px',
                                    }}
                                  >
                                    <AlertCircle size={11} /> {errorLinea}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className={styles.field}>
            <SelectorComprobante
              urlActual={comprobanteRecepcion}
              onArchivoSubido={(url) => setComprobanteRecepcion(url)}
              onEliminar={() => setComprobanteRecepcion('')}
              carpeta="pedidos"
              etiqueta="Nota de entrega / Factura del proveedor (PDF o imagen)"
            />
          </div>

          <p style={{ fontSize: '0.82rem', color: '#6b7280', margin: 0, lineHeight: 1.4 }}>
            Al confirmar, se generará la compra solo por las cantidades ingresadas en esta entrega y el pedido
            quedará en <strong>Parcial</strong> si aún quedan unidades pendientes.
          </p>
        </div>
      )}
    </Modal>
  );
};
