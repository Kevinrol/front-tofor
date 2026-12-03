import React, { useEffect, useMemo, useState } from 'react';
import {
  ShoppingCart,
  Plus,
  Pencil,
  Trash2,
  Save,
  Loader2,
  Search,
  Eye,
  Truck,
  DollarSign,
  PackageCheck,
  X,
  ClipboardList,
  ExternalLink,
} from 'lucide-react';
import styles from '../../styles/crud.module.css';
import cStyles from './ComprasProveedor.module.css';
import { Modal } from '../../components/Modal/Modal';
import { ProductoUnidadesModal } from '../productos/ProductoUnidadesModal';
import { Toast } from '../../components/Toast/Toast';
import { Paginador } from '../../components/Paginador/Paginador';
import { useToast } from '../../hooks/useToast';
import {
  comprasService,
  CompraProveedor,
  CompraPayload,
} from '../../services/compras-proveedores.service';
import { productosService, Producto } from '../../services/productos.service';
import { proveedoresService, Proveedor, Marca, LineaProducto } from '../../services/proveedores.service';
import { usuariosService, Usuario } from '../../services/usuarios.service';
import { pedidosService, PedidoProveedor } from '../../services/pedidos-proveedor.service';
import { SelectorComprobante } from '../../components/SelectorComprobante/SelectorComprobante';
import { formatearMoneda, formatearFechaHora, aDatetimeLocal } from '../../utils/formato';
import { aNumero } from '../../utils/consulta';

interface LineaForm {
  id_producto: string;
  cantidad_recibida: string;
  unidad_compra: string;
  factor_conversion: string;
  precio_costo_unitario: string;
}

const UNIDADES_FIJAS_COMPRA: Record<string, number> = {
  unidad: 1,
  'media docena': 6,
  docena: 12,
};

function esUnidadFijaCompra(nombre: string): boolean {
  return UNIDADES_FIJAS_COMPRA[nombre.trim().toLowerCase()] !== undefined;
}

function obtenerFactorUnidadCompra(prod: Producto | undefined, nombreUnidad: string): number {
  const clave = nombreUnidad.trim().toLowerCase();
  if (UNIDADES_FIJAS_COMPRA[clave] !== undefined) {
    return UNIDADES_FIJAS_COMPRA[clave];
  }
  const encontrada = prod?.unidades?.find(
    (u) => u.nombre_unidad.trim().toLowerCase() === clave,
  );
  return encontrada ? Math.max(1, Number(encontrada.cantidad_unidades)) : 1;
}

interface FormState {
  id_proveedor: string;
  id_usuario: string;
  fecha_recepcion: string;
  comprobante_url: string;
  detalles: LineaForm[];
}

const LINEA_VACIA: LineaForm = {
  id_producto: '',
  cantidad_recibida: '1',
  unidad_compra: 'Unidad',
  factor_conversion: '1',
  precio_costo_unitario: '',
};

const FORM_VACIO: FormState = {
  id_proveedor: '',
  id_usuario: '',
  fecha_recepcion: aDatetimeLocal(new Date()),
  comprobante_url: '',
  detalles: [{ ...LINEA_VACIA }],
};

type FiltroEstado = 'all' | 'Completada' | 'Anulada';

const POR_PAGINA_INICIAL = 5;

