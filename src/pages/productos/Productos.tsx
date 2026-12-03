import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  DollarSign,
  Layers,
  Loader2,
  Package,
  Plus,
  Search,
} from 'lucide-react';
import styles from '../../styles/crud.module.css';
import { Toast } from '../../components/Toast/Toast';
import { Paginador } from '../../components/Paginador/Paginador';
import { AjusteStockModal } from '../../components/AjusteStockModal/AjusteStockModal';
import { useToast } from '../../hooks/useToast';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useContextoAuth } from '../../context/ContextoAuth';
import { Producto, productosService } from '../../services/productos.service';
import {
  LineaProducto,
  Marca,
  proveedoresService,
} from '../../services/proveedores.service';
import { formatearMoneda } from '../../utils/formato';
import { ProductoFormModal } from './ProductoFormModal';
import { ProductoMovimientosModal } from './ProductoMovimientosModal';
import { ProductosTabla } from './ProductosTabla';

type FiltroEstado = 'all' | 'active' | 'inactive' | 'low';

const POR_PAGINA_INICIAL = 5;

export const Productos: React.FC = () => {
  const { toast, showToast, closeToast } = useToast();
  const { usuario: usuarioAuth } = useContextoAuth();
  const esCelular = useMediaQuery('(max-width: 768px)');

  const [productos, setProductos] = useState<Producto[]>([]);
  const [marcas, setMarcas] = useState<Marca[]>([]);
  const [lineas, setLineas] = useState<LineaProducto[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editando, setEditando] = useState<Producto | null>(null);
  const [productoAjuste, setProductoAjuste] = useState<Producto | null>(null);
  const [productoHistorial, setProductoHistorial] = useState<Producto | null>(
    null,
  );

  const [search, setSearch] = useState('');
  const [filtro, setFiltro] = useState<FiltroEstado>('all');
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(POR_PAGINA_INICIAL);

  const cargar = async () => {
    setLoading(true);
    try {
      const [prods, marcasData, lineasData] = await Promise.all([
        productosService.getAll(true),
        proveedoresService.getMarcas(),
        proveedoresService.getLineasProducto(),
      ]);
      setProductos(prods || []);
      setMarcas(marcasData || []);
      setLineas(lineasData || []);
    } catch (error) {
      console.error(error);
      showToast('No se pudieron cargar los productos.', 'error');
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
  }, [search, filtro]);

  const abrirCrear = () => {
    setEditando(null);
    setModalOpen(true);
  };

  const abrirEditar = (producto: Producto) => {
    setEditando(producto);
    setModalOpen(true);
  };

  const cerrarModalForm = () => {
    setModalOpen(false);
    setEditando(null);
  };

  const handleProductoGuardado = async (mensaje: string) => {
    showToast(mensaje);
    cerrarModalForm();
    await cargar();
  };

  const eliminar = async (producto: Producto) => {
    if (producto.id_producto == null) return;
    if (!window.confirm(`¿Desactivar el producto "${producto.nombre_producto}"?`)) {
      return;
    }
    try {
      await productosService.remove(producto.id_producto);
      showToast('Producto desactivado.');
      await cargar();
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Error al desactivar.',
        'error',
      );
    }
  };

  const alGuardarStock = (actualizado: Producto) => {
    setProductos((prev) =>
      prev.map((p) =>
        p.id_producto === actualizado.id_producto
          ? { ...p, ...actualizado }
          : p,
      ),
    );
    setProductoAjuste(null);
    showToast('Stock actualizado y movimiento registrado.');
  };

  const filtrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    return productos.filter((p) => {
      const coincide =
        !q ||
        p.nombre_producto.toLowerCase().includes(q) ||
        (p.codigo_barras ?? '').toLowerCase().includes(q) ||
        (p.nombre_marca ?? '').toLowerCase().includes(q) ||
        (p.nombre_linea ?? '').toLowerCase().includes(q);

      const bajoStock = Number(p.stock_actual) <= Number(p.stock_minimo);
      const porEstado =
        filtro === 'all'
          ? true
          : filtro === 'active'
            ? p.estado
            : filtro === 'inactive'
              ? !p.estado
              : bajoStock;

      return coincide && porEstado;
    });
  }, [productos, search, filtro]);

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
  const paginaActual = Math.min(pagina, totalPaginas);
  const visibles = filtrados.slice(
    (paginaActual - 1) * porPagina,
    paginaActual * porPagina,
  );

  const totalActivos = productos.filter((p) => p.estado).length;
  const totalBajoStock = productos.filter(
    (p) => p.estado && Number(p.stock_actual) <= Number(p.stock_minimo),
  ).length;
  const valorStock = productos.reduce(
    (acc, p) => acc + Number(p.precio) * Number(p.stock_actual),
    0,
  );

  return (
    <main className={styles.scrollArea}>
      <Toast toast={toast} onClose={closeToast} />

      <div className={styles.pageHeader}>
        <div className={styles.pageTitleGroup}>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>Almacén &amp; Stock</h1>
            <span className={styles.badge}>
              <Package size={14} /> Catálogo de productos
            </span>
          </div>
          <p className={styles.subtitle}>
            Alta, edición y control del Stock. Administra precios y existencias.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={abrirCrear}
          >
            <Plus size={16} /> Nuevo Producto
          </button>
        </div>
      </div>

      <section className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={`${styles.kpiIcon} ${styles.accentOrange}`}>
            <Package size={22} />
          </div>
          <div className={styles.kpiContent}>
            <span className={styles.kpiLabel}>Productos Totales</span>
            <span className={styles.kpiValue}>{productos.length}</span>
            <span className={styles.kpiSubtext}>{totalActivos} activos</span>
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={`${styles.kpiIcon} ${styles.accentOrange}`}>
            <AlertTriangle size={22} />
          </div>
          <div className={styles.kpiContent}>
            <span className={styles.kpiLabel}>Bajo Stock</span>
            <span className={styles.kpiValue}>{totalBajoStock}</span>
            <span className={styles.kpiSubtext}>Requieren reposición</span>
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={`${styles.kpiIcon} ${styles.accentGreen}`}>
            <DollarSign size={22} />
          </div>
          <div className={styles.kpiContent}>
            <span className={styles.kpiLabel}>Valor del Stock</span>
            <span className={styles.kpiValue}>
              {formatearMoneda(valorStock)}
            </span>
            <span className={styles.kpiSubtext}>Precio de venta × stock</span>
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={`${styles.kpiIcon} ${styles.accentPurple}`}>
            <Layers size={22} />
          </div>
          <div className={styles.kpiContent}>
            <span className={styles.kpiLabel}>Marcas / Líneas</span>
            <span className={styles.kpiValue}>
              {marcas.length} / {lineas.length}
            </span>
            <span className={styles.kpiSubtext}>Catálogo registrado</span>
          </div>
        </div>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>
            <Boxes size={17} /> Listado de Productos
            <span className={styles.countBadge}>{filtrados.length}</span>
          </h2>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.searchBox}>
            <Search size={15} color="var(--color-text-placeholder)" />
            <input
              type="text"
              placeholder="Buscar por nombre, código, marca o línea..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className={styles.filters}>
            <button
              type="button"
              className={`${styles.filterChip} ${filtro === 'all' ? styles.filterChipActive : ''}`}
              onClick={() => setFiltro('all')}
            >
              Todos
            </button>
            <button
              type="button"
              className={`${styles.filterChip} ${filtro === 'active' ? styles.filterChipActive : ''}`}
              onClick={() => setFiltro('active')}
            >
              Activos
            </button>
            <button
              type="button"
              className={`${styles.filterChip} ${filtro === 'inactive' ? styles.filterChipActive : ''}`}
              onClick={() => setFiltro('inactive')}
            >
              Inactivos
            </button>
            <button
              type="button"
              className={`${styles.filterChip} ${filtro === 'low' ? styles.filterChipActive : ''}`}
              onClick={() => setFiltro('low')}
            >
              Bajo stock
            </button>
          </div>
        </div>

        {loading ? (
          <div className={styles.loadingRow}>
            <Loader2 size={18} className={styles.spinner} /> Cargando
            productos...
          </div>
        ) : filtrados.length === 0 ? (
          <div className={styles.empty}>
            <Package size={34} color="var(--color-text-placeholder)" />
            <span className={styles.emptyTitle}>Sin productos</span>
            <span className={styles.emptyText}>
              Registra tu primer producto o ajusta la búsqueda.
            </span>
          </div>
        ) : (
          <ProductosTabla
            productos={visibles}
            esCelular={esCelular}
            onAjustarStock={setProductoAjuste}
            onVerMovimientos={setProductoHistorial}
            onEditar={abrirEditar}
            onDesactivar={eliminar}
          />
        )}

        {!loading && (
          <Paginador
            total={filtrados.length}
            pagina={paginaActual}
            onChange={setPagina}
            porPagina={porPagina}
            onPorPaginaChange={(nuevo) => {
              setPorPagina(nuevo);
              setPagina(1);
            }}
            etiqueta="productos"
          />
        )}
      </section>

      <ProductoFormModal
        open={modalOpen}
        editando={editando}
        productosExistentes={productos}
        marcas={marcas}
        lineas={lineas}
        onClose={cerrarModalForm}
        onGuardado={handleProductoGuardado}
        onInfo={(mensaje) => showToast(mensaje)}
        onError={(mensaje) => showToast(mensaje, 'error')}
      />

      <AjusteStockModal
        producto={productoAjuste}
        usuarioId={usuarioAuth?.id_usuario}
        onClose={() => setProductoAjuste(null)}
        onGuardado={alGuardarStock}
      />

      <ProductoMovimientosModal
        producto={productoHistorial}
        onClose={() => setProductoHistorial(null)}
        onError={(mensaje) => showToast(mensaje, 'error')}
      />
    </main>
  );
};

export default Productos;
