use std::{fs, path::PathBuf};

use litesvm::LiteSVM;
use solana_account::Account;
use solana_address::Address;
use solana_clock::Clock;
use solana_instruction::{AccountMeta, Instruction};
use solana_keypair::Keypair;
use solana_message::Message;
use solana_signer::Signer;
use solana_transaction::{InstructionError, Transaction, TransactionError};
use veil_market::{
    commitment::compute_ticket_commitment,
    constants::{
        FINAL_SCORE_PERIOD, MARKET_SEED, MILLIS_PER_DAY, POSITION_SEED, SCORE_0_KEY, SCORE_1_KEY,
        TXLINE_DEVNET_ID, TXLINE_ROOT_SEED, VAULT_SEED,
    },
    error::VeilError,
    state::{MarketStatus, MarketView, PositionState, PositionView},
    ID,
};

const ABI_VERSION: u8 = 1;
const MARKET_ID: u64 = 77;
const FIXTURE_ID: i64 = 42;
const STAKE: u64 = 50_000_000;
const START_TIME: i64 = 1_800_000_000;
const PROOF_TIMESTAMP_MS: i64 = 1_700_000_000_000;

fn artifact(name: &str) -> Vec<u8> {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../target/deploy")
        .join(name);
    fs::read(&path).unwrap_or_else(|error| {
        panic!(
            "missing SBF artifact {} ({error}); run cargo build-sbf for both workspace programs",
            path.display()
        )
    })
}

fn set_time(svm: &mut LiteSVM, unix_timestamp: i64) {
    let mut clock = svm.get_sysvar::<Clock>();
    clock.unix_timestamp = unix_timestamp;
    svm.set_sysvar(&clock);
}

fn send(svm: &mut LiteSVM, instruction: Instruction, payer: &Keypair, signers: &[&Keypair]) {
    svm.expire_blockhash();
    let blockhash = svm.latest_blockhash();
    let message = Message::new_with_blockhash(&[instruction], Some(&payer.pubkey()), &blockhash);
    let transaction = Transaction::new(signers, message, blockhash);
    svm.send_transaction(transaction).unwrap();
}

fn assert_send_fails_with(
    svm: &mut LiteSVM,
    instruction: Instruction,
    payer: &Keypair,
    signers: &[&Keypair],
    expected: VeilError,
) {
    svm.expire_blockhash();
    let blockhash = svm.latest_blockhash();
    let message = Message::new_with_blockhash(&[instruction], Some(&payer.pubkey()), &blockhash);
    let transaction = Transaction::new(signers, message, blockhash);
    let failure = svm
        .send_transaction(transaction)
        .expect_err("transaction unexpectedly succeeded");
    assert_eq!(
        failure.err,
        TransactionError::InstructionError(0, InstructionError::Custom(expected as u32)),
        "unexpected transaction failure; logs:\n{}",
        failure.meta.pretty_logs(),
    );
}

fn market_pda(authority: &Address) -> (Address, u8) {
    Address::find_program_address(
        &[MARKET_SEED, authority.as_ref(), &MARKET_ID.to_le_bytes()],
        &ID,
    )
}

fn vault_pda(market: &Address) -> (Address, u8) {
    Address::find_program_address(&[VAULT_SEED, market.as_ref()], &ID)
}

fn position_pda(market: &Address, funder: &Address, commitment: &[u8; 32]) -> (Address, u8) {
    Address::find_program_address(
        &[POSITION_SEED, market.as_ref(), funder.as_ref(), commitment],
        &ID,
    )
}

fn instruction_data(opcode: u8, body: &[u8]) -> Vec<u8> {
    let mut data = Vec::with_capacity(body.len() + 2);
    data.extend_from_slice(&[ABI_VERSION, opcode]);
    data.extend_from_slice(body);
    data
}

fn initialize_instruction(
    authority: &Address,
    market: Address,
    vault: Address,
    sweep_recipient: &Address,
) -> Instruction {
    let mut body = Vec::new();
    body.extend_from_slice(&MARKET_ID.to_le_bytes());
    body.extend_from_slice(&FIXTURE_ID.to_le_bytes());
    body.extend_from_slice(&STAKE.to_le_bytes());
    body.extend_from_slice(&(START_TIME + 10).to_le_bytes());
    body.extend_from_slice(&(START_TIME + 1_000).to_le_bytes());
    body.extend_from_slice(&15i64.to_le_bytes());
    body.extend_from_slice(&60i64.to_le_bytes());
    body.extend_from_slice(&PROOF_TIMESTAMP_MS.to_le_bytes());
    body.push(1); // HistoricalReplay
    body.extend_from_slice(sweep_recipient.as_ref());
    Instruction {
        program_id: ID,
        accounts: vec![
            AccountMeta::new(*authority, true),
            AccountMeta::new(market, false),
            AccountMeta::new(vault, false),
            AccountMeta::new_readonly(pinocchio_system::ID, false),
        ],
        data: instruction_data(0, &body),
    }
}

