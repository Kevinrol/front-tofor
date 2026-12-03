import { api } from './api';

export interface ProductoUnidad {
  id_unidad_producto?: number;
  id_producto?: number;
  nombre_unidad: string;
  cantidad_unidades: number;
  es_editable: boolean;
}

export interface ProductoUnidadInput {
  nombre_unidad: string;
  cantidad_unidades: number;
}

export interface Producto {
  id_producto?: number;
  codigo_barras?: string | null;
  nombre_producto: string;
  id_marca?: number | null;
  id_linea?: number | null;
  precio: number;
  precio_compra?: number;
  stock_actual: number;
  stock_minimo: number;
  estado: boolean;
  nombre_marca?: string | null;
  nombre_linea?: string | null;
  unidades?: ProductoUnidad[];
}

export interface ProductoPayload {
  codigo_barras?: string;
  nombre_producto: string;
  id_marca?: number;
  id_linea?: number;
  precio: number;
  precio_compra?: number;
  stock_actual?: number;
  stock_minimo?: number;
  estado?: boolean;
  unidades?: ProductoUnidadInput[];
}

export type TipoAjusteStock = 'ENTRADA' | 'SALIDA' | 'FIJAR';

export interface AjusteStockPayload {
  tipo: TipoAjusteStock;
  cantidad: number;
  motivo: string;
  id_usuario?: number;
}

export interface MovimientoStock {
  id_movimiento: number;
  id_producto: number;
  tipo: TipoAjusteStock;
  cantidad: number;
  stock_anterior: number;
  stock_nuevo: number;
  motivo: string;
  id_usuario?: number | null;
  nombre_usuario?: string | null;
  fecha: string;
}

export const productosService = {
  getAll: (incluirInactivos = false) =>
    api.get<Producto[]>(`/productos?incluirInactivos=${incluirInactivos}`),

  getBajoStock: () => api.get<Producto[]>('/productos/bajo-stock'),

  getOne: (id: number) => api.get<Producto>(`/productos/${id}`),

  getMovimientos: (id: number) =>
    api.get<MovimientoStock[]>(`/productos/${id}/movimientos`),

  create: (data: ProductoPayload) => api.post<Producto>('/productos', data),

  update: (id: number, data: Partial<ProductoPayload>) =>
    api.patch<Producto>(`/productos/${id}`, data),

  ajustarStock: (id: number, data: AjusteStockPayload) =>
    api.patch<Producto>(`/productos/${id}/stock`, data),

  remove: (id: number) => api.delete<Producto>(`/productos/${id}`),
};
