import { invoke } from "@tauri-apps/api/core";
import { differenceInCalendarDays, format, parseISO, startOfDay } from "date-fns";

export type BillingCycle = "weekly" | "monthly" | "quarterly" | "semiannual" | "yearly";
export type TimeUnit = "days" | "weeks" | "months" | "years";
export type TimeWindow = {
  value: number;
  unit: TimeUnit;
};
export type SubscriptionListFilter = {
  name: string | null;
  tag: string | null;
  excludedFromAnalysis: boolean | null;
};

export type Subscription = {
  id: string;
  name: string;
  price: string;
  currency: string;
  startDate: string;
  endDate?: string | null;
  billingCycle: BillingCycle;
  tags: string[];
  excludedFromAnalysis: boolean;
};

export type SubscriptionInput = Omit<Subscription, "id" | "currency">;

export type Payment = {
  subscriptionId: string;
  name: string;
  amount: string;
  currency: string;
  date: string;
  tags: string[];
};

export type UsagePoint = {
  label: string;
  total: string;
  tagTotals: Record<string, string>;
};

export type DashboardArgs = {
  spentWindow: TimeWindow;
  dueWindow: TimeWindow;
  usageWindow: TimeWindow;
  subscriptionListFilter: SubscriptionListFilter;
  referenceDate: string;
};

export type Dashboard = {
  subscriptions: Subscription[];
  nextPayment?: Payment | null;
  spentTotal: string;
  dueTotal: string;
  usageSeries: UsagePoint[];
  upcomingPayments: Payment[];
};

export async function getDashboard(args: DashboardArgs) {
  return invokeCommand<Dashboard>("get_dashboard", { args });
}

export async function createSubscription(input: SubscriptionInput) {
  await invokeCommand("create_subscription", { input });
}

export async function updateSubscription(id: string, input: SubscriptionInput) {
  await invokeCommand("update_subscription", { id, input });
}

export async function setSubscriptionExcludedFromAnalysis(
  id: string,
  excludedFromAnalysis: boolean,
) {
  await invokeCommand("set_subscription_excluded_from_analysis", {
    id,
    excludedFromAnalysis,
  });
}

export async function deleteSubscription(id: string) {
  await invokeCommand("delete_subscription", { id });
}

async function invokeCommand<T>(command: string, args?: Record<string, unknown>) {
  try {
    return await invoke<T>(command, args);
  } catch (caught) {
    if (isMissingTauriBridgeError(caught)) {
      throw new Error(
        "Tauri IPC is unavailable. Run the app with `npm run tauri dev`; `npm run dev` only starts the browser UI and cannot call the Rust backend.",
      );
    }

    throw caught;
  }
}

function isMissingTauriBridgeError(caught: unknown) {
  return (
    caught instanceof TypeError &&
    caught.message.includes("Cannot read properties of undefined") &&
    caught.message.includes("invoke")
  );
}

export function daysUntil(date: string, today = new Date()) {
  return differenceInCalendarDays(startOfDay(parseISO(date)), startOfDay(today));
}

export function formatMoney(amount: number | string, currency = "EUR") {
  const numericAmount = typeof amount === "string" ? Number(amount) : amount;

  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: numericAmount % 1 === 0 ? 0 : 2,
  }).format(numericAmount);
}

export function formatDateLabel(value: string) {
  return format(new Date(`${value}T00:00:00`), "MMM d, yyyy");
}
