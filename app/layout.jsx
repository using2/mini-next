export default function Layout({ children }) {
    return (
      <html>
        <body>
          <header style={{ padding: 20, background: "#eee" }}>
            <a href="/">Home</a> | <a href="/blog/14">blog</a> | <a href="/counter">counter</a>
          </header>
          <main>{children}</main>
        </body>
      </html>
    );
  }
  