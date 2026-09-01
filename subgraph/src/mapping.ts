import { BigInt, Address, ethereum } from "@graphprotocol/graph-ts";
import {
  Transfer as TransferEvent,
  Approval as ApprovalEvent,
  VestingScheduleCreated as VestingScheduleCreatedEvent,
  TokensReleased as TokensReleasedEvent,
  FeesCollected as FeesCollectedEvent,
  AccountBlacklisted as AccountBlacklistedEvent,
  AccountWhitelisted as AccountWhitelistedEvent,
  Paused as PausedEvent,
  Unpaused as UnpausedEvent,
  CTGOneV3
} from "../generated/CTGOneV3/CTGOneV3";
import {
  Token,
  Account,
  Transfer,
  Approval,
  VestingSchedule,
  VestingRelease,
  FeeCollected,
  BlacklistEvent,
  WhitelistEvent,
  PauseEvent,
  DailyStats
} from "../generated/schema";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

function getOrCreateToken(address: Address, event: ethereum.Event): Token {
  let token = Token.load(address.toHexString());

  if (token == null) {
    token = new Token(address.toHexString());

    let contract = CTGOneV3.bind(address);
    token.name = contract.name();
    token.symbol = contract.symbol();
    token.decimals = contract.decimals();
    token.totalSupply = contract.totalSupply();
    token.totalBurned = BigInt.fromI32(0);
    token.transferCount = BigInt.fromI32(0);
    token.holderCount = BigInt.fromI32(0);
    token.createdAt = event.block.timestamp;
    token.updatedAt = event.block.timestamp;

    token.feesEnabled = contract.feesEnabled();
    token.transferFeePercentage = contract.transferFeePercentage();
    token.totalFeesCollected = BigInt.fromI32(0);

    token.antiWhaleEnabled = contract.antiWhaleEnabled();
    token.maxTransactionAmount = contract.maxTransactionAmount();
    token.maxWalletAmount = contract.maxWalletAmount();

    token.paused = contract.paused();

    token.save();
  }

  return token as Token;
}

function getOrCreateAccount(address: Address, token: Token, event: ethereum.Event): Account {
  let account = Account.load(address.toHexString());

  if (account == null) {
    account = new Account(address.toHexString());
    account.token = token.id;
    account.balance = BigInt.fromI32(0);
    account.hasVesting = false;
    account.isBlacklisted = false;
    account.isWhitelisted = false;
    account.transfersSent = BigInt.fromI32(0);
    account.transfersReceived = BigInt.fromI32(0);
    account.totalSent = BigInt.fromI32(0);
    account.totalReceived = BigInt.fromI32(0);
    account.totalBurned = BigInt.fromI32(0);
    account.totalFeesCollected = BigInt.fromI32(0);
    account.firstTransferAt = event.block.timestamp;
    account.lastTransferAt = event.block.timestamp;

    token.holderCount = token.holderCount.plus(BigInt.fromI32(1));
    token.save();

    account.save();
  }

  return account as Account;
}

function updateAccountBalance(address: Address, token: Token): void {
  let account = Account.load(address.toHexString());
  if (account != null) {
    let contract = CTGOneV3.bind(Address.fromString(token.id));
    account.balance = contract.balanceOf(address);
    account.save();
  }
}

export function handleTransfer(event: TransferEvent): void {
  let token = getOrCreateToken(event.address, event);

  let from = getOrCreateAccount(event.params.from, token, event);
  let to = getOrCreateAccount(event.params.to, token, event);

  let transfer = new Transfer(
    event.transaction.hash.toHex() + "-" + event.logIndex.toString()
  );
  transfer.token = token.id;
  transfer.from = from.id;
  transfer.to = to.id;
  transfer.amount = event.params.value;
  transfer.timestamp = event.block.timestamp;
  transfer.blockNumber = event.block.number;
  transfer.transactionHash = event.transaction.hash;
  transfer.save();

  from.transfersSent = from.transfersSent.plus(BigInt.fromI32(1));
  from.totalSent = from.totalSent.plus(event.params.value);
  from.lastTransferAt = event.block.timestamp;
  from.save();

  to.transfersReceived = to.transfersReceived.plus(BigInt.fromI32(1));
  to.totalReceived = to.totalReceived.plus(event.params.value);
  to.lastTransferAt = event.block.timestamp;
  to.save();

  updateAccountBalance(event.params.from, token);
  updateAccountBalance(event.params.to, token);

  if (event.params.to.toHexString() == ZERO_ADDRESS) {
    token.totalBurned = token.totalBurned.plus(event.params.value);
    from.totalBurned = from.totalBurned.plus(event.params.value);
  }

  token.transferCount = token.transferCount.plus(BigInt.fromI32(1));
  token.totalSupply = CTGOneV3.bind(event.address).totalSupply();
  token.updatedAt = event.block.timestamp;
  token.save();

  updateDailyStats(token, event, event.params.value, false);
}

