# CTG Self-Hosted Runner — One-Time Bootstrap

## Purpose

This is the only manual infrastructure bootstrap required for the autonomous CTG-TOKEN engineering loop. After the runner appears as `Idle` in GitHub, routine verification requests can be initiated by repository commits and inspected remotely.

## Security requirement

Use a dedicated environment with **no wallet seed, no production private key, no Defender secret and no personal browser profile**.

Preferred options:

- dedicated Ubuntu/WSL distribution used only for CTG build work; or
- small dedicated Linux VPS for always-on availability.

Do not register the runner directly inside an environment that stores production blockchain keys.

## 1. Create the runner in GitHub

In the repository UI:

1. Open **Settings**.
2. Open **Actions → Runners**.
3. Select **New self-hosted runner**.
4. Choose **Linux** and **x64**.
5. GitHub will display the current download/configuration commands and a short-lived registration token.

Use the commands shown by GitHub rather than copying an old runner version from documentation.

During configuration add the custom label:

```text
ctg-token
```

The resulting runner must expose these labels:

```text
self-hosted
linux
x64
ctg-token
```

**Do not paste the registration token into chat or commit it to the repository.**

## 2. Base packages

A minimal Ubuntu/WSL environment should have:

```bash
sudo apt update
sudo apt install -y git curl build-essential python3 python3-pip pipx jq
```

Node is selected by `actions/setup-node` inside the self-hosted verification workflow, so the repository can use Node 20 for the canonical lane and Node 22 for the Hardhat 3 lane.

## 3. Optional security tooling

Foundry is required when a verification request sets `foundry: true`.

Install it using the current official Foundry installation procedure, then verify:

```bash
forge --version
```

Slither is required when a request sets `slither: true`.

A common isolated installation is:

```bash
pipx install slither-analyzer
slither --version
```

## 4. Run as a service

For an always-on Linux/VPS runner, use the service commands provided with the GitHub Actions runner package (`svc.sh`) after registration.

For WSL on-demand, it is acceptable to start the runner only during engineering sessions. The GitHub job will remain queued while the dedicated runner is offline and will begin when the runner comes online.

## 5. Validate in GitHub

Return to:

**Settings → Actions → Runners**

The runner should show:

```text
Idle
```

with the `ctg-token` label.

At that point the autonomous verification channel is ready.

## What happens next

The engineering agent will create or update:

```text
.ctg/verification-request.json
```

That exact file change triggers `.github/workflows/self-hosted-verification.yml`.

Because the job targets only `[self-hosted, linux, x64, ctg-token]`, it will not fall back to a GitHub-hosted runner.

The first requested run should be:

```json
{
  "id": "hardhat3-runtime-parity-001",
  "phases": ["root", "hardhat3"],
  "foundry": true,
  "slither": false
}
```

After the job completes, its logs and the generated Hardhat 3 runtime evidence can be inspected and used to continue the migration.
