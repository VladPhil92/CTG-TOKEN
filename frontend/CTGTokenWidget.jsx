import React, { useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { ensureWalletNetwork } from './walletNetwork';

const CTG_ABI = [
  "function balanceOf(address account) view returns (uint256)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function batchTransfer(address[] calldata recipients, uint256[] calldata amounts) returns (bool)",
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function totalSupply() view returns (uint256)",
  "function burn(uint256 amount)",
  "function getReleasableAmount(address beneficiary) view returns (uint256)",
  "function releaseVestedTokens()",
  "function calculateFee(uint256 amount) view returns (uint256)",
  "function feesEnabled() view returns (bool)",
  "function transferFeePercentage() view returns (uint96)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "event Approval(address indexed owner, address indexed spender, uint256 value)",
  "event FeesCollected(address indexed from, address indexed to, uint256 fee)",
  "event TokensReleased(address indexed beneficiary, uint256 amount)"
];

const DEFAULT_NETWORK = {
  name: 'Polygon PoS',
  chainId: 137,
  nativeCurrency: 'POL',
  rpcUrl: 'https://polygon.drpc.org',
  explorerBaseUrl: 'https://polygonscan.com'
};

const CTGTokenWidget = ({ contractAddress, network = DEFAULT_NETWORK }) => {
  const [contract, setContract] = useState(null);
  const [account, setAccount] = useState(null);
  const [balance, setBalance] = useState('0');
  const [totalSupply, setTotalSupply] = useState('0');
  const [transferTo, setTransferTo] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [vestingInfo, setVestingInfo] = useState(null);
  const [feeInfo, setFeeInfo] = useState({ enabled: false, percentage: 0 });
  const [burnAmount, setBurnAmount] = useState('');
  const [batchRecipients, setBatchRecipients] = useState('');
  const [batchAmounts, setBatchAmounts] = useState('');

  const resetConnection = () => {
    setContract(null);
    setAccount(null);
    setBalance('0');
    setTotalSupply('0');
    setVestingInfo(null);
    setFeeInfo({ enabled: false, percentage: 0 });
    setSuccess('');
  };

  useEffect(() => {
    if (!window.ethereum?.on) return undefined;

    const handleAccountsChanged = () => resetConnection();
    const handleChainChanged = () => resetConnection();

    window.ethereum.on('accountsChanged', handleAccountsChanged);
    window.ethereum.on('chainChanged', handleChainChanged);

    return () => {
      window.ethereum?.removeListener?.('accountsChanged', handleAccountsChanged);
      window.ethereum?.removeListener?.('chainChanged', handleChainChanged);
    };
  }, []);

  const connectWallet = async () => {
    try {
      setLoading(true);
      setError('');

      if (!window.ethereum) {
        throw new Error('MetaMask or another EIP-1193 wallet was not detected');
      }

      await ensureWalletNetwork(window.ethereum, network);

      const web3Provider = new ethers.BrowserProvider(window.ethereum);
      await web3Provider.send('eth_requestAccounts', []);

      const liveNetwork = await web3Provider.getNetwork();
      if (Number(liveNetwork.chainId) !== network.chainId) {
        throw new Error(`Wallet must be connected to ${network.name}`);
      }

      const web3Signer = await web3Provider.getSigner();
      const address = await web3Signer.getAddress();
      const tokenContract = new ethers.Contract(contractAddress, CTG_ABI, web3Signer);

      setAccount(address);
      setContract(tokenContract);
      setSuccess(`Wallet connected to ${network.name}`);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      resetConnection();
      setError(err.shortMessage || err.message || 'Wallet connection failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!contract || !account) return undefined;

    loadTokenData();
    loadVestingInfo();
    loadFeeInfo();

    const normalizedAccount = account.toLowerCase();
    const onTransfer = (from, to) => {
      if (from.toLowerCase() === normalizedAccount || to.toLowerCase() === normalizedAccount) {
        loadTokenData();
      }
    };
    const onTokensReleased = (beneficiary) => {
      if (beneficiary.toLowerCase() === normalizedAccount) {
        loadVestingInfo();
        loadTokenData();
      }
    };

    contract.on('Transfer', onTransfer);
    contract.on('TokensReleased', onTokensReleased);

    return () => {
      contract.off('Transfer', onTransfer);
      contract.off('TokensReleased', onTokensReleased);
    };
  }, [contract, account]);

  const loadTokenData = async () => {
    try {
      const [bal, supply] = await Promise.all([
        contract.balanceOf(account),
        contract.totalSupply()
      ]);
      setBalance(ethers.formatEther(bal));
      setTotalSupply(ethers.formatEther(supply));
    } catch (err) {
      console.error('Error loading token data:', err);
    }
  };

  const loadVestingInfo = async () => {
    try {
      const releasable = await contract.getReleasableAmount(account);
      setVestingInfo(releasable > 0n ? { releasable: ethers.formatEther(releasable) } : null);
    } catch (err) {
      console.error('Error loading vesting info:', err);
    }
  };

  const loadFeeInfo = async () => {
    try {
      const [enabled, percentage] = await Promise.all([
        contract.feesEnabled(),
        contract.transferFeePercentage()
      ]);
      setFeeInfo({ enabled, percentage: Number(percentage) / 100 });
    } catch (err) {
      console.error('Error loading fee info:', err);
    }
  };

  const parsePositiveAmount = (value, label) => {
    if (!value || Number(value) <= 0) {
      throw new Error(`${label} must be greater than zero`);
    }
    return ethers.parseEther(value);
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (!ethers.isAddress(transferTo)) {
        throw new Error('Invalid recipient address');
      }
      const amount = parsePositiveAmount(transferAmount, 'Transfer amount');
      const tx = await contract.transfer(transferTo, amount);
      setSuccess('Transaction submitted...');
      await tx.wait();
      setSuccess('Transfer successful!');
      setTransferTo('');
      setTransferAmount('');
      await loadTokenData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.shortMessage || err.message || 'Transfer failed');
    } finally {
      setLoading(false);
    }
  };

  const handleReleaseVested = async () => {
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const tx = await contract.releaseVestedTokens();
      setSuccess('Releasing vested tokens...');
      await tx.wait();
      setSuccess('Vested tokens released successfully!');
      await loadVestingInfo();
      await loadTokenData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.shortMessage || err.message || 'Failed to release tokens');
    } finally {
      setLoading(false);
    }
  };

  const handleBurn = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const amount = parsePositiveAmount(burnAmount, 'Burn amount');
      const tx = await contract.burn(amount);
      setSuccess('Burning tokens...');
      await tx.wait();
      setSuccess('Tokens burned successfully!');
      setBurnAmount('');
      await loadTokenData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.shortMessage || err.message || 'Burn failed');
    } finally {
      setLoading(false);
    }
  };

  const handleBatchTransfer = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const recipients = batchRecipients.split(',').map((addr) => addr.trim()).filter(Boolean);
      const rawAmounts = batchAmounts.split(',').map((amount) => amount.trim()).filter(Boolean);

      if (recipients.length === 0 || recipients.length !== rawAmounts.length) {
        throw new Error('Recipients and amounts must contain the same non-zero number of entries');
      }
      if (!recipients.every((address) => ethers.isAddress(address))) {
        throw new Error('Batch contains an invalid recipient address');
      }

      const amounts = rawAmounts.map((amount) => parsePositiveAmount(amount, 'Batch amount'));
      const tx = await contract.batchTransfer(recipients, amounts);
      setSuccess('Batch transfer submitted...');
      await tx.wait();
      setSuccess(`Batch transfer to ${recipients.length} recipients successful!`);
      setBatchRecipients('');
      setBatchAmounts('');
      await loadTokenData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.shortMessage || err.message || 'Batch transfer failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h2 style={styles.title}>🪙 CTG One Token</h2>
        <p style={styles.networkBadge}>{network.name} · Chain {network.chainId} · Gas {network.nativeCurrency}</p>

        {!account ? (
          <button onClick={connectWallet} disabled={loading} style={styles.connectButton}>
            {loading ? 'Connecting...' : '🔗 Connect Wallet'}
          </button>
        ) : (
          <div style={styles.accountInfo}>
            <p style={styles.label}>Connected Account:</p>
            <p style={styles.address}>{account.slice(0, 6)}...{account.slice(-4)}</p>
          </div>
        )}

        {account && (
          <>
            <div style={styles.balanceCard}>
              <div style={styles.balanceItem}>
                <span style={styles.label}>Your Balance:</span>
                <span style={styles.balance}>{parseFloat(balance).toLocaleString()} CTG</span>
              </div>
              <div style={styles.balanceItem}>
                <span style={styles.label}>Total Supply:</span>
                <span style={styles.supply}>{parseFloat(totalSupply).toLocaleString()} CTG</span>
              </div>
            </div>

            {feeInfo.enabled && (
              <div style={styles.feeInfo}>⚠️ Transfer Fee Active: {feeInfo.percentage}%</div>
            )}

            {vestingInfo && Number(vestingInfo.releasable) > 0 && (
              <div style={styles.vestingCard}>
                <h3 style={styles.subtitle}>🔓 Vested Tokens Available</h3>
                <p style={styles.vestingAmount}>{parseFloat(vestingInfo.releasable).toLocaleString()} CTG</p>
                <button onClick={handleReleaseVested} disabled={loading} style={styles.releaseButton}>
                  Release Tokens
                </button>
              </div>
            )}

            <form onSubmit={handleTransfer} style={styles.form}>
              <h3 style={styles.subtitle}>📤 Transfer Tokens</h3>
              <input type="text" placeholder="Recipient address" value={transferTo} onChange={(e) => setTransferTo(e.target.value)} style={styles.input} required />
              <input type="number" placeholder="Amount" value={transferAmount} onChange={(e) => setTransferAmount(e.target.value)} style={styles.input} step="0.000001" min="0.000001" required />
              <button type="submit" disabled={loading} style={styles.button}>{loading ? 'Processing...' : 'Transfer'}</button>
            </form>

            <form onSubmit={handleBatchTransfer} style={styles.form}>
              <h3 style={styles.subtitle}>📦 Batch Transfer</h3>
              <input type="text" placeholder="Recipients (comma-separated)" value={batchRecipients} onChange={(e) => setBatchRecipients(e.target.value)} style={styles.input} required />
              <input type="text" placeholder="Amounts (comma-separated)" value={batchAmounts} onChange={(e) => setBatchAmounts(e.target.value)} style={styles.input} required />
              <button type="submit" disabled={loading} style={styles.button}>Batch Transfer</button>
            </form>

            <form onSubmit={handleBurn} style={styles.form}>
              <h3 style={styles.subtitle}>🔥 Burn Tokens</h3>
              <input type="number" placeholder="Amount to burn" value={burnAmount} onChange={(e) => setBurnAmount(e.target.value)} style={styles.input} step="0.000001" min="0.000001" required />
              <button type="submit" disabled={loading} style={{ ...styles.button, ...styles.burnButton }}>Burn</button>
            </form>
          </>
        )}

        {error && <div style={styles.error}>{error}</div>}
        {success && <div style={styles.success}>{success}</div>}
      </div>
    </div>
  );
};

