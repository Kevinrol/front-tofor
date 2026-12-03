import React, { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import styles from '../../styles/crud.module.css';
import { Modal } from '../../components/Modal/Modal';
import { Producto, productosService } from '../../services/productos.service';
import { ProductoUnidadesPanel, UnidadFormItem } from './ProductoUnidadesPanel';

export interface ProductoUnidadesModalProps {
  open: boolean;
  producto: Producto | null;
  onClose: () => void;
  onGuardado: (productoActualizado: Producto, ultimaUnidad?: UnidadFormItem) => void;
  onError: (mensaje: string) => void;
}

const ES_UNIDAD_BASE = (nombre: string) => {
  const n = nombre.trim().toLowerCase();
  return n === 'unidad' || n === 'media docena' || n === 'docena';
};

/**
 * Modal reutilizable que envuelve ProductoUnidadesPanel para gestionar
 * las presentaciones de un producto desde Compras o Pedidos.
 */
export const ProductoUnidadesModal: React.FC<ProductoUnidadesModalProps> = ({
  open,
  producto,
  onClose,
  onGuardado,
  onError,
}) => {
  const [unidadesOpcionales, setUnidadesOpcionales] = useState<UnidadFormItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !producto) return;
    const actuales = (producto.unidades || [])
      .filter((u) => !ES_UNIDAD_BASE(u.nombre_unidad))
      .map((u) => ({
        nombre_unidad: u.nombre_unidad,
        cantidad_unidades: String(u.cantidad_unidades),
      }));
    setUnidadesOpcionales(actuales);
  }, [open, producto]);

  const agregar = (nombre = '', cantidad = '24') => {
    setUnidadesOpcionales((prev) => [
      ...prev,
      { nombre_unidad: nombre, cantidad_unidades: cantidad },
    ]);
  };

  const actualizar = (index: number, cambios: Partial<UnidadFormItem>) => {
    setUnidadesOpcionales((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...cambios } : item)),
    );
  };

  const quitar = (index: number) => {
    setUnidadesOpcionales((prev) => prev.filter((_, i) => i !== index));
  };

  const guardar = async () => {
    if (!producto?.id_producto) return;

    const validas = unidadesOpcionales
      .filter((u) => u.nombre_unidad.trim() !== '')
      .map((u) => ({
        nombre_unidad: u.nombre_unidad.trim(),
        cantidad_unidades: Math.floor(Number(u.cantidad_unidades)),
      }));

    const invalida = validas.find(
      (u) => !Number.isInteger(u.cantidad_unidades) || u.cantidad_unidades < 1,
    );
    if (invalida) {
      onError(
        `La unidad "${invalida.nombre_unidad}" debe tener una equivalencia entera mayor o igual a 1.`,
      );
      return;
    }

    setSaving(true);
    try {
      const actualizado = await productosService.update(producto.id_producto, {
        unidades: validas,
      });
      const ultima = validas[validas.length - 1];
      onGuardado(
        actualizado,
        ultima
          ? {
              nombre_unidad: ultima.nombre_unidad,
              cantidad_unidades: String(ultima.cantidad_unidades),
            }
          : undefined,
      );
      onClose();
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'No se pudieron guardar las unidades del producto.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open && producto !== null}
      title={`Unidades de "${producto?.nombre_producto ?? ''}"`}
      onClose={onClose}
      width={600}
      footer={
        <>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnGhost}`}
            onClick={onClose}
            disabled={saving}
          >
            Cancelar
          </button>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={guardar}
            disabled={saving}
          >
            {saving ? (
              <Loader2 size={16} className={styles.spinner} />
            ) : (
              <Save size={16} />
            )}
            {saving ? 'Guardando...' : 'Guardar unidades'}
          </button>
        </>
      }
    >
      <ProductoUnidadesPanel
        unidadesOpcionales={unidadesOpcionales}
        sinSeparador
        onAgregar={agregar}
        onActualizar={actualizar}
        onQuitar={quitar}
      />
    </Modal>
  );
};
