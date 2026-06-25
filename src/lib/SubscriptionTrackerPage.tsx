import { Suspense, useReducer } from "react";
import type { FormEvent, ReactNode } from "react";
import AddIcon from "@mui/icons-material/Add";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import InsightsIcon from "@mui/icons-material/Insights";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import PaymentsIcon from "@mui/icons-material/Payments";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import {
  Alert,
  AppBar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Divider,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Stack,
  Switch,
  TextField,
  Toolbar,
  Typography,
} from "@mui/material";
import type { SelectChangeEvent } from "@mui/material/Select";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  BillingCycle,
  Dashboard,
  DashboardArgs,
  Payment,
  Subscription,
  SubscriptionListFilter,
  SubscriptionInput,
  TimeUnit,
  TimeWindow,
  UsagePoint,
} from "./subscriptions";
import {
  createSubscription,
  daysUntil,
  deleteSubscription,
  formatDateLabel,
  formatMoney,
  getDashboard,
  setSubscriptionExcludedFromAnalysis,
  updateSubscription,
} from "./subscriptions";
import { FormState, useAppState } from "./appState";
import { formatDateInputFromIso, parseDateInput } from "./dateInput";
import { DebouncedNumberField } from "./DebouncedNumberField";
import { DebouncedTextField } from "./DebouncedTextField";

type ChartPoint = {
  label: string;
  total: number;
  [tag: string]: string | number;
};

type AppHeaderProps = {
  subscriptionCount: number;
  referenceDate: string | null;
  onReferenceDateChange: (value: string | null) => void;
};

type SummaryCardsProps = {
  nextPayment?: Payment | null;
  spentTotal: string;
  spentWindow: TimeWindow;
  dueTotal: string;
  dueWindow: TimeWindow;
  onSpentWindowValueChange: (value: number) => void;
  onSpentWindowUnitChange: (unit: TimeUnit) => void;
  onDueWindowValueChange: (value: number) => void;
  onDueWindowUnitChange: (unit: TimeUnit) => void;
};

type NextPaymentCardProps = {
  nextPayment?: Payment | null;
};

type UsageChartProps = {
  chartData: ChartPoint[];
  usageTags: string[];
  usageWindow: TimeWindow;
  onUsageWindowValueChange: (value: number) => void;
  onUsageWindowUnitChange: (unit: TimeUnit) => void;
};

type UsageChartHeaderProps = {
  usageWindow: TimeWindow;
  onUsageWindowValueChange: (value: number) => void;
  onUsageWindowUnitChange: (unit: TimeUnit) => void;
};

type DashboardContentProps = {
  form: FormState;
  editForm: FormState | null;
  editingSubscriptionId: string | null;
  spentWindow: TimeWindow;
  dueWindow: TimeWindow;
  usageWindow: TimeWindow;
  subscriptionListFilter: SubscriptionListFilter;
  referenceDate: string | null;
  isSaving: boolean;
  appError: string | null;
};

type SubscriptionsListProps = {
  subscriptions: Subscription[];
  filter: SubscriptionListFilter;
  onNameFilterChange: (value: string | null) => void;
  onTagFilterChange: (value: string | null) => void;
  onExcludedFilterChange: (value: boolean | null) => void;
  onDelete: (id: string) => void;
  onEdit: (subscription: Subscription) => void;
  onExcludedFromAnalysisChange: (
    subscription: Subscription,
    excludedFromAnalysis: boolean,
  ) => void;
};

type SubscriptionRowProps = {
  subscription: Subscription;
  onDelete: (id: string) => void;
  onEdit: (subscription: Subscription) => void;
  onExcludedFromAnalysisChange: (
    subscription: Subscription,
    excludedFromAnalysis: boolean,
  ) => void;
};

type SubscriptionFormProps = {
  title: string;
  submitLabel: string;
  form: FormState;
  isSaving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onFieldChange: <Key extends keyof FormState>(key: Key, value: FormState[Key]) => void;
};

type UpcomingPaymentsProps = {
  payments: Payment[];
};

type EditSubscriptionDialogProps = {
  form: FormState | null;
  isOpen: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onFieldChange: <Key extends keyof FormState>(key: Key, value: FormState[Key]) => void;
};

type SubscriptionFieldsProps = {
  form: FormState;
  onFieldChange: <Key extends keyof FormState>(key: Key, value: FormState[Key]) => void;
};

type DateInputFieldProps = {
  label: string;
  value: string | null;
  size?: "small" | "medium";
  required?: boolean;
  onChange: (value: string | null) => void;
};

type ExcludedFilterValue = "all" | "yes" | "no";

type MetricCardProps = {
  icon: ReactNode;
  labelStart: string;
  window: TimeWindow;
  onWindowValueChange: (value: number) => void;
  onWindowUnitChange: (unit: TimeUnit) => void;
  value: string;
};

