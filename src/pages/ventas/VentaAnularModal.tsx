import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import styles from '../../styles/crud.module.css';
import { Modal } from '../../components/Modal/Modal';
import { Venta, ventasService } from '../../services/ventas.service';
import { formatearMoneda } from '../../utils/formato';

const MOTIVOS_SUGERIDOS = [
  'Error de cobro en mostrador',
  'Devolución del cliente',
  'Pago QR no confirmado',
  'Error en productos o cantidades',
];

export interface VentaAnularModalProps {
  venta: Venta | null;
  usuarioAuthId?: number | null;
  onClose: () => void;
  onAnulada: (mensaje: string) => Promise<void> | void;
  onError: (mensaje: string) => void;
}

/**
 * Modal de confirmación de anulación de venta con registro obligatorio del motivo.
 */
export const VentaAnularModal: React.FC<VentaAnularModalProps> = ({
  venta,
  usuarioAuthId,
  onClose,
  onAnulada,
  onError,
}) => {
  const [motivo, setMotivo] = useState('');
  const [tocado, setTocado] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!venta) return;
    setMotivo('');
    setTocado(false);
    setSaving(false);
  }, [venta]);

  const motivoLimpio = motivo.trim();
  const motivoInvalido = motivoLimpio.length === 0;

  const confirmar = async (event: React.FormEvent) => {
    event.preventDefault();
    setTocado(true);
    if (!venta?.id_venta || motivoInvalido) return;

    setSaving(true);
    try {
      await ventasService.remove(venta.id_venta, {
        motivo: motivoLimpio,
        ...(usuarioAuthId != null ? { id_usuario: usuarioAuthId } : {}),
      });
      await onAnulada('Venta anulada y stock restituido.');
    } catch (error) {
      onError(
        error instanceof Error ? error.message : 'Error al anular la venta.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={venta !== null}
      title={`Anular Venta #${venta?.id_venta ?? ''}`}
      onClose={onClose}
      width={500}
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
            type="submit"
            form="form-anular-venta"
            className={`${styles.btn} ${styles.btnDanger}`}
            disabled={saving || motivoInvalido}
          >
            {saving ? (
              <Loader2 size={16} className={styles.spinner} />
            ) : (
              <Trash2 size={16} />
            )}
            {saving ? 'Anulando...' : 'Confirmar Anulación'}
          </button>
        </>
      }
    >
      {venta && (
        <form
          id="form-anular-venta"
          onSubmit={confirmar}
          style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
          noValidate
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
              padding: '12px',
              borderRadius: '8px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#991b1b',
              fontSize: '0.88rem',
            }}
          >
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Esta acción no se puede revertir.</strong> La venta{' '}
              <strong>#{venta.id_venta}</strong> (
              {venta.nombre_cliente || 'Venta general'} ·{' '}
              <strong>{formatearMoneda(venta.monto_total)}</strong>) pasará a
              estado <strong>Anulado</strong> y el stock de sus productos será
              restituido automáticamente.
            </div>
          </div>

          <div className={styles.field}>
            <span className={styles.fieldLabel}>Motivos frecuentes</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {MOTIVOS_SUGERIDOS.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  className={`${styles.filterChip} ${
                    motivoLimpio === sug ? styles.filterChipActive : ''
                  }`}
                  onClick={() => setMotivo(sug)}
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.fieldLabel} htmlFor="venta-motivo-anulacion">
              Motivo de anulación <span className={styles.requiredMark}>*</span>
            </label>
            <textarea
              id="venta-motivo-anulacion"
              className={`${styles.input} ${
                tocado && motivoInvalido ? styles.inputError : ''
              }`}
              rows={3}
              maxLength={500}
              value={motivo}
              onBlur={() => setTocado(true)}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Describe brevemente por qué se anula esta venta..."
              style={{ resize: 'vertical', minHeight: '76px' }}
            />
            {tocado && motivoInvalido && (
              <span className={styles.fieldError}>
                Debes indicar el motivo de la anulación.
              </span>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
};
