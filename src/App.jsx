import { BrowserRouter as Router, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import "@fontsource/inter"; // Sans-serif
import "@fontsource/dm-serif-display"; // Serif

import { getRoutes } from "./routes";

const IS_MAINTENANCE = false; // Set to false to re-enable the app

export default function App() {
  if (IS_MAINTENANCE) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "100vh",
          fontFamily: "Inter, sans-serif",
          fontSize: "1.25rem",
        }}
      >
        Please contact support
      </div>
    );
  }

  return (
    <AuthProvider>
      <Router>
        <RoutesWithAuth />
      </Router>
    </AuthProvider>
  );
}

// Wrapper to access context
function RoutesWithAuth() {
  const { user } = useAuth();
  return <Routes>{getRoutes(user)}</Routes>;
}
