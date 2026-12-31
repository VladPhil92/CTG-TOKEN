/* Phase 1: the Safe takes over the 48 h Timelock from the deployer.
 * The page rebuilds the transaction from the constants below, checks it against
 * the chain and only then offers it to the deployer's wallet. It holds no keys. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("ethers").ethers);
  else root.CTGPhase1 = factory(root.ethers);
})(typeof self !== "undefined" ? self : this, function (ethers) {
  const ACTORS = {
    timelock: "0x716C59FC3243085Cb2cb44deB07772F2F9eD336C",
    safe: "0xcb532bF5D295492C512F81Bc538621F2454fA70E",
    deployer: "0x0c041D358f98c7059c1635D32a3E4b728cab6534"
  };
  // The signers the Safe moved to with its transaction nonce 1 (2-of-3).
  const SIGNERS = [
    "0xBcD7973E22A932b1808b85E566Fb7dE2aFcE8e44",
    "0x3840165490Ec5Fb7dBb3b2B47ed9Af60D2F84270",
    "0x0c041D358f98c7059c1635D32a3E4b728cab6534"
  ];
  const DELAY = 172800;
  const abi = [
    "function grantRole(bytes32 role,address account)",
    "function revokeRole(bytes32 role,address account)",
    "function scheduleBatch(address[] targets,uint256[] values,bytes[] payloads,bytes32 predecessor,bytes32 salt,uint256 delay)",
    "function executeBatch(address[] targets,uint256[] values,bytes[] payloads,bytes32 predecessor,bytes32 salt) payable",
    "function cancel(bytes32 id)",
    "function getOperationState(bytes32 id) view returns (uint8)",
    "function getTimestamp(bytes32 id) view returns (uint256)",
    "function hashOperationBatch(address[] targets,uint256[] values,bytes[] payloads,bytes32 predecessor,bytes32 salt) pure returns (bytes32)"
  ];

  function build() {
    const iface = new ethers.Interface(abi);
    const role = (name) => ethers.id(name);
    const steps = [
      ["grantRole", "PROPOSER_ROLE", ACTORS.safe, "Dar al Safe el permiso de proponer"],
      ["grantRole", "EXECUTOR_ROLE", ACTORS.safe, "Dar al Safe el permiso de ejecutar"],
      ["grantRole", "CANCELLER_ROLE", ACTORS.safe, "Dar al Safe el permiso de cancelar"],
      ["revokeRole", "PROPOSER_ROLE", ACTORS.deployer, "Quitar a la wallet principal el permiso de proponer"],
      ["revokeRole", "CANCELLER_ROLE", ACTORS.deployer, "Quitar a la wallet principal el permiso de cancelar"],
      ["revokeRole", "EXECUTOR_ROLE", ACTORS.deployer, "Quitar a la wallet principal el permiso de ejecutar"]
    ];
    const targets = steps.map(() => ACTORS.timelock);
    const values = steps.map(() => 0n);
    const payloads = steps.map(([method, name, account]) => iface.encodeFunctionData(method, [role(name), account]));
    const predecessor = ethers.ZeroHash;
    const salt = ethers.id(`CTG_GOVERNANCE_CONVERGENCE_V1_SAFE_ROLES:137:${ACTORS.safe.toLowerCase()}`);
    const batch = [targets, values, payloads, predecessor, salt];
    const operationId = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(
      ["address[]", "uint256[]", "bytes[]", "bytes32", "bytes32"], batch));
    return {
      steps: steps.map((step) => step[3]),
      batch,
      operationId,
      schedule: iface.encodeFunctionData("scheduleBatch", [...batch, DELAY]),
      execute: iface.encodeFunctionData("executeBatch", batch)
    };
  }

  return { ACTORS, SIGNERS, DELAY, abi, build };
});

if (typeof document !== "undefined") (function () {
  const { ethers } = window;
  const { ACTORS, SIGNERS, abi, build } = window.CTGPhase1;
  const $ = (id) => document.getElementById(id);
  const plan = build();
  let signer;

  function say(text) { $("estado").textContent = text; }
  function fail(error) { say(`No se pudo completar. Detalle: ${error.shortMessage || error.message || error}`); }

  async function connect() {
    if (!window.ethereum) throw new Error("No se encontró una wallet en este navegador.");
    await window.ethereum.request({ method: "eth_requestAccounts" });
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x89" }] });
    const provider = new ethers.BrowserProvider(window.ethereum, "any");
    signer = await provider.getSigner();
    await refresh();
  }

  async function read() {
    const provider = signer.provider;
    if ((await provider.getNetwork()).chainId !== 137n) throw new Error("La wallet no está en Polygon.");
    const account = await signer.getAddress();
    if (account !== ACTORS.deployer) throw new Error("Conecte la wallet principal (termina en 6534).");
    const timelock = new ethers.Contract(ACTORS.timelock, abi, provider);
    if (await timelock.hashOperationBatch(...plan.batch) !== plan.operationId) {
      throw new Error("La operación no coincide con la que calcula el contrato. No firme.");
    }
    const safe = new ethers.Contract(ACTORS.safe, [
      "function getOwners() view returns (address[])",
      "function getThreshold() view returns (uint256)",
      "function nonce() view returns (uint256)"
    ], provider);
    const [owners, threshold, nonce, state] = await Promise.all([
      safe.getOwners(), safe.getThreshold(), safe.nonce(), timelock.getOperationState(plan.operationId)
    ]);
    const safeOk = threshold === 2n && owners.length === SIGNERS.length &&
      SIGNERS.every((signer) => owners.includes(signer));
    return { timelock, state: Number(state), nonce, safeOk };
  }

  // OpenZeppelin states: 0 unset, 1 waiting, 2 ready, 3 done.
  async function refresh() {
    const { timelock, state, nonce, safeOk } = await read();
    let detail = "Sin programar.";
    if (state === 1) {
      const at = Number(await timelock.getTimestamp(plan.operationId));
      detail = `Programada. Se puede ejecutar desde ${new Date(at * 1000).toLocaleString("es-CO")}.`;
    }
    if (state === 2) detail = "Lista para ejecutar.";
    if (state === 3) detail = "Ejecutada. El Safe ya controla el Timelock.";
    if (!safeOk && state !== 3) detail += " El Safe no tiene los firmantes esperados: no programe ni ejecute; puede cancelar.";
    say(detail);
    $("programar").disabled = !(state === 0 && safeOk);
    $("cancelar").disabled = state !== 1 && state !== 2;
    // The move to these signers was Safe nonce 1, so nonce 3 or more means a
    // later transaction has executed under them.
    $("ejecutar").disabled = !(state === 2 && safeOk && nonce >= 3n && $("probado").checked);
  }

  // Cancelling is the way out, so it must not depend on the Safe being healthy.
  async function send(data, label, needsSafe = true) {
    const { safeOk } = await read();
    if (needsSafe && !safeOk) throw new Error("El Safe no tiene los firmantes esperados. No firme.");
    const request = { to: ACTORS.timelock, data, value: 0n };
    await signer.estimateGas(request); // Fails here if the Timelock would reject it.
    say(`Confirme en su wallet: ${label}.`);
    const tx = await signer.sendTransaction(request);
    $("tx").textContent = `Transacción: https://polygonscan.com/tx/${tx.hash}`;
    say("Enviada. Esperando confirmación…");
    await tx.wait();
    await refresh();
  }

  plan.steps.forEach((text) => {
    const item = document.createElement("li");
    item.textContent = text;
    $("pasos").appendChild(item);
  });
  $("operacion").textContent = plan.operationId;
  $("conectar").addEventListener("click", () => connect().catch(fail));
  $("probado").addEventListener("change", () => signer && refresh().catch(fail));
  $("programar").addEventListener("click", () => send(plan.schedule, "programar la Fase 1").catch(fail));
  $("cancelar").addEventListener("click", () => send(
    new ethers.Interface(abi).encodeFunctionData("cancel", [plan.operationId]), "cancelar la Fase 1", false).catch(fail));
  $("ejecutar").addEventListener("click", () => send(plan.execute, "EJECUTAR la Fase 1 (sin marcha atrás)").catch(fail));
})();
