import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  Save,
  ScanBarcode,
} from 'lucide-react';
import styles from '../../styles/crud.module.css';
import modalStyles from './ProductoFormModal.module.css';
import { Modal } from '../../components/Modal/Modal';
import { LectorCodigoBarrasModal } from '../../components/LectorCodigoBarrasModal/LectorCodigoBarrasModal';
import { ApiError } from '../../services/api';
import {
  Producto,
  ProductoPayload,
  productosService,
} from '../../services/productos.service';
import { LineaProducto, Marca } from '../../services/proveedores.service';
import { aNumero } from '../../utils/consulta';
import {
  bloquearTeclasNoNumericas,
  sanitizarEntero,
} from '../../utils/validacion';
import {
  ProductoUnidadesPanel,
  UnidadFormItem,
} from './ProductoUnidadesPanel';

interface FormState {
  id_producto?: number;
  codigo_barras: string;
  nombre_producto: string;
  id_marca: string;
  id_linea: string;
  precio: string;
  precio_compra: string;
  stock_actual: string;
  stock_minimo: string;
  estado: boolean;
  unidades_opcionales: UnidadFormItem[];
}

interface ErroresForm {
  nombre_producto?: string;
  codigo_barras?: string;
  precio?: string;
  precio_compra?: string;
  stock_actual?: string;
  stock_minimo?: string;
}

const FORM_VACIO: FormState = {
  codigo_barras: '',
  nombre_producto: '',
  id_marca: '',
  id_linea: '',
  precio: '',
  precio_compra: '',
  stock_actual: '0',
  stock_minimo: '5',
  estado: true,
  unidades_opcionales: [],
};

export interface ProductoFormModalProps {
  open: boolean;
  editando: Producto | null;
  productosExistentes: Producto[];
  marcas: Marca[];
  lineas: LineaProducto[];
  onClose: () => void;
  onGuardado: (mensaje: string) => Promise<void> | void;
  onInfo: (mensaje: string) => void;
  onError: (mensaje: string) => void;
}

/**
 * Modal de creación y edición de productos con validaciones en tiempo real,
 * escáner de código de barras y panel lateral de unidades/presentaciones.
 */
