import { useState } from "react";
import { FileCheck2, ImagePlus, Info, Wand2 } from "lucide-react";
import Layout, { NavItem } from "./components/Layout";
import GeneratePage from "./pages/GeneratePage";
import EmbedPage from "./pages/EmbedPage";
import VerifyPage from "./pages/VerifyPage";
import ExplanationPage from "./pages/ExplanationPage";

type PageKey = "generate" | "embed" | "verify" | "explain";

const navItems: NavItem<PageKey>[] = [
  { key: "generate", label: "Generate & Watermark", icon: Wand2 },
  { key: "embed", label: "Manual Embed", icon: ImagePlus },
  { key: "verify", label: "Verify Watermark", icon: FileCheck2 },
  { key: "explain", label: "Explanation", icon: Info },
];

export default function App() {
  const [page, setPage] = useState<PageKey>("generate");

  return (
    <Layout active={page} items={navItems} onNavigate={setPage}>
      {page === "generate" && <GeneratePage />}
      {page === "embed" && <EmbedPage />}
      {page === "verify" && <VerifyPage />}
      {page === "explain" && <ExplanationPage />}
    </Layout>
  );
}