type TimeWindowEditorProps = {
  ariaLabel: string;
  window: TimeWindow;
  onValueChange: (value: number) => void;
  onUnitChange: (unit: TimeUnit) => void;
};

type DashboardResource =
  | { status: "pending"; promise: Promise<void> }
  | { status: "success"; data: Dashboard }
  | { status: "error"; error: string };

type DashboardReadResult = {
  data: Dashboard | null;
  error: string | null;
};

type ParsedSubscriptionForm =
  | { ok: true; input: SubscriptionInput }
  | { ok: false; error: string };

const dashboardResources = new Map<string, DashboardResource>();
const TAG_COLORS = [
  "#1f6f5b",
  "#d1495b",
  "#edae49",
  "#00798c",
  "#8f3985",
  "#3066be",
  "#f26419",
  "#5c8001",
];

export function SubscriptionTrackerPage() {
  const {
    form,
    editForm,
    editingSubscriptionId,
    spentWindow,
    dueWindow,
    usageWindow,
    subscriptionListFilter,
    referenceDate,
    isSaving,
    error: appError,
  } = useAppState();

  return (
    <Suspense fallback={<SubscriptionTrackerSkeleton />}>
      <DashboardContent
        form={form}
        editForm={editForm}
        editingSubscriptionId={editingSubscriptionId}
        spentWindow={spentWindow}
        dueWindow={dueWindow}
        usageWindow={usageWindow}
        subscriptionListFilter={subscriptionListFilter}
        referenceDate={referenceDate}
        isSaving={isSaving}
        appError={appError}
      />
    </Suspense>
  );
}

function DashboardContent({
  form,
  editForm,
  editingSubscriptionId,
  spentWindow,
  dueWindow,
  usageWindow,
  subscriptionListFilter,
  referenceDate,
  isSaving,
  appError,
}: DashboardContentProps) {
  const dashboardReferenceDate = parseDashboardReferenceDate(referenceDate);
  const dashboardQuery = useDashboard({
    spentWindow,
    dueWindow,
    usageWindow,
    subscriptionListFilter,
    referenceDate: dashboardReferenceDate,
  });
  const subscriptionActions = useSubscriptionActions(dashboardQuery.refreshDashboard);
  const timeWindowActions = useTimeWindowActions();
  const subscriptionListFilterActions = useSubscriptionListFilterActions();
  const referenceDateActions = useReferenceDateActions();
  const dashboard = dashboardQuery.data;
  const error = appError ?? dashboardQuery.error;
  const subscriptions = dashboard?.subscriptions ?? [];
  const activeSubscriptionCount = subscriptions.filter(
    (subscription) => !subscription.excludedFromAnalysis,
  ).length;
  const nextPayment = dashboard?.nextPayment;
  const spentTotal = dashboard?.spentTotal ?? "0";
  const dueTotal = dashboard?.dueTotal ?? "0";
  const usageSeries = dashboard?.usageSeries ?? [];
  const usageTags = getUsageTags(usageSeries);
  const chartData = buildUsageChartData(usageSeries);
  const upcomingPayments = dashboard?.upcomingPayments ?? [];

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <AppHeader
        subscriptionCount={activeSubscriptionCount}
        referenceDate={referenceDate}
        onReferenceDateChange={referenceDateActions.setReferenceDate}
      />

      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Stack spacing={3}>
          {error ? <Alert severity="error">{error}</Alert> : null}

          <SummaryCards
            nextPayment={nextPayment}
            spentTotal={spentTotal}
            spentWindow={spentWindow}
            dueTotal={dueTotal}
            dueWindow={dueWindow}
            onSpentWindowValueChange={timeWindowActions.setSpentWindowValue}
            onSpentWindowUnitChange={timeWindowActions.setSpentWindowUnit}
            onDueWindowValueChange={timeWindowActions.setDueWindowValue}
            onDueWindowUnitChange={timeWindowActions.setDueWindowUnit}
          />

          <Box
            sx={{
              display: "grid",
              gap: 3,
              gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1.4fr) 420px" },
              alignItems: "start",
            }}
          >
            <Stack spacing={3}>
              <UsageChart
                chartData={chartData}
                usageTags={usageTags}
                usageWindow={usageWindow}
                onUsageWindowValueChange={timeWindowActions.setUsageWindowValue}
                onUsageWindowUnitChange={timeWindowActions.setUsageWindowUnit}
              />

              <SubscriptionsList
                subscriptions={subscriptions}
                filter={subscriptionListFilter}
                onNameFilterChange={subscriptionListFilterActions.setNameFilter}
                onTagFilterChange={subscriptionListFilterActions.setTagFilter}
                onExcludedFilterChange={subscriptionListFilterActions.setExcludedFilter}
                onDelete={subscriptionActions.deleteSubscriptionById}
                onEdit={subscriptionActions.startEditingSubscription}
                onExcludedFromAnalysisChange={
                  subscriptionActions.setExcludedFromAnalysis
                }
              />
            </Stack>

            <Stack spacing={3}>
              <SubscriptionForm
                title="Add Subscription"
                submitLabel="Add subscription"
                form={form}
                isSaving={isSaving}
                onSubmit={subscriptionActions.submitSubscription}
                onFieldChange={subscriptionActions.updateField}
              />

              <UpcomingPayments payments={upcomingPayments} />
            </Stack>
          </Box>

          <EditSubscriptionDialog
            form={editForm}
            isOpen={Boolean(editingSubscriptionId)}
            isSaving={isSaving}
            onClose={subscriptionActions.cancelEditingSubscription}
            onSubmit={subscriptionActions.submitSubscriptionEdit}
            onFieldChange={subscriptionActions.updateEditField}
          />
        </Stack>
      </Container>
    </Box>
  );
}

