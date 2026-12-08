import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { FavoriteProvider } from "./contexts/FavoriteContext";
import { UnitProvider } from "./contexts/UnitContext";
import "./index.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        {/* FavoriteProvider는 useAuth를 쓰므로 AuthProvider 안쪽에 둡니다 */}
        <FavoriteProvider>
          <UnitProvider>
            <App />
          </UnitProvider>
        </FavoriteProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);