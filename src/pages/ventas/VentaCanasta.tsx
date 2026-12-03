import React from 'react';
import { Plus, ScanBarcode, ShoppingBag, X } from 'lucide-react';
import styles from '../../styles/crud.module.css';
import vStyles from './Ventas.module.css';
import { Producto } from '../../services/productos.service';
import { formatearMoneda } from '../../utils/formato';

export interface LineaVentaForm {
  id_producto: string;
  cantidad: string;
  unidad_venta: string;
  factor_conversion: number;
}

export interface VentaCanastaProps {
  productos: Producto[];
  detalles: LineaVentaForm[];
  busquedaRapida: string;
  onBusquedaRapidaChange: (valor: string) => void;
  onAgregarPorBusqueda: (termino: string) => void;
  onAgregarLinea: () => void;
  onActualizarLinea: (index: number, cambios: Partial<LineaVentaForm>) => void;
  onQuitarLinea: (index: number) => void;
  onAbrirEscaner: () => void;
}

const UNIDADES_BASE_DEFAULT = [
  { nombre_unidad: 'Unidad', cantidad_unidades: 1 },
  { nombre_unidad: 'Media Docena', cantidad_unidades: 6 },
  { nombre_unidad: 'Docena', cantidad_unidades: 12 },
];

/**
 * Canasta de productos del Punto de Venta con buscador rápido, escáner de código de barras
 * y selector de unidad/medida por línea.
 */
export const VentaCanasta: React.FC<VentaCanastaProps> = ({
  productos,
  detalles,
  busquedaRapida,
  onBusquedaRapidaChange,
  onAgregarPorBusqueda,
  onAgregarLinea,
  onActualizarLinea,
  onQuitarLinea,
  onAbrirEscaner,
}) => {
  return (
    <>
      <div className={vStyles.canastaHeaderWrap}>
        <span className={styles.linesTitle}>
          <ShoppingBag size={15} /> Canasta de Productos
        </span>
        <div className={vStyles.canastaSearchGroup}>
          <input
            className={`${styles.input} ${vStyles.canastaSearchInput}`}
            type="text"
            list="lista-productos-pos"
            placeholder="Buscar código o nombre + Enter..."
            value={busquedaRapida}
            onChange={(e) => onBusquedaRapidaChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onAgregarPorBusqueda(busquedaRapida);
              }
            }}
          />
          <datalist id="lista-productos-pos">
            {productos.map((p) => {
              const unidadesTexto = (p.unidades || [])
                .map((u) => `${u.nombre_unidad} (${u.cantidad_unidades}u)`)
                .join(', ');
              return (
                <option
                  key={p.id_producto}
                  value={p.codigo_barras || p.nombre_producto}
                >
                  {p.nombre_producto} — {formatearMoneda(p.precio)} (Stock:{' '}
                  {p.stock_actual} u.) · [Medidas: {unidadesTexto || 'Unidad'}]
                </option>
              );
            })}
          </datalist>
          <div className={vStyles.canastaActionBtns}>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}
              onClick={() =>
                busquedaRapida.trim()
                  ? onAgregarPorBusqueda(busquedaRapida)
                  : onAgregarLinea()
              }
            >
              <Plus size={14} /> Agregar
            </button>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}
              onClick={onAbrirEscaner}
              title="Escanear código de barras con la cámara"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <ScanBarcode size={14} /> Escanear código
            </button>
          </div>
        </div>
      </div>

      <div className={vStyles.canastaHeader}>
        <span>Producto</span>
        <span>Cant.</span>
        <span>Unidad / Medida</span>
        <span>Precio unit.</span>
        <span>Subtotal</span>
        <span />
      </div>

      {detalles.map((linea, index) => {
        const prod = productos.find(
          (p) => String(p.id_producto) === linea.id_producto,
        );
        const precio = prod ? Number(prod.precio) : 0;
        const factor = Number(linea.factor_conversion) || 1;
        const cant = Number(linea.cantidad) || 0;
        const totalUnidades = cant * factor;
        const subtotal = totalUnidades * precio;

        const unidadesDisponibles =
          prod?.unidades && prod.unidades.length > 0
            ? prod.unidades
            : UNIDADES_BASE_DEFAULT;

        return (
          <div key={index} className={vStyles.canastaItem}>
            <div className={vStyles.canastaColProducto}>
              <span className={vStyles.canastaMobileTag}>Producto</span>
              <select
                className={styles.select}
                value={linea.id_producto}
                onChange={(e) => {
                  const id = e.target.value;
                  const pSel = productos.find(
                    (x) => String(x.id_producto) === id,
                  );
                  const uDefault =
                    pSel?.unidades?.[0]?.nombre_unidad || 'Unidad';
                  const fDefault =
                    pSel?.unidades?.[0]?.cantidad_unidades || 1;
                  onActualizarLinea(index, {
                    id_producto: id,
                    unidad_venta: uDefault,
                    factor_conversion: fDefault,
                  });
                }}
              >
                <option value="">Seleccionar producto</option>
                {productos.map((p) => (
                  <option key={p.id_producto} value={p.id_producto}>
                    {p.nombre_producto} (Stock: {p.stock_actual} u.)
                  </option>
                ))}
              </select>
            </div>

            <div className={vStyles.canastaColCantidad}>
              <span className={vStyles.canastaMobileTag}>Cant.</span>
              <input
                className={styles.input}
                type="number"
                min="1"
                value={linea.cantidad}
                onChange={(e) =>
                  onActualizarLinea(index, { cantidad: e.target.value })
                }
              />
            </div>

            <div className={vStyles.canastaColUnidad}>
              <span className={vStyles.canastaMobileTag}>Unidad / Medida</span>
              <select
                className={styles.select}
                value={linea.unidad_venta}
                disabled={!linea.id_producto}
                title={
                  factor > 1
                    ? `${cant} ${linea.unidad_venta} = ${totalUnidades} u. sueltas a descontar`
                    : undefined
                }
                onChange={(e) => {
                  const nom = e.target.value;
                  const uObj = unidadesDisponibles.find(
                    (u) =>
                      u.nombre_unidad.trim().toLowerCase() ===
                      nom.trim().toLowerCase(),
                  );
                  const f = uObj?.cantidad_unidades ?? 1;
                  onActualizarLinea(index, {
                    unidad_venta: nom,
                    factor_conversion: f,
                  });
                }}
              >
                {unidadesDisponibles.map((u) => (
                  <option key={u.nombre_unidad} value={u.nombre_unidad}>
                    {u.nombre_unidad} ({u.cantidad_unidades} u.)
                  </option>
                ))}
              </select>
            </div>

            <div className={vStyles.canastaColPrecio}>
              <span className={vStyles.canastaMobileTag}>Precio unit.</span>
              <span className={styles.money}>{formatearMoneda(precio)}</span>
            </div>

            <div className={vStyles.canastaColSubtotal}>
              <span className={vStyles.canastaMobileTag}>Subtotal</span>
              <span
                className={`${styles.money} ${vStyles.subtotalValue}`}
                title={
                  factor > 1
                    ? `${totalUnidades} u. sueltas × ${formatearMoneda(precio)}`
                    : undefined
                }
              >
                {formatearMoneda(subtotal)}
              </span>
            </div>

            <div className={vStyles.canastaColAccion}>
              <button
                type="button"
                className={`${styles.iconBtn} ${styles.iconBtnDanger} ${vStyles.canastaBtnQuitar}`}
                onClick={() => onQuitarLinea(index)}
                title="Quitar"
                disabled={detalles.length === 1}
              >
                <X size={15} />
              </button>
            </div>
          </div>
        );
      })}
    </>
  );
};
