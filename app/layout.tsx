import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Inter, Newsreader, Space_Grotesk } from "next/font/google";
import { ChatProvider } from "@/components/ChatProvider";
import { InviteUrlKeeper } from "@/components/InviteUrlKeeper";
import { defaultSkin, SKIN_BOOT_SCRIPT } from "@/lib/skin";
import "./theme.css";

// Self-hosted at build time by next/font; app/theme.css reads the two variables with system fallbacks.
const newsreader = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], display: "swap", variable: "--font-newsreader" });
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
// The PixelBytes look's fonts. Not preloaded: browsers fetch a font file only when text uses it,
// so the default look downloads none of these.
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], display: "swap", preload: false, variable: "--font-space-grotesk" });
const plexSans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], display: "swap", preload: false, variable: "--font-plex-sans" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], display: "swap", preload: false, variable: "--font-plex-mono" });

// The favicon is the profile photo (no photo: the browser shows its default icon).
export const metadata: Metadata = { title: "Ask about this candidate", icons: { icon: "/api/photo" } };

// The page title ("Ask about <name>") comes from the profile, so app/page.tsx
// renders it as a <title> once the corpus is read. Cache Components forbids
// reading the corpus in generateMetadata().
// ChatProvider keeps the conversation in memory above the pages, so it survives client navigation
// to /about or /how-it-works and back; a full reload starts a fresh chat.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-skin is the operator's default (CVAI_SKIN); the boot script swaps in a visitor's saved choice
    // before paint, so React is told the attribute may differ at hydration.
    <html
      lang="en"
      className={[newsreader, inter, spaceGrotesk, plexSans, plexMono].map((f) => f.variable).join(" ")}
      data-skin={defaultSkin()}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SKIN_BOOT_SCRIPT }} />
      </head>
      <body>
        <InviteUrlKeeper />
        <ChatProvider>{children}</ChatProvider>
      </body>
    </html>
  );
}
