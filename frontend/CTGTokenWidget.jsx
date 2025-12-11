import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';

// CTG One V3 ABI (partial - key functions)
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

const CTGTokenWidget = ({ contractAddress, chainId = 80002 }) => {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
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

  // Initialize Web3
  useEffect(() => {
    if (window.ethereum) {
      const web3Provider = new ethers.BrowserProvider(window.ethereum);
      setProvider(web3Provider);
    }
  }, []);

  // Connect wallet
  const connectWallet = async () => {
    try {
      setLoading(true);
      setError('');

      if (!provider) {
        throw new Error('MetaMask not detected');
      }

      // Request account access
      await provider.send("eth_requestAccounts", []);
      const web3Signer = await provider.getSigner();
      const address = await web3Signer.getAddress();

      setSigner(web3Signer);
      setAccount(address);

      // Initialize contract
      const tokenContract = new ethers.Contract(contractAddress, CTG_ABI, web3Signer);
      setContract(tokenContract);

      // Check network
      const network = await provider.getNetwork();
      if (Number(network.chainId) !== chainId) {
        throw new Error(`Please switch to network ${chainId}`);
      }

      setSuccess('Wallet connected successfully!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Load token data
  useEffect(() => {
    if (contract && account) {
      loadTokenData();
      loadVestingInfo();
      loadFeeInfo();

      // Set up event listeners
      contract.on("Transfer", (from, to, value) => {
        if (from === account || to === account) {
          loadTokenData();
        }
      });

      contract.on("TokensReleased", (beneficiary) => {
        if (beneficiary === account) {
          loadVestingInfo();
          loadTokenData();
        }
      });

      return () => {
        contract.removeAllListeners();
      };
    }
  }, [contract, account]);

  const loadTokenData = async () => {
    try {
      const bal = await contract.balanceOf(account);
      const supply = await contract.totalSupply();
      
      setBalance(ethers.formatEther(bal));
      setTotalSupply(ethers.formatEther(supply));
    } catch (err) {
      console.error('Error loading token data:', err);
    }
  };

  const loadVestingInfo = async () => {
    try {
      const releasable = await contract.getReleasableAmount(account);
      if (releasable > 0) {
        setVestingInfo({
          releasable: ethers.formatEther(releasable)
        });
      }
    } catch (err) {
      console.error('Error loading vesting info:', err);
    }
  };

  const loadFeeInfo = async () => {
    try {
      const enabled = await contract.feesEnabled();
      const percentage = await contract.transferFeePercentage();
      setFeeInfo({
        enabled,
        percentage: Number(percentage) / 100 // Convert basis points to percentage
      });
    } catch (err) {
      console.error('Error loading fee info:', err);
    }
  };

  // Transfer tokens
  const handleTransfer = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (!ethers.isAddress(transferTo)) {
        throw new Error('Invalid recipient address');
      }

      const amount = ethers.parseEther(transferAmount);
      const tx = await contract.transfer(transferTo, amount);
      
      setSuccess('Transaction submitted...');
      await tx.wait();
      
      setSuccess('Transfer successful!');
      setTransferTo('');
      setTransferAmount('');
      
      // Reload balance
      await loadTokenData();
      
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Transfer failed');
    } finally {
      setLoading(false);
    }
  };

  // Release vested tokens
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
      setError(err.message || 'Failed to release tokens');
    } finally {
      setLoading(false);
    }
  };

  // Burn tokens
  const [burnAmount, setBurnAmount] = useState('');
  
  const handleBurn = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const amount = ethers.parseEther(burnAmount);
      const tx = await contract.burn(amount);
      
      setSuccess('Burning tokens...');
      await tx.wait();
      
      setSuccess('Tokens burned successfully!');
      setBurnAmount('');
      
      await loadTokenData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Burn failed');
    } finally {
      setLoading(false);
    }
  };

  // Batch transfer
  const [batchRecipients, setBatchRecipients] = useState('');
  const [batchAmounts, setBatchAmounts] = useState('');

  const handleBatchTransfer = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const recipients = batchRecipients.split(',').map(addr => addr.trim());
      const amounts = batchAmounts.split(',').map(amt => ethers.parseEther(amt.trim()));

      if (recipients.length !== amounts.length) {
        throw new Error('Number of recipients must match number of amounts');
      }

      const tx = await contract.batchTransfer(recipients, amounts);
      setSuccess('Batch transfer submitted...');
      await tx.wait();
      
      setSuccess(`Batch transfer to ${recipients.length} recipients successful!`);
      setBatchRecipients('');
      setBatchAmounts('');
      
      await loadTokenData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Batch transfer failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h2 style={styles.title}>🪙 CTG One Token</h2>
        
        {/* Connection Status */}
        {!account ? (
          <button 
            onClick={connectWallet} 
            disabled={loading}
            style={styles.connectButton}
          >
            {loading ? 'Connecting...' : '🔗 Connect Wallet'}
          </button>
        ) : (
          <div style={styles.accountInfo}>
            <p style={styles.label}>Connected Account:</p>
            <p style={styles.address}>{account.slice(0, 6)}...{account.slice(-4)}</p>
          </div>
        )}

        {/* Balance Display */}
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

            {/* Fee Info */}
            {feeInfo.enabled && (
              <div style={styles.feeInfo}>
                ⚠️ Transfer Fee Active: {feeInfo.percentage}%
              </div>
            )}

            {/* Vesting Info */}
            {vestingInfo && vestingInfo.releasable > 0 && (
              <div style={styles.vestingCard}>
                <h3 style={styles.subtitle}>🔓 Vested Tokens Available</h3>
                <p style={styles.vestingAmount}>{parseFloat(vestingInfo.releasable).toLocaleString()} CTG</p>
                <button 
                  onClick={handleReleaseVested}
                  disabled={loading}
                  style={styles.releaseButton}
                >
                  Release Tokens
                </button>
              </div>
            )}

            {/* Transfer Form */}
            <form onSubmit={handleTransfer} style={styles.form}>
              <h3 style={styles.subtitle}>📤 Transfer Tokens</h3>
              <input
                type="text"
                placeholder="Recipient address"
                value={transferTo}
                onChange={(e) => setTransferTo(e.target.value)}
                style={styles.input}
                required
              />
              <input
                type="number"
                placeholder="Amount"
                value={transferAmount}
                onChange={(e) => setTransferAmount(e.target.value)}
                style={styles.input}
                step="0.000001"
                min="0"
                required
              />
              <button 
                type="submit" 
                disabled={loading}
                style={styles.button}
              >
                {loading ? 'Processing...' : 'Transfer'}
              </button>
            </form>

            {/* Batch Transfer Form */}
            <form onSubmit={handleBatchTransfer} style={styles.form}>
              <h3 style={styles.subtitle}>📦 Batch Transfer</h3>
              <input
                type="text"
                placeholder="Recipients (comma-separated)"
                value={batchRecipients}
                onChange={(e) => setBatchRecipients(e.target.value)}
                style={styles.input}
              />
              <input
                type="text"
                placeholder="Amounts (comma-separated)"
                value={batchAmounts}
                onChange={(e) => setBatchAmounts(e.target.value)}
                style={styles.input}
              />
              <button 
                type="submit" 
                disabled={loading}
                style={styles.button}
              >
                Batch Transfer
              </button>
            </form>

            {/* Burn Form */}
            <form onSubmit={handleBurn} style={styles.form}>
              <h3 style={styles.subtitle}>🔥 Burn Tokens</h3>
              <input
                type="number"
                placeholder="Amount to burn"
                value={burnAmount}
                onChange={(e) => setBurnAmount(e.target.value)}
                style={styles.input}
                step="0.000001"
                min="0"
                required
              />
              <button 
                type="submit" 
                disabled={loading}
                style={{...styles.button, ...styles.burnButton}}
              >
                Burn
              </button>
            </form>
          </>
        )}

        {/* Messages */}
        {error && <div style={styles.error}>{error}</div>}
        {success && <div style={styles.success}>{success}</div>}
      </div>
    </div>
  );
};

// Styles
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
    marginBottom: '20px',
    textAlign: 'center',
    fontWeight: 'bold'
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
    transition: 'transform 0.2s',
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
