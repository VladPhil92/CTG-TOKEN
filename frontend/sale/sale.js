/* eslint-env browser */
/* global ethers */
(function () {
  "use strict";
  const config = window.CTG_SALE_CONFIG;
  const $ = (id) => document.getElementById(id);
  const say = (text) => { $("estado").textContent = text; };

  const saleAbi = [
    "function ctg() view returns (address)",
    "function usdc() view returns (address)",
    "function terms() view returns (uint256 price,uint256 minPurchase,uint256 walletCap,uint256 saleCap,uint64 startTime,uint64 endTime)",
    "function paused() view returns (bool)",
    "function allowed(address) view returns (bool)",
    "function contributed(address) view returns (uint256)",
    "function totalRaised() view returns (uint256)",
    "function quote(uint256) view returns (uint256)",
    "function buy(uint256 ctgAmount,uint256 maxCost)",
    "error SaleClosed()", "error BuyerNotVerified()", "error BelowMinimum()", "error WalletCapExceeded()",
    "error SaleCapExceeded()", "error CostAboveMaximum()", "error IncompleteDelivery()", "error EnforcedPause()"
  ];
  const erc20Abi = [
    "function balanceOf(address) view returns (uint256)",
    "function allowance(address,address) view returns (uint256)",
    "function approve(address,uint256) returns (bool)"
  ];
  const messages = {
    SaleClosed: "La venta no está abierta en este momento.",
    BuyerNotVerified: "Su wallet aún no está verificada para comprar.",
    BelowMinimum: "El monto está por debajo del mínimo.",
    WalletCapExceeded: "El monto supera su cupo disponible.",
    SaleCapExceeded: "El monto supera lo que queda de la venta.",
    CostAboveMaximum: "El precio cambió. Revise e intente de nuevo.",
    IncompleteDelivery: "No se pudo entregar el monto completo. No se realizó el cobro.",
    EnforcedPause: "La venta está en pausa."
  };

  let account, sale, usdc, ctg, price, busy = false;

  if (config.chainId !== 137) $("prueba").hidden = false;

  // Selling requires both a reviewed contract and published sale terms.
  if (!config.saleAddress || !config.termsUrl) {
    $("conectar").disabled = true;
    say("La venta no está disponible todavía.");
    return;
  }

  const usd = (value) => `${ethers.formatUnits(value, 6)} USDC`;
  const tokens = (value) => `${Number(ethers.formatEther(value)).toLocaleString("es-CO", { maximumFractionDigits: 2 })} CTG`;

  // CTG amount for a USDC budget, rounded down so the cost never exceeds the budget.
  function order() {
    const text = $("monto").value.trim().replace(",", ".");
    if (!/^\d+(\.\d{1,6})?$/.test(text) || !price) return null;
    const amount = (ethers.parseUnits(text, 6) * 10n ** 18n) / price;
    return amount > 0n ? amount : null;
  }

  function refresh() {
    const amount = order();
    $("recibe").textContent = amount ? `Recibirá ${tokens(amount)}` : "";
    $("comprar").disabled = busy || !amount || !$("acepto").checked;
  }

  // Why a purchase would revert, checked before the buyer pays gas for an approval.
  async function rejection(cost) {
    const [terms, paused, isAllowed, spent, raised, block] = await Promise.all([
      sale.terms(), sale.paused(), sale.allowed(account), sale.contributed(account),
      sale.totalRaised(), sale.runner.provider.getBlock("latest")
    ]);
    // The amount was worked out from the price on screen; never charge at a different one.
    if (terms.price !== price) return "CostAboveMaximum";
    if (paused) return "EnforcedPause";
    if (block.timestamp < terms.startTime || block.timestamp >= terms.endTime) return "SaleClosed";
    if (!isAllowed) return "BuyerNotVerified";
    if (cost < terms.minPurchase) return "BelowMinimum";
    if (spent + cost > terms.walletCap) return "WalletCapExceeded";
    if (raised + cost > terms.saleCap) return "SaleCapExceeded";
    return null;
  }

  async function ensureNetwork() {
    const chainId = `0x${config.chainId.toString(16)}`;
    if ((await window.ethereum.request({ method: "eth_chainId" })).toLowerCase() === chainId) return;
    try {
      await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
    } catch (error) {
      // 4902: the wallet does not know this network yet.
      if (error.code !== 4902) throw error;
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [{
          chainId, chainName: config.chainName, rpcUrls: [config.rpcUrl], blockExplorerUrls: [config.explorer],
          nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 }
        }]
      });
    }
  }

  async function load() {
    const [terms, paused, isAllowed, spent, raised, inventory] = await Promise.all([
      sale.terms(), sale.paused(), sale.allowed(account), sale.contributed(account),
      sale.totalRaised(), ctg.balanceOf(config.saleAddress)
    ]);
    price = terms.price;
    const walletLeft = terms.walletCap - spent;
    const saleLeft = terms.saleCap - raised;
    $("precio").textContent = `${usd(price)} por CTG`;
    $("inventario").textContent = tokens(inventory);
    $("cupo").textContent = usd(walletLeft < saleLeft ? walletLeft : saleLeft);
    $("contrato").textContent = config.saleAddress;
    $("contrato").href = `${config.explorer}/address/${config.saleAddress}`;
    $("terminos").href = config.termsUrl;
    $("venta").hidden = false;
    if (paused) say(messages.EnforcedPause);
    else if (!isAllowed) say(messages.BuyerNotVerified);
    refresh();
  }

  async function connect() {
    if (!window.ethereum) return say("Instale una wallet como MetaMask.");
    await window.ethereum.request({ method: "eth_requestAccounts" });
    await ensureNetwork();
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    account = await signer.getAddress();
    sale = new ethers.Contract(config.saleAddress, saleAbi, signer);
    const [saleCtg, saleUsdc] = await Promise.all([sale.ctg(), sale.usdc()]);
    // Refuse a contract that does not sell the canonical CTG for the expected USDC.
    if (saleCtg !== ethers.getAddress(config.ctgAddress) || saleUsdc !== ethers.getAddress(config.usdcAddress)) {
      return say("El contrato de venta no corresponde a CTG One. No continúe.");
    }
    usdc = new ethers.Contract(saleUsdc, erc20Abi, signer);
    ctg = new ethers.Contract(saleCtg, erc20Abi, signer);
    say("");
    await load();
  }

  async function buy() {
    const amount = order();
    if (!amount) return;
    busy = true;
    refresh();
    try {
      await ensureNetwork();
      const cost = await sale.quote(amount);
      const reason = await rejection(cost);
      if (reason) {
        await load();
        return say(messages[reason]);
      }
      if ((await usdc.balanceOf(account)) < cost) return say("No tiene suficiente USDC.");
      if ((await usdc.allowance(account, config.saleAddress)) < cost) {
        say("Paso 1 de 2: autorice el USDC en su wallet.");
        await (await usdc.approve(config.saleAddress, cost)).wait();
      }
      say("Confirme la compra en su wallet.");
      const receipt = await (await sale.buy(amount, cost)).wait();
      await load();
      say(`Compra confirmada. Transacción ${receipt.hash}`);
    } finally {
      busy = false;
      refresh();
    }
  }

  function explain(error) {
    if (error?.code === "ACTION_REJECTED" || error?.code === 4001) return say("Operación cancelada en la wallet.");
    const name = error?.revert?.name || sale?.interface.parseError(error?.data || "0x")?.name;
    say(messages[name] || "No se pudo completar la operación. Intente de nuevo.");
  }

  $("conectar").addEventListener("click", () => connect().catch(explain));
  $("comprar").addEventListener("click", () => buy().catch(explain));
  $("monto").addEventListener("input", refresh);
  $("acepto").addEventListener("change", refresh);
  window.ethereum?.on?.("accountsChanged", () => window.location.reload());
  window.ethereum?.on?.("chainChanged", () => window.location.reload());
})();
