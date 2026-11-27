import next from "eslint-config-next";

const config = [
  { ignores: ["legacy/**", ".next/**", "node_modules/**", "scripts/**"] },
  ...next,
  {
    // These React Compiler advisory rules flag patterns that are intentional
    // here (timers/animation loops that set state in effects, refs read in
    // event-driven game UIs). The project does not use the React Compiler,
    // so they are kept visible as warnings instead of failing the lint.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/immutability": "warn",
    },
  },
];

export default config;