function useDashboard(args: DashboardArgs) {
  const [, forceRender] = useReducer((value: number) => value + 1, 0);
  const cacheKey = dashboardCacheKey(args);
  const resource = getDashboardResource(cacheKey, args);
  const result = readDashboardResource(resource);

  async function refreshDashboard() {
    const refreshedResource = createDashboardResource(cacheKey, args);
    forceRender();

    try {
      await refreshedResource.promise;
    } finally {
      forceRender();
    }
  }

  return {
    data: result.data,
    isLoading: false,
    error: result.error,
    refreshDashboard,
  };
}

function dashboardCacheKey(args: DashboardArgs) {
  return JSON.stringify(args);
}

function getDashboardResource(cacheKey: string, args: DashboardArgs) {
  return dashboardResources.get(cacheKey) ?? createDashboardResource(cacheKey, args);
}

function createDashboardResource(cacheKey: string, args: DashboardArgs) {
  const resource: DashboardResource = {
    status: "pending",
    promise: getDashboard(args)
      .then((data) => {
        dashboardResources.set(cacheKey, { status: "success", data });
      })
      .catch((caught) => {
        dashboardResources.set(cacheKey, {
          status: "error",
          error:
            caught instanceof Error
              ? caught.message
              : "Could not read subscriptions from MongoDB.",
        });
      }),
  };

  dashboardResources.set(cacheKey, resource);
  return resource;
}

function readDashboardResource(resource: DashboardResource): DashboardReadResult {
  switch (resource.status) {
    case "pending":
      throw resource.promise;
    case "success":
      return { data: resource.data, error: null };
    case "error":
      return { data: null, error: resource.error };
  }
}

function useSubscriptionActions(refreshDashboard: () => Promise<void>) {
  const { form, editForm, editingSubscriptionId, dispatch } = useAppState();

  async function submitSubscription(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = parseSubscriptionForm(form);
    if (!parsed.ok) {
      dispatch({ type: "error/set", error: parsed.error });
      return;
    }

    dispatch({ type: "saving/set", isSaving: true });
    dispatch({ type: "error/set", error: null });

    try {
      await createSubscription(parsed.input);
      dispatch({ type: "form/reset", startDate: parsed.input.startDate });
      await refreshDashboard();
    } catch (caught) {
      dispatch({
        type: "error/set",
        error:
          caught instanceof Error ? caught.message : "Could not save subscription.",
      });
    } finally {
      dispatch({ type: "saving/set", isSaving: false });
    }
  }

  async function submitSubscriptionEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editForm || !editingSubscriptionId) {
      return;
    }

    const parsed = parseSubscriptionForm(editForm);
    if (!parsed.ok) {
      dispatch({ type: "error/set", error: parsed.error });
      return;
    }

    dispatch({ type: "saving/set", isSaving: true });
    dispatch({ type: "error/set", error: null });

    try {
      await updateSubscription(editingSubscriptionId, parsed.input);
      dispatch({ type: "edit/cancel" });
      await refreshDashboard();
    } catch (caught) {
      dispatch({
        type: "error/set",
        error:
          caught instanceof Error ? caught.message : "Could not update subscription.",
      });
    } finally {
      dispatch({ type: "saving/set", isSaving: false });
    }
  }

  async function deleteSubscriptionById(id: string) {
    dispatch({ type: "error/set", error: null });
    try {
      await deleteSubscription(id);
      await refreshDashboard();
    } catch (caught) {
      dispatch({
        type: "error/set",
        error:
          caught instanceof Error ? caught.message : "Could not delete subscription.",
      });
    }
  }

  async function setExcludedFromAnalysis(
    subscription: Subscription,
    excludedFromAnalysis: boolean,
  ) {
    dispatch({ type: "error/set", error: null });
    try {
      await setSubscriptionExcludedFromAnalysis(subscription.id, excludedFromAnalysis);
      await refreshDashboard();
    } catch (caught) {
      dispatch({
        type: "error/set",
        error:
          caught instanceof Error
            ? caught.message
            : "Could not update analysis exclusion.",
      });
    }
  }

  function startEditingSubscription(subscription: Subscription) {
    dispatch({
      type: "edit/start",
      id: subscription.id,
      form: formFromSubscription(subscription),
    });
  }

  function cancelEditingSubscription() {
    dispatch({ type: "edit/cancel" });
  }

  function updateField<Key extends keyof FormState>(key: Key, value: FormState[Key]) {
    dispatch({ type: "form/update", key, value });
  }

  function updateEditField<Key extends keyof FormState>(
    key: Key,
    value: FormState[Key],
  ) {
    dispatch({ type: "edit/update", key, value });
  }

  return {
    submitSubscription,
    submitSubscriptionEdit,
    deleteSubscriptionById,
    setExcludedFromAnalysis,
    startEditingSubscription,
    cancelEditingSubscription,
    updateField,
    updateEditField,
  };
}

