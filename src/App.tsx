import { AppStateProvider } from "./lib/appState";
import { MongoUriGate } from "./lib/MongoUriGate";
import { SubscriptionTrackerPage } from "./lib/SubscriptionTrackerPage";

function App() {
  return (
    <MongoUriGate>
      <AppStateProvider>
        <SubscriptionTrackerPage />
      </AppStateProvider>
    </MongoUriGate>
  );
}

export default App;
