"use client";

import { Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/utils/helper";

type Props = {
  /** Aksi simpan. Tombol terkunci sampai promise selesai, jadi tidak bisa terkirim dua kali. */
  onSave: () => unknown | Promise<unknown>;
  disabled?: boolean;
  label?: string;
  loadingLabel?: string;
  className?: string;
};

export default function SaveButton({ onSave, disabled, label = "Simpan", loadingLabel = "Menyimpan...", className }: Props) {
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  const handleClick = async () => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      await onSave();
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || saving}
      aria-busy={saving}
      className={cn(
        "inline-flex items-center gap-2 rounded-lg bg-jax-lime px-3 py-2 text-sm font-medium text-white hover:bg-jax-limeDark disabled:cursor-not-allowed disabled:opacity-60",
        className
      )}
    >
      {saving && <Loader2 className="h-4 w-4 animate-spin" />}
      {saving ? loadingLabel : label}
    </button>
  );
}
