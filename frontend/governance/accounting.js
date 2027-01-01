/* Accounting fix, step A: deploy the corrected CTGAccounting implementation and
 * point the proxy at it. The page checks the chain before offering each
 * transaction to the main wallet. It holds no keys. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("ethers").ethers, require("./accounting-bytecode"));
  } else root.CTGAccountingFix = factory(root.ethers, root.CTGAccountingBytecode);
})(typeof self !== "undefined" ? self : this, function (ethers, artifact) {
  const ACTORS = {
    proxy: "0xfc65eAcF3d1226bAe2EeF82eed3981061F332d1B",
    oldImplementation: "0x2a5DAFb39685B154aB32d3B322C3dB818cB21B9C",
    deployer: "0x0c041D358f98c7059c1635D32a3E4b728cab6534"
  };
  // EIP-1967 implementation slot.
  const SLOT = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
  const abi = [
    "function upgradeToAndCall(address newImplementation,bytes data) payable",
    "function hasRole(bytes32,address) view returns (bool)",
    "function nextTransactionId() view returns (uint256)",
    "function recordTransaction(address,address,uint256,uint8,uint256,uint8,string) returns (uint256)"
  ];

  // The runtime code an implementation at `address` must have (UUPS keeps its
  // own address in the code).
  function expectedRuntime(address) {
    const word = ethers.zeroPadValue(address, 32).slice(2).toLowerCase();
    let code = artifact.deployedBytecode.slice(2);
    for (const start of artifact.immutables) {
      code = code.slice(0, start * 2) + word + code.slice(start * 2 + 64);
    }
    return "0x" + code;
  }

  function upgradeData(implementation) {
    return new ethers.Interface(abi).encodeFunctionData("upgradeToAndCall", [implementation, "0x"]);
  }

  return { ACTORS, SLOT, abi, bytecode: artifact.bytecode, expectedRuntime, upgradeData };
});

if (typeof document !== "undefined") (function () {
  const { ethers } = window;
  const { ACTORS, SLOT, abi, bytecode, expectedRuntime, upgradeData } = window.CTGAccountingFix;
  const $ = (id) => document.getElementById(id);
  const KEY = "ctg-accounting-implementation";
  let signer;
  let busy = false;

  function say(text) { $("estado").textContent = text; }
  function fail(error) {
    busy = false;
    say(`No se pudo completar. Detalle: ${error.shortMessage || error.message || error}`);
  }
  function candidate() {
    const value = $("implementacion").value.trim();
    return ethers.isAddress(value) ? ethers.getAddress(value) : null;
  }
  function link(hash) { $("tx").textContent = `Transacción: https://polygonscan.com/tx/${hash}`; }

  async function connect() {
    if (!window.ethereum) throw new Error("No se encontró una wallet en este navegador.");
    await window.ethereum.request({ method: "eth_requestAccounts" });
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x89" }] });
    // No read cache: the page re-reads the chain right after its own transaction.
    const provider = new ethers.BrowserProvider(window.ethereum, "any", { cacheTimeout: -1 });
    signer = await provider.getSigner();
    await refresh();
  }

  async function read() {
    const provider = signer.provider;
    if ((await provider.getNetwork()).chainId !== 137n) throw new Error("La wallet no está en Polygon.");
    if (await signer.getAddress() !== ACTORS.deployer) {
      throw new Error("Conecte la wallet principal (termina en 6534).");
    }
    const slot = await provider.getStorage(ACTORS.proxy, SLOT);
    const current = ethers.getAddress("0x" + slot.slice(26));
    const proxy = new ethers.Contract(ACTORS.proxy, abi, provider);
    const matches = async (address) =>
      !!address && (await provider.getCode(address)).toLowerCase() === expectedRuntime(address).toLowerCase();
    return { provider, proxy, current, matches };
  }

  async function refresh() {
    const { provider, proxy, current, matches } = await read();
    $("desplegar").disabled = true;
    $("actualizar").disabled = true;
    if (current !== ACTORS.oldImplementation) {
      say(await matches(current)
        ? "Corregida. El contrato ya usa la versión nueva."
        : "El contrato usa una versión que esta página no conoce. No firme nada.");
      return;
    }
    if (!await proxy.hasRole(ethers.id("UPGRADER_ROLE"), ACTORS.deployer)) {
      say("La wallet principal ya no tiene permiso para actualizar. No firme nada.");
      return;
    }
    const balance = ethers.formatEther(await provider.getBalance(ACTORS.deployer));
    if (await matches(candidate())) {
      say(`Versión nueva desplegada y verificada. Falta activarla. Saldo: ${balance} POL.`);
      $("actualizar").disabled = busy;
    } else {
      say(`La versión actual sigue activa. Saldo: ${balance} POL (se necesitan cerca de 1,2).`);
      $("desplegar").disabled = busy;
    }
  }

  async function deploy() {
    const { current } = await read();
    if (current !== ACTORS.oldImplementation) throw new Error("El contrato ya cambió. Recargue la página.");
    const request = { data: bytecode };
    await signer.estimateGas(request); // Fails here if the balance or the code is wrong.
    say("Confirme en su wallet: desplegar la versión nueva.");
    const tx = await signer.sendTransaction(request);
    link(tx.hash);
    say("Enviada. Esperando confirmación…");
    const receipt = await tx.wait();
    $("implementacion").value = receipt.contractAddress;
    window.localStorage.setItem(KEY, receipt.contractAddress);
    await refresh();
  }

  async function upgrade() {
    const { current, matches } = await read();
    const address = candidate();
    if (current !== ACTORS.oldImplementation) throw new Error("El contrato ya cambió. Recargue la página.");
    if (!await matches(address)) throw new Error("La dirección no tiene el código esperado. No firme.");
    const request = { to: ACTORS.proxy, data: upgradeData(address), value: 0n };
    await signer.estimateGas(request); // Fails here if the proxy would reject it.
    say("Confirme en su wallet: activar la versión nueva.");
    const tx = await signer.sendTransaction(request);
    link(tx.hash);
    say("Enviada. Esperando confirmación…");
    await tx.wait();
    await refresh();
  }

  async function run(action) {
    busy = true;
    $("desplegar").disabled = true;
    $("actualizar").disabled = true;
    await action();
    busy = false;
    await refresh();
  }

  $("implementacion").value = window.localStorage.getItem(KEY) || "";
  $("implementacion").addEventListener("change", () => signer && refresh().catch(fail));
  $("conectar").addEventListener("click", () => connect().catch(fail));
  $("desplegar").addEventListener("click", () => run(deploy).catch(fail));
  $("actualizar").addEventListener("click", () => run(upgrade).catch(fail));
})();