function useTimeWindowActions() {
  const { dispatch } = useAppState();

  return {
    setSpentWindowValue(value: number) {
      dispatch({ type: "spentWindow/valueSet", value });
    },
    setSpentWindowUnit(unit: TimeUnit) {
      dispatch({ type: "spentWindow/unitSet", unit });
    },
    setDueWindowValue(value: number) {
      dispatch({ type: "dueWindow/valueSet", value });
    },
    setDueWindowUnit(unit: TimeUnit) {
      dispatch({ type: "dueWindow/unitSet", unit });
    },
    setUsageWindowValue(value: number) {
      dispatch({ type: "usageWindow/valueSet", value });
    },
    setUsageWindowUnit(unit: TimeUnit) {
      dispatch({ type: "usageWindow/unitSet", unit });
    },
  };
}

function useSubscriptionListFilterActions() {
  const { dispatch } = useAppState();

  return {
    setNameFilter(value: string | null) {
      dispatch({ type: "subscriptionListFilter/nameSet", value });
    },
    setTagFilter(value: string | null) {
      dispatch({ type: "subscriptionListFilter/tagSet", value });
    },
    setExcludedFilter(value: boolean | null) {
      dispatch({ type: "subscriptionListFilter/excludedSet", value });
    },
  };
}

function useReferenceDateActions() {
  const { dispatch } = useAppState();

  return {
    setReferenceDate(value: string | null) {
      dispatch({ type: "referenceDate/set", value });
    },
  };
}

function AppHeader({
  subscriptionCount,
  referenceDate,
  onReferenceDateChange,
}: AppHeaderProps) {
  return (
    <AppBar
      position="sticky"
      color="inherit"
      elevation={0}
      sx={{ borderBottom: 1, borderColor: "divider" }}
    >
      <Toolbar sx={{ gap: 2 }}>
        <ReceiptLongIcon color="primary" />
        <Box sx={{ flexGrow: 1 }}>
          <Stack
            direction="row"
            spacing={2}
            sx={{
              alignItems: "center",
              flexWrap: "wrap",
              minHeight: 40,
              rowGap: 1,
            }}
          >
            <Typography variant="h6">Subscription Tracker</Typography>
            <LocalizationProvider dateAdapter={AdapterDateFns}>
              <DateInputField
                label="Reference date"
                value={referenceDate}
                onChange={onReferenceDateChange}
                size="small"
                required
              />
            </LocalizationProvider>
          </Stack>
          <Typography color="text.secondary" variant="body2">
            {subscriptionCount} active subscriptions
          </Typography>
        </Box>
      </Toolbar>
    </AppBar>
  );
}

function SubscriptionTrackerSkeleton() {
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar
        position="sticky"
        color="inherit"
        elevation={0}
        sx={{ borderBottom: 1, borderColor: "divider" }}
      >
        <Toolbar sx={{ gap: 2 }}>
          <ReceiptLongIcon color="primary" />
          <Box sx={{ flexGrow: 1 }}>
            <Skeleton width={220} height={32} />
            <Skeleton width={140} height={22} />
          </Box>
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Stack spacing={3}>
          <Box
            sx={{
              display: "grid",
              gap: 2,
              gridTemplateColumns: {
                xs: "1fr",
                md: "minmax(0, 1.5fr) repeat(2, minmax(220px, 1fr))",
              },
            }}
          >
            <Skeleton variant="rounded" height={178} />
            <Skeleton variant="rounded" height={178} />
            <Skeleton variant="rounded" height={178} />
          </Box>

          <Box
            sx={{
              display: "grid",
              gap: 3,
              gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1.4fr) 420px" },
              alignItems: "start",
            }}
          >
            <Stack spacing={3}>
              <Skeleton variant="rounded" height={372} />
              <Skeleton variant="rounded" height={260} />
            </Stack>
            <Stack spacing={3}>
              <Skeleton variant="rounded" height={520} />
              <Skeleton variant="rounded" height={220} />
            </Stack>
          </Box>
        </Stack>
      </Container>
    </Box>
  );
}

