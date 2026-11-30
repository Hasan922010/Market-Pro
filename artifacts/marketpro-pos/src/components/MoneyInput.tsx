import React, { useState, useRef, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface MoneyInputProps {
  value: number | string | undefined | null;
  onChange: (value: number) => void;
  placeholder?: string;
  className?: string;
  min?: number;
  disabled?: boolean;
  id?: string;
  autoFocus?: boolean;
}

function groupDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
}

export function MoneyInput({ value, onChange, placeholder = '0', className, min = 0, disabled, id, autoFocus }: MoneyInputProps) {
  const [focused, setFocused] = useState(false);
  const [raw, setRaw] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const numValue = typeof value === 'string' ? parseFloat(value) || 0 : (value ?? 0);

  useEffect(() => {
    if (!focused) {
      setRaw(numValue > 0 ? String(Math.round(numValue)) : '');
    }
  }, [value, focused]);

  const handleFocus = () => {
    setFocused(true);
    setRaw(numValue > 0 ? String(Math.round(numValue)) : '');
    setTimeout(() => inputRef.current?.select(), 0);
  };

  const handleBlur = () => {
    setFocused(false);
    const parsed = parseInt(raw.replace(/\D/g, ''), 10) || 0;
    onChange(Math.max(min, parsed));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '');
    setRaw(digits);
    const parsed = parseInt(digits, 10) || 0;
    onChange(Math.max(min, parsed));
  };

  const displayValue = focused ? raw : (numValue > 0 ? groupDigits(String(Math.round(numValue))) : '');

  return (
    <Input
      ref={inputRef}
      id={id}
      value={displayValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      placeholder={placeholder}
      className={cn('font-mono', className)}
      disabled={disabled}
      autoFocus={autoFocus}
      inputMode="numeric"
    />
  );
}
