import { useEffect, useReducer, useRef } from "react";
import { TextField } from "@mui/material";
import type { TextFieldProps } from "@mui/material/TextField";

type DebouncedNumberState = {
  draft: string;
};

type DebouncedNumberAction =
  | { type: "draft/set"; value: string }
  | { type: "external/set"; value: string };

type DebouncedNumberFieldProps = Omit<TextFieldProps, "type" | "value" | "onChange"> & {
  value: number | string | null;
  onDebouncedChange: (value: string) => void;
  debounceMs?: number;
};

export function DebouncedNumberField({
  value,
  onDebouncedChange,
  debounceMs = 500,
  ...props
}: DebouncedNumberFieldProps) {
  const valueText = value === null ? "" : String(value);
  const onDebouncedChangeRef = useRef(onDebouncedChange);
  const [fieldState, fieldDispatch] = useReducer(debouncedNumberReducer, {
    draft: valueText,
  });

  useEffect(() => {
    onDebouncedChangeRef.current = onDebouncedChange;
  }, [onDebouncedChange]);

  useEffect(() => {
    fieldDispatch({ type: "external/set", value: valueText });
  }, [valueText]);

  useEffect(() => {
    if (fieldState.draft === valueText) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      onDebouncedChangeRef.current(fieldState.draft);
    }, debounceMs);

    return () => window.clearTimeout(timeoutId);
  }, [debounceMs, fieldState.draft, valueText]);

  return (
    <TextField
      {...props}
      type="number"
      value={fieldState.draft}
      onBlur={() => {
        if (fieldState.draft.trim() === "") {
          fieldDispatch({ type: "external/set", value: valueText });
          return;
        }

        onDebouncedChangeRef.current(fieldState.draft);
      }}
      onChange={(event) =>
        fieldDispatch({ type: "draft/set", value: event.target.value })
      }
    />
  );
}

function debouncedNumberReducer(
  state: DebouncedNumberState,
  action: DebouncedNumberAction,
): DebouncedNumberState {
  switch (action.type) {
    case "draft/set":
      return { draft: action.value };
    case "external/set":
      return state.draft === action.value ? state : { draft: action.value };
  }
}
