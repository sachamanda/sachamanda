export const metadata = {
  title: "SACHAMANDA",
  description: "Sabores de nuestra tierra",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