export const ProductoFormModal: React.FC<ProductoFormModalProps> = ({
  open,
  editando,
  productosExistentes,
  marcas,
  lineas,
  onClose,
  onGuardado,
  onInfo,
  onError,
}) => {
  const [form, setForm] = useState<FormState>(FORM_VACIO);
  const [errores, setErrores] = useState<ErroresForm>({});
  const [mostrarUnidades, setMostrarUnidades] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true,
  );
  const [scannerOpen, setScannerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const hayErrores = Object.values(errores).some(Boolean);

  useEffect(() => {
    if (!open) {
      setScannerOpen(false);
      return;
    }

    setErrores({});
    setMostrarUnidades(
      typeof window !== 'undefined' ? window.innerWidth >= 900 : true,
    );

    if (editando) {
      const opcionales: UnidadFormItem[] = (editando.unidades || [])
        .filter((u) => {
          const n = u.nombre_unidad.trim().toLowerCase();
          return n !== 'unidad' && n !== 'media docena' && n !== 'docena';
        })
        .map((u) => ({
          nombre_unidad: u.nombre_unidad,
          cantidad_unidades: String(u.cantidad_unidades),
        }));

      setForm({
        id_producto: editando.id_producto,
        codigo_barras: editando.codigo_barras ?? '',
        nombre_producto: editando.nombre_producto,
        id_marca: editando.id_marca != null ? String(editando.id_marca) : '',
        id_linea: editando.id_linea != null ? String(editando.id_linea) : '',
        precio: String(editando.precio ?? ''),
        precio_compra:
          editando.precio_compra != null ? String(editando.precio_compra) : '0',
        stock_actual: String(editando.stock_actual ?? 0),
        stock_minimo: String(editando.stock_minimo ?? 0),
        estado: editando.estado,
        unidades_opcionales: opcionales,
      });
    } else {
      setForm(FORM_VACIO);
    }
  }, [open, editando]);

  const agregarUnidadOpcional = (nombre = '', cantidad = '24') => {
    setForm((prev) => ({
      ...prev,
      unidades_opcionales: [
        ...prev.unidades_opcionales,
        { nombre_unidad: nombre, cantidad_unidades: cantidad },
      ],
    }));
  };

  const actualizarUnidadOpcional = (
    index: number,
    cambios: Partial<UnidadFormItem>,
  ) => {
    setForm((prev) => ({
      ...prev,
      unidades_opcionales: prev.unidades_opcionales.map((item, i) =>
        i === index ? { ...item, ...cambios } : item,
      ),
    }));
  };

  const quitarUnidadOpcional = (index: number) => {
    setForm((prev) => ({
      ...prev,
      unidades_opcionales: prev.unidades_opcionales.filter(
        (_, i) => i !== index,
      ),
    }));
  };

  const actualizarNumerico = (
    campo: 'stock_actual' | 'stock_minimo',
    valor: string,
  ) => {
    const permitirCero = campo === 'stock_minimo' || !form.id_producto;
    const resultado = sanitizarEntero(valor, permitirCero);
    setForm((prev) => ({ ...prev, [campo]: resultado.valor }));
    setErrores((prev) => ({ ...prev, [campo]: resultado.error }));
  };

  const normalizarNombre = (valor: string): string =>
    valor
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();

  const validarNombreProductoEnTiempoReal = (
    nombre: string,
    idActual?: number,
  ): string | undefined => {
    const limpio = nombre.trim();
    if (!limpio) return undefined;
    if (limpio.length > 150) {
      return 'El nombre del producto no puede exceder 150 caracteres.';
    }

    const nombreNorm = normalizarNombre(limpio);

    const repetido = productosExistentes.find(
      (p) =>
        p.id_producto !== idActual &&
        normalizarNombre(p.nombre_producto) === nombreNorm,
    );

    if (repetido) {
      return `Ya existe un producto con ese nombre: "${repetido.nombre_producto}" (${repetido.estado ? 'Activo' : 'Inactivo'}).`;
    }

    return undefined;
  };

  const validarCodigoBarrasEnTiempoReal = (
    codigo: string,
    idActual?: number,
  ): string | undefined => {
    const limpio = codigo.trim();
    if (!limpio) return undefined;
    if (limpio.length > 100) {
      return 'El código de barras no puede exceder 100 caracteres.';
    }
    if (/\s/.test(limpio)) {
      return 'El código de barras no debe contener espacios.';
    }
    const repetido = productosExistentes.find(
      (p) =>
        p.codigo_barras &&
        p.codigo_barras.trim().toLowerCase() === limpio.toLowerCase() &&
        p.id_producto !== idActual,
    );
    if (repetido) {
      return `Código ya registrado en "${repetido.nombre_producto}" (${repetido.estado ? 'Activo' : 'Inactivo'}).`;
    }
    return undefined;
  };

  const validarPreciosEnTiempoReal = (
    precioVentaStr: string,
    precioCompraStr: string,
  ): { precio?: string; precio_compra?: string } => {
    const errs: { precio?: string; precio_compra?: string } = {};
    const ventaLimpia = precioVentaStr.trim();
    const compraLimpia = precioCompraStr.trim();

    if (ventaLimpia) {
      const pVenta = Number(ventaLimpia);
      if (Number.isNaN(pVenta) || pVenta <= 0) {
        errs.precio = 'El precio de venta debe ser un número mayor a 0.';
      } else if (!/^\d+(\.\d{1,2})?$/.test(ventaLimpia)) {
        errs.precio = 'El precio de venta admite máximo 2 decimales.';
      }
    }

    if (compraLimpia) {
      const pCompra = Number(compraLimpia);
      if (Number.isNaN(pCompra) || pCompra <= 0) {
        errs.precio_compra =
          'El precio de compra debe ser un número mayor a 0.';
      } else if (!/^\d+(\.\d{1,2})?$/.test(compraLimpia)) {
        errs.precio_compra = 'El precio de compra admite máximo 2 decimales.';
      }
    }

    if (ventaLimpia && compraLimpia && !errs.precio && !errs.precio_compra) {
      const pV = Number(ventaLimpia);
      const pC = Number(compraLimpia);
      if (pC >= pV) {
        errs.precio_compra = `El precio de compra (Bs ${pC.toFixed(2)}) debe ser menor al precio de venta (Bs ${pV.toFixed(2)}).`;
      }
    }

    return errs;
  };

  const actualizarNombreProducto = (valor: string) => {
    setForm((prev) => ({ ...prev, nombre_producto: valor }));
    const error = validarNombreProductoEnTiempoReal(valor, form.id_producto);
    setErrores((prev) => ({ ...prev, nombre_producto: error }));
  };

  const actualizarCodigoBarras = (valor: string) => {
    setForm((prev) => ({ ...prev, codigo_barras: valor }));
    const error = validarCodigoBarrasEnTiempoReal(valor, form.id_producto);
    setErrores((prev) => ({ ...prev, codigo_barras: error }));
  };

  const actualizarPrecioVenta = (valor: string) => {
    setForm((prev) => ({ ...prev, precio: valor }));
    const errs = validarPreciosEnTiempoReal(valor, form.precio_compra);
    setErrores((prev) => ({
      ...prev,
      precio: errs.precio,
      precio_compra: errs.precio_compra,
    }));
  };

  const actualizarPrecioCompra = (valor: string) => {
    setForm((prev) => ({ ...prev, precio_compra: valor }));
    const errs = validarPreciosEnTiempoReal(form.precio, valor);
    setErrores((prev) => ({
      ...prev,
      precio: errs.precio,
      precio_compra: errs.precio_compra,
    }));
  };

  const resumenMargen = useMemo(() => {
    const pV = Number(form.precio.trim());
    const pC = Number(form.precio_compra.trim());
    if (
      !Number.isNaN(pV) &&
      !Number.isNaN(pC) &&
      pV > 0 &&
      pC > 0 &&
      pV > pC &&
      !errores.precio &&
      !errores.precio_compra
    ) {
      const ganancia = pV - pC;
      const porcentaje = (ganancia / pC) * 100;
      return { ganancia, porcentaje };
    }
    return null;
  }, [form.precio, form.precio_compra, errores.precio, errores.precio_compra]);

  const validarFormulario = (): boolean => {
    const nuevos: ErroresForm = {};

    if (!form.nombre_producto.trim()) {
      nuevos.nombre_producto = 'El nombre del producto es obligatorio.';
    } else {
      const errNombre = validarNombreProductoEnTiempoReal(
        form.nombre_producto,
        form.id_producto,
      );
      if (errNombre) nuevos.nombre_producto = errNombre;
    }

    const errCodigo = validarCodigoBarrasEnTiempoReal(
      form.codigo_barras,
      form.id_producto,
    );
    if (errCodigo) nuevos.codigo_barras = errCodigo;

    if (!form.precio.trim()) {
      nuevos.precio = 'El precio de venta es obligatorio.';
    }
    if (!form.precio_compra.trim()) {
      nuevos.precio_compra = 'El precio de compra es obligatorio.';
    }

    const errPrecios = validarPreciosEnTiempoReal(
      form.precio,
      form.precio_compra,
    );
    if (errPrecios.precio) nuevos.precio = errPrecios.precio;
    if (errPrecios.precio_compra)
      nuevos.precio_compra = errPrecios.precio_compra;

    if (!form.id_producto) {
      const stockActual = sanitizarEntero(form.stock_actual, true);
      if (!stockActual.valido) nuevos.stock_actual = stockActual.error;
    }

    const stockMinimo = sanitizarEntero(form.stock_minimo, true);
    if (!stockMinimo.valido) nuevos.stock_minimo = stockMinimo.error;

    setErrores(nuevos);
    return Object.keys(nuevos).length === 0;
  };

  const construirPayload = (): ProductoPayload => {
    const payload: ProductoPayload = {
      nombre_producto: form.nombre_producto.trim(),
      precio: Number(Number(form.precio).toFixed(2)),
      precio_compra: Number(Number(form.precio_compra).toFixed(2)),
      stock_minimo: Number(form.stock_minimo),
      estado: form.estado,
    };

    if (!form.id_producto) {
      payload.stock_actual = Number(form.stock_actual);
    }

    if (form.codigo_barras.trim()) {
      payload.codigo_barras = form.codigo_barras.trim();
    }

    const idMarca = aNumero(form.id_marca);
    if (idMarca !== undefined) payload.id_marca = idMarca;

    const idLinea = aNumero(form.id_linea);
    if (idLinea !== undefined) payload.id_linea = idLinea;

    payload.unidades = form.unidades_opcionales
      .filter(
        (u) =>
          u.nombre_unidad.trim() !== '' && Number(u.cantidad_unidades) >= 1,
      )
      .map((u) => ({
        nombre_unidad: u.nombre_unidad.trim(),
        cantidad_unidades: Math.floor(Number(u.cantidad_unidades)),
      }));

    return payload;
  };

  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validarFormulario()) return;

    setSaving(true);
    try {
      const payload = construirPayload();
      if (form.id_producto) {
        await productosService.update(form.id_producto, payload);
        await onGuardado('Producto actualizado correctamente.');
      } else {
        await productosService.create(payload);
        await onGuardado('Producto registrado correctamente.');
      }
    } catch (error) {
      const mensaje =
        error instanceof Error
          ? error.message
          : 'Error al guardar el producto.';
      if (error instanceof ApiError && error.status === 409) {
        if (mensaje.includes('código de barras')) {
          setErrores((prev) => ({ ...prev, codigo_barras: mensaje }));
        } else {
          setErrores((prev) => ({ ...prev, nombre_producto: mensaje }));
        }
      }
      onError(mensaje);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        title={form.id_producto ? 'Editar Producto' : 'Nuevo Producto'}
        onClose={onClose}
        width={mostrarUnidades ? 1040 : 560}
        footer={
          <>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnGhost}`}
              onClick={onClose}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-producto"
              className={`${styles.btn} ${styles.btnPrimary}`}
              disabled={saving || hayErrores}
            >
              {saving ? (
                <Loader2 size={16} className={styles.spinner} />
              ) : (
                <Save size={16} />
              )}
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </>
        }
      >
        <form
          id="form-producto"
          onSubmit={guardar}
          noValidate
          className={`${modalStyles.formGrid} ${mostrarUnidades ? modalStyles.formGridConUnidades : ''}`}
        >
          {/* Panel Izquierdo: Datos principales del producto */}
          <div className={modalStyles.panelPrincipal}>
            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="prod-nombre">
                Nombre del producto{' '}
                <span className={styles.requiredMark}>*</span>
              </label>
              <input
                id="prod-nombre"
                className={`${styles.input} ${errores.nombre_producto ? styles.inputError : ''}`}
                type="text"
                maxLength={150}
                value={form.nombre_producto}
                onChange={(e) => actualizarNombreProducto(e.target.value)}
                placeholder="Ej: Cuaderno Espiral 100 hojas"
              />
              {errores.nombre_producto ? (
                <span
                  className={styles.fieldError}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    marginTop: '4px',
                  }}
                >
                  <AlertCircle size={13} /> {errores.nombre_producto}
                </span>
              ) : form.nombre_producto.trim() ? (
                <span
                  style={{
                    fontSize: '12px',
                    color: '#16a34a',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    marginTop: '4px',
                    fontWeight: 500,
                  }}
                >
                  <CheckCircle2 size={13} /> Nombre disponible
                </span>
              ) : null}
            </div>

            <div className={styles.field}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '6px',
                }}
              >
                <label
                  className={styles.fieldLabel}
                  htmlFor="prod-codigo"
                  style={{ marginBottom: 0 }}
                >
                  Código de barras (opcional)
                </label>
                {!form.id_producto && (
                  <button
                    type="button"
                    onClick={() => setScannerOpen(true)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '12px',
                      fontWeight: 600,
                      color: 'var(--color-primary, #fd3706)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    <ScanBarcode size={14} /> Escanear con cámara
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  id="prod-codigo"
                  className={`${styles.input} ${errores.codigo_barras ? styles.inputError : ''}`}
                  type="text"
                  value={form.codigo_barras}
                  onChange={(e) => actualizarCodigoBarras(e.target.value)}
                  placeholder="Opcional · Ej: 7770001000012"
                />
                {!form.id_producto && (
                  <button
                    type="button"
                    title="Escanear con cámara (ZXing)"
                    className={`${styles.btn} ${styles.btnGhost}`}
                    onClick={() => setScannerOpen(true)}
                    style={{ flexShrink: 0, padding: '0 12px' }}
                  >
                    <ScanBarcode size={18} />
                  </button>
                )}
              </div>
              {errores.codigo_barras ? (
                <span
                  className={styles.fieldError}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    marginTop: '4px',
                  }}
                >
                  <AlertCircle size={13} /> {errores.codigo_barras}
                </span>
              ) : form.codigo_barras.trim() ? (
                <span
                  style={{
                    fontSize: '12px',
                    color: '#16a34a',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    marginTop: '4px',
                    fontWeight: 500,
                  }}
                >
                  <CheckCircle2 size={13} /> Código disponible y válido
                </span>
              ) : null}
            </div>

            <div className={modalStyles.dosColumnas}>
              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="prod-precio">
                  Precio de venta (Bs){' '}
                  <span className={styles.requiredMark}>*</span>
                </label>
                <input
                  id="prod-precio"
                  className={`${styles.input} ${errores.precio ? styles.inputError : ''}`}
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.precio}
                  onChange={(e) => actualizarPrecioVenta(e.target.value)}
                  placeholder="0.00"
                />
                {errores.precio && (
                  <span
                    className={styles.fieldError}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      marginTop: '4px',
                    }}
                  >
                    <AlertCircle size={13} /> {errores.precio}
                  </span>
                )}
              </div>

              <div className={styles.field}>
                <label
                  className={styles.fieldLabel}
                  htmlFor="prod-precio-compra"
                >
                  Precio de compra (Bs){' '}
                  <span className={styles.requiredMark}>*</span>
                </label>
                <input
                  id="prod-precio-compra"
                  className={`${styles.input} ${errores.precio_compra ? styles.inputError : ''}`}
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.precio_compra}
                  onChange={(e) => actualizarPrecioCompra(e.target.value)}
                  placeholder="0.00"
                />
                {errores.precio_compra && (
                  <span
                    className={styles.fieldError}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      marginTop: '4px',
                    }}
                  >
                    <AlertCircle size={13} /> {errores.precio_compra}
                  </span>
                )}
              </div>
            </div>

            {resumenMargen && (
              <div
                style={{
                  fontSize: '12px',
                  color: '#15803d',
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  padding: '7px 10px',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <CheckCircle2 size={14} />
                <span>
                  Ganancia estimada:{' '}
                  <strong>Bs {resumenMargen.ganancia.toFixed(2)}</strong> (+
                  {resumenMargen.porcentaje.toFixed(1)}% margen sobre compra)
                </span>
              </div>
            )}

            <div className={modalStyles.dosColumnas}>
              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="prod-marca">
                  Marca
                </label>
                <select
                  id="prod-marca"
                  className={styles.select}
                  value={form.id_marca}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, id_marca: e.target.value }))
                  }
                >
                  <option value="">Sin marca</option>
                  {marcas.map((m) => (
                    <option key={m.id_marca} value={m.id_marca}>
                      {m.nombre_marca}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="prod-linea">
                  Línea / categoría
                </label>
                <select
                  id="prod-linea"
                  className={styles.select}
                  value={form.id_linea}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, id_linea: e.target.value }))
                  }
                >
                  <option value="">Sin línea</option>
                  {lineas.map((l) => (
                    <option key={l.id_linea} value={l.id_linea}>
                      {l.nombre_linea}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={modalStyles.dosColumnas}>
              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="prod-stock">
                  Stock actual
                </label>
                <input
                  id="prod-stock"
                  className={`${styles.input} ${errores.stock_actual ? styles.inputError : ''}`}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={form.stock_actual}
                  placeholder="Mín. 0"
                  readOnly={Boolean(form.id_producto)}
                  onKeyDown={bloquearTeclasNoNumericas}
                  onChange={(e) =>
                    actualizarNumerico('stock_actual', e.target.value)
                  }
                  aria-invalid={Boolean(errores.stock_actual)}
                />
                {errores.stock_actual && (
                  <span className={styles.fieldError}>
                    {errores.stock_actual}
                  </span>
                )}
                {form.id_producto && (
                  <span className={styles.hint}>
                    Usa «Actualizar stock» para modificar la cantidad.
                  </span>
                )}
              </div>

              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="prod-minimo">
                  Stock mínimo
                </label>
                <input
                  id="prod-minimo"
                  className={`${styles.input} ${errores.stock_minimo ? styles.inputError : ''}`}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={form.stock_minimo}
                  placeholder="0"
                  onKeyDown={bloquearTeclasNoNumericas}
                  onChange={(e) =>
                    actualizarNumerico('stock_minimo', e.target.value)
                  }
                  aria-invalid={Boolean(errores.stock_minimo)}
                />
                {errores.stock_minimo && (
                  <span className={styles.fieldError}>
                    {errores.stock_minimo}
                  </span>
                )}
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="prod-estado">
                Estado
              </label>
              <select
                id="prod-estado"
                className={styles.select}
                value={form.estado ? 'true' : 'false'}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    estado: e.target.value === 'true',
                  }))
                }
              >
                <option value="true">Activo</option>
                <option value="false">Inactivo</option>
              </select>
            </div>

            <div style={{ paddingTop: '6px' }}>
              <button
                type="button"
                onClick={() => setMostrarUnidades((prev) => !prev)}
                className={`${styles.btn} ${styles.btnGhost}`}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '9px 12px',
                  backgroundColor: mostrarUnidades
                    ? 'var(--color-bg-subtle)'
                    : '#ffffff',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: 'var(--color-text-heading)',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <Layers size={15} color="var(--color-primary, #fd3706)" />
                  Unidades de compra - venta de producto
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '11.5px',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  {form.unidades_opcionales.length > 0 && (
                    <span className={styles.countBadge}>
                      +{form.unidades_opcionales.length} opcionales
                    </span>
                  )}
                  {mostrarUnidades ? (
                    <ChevronUp size={15} />
                  ) : (
                    <ChevronDown size={15} />
                  )}
                </span>
              </button>
            </div>
          </div>

          {mostrarUnidades && (
            <ProductoUnidadesPanel
              unidadesOpcionales={form.unidades_opcionales}
              onOcultar={() => setMostrarUnidades(false)}
              onAgregar={agregarUnidadOpcional}
              onActualizar={actualizarUnidadOpcional}
              onQuitar={quitarUnidadOpcional}
            />
          )}
        </form>
      </Modal>

      <LectorCodigoBarrasModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={(codigo) => {
          actualizarCodigoBarras(codigo);
          onInfo(`Código de barras escaneado: ${codigo}`);
        }}
      />
    </>
  );
};