function SummaryCards({
  nextPayment,
  spentTotal,
  spentWindow,
  dueTotal,
  dueWindow,
  onSpentWindowValueChange,
  onSpentWindowUnitChange,
  onDueWindowValueChange,
  onDueWindowUnitChange,
}: SummaryCardsProps) {
  return (
    <Box
      sx={{
        display: "grid",
        gap: 2,
        gridTemplateColumns: {
          xs: "1fr",
          md: "minmax(0, 1.5fr) repeat(2, minmax(220px, 1fr))",
        },
      }}
    >
      <NextPaymentCard nextPayment={nextPayment} />
      <MetricCard
        icon={<PaymentsIcon color="primary" />}
        labelStart="Spent in last"
        window={spentWindow}
        onWindowValueChange={onSpentWindowValueChange}
        onWindowUnitChange={onSpentWindowUnitChange}
        value={formatMoney(spentTotal)}
      />
      <MetricCard
        icon={<InsightsIcon color="secondary" />}
        labelStart="Due in next"
        window={dueWindow}
        onWindowValueChange={onDueWindowValueChange}
        onWindowUnitChange={onDueWindowUnitChange}
        value={formatMoney(dueTotal)}
      />
    </Box>
  );
}

function NextPaymentCard({ nextPayment }: NextPaymentCardProps) {
  return (
    <Card sx={{ bgcolor: "primary.dark", color: "primary.contrastText" }}>
      <CardContent>
        <Stack direction="row" spacing={2} sx={{ alignItems: "flex-start" }}>
          <CalendarMonthIcon />
          <Box sx={{ minWidth: 0 }}>
            <Typography color="primary.light" variant="overline">
              Next payment
            </Typography>
            {nextPayment ? (
              <>
                <Typography variant="h4" sx={{ mt: 0.5 }}>
                  {nextPayment.name}
                </Typography>
                <Typography sx={{ mt: 1 }}>
                  {formatMoney(nextPayment.amount, nextPayment.currency)} on{" "}
                  {formatDateLabel(nextPayment.date)}
                </Typography>
                <Chip
                  label={formatDays(daysUntil(nextPayment.date))}
                  sx={{
                    mt: 2,
                    bgcolor: "rgba(255,255,255,0.16)",
                    color: "inherit",
                  }}
                />
              </>
            ) : (
              <Typography variant="h5" sx={{ mt: 1 }}>
                No upcoming payments
              </Typography>
            )}
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

function UsageChart({
  chartData,
  usageTags,
  usageWindow,
  onUsageWindowValueChange,
  onUsageWindowUnitChange,
}: UsageChartProps) {
  return (
    <Paper sx={{ p: 3 }}>
      <UsageChartHeader
        usageWindow={usageWindow}
        onUsageWindowValueChange={onUsageWindowValueChange}
        onUsageWindowUnitChange={onUsageWindowUnitChange}
      />
      <Box sx={{ height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ left: 8, right: 8 }}>
            <CartesianGrid strokeDasharray="4 4" vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickFormatter={(value) => `EUR ${value}`}
            />
            <Tooltip
              formatter={(value, name) => [formatMoney(Number(value)), String(name)]}
            />
            <Legend />
            {usageTags.map((tag, index) => (
              <Bar
                key={tag}
                dataKey={tag}
                stackId="usage"
                fill={TAG_COLORS[index % TAG_COLORS.length]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </Box>
    </Paper>
  );
}

function UsageChartHeader({
  usageWindow,
  onUsageWindowValueChange,
  onUsageWindowUnitChange,
}: UsageChartHeaderProps) {
  return (
    <Stack
      direction="row"
      sx={{
        alignItems: "center",
        justifyContent: "space-between",
        mb: 2,
      }}
    >
      <Box>
        <Typography variant="h5">Usage Over Time</Typography>
        <Typography color="text.secondary" variant="body2">
          Subscription charges by selected period
        </Typography>
      </Box>
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: "center", flexWrap: "wrap" }}
      >
        <Typography color="text.secondary" variant="body2">
          Last
        </Typography>
        <TimeWindowEditor
          ariaLabel="Usage over time window"
          window={usageWindow}
          onValueChange={onUsageWindowValueChange}
          onUnitChange={onUsageWindowUnitChange}
        />
      </Stack>
    </Stack>
  );
}

function SubscriptionsList({
  subscriptions,
  filter,
  onNameFilterChange,
  onTagFilterChange,
  onExcludedFilterChange,
  onDelete,
  onEdit,
  onExcludedFromAnalysisChange,
}: SubscriptionsListProps) {
  return (
    <Paper sx={{ p: 3 }}>
      <Stack spacing={2} sx={{ mb: 2 }}>
        <Typography variant="h5">Subscriptions</Typography>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          sx={{ alignItems: { xs: "stretch", sm: "center" } }}
        >
          <DebouncedTextField
            size="small"
            label="Name regex"
            value={filter.name}
            onDebouncedChange={onNameFilterChange}
            sx={{ flexGrow: 1 }}
          />
          <DebouncedTextField
            size="small"
            label="Tag regex"
            value={filter.tag}
            onDebouncedChange={onTagFilterChange}
            sx={{ flexGrow: 1 }}
          />
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel id="subscription-excluded-filter-label">Excluded</InputLabel>
            <Select
              labelId="subscription-excluded-filter-label"
              label="Excluded"
              value={excludedFilterValue(filter.excludedFromAnalysis)}
              onChange={(event: SelectChangeEvent) =>
                onExcludedFilterChange(parseExcludedFilterValue(event.target.value))
              }
            >
              <MenuItem value="all">All</MenuItem>
              <MenuItem value="yes">Yes</MenuItem>
              <MenuItem value="no">No</MenuItem>
            </Select>
          </FormControl>
        </Stack>
      </Stack>
      {subscriptions.length === 0 ? (
        <EmptyState />
      ) : (
        <Stack divider={<Divider flexItem />} spacing={0}>
          {subscriptions.map((subscription) => (
            <SubscriptionRow
              key={subscription.id}
              subscription={subscription}
              onDelete={onDelete}
              onEdit={onEdit}
              onExcludedFromAnalysisChange={onExcludedFromAnalysisChange}
            />
          ))}
        </Stack>
      )}
    </Paper>
  );
}

function SubscriptionRow({
  subscription,
  onDelete,
  onEdit,
  onExcludedFromAnalysisChange,
}: SubscriptionRowProps) {
  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: "center", py: 1.75 }}>
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: "center", flexWrap: "wrap" }}
        >
          <Typography sx={{ fontWeight: 700 }}>{subscription.name}</Typography>
          <Chip size="small" label={cycleLabel(subscription.billingCycle)} />
          {subscription.excludedFromAnalysis ? (
            <Chip size="small" color="warning" label="Excluded" />
          ) : null}
        </Stack>
        <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: "wrap", rowGap: 1 }}>
          {subscription.tags.map((tag) => (
            <Chip
              key={tag}
              size="small"
              icon={<LocalOfferIcon />}
              label={tag}
              variant="outlined"
            />
          ))}
        </Stack>
      </Box>
      <Box sx={{ textAlign: "right" }}>
        <Typography sx={{ fontWeight: 800 }}>
          {formatMoney(subscription.price, subscription.currency)}
        </Typography>
        <Typography color="text.secondary" variant="body2">
          since {formatDateLabel(subscription.startDate)}
        </Typography>
        {subscription.endDate ? (
          <Typography color="text.secondary" variant="body2">
            until {formatDateLabel(subscription.endDate)}
          </Typography>
        ) : null}
      </Box>
      <FormControlLabel
        control={
          <Switch
            checked={subscription.excludedFromAnalysis}
            onChange={(event) =>
              onExcludedFromAnalysisChange(subscription, event.target.checked)
            }
          />
        }
        label="Exclude"
        sx={{ mr: 0 }}
      />
      <IconButton
        aria-label={`Edit ${subscription.name}`}
        onClick={() => onEdit(subscription)}
      >
        <EditIcon />
      </IconButton>
      <IconButton
        aria-label={`Delete ${subscription.name}`}
        onClick={() => onDelete(subscription.id)}
      >
        <DeleteIcon />
      </IconButton>
    </Stack>
  );
}

