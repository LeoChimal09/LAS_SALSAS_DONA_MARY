"use client";

import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import type { ReactNode } from "react";

const appTheme = createTheme({
  palette: {
    mode: "light",
    primary: { main: "#b5312f", light: "#cf4a41", dark: "#8d2420" },
    secondary: { main: "#8aad2c", light: "#a3c942", dark: "#6e8a22" },
    warning: { main: "#b9862a", light: "#d9ab59" },
    background: { default: "#f6f1e7", paper: "#fffdf8" },
    text: { primary: "#22180f", secondary: "#6f5c47" },
    divider: "#d9c7aa",
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: '"Segoe UI", "Helvetica Neue", Arial, sans-serif',
    button: { textTransform: "none", fontWeight: 700 },
  },
});

export default function MuiThemeProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}
