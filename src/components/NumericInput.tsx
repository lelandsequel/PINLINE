import { useEffect, useState } from 'react';
import type { FocusEvent, InputHTMLAttributes } from 'react';

interface NumericInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'inputMode'> {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  inputMode?: 'decimal' | 'numeric';
}

const numericPattern = /^-?(?:\d+\.?\d*|\.\d+)$/;

function parseDraft(draft: string): number | null {
  const trimmed = draft.trim();
  if (!numericPattern.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatValue(value: number): string {
  return Object.is(value, -0) ? '0' : String(value);
}

export function NumericInput({
  value,
  onValueChange,
  min,
  max,
  inputMode = 'decimal',
  onFocus,
  onBlur,
  ...inputProps
}: NumericInputProps) {
  const [draft, setDraft] = useState(formatValue(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(formatValue(value));
  }, [focused, value]);

  const clamp = (nextValue: number): number => {
    let clamped = nextValue;
    if (typeof min === 'number') clamped = Math.max(min, clamped);
    if (typeof max === 'number') clamped = Math.min(max, clamped);
    return clamped;
  };

  const withinLimits = (nextValue: number): boolean => {
    if (typeof min === 'number' && nextValue < min) return false;
    if (typeof max === 'number' && nextValue > max) return false;
    return true;
  };

  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    setFocused(true);
    setDraft(formatValue(value));
    onFocus?.(event);
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    setFocused(false);
    const parsed = parseDraft(event.currentTarget.value);
    if (parsed === null) {
      setDraft(formatValue(value));
    } else {
      const committed = clamp(parsed);
      setDraft(formatValue(committed));
      if (committed !== value) onValueChange(committed);
    }
    onBlur?.(event);
  };

  return (
    <input
      {...inputProps}
      type="text"
      inputMode={inputMode}
      min={min}
      max={max}
      value={draft}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onChange={(event) => {
        const nextDraft = event.target.value;
        setDraft(nextDraft);
        const parsed = parseDraft(nextDraft);
        if (parsed !== null && withinLimits(parsed)) onValueChange(parsed);
      }}
    />
  );
}
