import { useEffect, useReducer, useRef } from "react";
import { TextField } from "@mui/material";
import type { TextFieldProps } from "@mui/material/TextField";

type DebouncedTextState = {
  draft: string | null;
};

type DebouncedTextAction =
  | { type: "draft/set"; value: string | null }
  | { type: "external/set"; value: string | null };

type DebouncedTextFieldProps = Omit<TextFieldProps, "value" | "onChange"> & {
  value: string | null;
  onDebouncedChange: (value: string | null) => void;
  debounceMs?: number;
};

export function DebouncedTextField({
  value,
  onDebouncedChange,
  debounceMs = 500,
  ...props
}: DebouncedTextFieldProps) {
  const onDebouncedChangeRef = useRef(onDebouncedChange);
  const [fieldState, fieldDispatch] = useReducer(debouncedTextReducer, {
    draft: value,
  });

  useEffect(() => {
    onDebouncedChangeRef.current = onDebouncedChange;
  }, [onDebouncedChange]);

  useEffect(() => {
    fieldDispatch({ type: "external/set", value });
  }, [value]);

  useEffect(() => {
    if (fieldState.draft === value) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      onDebouncedChangeRef.current(fieldState.draft);
    }, debounceMs);

    return () => window.clearTimeout(timeoutId);
  }, [debounceMs, fieldState.draft, value]);

  return (
    <TextField
      {...props}
      value={fieldState.draft ?? ""}
      onBlur={() => onDebouncedChangeRef.current(fieldState.draft)}
      onChange={(event) =>
        fieldDispatch({
          type: "draft/set",
          value: nullableTextValue(event.target.value),
        })
      }
    />
  );
}

function debouncedTextReducer(
  state: DebouncedTextState,
  action: DebouncedTextAction,
): DebouncedTextState {
  switch (action.type) {
    case "draft/set":
      return { draft: action.value };
    case "external/set":
      return state.draft === action.value ? state : { draft: action.value };
  }
}

function nullableTextValue(value: string) {
  return value.trim() ? value : null;
}
