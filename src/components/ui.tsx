import styled, { css, keyframes } from "styled-components";
import { theme } from "../lib/theme";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export const Button = styled.button<{ $variant?: ButtonVariant; $block?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border: 1px solid transparent;
  border-radius: ${theme.radius.pill};
  padding: 0.7rem 1.4rem;
  font: inherit;
  font-size: 0.9rem;
  font-weight: 550;
  cursor: pointer;
  transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease;
  width: ${(p) => (p.$block ? "100%" : "auto")};

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  ${(p) =>
    p.$variant === "secondary"
      ? css`
          background: ${theme.color.ink100};
          color: ${theme.color.ink800};
          &:hover:not(:disabled) {
            background: ${theme.color.ink200};
          }
        `
      : p.$variant === "ghost"
        ? css`
            background: transparent;
            color: ${theme.color.ink600};
            border-color: ${theme.color.ink200};
            &:hover:not(:disabled) {
              border-color: ${theme.color.ink400};
              color: ${theme.color.ink900};
            }
          `
        : p.$variant === "danger"
          ? css`
              background: transparent;
              color: ${theme.color.danger};
              border-color: ${theme.color.danger}55;
              &:hover:not(:disabled) {
                background: ${theme.color.danger}0d;
              }
            `
          : css`
              background: ${theme.color.leaf500};
              color: ${theme.color.white};
              &:hover:not(:disabled) {
                background: ${theme.color.leaf600};
              }
            `}
`;

export const Card = styled.div<{ $interactive?: boolean }>`
  background: ${theme.color.white};
  border: 1px solid ${theme.color.ink100};
  border-radius: ${theme.radius.lg};
  box-shadow: ${theme.shadow.card};
  transition: box-shadow 200ms ease, transform 200ms ease;

  ${(p) =>
    p.$interactive &&
    css`
      &:hover {
        box-shadow: ${theme.shadow.lift};
        transform: translateY(-2px);
      }
    `}
`;

const tones = {
  neutral: [theme.color.ink100, theme.color.ink600],
  good: [theme.color.leaf50, theme.color.leaf600],
  warn: [theme.color.clay100, theme.color.clay500],
  bad: ["#fdecef", theme.color.danger],
} as const;

export const Badge = styled.span<{ $tone?: keyof typeof tones }>`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  border-radius: ${theme.radius.pill};
  padding: 0.2rem 0.6rem;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-transform: capitalize;
  background: ${(p) => tones[p.$tone ?? "neutral"][0]};
  color: ${(p) => tones[p.$tone ?? "neutral"][1]};
`;

export const Input = styled.input`
  width: 100%;
  border: 1px solid ${theme.color.ink200};
  border-radius: ${theme.radius.md};
  padding: 0.65rem 0.85rem;
  font: inherit;
  font-size: 0.95rem;
  background: ${theme.color.white};
  color: ${theme.color.ink900};

  &::placeholder {
    color: ${theme.color.ink400};
  }
  &:focus {
    outline: none;
    border-color: ${theme.color.leaf500};
    box-shadow: 0 0 0 3px ${theme.color.leaf50};
  }
  &[aria-invalid="true"] {
    border-color: ${theme.color.danger};
  }
`;

export const Textarea = styled(Input).attrs({ as: "textarea" })`
  min-height: 7rem;
  resize: vertical;
`;

export const Select = styled(Input).attrs({ as: "select" })`
  cursor: pointer;
`;

export const Label = styled.label`
  display: block;
  font-size: 0.82rem;
  font-weight: 600;
  color: ${theme.color.ink600};
  margin-bottom: 0.35rem;
`;

export const ErrorText = styled.p`
  margin: 0.35rem 0 0;
  font-size: 0.8rem;
  color: ${theme.color.danger};
`;

const spin = keyframes`to { transform: rotate(360deg); }`;

export const Spinner = styled.span`
  display: inline-block;
  width: 1rem;
  height: 1rem;
  border: 2px solid ${theme.color.ink200};
  border-top-color: ${theme.color.leaf500};
  border-radius: 50%;
  animation: ${spin} 700ms linear infinite;
`;
