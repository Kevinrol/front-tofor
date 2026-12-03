import React from 'react';
import styles from '../../styles/crud.module.css';
import vStyles from './Ventas.module.css';
import { formatearMoneda } from '../../utils/formato';

export interface VentaCobroPanelProps {
  subtotal: number;
  descuento: string;
  onDescuentoChange: (valor: string) => void;
  total: number;
  totalLabel: string;
  esEfectivo: boolean;
  montoEfectivo: string;
  onMontoEfectivoChange: (valor: string) => void;
  idPrefix: string;
}

/**
 * Panel reutilizable de cálculo de subtotal, descuento, total y cobro en efectivo (con vuelto).
 * Se comparte entre el alta y la edición de ventas.
 */
export const VentaCobroPanel: React.FC<VentaCobroPanelProps> = ({
  subtotal,
  descuento,
  onDescuentoChange,
  total,
  totalLabel,
  esEfectivo,
  montoEfectivo,
  onMontoEfectivoChange,
  idPrefix,
}) => {
  const efectivoNum = Number(montoEfectivo) || 0;
  const diferencia = efectivoNum - total;

  return (
    <div className={vStyles.cobroPanel}>
      <div className={vStyles.cobroCalculoRow}>
        <div className={vStyles.cobroDatoGrupo}>
          <span className={vStyles.cobroDatoLabel}>Subtotal:</span>
          <span className={vStyles.cobroDatoValor}>
            {formatearMoneda(subtotal)}
          </span>
        </div>

        <div className={vStyles.cobroDatoGrupo}>
          <label
            htmlFor={`${idPrefix}-descuento`}
            className={vStyles.cobroDatoLabel}
          >
            Descuento (Bs):
          </label>
          <input
            id={`${idPrefix}-descuento`}
            className={`${styles.input} ${vStyles.cobroDescuentoInput}`}
            type="number"
            min="0"
            step="0.01"
            value={descuento}
            onChange={(e) => onDescuentoChange(e.target.value)}
            placeholder="0.00"
          />
        </div>

        <div className={vStyles.cobroTotalDestacado}>
          <span className={vStyles.cobroTotalLabel}>{totalLabel}</span>
          <span className={vStyles.cobroTotalValor}>
            {formatearMoneda(total)}
          </span>
        </div>
      </div>

      {esEfectivo && (
        <>
          <hr className={vStyles.cobroDivider} />
          <div className={vStyles.cobroEfectivoRow}>
            <div className={vStyles.cobroEfectivoInputWrap}>
              <label
                htmlFor={`${idPrefix}-efectivo`}
                className={vStyles.cobroDatoLabel}
              >
                Monto entregado (Bs):
              </label>
              <input
                id={`${idPrefix}-efectivo`}
                className={`${styles.input} ${vStyles.cobroEfectivoInput}`}
                type="number"
                min="0"
                step="0.01"
                value={montoEfectivo}
                onChange={(e) => onMontoEfectivoChange(e.target.value)}
                placeholder={total > 0 ? total.toFixed(2) : '0.00'}
              />
              {total > 0 && (
                <button
                  type="button"
                  className={vStyles.cobroBtnExacto}
                  onClick={() => onMontoEfectivoChange(total.toFixed(2))}
                  title="Completar con el monto exacto"
                >
                  Monto exacto
                </button>
              )}
            </div>

            <div className={vStyles.cobroVueltoWrap}>
              <span className={vStyles.cobroDatoLabel}>
                {diferencia >= 0 ? 'Vuelto / Cambio:' : 'Falta abonar:'}
              </span>
              {diferencia >= 0 ? (
                <span className={vStyles.cobroVueltoBadgePositivo}>
                  {formatearMoneda(diferencia)}
                </span>
              ) : (
                <span className={vStyles.cobroVueltoBadgeAlerta}>
                  {formatearMoneda(Math.abs(diferencia))}
                </span>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
