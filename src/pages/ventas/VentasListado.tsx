import React from 'react';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import styles from '../../styles/crud.module.css';
import vStyles from './Ventas.module.css';
import { Venta } from '../../services/ventas.service';
import { formatearFechaHora, formatearMoneda } from '../../utils/formato';
import { pillEstadoVenta } from './VentaDetalleModal';

export interface VentasListadoProps {
  ventas: Venta[];
  vistaModo: 'cards' | 'table';
  esAdmin: boolean;
  onVerDetalle: (venta: Venta) => void;
  onEditar: (venta: Venta) => void;
  onAnular: (venta: Venta) => void;
}

/**
 * Listado adaptable del historial de ventas en modo Tarjetas o Tabla.
 */
export const VentasListado: React.FC<VentasListadoProps> = ({
  ventas,
  vistaModo,
  esAdmin,
  onVerDetalle,
  onEditar,
  onAnular,
}) => {
  if (vistaModo === 'table') {
    return (
      <div className={vStyles.desktopTableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>N°</th>
              <th>Fecha</th>
              <th>Cliente</th>
              <th>Vendedor</th>
              <th>Método</th>
              <th className={styles.right}>Total</th>
              <th className={styles.center}>Estado</th>
              <th className={styles.right}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {ventas.map((v) => (
              <tr key={v.id_venta}>
                <td className={styles.strong}>#{v.id_venta}</td>
                <td className={styles.muted}>
                  {formatearFechaHora(v.fecha_hora)}
                </td>
                <td>
                  {v.nombre_cliente ? (
                    <>
                      <span className={styles.strong}>{v.nombre_cliente}</span>{' '}
                      {v.tipo_cliente === 'Mayorista' && (
                        <span className={`${styles.pill} ${styles.pillInfo}`}>
                          Mayorista
                        </span>
                      )}
                    </>
                  ) : (
                    <span className={styles.muted}>General</span>
                  )}
                </td>
                <td className={styles.muted}>{v.nombre_usuario || '—'}</td>
                <td>
                  <span className={`${styles.pill} ${styles.pillNeutral}`}>
                    {v.metodo_pago}
                  </span>
                </td>
                <td className={`${styles.right} ${styles.money}`}>
                  {formatearMoneda(v.monto_total)}
                </td>
                <td className={styles.center}>
                  <span
                    className={`${styles.pill} ${pillEstadoVenta(String(v.estado_pago))}`}
                  >
                    {v.estado_pago}
                  </span>
                </td>
                <td>
                  <div className={styles.rowActions}>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      title="Ver detalle"
                      onClick={() => onVerDetalle(v)}
                    >
                      <Eye size={15} />
                    </button>
                    {esAdmin && (
                      <>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          title={
                            v.estado_pago === 'Anulado'
                              ? 'No se puede editar una venta anulada'
                              : 'Editar venta'
                          }
                          onClick={() => onEditar(v)}
                          disabled={v.estado_pago === 'Anulado'}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                          title="Anular"
                          onClick={() => onAnular(v)}
                          disabled={v.estado_pago === 'Anulado'}
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className={vStyles.salesCardsGrid}>
      {ventas.map((v) => (
        <div key={v.id_venta} className={`${styles.itemCard} ${vStyles.saleCard}`}>
          <div className={vStyles.saleCardHeader}>
            <div className={vStyles.saleCardIdGroup}>
              <span className={vStyles.saleCardId}>#{v.id_venta}</span>
              <span className={vStyles.saleCardDate}>
                {formatearFechaHora(v.fecha_hora)}
              </span>
            </div>
            <span
              className={`${styles.pill} ${pillEstadoVenta(String(v.estado_pago))}`}
            >
              {v.estado_pago}
            </span>
          </div>

          <div className={vStyles.saleCardBody}>
            <div className={vStyles.saleCardRow}>
              <span className={vStyles.saleCardRowLabel}>Cliente:</span>
              <span className={vStyles.saleCardRowValue}>
                <strong>{v.nombre_cliente || 'Venta general'}</strong>
                {v.tipo_cliente && (
                  <span
                    style={{
                      marginLeft: '6px',
                      fontSize: '11px',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    ({v.tipo_cliente})
                  </span>
                )}
                {v.nit_cliente && (
                  <div className={styles.hint}>NIT/CI: {v.nit_cliente}</div>
                )}
              </span>
            </div>

            <div className={vStyles.saleCardRow}>
              <span className={vStyles.saleCardRowLabel}>Vendedor:</span>
              <span className={vStyles.saleCardRowValue}>
                {v.nombre_usuario || '—'}
              </span>
            </div>

            <div className={vStyles.saleCardRow}>
              <span className={vStyles.saleCardRowLabel}>Método:</span>
              <span className={vStyles.saleCardRowValue}>
                {v.metodo_pago} · {v.tipo_venta}
              </span>
            </div>

            <div className={vStyles.saleCardTotalRow}>
              <span className={vStyles.saleCardTotalLabel}>Total:</span>
              <span className={vStyles.saleCardTotalValue}>
                {formatearMoneda(v.monto_total)}
              </span>
            </div>

            {v.estado_pago === 'Anulado' && v.motivo_anulacion && (
              <div
                style={{
                  marginTop: '6px',
                  padding: '6px 8px',
                  borderRadius: '6px',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  fontSize: '0.78rem',
                }}
              >
                <strong>Motivo anulación:</strong> {v.motivo_anulacion}
              </div>
            )}
          </div>

          <div className={vStyles.saleCardActions}>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnGhost} ${vStyles.saleCardActionMain}`}
              onClick={() => onVerDetalle(v)}
            >
              <Eye size={15} /> Comprobante
            </button>
            {esAdmin && (
              <>
                <button
                  type="button"
                  className={`${styles.iconBtn} ${vStyles.saleCardActionIcon}`}
                  title={
                    v.estado_pago === 'Anulado'
                      ? 'No se puede editar una venta anulada'
                      : 'Editar'
                  }
                  onClick={() => onEditar(v)}
                  disabled={v.estado_pago === 'Anulado'}
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  className={`${styles.iconBtn} ${styles.iconBtnDanger} ${vStyles.saleCardActionIcon}`}
                  title="Anular"
                  onClick={() => onAnular(v)}
                  disabled={v.estado_pago === 'Anulado'}
                >
                  <Trash2 size={15} />
                </button>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
