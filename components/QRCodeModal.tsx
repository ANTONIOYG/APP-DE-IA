import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

interface QRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const QRCodeModal: React.FC<QRCodeModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  // The Shared App URL from the environment
  const appUrl = "https://ais-pre-gt4n5bszqyug7kwrto22q2-109939913827.europe-west2.run.app";

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="flex justify-between items-center p-4 border-b border-slate-100">
          <h3 className="font-bold text-slate-800">Instalar en el móvil</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1">
            <i className="fas fa-times text-xl"></i>
          </button>
        </div>
        
        <div className="p-6 flex flex-col items-center text-center">
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 mb-4 inline-block">
            <QRCodeSVG 
              value={appUrl} 
              size={200}
              level="H"
              includeMargin={false}
              fgColor="#4f46e5"
            />
          </div>
          
          <h4 className="font-bold text-slate-800 mb-2">Escanea para abrir</h4>
          <p className="text-sm text-slate-600 mb-4">
            Apunta con la cámara de tu móvil a este código QR para abrir la aplicación.
          </p>
          
          <div className="bg-indigo-50 text-indigo-800 text-xs p-3 rounded-lg text-left w-full">
            <p className="font-semibold mb-1"><i className="fas fa-info-circle mr-1"></i> ¿Cómo instalarla?</p>
            <ol className="list-decimal list-inside space-y-1 ml-1">
              <li>Abre el enlace en Chrome (Android) o Safari (iOS)</li>
              <li>Toca el menú del navegador</li>
              <li>Selecciona "Añadir a la pantalla de inicio"</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QRCodeModal;