export function handleApproval(event: ApprovalEvent): void {
  let token = getOrCreateToken(event.address, event);
  let owner = getOrCreateAccount(event.params.owner, token, event);

  let approval = new Approval(
    owner.id + "-" + event.params.spender.toHexString()
  );
  approval.token = token.id;
  approval.owner = owner.id;
  approval.spender = event.params.spender;
  approval.amount = event.params.value;
  approval.timestamp = event.block.timestamp;
  approval.blockNumber = event.block.number;
  approval.transactionHash = event.transaction.hash;
  approval.save();
}

export function handleVestingScheduleCreated(event: VestingScheduleCreatedEvent): void {
  let token = getOrCreateToken(event.address, event);
  let beneficiary = getOrCreateAccount(event.params.beneficiary, token, event);

  let vesting = new VestingSchedule(beneficiary.id);
  vesting.token = token.id;
  vesting.beneficiary = beneficiary.id;
  vesting.totalAmount = event.params.amount;
  vesting.releasedAmount = BigInt.fromI32(0);
  vesting.startTime = event.block.timestamp;
  vesting.duration = event.params.duration;
  vesting.cliffDuration = BigInt.fromI32(0);
  vesting.isActive = true;
  vesting.isComplete = false;
  vesting.createdAt = event.block.timestamp;
  vesting.createdAtBlock = event.block.number;
  vesting.save();

  beneficiary.hasVesting = true;
  beneficiary.vestingSchedule = vesting.id;
  beneficiary.save();
}

export function handleTokensReleased(event: TokensReleasedEvent): void {
  let token = getOrCreateToken(event.address, event);
  let beneficiary = getOrCreateAccount(event.params.beneficiary, token, event);

  let release = new VestingRelease(
    event.transaction.hash.toHex() + "-" + event.logIndex.toString()
  );
  release.vestingSchedule = beneficiary.id;
  release.beneficiary = beneficiary.id;
  release.amount = event.params.amount;
  release.timestamp = event.block.timestamp;
  release.blockNumber = event.block.number;
  release.transactionHash = event.transaction.hash;
  release.save();

  let vesting = VestingSchedule.load(beneficiary.id);
  if (vesting != null) {
    vesting.releasedAmount = vesting.releasedAmount.plus(event.params.amount);
    if (vesting.releasedAmount.equals(vesting.totalAmount)) {
      vesting.isComplete = true;
      vesting.isActive = false;
    }
    vesting.save();
  }
}

export function handleFeesCollected(event: FeesCollectedEvent): void {
  let token = getOrCreateToken(event.address, event);
  let from = getOrCreateAccount(event.params.from, token, event);
  let to = getOrCreateAccount(event.params.to, token, event);

  let feeCollected = new FeeCollected(
    event.transaction.hash.toHex() + "-" + event.logIndex.toString()
  );
  feeCollected.token = token.id;
  feeCollected.from = from.id;
  feeCollected.to = to.id;
  feeCollected.fee = event.params.fee;
  feeCollected.timestamp = event.block.timestamp;
  feeCollected.blockNumber = event.block.number;
  feeCollected.transactionHash = event.transaction.hash;
  feeCollected.save();

  token.totalFeesCollected = token.totalFeesCollected.plus(event.params.fee);
  token.save();

  to.totalFeesCollected = to.totalFeesCollected.plus(event.params.fee);
  to.save();
}