export const ComprasProveedor: React.FC = () => {
  const { toast, showToast, closeToast } = useToast();

  const [compras, setCompras] = useState<CompraProveedor[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [marcas, setMarcas] = useState<Marca[]>([]);
  const [lineas, setLineas] = useState<LineaProducto[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editando, setEditando] = useState<CompraProveedor | null>(null);
  const [detalle, setDetalle] = useState<CompraProveedor | null>(null);
  const [pedidoAsociado, setPedidoAsociado] = useState<PedidoProveedor | null>(null);
  const [unidadesModalLinea, setUnidadesModalLinea] = useState<{
    index: number;
    producto: Producto;
  } | null>(null);
  const [form, setForm] = useState<FormState>(FORM_VACIO);

  const [search, setSearch] = useState('');
  const [filtro, setFiltro] = useState<FiltroEstado>('all');
  const [filtroMarca, setFiltroMarca] = useState('');
  const [filtroLinea, setFiltroLinea] = useState('');
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(POR_PAGINA_INICIAL);

  const cargar = async () => {
    setLoading(true);
    try {
      const [comprasData, productosData, proveedoresData, usuariosData, marcasData, lineasData] =
        await Promise.all([
          comprasService.getAll(),
          productosService.getAll(false),
          proveedoresService.getProveedores(),
          usuariosService.getAll(),
          proveedoresService.getMarcas(),
          proveedoresService.getLineasProducto(),
        ]);
      setCompras(comprasData || []);
      setProductos(productosData || []);
      setProveedores(proveedoresData || []);
      setUsuarios(usuariosData || []);
      setMarcas(marcasData || []);
      setLineas(lineasData || []);
    } catch (error) {
      console.error(error);
      showToast('No se pudieron cargar las compras.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setPagina(1);
  }, [search, filtro, filtroMarca, filtroLinea]);

  const totalEstimado = useMemo(
    () =>
      form.detalles.reduce((acc, linea) => {
        const cant = Number(linea.cantidad_recibida) || 0;
        const factor = Math.max(1, Number(linea.factor_conversion) || 1);
        const costo = Number(linea.precio_costo_unitario) || 0;
        return acc + cant * factor * costo;
      }, 0),
    [form.detalles],
  );

  const proveedorSeleccionado = useMemo(() => {
    if (!form.id_proveedor) return null;
    return proveedores.find((p) => String(p.id_proveedor) === String(form.id_proveedor)) ?? null;
  }, [form.id_proveedor, proveedores]);

  const productosProveedor = useMemo(() => {
    if (!proveedorSeleccionado) return [];

    const marcasNombres = new Set(
      (proveedorSeleccionado.marcas || []).map((m) => m.trim().toLowerCase())
    );
    const marcasIds = new Set(
      (proveedorSeleccionado.ids_marcas || []).map((id) => Number(id))
    );

    return productos.filter((prod) => {
      return (
        (prod.id_marca != null && marcasIds.has(Number(prod.id_marca))) ||
        (prod.nombre_marca != null &&
          marcasNombres.has(prod.nombre_marca.trim().toLowerCase()))
      );
    });
  }, [proveedorSeleccionado, productos]);

  const cambiarProveedor = (nuevoIdProveedor: string) => {
    if (nuevoIdProveedor === form.id_proveedor) return;

    if (!nuevoIdProveedor) {
      setForm((prev) => ({
        ...prev,
        id_proveedor: '',
        detalles: [{ ...LINEA_VACIA }],
      }));
      return;
    }

    const nuevoProv = proveedores.find((p) => String(p.id_proveedor) === String(nuevoIdProveedor));
    if (!nuevoProv) {
      setForm((prev) => ({ ...prev, id_proveedor: nuevoIdProveedor }));
      return;
    }

    const tieneConfig = nuevoProv.marcas && nuevoProv.marcas.length > 0;

    if (!tieneConfig) {
      showToast(
        `El proveedor "${nuevoProv.razon_social}" no tiene marcas asociadas. Configure marcas en Proveedores.`,
        'error'
      );
    }

    const marcasNombres = new Set((nuevoProv.marcas || []).map((m) => m.trim().toLowerCase()));
    const marcasIds = new Set((nuevoProv.ids_marcas || []).map((id) => Number(id)));

    const productosValidosIds = new Set(
      productos
        .filter((prod) => {
          return (
            (prod.id_marca != null && marcasIds.has(Number(prod.id_marca))) ||
            (prod.nombre_marca != null &&
              marcasNombres.has(prod.nombre_marca.trim().toLowerCase()))
          );
        })
        .map((p) => String(p.id_producto))
    );

    const lineasConProducto = form.detalles.filter((d) => d.id_producto !== '');
    if (lineasConProducto.length > 0) {
      const detallesFiltrados = form.detalles.filter(
        (d) => !d.id_producto || productosValidosIds.has(String(d.id_producto))
      );
      const eliminados = form.detalles.length - detallesFiltrados.length;
      if (eliminados > 0) {
        showToast(
          `Se quitaron ${eliminados} producto(s) añadidos porque no corresponden al nuevo proveedor.`,
          'error'
        );
      }
      setForm((prev) => ({
        ...prev,
        id_proveedor: nuevoIdProveedor,
        detalles: detallesFiltrados.length > 0 ? detallesFiltrados : [{ ...LINEA_VACIA }],
      }));
    } else {
      setForm((prev) => ({ ...prev, id_proveedor: nuevoIdProveedor }));
    }
  };

  const abrirCrear = () => {
    setEditando(null);
    setForm({
      ...FORM_VACIO,
      id_usuario: usuarios[0]?.id_usuario != null ? String(usuarios[0].id_usuario) : '',
      comprobante_url: '',
      detalles: [{ ...LINEA_VACIA }],
    });
    setModalOpen(true);
  };

  const abrirEditar = (compra: CompraProveedor) => {
    setEditando(compra);
    setForm({
      id_proveedor: String(compra.id_proveedor),
      id_usuario: String(compra.id_usuario),
      fecha_recepcion: aDatetimeLocal(compra.fecha_recepcion),
      comprobante_url: compra.comprobante_url || '',
      detalles: [{ ...LINEA_VACIA }],
    });
    setModalOpen(true);
  };

  const verDetalle = async (compra: CompraProveedor) => {
    if (compra.id_compra == null) return;
    try {
      setDetalle(await comprasService.getOne(compra.id_compra));
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'No se pudo cargar el detalle.', 'error');
    }
  };

  const verPedidoAsociado = async (idPedido: number) => {
    try {
      const p = await pedidosService.getOne(idPedido);
      setPedidoAsociado(p);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'No se pudo cargar el pedido asociado.', 'error');
    }
  };

  const actualizarLinea = (index: number, cambios: Partial<LineaForm>) =>
    setForm((prev) => ({
      ...prev,
      detalles: prev.detalles.map((linea, i) => (i === index ? { ...linea, ...cambios } : linea)),
    }));

  const agregarLinea = () => {
    if (!form.id_proveedor) {
      showToast('Selecciona primero un proveedor antes de agregar productos.', 'error');
      return;
    }
    setForm((prev) => ({ ...prev, detalles: [...prev.detalles, { ...LINEA_VACIA }] }));
  };

  const quitarLinea = (index: number) =>
    setForm((prev) => ({ ...prev, detalles: prev.detalles.filter((_, i) => i !== index) }));

  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editando?.id_compra != null) {
        await comprasService.update(editando.id_compra, {
          fecha_recepcion: new Date(form.fecha_recepcion).toISOString(),
          comprobante_url: form.comprobante_url || null,
        });
        showToast('Compra actualizada correctamente.');
      } else {
        const idProveedor = aNumero(form.id_proveedor);
        const idUsuario = aNumero(form.id_usuario);
        if (idProveedor === undefined || idUsuario === undefined) {
          showToast('Selecciona el proveedor y el usuario responsable.', 'error');
          setSaving(false);
          return;
        }

        if (
          proveedorSeleccionado &&
          (proveedorSeleccionado.marcas?.length || 0) === 0
        ) {
          showToast(
            `El proveedor "${proveedorSeleccionado.razon_social}" no tiene marcas asociadas. Configure marcas en el módulo de Proveedores antes de registrar una compra.`,
            'error'
          );
          setSaving(false);
          return;
        }

        // Validar cada línea de producto agregada
        for (let i = 0; i < form.detalles.length; i++) {
          const l = form.detalles[i];
          if (!l.id_producto) continue;
          const cant = aNumero(l.cantidad_recibida);
          const factor = aNumero(l.factor_conversion);
          const costo = aNumero(l.precio_costo_unitario);

          if (cant === undefined || cant <= 0) {
            showToast(`Línea #${i + 1}: La cantidad recibida debe ser mayor a 0.`, 'error');
            setSaving(false);
            return;
          }
          if (!l.unidad_compra.trim()) {
            showToast(`Línea #${i + 1}: Selecciona una unidad o presentación de compra.`, 'error');
            setSaving(false);
            return;
          }
          if (factor === undefined || !Number.isInteger(factor) || factor < 1) {
            showToast(`Línea #${i + 1}: La equivalencia en unidades por presentación debe ser un entero mayor o igual a 1.`, 'error');
            setSaving(false);
            return;
          }
          if (costo === undefined || costo < 0) {
            showToast(`Línea #${i + 1}: El precio de costo unitario no puede ser negativo ni estar vacío.`, 'error');
            setSaving(false);
            return;
          }
        }

        const detalles = form.detalles
          .map((linea) => ({
            id_producto: aNumero(linea.id_producto),
            cantidad_recibida: aNumero(linea.cantidad_recibida),
            unidad_compra: linea.unidad_compra.trim() || 'Unidad',
            factor_conversion: Math.max(1, Math.floor(aNumero(linea.factor_conversion) ?? 1)),
            precio_costo_unitario: aNumero(linea.precio_costo_unitario),
          }))
          .filter(
            (d): d is {
              id_producto: number;
              cantidad_recibida: number;
              unidad_compra: string;
              factor_conversion: number;
              precio_costo_unitario: number;
            } =>
              d.id_producto !== undefined &&
              d.cantidad_recibida !== undefined &&
              d.cantidad_recibida > 0 &&
              d.precio_costo_unitario !== undefined
          );

        if (detalles.length === 0) {
          showToast('Agrega al menos un producto con cantidad y costo válidos.', 'error');
          setSaving(false);
          return;
        }

        const payload: CompraPayload = {
          id_proveedor: idProveedor,
          id_usuario: idUsuario,
          fecha_recepcion: new Date(form.fecha_recepcion).toISOString(),
          comprobante_url: form.comprobante_url || null,
          detalles,
        };
        await comprasService.create(payload);
        showToast('Compra registrada y stock actualizado.');
      }
      setModalOpen(false);
      await cargar();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Error al guardar la compra.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const anular = async (compra: CompraProveedor) => {
    if (compra.id_compra == null) return;
    if (!window.confirm(`¿Anular la compra #${compra.id_compra}? El stock será revertido.`)) return;
    try {
      await comprasService.remove(compra.id_compra);
      showToast('Compra anulada y stock revertido.');
      await cargar();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Error al anular.', 'error');
    }
  };

  const filtradas = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fMarca = filtroMarca.trim().toLowerCase();
    const fLinea = filtroLinea.trim().toLowerCase();

    return compras.filter((c) => {
      const porEstado = filtro === 'all' ? true : c.estado === filtro;
      if (!porEstado) return false;

      // Filtro por marca de productos en la compra
      if (fMarca) {
        const tieneMarca = (c.detalles || []).some(
          (d) => (d.nombre_marca ?? '').toLowerCase() === fMarca
        );
        if (!tieneMarca) return false;
      }

      // Filtro por línea de productos en la compra
      if (fLinea) {
        const tieneLinea = (c.detalles || []).some(
          (d) => (d.nombre_linea ?? '').toLowerCase() === fLinea
        );
        if (!tieneLinea) return false;
      }

      // Búsqueda por proveedor (razón social, NIT, usuario, ID) o por producto (nombre, código)
      if (q) {
        const coincideProveedor =
          (c.razon_social_proveedor ?? '').toLowerCase().includes(q) ||
          (c.nit_proveedor ?? '').toLowerCase().includes(q) ||
          (c.nombre_usuario ?? '').toLowerCase().includes(q) ||
          String(c.id_compra ?? '').includes(q);

        const coincideProducto = (c.detalles || []).some(
          (d) =>
            (d.nombre_producto ?? '').toLowerCase().includes(q) ||
            (d.codigo_barras ?? '').toLowerCase().includes(q)
        );

        if (!coincideProveedor && !coincideProducto) return false;
      }

      return true;
    });
  }, [compras, search, filtro, filtroMarca, filtroLinea]);

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / porPagina));
  const paginaActual = Math.min(pagina, totalPaginas);
  const visibles = filtradas.slice((paginaActual - 1) * porPagina, paginaActual * porPagina);

  const totalInvertido = compras
    .filter((c) => c.estado !== 'Anulada')
    .reduce((acc, c) => acc + Number(c.total_pagado), 0);
  const totalCompletadas = compras.filter((c) => c.estado === 'Completada').length;

  return (
    <main className={styles.scrollArea}>
      <Toast toast={toast} onClose={closeToast} />

      <div className={styles.pageHeader}>
        <div className={styles.pageTitleGroup}>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>Compras a Proveedor</h1>
            <span className={styles.badge}>
              <ShoppingCart size={14} /> Entradas de mercadería
            </span>
          </div>
          <p className={styles.subtitle}>
            Registro de compras y recepción de mercadería con incremento automático de stock e
            historial de inversión por distribuidor.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={abrirCrear}>
            <Plus size={16} /> Nueva Compra
          </button>
        </div>
      </div>

      <section className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={`${styles.kpiIcon} ${styles.accentOrange}`}>
            <ShoppingCart size={22} />
          </div>
          <div className={styles.kpiContent}>
            <span className={styles.kpiLabel}>Compras Totales</span>
            <span className={styles.kpiValue}>{compras.length}</span>
            <span className={styles.kpiSubtext}>{totalCompletadas} completadas</span>
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={`${styles.kpiIcon} ${styles.accentGreen}`}>
            <DollarSign size={22} />
          </div>
          <div className={styles.kpiContent}>
            <span className={styles.kpiLabel}>Inversión Total</span>
            <span className={styles.kpiValue}>{formatearMoneda(totalInvertido)}</span>
            <span className={styles.kpiSubtext}>Excluye compras anuladas</span>
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={`${styles.kpiIcon} ${styles.accentBlue}`}>
            <Truck size={22} />
          </div>
          <div className={styles.kpiContent}>
            <span className={styles.kpiLabel}>Proveedores</span>
            <span className={styles.kpiValue}>{proveedores.length}</span>
            <span className={styles.kpiSubtext}>Distribuidores registrados</span>
          </div>
        </div>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>
            <PackageCheck size={17} /> Historial de Compras
            <span className={styles.countBadge}>{filtradas.length}</span>
          </h2>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.searchBox} style={{ flex: '1 1 260px', maxWidth: 420 }}>
            <Search size={15} color="var(--color-text-placeholder)" />
            <input
              type="text"
              placeholder="Buscar por proveedor (nombre, NIT) o producto (nombre, código)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className={styles.iconBtn}
                title="Limpiar texto de búsqueda"
                style={{ padding: 2, background: 'none', border: 'none' }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <select
              className={styles.select}
              style={{
                width: 'auto',
                minWidth: 150,
                padding: '7px 28px 7px 10px',
                fontSize: 12,
                height: 36,
                borderColor: filtroMarca ? 'var(--color-primary)' : undefined,
                background: filtroMarca ? 'var(--color-primary-light)' : undefined,
                fontWeight: filtroMarca ? 600 : 400,
              }}
              value={filtroMarca}
              onChange={(e) => setFiltroMarca(e.target.value)}
              title="Filtrar por marca"
            >
              <option value="">Todas las marcas</option>
              {marcas.map((m) => (
                <option key={m.id_marca ?? m.nombre_marca} value={m.nombre_marca}>
                  {m.nombre_marca}
                </option>
              ))}
            </select>

            <select
              className={styles.select}
              style={{
                width: 'auto',
                minWidth: 150,
                padding: '7px 28px 7px 10px',
                fontSize: 12,
                height: 36,
                borderColor: filtroLinea ? 'var(--color-primary)' : undefined,
                background: filtroLinea ? 'var(--color-primary-light)' : undefined,
                fontWeight: filtroLinea ? 600 : 400,
              }}
              value={filtroLinea}
              onChange={(e) => setFiltroLinea(e.target.value)}
              title="Filtrar por línea"
            >
              <option value="">Todas las líneas</option>
              {lineas.map((l) => (
                <option key={l.id_linea ?? l.nombre_linea} value={l.nombre_linea}>
                  {l.nombre_linea}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.filters}>
            <button
              type="button"
              className={`${styles.filterChip} ${filtro === 'all' ? styles.filterChipActive : ''}`}
              onClick={() => setFiltro('all')}
            >
              Todas
            </button>
            <button
              type="button"
              className={`${styles.filterChip} ${filtro === 'Completada' ? styles.filterChipActive : ''}`}
              onClick={() => setFiltro('Completada')}
            >
              Completadas
            </button>
            <button
              type="button"
              className={`${styles.filterChip} ${filtro === 'Anulada' ? styles.filterChipActive : ''}`}
              onClick={() => setFiltro('Anulada')}
            >
              Anuladas
            </button>
            {(search || filtroMarca || filtroLinea || filtro !== 'all') && (
              <button
                type="button"
                className={styles.filterChip}
                onClick={() => {
                  setSearch('');
                  setFiltroMarca('');
                  setFiltroLinea('');
                  setFiltro('all');
                }}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#ef4444' }}
                title="Limpiar todos los filtros"
              >
                <X size={12} /> Limpiar
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className={styles.loadingRow}>
            <Loader2 size={18} className={styles.spinner} /> Cargando compras...
          </div>
        ) : filtradas.length === 0 ? (
          <div className={styles.empty}>
            <ShoppingCart size={34} color="var(--color-text-placeholder)" />
            <span className={styles.emptyTitle}>Sin compras</span>
            <span className={styles.emptyText}>Registra la recepción de mercadería.</span>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>N°</th>
                  <th>Fecha</th>
                  <th>Proveedor / Productos</th>
                  <th>Responsable</th>
                  <th className={styles.right}>Total</th>
                  <th className={styles.center}>Estado</th>
                  <th className={styles.right}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((c) => (
                  <tr key={c.id_compra}>
                    <td className={styles.strong}>#{c.id_compra}</td>
                    <td className={styles.muted}>{formatearFechaHora(c.fecha_recepcion)}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.razon_social_proveedor || '—'}</div>
                      {c.nit_proveedor && (
                        <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                          NIT/CI: {c.nit_proveedor}
                        </div>
                      )}
                      {c.detalles && c.detalles.length > 0 && (
                        <div
                          style={{
                            fontSize: 11,
                            color: 'var(--color-text-secondary)',
                            marginTop: 3,
                            maxWidth: 280,
                            lineHeight: 1.3,
                          }}
                          title={c.detalles
                            .map(
                              (d) =>
                                `${d.nombre_producto ?? 'Item'} (${d.cantidad_recibida} ${d.unidad_compra || 'u.'})`,
                            )
                            .join(', ')}
                        >
                          <span style={{ color: 'var(--color-text-muted)', fontWeight: 500 }}>
                            {c.detalles.length} {c.detalles.length === 1 ? 'producto' : 'productos'}:
                          </span>{' '}
                          <span style={{ color: 'var(--color-text-heading)' }}>
                            {c.detalles.slice(0, 2).map((d) => d.nombre_producto ?? 'Item').join(', ')}
                            {c.detalles.length > 2 && ` +${c.detalles.length - 2} más`}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className={styles.muted}>{c.nombre_usuario || '—'}</td>
                    <td className={`${styles.right} ${styles.money}`}>{formatearMoneda(c.total_pagado)}</td>
                    <td className={styles.center}>
                      <span
                        className={`${styles.pill} ${c.estado === 'Anulada' ? styles.pillDanger : styles.pillSuccess}`}
                      >
                        {c.estado}
                      </span>
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <button type="button" className={styles.iconBtn} title="Ver detalle" onClick={() => verDetalle(c)}>
                          <Eye size={15} />
                        </button>
                        {c.id_pedido ? (
                          <button
                            type="button"
                            className={styles.iconBtn}
                            title={`Ver Pedido Asociado (#${c.id_pedido})`}
                            onClick={() => verPedidoAsociado(c.id_pedido!)}
                            style={{ color: '#2563eb' }}
                          >
                            <ClipboardList size={15} />
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={styles.iconBtn}
                            title="Compra directa (sin pedido asociado)"
                            disabled
                            style={{ opacity: 0.3, cursor: 'not-allowed' }}
                          >
                            <ClipboardList size={15} />
                          </button>
                        )}
                        <button type="button" className={styles.iconBtn} title="Editar fecha y comprobante" onClick={() => abrirEditar(c)}>
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                          title="Anular"
                          onClick={() => anular(c)}
                          disabled={c.estado === 'Anulada'}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && (
          <Paginador
            total={filtradas.length}
            pagina={paginaActual}
            onChange={setPagina}
            porPagina={porPagina}
            onPorPaginaChange={(nuevo) => {
              setPorPagina(nuevo);
              setPagina(1);
            }}
            etiqueta="compras"
          />
        )}
      </section>

      <Modal
        open={modalOpen}
        title={editando ? `Editar Compra #${editando.id_compra}` : 'Nueva Compra a Proveedor'}
        onClose={() => setModalOpen(false)}
        width={editando ? 480 : 880}
        footer={
          <>
            <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setModalOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="form-compra" className={`${styles.btn} ${styles.btnPrimary}`} disabled={saving}>
              {saving ? <Loader2 size={16} className={styles.spinner} /> : <Save size={16} />}
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </>
        }
      >
        {editando ? (
          <form id="form-compra" onSubmit={guardar} className={styles.formGrid} noValidate>
            <div className={`${styles.field} ${styles.formGridFull}`}>
              <label className={styles.fieldLabel} htmlFor="compra-fecha-edit">
                Fecha de recepción
              </label>
              <input
                id="compra-fecha-edit"
                className={styles.input}
                type="datetime-local"
                value={form.fecha_recepcion}
                onChange={(e) => setForm((prev) => ({ ...prev, fecha_recepcion: e.target.value }))}
              />
            </div>

            <div className={`${styles.field} ${styles.formGridFull}`}>
              <SelectorComprobante
                urlActual={form.comprobante_url}
                onArchivoSubido={(url) => setForm((prev) => ({ ...prev, comprobante_url: url }))}
                onEliminar={() => setForm((prev) => ({ ...prev, comprobante_url: '' }))}
                carpeta="compras"
                etiqueta="Comprobante / Factura de compra"
              />
            </div>
          </form>
        ) : (
          <form id="form-compra" onSubmit={guardar} className={styles.formGrid} noValidate>
            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="compra-proveedor">
                Proveedor <span className={styles.requiredMark}>*</span>
              </label>
              <select
                id="compra-proveedor"
                className={styles.select}
                value={form.id_proveedor}
                onChange={(e) => cambiarProveedor(e.target.value)}
              >
                <option value="">Seleccionar proveedor</option>
                {proveedores.map((p) => (
                  <option key={p.id_proveedor} value={p.id_proveedor}>
                    {p.razon_social}
                  </option>
                ))}
              </select>
              {proveedorSeleccionado && (
                <div style={{ marginTop: '6px', fontSize: '12px', color: (proveedorSeleccionado.marcas?.length || 0) === 0 ? '#e53e3e' : '#4b5563' }}>
                  {(proveedorSeleccionado.marcas?.length || 0) === 0 ? (
                    <span>⚠️ Este proveedor no tiene marcas asociadas. Configure marcas en el módulo de Proveedores.</span>
                  ) : (
                    <span>
                      <strong>Marcas abastecidas:</strong> {proveedorSeleccionado.marcas.join(', ')} ({productosProveedor.length} productos disponibles)
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="compra-usuario">
                Registrado por <span className={styles.requiredMark}>*</span>
              </label>
              <select
                id="compra-usuario"
                className={styles.select}
                value={form.id_usuario}
                onChange={(e) => setForm((prev) => ({ ...prev, id_usuario: e.target.value }))}
              >
                <option value="">Seleccionar usuario</option>
                {usuarios.map((u) => (
                  <option key={u.id_usuario} value={u.id_usuario}>
                    {u.nombre_completo}
                  </option>
                ))}
              </select>
            </div>

            <div className={`${styles.field} ${styles.formGridFull}`}>
              <label className={styles.fieldLabel} htmlFor="compra-fecha">
                Fecha de recepción
              </label>
              <input
                id="compra-fecha"
                className={styles.input}
                type="datetime-local"
                value={form.fecha_recepcion}
                onChange={(e) => setForm((prev) => ({ ...prev, fecha_recepcion: e.target.value }))}
              />
            </div>

            <div className={`${styles.field} ${styles.formGridFull}`}>
              <SelectorComprobante
                urlActual={form.comprobante_url}
                onArchivoSubido={(url) => setForm((prev) => ({ ...prev, comprobante_url: url }))}
                onEliminar={() => setForm((prev) => ({ ...prev, comprobante_url: '' }))}
                carpeta="compras"
                etiqueta="Comprobante / Factura de compra (PDF o imagen)"
              />
            </div>

            <div className={`${styles.field} ${styles.formGridFull}`}>
              <div className={styles.linesHeader}>
                <span className={styles.linesTitle}>
                  <PackageCheck size={15} /> Productos recibidos
                </span>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}
                  onClick={agregarLinea}
                  disabled={!form.id_proveedor}
                  title={!form.id_proveedor ? 'Selecciona un proveedor primero' : 'Agregar producto'}
                >
                  <Plus size={14} /> Agregar
                </button>
              </div>

              <div className={cStyles.lineRowCompraHead}>
                <span>Producto</span>
                <span>Cant.</span>
                <span>Unidad</span>
                <span>u./paq.</span>
                <span>Costo unit. (u.)</span>
                <span>Subtotal</span>
                <span />
              </div>

              {form.detalles.map((linea, index) => {
                const prodActual = productos.find((p) => String(p.id_producto) === linea.id_producto);
                const unidadesOpcionalesProd = (prodActual?.unidades || []).filter((u) => {
                  const n = u.nombre_unidad.trim().toLowerCase();
                  return n !== 'unidad' && n !== 'media docena' && n !== 'docena';
                });
                const esPersonalizada =
                  linea.unidad_compra.trim() !== '' &&
                  !esUnidadFijaCompra(linea.unidad_compra) &&
                  !unidadesOpcionalesProd.some(
                    (u) => u.nombre_unidad.trim().toLowerCase() === linea.unidad_compra.trim().toLowerCase(),
                  );
                const unidadBloqueada = esUnidadFijaCompra(linea.unidad_compra);
                const totalUnidadesSueltas =
                  (Number(linea.cantidad_recibida) || 0) * Math.max(1, Number(linea.factor_conversion) || 1);
                const subtotal =
                  totalUnidadesSueltas * (Number(linea.precio_costo_unitario) || 0);

                return (
                  <div key={index} className={cStyles.lineRowCompra}>
                    <div className={`${cStyles.fieldCell} ${cStyles.productoCell}`}>
                      <span className={cStyles.mobileLabel}>Producto</span>
                      <select
                        className={styles.select}
                        value={linea.id_producto}
                        onChange={(e) => {
                          const id = e.target.value;
                          const prod = productos.find((p) => String(p.id_producto) === id);
                          const factor = obtenerFactorUnidadCompra(prod, linea.unidad_compra);
                          actualizarLinea(index, {
                            id_producto: id,
                            factor_conversion: String(factor),
                            precio_costo_unitario:
                              prod && (!linea.precio_costo_unitario || linea.precio_costo_unitario === '0')
                                ? String(Number(prod.precio_compra) > 0 ? prod.precio_compra : prod.precio)
                                : linea.precio_costo_unitario,
                          });
                        }}
                        disabled={!form.id_proveedor}
                      >
                        <option value="">
                          {!form.id_proveedor
                            ? '— Selecciona un proveedor primero —'
                            : productosProveedor.length === 0
                            ? '— Proveedor sin productos asociados —'
                            : 'Seleccionar producto'}
                        </option>
                        {productosProveedor.map((p) => (
                          <option key={p.id_producto} value={p.id_producto}>
                            {p.nombre_producto}
                            {p.nombre_marca ? ` (Marca: ${p.nombre_marca})` : ''}
                            {p.nombre_linea ? ` [${p.nombre_linea}]` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className={cStyles.fieldCell}>
                      <span className={cStyles.mobileLabel}>Cantidad</span>
                      <input
                        className={styles.input}
                        type="number"
                        min="1"
                        value={linea.cantidad_recibida}
                        onChange={(e) => actualizarLinea(index, { cantidad_recibida: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'e' || e.key === 'E' || e.key === '+') e.preventDefault();
                        }}
                      />
                    </div>
                    <div className={cStyles.fieldCell}>
                      <span className={cStyles.mobileLabel}>Unidad / Presentación</span>
                      <select
                        className={styles.select}
                        value={linea.unidad_compra}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '__NUEVA__') {
                            if (!prodActual) {
                              showToast('Selecciona un producto primero para gestionar sus unidades.', 'error');
                              return;
                            }
                            setUnidadesModalLinea({ index, producto: prodActual });
                            return;
                          }
                          const factor = obtenerFactorUnidadCompra(prodActual, val);
                          actualizarLinea(index, {
                            unidad_compra: val,
                            factor_conversion: String(factor),
                          });
                        }}
                      >
                        <optgroup label="Unidades Base (Fijas - No editables)">
                          <option value="Unidad">Unidad (1 u.)</option>
                          <option value="Media Docena">Media Docena (6 u.)</option>
                          <option value="Docena">Docena (12 u.)</option>
                        </optgroup>
                        {unidadesOpcionalesProd.length > 0 && (
                          <optgroup label="Presentaciones del Producto">
                            {unidadesOpcionalesProd.map((u) => (
                              <option key={u.nombre_unidad} value={u.nombre_unidad}>
                                {u.nombre_unidad} ({u.cantidad_unidades} u.)
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {esPersonalizada && (
                          <optgroup label="Personalizada">
                            <option value={linea.unidad_compra}>{linea.unidad_compra}</option>
                          </optgroup>
                        )}
                        <option value="__NUEVA__">+ Gestionar / nueva unidad...</option>
                      </select>
                    </div>
                    <div className={cStyles.fieldCell}>
                      <span className={cStyles.mobileLabel}>u. por presentación</span>
                      <input
                        className={styles.input}
                        type="number"
                        min="1"
                        step="1"
                        value={linea.factor_conversion}
                        disabled={unidadBloqueada}
                        style={{
                          backgroundColor: unidadBloqueada ? '#f1f5f9' : '#ffffff',
                          color: unidadBloqueada ? '#64748b' : '#0f172a',
                          fontWeight: unidadBloqueada ? 600 : 400,
                        }}
                        title={
                          unidadBloqueada
                            ? `🔒 ${linea.unidad_compra} es unidad base fija (${linea.factor_conversion} u.)`
                            : `Unidades por 1 ${linea.unidad_compra} (Ingresarán ${totalUnidadesSueltas} u. al stock)`
                        }
                        onChange={(e) => actualizarLinea(index, { factor_conversion: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'e' || e.key === 'E' || e.key === '+' || e.key === '.')
                            e.preventDefault();
                        }}
                      />
                    </div>
                    <div className={cStyles.fieldCell}>
                      <span className={cStyles.mobileLabel}>Costo unit. (u.)</span>
                      <input
                        className={styles.input}
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        value={linea.precio_costo_unitario}
                        title="Costo por unidad suelta"
                        onChange={(e) => actualizarLinea(index, { precio_costo_unitario: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'e' || e.key === 'E' || e.key === '+') e.preventDefault();
                        }}
                      />
                    </div>
                    <div className={cStyles.subtotalCell}>
                      <span className={cStyles.mobileLabel}>Subtotal</span>
                      <span className={styles.money} title={`Ingresarán ${totalUnidadesSueltas} u. sueltas al stock`}>
                        {formatearMoneda(subtotal)}
                        {Number(linea.factor_conversion) > 1 && (
                          <div style={{ fontSize: 10.5, color: 'var(--color-text-secondary)', fontWeight: 500 }}>
                            +{totalUnidadesSueltas} u.
                          </div>
                        )}
                      </span>
                    </div>
                    <div className={cStyles.removeBtnCell}>
                      <button
                        type="button"
                        className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                        onClick={() => quitarLinea(index)}
                        title="Quitar"
                        disabled={form.detalles.length === 1}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}

              <div className={styles.lineTotal}>
                <span className={styles.lineTotalLabel}>Total estimado</span>
                {formatearMoneda(totalEstimado)}
              </div>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={detalle !== null}
        title={`Detalle de Compra #${detalle?.id_compra ?? ''}`}
        onClose={() => setDetalle(null)}
        width={680}
      >
        {detalle && (
          <>
            <div className={styles.detailGrid}>
              <div className={styles.detailItem}>
                <span className={styles.detailItemLabel}>Fecha</span>
                <span className={styles.detailItemValue}>{formatearFechaHora(detalle.fecha_recepcion)}</span>
              </div>
              <div className={styles.detailItem}>
                <span className={styles.detailItemLabel}>Proveedor</span>
                <span className={styles.detailItemValue}>{detalle.razon_social_proveedor || '—'}</span>
              </div>
              <div className={styles.detailItem}>
                <span className={styles.detailItemLabel}>Responsable</span>
                <span className={styles.detailItemValue}>{detalle.nombre_usuario || '—'}</span>
              </div>
              <div className={styles.detailItem}>
                <span className={styles.detailItemLabel}>Estado</span>
                <span className={styles.detailItemValue}>{detalle.estado}</span>
              </div>
              <div className={styles.detailItem}>
                <span className={styles.detailItemLabel}>Pedido asociado</span>
                <span className={styles.detailItemValue}>
                  {detalle.id_pedido ? (
                    <button
                      type="button"
                      className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}
                      style={{ padding: '2px 8px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#2563eb' }}
                      onClick={() => verPedidoAsociado(detalle.id_pedido!)}
                    >
                      <ClipboardList size={13} /> Ver Pedido #{detalle.id_pedido}
                    </button>
                  ) : (
                    <span className={styles.muted}>Compra directa</span>
                  )}
                </span>
              </div>
              <div className={styles.detailItem}>
                <span className={styles.detailItemLabel}>Comprobante adjunto</span>
                <span className={styles.detailItemValue}>
                  {detalle.comprobante_url ? (
                    <a
                      href={detalle.comprobante_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}
                      style={{ padding: '2px 8px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#2563eb' }}
                    >
                      <ExternalLink size={13} /> Abrir comprobante
                    </a>
                  ) : (
                    <span className={styles.muted}>Sin archivo adjunto</span>
                  )}
                </span>
              </div>
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th className={styles.center}>Cantidad</th>
                    <th className={styles.center}>Unidad</th>
                    <th className={styles.right}>Costo</th>
                    <th className={styles.right}>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {(detalle.detalles ?? []).map((d, i) => {
                    const factor = Math.max(1, Number(d.factor_conversion ?? 1));
                    const unidadesTotales = Number(d.unidades_totales ?? d.cantidad_recibida * factor);
                    return (
                      <tr key={d.id_detalle_compra ?? i}>
                        <td className={styles.strong}>
                          <div>{d.nombre_producto || `Producto #${d.id_producto}`}</div>
                          {(d.nombre_marca || d.nombre_linea || d.codigo_barras) && (
                            <div style={{ fontSize: 11, color: 'var(--color-text-muted)', fontWeight: 400, marginTop: 2 }}>
                              {[d.codigo_barras ? `Cód: ${d.codigo_barras}` : null, d.nombre_marca, d.nombre_linea]
                                .filter(Boolean)
                                .join(' • ')}
                            </div>
                          )}
                        </td>
                        <td className={styles.center}>{d.cantidad_recibida}</td>
                        <td className={styles.center}>
                          <span className={`${styles.pill} ${styles.pillNeutral}`}>
                            {d.unidad_compra || 'Unidad'}
                          </span>
                          {factor > 1 && (
                            <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 2 }}>
                              {unidadesTotales} u. sueltas
                            </div>
                          )}
                        </td>
                        <td className={`${styles.right} ${styles.money}`}>
                          {formatearMoneda(d.precio_costo_unitario)}
                        </td>
                        <td className={`${styles.right} ${styles.money}`}>{formatearMoneda(d.subtotal)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className={styles.lineTotal}>
              <span className={styles.lineTotalLabel}>Total pagado</span>
              {formatearMoneda(detalle.total_pagado)}
            </div>
          </>
        )}
      </Modal>

      <Modal
        open={pedidoAsociado !== null}
        title={`Pedido de Abastecimiento Asociado #${pedidoAsociado?.id_pedido ?? ''}`}
        onClose={() => setPedidoAsociado(null)}
        width={720}
      >
        {pedidoAsociado && (
          <>
            <div className={styles.detailGrid}>
              <div className={styles.detailItem}>
                <span className={styles.detailItemLabel}>Fecha del Pedido</span>
                <span className={styles.detailItemValue}>{formatearFechaHora(pedidoAsociado.fecha_pedido)}</span>
              </div>
              <div className={styles.detailItem}>
                <span className={styles.detailItemLabel}>Proveedor</span>
                <span className={styles.detailItemValue}>{pedidoAsociado.razon_social_proveedor || '—'}</span>
              </div>
              <div className={styles.detailItem}>
                <span className={styles.detailItemLabel}>Solicitado por</span>
                <span className={styles.detailItemValue}>{pedidoAsociado.nombre_usuario || '—'}</span>
              </div>
              <div className={styles.detailItem}>
                <span className={styles.detailItemLabel}>Estado del Pedido</span>
                <span className={styles.detailItemValue}>
                  <span
                    className={`${styles.pill} ${
                      pedidoAsociado.estado_pedido === 'Recibido'
                        ? styles.pillSuccess
                        : pedidoAsociado.estado_pedido === 'Parcial'
                        ? styles.pillWarning
                        : styles.pillInfo
                    }`}
                  >
                    {pedidoAsociado.estado_pedido}
                  </span>
                </span>
              </div>
              {pedidoAsociado.fecha_entrega_estimada && (
                <div className={styles.detailItem}>
                  <span className={styles.detailItemLabel}>Entrega pactada</span>
                  <span className={styles.detailItemValue}>{pedidoAsociado.fecha_entrega_estimada}</span>
                </div>
              )}
              {pedidoAsociado.comprobante_url && (
                <div className={styles.detailItem}>
                  <span className={styles.detailItemLabel}>Comprobante / Cotización</span>
                  <span className={styles.detailItemValue}>
                    <a
                      href={pedidoAsociado.comprobante_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}
                      style={{ padding: '2px 8px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#2563eb' }}
                    >
                      <ExternalLink size={13} /> Ver archivo adjunto
                    </a>
                  </span>
                </div>
              )}
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th className={styles.center}>Solicitado</th>
                    <th>Unidad</th>
                    <th className={styles.right}>Costo Unit.</th>
                    <th className={styles.right}>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {(pedidoAsociado.detalles ?? []).map((d, i) => (
                    <tr key={d.id_detalle_pedido ?? i}>
                      <td className={styles.strong}>{d.nombre_producto || `Producto #${d.id_producto}`}</td>
                      <td className={styles.center}>{d.cantidad_solicitada}</td>
                      <td>{d.unidad_venta}</td>
                      <td className={`${styles.right} ${styles.money}`}>{formatearMoneda(d.precio_unitario_compra)}</td>
                      <td className={`${styles.right} ${styles.money}`}>{formatearMoneda(d.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.lineTotal}>
              <span className={styles.lineTotalLabel}>Total pedido</span>
              {formatearMoneda(pedidoAsociado.total_pedido)}
            </div>
          </>
        )}
      </Modal>
      <ProductoUnidadesModal
        open={unidadesModalLinea !== null}
        producto={unidadesModalLinea?.producto ?? null}
        onClose={() => setUnidadesModalLinea(null)}
        onGuardado={(productoActualizado, ultimaUnidad) => {
          setProductos((prev) =>
            prev.map((p) =>
              p.id_producto === productoActualizado.id_producto ? productoActualizado : p,
            ),
          );
          if (unidadesModalLinea && ultimaUnidad) {
            actualizarLinea(unidadesModalLinea.index, {
              unidad_compra: ultimaUnidad.nombre_unidad,
              factor_conversion: ultimaUnidad.cantidad_unidades,
            });
          }
          showToast('Unidades del producto actualizadas.');
        }}
        onError={(mensaje) => showToast(mensaje, 'error')}
      />
    </main>
  );
};

export default ComprasProveedor;
