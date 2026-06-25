import { useEffect, useReducer } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  Alert,
  Box,
  Button,
  Container,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { isMongoUriConfigured, saveMongoUri } from "./mongoConfig";

type MongoUriGateProps = {
  children: ReactNode;
};

type MongoUriGateState = {
  status: "checking" | "configured" | "missing";
  mongoUri: string | null;
  error: string | null;
  isSaving: boolean;
};

type MongoUriGateAction =
  | { type: "configured/set"; isConfigured: boolean }
  | { type: "mongoUri/set"; mongoUri: string | null }
  | { type: "saving/set"; isSaving: boolean }
  | { type: "error/set"; error: string | null };

const initialState: MongoUriGateState = {
  status: "checking",
  mongoUri: null,
  error: null,
  isSaving: false,
};

export function MongoUriGate({ children }: MongoUriGateProps) {
  const [state, dispatch] = useReducer(mongoUriGateReducer, initialState);

  useEffect(() => {
    let isActive = true;

    isMongoUriConfigured()
      .then((isConfigured) => {
        if (isActive) {
          dispatch({ type: "configured/set", isConfigured });
        }
      })
      .catch((caught) => {
        if (isActive) {
          dispatch({
            type: "error/set",
            error:
              caught instanceof Error
                ? caught.message
                : "Could not check MongoDB configuration.",
          });
          dispatch({ type: "configured/set", isConfigured: false });
        }
      });

    return () => {
      isActive = false;
    };
  }, []);

  async function submitMongoUri(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const mongoUri = state.mongoUri?.trim() ?? "";
    if (!mongoUri) {
      dispatch({ type: "error/set", error: "MongoDB URI is required." });
      return;
    }

    dispatch({ type: "saving/set", isSaving: true });
    dispatch({ type: "error/set", error: null });

    try {
      await saveMongoUri(mongoUri);
      dispatch({ type: "configured/set", isConfigured: true });
    } catch (caught) {
      dispatch({
        type: "error/set",
        error: caught instanceof Error ? caught.message : "Could not save MongoDB URI.",
      });
    } finally {
      dispatch({ type: "saving/set", isSaving: false });
    }
  }

  if (state.status === "checking") {
    return <MongoUriGateSkeleton />;
  }

  if (state.status === "configured") {
    return children;
  }

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Container maxWidth="sm" sx={{ py: 8 }}>
        <Paper component="form" onSubmit={submitMongoUri} sx={{ p: 3 }}>
          <Stack spacing={2.5}>
            <Box>
              <Typography variant="h5">MongoDB connection</Typography>
              <Typography color="text.secondary" variant="body2">
                Enter your MongoDB URI once. It will be saved in this app's local
                config.
              </Typography>
            </Box>

            {state.error ? <Alert severity="error">{state.error}</Alert> : null}

            <TextField
              label="MongoDB URI"
              type="password"
              value={state.mongoUri ?? ""}
              onChange={(event) =>
                dispatch({
                  type: "mongoUri/set",
                  mongoUri: nullableInputValue(event.target.value),
                })
              }
              required
              fullWidth
            />

            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={state.isSaving}
            >
              Save connection
            </Button>
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}

function MongoUriGateSkeleton() {
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Container maxWidth="sm" sx={{ py: 8 }}>
        <Skeleton variant="rounded" height={260} />
      </Container>
    </Box>
  );
}

function mongoUriGateReducer(
  state: MongoUriGateState,
  action: MongoUriGateAction,
): MongoUriGateState {
  switch (action.type) {
    case "configured/set":
      return {
        ...state,
        status: action.isConfigured ? "configured" : "missing",
      };
    case "mongoUri/set":
      return { ...state, mongoUri: action.mongoUri };
    case "saving/set":
      return { ...state, isSaving: action.isSaving };
    case "error/set":
      return { ...state, error: action.error };
  }
}

function nullableInputValue(value: string) {
  return value.trim() ? value : null;
}