fn commit_instruction(
    funder: Address,
    market: Address,
    vault: Address,
    position: Address,
    commitment: [u8; 32],
) -> Instruction {
    Instruction {
        program_id: ID,
        accounts: vec![
            AccountMeta::new(funder, true),
            AccountMeta::new(market, false),
            AccountMeta::new(vault, false),
            AccountMeta::new(position, false),
            AccountMeta::new_readonly(pinocchio_system::ID, false),
        ],
        data: instruction_data(1, &commitment),
    }
}

fn position_fixture(
    market: &Address,
    funder: &Address,
    outcome: u8,
    nonce_byte: u8,
) -> (Address, [u8; 32], [u8; 32]) {
    let nonce = [nonce_byte; 32];
    let commitment = compute_ticket_commitment(&ID, market, outcome, STAKE, funder, funder, &nonce);
    let (position, _) = position_pda(market, funder, &commitment);
    (position, commitment, nonce)
}

fn commit_position(
    svm: &mut LiteSVM,
    authority: &Keypair,
    market: Address,
    vault: Address,
    outcome: u8,
    nonce_byte: u8,
) -> (Address, [u8; 32]) {
    let authority_address = authority.pubkey();
    let (position, commitment, nonce) =
        position_fixture(&market, &authority_address, outcome, nonce_byte);
    send(
        svm,
        commit_instruction(authority_address, market, vault, position, commitment),
        authority,
        &[authority],
    );
    (position, nonce)
}

fn reveal_instruction(
    recipient: Address,
    market: Address,
    position: Address,
    outcome: u8,
    nonce: &[u8; 32],
) -> Instruction {
    let mut body = vec![outcome];
    body.extend_from_slice(nonce);
    Instruction {
        program_id: ID,
        accounts: vec![
            AccountMeta::new_readonly(recipient, true),
            AccountMeta::new(market, false),
            AccountMeta::new(position, false),
        ],
        data: instruction_data(3, &body),
    }
}

fn finalize_instruction(market: Address) -> Instruction {
    Instruction {
        program_id: ID,
        accounts: vec![AccountMeta::new(market, false)],
        data: instruction_data(4, &[]),
    }
}

fn claim_instruction(
    recipient: Address,
    market: Address,
    vault: Address,
    position: Address,
) -> Instruction {
    Instruction {
        program_id: ID,
        accounts: vec![
            AccountMeta::new(recipient, true),
            AccountMeta::new(market, false),
            AccountMeta::new(vault, false),
            AccountMeta::new(position, false),
        ],
        data: instruction_data(5, &[]),
    }
}

fn validation_payload(score_0: i32, score_1: i32) -> Vec<u8> {
    let mut payload = Vec::new();
    payload.extend_from_slice(&PROOF_TIMESTAMP_MS.to_le_bytes());
    payload.extend_from_slice(&FIXTURE_ID.to_le_bytes());
    payload.extend_from_slice(&1i32.to_le_bytes());
    payload.extend_from_slice(&PROOF_TIMESTAMP_MS.to_le_bytes());
    payload.extend_from_slice(&PROOF_TIMESTAMP_MS.to_le_bytes());
    payload.extend_from_slice(&[7; 32]);
    payload.extend_from_slice(&0u32.to_le_bytes());
    payload.extend_from_slice(&0u32.to_le_bytes());
    payload.extend_from_slice(&[8; 32]);
    payload.extend_from_slice(&2u32.to_le_bytes());
    payload.extend_from_slice(&SCORE_0_KEY.to_le_bytes());
    payload.extend_from_slice(&score_0.to_le_bytes());
    payload.extend_from_slice(&FINAL_SCORE_PERIOD.to_le_bytes());
    payload.extend_from_slice(&0u32.to_le_bytes());
    payload.extend_from_slice(&SCORE_1_KEY.to_le_bytes());
    payload.extend_from_slice(&score_1.to_le_bytes());
    payload.extend_from_slice(&FINAL_SCORE_PERIOD.to_le_bytes());
    payload.extend_from_slice(&0u32.to_le_bytes());
    payload
}

fn load_market(svm: &LiteSVM, market: &Address) -> (MarketStatus, u64, u64, i64, i64) {
    let account = svm.get_account(market).unwrap();
    let state = MarketView::load(&account.data).unwrap();
    (
        state.status().unwrap(),
        state.total_locked().unwrap(),
        state.total_paid().unwrap(),
        state.reveal_deadline().unwrap(),
        state.settlement_deadline().unwrap(),
    )
}

