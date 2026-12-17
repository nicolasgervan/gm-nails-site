"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import RescheduleForm from "@/components/RescheduleForm";

export default function ManageActions({ serviceId, token }: { serviceId: number; token: string }) {
  const router = useRouter();
  const [showReschedule, setShowReschedule] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function cancelar() {
    if (!window.confirm("¿Cancelar tu turno? No se puede deshacer.")) return;
    setSending(true);
    setError("");
    try {
      const res = await fetch(`/api/turno/${token}/cancel`, { method: "POST" });
      if (res.ok) {
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "No pudimos cancelar tu turno. Probá de nuevo.");
        setSending(false);
      }
    } catch {
      setError("Error de conexión. Probá de nuevo.");
      setSending(false);
    }
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => setShowReschedule((v) => !v)}
          className="px-6 py-2 rounded-full bg-purple-700 text-white font-medium hover:bg-purple-500 transition-colors"
        >
          {showReschedule ? "Cerrar calendario" : "Reprogramar"}
        </button>
        <button
          type="button"
          disabled={sending}
          onClick={cancelar}
          className="px-6 py-2 rounded-full border-2 border-red-600 text-red-600 font-medium hover:bg-red-600 hover:text-white transition-colors disabled:opacity-60"
        >
          {sending ? "Cancelando…" : "Cancelar turno"}
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700 mt-3 text-center">{error}</p>}
      {showReschedule && <RescheduleForm serviceId={serviceId} token={token} />}
    </div>
  );
}
