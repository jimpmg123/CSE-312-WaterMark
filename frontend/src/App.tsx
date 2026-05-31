import { useState } from "react";
import { FileCheck2, ImagePlus, Info, KeyRound, Wand2 } from "lucide-react";
import Layout, { NavItem } from "./components/Layout";
import GeneratePage from "./pages/GeneratePage";
import EmbedPage from "./pages/EmbedPage";
import VerifyPage from "./pages/VerifyPage";
import ExplanationPage from "./pages/ExplanationPage";
import KeyDemoPage from "./pages/KeyDemoPage";

type PageKey = "generate" | "embed" | "verify" | "key-demo" | "explain";

const navItems: NavItem<PageKey>[] = [
  { key: "generate", label: "Generate & Watermark", icon: Wand2 },
  { key: "embed", label: "Manual Embed", icon: ImagePlus },
  { key: "verify", label: "Verify Watermark", icon: FileCheck2 },
  { key: "key-demo", label: "Key Code Demo", icon: KeyRound },
  { key: "explain", label: "Explanation", icon: Info },
];

export default function App() {
  const [page, setPage] = useState<PageKey>("generate");

  return (
    <Layout active={page} items={navItems} onNavigate={setPage}>
      {page === "generate" && <GeneratePage />}
      {page === "embed" && <EmbedPage />}
      {page === "verify" && <VerifyPage />}
      {page === "key-demo" && <KeyDemoPage />}
      {page === "explain" && <ExplanationPage />}
    </Layout>
  );
}