struct InitializedHarness {
    svm: LiteSVM,
    authority: Keypair,
    market: Address,
    vault: Address,
}

fn initialized_harness() -> InitializedHarness {
    let mut svm = LiteSVM::new();
    svm.add_program(ID, &artifact("veil_market.so")).unwrap();
    svm.add_program(TXLINE_DEVNET_ID, &artifact("txline_test_stub.so"))
        .unwrap();

    let authority = Keypair::new();
    let authority_address = authority.pubkey();
    svm.airdrop(&authority_address, 5_000_000_000).unwrap();
    set_time(&mut svm, START_TIME);

    let (market, _) = market_pda(&authority_address);
    let (vault, _) = vault_pda(&market);
    send(
        &mut svm,
        initialize_instruction(&authority_address, market, vault, &authority_address),
        &authority,
        &[&authority],
    );

    InitializedHarness {
        svm,
        authority,
        market,
        vault,
    }
}

struct CommittedHarness {
    svm: LiteSVM,
    authority: Keypair,
    market: Address,
    vault: Address,
    position: Address,
    nonce: [u8; 32],
}

fn committed_harness(outcome: u8, nonce_byte: u8) -> CommittedHarness {
    let InitializedHarness {
        mut svm,
        authority,
        market,
        vault,
    } = initialized_harness();
    let (position, nonce) =
        commit_position(&mut svm, &authority, market, vault, outcome, nonce_byte);

    CommittedHarness {
        svm,
        authority,
        market,
        vault,
        position,
        nonce,
    }
}

fn install_daily_root(svm: &mut LiteSVM, response: u8) -> (Address, u8) {
    let epoch_day = (PROOF_TIMESTAMP_MS / MILLIS_PER_DAY) as u16;
    let (daily_root, root_bump) = Address::find_program_address(
        &[TXLINE_ROOT_SEED, &epoch_day.to_le_bytes()],
        &TXLINE_DEVNET_ID,
    );
    svm.set_account(
        daily_root,
        Account {
            lamports: 1_000_000,
            data: vec![response],
            owner: TXLINE_DEVNET_ID,
            executable: false,
            rent_epoch: 0,
        },
    )
    .unwrap();
    (daily_root, root_bump)
}

fn resolve_instruction(
    market: Address,
    daily_root: Address,
    root_bump: u8,
    score_0: i32,
    score_1: i32,
) -> Instruction {
    let mut body = vec![root_bump];
    body.extend_from_slice(&validation_payload(score_0, score_1));
    Instruction {
        program_id: ID,
        accounts: vec![
            AccountMeta::new(market, false),
            AccountMeta::new_readonly(daily_root, false),
            AccountMeta::new_readonly(TXLINE_DEVNET_ID, false),
        ],
        data: instruction_data(2, &body),
    }
}

fn resolve_committed(harness: &mut CommittedHarness, score_0: i32, score_1: i32) -> i64 {
    set_time(&mut harness.svm, START_TIME + 10);
    let (daily_root, root_bump) = install_daily_root(&mut harness.svm, 1);
    send(
        &mut harness.svm,
        resolve_instruction(harness.market, daily_root, root_bump, score_0, score_1),
        &harness.authority,
        &[&harness.authority],
    );
    load_market(&harness.svm, &harness.market).3
}

fn position_state(svm: &LiteSVM, position: &Address) -> PositionState {
    let account = svm.get_account(position).unwrap();
    PositionView::load(&account.data).unwrap().state().unwrap()
}

