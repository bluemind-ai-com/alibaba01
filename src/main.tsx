import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppRouter } from "./router";
import "./styles/global.css";
import "./styles/navigation.css";
import "./styles/customerExperience.css";
import { installNavigation } from "./navigation";
import { NavigationDrafts } from "./hooks/useNavigationDraft";
import { reportPageError } from "./errors/errorModel";
import { I18nextProvider } from "react-i18next";
import { i18n, initializeI18n } from "./i18n";

installNavigation();

void initializeI18n().then(() => {
  createRoot(document.getElementById("root")!, { onCaughtError: reportPageError }).render(
    <StrictMode>
      <I18nextProvider i18n={i18n}><NavigationDrafts><AppRouter /></NavigationDrafts></I18nextProvider>
    </StrictMode>,
  );
});
