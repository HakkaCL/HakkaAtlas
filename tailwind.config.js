/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: "#F7F4EE",
          elevated: "#FBF9F4",
          warm: "#EFECE4",
          border: "#DFD8CA",
          borderStrong: "#C8BFB0",
        },
        ink: {
          DEFAULT: "#1B2028",
          secondary: "#4F5866",
          muted: "#7C8491",
        },
        seal: {
          DEFAULT: "#B83B28",
          hover: "#9E2E1D",
          soft: "#F7E5E1",
        },
        indigoAtlas: {
          DEFAULT: "#244C6E",
          soft: "#E4EDF4",
        },
        malachite: {
          DEFAULT: "#2A7B68",
          soft: "#E2F1ED",
        },
        ochre: {
          DEFAULT: "#C48324",
          soft: "#F8EEDB",
        },
      },
      fontFamily: {
        serif: [
          '"Noto Serif TC"',
          '"Source Han Serif TC"',
          '"Songti TC"',
          "Georgia",
          "serif",
        ],
        sans: [
          '"Inter"',
          '"Noto Sans TC"',
          '"PingFang TC"',
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
        ipa: [
          '"HakkaAtlas IPA"',
          '"Charis SIL"',
          '"Gentium Plus"',
          '"Doulos SIL"',
          '"Noto Sans TC"',
          '"PingFang TC"',
          "serif",
        ],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        atlas: "0 8px 30px rgba(27, 32, 40, 0.08), 0 1px 3px rgba(27, 32, 40, 0.04)",
        atlasSm: "0 2px 10px rgba(27, 32, 40, 0.06)",
      },
    },
  },
  plugins: [],
};
