"use client";

import { Component, type ReactNode } from "react";

/**
 * Keeps one broken section from taking the whole page down (e.g. a chart
 * meeting unexpected data). Shows a small note instead and logs the error.
 */
export class ErrorBoundary extends Component<{ children: ReactNode; label?: string; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn(`[section failed${this.props.label ? `: ${this.props.label}` : ""}]`, err);
  }
  render() {
    if (this.state.failed) return this.props.fallback ?? <p className="th-muted th-small">{this.props.label ? `${this.props.label} couldn't be shown.` : "This section couldn't be shown."} Your result is not affected.</p>;
    return this.props.children;
  }
}
