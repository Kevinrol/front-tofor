import React from 'react';
import { Layers, Lock, Plus, Trash2 } from 'lucide-react';
import styles from '../../styles/crud.module.css';
import modalStyles from './ProductoFormModal.module.css';
import { bloquearTeclasNoNumericas } from '../../utils/validacion';

export interface UnidadFormItem {
  nombre_unidad: string;
  cantidad_unidades: string;
}

export interface ProductoUnidadesPanelProps {
  unidadesOpcionales: UnidadFormItem[];
  onOcultar?: () => void;
  sinSeparador?: boolean;
  onAgregar: (nombre?: string, cantidad?: string) => void;
  onActualizar: (index: number, cambios: Partial<UnidadFormItem>) => void;
  onQuitar: (index: number) => void;
}

const SUGERENCIAS_UNIDADES = [
  { nombre: 'Caja', cantidad: '24', etiqueta: 'Caja (24 u.)' },
  { nombre: 'Caja Madre', cantidad: '144', etiqueta: 'Caja Madre (144 u.)' },
  { nombre: 'Paquete', cantidad: '10', etiqueta: 'Paquete (10 u.)' },
];

/**
 * Panel lateral de unidades base fijas y presentaciones opcionales editables de un producto.
 */
export const ProductoUnidadesPanel: React.FC<ProductoUnidadesPanelProps> = ({
  unidadesOpcionales,
  onOcultar,
  sinSeparador = false,
  onAgregar,
  onActualizar,
  onQuitar,
}) => {
  const nombresExistentes = new Set(
    unidadesOpcionales.map((u) => u.nombre_unidad.trim().toLowerCase()),
  );

  return (
    <div
      className={sinSeparador ? undefined : modalStyles.unidadesPanel}
      style={
        sinSeparador
          ? { display: 'flex', flexDirection: 'column', gap: '14px' }
          : undefined
      }
    >
      <div className={modalStyles.unidadesHeader}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Layers size={16} color="var(--color-primary, #fd3706)" />
          <span
            style={{
              fontSize: '13px',
              fontWeight: 700,
              color: 'var(--color-text-heading)',
            }}
          >
            Unidades de compra - venta de producto
          </span>
        </div>
        {onOcultar && (
          <button
            type="button"
            onClick={onOcultar}
            className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}
            style={{ fontSize: '11px', padding: '2px 8px', height: '24px' }}
            title="Ocultar panel lateral de unidades"
          >
            Ocultar
          </button>
        )}
      </div>

      {/* Unidades base fijas */}
      <div
        style={{
          background: '#f8fafc',
          border: '1px solid #cbd5e1',
          borderRadius: '8px',
          padding: '12px 14px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '6px',
          }}
        >
          <span
            style={{
              fontSize: '12.5px',
              fontWeight: 700,
              color: '#0f172a',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Lock size={13} color="#475569" /> Unidades base estándar del
            producto
          </span>
          <span
            style={{
              fontSize: '10.5px',
              color: '#1e293b',
              fontWeight: 700,
              background: '#e2e8f0',
              padding: '2px 7px',
              borderRadius: '4px',
              letterSpacing: '0.02em',
            }}
          >
            Fijas · No editables
          </span>
        </div>
        <p
          style={{
            margin: '0 0 8px 0',
            fontSize: '11.5px',
            color: '#475569',
            lineHeight: 1.4,
          }}
        >
          Medidas universales del producto. Su equivalencia es universal y no
          puede modificarse:
        </p>
        <div className={modalStyles.unidadesBaseGrid}>
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '6px',
              padding: '7px 8px',
              textAlign: 'center',
              boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
              Unidad
            </div>
            <div style={{ fontSize: '11px', color: '#059669', fontWeight: 600 }}>
              1 u. suelta
            </div>
          </div>
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '6px',
              padding: '7px 8px',
              textAlign: 'center',
              boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
              Media Docena
            </div>
            <div style={{ fontSize: '11px', color: '#059669', fontWeight: 600 }}>
              6 u. sueltas
            </div>
          </div>
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '6px',
              padding: '7px 8px',
              textAlign: 'center',
              boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
              Docena
            </div>
            <div style={{ fontSize: '11px', color: '#059669', fontWeight: 600 }}>
              12 u. sueltas
            </div>
          </div>
        </div>
      </div>

      {/* Presentaciones opcionales adicionales */}
      <div>
        <div className={modalStyles.unidadesOpcionalesHeader}>
          <div>
            <span className={styles.fieldLabel} style={{ marginBottom: 2 }}>
              Presentaciones adicionales (Opcionales)
            </span>
            <p className={styles.hint} style={{ margin: 0 }}>
              Sugerencias rápidas o medida personalizada. Puedes editar el nombre y la equivalencia en cualquier fila.
            </p>
          </div>
          <div className={modalStyles.unidadesAcciones}>
            {SUGERENCIAS_UNIDADES.map((sug) => {
              const yaAgregada = nombresExistentes.has(
                sug.nombre.toLowerCase(),
              );
              return (
                <button
                  key={sug.nombre}
                  type="button"
                  disabled={yaAgregada}
                  className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}
                  onClick={() => onAgregar(sug.nombre, sug.cantidad)}
                  title={
                    yaAgregada
                      ? `${sug.nombre} ya fue agregada`
                      : `Sugerencia: agregar ${sug.etiqueta}`
                  }
                  style={{
                    height: '28px',
                    fontSize: '11.5px',
                    padding: '0 9px',
                    opacity: yaAgregada ? 0.5 : 1,
                  }}
                >
                  + {sug.etiqueta}
                </button>
              );
            })}
            <button
              type="button"
              className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}
              onClick={() => onAgregar('', '1')}
              style={{
                height: '28px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '0 10px',
                fontSize: '11.5px',
              }}
            >
              <Plus size={13} /> Personalizada
            </button>
          </div>
        </div>

        {unidadesOpcionales.length === 0 ? (
          <div
            style={{
              padding: '14px',
              background: '#f8fafc',
              border: '1px dashed #cbd5e1',
              borderRadius: '6px',
              textAlign: 'center',
              fontSize: '11.5px',
              color: '#64748b',
            }}
          >
            Este producto no tiene presentaciones adicionales. Solo se maneja en
            unidades base (Unidad, Media Docena y Docena).
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              maxHeight: '280px',
              overflowY: 'auto',
              paddingRight: '4px',
            }}
          >
            {unidadesOpcionales.map((u, idx) => (
                <div
                  key={idx}
                  className={modalStyles.unidadFila}
                >
                  <input
                    className={`${styles.input} ${modalStyles.unidadNombreInput}`}
                    type="text"
                    placeholder="Nombre (ej. Caja, Paquete)"
                    value={u.nombre_unidad}
                    aria-label={`Nombre de unidad ${idx + 1}`}
                    style={{ height: '32px', fontSize: '12px' }}
                    onChange={(e) =>
                      onActualizar(idx, { nombre_unidad: e.target.value })
                    }
                  />
                  <div className={modalStyles.unidadCantidadWrap}>
                    <input
                      className={styles.input}
                      type="number"
                      min="1"
                      step="1"
                      placeholder="Cant."
                      value={u.cantidad_unidades}
                      aria-label={`Equivalencia de unidad ${idx + 1}`}
                      style={{
                        height: '32px',
                        fontSize: '12px',
                        padding: '6px 8px',
                      }}
                      onKeyDown={bloquearTeclasNoNumericas}
                      onChange={(e) =>
                        onActualizar(idx, { cantidad_unidades: e.target.value })
                      }
                    />
                    <span
                      style={{
                        fontSize: '10.5px',
                        color: '#64748b',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      u.
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`${styles.iconBtn} ${styles.iconBtnDanger} ${modalStyles.unidadEliminarBtn}`}
                    onClick={() => onQuitar(idx)}
                    title="Quitar presentación"
                    style={{ width: '28px', height: '28px' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
