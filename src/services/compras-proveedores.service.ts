import { api } from './api';
import { construirQuery } from '../utils/consulta';

export type EstadoCompra = 'Completada' | 'Anulada';

export interface DetalleCompraProveedor {
  id_detalle_compra?: number;
  id_compra?: number;
  id_detalle_pedido?: number | null;
  id_producto: number;
  cantidad_recibida: number;
  unidad_compra?: string;
  factor_conversion?: number;
  unidades_totales?: number;
  precio_costo_unitario: number;
  subtotal: number;
  nombre_producto?: string;
  codigo_barras?: string | null;
  id_marca?: number | null;
  nombre_marca?: string | null;
  id_linea?: number | null;
  nombre_linea?: string | null;
}

export interface CompraProveedor {
  id_compra?: number;
  id_pedido?: number | null;
  id_proveedor: number;
  id_usuario: number;
  fecha_recepcion: string;
  total_pagado: number;
  estado: EstadoCompra | string;
  comprobante_url?: string | null;
  detalles?: DetalleCompraProveedor[];
  razon_social_proveedor?: string;
  nit_proveedor?: string;
  nombre_usuario?: string;
}

export interface DetalleCompraPayload {
  id_producto: number;
  id_detalle_pedido?: number;
  cantidad_recibida: number;
  unidad_compra?: string;
  factor_conversion?: number;
  precio_costo_unitario: number;
}

export interface CompraPayload {
  id_proveedor: number;
  id_usuario: number;
  id_pedido?: number;
  fecha_recepcion: string;
  comprobante_url?: string | null;
  detalles: DetalleCompraPayload[];
}

export interface ComprasFiltros {
  id_proveedor?: number;
  id_usuario?: number;
  estado?: string;
  desde?: string;
  hasta?: string;
}

export const comprasService = {
  getAll: (filtros: ComprasFiltros = {}) =>
    api.get<CompraProveedor[]>(`/compras-proveedores${construirQuery({ ...filtros })}`),

  getOne: (id: number) => api.get<CompraProveedor>(`/compras-proveedores/${id}`),

  create: (data: CompraPayload) => api.post<CompraProveedor>('/compras-proveedores', data),

  update: (id: number, data: { fecha_recepcion?: string; comprobante_url?: string | null }) =>
    api.patch<CompraProveedor>(`/compras-proveedores/${id}`, data),

  remove: (id: number) => api.delete<CompraProveedor>(`/compras-proveedores/${id}`),
};
