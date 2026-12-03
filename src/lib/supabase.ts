import { createClient } from '@supabase/supabase-js';
import { AUTH_STORAGE_KEY } from '../services/api';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? '/api';
const storageTarget = (import.meta.env.VITE_STORAGE_TARGET || 'supabase')
  .trim()
  .toLowerCase();
const fallbackMinioActivo =
  (import.meta.env.VITE_STORAGE_FALLBACK_MINIO ?? 'true')
    .trim()
    .toLowerCase() !== 'false';

const SUPABASE_UPLOAD_TIMEOUT_MS = 8000;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const TIPOS_PERMITIDOS = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];
export const TAMANIO_MAXIMO_BYTES = 5 * 1024 * 1024; // 5 MB

function obtenerTokenAuth(): string | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { access_token?: string };
    return parsed?.access_token ?? null;
  } catch {
    return null;
  }
}

async function subirAMinio(
  file: File,
  carpeta: 'compras' | 'pedidos',
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('carpeta', carpeta);

  const headers: Record<string, string> = {};
  const token = obtenerTokenAuth();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${apiBaseUrl}/storage/comprobantes`, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!response.ok) {
    let detalle = '';
    try {
      const body = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(body?.message)) detalle = body.message.join(', ');
      else if (typeof body?.message === 'string') detalle = body.message;
    } catch {
      // Sin JSON en el cuerpo de error
    }
    throw new Error(
      detalle || `Error al subir comprobante a MinIO (${response.status}).`,
    );
  }

  const data = (await response.json()) as { url?: string };
  if (!data?.url) {
    throw new Error('MinIO no devolvió una URL válida para el comprobante.');
  }
  return data.url;
}

async function subirASupabase(
  file: File,
  carpeta: 'compras' | 'pedidos',
): Promise<string> {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      'Supabase Storage no está configurado en las variables de entorno.',
    );
  }

  const extension = file.name.split('.').pop()?.toLowerCase() || 'bin';
  const nombreLimpio = file.name
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 30);
  const rutaArchivo = `${carpeta}/${Date.now()}_${nombreLimpio}.${extension}`;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const uploadPromise = supabase.storage
      .from('comprobantes')
      .upload(rutaArchivo, file, {
        cacheControl: '3600',
        upsert: false,
      });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error('Tiempo de espera agotado al conectar con Supabase Storage.'));
      }, SUPABASE_UPLOAD_TIMEOUT_MS);
    });

    const { error } = await Promise.race([uploadPromise, timeoutPromise]);
    if (error) {
      throw new Error(error.message);
    }

    const { data } = supabase.storage.from('comprobantes').getPublicUrl(rutaArchivo);
    return data.publicUrl;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function subirComprobante(
  file: File,
  carpeta: 'compras' | 'pedidos',
): Promise<string> {
  if (!TIPOS_PERMITIDOS.includes(file.type)) {
    throw new Error(
      'Formato no permitido. Solo se aceptan archivos PDF, JPG, PNG o WebP.',
    );
  }

  if (file.size > TAMANIO_MAXIMO_BYTES) {
    throw new Error('El archivo excede el tamaño máximo permitido de 5 MB.');
  }

  if (storageTarget === 'minio') {
    return subirAMinio(file, carpeta);
  }

  try {
    return await subirASupabase(file, carpeta);
  } catch (errorSupabase) {
    const msgSupabase =
      errorSupabase instanceof Error
        ? errorSupabase.message
        : 'Error desconocido en Supabase Storage';

    if (!fallbackMinioActivo) {
      throw new Error(`Error al subir comprobante: ${msgSupabase}`);
    }

    console.warn(
      `[Storage] Supabase Storage falló (${msgSupabase}). Intentando respaldo en MinIO local...`,
    );

    try {
      return await subirAMinio(file, carpeta);
    } catch (errorMinio) {
      const msgMinio =
        errorMinio instanceof Error
          ? errorMinio.message
          : 'Error desconocido en MinIO';
      throw new Error(
        `No se pudo subir el comprobante. Supabase falló (${msgSupabase}) y el respaldo MinIO tampoco respondió (${msgMinio}).`,
      );
    }
  }
}
