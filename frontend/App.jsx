import React from 'react';
import ReactDOM from 'react-dom/client';
import CTGTokenWidget from './CTGTokenWidget';

// Production-first network configuration. Polygon PoS now uses POL as its gas
// token. RPC defaults track the current endpoints published in Polygon docs;
// dedicated providers can replace these at deployment time.
const CONFIG = {
  TESTNET: {
    name: 'Polygon Amoy',
    contractAddress: '0x8329BBC3C6bD08f7dcb6F2ee257D02658838a3fB',
    chainId: 80002,
    nativeCurrency: 'POL',
    rpcUrl: 'https://polygon-amoy.drpc.org',
    explorerBaseUrl: 'https://amoy.polygonscan.com'
  },
  MAINNET: {
    name: 'Polygon PoS',
    contractAddress: '0xe4200d6beD0DB8E720Cbb840c572182676515132',
    chainId: 137,
    nativeCurrency: 'POL',
    rpcUrl: 'https://polygon.drpc.org',
    explorerBaseUrl: 'https://polygonscan.com'
  }
};

const activeConfig = CONFIG.MAINNET;

function App() {
  return (
    <div style={styles.app}>
      <header style={styles.header}>
        <img
          src="./assets/vertice-logo.png"
          alt="Vertice logo"
          style={styles.headerLogo}
        />
        <h1 style={styles.headerTitle}>CTG One Token Dashboard</h1>
        <p style={styles.headerSubtitle}>Cartagena&apos;s Digital Economy Token · {activeConfig.name}</p>
      </header>

      <main style={styles.main}>
        <CTGTokenWidget
          contractAddress={activeConfig.contractAddress}
          chainId={activeConfig.chainId}
        />

        <div style={styles.info}>
          <h2 style={styles.infoTitle}>About CTG One</h2>
          <div style={styles.features}>
            <Feature
              icon="⚡"
              title="Gas Optimized"
              description="Batch operations and custom errors reduce gas costs"
            />
            <Feature
              icon="🔒"
              title="Secure & Upgradeable"
              description="UUPS proxy pattern with role-based access control"
            />
            <Feature
              icon="💸"
              title="Fee Mechanism"
              description="Configurable transfer fees with whitelist support"
            />
            <Feature
              icon="🐋"
              title="Anti-Whale"
              description="Transaction and wallet limits for fair distribution"
            />
            <Feature
              icon="⏰"
              title="Vesting Schedules"
              description="Linear vesting with cliff periods for team tokens"
            />
            <Feature
              icon="📦"
              title="Batch Transfers"
              description="Send to multiple recipients in one transaction"
            />
            <Feature
              icon="🔥"
              title="Burnable"
              description="Deflationary mechanism through token burning"
            />
          </div>
        </div>

        <div style={styles.links}>
          <h2 style={styles.infoTitle}>Resources</h2>
          <div style={styles.linkGrid}>
            <LinkCard
              title="📄 Smart Contract"
              description={`View canonical proxy on ${activeConfig.name} PolygonScan`}
              href={`${activeConfig.explorerBaseUrl}/address/${activeConfig.contractAddress}`}
            />
            <LinkCard
              title="📚 Documentation"
              description="Technical docs and guides"
              href="/documentation"
            />
            <LinkCard
              title="🔍 Analytics"
              description="Token metrics and charts"
              href="/analytics"
            />
            <LinkCard
              title="💬 Community"
              description="Join our Discord"
              href="https://discord.gg/ctg"
            />
          </div>
        </div>
      </main>

      <footer style={styles.footer}>
        <p>CTG One Token © 2026 | Built on Polygon PoS · Gas token {activeConfig.nativeCurrency}</p>
        <p style={styles.footerLinks}>
          <a href="/terms" style={styles.link}>Terms</a> •
          <a href="/privacy" style={styles.link}>Privacy</a> •
          <a href="/security" style={styles.link}>Security</a>
        </p>
      </footer>
    </div>
  );
}

const Feature = ({ icon, title, description }) => (
  <div style={styles.feature}>
    <div style={styles.featureIcon}>{icon}</div>
    <h3 style={styles.featureTitle}>{title}</h3>
    <p style={styles.featureDescription}>{description}</p>
  </div>
);

const LinkCard = ({ title, description, href }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" style={styles.linkCard}>
    <h3 style={styles.linkCardTitle}>{title}</h3>
    <p style={styles.linkCardDescription}>{description}</p>
  </a>
);

const styles = {
  app: {
    minHeight: '100vh',
    background: 'linear-gradient(to bottom, #1a1a2e, #16213e)',
    color: 'white'
  },
  header: {
    textAlign: 'center',
    padding: '60px 20px 40px',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
  },
  headerLogo: {
    width: '96px',
    height: '96px',
    marginBottom: '16px',
    borderRadius: '12px'
  },
  headerTitle: {
    fontSize: '48px',
    margin: '0 0 10px',
    fontWeight: 'bold'
  },
  headerSubtitle: {
    fontSize: '20px',
    opacity: 0.9,
    margin: 0
  },
  main: {
    maxWidth: '1200px',
    margin: '0 auto',
    padding: '40px 20px'
  },
  info: {
    marginTop: '60px'
  },
  infoTitle: {
    fontSize: '32px',
    textAlign: 'center',
    marginBottom: '40px'
  },
  features: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '20px',
    marginBottom: '40px'
  },
  feature: {
    background: 'rgba(255,255,255,0.05)',
    borderRadius: '15px',
    padding: '30px',
    textAlign: 'center',
    transition: 'transform 0.3s, background 0.3s',
    cursor: 'default',
    ':hover': {
      transform: 'translateY(-5px)',
      background: 'rgba(255,255,255,0.1)'
    }
  },
  featureIcon: {
    fontSize: '48px',
    marginBottom: '15px'
  },
  featureTitle: {
    fontSize: '20px',
    marginBottom: '10px',
    fontWeight: '600'
  },
  featureDescription: {
    fontSize: '14px',
    opacity: 0.8,
    lineHeight: '1.5'
  },
  links: {
    marginTop: '60px'
  },
  linkGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '20px'
  },
  linkCard: {
    background: 'rgba(102,126,234,0.1)',
    borderRadius: '15px',
    padding: '30px',
    textDecoration: 'none',
    color: 'white',
    transition: 'transform 0.3s, background 0.3s',
    display: 'block',
    border: '2px solid rgba(102,126,234,0.3)',
    ':hover': {
      transform: 'translateY(-5px)',
      background: 'rgba(102,126,234,0.2)'
    }
  },
  linkCardTitle: {
    fontSize: '20px',
    marginBottom: '10px',
    fontWeight: '600'
  },
  linkCardDescription: {
    fontSize: '14px',
    opacity: 0.8
  },
  footer: {
    textAlign: 'center',
    padding: '40px 20px',
    borderTop: '1px solid rgba(255,255,255,0.1)',
    marginTop: '60px'
  },
  footerLinks: {
    marginTop: '10px',
    fontSize: '14px'
  },
  link: {
    color: '#667eea',
    textDecoration: 'none',
    margin: '0 10px',
    ':hover': {
      textDecoration: 'underline'
    }
  }
};

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);

export default App;