#[test]
fn hidden_pick_resolves_reveals_and_claims_through_cpi() {
    let mut svm = LiteSVM::new();
    svm.add_program(ID, &artifact("veil_market.so")).unwrap();
    svm.add_program(TXLINE_DEVNET_ID, &artifact("txline_test_stub.so"))
        .unwrap();

    let authority = Keypair::new();
    let authority_address = authority.pubkey();
    svm.airdrop(&authority_address, 5_000_000_000).unwrap();
    set_time(&mut svm, START_TIME);

    let (market, _) = market_pda(&authority_address);
    let (vault, _) = vault_pda(&market);
    send(
        &mut svm,
        initialize_instruction(&authority_address, market, vault, &authority_address),
        &authority,
        &[&authority],
    );

    let nonce = [42u8; 32];
    let commitment = compute_ticket_commitment(
        &ID,
        &market,
        1,
        STAKE,
        &authority_address,
        &authority_address,
        &nonce,
    );
    let (position, _) = position_pda(&market, &authority_address, &commitment);
    send(
        &mut svm,
        Instruction {
            program_id: ID,
            accounts: vec![
                AccountMeta::new(authority_address, true),
                AccountMeta::new(market, false),
                AccountMeta::new(vault, false),
                AccountMeta::new(position, false),
                AccountMeta::new_readonly(pinocchio_system::ID, false),
            ],
            data: instruction_data(1, &commitment),
        },
        &authority,
        &[&authority],
    );
    assert_eq!(load_market(&svm, &market).1, STAKE);

    set_time(&mut svm, START_TIME + 10);
    let epoch_day = (PROOF_TIMESTAMP_MS / MILLIS_PER_DAY) as u16;
    let (daily_root, root_bump) = Address::find_program_address(
        &[TXLINE_ROOT_SEED, &epoch_day.to_le_bytes()],
        &TXLINE_DEVNET_ID,
    );
    svm.set_account(
        daily_root,
        Account {
            lamports: 1_000_000,
            data: vec![1],
            owner: TXLINE_DEVNET_ID,
            executable: false,
            rent_epoch: 0,
        },
    )
    .unwrap();
    let payload = validation_payload(2, 1);
    let mut resolve_body = vec![root_bump];
    resolve_body.extend_from_slice(&payload);
    send(
        &mut svm,
        Instruction {
            program_id: ID,
            accounts: vec![
                AccountMeta::new(market, false),
                AccountMeta::new_readonly(daily_root, false),
                AccountMeta::new_readonly(TXLINE_DEVNET_ID, false),
            ],
            data: instruction_data(2, &resolve_body),
        },
        &authority,
        &[&authority],
    );
    let (status, _, _, reveal_deadline, provisional_settlement_deadline) =
        load_market(&svm, &market);
    assert_eq!(status, MarketStatus::Reveal);
    assert_eq!(provisional_settlement_deadline, 0);

    let mut reveal_body = vec![1];
    reveal_body.extend_from_slice(&nonce);
    send(
        &mut svm,
        Instruction {
            program_id: ID,
            accounts: vec![
                AccountMeta::new_readonly(authority_address, true),
                AccountMeta::new(market, false),
                AccountMeta::new(position, false),
            ],
            data: instruction_data(3, &reveal_body),
        },
        &authority,
        &[&authority],
    );
    let position_account = svm.get_account(&position).unwrap();
    assert_eq!(
        PositionView::load(&position_account.data)
            .unwrap()
            .state()
            .unwrap(),
        PositionState::Revealed
    );

    set_time(&mut svm, reveal_deadline);
    send(
        &mut svm,
        Instruction {
            program_id: ID,
            accounts: vec![AccountMeta::new(market, false)],
            data: instruction_data(4, &[]),
        },
        &authority,
        &[&authority],
    );
    assert_eq!(load_market(&svm, &market).0, MarketStatus::Claims);

    let settlement_deadline = load_market(&svm, &market).4;
    assert!(svm.get_sysvar::<Clock>().unix_timestamp < settlement_deadline);
    send(
        &mut svm,
        Instruction {
            program_id: ID,
            accounts: vec![
                AccountMeta::new(authority_address, true),
                AccountMeta::new(market, false),
                AccountMeta::new(vault, false),
                AccountMeta::new(position, false),
            ],
            data: instruction_data(5, &[]),
        },
        &authority,
        &[&authority],
    );
    let (status, total_locked, total_paid, _, _) = load_market(&svm, &market);
    assert_eq!(status, MarketStatus::Claims);
    assert_eq!(total_locked, STAKE);
    assert_eq!(total_paid, STAKE);
    let position_account = svm.get_account(&position).unwrap();
    assert_eq!(
        PositionView::load(&position_account.data)
            .unwrap()
            .state()
            .unwrap(),
        PositionState::Claimed
    );
}

#[test]
fn txline_false_missing_and_malformed_returns_leave_market_open() {
    for response in [0u8, 2, 3] {
        let mut harness = committed_harness(1, response + 10);
        set_time(&mut harness.svm, START_TIME + 10);
        let (daily_root, root_bump) = install_daily_root(&mut harness.svm, response);
        let expected = match response {
            0 => VeilError::TxLineRejected,
            2 => VeilError::MissingReturnData,
            3 => VeilError::MalformedReturnData,
            _ => unreachable!(),
        };
        assert_send_fails_with(
            &mut harness.svm,
            resolve_instruction(harness.market, daily_root, root_bump, 2, 1),
            &harness.authority,
            &[&harness.authority],
            expected,
        );
        assert_eq!(
            load_market(&harness.svm, &harness.market).0,
            MarketStatus::Open
        );
    }
}

