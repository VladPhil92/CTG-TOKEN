# CTG-TOKEN Autonomous Development Method

## Objective

Develop, test and harden CTG-TOKEN without using Dependabot as an engineering agent and without consuming GitHub-hosted Actions minutes for routine development.

The operating model separates four concerns:

1. **Direct repository engineering** — code is inspected and modified directly through the GitHub integration.
2. **Dedicated execution** — dependency installation, compilation and tests run on a self-hosted CTG runner with normal internet access.
3. **Blockchain safety** — automated assurance has no mainnet signing credentials or Polygon RPC secrets.
4. **Governed production changes** — on-chain upgrades remain a separate, explicitly approved procedure after provenance/storage/governance gates pass.

## Why this model exists

The assistant execution container has Node available but does not have general npm registry egress. GitHub-hosted runners do have network access but consume the repository owner's private-repository Actions allowance. A self-hosted runner removes that tradeoff: GitHub can orchestrate the job while the compute executes on infrastructure controlled by the project.

## Architecture

```text
ChatGPT / engineering agent
        |
        | direct GitHub reads + writes
        v
VladPhil92/CTG-TOKEN (private)
        |
        | change .ctg/verification-request.json
        v
GitHub workflow scheduler
        |
        | runs-on: [self-hosted, linux, x64, ctg-token]
        v
Dedicated CTG runner (WSL/VPS)
        |
        +--> npm registry
        +--> Hardhat 2 canonical assurance (Node 20)
        +--> Hardhat 3 compatibility assurance (Node 22)
        +--> Foundry (optional/requested)
        +--> Slither (optional/requested)
        |
        X--> NO private key
        X--> NO Polygon mainnet RPC credential
        X--> NO explorer credential
        X--> NO Defender credential
```

## Trigger contract

The self-hosted workflow does not run on every push. It runs only when the exact file below changes on `main`:

```text
.ctg/verification-request.json
```

The request is declarative, not a shell script. Supported phases are allowlisted:

```json
{
  "id": "hh3-runtime-parity-001",
  "phases": ["root", "hardhat3"],
  "foundry": true,
  "slither": false
}
```

`scripts/runner/verify-phase.js` rejects unknown phases. The request therefore cannot inject arbitrary commands.

## Canonical phase

The `root` phase uses Node 20 and executes:

1. `npm ci`
2. production dependency audit
3. repository lint
4. canonical Hardhat 2 compilation
5. canonical Hardhat tests
6. token upgrade-safety validation
7. Foundry/Slither only when explicitly requested and installed

The root Hardhat 2 lane remains the production baseline until Hardhat 3 parity is proved.

## Hardhat 3 phase

The `hardhat3` phase switches the runner to Node 22.16.0 and executes:

1. root Hardhat 3 static preflight
2. dependency resolution inside `toolchains/hardhat3/`
3. source SHA-256 synchronization
4. Hardhat 3 build
5. isolated EDR/UUPS smoke suite

The generated Hardhat 3 `package-lock.json` and source manifest are preserved as short-lived runtime evidence so they can be reviewed and, when correct, committed directly by the engineering agent.

## Secret isolation

The verification runner forcibly clears the following values for every child process:

- `PRIVATE_KEY`
- `MNEMONIC`
- `POLYGON_RPC_URL`
- `AMOY_RPC_URL`
- `POLYGONSCAN_API_KEY`
- `ETHERSCAN_API_KEY`
- `DEFENDER_API_KEY`
- `DEFENDER_API_SECRET`

It also sets:

```text
CTG_MAINNET_SIGNING_ENABLED=false
```

Internet access is therefore available for package installation, but automated verification has no mainnet signing path.

## Development cycle

Every engineering phase follows this cycle:

```text
1. Inspect current repository/live evidence
2. Define smallest coherent phase
3. Modify code directly
4. Run static checks available in the assistant container
5. Commit/update verification request
6. Dedicated self-hosted runner executes full runtime verification
7. Read job logs and runtime artifacts
8. Correct any failure directly
9. Re-request verification if necessary
10. Record evidence/documentation
11. Only then advance to the next phase
```

No bot-generated dependency PR is required.

## Production blockchain cycle

Runtime green does not authorize a mainnet transaction. A production upgrade additionally requires:

1. canonical proxy + implementation provenance;
2. exact live source/storage baseline for the contract being changed;
3. storage-layout compatibility;
4. behavioral/unit/property/static-analysis evidence;
5. governance calldata/proposal preparation;
6. explicit production approval;
7. execution through the approved governance/signing path.

Private keys must never be committed to the repository or sent through the verification workflow.

## Runner operating modes

### WSL on-demand

Suitable for development. The runner is available while the dedicated WSL environment is running. There is no need to keep a personal wallet or production key in that distro.

### Dedicated VPS always-on

Preferred for continuous autonomous engineering. The VM contains only build tooling and the GitHub self-hosted runner. It should not contain production blockchain keys.

## Definition of done for a phase

A phase is complete only when all applicable layers are evidenced:

- repository change committed;
- static preflight green;
- canonical runtime green;
- Hardhat 3 runtime green when applicable;
- Foundry/Slither green when required;
- no unexpected on-chain operation;
- documentation/status updated;
- no unresolved first blocking error.

## Current application

The first use of this method is **Hardhat 3 Runtime Parity & UUPS Upgrade Validation**. After the runner is registered, the engineering agent creates the first `.ctg/verification-request.json` and uses the resulting logs/artifacts to complete the Hardhat 3 lockfile, runtime compile, UUPS smoke assurance, behavioral parity and storage-layout parity.
