import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutGrid,
  List,
  Loader2,
  Plus,
  Receipt,
  ScanBarcode,
  Search,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import styles from '../../styles/crud.module.css';
import vStyles from './Ventas.module.css';
import { Toast } from '../../components/Toast/Toast';
import { Paginador } from '../../components/Paginador/Paginador';
import { useToast } from '../../hooks/useToast';
import {
  EstadoPagoVenta,
  Venta,
  ventasService,
} from '../../services/ventas.service';
import { Producto, productosService } from '../../services/productos.service';
import { Cliente, clientesService } from '../../services/clientes.service';
import { Usuario, usuariosService } from '../../services/usuarios.service';
import { useContextoAuth } from '../../context/ContextoAuth';
import { formatearMoneda } from '../../utils/formato';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { VentaFormModal } from './VentaFormModal';
import { VentaDetalleModal } from './VentaDetalleModal';
import { VentaAnularModal } from './VentaAnularModal';
import { VentasListado } from './VentasListado';

const ESTADOS: EstadoPagoVenta[] = ['Pagado', 'Pendiente', 'Anulado'];

type FiltroEstado = 'all' | EstadoPagoVenta;

const POR_PAGINA_INICIAL = 5;

export const Ventas: React.FC = () => {
  const { toast, showToast, closeToast } = useToast();
  const { usuario: usuarioAuth, esAdmin } = useContextoAuth();

  const [ventas, setVentas] = useState<Venta[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [abrirConEscaner, setAbrirConEscaner] = useState(false);
  const [editando, setEditando] = useState<Venta | null>(null);
  const [detalle, setDetalle] = useState<Venta | null>(null);
  const [ventaAAnular, setVentaAAnular] = useState<Venta | null>(null);

  const [search, setSearch] = useState('');
  const [filtro, setFiltro] = useState<FiltroEstado>('all');
  const [filtroVendedor, setFiltroVendedor] = useState<string>('all');
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(POR_PAGINA_INICIAL);
  const [vistaModo, setVistaModo] = useState<'cards' | 'table'>('cards');

  // En celulares se fuerza la vista de tarjetas automáticamente.
  const esCelular = useMediaQuery('(max-width: 768px)');
  const vistaModoEfectivo: 'cards' | 'table' = esCelular ? 'cards' : vistaModo;

  const cargar = async () => {
    setLoading(true);
    try {
      const [ventasData, productosData, clientesData, usuariosData] =
        await Promise.all([
          ventasService.getAll(),
          productosService.getAll(false),
          clientesService.getAll(),
          usuariosService.getAll(),
        ]);
      setVentas(ventasData || []);
      setProductos(productosData || []);
      setClientes(clientesData || []);
      setUsuarios(usuariosData || []);
    } catch (error) {
      console.error(error);
      showToast('No se pudieron cargar las ventas.', 'error');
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
  }, [search, filtro, filtroVendedor]);

  const abrirCrear = () => {
    setEditando(null);
    setAbrirConEscaner(false);
    setModalOpen(true);
  };

  const iniciarEscaneo = () => {
    setEditando(null);
    setAbrirConEscaner(true);
    setModalOpen(true);
  };

  const abrirEditar = (venta: Venta) => {
    setEditando(venta);
    setAbrirConEscaner(false);
    setModalOpen(true);
  };

  const cerrarModalForm = () => {
    setModalOpen(false);
    setAbrirConEscaner(false);
    setEditando(null);
  };

  const handleVentaGuardada = async (mensaje: string, ventaCreada?: Venta) => {
    showToast(mensaje);
    cerrarModalForm();
    if (ventaCreada) {
      setDetalle(ventaCreada);
    }
    await cargar();
  };

  const verDetalle = async (venta: Venta) => {
    if (venta.id_venta == null) return;
    try {
      const completa = await ventasService.getOne(venta.id_venta);
      setDetalle(completa);
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : 'No se pudo cargar el detalle.',
        'error',
      );
    }
  };

  const anular = (venta: Venta) => {
    if (venta.id_venta == null) return;
    setVentaAAnular(venta);
  };

  const handleVentaAnulada = async (mensaje: string) => {
    showToast(mensaje);
    setVentaAAnular(null);
    await cargar();
  };

  const filtradas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ventas.filter((v) => {
      const coincide =
        !q ||
        (v.nombre_cliente ?? '').toLowerCase().includes(q) ||
        (v.nombre_usuario ?? '').toLowerCase().includes(q) ||
        String(v.id_venta ?? '').includes(q);
      const porEstado = filtro === 'all' ? true : v.estado_pago === filtro;
      const porVendedor =
        filtroVendedor === 'all'
          ? true
          : String(v.id_usuario) === filtroVendedor;
      return coincide && porEstado && porVendedor;
    });
  }, [ventas, search, filtro, filtroVendedor]);

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / porPagina));
  const paginaActual = Math.min(pagina, totalPaginas);
  const visibles = filtradas.slice(
    (paginaActual - 1) * porPagina,
    paginaActual * porPagina,
  );

  const totalRecaudado = ventas
    .filter((v) => v.estado_pago !== 'Anulado')
    .reduce((acc, v) => acc + Number(v.monto_total), 0);
  const totalPendientes = ventas.filter(
    (v) => v.estado_pago === 'Pendiente',
  ).length;
  const totalEfectivo = ventas
    .filter((v) => v.estado_pago !== 'Anulado' && v.metodo_pago === 'Efectivo')
    .reduce((acc, v) => acc + Number(v.monto_total), 0);

  return (
    <main className={styles.scrollArea}>
      <Toast toast={toast} onClose={closeToast} />

      <div className={styles.pageHeader}>
        <div className={styles.pageTitleGroup}>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>Ventas en Mostrador</h1>
            <span className={styles.badge}>
              <ShoppingBag size={14} /> Punto de venta
            </span>
          </div>
          <p className={styles.subtitle}>
            Registro de ventas con descuento automático de stock, control de
            pagos y comprobantes.
          </p>
        </div>
        <div className={vStyles.headerActionsResponsive}>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnGhost} ${vStyles.headerBtn}`}
            onClick={iniciarEscaneo}
            title="Escanear producto con cámara para venta"
          >
            <ScanBarcode size={16} /> Escanear para Venta
          </button>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary} ${vStyles.headerBtn}`}
            onClick={abrirCrear}
          >
            <Plus size={16} /> Nueva Venta
          </button>
        </div>
      </div>

      <section className={vStyles.kpiGridResponsive}>
        <div className={styles.kpiCard}>
          <div className={`${styles.kpiIcon} ${styles.accentOrange}`}>
            <Receipt size={22} />
          </div>
          <div className={styles.kpiContent}>
            <span className={styles.kpiLabel}>Ventas Registradas</span>
            <span className={styles.kpiValue}>{ventas.length}</span>
            <span className={styles.kpiSubtext}>
              {totalPendientes} pendientes de pago
            </span>
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={`${styles.kpiIcon} ${styles.accentGreen}`}>
            <TrendingUp size={22} />
          </div>
          <div className={styles.kpiContent}>
            <span className={styles.kpiLabel}>Total Recaudado</span>
            <span className={styles.kpiValue}>
              {formatearMoneda(totalRecaudado)}
            </span>
            <span className={styles.kpiSubtext}>Excluye ventas anuladas</span>
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={`${styles.kpiIcon} ${styles.accentBlue}`}>
            <Wallet size={22} />
          </div>
          <div className={styles.kpiContent}>
            <span className={styles.kpiLabel}>Cobrado en Efectivo</span>
            <span className={styles.kpiValue}>
              {formatearMoneda(totalEfectivo)}
            </span>
            <span className={styles.kpiSubtext}>Arqueo de caja</span>
          </div>
        </div>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>
            <Receipt size={17} /> Historial de Ventas
            <span className={styles.countBadge}>{filtradas.length}</span>
          </h2>
        </div>

        <div className={vStyles.toolbarResponsive}>
          <div className={vStyles.searchBoxResponsive}>
            <Search size={15} color="var(--color-text-placeholder)" />
            <input
              type="text"
              placeholder="Buscar por cliente, vendedor o N° de venta..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {esAdmin && (
            <select
              className={`${styles.select} ${vStyles.selectVendedorResponsive}`}
              value={filtroVendedor}
              onChange={(e) => setFiltroVendedor(e.target.value)}
              aria-label="Filtrar ventas por vendedor"
            >
              <option value="all">Todos los vendedores</option>
              {usuarios
                .filter((u) => u.rol !== 'SUPER_ADMIN')
                .map((u) => (
                  <option key={u.id_usuario} value={String(u.id_usuario)}>
                    {u.nombre_completo}
                  </option>
                ))}
            </select>
          )}
          <div className={vStyles.filtersResponsive}>
            <button
              type="button"
              className={`${styles.filterChip} ${filtro === 'all' ? styles.filterChipActive : ''}`}
              onClick={() => setFiltro('all')}
            >
              Todas
            </button>
            {ESTADOS.map((estado) => (
              <button
                key={estado}
                type="button"
                className={`${styles.filterChip} ${filtro === estado ? styles.filterChipActive : ''}`}
                onClick={() => setFiltro(estado)}
              >
                {estado}
              </button>
            ))}
          </div>

          {!esCelular && (
            <div className={vStyles.viewSwitcher}>
              <button
                type="button"
                className={`${vStyles.viewSwitchBtn} ${vistaModo === 'cards' ? vStyles.viewSwitchBtnActive : ''}`}
                onClick={() => setVistaModo('cards')}
                title="Ver en formato Tarjetas"
              >
                <LayoutGrid size={15} /> Tarjetas
              </button>
              <button
                type="button"
                className={`${vStyles.viewSwitchBtn} ${vistaModo === 'table' ? vStyles.viewSwitchBtnActive : ''}`}
                onClick={() => setVistaModo('table')}
                title="Ver en formato Tabla"
              >
                <List size={15} /> Tabla
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className={styles.loadingRow}>
            <Loader2 size={18} className={styles.spinner} /> Cargando ventas...
          </div>
        ) : filtradas.length === 0 ? (
          <div className={styles.empty}>
            <ShoppingBag size={34} color="var(--color-text-placeholder)" />
            <span className={styles.emptyTitle}>Sin ventas</span>
            <span className={styles.emptyText}>
              Registra la primera venta del día.
            </span>
          </div>
        ) : (
          <VentasListado
            ventas={visibles}
            vistaModo={vistaModoEfectivo}
            esAdmin={esAdmin}
            onVerDetalle={verDetalle}
            onEditar={abrirEditar}
            onAnular={anular}
          />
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
            etiqueta="ventas"
          />
        )}
      </section>

      <VentaFormModal
        open={modalOpen}
        editando={editando}
        abrirEscanerAlAbrir={abrirConEscaner}
        productos={productos}
        clientes={clientes}
        usuarios={usuarios}
        usuarioAuthId={usuarioAuth?.id_usuario}
        esAdmin={esAdmin}
        onClose={cerrarModalForm}
        onGuardado={handleVentaGuardada}
        onInfo={(mensaje) => showToast(mensaje)}
        onError={(mensaje) => showToast(mensaje, 'error')}
      />

      <VentaDetalleModal
        detalle={detalle}
        onClose={() => setDetalle(null)}
        onInfo={(mensaje) => showToast(mensaje)}
        onError={(mensaje) => showToast(mensaje, 'error')}
      />

      <VentaAnularModal
        venta={ventaAAnular}
        usuarioAuthId={usuarioAuth?.id_usuario}
        onClose={() => setVentaAAnular(null)}
        onAnulada={handleVentaAnulada}
        onError={(mensaje) => showToast(mensaje, 'error')}
      />
    </main>
  );
};

export default Ventas;