#[test]
fn zero_winner_market_refunds_then_closes_at_exact_deadline() {
    let mut harness = committed_harness(0, 21);
    set_time(&mut harness.svm, START_TIME + 10);
    let (daily_root, root_bump) = install_daily_root(&mut harness.svm, 1);
    send(
        &mut harness.svm,
        resolve_instruction(harness.market, daily_root, root_bump, 2, 1),
        &harness.authority,
        &[&harness.authority],
    );
    let (_, _, _, reveal_deadline, provisional_settlement_deadline) =
        load_market(&harness.svm, &harness.market);
    assert_eq!(provisional_settlement_deadline, 0);

    assert_send_fails_with(
        &mut harness.svm,
        Instruction {
            program_id: ID,
            accounts: vec![
                AccountMeta::new(harness.market, false),
                AccountMeta::new(harness.vault, false),
                AccountMeta::new(harness.authority.pubkey(), false),
            ],
            data: instruction_data(8, &[]),
        },
        &harness.authority,
        &[&harness.authority],
        VeilError::WrongPhase,
    );

    set_time(&mut harness.svm, reveal_deadline);
    send(
        &mut harness.svm,
        Instruction {
            program_id: ID,
            accounts: vec![AccountMeta::new(harness.market, false)],
            data: instruction_data(4, &[]),
        },
        &harness.authority,
        &[&harness.authority],
    );
    assert_eq!(
        load_market(&harness.svm, &harness.market).0,
        MarketStatus::Refunds
    );
    let settlement_deadline = load_market(&harness.svm, &harness.market).4;

    send(
        &mut harness.svm,
        Instruction {
            program_id: ID,
            accounts: vec![
                AccountMeta::new(harness.authority.pubkey(), true),
                AccountMeta::new(harness.market, false),
                AccountMeta::new(harness.vault, false),
                AccountMeta::new(harness.position, false),
            ],
            data: instruction_data(7, &[]),
        },
        &harness.authority,
        &[&harness.authority],
    );
    let market_account = harness.svm.get_account(&harness.market).unwrap();
    let market = MarketView::load(&market_account.data).unwrap();
    assert_eq!(market.total_refunded().unwrap(), STAKE);
    let position_account = harness.svm.get_account(&harness.position).unwrap();
    assert_eq!(
        PositionView::load(&position_account.data)
            .unwrap()
            .state()
            .unwrap(),
        PositionState::Refunded
    );

    set_time(&mut harness.svm, settlement_deadline);
    send(
        &mut harness.svm,
        Instruction {
            program_id: ID,
            accounts: vec![
                AccountMeta::new(harness.market, false),
                AccountMeta::new(harness.vault, false),
                AccountMeta::new(harness.authority.pubkey(), false),
            ],
            data: instruction_data(8, &[]),
        },
        &harness.authority,
        &[&harness.authority],
    );
    assert_eq!(
        load_market(&harness.svm, &harness.market).0,
        MarketStatus::Closed
    );
}

#[test]
fn unresolved_market_cancels_and_refunds_at_exact_resolution_deadline() {
    let mut harness = committed_harness(1, 31);
    set_time(&mut harness.svm, START_TIME + 1_000);
    send(
        &mut harness.svm,
        Instruction {
            program_id: ID,
            accounts: vec![AccountMeta::new(harness.market, false)],
            data: instruction_data(6, &[]),
        },
        &harness.authority,
        &[&harness.authority],
    );
    assert_eq!(
        load_market(&harness.svm, &harness.market).0,
        MarketStatus::Refunds
    );

    send(
        &mut harness.svm,
        Instruction {
            program_id: ID,
            accounts: vec![
                AccountMeta::new(harness.authority.pubkey(), true),
                AccountMeta::new(harness.market, false),
                AccountMeta::new(harness.vault, false),
                AccountMeta::new(harness.position, false),
            ],
            data: instruction_data(7, &[]),
        },
        &harness.authority,
        &[&harness.authority],
    );
    let market_account = harness.svm.get_account(&harness.market).unwrap();
    assert_eq!(
        MarketView::load(&market_account.data)
            .unwrap()
            .total_refunded()
            .unwrap(),
        STAKE
    );
}

