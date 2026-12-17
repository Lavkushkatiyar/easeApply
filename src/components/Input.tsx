import type { ChangeEventHandler, HTMLInputTypeAttribute, KeyboardEventHandler } from "react";

interface InputProps {
  id: string;
  label: string;
  value: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
  type?: HTMLInputTypeAttribute;
  placeholder?: string;
  error?: string;
  required?: boolean;
  min?: string;
  max?: string;
  step?: string | number;
  list?: string;
}

export const Input = ({
  id,
  label,
  value,
  onChange,
  onKeyDown,
  type = "text",
  placeholder = "",
  error,
  required = false,
  min,
  max,
  step,
  list,
}: InputProps) => {
  return (
    <div className="w-full">
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-[#252923]"
      >
        {label}
        {required && <span className="ml-1 text-[#286747]">*</span>}
      </label>

      <input
        id={id}
        type={type}
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        required={required}
        min={min}
        max={max}
        step={step}
        list={list}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className="w-full rounded-lg border border-[#E8E6DE] bg-white px-3 py-2.5 text-sm text-[#252923] outline-none transition placeholder:text-[#777C74] focus:border-[#286747] focus:ring-2 focus:ring-[#286747]/10"
      />

      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
};
