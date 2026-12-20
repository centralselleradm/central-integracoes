import "./estilo.css";

export const metadata = { title: "Central de Integrações · Mercado Livre" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
