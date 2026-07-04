export const metadata = {
  title: 'SentientSupply',
  description: 'Autonomous IoT-Agent Logistics & Liquidity Protocol',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