function SubscriptionForm({
  title,
  submitLabel,
  form,
  isSaving,
  onSubmit,
  onFieldChange,
}: SubscriptionFormProps) {
  return (
    <Paper component="form" onSubmit={onSubmit} sx={{ p: 3 }}>
      <Stack spacing={2.25}>
        <Typography variant="h5">{title}</Typography>
        <SubscriptionFields form={form} onFieldChange={onFieldChange} />
        <Button
          type="submit"
          variant="contained"
          size="large"
          startIcon={<AddIcon />}
          disabled={isSaving}
        >
          {submitLabel}
        </Button>
      </Stack>
    </Paper>
  );
}

function EditSubscriptionDialog({
  form,
  isOpen,
  isSaving,
  onClose,
  onSubmit,
  onFieldChange,
}: EditSubscriptionDialogProps) {
  if (!form) {
    return null;
  }

  return (
    <Dialog open={isOpen} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Edit Subscription</DialogTitle>
      <Box component="form" onSubmit={onSubmit}>
        <DialogContent>
          <Stack spacing={2.25} sx={{ pt: 1 }}>
            <SubscriptionFields form={form} onFieldChange={onFieldChange} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={isSaving}>
            Save changes
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

function SubscriptionFields({ form, onFieldChange }: SubscriptionFieldsProps) {
  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <TextField
        label="Name"
        value={form.name ?? ""}
        onChange={(event) =>
          onFieldChange("name", nullableInputValue(event.target.value))
        }
        required
      />
      <DebouncedNumberField
        label="Price"
        value={form.price}
        onDebouncedChange={(value) => onFieldChange("price", nullableInputValue(value))}
        slotProps={{
          htmlInput: { min: 0, step: "0.01" },
          input: {
            startAdornment: <InputAdornment position="start">EUR</InputAdornment>,
          },
        }}
        required
      />
      <DateInputField
        label="Start day"
        value={form.startDate}
        onChange={(value) => onFieldChange("startDate", value)}
        required
      />
      <DateInputField
        label="Cancellation date"
        value={form.endDate}
        onChange={(value) => onFieldChange("endDate", value)}
      />
      <FormControl>
        <InputLabel id="billing-cycle-label">Billing cycle</InputLabel>
        <Select
          labelId="billing-cycle-label"
          label="Billing cycle"
          value={form.billingCycle}
          onChange={(event: SelectChangeEvent) =>
            onFieldChange("billingCycle", event.target.value as BillingCycle)
          }
        >
          <MenuItem value="weekly">Weekly</MenuItem>
          <MenuItem value="monthly">Monthly</MenuItem>
          <MenuItem value="quarterly">Quarterly</MenuItem>
          <MenuItem value="semiannual">Every 6 months</MenuItem>
          <MenuItem value="yearly">Yearly</MenuItem>
        </Select>
      </FormControl>
      <TextField
        label="Tags"
        value={form.tags ?? ""}
        onChange={(event) =>
          onFieldChange("tags", nullableInputValue(event.target.value))
        }
        placeholder="work, family, streaming"
      />
      <FormControlLabel
        control={
          <Switch
            checked={form.excludedFromAnalysis}
            onChange={(event) =>
              onFieldChange("excludedFromAnalysis", event.target.checked)
            }
          />
        }
        label="Exclude from analysis"
      />
    </LocalizationProvider>
  );
}

function DateInputField({
  label,
  value,
  size,
  required,
  onChange,
}: DateInputFieldProps) {
  return (
    <DatePicker
      label={label}
      value={dateInputValueToDate(value)}
      onChange={(date) => onChange(dateToDateInputValue(date))}
      format="dd/MM/yy"
      slotProps={{
        textField: {
          required,
          size,
        },
      }}
    />
  );
}

function UpcomingPayments({ payments }: UpcomingPaymentsProps) {
  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" sx={{ mb: 2 }}>
        Upcoming
      </Typography>
      {payments.length === 0 ? (
        <Typography color="text.secondary">No payments queued.</Typography>
      ) : (
        <Stack spacing={1.5}>
          {payments.map((payment) => (
            <Stack
              key={`${payment.subscriptionId}-${payment.date}`}
              direction="row"
              spacing={2}
              sx={{ justifyContent: "space-between" }}
            >
              <Box>
                <Typography sx={{ fontWeight: 700 }}>{payment.name}</Typography>
                <Typography color="text.secondary" variant="body2">
                  {formatDateLabel(payment.date)}
                </Typography>
              </Box>
              <Typography sx={{ fontWeight: 800 }}>
                {formatMoney(payment.amount, payment.currency)}
              </Typography>
            </Stack>
          ))}
        </Stack>
      )}
    </Paper>
  );
}