const styles = {
  container: {
    maxWidth: '600px',
    margin: '0 auto',
    padding: '20px',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  },
  card: {
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    borderRadius: '20px',
    padding: '30px',
    boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
    color: 'white'
  },
  title: {
    fontSize: '32px',
    marginBottom: '8px',
    textAlign: 'center',
    fontWeight: 'bold'
  },
  networkBadge: {
    textAlign: 'center',
    margin: '0 0 20px',
    fontSize: '13px',
    opacity: 0.9
  },
  subtitle: {
    fontSize: '18px',
    marginBottom: '15px',
    fontWeight: '600'
  },
  connectButton: {
    width: '100%',
    padding: '15px',
    fontSize: '18px',
    fontWeight: 'bold',
    border: 'none',
    borderRadius: '10px',
    background: 'white',
    color: '#667eea',
    cursor: 'pointer',
    transition: 'transform 0.2s'
  },
  accountInfo: {
    background: 'rgba(255,255,255,0.1)',
    borderRadius: '10px',
    padding: '15px',
    marginBottom: '20px'
  },
  label: {
    fontSize: '14px',
    opacity: 0.9,
    marginBottom: '5px'
  },
  address: {
    fontSize: '16px',
    fontWeight: 'bold',
    fontFamily: 'monospace'
  },
  balanceCard: {
    background: 'rgba(255,255,255,0.1)',
    borderRadius: '10px',
    padding: '20px',
    marginBottom: '20px'
  },
  balanceItem: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '10px'
  },
  balance: {
    fontSize: '24px',
    fontWeight: 'bold'
  },
  supply: {
    fontSize: '16px',
    fontWeight: '600'
  },
  feeInfo: {
    background: 'rgba(255,193,7,0.2)',
    padding: '10px',
    borderRadius: '8px',
    marginBottom: '15px',
    textAlign: 'center',
    fontSize: '14px',
    fontWeight: '600'
  },
  vestingCard: {
    background: 'rgba(76,175,80,0.2)',
    borderRadius: '10px',
    padding: '15px',
    marginBottom: '20px',
    textAlign: 'center'
  },
  vestingAmount: {
    fontSize: '24px',
    fontWeight: 'bold',
    margin: '10px 0'
  },
  releaseButton: {
    padding: '10px 20px',
    background: '#4caf50',
    border: 'none',
    borderRadius: '8px',
    color: 'white',
    fontWeight: 'bold',
    cursor: 'pointer',
    fontSize: '16px'
  },
  form: {
    background: 'rgba(255,255,255,0.1)',
    borderRadius: '10px',
    padding: '20px',
    marginBottom: '15px'
  },
  input: {
    width: '100%',
    padding: '12px',
    marginBottom: '10px',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    boxSizing: 'border-box'
  },
  button: {
    width: '100%',
    padding: '12px',
    border: 'none',
    borderRadius: '8px',
    background: 'white',
    color: '#667eea',
    fontWeight: 'bold',
    fontSize: '16px',
    cursor: 'pointer',
    transition: 'transform 0.2s'
  },
  burnButton: {
    background: '#f44336',
    color: 'white'
  },
  error: {
    background: 'rgba(244,67,54,0.9)',
    padding: '15px',
    borderRadius: '8px',
    marginTop: '15px',
    textAlign: 'center'
  },
  success: {
    background: 'rgba(76,175,80,0.9)',
    padding: '15px',
    borderRadius: '8px',
    marginTop: '15px',
    textAlign: 'center'
  }
};

export default CTGTokenWidget;