#[test]
fn delayed_finalize_starts_a_fresh_settlement_window() {
    let mut harness = committed_harness(0, 36);
    set_time(&mut harness.svm, START_TIME + 10);
    let (daily_root, root_bump) = install_daily_root(&mut harness.svm, 1);
    send(
        &mut harness.svm,
        resolve_instruction(harness.market, daily_root, root_bump, 2, 1),
        &harness.authority,
        &[&harness.authority],
    );
    let (_, _, _, reveal_deadline, settlement_deadline) =
        load_market(&harness.svm, &harness.market);
    assert_eq!(settlement_deadline, 0);
    let finalized_at = reveal_deadline + 10;
    set_time(&mut harness.svm, finalized_at);
    send(
        &mut harness.svm,
        Instruction {
            program_id: ID,
            accounts: vec![AccountMeta::new(harness.market, false)],
            data: instruction_data(4, &[]),
        },
        &harness.authority,
        &[&harness.authority],
    );
    let (status, _, _, _, new_settlement_deadline) = load_market(&harness.svm, &harness.market);
    assert_eq!(status, MarketStatus::Refunds);
    assert_eq!(new_settlement_deadline, finalized_at + 60);

    send(
        &mut harness.svm,
        Instruction {
            program_id: ID,
            accounts: vec![
                AccountMeta::new(harness.authority.pubkey(), true),
                AccountMeta::new(harness.market, false),
                AccountMeta::new(harness.vault, false),
                AccountMeta::new(harness.position, false),
            ],
            data: instruction_data(7, &[]),
        },
        &harness.authority,
        &[&harness.authority],
    );
}

#[test]
fn wrong_reveal_secret_does_not_change_position_or_winner_count() {
    let mut harness = committed_harness(1, 41);
    set_time(&mut harness.svm, START_TIME + 10);
    let (daily_root, root_bump) = install_daily_root(&mut harness.svm, 1);
    send(
        &mut harness.svm,
        resolve_instruction(harness.market, daily_root, root_bump, 2, 1),
        &harness.authority,
        &[&harness.authority],
    );

    let mut body = vec![1];
    body.extend_from_slice(&[99u8; 32]);
    assert_send_fails_with(
        &mut harness.svm,
        Instruction {
            program_id: ID,
            accounts: vec![
                AccountMeta::new_readonly(harness.authority.pubkey(), true),
                AccountMeta::new(harness.market, false),
                AccountMeta::new(harness.position, false),
            ],
            data: instruction_data(3, &body),
        },
        &harness.authority,
        &[&harness.authority],
        VeilError::CommitmentMismatch,
    );

    let market_account = harness.svm.get_account(&harness.market).unwrap();
    assert_eq!(
        MarketView::load(&market_account.data)
            .unwrap()
            .revealed_winners()
            .unwrap(),
        0
    );
    let position_account = harness.svm.get_account(&harness.position).unwrap();
    let position = PositionView::load(&position_account.data).unwrap();
    assert_eq!(position.state().unwrap(), PositionState::Committed);
    assert_eq!(position.recipient().unwrap(), Address::default());
    assert_eq!(harness.nonce, [41u8; 32]);
}

#[test]
fn commit_window_accepts_deadline_minus_one_and_rejects_exact_deadline() {
    let mut harness = initialized_harness();
    let authority_address = harness.authority.pubkey();

    let (accepted_position, accepted_commitment, _) =
        position_fixture(&harness.market, &authority_address, 1, 51);
    set_time(&mut harness.svm, START_TIME + 9);
    send(
        &mut harness.svm,
        commit_instruction(
            authority_address,
            harness.market,
            harness.vault,
            accepted_position,
            accepted_commitment,
        ),
        &harness.authority,
        &[&harness.authority],
    );
    assert_eq!(
        position_state(&harness.svm, &accepted_position),
        PositionState::Committed
    );
    assert_eq!(load_market(&harness.svm, &harness.market).1, STAKE);

    let market_after_success = harness.svm.get_account(&harness.market).unwrap();
    let vault_after_success = harness.svm.get_account(&harness.vault).unwrap();
    let (rejected_position, rejected_commitment, _) =
        position_fixture(&harness.market, &authority_address, 0, 52);
    set_time(&mut harness.svm, START_TIME + 10);
    assert_send_fails_with(
        &mut harness.svm,
        commit_instruction(
            authority_address,
            harness.market,
            harness.vault,
            rejected_position,
            rejected_commitment,
        ),
        &harness.authority,
        &[&harness.authority],
        VeilError::CommitClosed,
    );
    assert_eq!(
        harness.svm.get_account(&harness.market).unwrap(),
        market_after_success
    );
    assert_eq!(
        harness.svm.get_account(&harness.vault).unwrap(),
        vault_after_success
    );
    assert!(harness.svm.get_account(&rejected_position).is_none());
}

