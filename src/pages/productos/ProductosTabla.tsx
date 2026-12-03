import React from 'react';
import { History, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import styles from '../../styles/crud.module.css';
import tStyles from './ProductosTabla.module.css';
import { Producto } from '../../services/productos.service';
import { formatearMoneda } from '../../utils/formato';

export interface ProductosTablaProps {
  productos: Producto[];
  esCelular?: boolean;
  onAjustarStock: (producto: Producto) => void;
  onVerMovimientos: (producto: Producto) => void;
  onEditar: (producto: Producto) => void;
  onDesactivar: (producto: Producto) => void;
}

/**
 * Listado de productos y existencias: tarjetas automáticas en teléfonos (<= 768 px)
 * y tabla en escritorio, con acciones rápidas de stock, historial y edición.
 */
export const ProductosTabla: React.FC<ProductosTablaProps> = ({
  productos,
  esCelular = false,
  onAjustarStock,
  onVerMovimientos,
  onEditar,
  onDesactivar,
}) => {
  if (esCelular) {
    return (
      <div className={tStyles.cardsGrid}>
        {productos.map((p) => {
          const bajoStock = Number(p.stock_actual) <= Number(p.stock_minimo);
          const marcaLinea = [p.nombre_marca, p.nombre_linea]
            .filter(Boolean)
            .join(' · ');

          return (
            <div key={p.id_producto} className={`${styles.itemCard} ${tStyles.productCard}`}>
              <div className={tStyles.cardHeader}>
                <div className={tStyles.cardTitleGroup}>
                  <span className={tStyles.cardTitle}>{p.nombre_producto}</span>
                  <span className={tStyles.cardCode}>
                    Código: {p.codigo_barras || '—'}
                  </span>
                </div>
                <div className={tStyles.cardBadges}>
                  <span
                    className={`${styles.pill} ${bajoStock ? styles.pillWarning : styles.pillSuccess}`}
                  >
                    {p.stock_actual} u.
                  </span>
                  <span
                    className={`${styles.pill} ${p.estado ? styles.pillSuccess : styles.pillNeutral}`}
                  >
                    <span className={styles.pillDot} />
                    {p.estado ? 'Activo' : 'Inactivo'}
                  </span>
                </div>
              </div>

              <div className={tStyles.cardBody}>
                <div className={tStyles.cardRow}>
                  <span className={tStyles.cardRowLabel}>Marca / Línea:</span>
                  <span className={tStyles.cardRowValue}>
                    {marcaLinea || '—'}
                  </span>
                </div>

                <div className={tStyles.cardPrices}>
                  <div className={tStyles.priceBox}>
                    <span className={tStyles.priceLabel}>
                      Costo de adquisición
                    </span>
                    <span className={tStyles.priceMuted}>
                      {formatearMoneda(p.precio_compra ?? 0)}
                    </span>
                  </div>
                  <div className={tStyles.priceBox}>
                    <span className={tStyles.priceLabel}>Precio de venta</span>
                    <span className={tStyles.priceValue}>
                      {formatearMoneda(p.precio)}
                    </span>
                  </div>
                </div>
              </div>

              <div className={tStyles.cardActions}>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnGhost} ${tStyles.cardActionMain}`}
                  onClick={() => onAjustarStock(p)}
                >
                  <RefreshCw size={14} /> Ajustar stock
                </button>
                <button
                  type="button"
                  className={`${styles.iconBtn} ${tStyles.cardActionIcon}`}
                  title="Historial de movimientos de stock"
                  onClick={() => onVerMovimientos(p)}
                >
                  <History size={15} />
                </button>
                <button
                  type="button"
                  className={`${styles.iconBtn} ${tStyles.cardActionIcon}`}
                  title="Editar"
                  onClick={() => onEditar(p)}
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  className={`${styles.iconBtn} ${styles.iconBtnDanger} ${tStyles.cardActionIcon}`}
                  title="Desactivar"
                  onClick={() => onDesactivar(p)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Código</th>
            <th>Producto</th>
            <th>Marca / Línea</th>
            <th className={styles.right}>Costo de adquisición</th>
            <th className={styles.right}>Precio de venta</th>
            <th className={styles.center}>Stock</th>
            <th className={styles.center}>Estado</th>
            <th className={styles.right}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {productos.map((p) => {
            const bajoStock = Number(p.stock_actual) <= Number(p.stock_minimo);
            return (
              <tr key={p.id_producto}>
                <td className={styles.muted}>{p.codigo_barras || '—'}</td>
                <td className={styles.strong}>{p.nombre_producto}</td>
                <td>
                  {p.nombre_marca || p.nombre_linea ? (
                    <span className={styles.muted}>
                      {[p.nombre_marca, p.nombre_linea]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  ) : (
                    <span className={styles.muted}>—</span>
                  )}
                </td>
                <td className={`${styles.right} ${styles.money} ${styles.muted}`}>
                  {formatearMoneda(p.precio_compra ?? 0)}
                </td>
                <td className={`${styles.right} ${styles.money}`}>
                  {formatearMoneda(p.precio)}
                </td>
                <td className={styles.center}>
                  <span
                    className={`${styles.pill} ${bajoStock ? styles.pillWarning : styles.pillSuccess}`}
                  >
                    {p.stock_actual} u.
                  </span>
                </td>
                <td className={styles.center}>
                  <span
                    className={`${styles.pill} ${p.estado ? styles.pillSuccess : styles.pillNeutral}`}
                  >
                    <span className={styles.pillDot} />
                    {p.estado ? 'Activo' : 'Inactivo'}
                  </span>
                </td>
                <td>
                  <div className={styles.rowActions}>
                    <button
                      type="button"
                      className={`${styles.iconBtn} ${styles.iconBtnSuccess}`}
                      title="Actualizar stock"
                      onClick={() => onAjustarStock(p)}
                    >
                      <RefreshCw size={15} />
                    </button>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      title="Historial de movimientos de stock"
                      onClick={() => onVerMovimientos(p)}
                    >
                      <History size={15} />
                    </button>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      title="Editar"
                      onClick={() => onEditar(p)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                      title="Desactivar"
                      onClick={() => onDesactivar(p)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