function MetricCard({
  icon,
  labelStart,
  window,
  onWindowValueChange,
  onWindowUnitChange,
  value,
}: MetricCardProps) {
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <Box>{icon}</Box>
          <Box>
            <Stack
              direction="row"
              spacing={1}
              sx={{ alignItems: "center", flexWrap: "wrap" }}
            >
              <Typography color="text.secondary" variant="body2">
                {labelStart}
              </Typography>
              <TimeWindowEditor
                ariaLabel={`${labelStart} window`}
                window={window}
                onValueChange={onWindowValueChange}
                onUnitChange={onWindowUnitChange}
              />
            </Stack>
            <Typography variant="h4" sx={{ mt: 0.5 }}>
              {value}
            </Typography>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

function TimeWindowEditor({
  ariaLabel,
  window,
  onValueChange,
  onUnitChange,
}: TimeWindowEditorProps) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
      <DebouncedNumberField
        aria-label={`${ariaLabel} value`}
        size="small"
        value={window.value}
        slotProps={{ htmlInput: { min: 1, max: 365 } }}
        onDebouncedChange={(value) => {
          if (value.trim() === "") {
            return;
          }
          onValueChange(Number(value) || 1);
        }}
        sx={{
          width: 68,
          "& .MuiInputBase-input": {
            py: 0.25,
            textAlign: "center",
            fontWeight: 700,
          },
        }}
      />
      <Select
        aria-label={`${ariaLabel} unit`}
        size="small"
        value={window.unit}
        onChange={(event: SelectChangeEvent) =>
          onUnitChange(event.target.value as TimeUnit)
        }
        sx={{
          minWidth: 104,
          "& .MuiSelect-select": {
            py: 0.25,
            fontWeight: 700,
          },
        }}
      >
        <MenuItem value="days">days</MenuItem>
        <MenuItem value="weeks">weeks</MenuItem>
        <MenuItem value="months">months</MenuItem>
        <MenuItem value="years">years</MenuItem>
      </Select>
    </Stack>
  );
}