#[test]
fn resolve_rejects_before_commit_deadline_and_at_resolution_deadline() {
    let mut harness = committed_harness(1, 61);
    let (daily_root, root_bump) = install_daily_root(&mut harness.svm, 1);

    set_time(&mut harness.svm, START_TIME + 9);
    let market_before_early_resolve = harness.svm.get_account(&harness.market).unwrap();
    assert_send_fails_with(
        &mut harness.svm,
        resolve_instruction(harness.market, daily_root, root_bump, 2, 1),
        &harness.authority,
        &[&harness.authority],
        VeilError::ResolutionWindow,
    );
    assert_eq!(
        harness.svm.get_account(&harness.market).unwrap(),
        market_before_early_resolve
    );

    set_time(&mut harness.svm, START_TIME + 1_000);
    let market_before_late_resolve = harness.svm.get_account(&harness.market).unwrap();
    assert_send_fails_with(
        &mut harness.svm,
        resolve_instruction(harness.market, daily_root, root_bump, 2, 1),
        &harness.authority,
        &[&harness.authority],
        VeilError::ResolutionWindow,
    );
    assert_eq!(
        harness.svm.get_account(&harness.market).unwrap(),
        market_before_late_resolve
    );
    assert_eq!(
        load_market(&harness.svm, &harness.market).0,
        MarketStatus::Open
    );
}

#[test]
fn resolve_rejects_a_noncanonical_txline_root_without_state_change() {
    let mut harness = committed_harness(1, 71);
    set_time(&mut harness.svm, START_TIME + 10);
    let epoch_day = (PROOF_TIMESTAMP_MS / MILLIS_PER_DAY) as u16;
    let (_, root_bump) = Address::find_program_address(
        &[TXLINE_ROOT_SEED, &epoch_day.to_le_bytes()],
        &TXLINE_DEVNET_ID,
    );
    let wrong_root = Address::new_unique();
    harness
        .svm
        .set_account(
            wrong_root,
            Account {
                lamports: 1_000_000,
                data: vec![1],
                owner: TXLINE_DEVNET_ID,
                executable: false,
                rent_epoch: 0,
            },
        )
        .unwrap();

    let market_before = harness.svm.get_account(&harness.market).unwrap();
    assert_send_fails_with(
        &mut harness.svm,
        resolve_instruction(harness.market, wrong_root, root_bump, 2, 1),
        &harness.authority,
        &[&harness.authority],
        VeilError::InvalidRoot,
    );
    assert_eq!(
        harness.svm.get_account(&harness.market).unwrap(),
        market_before
    );
    assert_eq!(
        load_market(&harness.svm, &harness.market).0,
        MarketStatus::Open
    );
}

#[test]
fn reveal_window_is_half_open_and_duplicate_reveal_is_atomic() {
    let mut harness = committed_harness(1, 81);
    let authority_address = harness.authority.pubkey();
    let (second_position, second_nonce) = commit_position(
        &mut harness.svm,
        &harness.authority,
        harness.market,
        harness.vault,
        1,
        82,
    );
    let reveal_deadline = resolve_committed(&mut harness, 2, 1);

    set_time(&mut harness.svm, reveal_deadline - 1);
    send(
        &mut harness.svm,
        reveal_instruction(
            authority_address,
            harness.market,
            harness.position,
            1,
            &harness.nonce,
        ),
        &harness.authority,
        &[&harness.authority],
    );
    assert_eq!(
        position_state(&harness.svm, &harness.position),
        PositionState::Revealed
    );

    let market_after_reveal = harness.svm.get_account(&harness.market).unwrap();
    let position_after_reveal = harness.svm.get_account(&harness.position).unwrap();
    assert_send_fails_with(
        &mut harness.svm,
        reveal_instruction(
            authority_address,
            harness.market,
            harness.position,
            1,
            &harness.nonce,
        ),
        &harness.authority,
        &[&harness.authority],
        VeilError::AlreadySettled,
    );
    assert_eq!(
        harness.svm.get_account(&harness.market).unwrap(),
        market_after_reveal
    );
    assert_eq!(
        harness.svm.get_account(&harness.position).unwrap(),
        position_after_reveal
    );

    set_time(&mut harness.svm, reveal_deadline);
    let market_before_closed_reveal = harness.svm.get_account(&harness.market).unwrap();
    let second_position_before = harness.svm.get_account(&second_position).unwrap();
    assert_send_fails_with(
        &mut harness.svm,
        reveal_instruction(
            authority_address,
            harness.market,
            second_position,
            1,
            &second_nonce,
        ),
        &harness.authority,
        &[&harness.authority],
        VeilError::RevealClosed,
    );
    assert_eq!(
        harness.svm.get_account(&harness.market).unwrap(),
        market_before_closed_reveal
    );
    assert_eq!(
        harness.svm.get_account(&second_position).unwrap(),
        second_position_before
    );
    let market_account = harness.svm.get_account(&harness.market).unwrap();
    assert_eq!(
        MarketView::load(&market_account.data)
            .unwrap()
            .revealed_winners()
            .unwrap(),
        1
    );
}

