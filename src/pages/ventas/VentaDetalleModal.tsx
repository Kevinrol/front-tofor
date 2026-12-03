import React from 'react';
import { Printer } from 'lucide-react';
import styles from '../../styles/crud.module.css';
import vStyles from './Ventas.module.css';
import { Modal } from '../../components/Modal/Modal';
import { Venta } from '../../services/ventas.service';
import { formatearFechaHora, formatearMoneda } from '../../utils/formato';
import { exportarComprobantePDF } from '../../utils/exportarReportes';

export const pillEstadoVenta = (estado: string) =>
  estado === 'Pagado'
    ? styles.pillSuccess
    : estado === 'Pendiente'
      ? styles.pillWarning
      : styles.pillDanger;

export interface VentaDetalleModalProps {
  detalle: Venta | null;
  onClose: () => void;
  onInfo: (mensaje: string) => void;
  onError: (mensaje: string) => void;
}

/**
 * Modal de solo lectura con la Nota de Venta / comprobante y exportación a PDF.
 */
export const VentaDetalleModal: React.FC<VentaDetalleModalProps> = ({
  detalle,
  onClose,
  onInfo,
  onError,
}) => {
  const descargarComprobante = () => {
    if (!detalle) return;
    try {
      exportarComprobantePDF(detalle);
      onInfo('Comprobante PDF descargado.');
    } catch (error) {
      onError(
        error instanceof Error
          ? error.message
          : 'No se pudo generar el comprobante.',
      );
    }
  };

  return (
    <Modal
      open={detalle !== null}
      title={`Nota de Venta #${detalle?.id_venta ?? ''} — Librería TOFOR`}
      onClose={onClose}
      width={680}
      footer={
        <button
          type="button"
          className={`${styles.btn} ${styles.btnPrimary} ${vStyles.printBtnResponsive}`}
          onClick={descargarComprobante}
        >
          <Printer size={16} /> Descargar comprobante PDF
        </button>
      }
    >
      {detalle && (
        <>
          <div className={vStyles.detailGridResponsive}>
            <div className={styles.detailItem}>
              <span className={styles.detailItemLabel}>Fecha</span>
              <span className={styles.detailItemValue}>
                {formatearFechaHora(detalle.fecha_hora)}
              </span>
            </div>
            <div className={styles.detailItem}>
              <span className={styles.detailItemLabel}>Cliente / NIT-CI</span>
              <span className={styles.detailItemValue}>
                {detalle.nombre_cliente
                  ? `${detalle.nombre_cliente} (${detalle.nit_cliente || 'S/N'} · ${detalle.tipo_cliente || ''})`
                  : 'General (Mostrador)'}
              </span>
            </div>
            <div className={styles.detailItem}>
              <span className={styles.detailItemLabel}>Vendedor</span>
              <span className={styles.detailItemValue}>
                {detalle.nombre_usuario || '—'}
              </span>
            </div>
            <div className={styles.detailItem}>
              <span className={styles.detailItemLabel}>Método / Estado</span>
              <span className={styles.detailItemValue}>
                {detalle.metodo_pago} · {detalle.estado_pago}
              </span>
            </div>
          </div>

          {detalle.estado_pago === 'Anulado' && detalle.motivo_anulacion && (
            <div
              style={{
                marginBottom: '14px',
                padding: '10px 12px',
                borderRadius: '8px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                fontSize: '0.86rem',
              }}
            >
              <strong>Motivo de anulación:</strong> {detalle.motivo_anulacion}
            </div>
          )}

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th className={styles.center}>Cantidad</th>
                  <th className={styles.right}>Precio</th>
                  <th className={styles.right}>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {(detalle.detalles ?? []).map((d, i) => (
                  <tr key={d.id_detalle_venta ?? i}>
                    <td className={styles.strong}>
                      {d.nombre_producto || `Producto #${d.id_producto}`}
                    </td>
                    <td className={styles.center}>{d.cantidad}</td>
                    <td className={`${styles.right} ${styles.money}`}>
                      {formatearMoneda(d.precio_aplicado)}
                    </td>
                    <td className={`${styles.right} ${styles.money}`}>
                      {formatearMoneda(d.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {Number(detalle.monto_descuento) > 0 && (
            <div
              className={styles.hint}
              style={{ textAlign: 'right', marginTop: '8px' }}
            >
              Descuento aplicado: -{formatearMoneda(detalle.monto_descuento)}
            </div>
          )}
          <div className={styles.lineTotal}>
            <span className={styles.lineTotalLabel}>Total Cobrado</span>
            {formatearMoneda(detalle.monto_total)}
          </div>
          {detalle.metodo_pago === 'Efectivo' && (
            <div className={styles.hint} style={{ textAlign: 'right' }}>
              Efectivo: {formatearMoneda(detalle.monto_efectivo)} · Vuelto:{' '}
              {formatearMoneda(detalle.monto_cambio)}
            </div>
          )}
        </>
      )}
    </Modal>
  );
};
