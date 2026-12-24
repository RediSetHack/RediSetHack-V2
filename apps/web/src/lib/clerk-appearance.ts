const label = { textTransform: "lowercase", fontWeight: 700 } as const;
const button = {
  ...label,
  color: "var(--neo-ink)",
  border: "var(--neo-border)",
  boxShadow: "var(--neo-shadow-md)",
  backgroundImage: "none",
  "@media (prefers-reduced-motion: no-preference)": {
    "&:hover": {
      transform: "translate(2px, 2px)",
      boxShadow: "var(--neo-shadow-md-hover)",
    },
    "&:active": { transform: "translate(4px, 4px)", boxShadow: "none" },
  },
};
const input = {
  border: "var(--neo-border)",
  borderRadius: "var(--neo-radius-sm)",
  boxShadow: "var(--neo-shadow-sm)",
  "&:focus": { outline: "var(--neo-border)", outlineOffset: "4px" },
};
export const clerkAppearance = {
  variables: {
    colorPrimary: "var(--neo-coral)",
    colorForeground: "var(--neo-ink)",
    colorMutedForeground: "var(--neo-muted)",
    colorBackground: "var(--neo-surface)",
    colorInput: "var(--neo-surface)",
    colorInputForeground: "var(--neo-ink)",
    borderRadius: "var(--neo-radius-md)",
    fontFamily: "var(--font-dm-sans), sans-serif",
  },
  elements: {
    rootBox: { width: "100%" },
    cardBox: {
      width: "100%",
      boxShadow: "none",
      overflow: "visible",
      borderWidth: 0,
    },
    card: { width: "100%", boxShadow: "none", borderWidth: 0, padding: "0" },
    headerTitle: label,
    formFieldLabel: label,
    dividerText: label,
    socialButtonsBlockButton: {
      ...button,
      backgroundColor: "var(--neo-surface)",
    },
    formButtonPrimary: { ...button, backgroundColor: "var(--neo-coral)" },
    formFieldInput: input,
    otpInput: input,
    footer: { background: "var(--neo-surface)" },
    footerActionLink: {
      ...label,
      color: "var(--neo-ink)",
      textDecoration: "underline",
    },
  },
};