#[test]
fn finalize_rejects_before_reveal_deadline_without_state_change() {
    let mut harness = committed_harness(0, 91);
    let reveal_deadline = resolve_committed(&mut harness, 2, 1);
    set_time(&mut harness.svm, reveal_deadline - 1);

    let market_before = harness.svm.get_account(&harness.market).unwrap();
    assert_send_fails_with(
        &mut harness.svm,
        finalize_instruction(harness.market),
        &harness.authority,
        &[&harness.authority],
        VeilError::SettlementNotReady,
    );
    assert_eq!(
        harness.svm.get_account(&harness.market).unwrap(),
        market_before
    );
    let (status, _, _, _, settlement_deadline) = load_market(&harness.svm, &harness.market);
    assert_eq!(status, MarketStatus::Reveal);
    assert_eq!(settlement_deadline, 0);
}

#[test]
fn claim_window_is_half_open_and_duplicate_claim_is_atomic() {
    let mut harness = committed_harness(1, 101);
    let authority_address = harness.authority.pubkey();
    let (second_position, second_nonce) = commit_position(
        &mut harness.svm,
        &harness.authority,
        harness.market,
        harness.vault,
        1,
        102,
    );
    let reveal_deadline = resolve_committed(&mut harness, 2, 1);
    send(
        &mut harness.svm,
        reveal_instruction(
            authority_address,
            harness.market,
            harness.position,
            1,
            &harness.nonce,
        ),
        &harness.authority,
        &[&harness.authority],
    );
    send(
        &mut harness.svm,
        reveal_instruction(
            authority_address,
            harness.market,
            second_position,
            1,
            &second_nonce,
        ),
        &harness.authority,
        &[&harness.authority],
    );
    set_time(&mut harness.svm, reveal_deadline);
    send(
        &mut harness.svm,
        finalize_instruction(harness.market),
        &harness.authority,
        &[&harness.authority],
    );
    let (status, total_locked, _, _, settlement_deadline) =
        load_market(&harness.svm, &harness.market);
    assert_eq!(status, MarketStatus::Claims);
    assert_eq!(total_locked, STAKE * 2);

    set_time(&mut harness.svm, settlement_deadline - 1);
    send(
        &mut harness.svm,
        claim_instruction(
            authority_address,
            harness.market,
            harness.vault,
            harness.position,
        ),
        &harness.authority,
        &[&harness.authority],
    );
    assert_eq!(
        position_state(&harness.svm, &harness.position),
        PositionState::Claimed
    );
    assert_eq!(load_market(&harness.svm, &harness.market).2, STAKE);

    let market_after_claim = harness.svm.get_account(&harness.market).unwrap();
    let vault_after_claim = harness.svm.get_account(&harness.vault).unwrap();
    let position_after_claim = harness.svm.get_account(&harness.position).unwrap();
    assert_send_fails_with(
        &mut harness.svm,
        claim_instruction(
            authority_address,
            harness.market,
            harness.vault,
            harness.position,
        ),
        &harness.authority,
        &[&harness.authority],
        VeilError::AlreadySettled,
    );
    assert_eq!(
        harness.svm.get_account(&harness.market).unwrap(),
        market_after_claim
    );
    assert_eq!(
        harness.svm.get_account(&harness.vault).unwrap(),
        vault_after_claim
    );
    assert_eq!(
        harness.svm.get_account(&harness.position).unwrap(),
        position_after_claim
    );

    set_time(&mut harness.svm, settlement_deadline);
    let market_before_closed_claim = harness.svm.get_account(&harness.market).unwrap();
    let vault_before_closed_claim = harness.svm.get_account(&harness.vault).unwrap();
    let second_position_before = harness.svm.get_account(&second_position).unwrap();
    assert_send_fails_with(
        &mut harness.svm,
        claim_instruction(
            authority_address,
            harness.market,
            harness.vault,
            second_position,
        ),
        &harness.authority,
        &[&harness.authority],
        VeilError::SettlementClosed,
    );
    assert_eq!(
        harness.svm.get_account(&harness.market).unwrap(),
        market_before_closed_claim
    );
    assert_eq!(
        harness.svm.get_account(&harness.vault).unwrap(),
        vault_before_closed_claim
    );
    assert_eq!(
        harness.svm.get_account(&second_position).unwrap(),
        second_position_before
    );
    assert_eq!(
        position_state(&harness.svm, &second_position),
        PositionState::Revealed
    );
}
