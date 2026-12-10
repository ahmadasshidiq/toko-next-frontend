"use client";

import { cn } from "@/utils/helper";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "prefix"> & {
  value: number;
  onChange: (value: number) => void;
  /** Tampilkan awalan "Rp" di dalam input (default true). */
  prefix?: boolean;
};

const format = (n: number) => (n ? Math.round(n).toLocaleString("id-ID") : "");

/** Input nominal rupiah: tampil "Rp 640.000", nilai yang dikirim tetap angka 640000. */
export default function CurrencyInput({ value, onChange, prefix = true, className, ...rest }: Props) {
  return (
    <div className={cn("relative", rest.hidden && "hidden")}>
      {prefix && (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">Rp</span>
      )}
      <input
        {...rest}
        type="text"
        inputMode="numeric"
        value={format(value)}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "")) || 0)}
        className={cn("w-full", prefix && "!pl-9", className)}
      />
    </div>
  );
}
