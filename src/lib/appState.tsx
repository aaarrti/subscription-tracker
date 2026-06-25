import { createContext, useContext, useReducer } from "react";
import type { Dispatch, ReactNode } from "react";
import type {
  BillingCycle,
  SubscriptionListFilter,
  TimeUnit,
  TimeWindow,
} from "./subscriptions";
import { formatDateInputFromIso } from "./dateInput";

export type FormState = {
  name: string | null;
  price: string | null;
  startDate: string | null;
  endDate: string | null;
  billingCycle: BillingCycle;
  tags: string | null;
  excludedFromAnalysis: boolean;
};

type AppState = {
  form: FormState;
  editForm: FormState | null;
  editingSubscriptionId: string | null;
  spentWindow: TimeWindow;
  dueWindow: TimeWindow;
  usageWindow: TimeWindow;
  subscriptionListFilter: SubscriptionListFilter;
  referenceDate: string | null;
  isSaving: boolean;
  error: string | null;
};

export type AppAction =
  | { type: "form/update"; key: keyof FormState; value: FormState[keyof FormState] }
  | { type: "form/reset"; startDate: string }
  | { type: "edit/start"; id: string; form: FormState }
  | { type: "edit/update"; key: keyof FormState; value: FormState[keyof FormState] }
  | { type: "edit/cancel" }
  | { type: "spentWindow/valueSet"; value: number }
  | { type: "spentWindow/unitSet"; unit: TimeUnit }
  | { type: "dueWindow/valueSet"; value: number }
  | { type: "dueWindow/unitSet"; unit: TimeUnit }
  | { type: "usageWindow/valueSet"; value: number }
  | { type: "usageWindow/unitSet"; unit: TimeUnit }
  | { type: "subscriptionListFilter/nameSet"; value: string | null }
  | { type: "subscriptionListFilter/tagSet"; value: string | null }
  | { type: "subscriptionListFilter/excludedSet"; value: boolean | null }
  | { type: "referenceDate/set"; value: string | null }
  | { type: "saving/set"; isSaving: boolean }
  | { type: "error/set"; error: string | null };

type AppStateContextValue = AppState & {
  dispatch: Dispatch<AppAction>;
};

type AppStateProviderProps = {
  children: ReactNode;
};

const todayIso = new Date().toISOString().slice(0, 10);
const initialForm: FormState = {
  name: null,
  price: null,
  startDate: formatDateInputFromIso(todayIso),
  endDate: null,
  billingCycle: "monthly",
  tags: null,
  excludedFromAnalysis: false,
};

const initialAppState: AppState = {
  form: initialForm,
  editForm: null,
  editingSubscriptionId: null,
  spentWindow: { value: 3, unit: "months" },
  dueWindow: { value: 3, unit: "months" },
  usageWindow: { value: 12, unit: "months" },
  subscriptionListFilter: { name: null, tag: null, excludedFromAnalysis: null },
  referenceDate: formatDateInputFromIso(todayIso),
  isSaving: false,
  error: null,
};

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: AppStateProviderProps) {
  const [state, dispatch] = useReducer(appReducer, initialAppState);

  return (
    <AppStateContext.Provider value={{ ...state, dispatch }}>
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const context = useContext(AppStateContext);

  if (!context) {
    throw new Error("useAppState must be used inside AppStateProvider.");
  }

  return context;
}

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "form/update":
      return {
        ...state,
        form: { ...state.form, [action.key]: action.value },
      };
    case "form/reset":
      return {
        ...state,
        form: { ...initialForm, startDate: action.startDate },
      };
    case "edit/start":
      return {
        ...state,
        editForm: action.form,
        editingSubscriptionId: action.id,
      };
    case "edit/update":
      return state.editForm
        ? {
            ...state,
            editForm: { ...state.editForm, [action.key]: action.value },
          }
        : state;
    case "edit/cancel":
      return {
        ...state,
        editForm: null,
        editingSubscriptionId: null,
      };
    case "spentWindow/valueSet":
      return {
        ...state,
        spentWindow: {
          ...state.spentWindow,
          value: clampTimeWindowValue(action.value),
        },
      };
    case "spentWindow/unitSet":
      return {
        ...state,
        spentWindow: { ...state.spentWindow, unit: action.unit },
      };
    case "dueWindow/valueSet":
      return {
        ...state,
        dueWindow: {
          ...state.dueWindow,
          value: clampTimeWindowValue(action.value),
        },
      };
    case "dueWindow/unitSet":
      return { ...state, dueWindow: { ...state.dueWindow, unit: action.unit } };
    case "usageWindow/valueSet":
      return {
        ...state,
        usageWindow: {
          ...state.usageWindow,
          value: clampTimeWindowValue(action.value),
        },
      };
    case "usageWindow/unitSet":
      return {
        ...state,
        usageWindow: { ...state.usageWindow, unit: action.unit },
      };
    case "subscriptionListFilter/nameSet":
      return {
        ...state,
        subscriptionListFilter: {
          ...state.subscriptionListFilter,
          name: action.value,
        },
      };
    case "subscriptionListFilter/tagSet":
      return {
        ...state,
        subscriptionListFilter: {
          ...state.subscriptionListFilter,
          tag: action.value,
        },
      };
    case "subscriptionListFilter/excludedSet":
      return {
        ...state,
        subscriptionListFilter: {
          ...state.subscriptionListFilter,
          excludedFromAnalysis: action.value,
        },
      };
    case "referenceDate/set":
      return { ...state, referenceDate: action.value };
    case "saving/set":
      return { ...state, isSaving: action.isSaving };
    case "error/set":
      return { ...state, error: action.error };
  }
}

function clampTimeWindowValue(value: number) {
  return Math.min(365, Math.max(1, Math.floor(value) || 1));
}
