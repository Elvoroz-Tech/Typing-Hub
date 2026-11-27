import type { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { A11yPanel } from "@/components/a11y/A11yPanel";

export const metadata: Metadata = {
  title: "Accessibility settings",
  description: `Make ${siteConfig.name} easier to read and use: bigger text, a dyslexia-friendly font, high contrast, colour-blind safe typing colours, reduced motion and keyboard shortcuts.`,
  alternates: { canonical: "/accessibility" },
};

export default function AccessibilityPage() {
  return (
    <div className="th-container th-page th-page-narrow">
      <h1>Accessibility</h1>
      <p className="th-muted">
        Change how {siteConfig.name} looks and moves. Every setting applies straight away, works on every page, the typing test and the games, and is saved on this device. You can also open these settings from the round button at the bottom corner of any page.
      </p>
      <A11yPanel />

      <div className="th-prose" style={{ marginTop: "2.5rem" }}>
        <h2>Keyboard shortcuts</h2>
        <table>
          <thead><tr><th>Keys</th><th>What it does</th></tr></thead>
          <tbody>
            <tr><td><kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>A</kbd></td><td>Open or close accessibility settings</td></tr>
            <tr><td><kbd>Ctrl</kbd> + <kbd>K</kbd> or <kbd>/</kbd></td><td>Search every exam, game and page</td></tr>
            <tr><td><kbd>Esc</kbd></td><td>Close a dialog, or release the locked word in a game</td></tr>
            <tr><td><kbd>Enter</kbd></td><td>Fire a game’s special power when its meter is full</td></tr>
          </tbody>
        </table>

        <h2>What we already do</h2>
        <ul>
          <li>Body text uses Atkinson Hyperlegible, a typeface designed for low-vision readers, and grows on larger screens.</li>
          <li>Hindi passages are coloured word by word so matras and conjuncts never break apart.</li>
          <li>Every control works with a keyboard, has a visible focus outline and a screen-reader label.</li>
          <li>Mistakes are shown with a wavy underline as well as colour, so you never rely on colour alone.</li>
          <li>Your device’s “reduce motion” setting is respected unless you choose otherwise above.</li>
        </ul>

        <h2>Something still hard to use?</h2>
        <p>
          Tell us what got in the way and which device or screen reader you use. We read every message. <Link href="/contact-us">Contact us</Link> or write to <a href={`mailto:${siteConfig.supportEmail}`}>{siteConfig.supportEmail}</a>.
        </p>
      </div>
    </div>
  );
}
