"use client";
import { useState } from "react";

export default function Copiar({ valor }: { valor: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="copiar">
      <code>{valor}</code>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(valor);
          setOk(true);
          setTimeout(() => setOk(false), 2000);
        }}
      >
        {ok ? "Copiado ✓" : "Copiar"}
      </button>
    </div>
  );
}
