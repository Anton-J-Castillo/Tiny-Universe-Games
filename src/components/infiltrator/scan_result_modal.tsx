import { motion, AnimatePresence } from "framer-motion";

interface ScanResultModalProps {
  scanResult: { username: string; role: string } | null;
  onClose: () => void;
}

export function ScanResultModal({ scanResult, onClose }: ScanResultModalProps) {
  return (
    <AnimatePresence>
      {scanResult && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-200 flex items-center justify-center bg-black/95 backdrop-blur-xl"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: "spring", duration: 0.5 }}
            className="bg-linear-to-br from-nexus-dark to-black border-4 border-nexus-blue/50 p-12 rounded-[3rem] max-w-2xl w-full text-center relative overflow-hidden shadow-[0_0_100px_rgba(59,130,246,0.5)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Animated Background */}
            <div className="absolute inset-0 opacity-20">
              <div className="absolute inset-0 bg-[linear-gradient(rgba(59,130,246,0.3)_2px,transparent_2px),linear-gradient(90deg,rgba(59,130,246,0.3)_2px,transparent_2px)] bg-size-[40px_40px] animate-pulse" />
            </div>

            {/* Content */}
            <div className="relative z-10">
              <div className="text-8xl mb-6 animate-bounce">🔍</div>

              <h2 className="text-2xl font-black text-nexus-blue uppercase tracking-wider mb-4 animate-pulse">
                Scan Complete
              </h2>

              <div className="bg-black/60 border-2 border-nexus-blue/30 rounded-2xl p-8 mb-6">
                <p className="text-4xl font-black text-white italic uppercase tracking-tight mb-4">
                  {scanResult.username}
                </p>
                <div className="h-1 w-32 bg-nexus-blue/50 mx-auto mb-4 rounded-full" />
                <p className="text-xl text-gray-400 uppercase tracking-widest mb-2">
                  is a
                </p>
                <p
                  className={`text-5xl font-black uppercase tracking-tight ${
                    scanResult.role === "INFILTRATOR" ||
                    scanResult.role === "ASSASSIN"
                      ? "text-red-500"
                      : "text-green-500"
                  }`}
                >
                  {scanResult.role}
                </p>
              </div>

              <button
                onClick={onClose}
                className="px-8 py-4 bg-nexus-blue hover:bg-nexus-blue/80 text-white font-black uppercase tracking-widest rounded-xl transition-all hover:scale-105 active:scale-95"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
