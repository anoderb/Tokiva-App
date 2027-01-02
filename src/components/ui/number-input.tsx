"use client";

import React, { useEffect, useRef, useState } from "react";

export interface NumberInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "defaultValue" | "onChange"
  > {
  value: number | "" | null | undefined;
  onValueChange: (value: number) => void;
  /** Nilai numerik yang dikirim saat kolom dikosongkan (default: 0) */
  emptyValue?: number;
  /** Jika true, angka 0 awal ditampilkan kosong sehingga placeholder terlihat */
  blankZero?: boolean;
  /** Jika true, batas min/max diterapkan saat blur (tidak memaksa saat sedang mengetik) */
  clampOnBlur?: boolean;
}

function formatExternalValue(
  value: number | "" | null | undefined,
  blankZero: boolean
): string {
  if (value === "" || value === null || value === undefined) return "";
  const num = Number(value);
  if (!Number.isFinite(num)) return "";
  if (blankZero && num === 0) return "";
  return String(num);
}

/**
 * Input angka terkontrol yang mengizinkan pengguna menghapus angka `0` hingga kosong ("")
 * tanpa memantul balik menjadi `0` saat mengetik atau menekan Backspace.
 */
export const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(
  function NumberInput(
    {
      value,
      onValueChange,
      emptyValue = 0,
      blankZero = false,
      clampOnBlur = false,
      min,
      max,
      onBlur,
      onWheel,
      ...rest
    },
    ref
  ) {
    const [text, setText] = useState<string>(() =>
      formatExternalValue(value, blankZero)
    );
    const lastEmittedRef = useRef<number | null>(
      value === "" || value === null || value === undefined ? null : Number(value)
    );

    useEffect(() => {
      const extNum =
        value === "" || value === null || value === undefined
          ? null
          : Number(value);

      // Abaikan pantulan nilai yang berasal dari input pengguna sendiri (misal "" -> emptyValue)
      if (
        extNum !== null &&
        lastEmittedRef.current !== null &&
        extNum === lastEmittedRef.current
      ) {
        return;
      }

      lastEmittedRef.current = extNum;
      setText(formatExternalValue(value, blankZero));
    }, [value, blankZero]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      setText(raw);

      if (raw === "" || raw === "-" || raw === "." || raw === "-.") {
        lastEmittedRef.current = emptyValue;
        onValueChange(emptyValue);
        return;
      }

      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        lastEmittedRef.current = parsed;
        onValueChange(parsed);
      }
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      const trimmed = text.trim();
      if (trimmed === "" || trimmed === "-" || trimmed === "." || trimmed === "-.") {
        if (clampOnBlur && !rest.required) {
          const fallback = emptyValue;
          setText(blankZero && fallback === 0 ? "" : String(fallback));
          lastEmittedRef.current = fallback;
          onValueChange(fallback);
        } else {
          setText("");
        }
      } else {
        const parsed = Number(trimmed);
        if (Number.isFinite(parsed)) {
          let next = parsed;
          if (clampOnBlur) {
            if (min !== undefined && min !== "") next = Math.max(Number(min), next);
            if (max !== undefined && max !== "") next = Math.min(Number(max), next);
          }
          if (next !== parsed) {
            lastEmittedRef.current = next;
            onValueChange(next);
          }
          setText(blankZero && next === 0 ? "" : String(next));
        }
      }
      onBlur?.(e);
    };

    return (
      <input
        ref={ref}
        type="number"
        min={min}
        max={max}
        value={text}
        onChange={handleChange}
        onBlur={handleBlur}
        onWheel={(e) => {
          e.currentTarget.blur();
          onWheel?.(e);
        }}
        {...rest}
      />
    );
  }
);
