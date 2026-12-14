import React, { useState, useEffect } from 'react';
import { Upload, Star, CheckCircle2, AlertCircle, Loader2, Calendar, X } from 'lucide-react';
import { parseUploadedReviewsExcel } from '../utils';
import { ModalWrapper } from './ModalWrapper';

const MONTH_NAMES_CAPITALIZED = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

function getDefaultMonthSuggestion(existingMonths = []) {
  const now = new Date();
  const currentLabel = `${MONTH_NAMES_CAPITALIZED[now.getMonth()]} ${now.getFullYear()}`;
  if (existingMonths.length === 0) return currentLabel;
  return currentLabel;
}

export function ImportReviewsModal({
  isOpen,
  onClose,
  onImportReviewsSuccess,
  existingMonths = [],
  activeMonth = ''
}) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [parsedSheets, setParsedSheets] = useState(null);
  const [fileName, setFileName] = useState('');
  const [targetMonth, setTargetMonth] = useState('');
  const [useSheetNamesAsMonths, setUseSheetNamesAsMonths] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsProcessing(false);
      setErrorMsg(null);
      setParsedSheets(null);
      setFileName('');
      setTargetMonth(activeMonth || getDefaultMonthSuggestion(existingMonths));
      setUseSheetNamesAsMonths(false);
    }
  }, [isOpen, activeMonth]);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setErrorMsg(null);
    setParsedSheets(null);
    setFileName(file.name);

    try {
      const sheets = await parseUploadedReviewsExcel(file);
      if (!sheets || sheets.length === 0) {
        throw new Error(
          'No se detectó la tabla de reseñas. Verificá que el Excel tenga una columna "Sucursal" y columnas de canales (TePido, Google, PEYA, Rappi, Mercado).'
        );
      }

      setParsedSheets(sheets);

      if (sheets.length === 1) {
        setTargetMonth(sheets[0].suggestedMonth || activeMonth || getDefaultMonthSuggestion(existingMonths));
        setUseSheetNamesAsMonths(false);
      } else {
        const allNamedMonths = sheets.every((s) => Boolean(s.suggestedMonth));
        setUseSheetNamesAsMonths(allNamedMonths);
        setTargetMonth(sheets[sheets.length - 1].suggestedMonth || activeMonth || getDefaultMonthSuggestion(existingMonths));
      }
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Error al procesar el archivo Excel de reseñas.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirm = () => {
    if (!parsedSheets || parsedSheets.length === 0) return;

    const cleanMonth = targetMonth.trim();
    if (!useSheetNamesAsMonths && !cleanMonth) {
      setErrorMsg('Por favor indicá el mes al que corresponden estas puntuaciones (ej: Noviembre 2026).');
      return;
    }

    const importPayload = {};
    if (useSheetNamesAsMonths && parsedSheets.length > 1) {
      parsedSheets.forEach((sh) => {
        const mKey = sh.suggestedMonth || sh.sheetName;
        importPayload[mKey] = sh.records;
      });
    } else {
      // Combine or use first sheet under targetMonth
      const mergedRecords = [];
      parsedSheets.forEach((sh) => {
        mergedRecords.push(...sh.records);
      });
      importPayload[cleanMonth] = mergedRecords;
    }

    onImportReviewsSuccess(importPayload);
    onClose();
  };

  const totalStores = parsedSheets
    ? Math.max(...parsedSheets.map((s) => s.storesCount))
    : 0;
  const totalRecords = parsedSheets
    ? parsedSheets.reduce((acc, s) => acc + s.records.length, 0)
    : 0;
  const allChannels = parsedSheets
    ? Array.from(new Set(parsedSheets.flatMap((s) => s.channelsDetected)))
    : [];

  // Suggested quick month chips (avoid duplicates)
  const now = new Date();
  const prevM = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const quickMonths = Array.from(
    new Set([
      ...existingMonths,
      `${MONTH_NAMES_CAPITALIZED[prevM.getMonth()]} ${prevM.getFullYear()}`,
      `${MONTH_NAMES_CAPITALIZED[now.getMonth()]} ${now.getFullYear()}`
    ])
  ).slice(-5);

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      className="max-w-lg w-full p-6 space-y-5 bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Star className="w-4 h-4 fill-amber-400/30" />
          </div>
          <div>
            <h3 className="font-bold text-base text-slate-100">Importar Reseñas & Puntuaciones</h3>
            <p className="text-[11px] text-slate-400">Carga masiva desde Excel (5 canales)</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-200 p-1 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-slate-400 leading-relaxed">
        Subí tu planilla Excel (.xlsx o .xls) con las columnas <strong className="text-slate-200">Sucursal</strong> y los canales (<strong className="text-slate-200">TePido, Google, PEYA, Rappi, Mercado</strong>). Los valores en 0 o vacíos se omiten automáticamente.
      </p>

      {/* Upload box */}
      <div className="relative border-2 border-dashed border-slate-700 hover:border-amber-500/60 rounded-xl p-7 text-center transition-all bg-slate-950/40">
        <input
          type="file"
          accept=".xlsx, .xls, .csv"
          onChange={handleFileUpload}
          disabled={isProcessing}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        <div className="flex flex-col items-center justify-center space-y-2 pointer-events-none">
          {isProcessing ? (
            <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
          ) : (
            <Upload className="w-8 h-8 text-amber-400/80" />
          )}
          <div className="text-sm font-semibold text-slate-200">
            {isProcessing ? 'Procesando planilla...' : 'Arrastrá o hacé clic para subir Excel de reseñas'}
          </div>
          <div className="text-xs text-slate-500">Formato compatible: .xlsx, .xls, .csv</div>
        </div>
      </div>

      {/* Error notification */}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-400 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Success Preview & Target Month */}
      {parsedSheets && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Planilla analizada correctamente</span>
            </div>
            <div className="text-slate-300 pl-6 space-y-1">
              <div>
                Archivo: <span className="font-semibold text-white">{fileName}</span>
              </div>
              <div>
                Sucursales: <span className="font-semibold text-white">{totalStores}</span> · Puntuaciones válidas:{' '}
                <span className="font-semibold text-white">{totalRecords}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {allChannels.map((ch) => (
                  <span
                    key={ch}
                    className="px-2 py-0.5 rounded-md bg-slate-900/90 border border-slate-700 text-[10px] font-bold text-amber-300"
                  >
                    {ch}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {parsedSheets.length > 1 && parsedSheets.every((s) => Boolean(s.suggestedMonth)) && (
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useSheetNamesAsMonths}
                onChange={(e) => setUseSheetNamesAsMonths(e.target.checked)}
                className="accent-amber-500 rounded"
              />
              <span>Importar cada pestaña con su nombre de mes ({parsedSheets.map((s) => s.suggestedMonth).join(', ')})</span>
            </label>
          )}

          {!useSheetNamesAsMonths && (
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-400" />
                <span>Mes de destino</span>
              </label>
              <input
                type="text"
                value={targetMonth}
                onChange={(e) => setTargetMonth(e.target.value)}
                placeholder="Ej: Noviembre 2026"
                className="w-full bg-slate-950/90 border border-slate-700/80 focus:border-amber-500 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5">
                {quickMonths.map((qm) => (
                  <button
                    key={qm}
                    type="button"
                    onClick={() => setTargetMonth(qm)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                      targetMonth === qm
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-slate-950/70 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
                    }`}
                  >
                    {qm}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500">
                Si ya existe un mes anterior cargado, la variación y alertas de caída se calcularán automáticamente.
              </p>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={!parsedSheets || isProcessing}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all shadow-md active:scale-95 ${
            parsedSheets && !isProcessing
              ? 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-amber-500/20 cursor-pointer'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-60'
          }`}
        >
          Confirmar e Importar Reseñas
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
        >
          Cancelar
        </button>
      </div>
    </ModalWrapper>
  );
}
