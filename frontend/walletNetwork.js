export function toHexChainId(chainId) {
  return `0x${Number(chainId).toString(16)}`;
}

export async function ensureWalletNetwork(ethereum, network) {
  if (!ethereum?.request) {
    throw new Error('An EIP-1193 compatible wallet is required');
  }

  const expectedChainId = toHexChainId(network.chainId);
  const currentChainId = await ethereum.request({ method: 'eth_chainId' });

  if (currentChainId.toLowerCase() === expectedChainId.toLowerCase()) {
    return;
  }

  try {
    await ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: expectedChainId }]
    });
  } catch (error) {
    if (error?.code !== 4902) {
      throw error;
    }

    await ethereum.request({
      method: 'wallet_addEthereumChain',
      params: [{
        chainId: expectedChainId,
        chainName: network.name,
        nativeCurrency: {
          name: network.nativeCurrency,
          symbol: network.nativeCurrency,
          decimals: 18
        },
        rpcUrls: [network.rpcUrl],
        blockExplorerUrls: [network.explorerBaseUrl]
      }]
    });
  }

  const confirmedChainId = await ethereum.request({ method: 'eth_chainId' });
  if (confirmedChainId.toLowerCase() !== expectedChainId.toLowerCase()) {
    throw new Error(`Wallet did not switch to ${network.name}`);
  }
}
