import React, { useEffect, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Equal,
  History,
  Loader2,
} from 'lucide-react';
import styles from '../../styles/crud.module.css';
import { Modal } from '../../components/Modal/Modal';
import {
  MovimientoStock,
  Producto,
  productosService,
} from '../../services/productos.service';
import { formatearFechaHora } from '../../utils/formato';

export interface ProductoMovimientosModalProps {
  producto: Producto | null;
  onClose: () => void;
  onError: (mensaje: string) => void;
}

/**
 * Modal de historial de ajustes manuales de stock (ENTRADA, SALIDA, FIJAR) con motivo y responsable.
 */
export const ProductoMovimientosModal: React.FC<
  ProductoMovimientosModalProps
> = ({ producto, onClose, onError }) => {
  const [movimientos, setMovimientos] = useState<MovimientoStock[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!producto?.id_producto) {
      setMovimientos([]);
      return;
    }

    let cancelado = false;
    setLoading(true);
    productosService
      .getMovimientos(producto.id_producto)
      .then((rows) => {
        if (!cancelado) setMovimientos(rows || []);
      })
      .catch((error) => {
        if (!cancelado) {
          onError(
            error instanceof Error
              ? error.message
              : 'No se pudo cargar el historial de movimientos.',
          );
        }
      })
      .finally(() => {
        if (!cancelado) setLoading(false);
      });

    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [producto?.id_producto]);

  const badgeTipo = (tipo: MovimientoStock['tipo']) => {
    if (tipo === 'ENTRADA') {
      return (
        <span
          className={`${styles.pill} ${styles.pillSuccess}`}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
        >
          <ArrowUpCircle size={12} /> Entrada
        </span>
      );
    }
    if (tipo === 'SALIDA') {
      return (
        <span
          className={`${styles.pill} ${styles.pillDanger}`}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
        >
          <ArrowDownCircle size={12} /> Salida
        </span>
      );
    }
    return (
      <span
        className={`${styles.pill} ${styles.pillInfo}`}
        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
      >
        <Equal size={12} /> Fijar
      </span>
    );
  };

  return (
    <Modal
      open={producto !== null}
      title={`Historial de Stock — ${producto?.nombre_producto ?? ''}`}
      onClose={onClose}
      width={780}
    >
      {producto && (
        <>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              marginBottom: '14px',
              padding: '10px 12px',
              borderRadius: '8px',
              background: 'var(--color-bg-subtle, #f8fafc)',
              border: '1px solid var(--color-border)',
              fontSize: '0.88rem',
            }}
          >
            <span>
              Stock actual: <strong>{producto.stock_actual} u.</strong> (mínimo:{' '}
              {producto.stock_minimo} u.)
            </span>
            <span className={styles.muted}>
              {movimientos.length} ajuste(s) manual(es) registrado(s)
            </span>
          </div>

          {loading ? (
            <div className={styles.loadingRow}>
              <Loader2 size={18} className={styles.spinner} /> Cargando
              movimientos...
            </div>
          ) : movimientos.length === 0 ? (
            <div className={styles.empty}>
              <History size={32} color="var(--color-text-placeholder)" />
              <span className={styles.emptyTitle}>Sin ajustes manuales</span>
              <span className={styles.emptyText}>
                Aquí se mostrarán las entradas, salidas y correcciones manuales
                de stock junto con su motivo.
              </span>
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Tipo</th>
                    <th className={styles.center}>Cant.</th>
                    <th className={styles.center}>Stock</th>
                    <th>Motivo</th>
                    <th>Responsable</th>
                  </tr>
                </thead>
                <tbody>
                  {movimientos.map((m) => (
                    <tr key={m.id_movimiento}>
                      <td className={styles.muted}>
                        {formatearFechaHora(m.fecha)}
                      </td>
                      <td>{badgeTipo(m.tipo)}</td>
                      <td className={`${styles.center} ${styles.strong}`}>
                        {m.tipo === 'ENTRADA'
                          ? `+${m.cantidad}`
                          : m.tipo === 'SALIDA'
                            ? `-${m.cantidad}`
                            : m.cantidad}
                      </td>
                      <td className={styles.center}>
                        {m.stock_anterior} →{' '}
                        <strong>{m.stock_nuevo} u.</strong>
                      </td>
                      <td>{m.motivo}</td>
                      <td className={styles.muted}>
                        {m.nombre_usuario || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Modal>
  );
};