function EmptyState() {
  return (
    <Stack
      spacing={1}
      sx={{
        alignItems: "center",
        justifyContent: "center",
        minHeight: 180,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.default",
      }}
    >
      <ReceiptLongIcon color="disabled" />
      <Typography sx={{ fontWeight: 700 }}>No subscriptions yet</Typography>
      <Typography color="text.secondary" variant="body2">
        Add one from the panel on the right.
      </Typography>
    </Stack>
  );
}

function cycleLabel(cycle: BillingCycle) {
  const labels: Record<BillingCycle, string> = {
    weekly: "Weekly",
    monthly: "Monthly",
    quarterly: "Quarterly",
    semiannual: "Every 6 months",
    yearly: "Yearly",
  };
  return labels[cycle];
}

function formatDays(days: number) {
  if (days === 0) {
    return "Today";
  }
  if (days === 1) {
    return "Tomorrow";
  }
  return `${days} days`;
}

function nullableInputValue(value: string) {
  return value.trim() ? value : null;
}

function parseDashboardReferenceDate(value: string | null) {
  return (value ? parseDateInput(value) : null) ?? todayIsoDate();
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function excludedFilterValue(value: boolean | null): ExcludedFilterValue {
  if (value === true) {
    return "yes";
  }

  if (value === false) {
    return "no";
  }

  return "all";
}

function parseExcludedFilterValue(value: string): boolean | null {
  if (value === "yes") {
    return true;
  }

  if (value === "no") {
    return false;
  }

  return null;
}

function getUsageTags(series: UsagePoint[]) {
  return Array.from(
    new Set(series.flatMap((point) => Object.keys(point.tagTotals))),
  ).sort((first, second) => first.localeCompare(second));
}

function buildUsageChartData(series: UsagePoint[]) {
  return series.map((point) => {
    const chartPoint: ChartPoint = {
      label: point.label,
      total: Number(point.total),
    };

    for (const [tag, total] of Object.entries(point.tagTotals)) {
      chartPoint[tag] = Number(total);
    }

    return chartPoint;
  });
}

function dateInputValueToDate(value: string | null) {
  const isoDate = value ? parseDateInput(value) : null;
  return isoDate ? new Date(`${isoDate}T00:00:00`) : null;
}

function dateToDateInputValue(value: Date | null) {
  if (!value || Number.isNaN(value.getTime())) {
    return null;
  }

  const isoDate = [
    value.getFullYear().toString().padStart(4, "0"),
    (value.getMonth() + 1).toString().padStart(2, "0"),
    value.getDate().toString().padStart(2, "0"),
  ].join("-");

  return formatDateInputFromIso(isoDate);
}

function parseSubscriptionForm(form: FormState): ParsedSubscriptionForm {
  const name = form.name?.trim() ?? "";
  const priceText = form.price?.trim() ?? "";
  const endDateText = form.endDate?.trim() ?? "";
  const price = Number(priceText);
  const startDate = form.startDate ? parseDateInput(form.startDate) : null;
  const endDate = endDateText ? parseDateInput(endDateText) : null;

  if (!name || !Number.isFinite(price) || price <= 0) {
    return {
      ok: false,
      error: "Add a subscription name and a price greater than zero.",
    };
  }

  if (!startDate || (endDateText && !endDate)) {
    return {
      ok: false,
      error: "Use DD/MM/YY for start day and cancellation date.",
    };
  }

  if (endDate && endDate < startDate) {
    return {
      ok: false,
      error: "Cancellation date must be on or after the start day.",
    };
  }

  return {
    ok: true,
    input: {
      name,
      price: priceText,
      startDate,
      endDate,
      billingCycle: form.billingCycle,
      tags: parseTagInput(form.tags),
      excludedFromAnalysis: form.excludedFromAnalysis,
    },
  };
}

function formFromSubscription(subscription: Subscription): FormState {
  return {
    name: subscription.name,
    price: subscription.price,
    startDate: formatDateInputFromIso(subscription.startDate),
    endDate: subscription.endDate ? formatDateInputFromIso(subscription.endDate) : null,
    billingCycle: subscription.billingCycle,
    tags: subscription.tags.length > 0 ? subscription.tags.join(", ") : null,
    excludedFromAnalysis: subscription.excludedFromAnalysis,
  };
}

function parseTagInput(value: string | null) {
  return (value ?? "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}