export function handleAccountBlacklisted(event: AccountBlacklistedEvent): void {
  let token = getOrCreateToken(event.address, event);
  let account = getOrCreateAccount(event.params.account, token, event);

  account.isBlacklisted = event.params.status;
  account.save();

  let blacklistEvent = new BlacklistEvent(
    event.transaction.hash.toHex() + "-" + event.logIndex.toString()
  );
  blacklistEvent.token = token.id;
  blacklistEvent.account = account.id;
  blacklistEvent.blacklisted = event.params.status;
  blacklistEvent.timestamp = event.block.timestamp;
  blacklistEvent.blockNumber = event.block.number;
  blacklistEvent.transactionHash = event.transaction.hash;
  blacklistEvent.save();
}

export function handleAccountWhitelisted(event: AccountWhitelistedEvent): void {
  let token = getOrCreateToken(event.address, event);
  let account = getOrCreateAccount(event.params.account, token, event);

  account.isWhitelisted = event.params.status;
  account.save();

  let whitelistEvent = new WhitelistEvent(
    event.transaction.hash.toHex() + "-" + event.logIndex.toString()
  );
  whitelistEvent.token = token.id;
  whitelistEvent.account = account.id;
  whitelistEvent.whitelisted = event.params.status;
  whitelistEvent.timestamp = event.block.timestamp;
  whitelistEvent.blockNumber = event.block.number;
  whitelistEvent.transactionHash = event.transaction.hash;
  whitelistEvent.save();
}

export function handlePaused(event: PausedEvent): void {
  let token = getOrCreateToken(event.address, event);
  token.paused = true;
  token.save();

  let pauseEvent = new PauseEvent(
    event.transaction.hash.toHex() + "-" + event.logIndex.toString()
  );
  pauseEvent.token = token.id;
  pauseEvent.paused = true;
  pauseEvent.triggeredBy = event.params.account;
  pauseEvent.timestamp = event.block.timestamp;
  pauseEvent.blockNumber = event.block.number;
  pauseEvent.transactionHash = event.transaction.hash;
  pauseEvent.save();
}

export function handleUnpaused(event: UnpausedEvent): void {
  let token = getOrCreateToken(event.address, event);
  token.paused = false;
  token.save();

  let pauseEvent = new PauseEvent(
    event.transaction.hash.toHex() + "-" + event.logIndex.toString()
  );
  pauseEvent.token = token.id;
  pauseEvent.paused = false;
  pauseEvent.triggeredBy = event.params.account;
  pauseEvent.timestamp = event.block.timestamp;
  pauseEvent.blockNumber = event.block.number;
  pauseEvent.transactionHash = event.transaction.hash;
  pauseEvent.save();
}

function updateDailyStats(
  token: Token,
  event: ethereum.Event,
  volume: BigInt,
  isBurn: boolean
): void {
  let dayTimestamp = event.block.timestamp.toI32() / 86400;
  let dailyStatsId = token.id + "-" + dayTimestamp.toString();

  let stats = DailyStats.load(dailyStatsId);
  if (stats == null) {
    stats = new DailyStats(dailyStatsId);
    stats.token = token.id;
    stats.date = dayTimestamp;
    stats.transferCount = BigInt.fromI32(0);
    stats.volumeTransferred = BigInt.fromI32(0);
    stats.volumeBurned = BigInt.fromI32(0);
    stats.feesCollected = BigInt.fromI32(0);
    stats.activeAccounts = BigInt.fromI32(0);
    stats.newAccounts = BigInt.fromI32(0);
    stats.totalSupply = token.totalSupply;
    stats.holderCount = token.holderCount;
  }

  stats.transferCount = stats.transferCount.plus(BigInt.fromI32(1));
  stats.volumeTransferred = stats.volumeTransferred.plus(volume);
  if (isBurn) {
    stats.volumeBurned = stats.volumeBurned.plus(volume);
  }
  stats.totalSupply = token.totalSupply;
  stats.holderCount = token.holderCount;
  stats.save();
}
