import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

let toastSeq = 0;

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback((message, type = 'info', duration) => {
    const id = ++toastSeq;
    const ms = duration ?? (type === 'error' ? 5000 : 3500);
    setToasts((prev) => [...prev.slice(-3), { id, message: String(message), type }]);
    window.setTimeout(() => {
      dismiss(id);
    }, ms);
    return id;
  }, [dismiss]);

  const toast = React.useMemo(() => ({
    success: (msg, duration) => push(msg, 'success', duration),
    error: (msg, duration) => push(msg, 'error', duration),
    warning: (msg, duration) => push(msg, 'warning', duration),
    info: (msg, duration) => push(msg, 'info', duration),
    show: push,
    dismiss
  }), [push, dismiss]);

  const styles = {
    success: {
      wrap: 'bg-white dark:bg-zinc-900 border-green-500 text-gray-900 dark:text-white',
      icon: <CheckCircle2 size={18} className="text-green-600 shrink-0" />
    },
    error: {
      wrap: 'bg-white dark:bg-zinc-900 border-red-500 text-gray-900 dark:text-white',
      icon: <XCircle size={18} className="text-red-600 shrink-0" />
    },
    warning: {
      wrap: 'bg-white dark:bg-zinc-900 border-amber-500 text-gray-900 dark:text-white',
      icon: <AlertTriangle size={18} className="text-amber-500 shrink-0" />
    },
    info: {
      wrap: 'bg-white dark:bg-zinc-900 border-[#B08D57] text-gray-900 dark:text-white',
      icon: <Info size={18} className="text-[#0B1A30] dark:text-[#B08D57] shrink-0" />
    }
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {/* Toast Stack */}
      <div
        className="fixed bottom-20 lg:bottom-6 right-4 z-[9999] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none font-Poppins"
        aria-live="polite"
      >
        {toasts.map((t) => {
          const style = styles[t.type] || styles.info;
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl border-l-4 shadow-xl ring-1 ring-black/5 transition-all duration-200 ${style.wrap}`}
            >
              <div className="mt-0.5">{style.icon}</div>
              <p className="text-xs sm:text-sm font-medium leading-snug flex-1 break-words">
                {t.message}
              </p>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="text-gray-400 hover:text-gray-700 dark:hover:text-white transition shrink-0 mt-0.5"
                aria-label="Close notification"
              >
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
};

export default ToastContext;
