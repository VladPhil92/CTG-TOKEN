import React, { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';

// Enhanced error types
class TransactionError extends Error {
  constructor(message, code, details) {
    super(message);
    this.name = 'TransactionError';
    this.code = code;
    this.details = details;
  }
}

// Retry configuration
const RETRY_CONFIG = {
  maxRetries: 3,
  initialDelay: 1000,
  maxDelay: 10000,
  backoffMultiplier: 2
};

// Enhanced CTG Token Widget with Error Handling
const CTGTokenWidgetEnhanced = ({ contractAddress, chainId = 80002 }) => {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [account, setAccount] = useState(null);
  const [balance, setBalance] = useState('0');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [transactionStatus, setTransactionStatus] = useState(null);

  // ABI
  const CTG_ABI = [
    "function balanceOf(address account) view returns (uint256)",
    "function transfer(address to, uint256 amount) returns (bool)",
    "function batchTransfer(address[] calldata recipients, uint256[] calldata amounts) returns (bool)",
    "event Transfer(address indexed from, address indexed to, uint256 value)"
  ];

  /**
   * Enhanced error parser
   */
  const parseError = useCallback((error) => {
    console.error('Raw error:', error);

    // Network errors
    if (error.code === 'NETWORK_ERROR' || error.message?.includes('network')) {
      return new TransactionError(
        'Network connection lost. Please check your internet connection.',
        'NETWORK_ERROR',
        { recoverable: true, shouldRetry: true }
      );
    }

    // User rejected
    if (error.code === 'ACTION_REJECTED' || error.message?.includes('user rejected')) {
      return new TransactionError(
        'Transaction cancelled by user.',
        'USER_REJECTED',
        { recoverable: false, shouldRetry: false }
      );
    }

    // Insufficient funds
    if (error.code === 'INSUFFICIENT_FUNDS' || error.message?.includes('insufficient funds')) {
      return new TransactionError(
        'Insufficient balance to complete transaction.',
        'INSUFFICIENT_FUNDS',
        { recoverable: false, shouldRetry: false }
      );
    }

    // Gas estimation failed
    if (error.message?.includes('gas required exceeds allowance') || error.message?.includes('out of gas')) {
      return new TransactionError(
        'Transaction may fail. Try increasing gas limit.',
        'GAS_ESTIMATION_FAILED',
        { recoverable: true, shouldRetry: false }
      );
    }

    // Contract reverted
    if (error.message?.includes('execution reverted')) {
      // Extract revert reason
      const reasonMatch = error.message.match(/reason="([^"]+)"/);
      const reason = reasonMatch ? reasonMatch[1] : 'Transaction reverted';
      
      return new TransactionError(
        `Contract error: ${reason}`,
        'CONTRACT_REVERT',
        { recoverable: false, shouldRetry: false, reason }
      );
    }

    // RPC timeout
    if (error.message?.includes('timeout') || error.code === 'TIMEOUT') {
      return new TransactionError(
        'Request timed out. The RPC server is not responding.',
        'RPC_TIMEOUT',
        { recoverable: true, shouldRetry: true }
      );
    }

    // Nonce too low (transaction already mined)
    if (error.message?.includes('nonce too low')) {
      return new TransactionError(
        'Transaction already processed. Refreshing...',
        'NONCE_TOO_LOW',
        { recoverable: true, shouldRetry: false }
      );
    }

    // Default error
    return new TransactionError(
      error.message || 'An unexpected error occurred.',
      'UNKNOWN_ERROR',
      { recoverable: false, shouldRetry: false }
    );
  }, []);

  /**
   * Retry with exponential backoff
   */
  const retryWithBackoff = async (fn, attempt = 0) => {
    try {
      return await fn();
    } catch (error) {
      const parsedError = parseError(error);
      
      if (!parsedError.details.shouldRetry || attempt >= RETRY_CONFIG.maxRetries) {
        throw parsedError;
      }

      const delay = Math.min(
        RETRY_CONFIG.initialDelay * Math.pow(RETRY_CONFIG.backoffMultiplier, attempt),
        RETRY_CONFIG.maxDelay
      );

      console.log(`Retry attempt ${attempt + 1}/${RETRY_CONFIG.maxRetries} in ${delay}ms`);
      setRetryCount(attempt + 1);

      await new Promise(resolve => setTimeout(resolve, delay));
      return retryWithBackoff(fn, attempt + 1);
    }
  };

  /**
   * Connect wallet with error handling
   */
  const connectWallet = async () => {
    try {
      setLoading(true);
      setError(null);
      setSuccess('');

      // Check MetaMask installation
      if (!window.ethereum) {
        throw new TransactionError(
          'MetaMask is not installed. Please install MetaMask to continue.',
          'NO_METAMASK',
          { recoverable: false, shouldRetry: false }
        );
      }

      const web3Provider = new ethers.BrowserProvider(window.ethereum);
      setProvider(web3Provider);

      // Request account access with retry
      await retryWithBackoff(async () => {
        await web3Provider.send("eth_requestAccounts", []);
      });

      const web3Signer = await web3Provider.getSigner();
      const address = await web3Signer.getAddress();

      setSigner(web3Signer);
      setAccount(address);

      // Verify network
      const network = await web3Provider.getNetwork();
      if (Number(network.chainId) !== chainId) {
        // Attempt to switch network
        try {
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: `0x${chainId.toString(16)}` }],
          });
        } catch (switchError) {
          if (switchError.code === 4902) {
            throw new TransactionError(
              `Network ${chainId} not found in MetaMask. Please add it manually.`,
              'NETWORK_NOT_FOUND',
              { recoverable: false, shouldRetry: false }
            );
          }
          throw switchError;
        }
      }

      // Initialize contract
      const tokenContract = new ethers.Contract(contractAddress, CTG_ABI, web3Signer);
      setContract(tokenContract);

      // Load initial data with retry
      await retryWithBackoff(async () => {
        const bal = await tokenContract.balanceOf(address);
        setBalance(ethers.formatEther(bal));
      });

      setSuccess('✅ Wallet connected successfully!');
      setTimeout(() => setSuccess(''), 3000);

    } catch (err) {
      const parsedError = parseError(err);
      setError(parsedError);
      console.error('Connection error:', parsedError);
    } finally {
      setLoading(false);
      setRetryCount(0);
    }
  };

  /**
   * Enhanced transfer with detailed status tracking
   */
  const handleTransfer = async (to, amount) => {
    try {
      setLoading(true);
      setError(null);
      setSuccess('');
      setTransactionStatus('validating');

      // Validation
      if (!ethers.isAddress(to)) {
        throw new TransactionError(
          'Invalid recipient address format.',
          'INVALID_ADDRESS',
          { recoverable: false, shouldRetry: false }
        );
      }

      const amountWei = ethers.parseEther(amount);
      const currentBalance = await contract.balanceOf(account);

      if (amountWei > currentBalance) {
        throw new TransactionError(
          `Insufficient balance. You have ${ethers.formatEther(currentBalance)} CTG.`,
          'INSUFFICIENT_BALANCE',
          { recoverable: false, shouldRetry: false }
        );
      }

      // Estimate gas with retry
      setTransactionStatus('estimating_gas');
      let gasEstimate;
      try {
        gasEstimate = await retryWithBackoff(async () => {
          return await contract.transfer.estimateGas(to, amountWei);
        });
      } catch (gasError) {
        console.warn('Gas estimation failed, using default');
        gasEstimate = 100000n; // Fallback gas limit
      }

      // Submit transaction with retry
      setTransactionStatus('submitting');
      const tx = await retryWithBackoff(async () => {
        return await contract.transfer(to, amountWei, {
          gasLimit: gasEstimate * 120n / 100n // 20% buffer
        });
      });

      setTransactionStatus('pending');
      setSuccess(`Transaction submitted: ${tx.hash.substring(0, 10)}...`);

      // Wait for confirmation with timeout
      const receipt = await Promise.race([
        tx.wait(),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Transaction confirmation timeout')), 60000)
        )
      ]);

      setTransactionStatus('confirmed');
      setSuccess(`✅ Transfer successful! Block: ${receipt.blockNumber}`);

      // Refresh balance
      const newBalance = await contract.balanceOf(account);
      setBalance(ethers.formatEther(newBalance));

      setTimeout(() => {
        setSuccess('');
        setTransactionStatus(null);
      }, 5000);

    } catch (err) {
      const parsedError = parseError(err);
      setError(parsedError);
      setTransactionStatus('failed');
      console.error('Transfer error:', parsedError);
    } finally {
      setLoading(false);
      setRetryCount(0);
    }
  };

  /**
   * Error display component
   */
  const ErrorDisplay = ({ error }) => {
    if (!error) return null;

    const errorStyles = {
      container: {
        backgroundColor: '#fee',
        border: '1px solid #fcc',
        borderRadius: '8px',
        padding: '16px',
        marginBottom: '16px'
      },
      title: {
        color: '#c00',
        fontWeight: 'bold',
        marginBottom: '8px'
      },
      message: {
        color: '#600',
        marginBottom: '8px'
      },
      code: {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#999'
      }
    };

    return (
      <div style={errorStyles.container}>
        <div style={errorStyles.title}>⚠️ Error: {error.code}</div>
        <div style={errorStyles.message}>{error.message}</div>
        {error.details.shouldRetry && retryCount > 0 && (
          <div style={errorStyles.code}>
            Retry attempt: {retryCount}/{RETRY_CONFIG.maxRetries}
          </div>
        )}
      </div>
    );
  };

  /**
   * Transaction status component
   */
  const TransactionStatus = ({ status }) => {
    if (!status) return null;

    const statusConfig = {
      validating: { icon: '🔍', text: 'Validating transaction...', color: '#00f' },
      estimating_gas: { icon: '⛽', text: 'Estimating gas...', color: '#f80' },
      submitting: { icon: '📤', text: 'Submitting to network...', color: '#08f' },
      pending: { icon: '⏳', text: 'Waiting for confirmation...', color: '#f80' },
      confirmed: { icon: '✅', text: 'Transaction confirmed!', color: '#0a0' },
      failed: { icon: '❌', text: 'Transaction failed', color: '#f00' }
    };

    const config = statusConfig[status] || statusConfig.pending;

    return (
      <div style={{
        backgroundColor: '#f0f8ff',
        border: `1px solid ${config.color}`,
        borderRadius: '8px',
        padding: '12px',
        marginBottom: '16px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
      }}>
        <span style={{ fontSize: '20px' }}>{config.icon}</span>
        <span style={{ color: config.color, fontWeight: 500 }}>{config.text}</span>
      </div>
    );
  };

  return (
    <div style={{ padding: '24px', maxWidth: '600px', margin: '0 auto' }}>
      <h2>CTG Token Widget (Enhanced)</h2>
      
      <ErrorDisplay error={error} />
      <TransactionStatus status={transactionStatus} />
      
      {success && (
        <div style={{
          backgroundColor: '#efe',
          border: '1px solid #cfc',
          borderRadius: '8px',
          padding: '12px',
          marginBottom: '16px',
          color: '#060'
        }}>
          {success}
        </div>
      )}

      {!account ? (
        <button
          onClick={connectWallet}
          disabled={loading}
          style={{
            padding: '12px 24px',
            fontSize: '16px',
            backgroundColor: '#0070f3',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.6 : 1
          }}
        >
          {loading ? 'Connecting...' : 'Connect Wallet'}
        </button>
      ) : (
        <div>
          <div style={{ marginBottom: '16px' }}>
            <strong>Account:</strong> {account.substring(0, 6)}...{account.substring(38)}
          </div>
          <div style={{ marginBottom: '16px' }}>
            <strong>Balance:</strong> {parseFloat(balance).toLocaleString()} CTG
          </div>
          <button
            onClick={() => handleTransfer('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb', '1')}
            disabled={loading}
            style={{
              padding: '12px 24px',
              fontSize: '16px',
              backgroundColor: '#0070f3',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.6 : 1
            }}
          >
            {loading ? 'Processing...' : 'Test Transfer'}
          </button>
        </div>
      )}
    </div>
  );
};

export default CTGTokenWidgetEnhanced;
